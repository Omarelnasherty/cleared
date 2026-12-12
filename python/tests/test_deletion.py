import asyncio
import base64
import hashlib
import hmac
import json
import time
import unittest
from urllib.parse import urlencode

from cleared import DataDeletionHandler, DeletionStatus, MemoryStatusStore

SECRET = "test-secret"
STATUS_URL = "https://example.com/deletion?lang=en"


def b64url(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode("ascii")


def sign(payload, key=SECRET):
    body = b64url(json.dumps(payload).encode("utf-8"))
    sig = b64url(hmac.new(key.encode("utf-8"), body.encode("ascii"), hashlib.sha256).digest())
    return f"{sig}.{body}"


def valid(**extra):
    payload = {"algorithm": "HMAC-SHA256", "issued_at": int(time.time()), "user_id": "1234"}
    return sign({**payload, **extra})


def make(on_delete=lambda request: None, **options):
    return DataDeletionHandler(
        app_secret=SECRET, status_url=STATUS_URL, on_delete=on_delete, **options
    )


class DataDeletionHandlerTest(unittest.TestCase):
    def setUp(self):
        self.deleted = []
        self.store = MemoryStatusStore()
        self.handler = DataDeletionHandler(
            app_secret=SECRET,
            status_url=STATUS_URL,
            on_delete=self.deleted.append,
            store=self.store,
        )

    def test_deletes_and_returns_the_url_and_confirmation_code(self):
        response = self.handler({"signed_request": valid()})
        self.assertEqual(response.status, 200)
        code = response.body["confirmation_code"]
        self.assertRegex(code, r"^[0-9a-f]{24}$")
        expected_url = f"https://example.com/deletion?lang=en&code={code}"
        self.assertEqual(response.body["url"], expected_url)
        self.assertEqual(json.loads(response.json()), response.body)
        self.assertEqual(response.headers["cache-control"], "no-store")
        self.assertEqual(response.headers["content-type"], "application/json")
        calls = [(r.user_id, r.confirmation_code) for r in self.deleted]
        self.assertEqual(calls, [("1234", code)])
        status = self.store.get(code)
        self.assertEqual(status.state, "completed")
        self.assertAlmostEqual(status.created_at, time.time(), delta=5)

    def test_reads_a_raw_urlencoded_body(self):
        body = urlencode({"signed_request": valid()})
        self.assertEqual(self.handler(body).status, 200)
        self.assertEqual(self.handler(body.encode()).status, 200)

    def test_uses_a_status_url_function(self):
        handler = DataDeletionHandler(
            app_secret=SECRET,
            status_url=lambda code: f"https://example.com/d/{code}",
            on_delete=lambda request: None,
        )
        body = handler({"signed_request": valid()}).body
        self.assertEqual(body["url"], f"https://example.com/d/{body['confirmation_code']}")

    def test_defaults_to_a_memory_store(self):
        handler = make()
        code = handler({"signed_request": valid()}).body["confirmation_code"]
        self.assertEqual(handler.store.get(code).state, "completed")

    def test_gives_each_request_its_own_code(self):
        responses = [self.handler({"signed_request": valid()}) for _ in range(5)]
        codes = {response.body["confirmation_code"] for response in responses}
        self.assertEqual(len(codes), 5)

    def test_rejects_a_missing_signed_request(self):
        for form in ({}, {"signed_request": ""}, {"signed_request": ["x"]}, "", b"other=1"):
            response = self.handler(form)
            self.assertEqual(response.status, 400)
            self.assertEqual(response.body, {"error": "Missing signed_request"})
        self.assertEqual(self.deleted, [])

    def test_rejects_a_bad_signature(self):
        response = self.handler({"signed_request": sign({"algorithm": "HMAC-SHA256"}, "other")})
        self.assertEqual(response.status, 400)
        self.assertEqual(response.body, {"error": "Signature does not match"})
        self.assertEqual(self.deleted, [])

    def test_rejects_an_expired_request_and_respects_max_age(self):
        old = valid(issued_at=int(time.time()) - 7200)
        self.assertEqual(self.handler({"signed_request": old}).status, 400)
        handler = make(max_age_seconds=86400)
        self.assertEqual(handler({"signed_request": old}).status, 200)

    def test_rejects_a_payload_without_user_id(self):
        for user_id in (None, "", 1234):
            response = self.handler({"signed_request": valid(user_id=user_id)})
            self.assertEqual(response.status, 400)
            self.assertEqual(response.body, {"error": "Payload has no user_id"})

    def test_marks_the_request_failed_when_on_delete_raises(self):
        codes = []

        def on_delete(request):
            codes.append(request.confirmation_code)
            self.assertEqual(self.store.get(request.confirmation_code).state, "pending")
            raise RuntimeError("database is down")

        handler = make(on_delete, store=self.store)
        response = handler({"signed_request": valid()})
        self.assertEqual(response.status, 500)
        self.assertEqual(response.body, {"error": "Deletion failed"})
        self.assertEqual(self.store.get(codes[0]).state, "failed")

    def test_requires_handle_async_for_a_coroutine_on_delete(self):
        async def on_delete(request):
            pass

        handler = make(on_delete)
        with self.assertRaisesRegex(TypeError, "handle_async"):
            handler({"signed_request": valid()})

    def test_requires_an_app_secret(self):
        with self.assertRaises(ValueError):
            DataDeletionHandler(app_secret="", status_url=STATUS_URL, on_delete=print)

    def test_works_with_a_custom_store(self):
        class DictStore:
            def __init__(self):
                self.data = {}

            def get(self, code):
                return self.data.get(code)

            def set(self, code, status):
                self.data[code] = status

        store = DictStore()
        handler = make(store=store)
        code = handler({"signed_request": valid()}).body["confirmation_code"]
        self.assertIsInstance(store.data[code], DeletionStatus)
        self.assertEqual(store.data[code].state, "completed")


class HandleAsyncTest(unittest.TestCase):
    def test_awaits_a_coroutine_on_delete(self):
        deleted = []

        async def on_delete(request):
            await asyncio.sleep(0)
            deleted.append(request.user_id)

        handler = make(on_delete)
        response = asyncio.run(handler.handle_async({"signed_request": valid()}))
        self.assertEqual(response.status, 200)
        self.assertEqual(deleted, ["1234"])
        self.assertEqual(handler.store.get(response.body["confirmation_code"]).state, "completed")

    def test_accepts_a_plain_on_delete(self):
        handler = make()
        self.assertEqual(asyncio.run(handler.handle_async({"signed_request": valid()})).status, 200)

    def test_marks_the_request_failed_when_on_delete_raises(self):
        async def on_delete(request):
            raise RuntimeError("database is down")

        handler = make(on_delete)
        response = asyncio.run(handler.handle_async({"signed_request": valid()}))
        self.assertEqual(response.status, 500)
        (status,) = handler.store._entries.values()
        self.assertEqual(status.state, "failed")

    def test_rejects_a_bad_request_without_calling_on_delete(self):
        calls = []
        handler = make(calls.append)
        response = asyncio.run(handler.handle_async({}))
        self.assertEqual(response.status, 400)
        self.assertEqual(calls, [])


if __name__ == "__main__":
    unittest.main()
