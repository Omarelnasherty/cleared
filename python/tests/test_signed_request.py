import base64
import hashlib
import hmac
import json
import unittest

from cleared import SignedRequestError, parse_signed_request

SECRET = "test-secret"
NOW = 1_700_000_000


def b64url(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode("ascii")


def sign(payload, key=SECRET):
    body = b64url(json.dumps(payload).encode("utf-8"))
    sig = b64url(hmac.new(key.encode("utf-8"), body.encode("ascii"), hashlib.sha256).digest())
    return f"{sig}.{body}"


VALID = {"algorithm": "HMAC-SHA256", "issued_at": NOW - 10, "user_id": "1234"}


class ParseSignedRequestTest(unittest.TestCase):
    def test_returns_the_payload_of_a_valid_request(self):
        self.assertEqual(parse_signed_request(sign(VALID), SECRET, now=NOW), VALID)

    def test_normalizes_the_algorithm_name(self):
        result = parse_signed_request(sign({**VALID, "algorithm": "hmac-sha256"}), SECRET, now=NOW)
        self.assertEqual(result["algorithm"], "HMAC-SHA256")

    def test_rejects_a_wrong_secret(self):
        with self.assertRaisesRegex(SignedRequestError, "Signature"):
            parse_signed_request(sign(VALID, "other"), SECRET, now=NOW)

    def test_rejects_a_tampered_payload(self):
        sig = sign(VALID).split(".")[0]
        body = b64url(json.dumps({**VALID, "user_id": "999"}).encode("utf-8"))
        with self.assertRaisesRegex(SignedRequestError, "Signature"):
            parse_signed_request(f"{sig}.{body}", SECRET, now=NOW)

    def test_rejects_other_algorithms(self):
        with self.assertRaisesRegex(SignedRequestError, "algorithm"):
            parse_signed_request(sign({**VALID, "algorithm": "HMAC-SHA1"}), SECRET, now=NOW)

    def test_rejects_expired_requests(self):
        request = sign({**VALID, "issued_at": NOW - 7200})
        with self.assertRaisesRegex(SignedRequestError, "expired"):
            parse_signed_request(request, SECRET, now=NOW)
        self.assertTrue(parse_signed_request(request, SECRET, now=NOW, max_age_seconds=86400))

    def test_rejects_requests_from_the_future(self):
        with self.assertRaisesRegex(SignedRequestError, "future"):
            parse_signed_request(sign({**VALID, "issued_at": NOW + 600}), SECRET, now=NOW)

    def test_rejects_a_missing_or_invalid_issued_at(self):
        for issued_at in (None, "1700000000", True):
            payload = {"algorithm": "HMAC-SHA256"}
            if issued_at is not None:
                payload["issued_at"] = issued_at
            with self.assertRaisesRegex(SignedRequestError, "issued_at"):
                parse_signed_request(sign(payload), SECRET, now=NOW)

    def test_rejects_a_payload_that_is_not_an_object(self):
        with self.assertRaisesRegex(SignedRequestError, "object"):
            parse_signed_request(sign([1, 2]), SECRET, now=NOW)

    def test_rejects_malformed_input(self):
        for value in ("", "abc", "a.b.c", ".x", "x.", "a b.c d", "a.b"):
            with self.assertRaises(SignedRequestError):
                parse_signed_request(value, SECRET, now=NOW)

    def test_rejects_an_empty_secret(self):
        with self.assertRaisesRegex(SignedRequestError, "secret"):
            parse_signed_request(sign(VALID, ""), "", now=NOW)


if __name__ == "__main__":
    unittest.main()
