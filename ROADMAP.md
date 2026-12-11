# Roadmap

One small step at a time. Checked items are done.

## 0.1 Callbacks

- [x] Workspace setup: TypeScript package, Biome, Vitest, CI on Node 20, 22 and 24, README, brand assets
- [x] `parseSignedRequest`: verify the HMAC-SHA256 signature with the app secret, decode the base64url payload, reject bad algorithms and expired requests
- [x] Data deletion handler on the Web `Request`/`Response` API: returns `{ url, confirmation_code }`, calls an `onDelete` hook, pluggable status store with an in-memory default
- [x] Deletion status page: plain HTML, English and Arabic, no scripts, shows the confirmation code and state
- [x] Deauthorize handler with an `onDeauthorize` hook
- [x] Express adapter (`cleared/express`)
- [x] Next.js route handler adapter (`cleared/next`), plus a note on Hono, Bun and Workers using the Web handlers directly
- [x] Example app and `docs/callbacks.md`
- [x] Rejection pages for callbacks: `docs/rejections/`, one page per message Meta sends about data deletion and deauthorize URLs, titled with that exact message and followed by the fix. Use only wording found in Meta's docs or public developer reports, never invented
- [x] Prepare 0.1.0

## 0.2 Doctor

- [x] `cleared doctor` CLI skeleton: reads `META_APP_ID` and `META_APP_SECRET` from the environment, never prints or stores the secret, text and JSON output, exit code 1 on blocking issues
- [x] App settings checks through the Graph API: privacy policy, terms, app icon, category, app domains, deauthorize callback
- [x] URL checks: HTTPS, loads without a login wall, no redirect to a sign-in page, privacy policy mentions how to request data deletion
- [x] Webhook checks: read `/{app-id}/subscriptions`, flag inactive ones, test the verify token handshake against the callback URL
- [x] Live callback test: send a signed test request to the data deletion URL and validate the response shape
- [x] Manual checklist in the report for what the API can't see: live mode, business verification, one API call per permission in the last 30 days
- [x] Rejection pages for webhooks, same format, and link each doctor finding that matches a page to it
- [x] Rejection pages for app settings and policy URLs, same format, linked from the doctor findings: `Invalid Privacy Policy URL`
- [x] More app settings rejection pages: the notice about a privacy policy URL that is missing or returns an error, linked from the doctor when the URL doesn't load. The app icon and category messages couldn't be confirmed and moved to Later
- [x] Prepare 0.2.0

## 0.3 Playbooks

- [x] Playbook format and `cleared playbook <permission>`: what the reviewer needs to see, screencast steps, reviewer notes template, with `pages_show_list` as the first playbook
- [x] Messenger: `pages_messaging`, `pages_manage_metadata`, `pages_read_engagement`
- [x] Instagram: `instagram_business_basic`, `instagram_business_manage_messages`
- [x] WhatsApp: `whatsapp_business_messaging`, `whatsapp_business_management`, `business_management`
- [x] Login: `email`, `public_profile`
- [x] Privacy policy checklist: the sections reviewers look for, as a checklist, not generated legal text
- [x] Rejection pages for App Review, same format: `Screencast Not Aligned with Use Case Details`, linked from `cleared playbook`
- [x] More App Review rejection pages: reviewer notes and permission use, linked from `cleared playbook`. The test credentials message couldn't be confirmed and moved to Later
- [x] Prepare 0.3.0

## 1.0

- [x] `cleared init`: add the callbacks to an existing Express or Next.js project
- [x] Docs site on GitHub Pages built from `docs/` with a small static script (no framework), a clear title and description on every page, a sitemap, and the brand colors
- [x] Final docs pass: move the reference out of the README into docs pages for frameworks, the doctor, the playbooks and the API, and keep the README to examples
- [x] Prepare 1.0.0

## 1.1

- [x] Fastify adapter (`cleared/fastify`): a plugin that adds the three routes and reads form bodies in its own scope, plus route handlers and `toFastify`
- [x] Prepare 1.1.0

## Python port

- [x] Package layout under `python/` with no dependencies, and `parse_signed_request`, tested in CI on Python 3.10, 3.12 and 3.14
- [ ] Data deletion handler with a pluggable status store and an in-memory default
- [ ] Deletion status page in English and Arabic, and the deauthorize handler
- [ ] Flask and FastAPI adapters, and a Python page in the docs

## Later

- More callback rejection pages: the App Dashboard errors when saving the data deletion URL, and App Review notes about data deletion, once their exact wording is confirmed from Meta's docs or public developer reports
- Rejection pages for the app icon and category, once the wording the App Dashboard shows today is confirmed from Meta's docs or public developer reports
- An App Review rejection page for test credentials that don't work, once its exact wording is confirmed from Meta's docs or public developer reports
