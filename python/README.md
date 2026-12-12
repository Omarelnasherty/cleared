# cleared for Python

A Python port of [cleared](https://github.com/Omarelnasherty/cleared), with no dependencies outside the standard library. It is at an early stage: today it verifies the `signed_request` that Meta sends to your callbacks and handles the data deletion callback. The status page, the deauthorize handler and the framework adapters come next, see the [roadmap](../ROADMAP.md).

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

## Handle the data deletion callback

```python
import os
from cleared import DataDeletionHandler

def delete_user_data(request):
    db.delete_user(request.user_id)  # your code

deletion = DataDeletionHandler(
    app_secret=os.environ["META_APP_SECRET"],
    status_url="https://example.com/deletion",
    on_delete=delete_user_data,
)

response = deletion(form)  # the POST form as a mapping, or the raw urlencoded body
# send response.status, response.headers and response.json() with your framework
```

The handler verifies the signed request, calls `on_delete` with the user ID and a new confirmation code, and returns `{"url": ..., "confirmation_code": ...}` with the code added to `status_url` as the `code` query parameter. Pass a function as `status_url` to build the URL yourself. A bad request gets a 400. If `on_delete` raises, the request is marked failed and the response is a 500.

When `on_delete` is a coroutine function, call `await deletion.handle_async(form)` instead.

Statuses live in a `MemoryStatusStore` by default, which is lost on restart. For more than one process, pass `store=` any object with `get(code)` and `set(code, status)` that keeps `DeletionStatus` values in your database.

## Tests

```
cd python
PYTHONPATH=src python -m unittest discover -s tests
```
