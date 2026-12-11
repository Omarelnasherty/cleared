"""Verify and decode the signed_request that Meta sends to app callbacks."""

from __future__ import annotations

import base64
import binascii
import hashlib
import hmac
import json
import math
import re
import time
from typing import Any

CLOCK_SKEW_SECONDS = 60
_BASE64URL = re.compile(r"^[A-Za-z0-9_-]+$")


class SignedRequestError(ValueError):
    """Raised when a signed request is malformed, forged or expired."""


def _decode_base64url(value: str) -> bytes:
    if not _BASE64URL.match(value):
        raise SignedRequestError("Signed request is not base64url")
    try:
        return base64.urlsafe_b64decode(value + "=" * (-len(value) % 4))
    except (binascii.Error, ValueError):
        raise SignedRequestError("Signed request is not base64url") from None


def parse_signed_request(
    signed_request: str,
    app_secret: str,
    *,
    max_age_seconds: float = 3600,
    now: float | None = None,
) -> dict[str, Any]:
    """Verify a signed request with the app secret and return its payload.

    Raises SignedRequestError if the format, signature, algorithm or age is wrong.
    `now` is the current Unix time in seconds and is meant for tests.
    """
    if not app_secret:
        raise SignedRequestError("App secret is required")
    parts = signed_request.split(".")
    if len(parts) != 2 or not parts[0] or not parts[1]:
        raise SignedRequestError("Signed request must have the form signature.payload")
    encoded_signature, encoded_payload = parts

    signature = _decode_base64url(encoded_signature)
    expected = hmac.new(
        app_secret.encode("utf-8"), encoded_payload.encode("ascii"), hashlib.sha256
    ).digest()
    if not hmac.compare_digest(signature, expected):
        raise SignedRequestError("Signature does not match")

    try:
        payload = json.loads(_decode_base64url(encoded_payload).decode("utf-8"))
    except (UnicodeDecodeError, json.JSONDecodeError):
        raise SignedRequestError("Payload is not valid JSON") from None
    if not isinstance(payload, dict):
        raise SignedRequestError("Payload must be a JSON object")

    algorithm = payload.get("algorithm")
    if not isinstance(algorithm, str) or algorithm.upper() != "HMAC-SHA256":
        raise SignedRequestError("Unsupported algorithm")
    issued_at = payload.get("issued_at")
    # bool is a subclass of int, so it has to be ruled out on its own.
    if (
        isinstance(issued_at, bool)
        or not isinstance(issued_at, (int, float))
        or not math.isfinite(issued_at)
    ):
        raise SignedRequestError("Payload has no issued_at")

    current = time.time() if now is None else now
    if current - issued_at > max_age_seconds:
        raise SignedRequestError("Request has expired")
    if issued_at - current > CLOCK_SKEW_SECONDS:
        raise SignedRequestError("Request was issued in the future")

    return {**payload, "algorithm": "HMAC-SHA256"}
