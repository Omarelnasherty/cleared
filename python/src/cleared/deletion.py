"""The data deletion callback, independent of any web framework."""

from __future__ import annotations

import inspect
import json
import secrets
import time
from collections.abc import Awaitable, Callable, Mapping
from dataclasses import dataclass, field
from typing import Any, Literal, Protocol, Union
from urllib.parse import parse_qs, parse_qsl, urlencode, urlsplit, urlunsplit

from .signed_request import SignedRequestError, parse_signed_request

DeletionState = Literal["pending", "completed", "failed"]


@dataclass(frozen=True)
class DeletionStatus:
    """State of a deletion request and the Unix time in seconds when it was received."""

    state: DeletionState
    created_at: int


class StatusStore(Protocol):
    """Where deletion statuses are kept. Implement it to use a database."""

    def get(self, code: str) -> DeletionStatus | None: ...

    def set(self, code: str, status: DeletionStatus) -> None: ...


class MemoryStatusStore:
    """A status store that lives in process memory. Fine for one server, lost on restart."""

    def __init__(self) -> None:
        self._entries: dict[str, DeletionStatus] = {}

    def get(self, code: str) -> DeletionStatus | None:
        return self._entries.get(code)

    def set(self, code: str, status: DeletionStatus) -> None:
        self._entries[code] = status


@dataclass(frozen=True)
class DeletionRequest:
    """The app-scoped ID of the user who asked for deletion, and the code returned to Meta."""

    user_id: str
    confirmation_code: str


@dataclass(frozen=True)
class Response:
    """A response for the framework to send: status code, headers and a JSON body."""

    status: int
    body: dict[str, Any]
    headers: dict[str, str] = field(
        default_factory=lambda: {
            "content-type": "application/json",
            "cache-control": "no-store",
        }
    )

    def json(self) -> str:
        return json.dumps(self.body, separators=(",", ":"))


Form = Union[Mapping[str, Any], str, bytes]
OnDelete = Callable[[DeletionRequest], Union[None, Awaitable[None]]]


def _read_signed_request(form: Form) -> str | None:
    if isinstance(form, (str, bytes)):
        text = form.decode("utf-8", "replace") if isinstance(form, bytes) else form
        values = parse_qs(text).get("signed_request")
        return values[0] if values else None
    value = form.get("signed_request")
    return value if isinstance(value, str) else None


def _add_code(url: str, code: str) -> str:
    parts = urlsplit(url)
    query = [(k, v) for k, v in parse_qsl(parts.query, keep_blank_values=True) if k != "code"]
    query.append(("code", code))
    return urlunsplit(parts._replace(query=urlencode(query)))


class DataDeletionHandler:
    """Handles the data deletion callback.

    Call it with the POST form (a mapping or the raw urlencoded body). It verifies the
    signed request, calls on_delete, records the status and returns the response to send.
    Use `handle_async` when on_delete is a coroutine function.
    """

    def __init__(
        self,
        *,
        app_secret: str,
        status_url: str | Callable[[str], str],
        on_delete: OnDelete,
        store: StatusStore | None = None,
        max_age_seconds: float = 3600,
    ) -> None:
        if not app_secret:
            raise ValueError("app_secret is required")
        self.store: StatusStore = store if store is not None else MemoryStatusStore()
        self._app_secret = app_secret
        self._status_url = status_url
        self._on_delete = on_delete
        self._max_age_seconds = max_age_seconds

    def _start(self, form: Form) -> Response | DeletionRequest:
        signed_request = _read_signed_request(form)
        if not signed_request:
            return Response(400, {"error": "Missing signed_request"})
        try:
            payload = parse_signed_request(
                signed_request, self._app_secret, max_age_seconds=self._max_age_seconds
            )
        except SignedRequestError as error:
            return Response(400, {"error": str(error)})
        user_id = payload.get("user_id")
        if not isinstance(user_id, str) or not user_id:
            return Response(400, {"error": "Payload has no user_id"})
        return DeletionRequest(user_id=user_id, confirmation_code=secrets.token_hex(12))

    def _done(self, request: DeletionRequest) -> Response:
        code = request.confirmation_code
        url = (
            self._status_url(code)
            if callable(self._status_url)
            else _add_code(self._status_url, code)
        )
        return Response(200, {"url": url, "confirmation_code": code})

    def __call__(self, form: Form) -> Response:
        request = self._start(form)
        if isinstance(request, Response):
            return request
        created_at = int(time.time())
        self.store.set(request.confirmation_code, DeletionStatus("pending", created_at))
        try:
            result = self._on_delete(request)
        except Exception:
            self.store.set(request.confirmation_code, DeletionStatus("failed", created_at))
            return Response(500, {"error": "Deletion failed"})
        if inspect.isawaitable(result):
            # Close the coroutine so Python doesn't warn that it was never awaited.
            close = getattr(result, "close", None)
            if close:
                close()
            self.store.set(request.confirmation_code, DeletionStatus("failed", created_at))
            raise TypeError("on_delete returned an awaitable; use handle_async")
        self.store.set(request.confirmation_code, DeletionStatus("completed", created_at))
        return self._done(request)

    async def handle_async(self, form: Form) -> Response:
        """Same as calling the handler, but awaits on_delete when it returns an awaitable."""
        request = self._start(form)
        if isinstance(request, Response):
            return request
        created_at = int(time.time())
        self.store.set(request.confirmation_code, DeletionStatus("pending", created_at))
        try:
            result = self._on_delete(request)
            if inspect.isawaitable(result):
                await result
        except Exception:
            self.store.set(request.confirmation_code, DeletionStatus("failed", created_at))
            return Response(500, {"error": "Deletion failed"})
        self.store.set(request.confirmation_code, DeletionStatus("completed", created_at))
        return self._done(request)
