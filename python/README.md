# cleared for Python

A Python port of [cleared](https://github.com/Omarelnasherty/cleared), with no dependencies outside the standard library. It is at an early stage: today it verifies the `signed_request` that Meta sends to your data deletion and deauthorize callbacks. The handlers come next, see the [roadmap](../ROADMAP.md).

Requires Python 3.10 or later. It isn't on PyPI yet; install it from a checkout:

```
pip install ./python
```

## Verify a signed request

```python
import os
from cleared import SignedRequestError, parse_signed_request

try:
    payload = parse_signed_request(form["signed_request"], os.environ["META_APP_SECRET"])
except SignedRequestError:
    ...  # answer 400
user_id = payload["user_id"]
```

`parse_signed_request` checks the HMAC-SHA256 signature in constant time, decodes the payload, and rejects other algorithms, requests older than an hour and requests issued in the future. Pass `max_age_seconds` to change the age limit.

## Tests

```
cd python
PYTHONPATH=src python -m unittest discover -s tests
```
