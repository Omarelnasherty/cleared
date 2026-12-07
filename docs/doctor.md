# Doctor

`cleared doctor` checks your app the way a reviewer would, before you submit it. Run it from your machine or in CI:

```
export META_APP_ID=1234567890
export META_APP_SECRET=...
npx @omarelnasherty/cleared doctor
```

The report shows a green check for what passed, an amber `!` for what you need to check by hand and a red cross for what blocks your submission. The command exits with 1 when something is blocking. A clean report makes a rejection less likely, but the final call is always the reviewer's.

## What it checks

**Environment.** `META_APP_ID` and `META_APP_SECRET` must be set. The doctor builds an app access token from them and reads your app through Graph API v25.0.

**App settings.** The privacy policy URL, terms of service URL, app icon, category, app domains and deauthorize callback URL. A missing privacy policy URL, icon or category is blocking; the others are flagged for you to check.

**Policy pages.** It loads your privacy policy and terms of service. A page must use HTTPS, load without a login and not redirect to a sign-in page. The privacy policy should also explain how people can ask for their data to be deleted; if the doctor can't find a mention of deletion in the page HTML, it asks you to check by hand and points to the [privacy policy checklist](privacy-policy.md).

**Webhooks.** It reads your webhook subscriptions. An inactive subscription or a callback that isn't reachable over HTTPS is blocking. To test the verification handshake, it sends each callback a `GET` with `hub.mode=subscribe`, a random `hub.challenge` and a random `hub.verify_token`. Your real verify token is never sent, so a correct endpoint answers 403; if it echoes the challenge, the doctor asks you to fix the token check.

**What the API can't see.** Every report ends with checks to do by hand: a successful API call with each permission you request in the 30 days before you submit, business verification if you need advanced access, and switching to Live mode only after approval.

When a finding matches a message Meta shows, the report links to the [rejection page](rejections/README.md) for it.

## Test the data deletion callback

```
npx @omarelnasherty/cleared doctor --deletion-url https://example.com/meta/deletion
```

The doctor signs a test request with your app secret, the same way Meta does, for user ID `0`, and posts it to the URL. It expects a 200 with a JSON `url` and `confirmation_code`, and then loads the status page at that `url`. It also sends a request with a wrong signature, which your callback should reject. Your `onDelete` runs for user `0`, so make sure it does nothing for a user it doesn't know.

## JSON output

Add `--json` for a machine-readable report:

```json
{
  "version": "0.3.0",
  "appId": "1234567890",
  "findings": [
    {
      "id": "app.privacy-policy",
      "status": "blocking",
      "title": "Privacy policy URL is missing",
      "detail": "...",
      "docs": "https://github.com/Omarelnasherty/cleared/blob/main/docs/rejections/invalid-privacy-policy-url.md"
    }
  ],
  "summary": { "pass": 12, "manual": 4, "blocking": 1 }
}
```

`status` is `pass`, `manual` or `blocking`. `detail` says what to do and is set for manual and blocking findings. `docs` is set when a rejection page matches. The `id` values are stable, so you can filter on them.

## Your secret

The secret is only read from the environment. The doctor sends it only to graph.facebook.com and never prints it, puts it in the report or writes it anywhere. The test request to your callback carries a signature made with the secret, never the secret itself. There is no telemetry.
