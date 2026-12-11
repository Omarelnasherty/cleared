"""Callbacks and checks for getting an app through Meta App Review."""

from .signed_request import SignedRequestError, parse_signed_request

__version__ = "0.1.0.dev0"
__all__ = ["SignedRequestError", "parse_signed_request"]
