# Changelog

## Unreleased

- Start the Python port in `python/`, with no dependencies outside the standard library. `parse_signed_request` verifies a signed request the same way as the TypeScript version. It isn't on PyPI yet.
- Add `DataDeletionHandler` to the Python port. It takes the POST form as a mapping or the raw body, calls `on_delete` (plain or async through `handle_async`), records the status in a pluggable store with `MemoryStatusStore` as the default, and returns the same response as the TypeScript handler.

## 1.1.0 (2026-12-10)

- Add the Fastify adapter, `@omarelnasherty/cleared/fastify`. The `callbacks` plugin adds the data deletion, status page and deauthorize routes under a prefix and reads form bodies in its own scope. `dataDeletion`, `deletionStatus`, `deauthorize` and `toFastify` are there for custom routes. Fastify 5 is an optional peer dependency.

## 1.0.0 (2026-12-08)

- The public API is now stable and follows semantic versioning.
- Add docs pages for frameworks, the doctor, the playbooks and the API, and shorten the README to examples that link to them. Correct the Express note: a hook that throws gets a 500, and only other errors go to `next`.
- Add the docs site, built from `docs/` by `npm run docs` with a small script and no dependencies. Every page gets a title, a description and a canonical link, and the build writes a sitemap and fails on a broken link or anchor. The Docs workflow publishes it to GitHub Pages once Pages is set to deploy from GitHub Actions.
- Add `cleared init`, which adds the data deletion, status page and deauthorize routes to an Express or Next.js App Router project, in TypeScript or JavaScript. It keeps existing files unless `--force` is passed, and `--dry-run` lists the files without writing them.

## 0.3.0 (2026-12-04)

- Add the WhatsApp playbooks: `whatsapp_business_messaging`, `whatsapp_business_management` and `business_management`. They use Facebook Login for Business, the login behind Embedded Signup.
- Add the Login playbooks: `email` and `public_profile`. Both start by checking whether the app needs App Review at all, since Consumer apps get Advanced Access to them automatically.
- Add `cleared privacy-policy` and [docs/privacy-policy.md](docs/privacy-policy.md): the sections a reviewer looks for in a privacy policy, as a checklist. The doctor points to it when it can't find a mention of deletion.
- Add a rejection page for `Screencast Not Aligned with Use Case Details`, the App Review reason given when the recording doesn't show the flow the notes describe. `cleared playbook` links to it.
- Add rejection pages for two App Review reviewer notes: `While reviewing this submission, we were unable to verify the requested permissions` and `We have determined that your app's use case for the requested permission or feature is invalid or is not needed to support its core functionality`. `cleared playbook` now lists all three App Review pages.

## 0.2.1 (2026-11-28)

- Publish to npm as `@omarelnasherty/cleared`. npm doesn't accept `cleared` because it's too close to an existing package name. The command is still `cleared`.
- Ship the `cleared` command through a committed `bin/cleared.js` wrapper, so npm keeps it when publishing from a clean checkout.
- Add `cleared playbook <permission>`, which prints what the reviewer needs to see, the screencast steps and a reviewer notes template for a permission, as text or JSON. `cleared playbook` lists the playbooks. The first one is `pages_show_list`.
- Add the Messenger playbooks: `pages_messaging`, `pages_manage_metadata` and `pages_read_engagement`.
- Add the Instagram playbooks: `instagram_business_basic` and `instagram_business_manage_messages`. Each playbook now names its login, and the Instagram ones use Business Login for Instagram.

## 0.2.0 (2026-11-25)

- Add the `cleared doctor` command. It checks that `META_APP_ID` and `META_APP_SECRET` are set, prints a text or JSON report and exits with 1 on blocking issues.
- `cleared doctor` reads the app settings through Graph API v25.0 and checks the privacy policy URL, terms of service URL, app icon, category, app domains and deauthorize callback URL.
- `cleared doctor` loads the privacy policy and terms of service pages and blocks when one is not HTTPS, needs a login, redirects to a sign-in page or fails to load. It also flags a privacy policy that doesn't mention data deletion.
- `cleared doctor` reads the webhook subscriptions, blocks on inactive ones or a callback that can't be reached over HTTPS, and sends each callback a verification request with a random verify token to check that it rejects tokens it doesn't know.
- `cleared doctor --deletion-url <url>` sends the data deletion callback a signed test request for user ID 0, blocks unless it answers 200 with `url` and `confirmation_code`, loads the status page and checks that a wrong signature is rejected.
- `cleared doctor` ends every report with the checks the Graph API can't answer: one successful API call per permission in the 30 days before you submit, business verification, and when to switch to Live mode.
- Add rejection pages for the two webhook verification messages, `The URL couldn't be validated. Callback verification failed with the following errors` and `The URL couldn't be validated. Response does not match challenge`. Doctor findings that match a rejection page link to it, in the text report and as `docs` in the JSON.
- Add a rejection page for `Invalid Privacy Policy URL`, the message shown when an app can't switch to Live mode. The doctor links to it when the privacy policy URL is missing or doesn't load.
- Add a rejection page for `We've noticed your app is missing a privacy policy URL or has a privacy policy URL that is returning an error`, the notice about a privacy policy link that stops working. The doctor now links to it when the privacy policy URL is set but doesn't load, and to `Invalid Privacy Policy URL` when it is missing.

## 0.1.0 (2026-11-15)

- Add `parseSignedRequest` to verify and decode signed requests.
- Add `createDataDeletionHandler` for the data deletion callback, with a pluggable status store.
- Add `createDeletionStatusHandler`, a plain HTML status page in English and Arabic.
- Add `createDeauthorizeHandler` for the deauthorize callback.
- Add the Express adapter, `cleared/express`, with `express` as an optional peer dependency.
- Add the Next.js adapter, `cleared/next`, for App Router route handlers.
- Add an Express example app and `docs/callbacks.md`, a guide to setting up and testing the callbacks.
- Add `docs/rejections/`, pages for the messages Meta sends about the data deletion callback, each with the fix.
