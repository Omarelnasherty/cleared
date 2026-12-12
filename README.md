<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/Omarelnasherty/cleared/main/.github/assets/banner-dark.png">
    <img alt="cleared. Pass Meta App Review on the first try." src="https://raw.githubusercontent.com/Omarelnasherty/cleared/main/.github/assets/banner-light.png" width="100%">
  </picture>
</p>

Getting an app through Meta App Review means the same work every time: a data deletion callback that verifies the signed request, a deauthorize callback, public policy pages, working webhooks, and a screencast that shows the reviewer exactly what they asked for. Most rejections come from one of those being missing or slightly wrong.

cleared does that work for you:

- **Callbacks.** Data deletion and deauthorize handlers for Express, Fastify, Next.js and anything that speaks the Web `Request` API, with the status page Meta expects.
- **Doctor.** `npx @omarelnasherty/cleared doctor` reads your app settings through the Graph API, tests your URLs, webhooks and callbacks, and flags what is likely to get you rejected before you submit.
- **Playbooks.** For each common permission: what the reviewer needs to see, the screencast steps, and a template for the reviewer notes.

> **Status:** 1.1.0. The callbacks, the Express, Fastify and Next.js adapters, `cleared init`, `cleared doctor`, the playbooks for 11 permissions and the privacy policy checklist all work today. The public API follows semantic versioning from here. See the [roadmap](ROADMAP.md).

## Install

```
npm install @omarelnasherty/cleared
```

Requires Node.js 20 or later.

## Add the callbacks

```
npx @omarelnasherty/cleared init --url https://example.com
```

Run it in an Express or Next.js (App Router) project. It adds the data deletion, status page and deauthorize routes under `/meta`, never touches files you already have, and ends with the URLs to paste in the App Dashboard. Fill in `deleteUserData` and `revokeSessions`, which throw until you write them.

Or wire them by hand. With Express:

```ts
import express from 'express';
import { createMemoryStatusStore } from '@omarelnasherty/cleared';
import { dataDeletion, deauthorize, deletionStatus } from '@omarelnasherty/cleared/express';

const app = express();
const store = createMemoryStatusStore();
const appSecret = process.env.META_APP_SECRET!;

app.post(
  '/meta/deletion',
  dataDeletion({
    appSecret,
    statusUrl: 'https://example.com/meta/deletion-status',
    store,
    onDelete: ({ userId }) => deleteUserData(userId),
  }),
);
app.get('/meta/deletion-status', deletionStatus({ store, appName: 'Example App' }));
app.post(
  '/meta/deauthorize',
  deauthorize({
    appSecret,
    onDeauthorize: ({ userId }) => revokeSessions(userId),
  }),
);
```

The data deletion route verifies the signed request, calls `onDelete` and answers with the `url` and `confirmation_code` Meta expects. The status page at `url` shows the code and the state in English or Arabic, as plain HTML. Use a database-backed `StatusStore` in production.

The same handlers work with Fastify, Next.js, Hono, Bun, Deno and Workers through the Web `Request` API: see [frameworks](docs/frameworks.md), the [callbacks guide](docs/callbacks.md) and the [API reference](docs/api.md). [examples/express](examples/express) is a working app.

## Check your app before you submit

```
export META_APP_ID=1234567890
export META_APP_SECRET=...
npx @omarelnasherty/cleared doctor --deletion-url https://example.com/meta/deletion
```

The doctor reads your app settings through the Graph API, loads your privacy policy and terms the way a reviewer would, tests your webhook verification and sends your data deletion callback a signed test request. It prints a green check for what passed, an amber `!` for what to check by hand and a red cross for what blocks your submission, and exits with 1 when something is blocking. Add `--json` for CI. Details are in [docs/doctor.md](docs/doctor.md).

## Prepare each permission

```
npx @omarelnasherty/cleared playbook pages_messaging
```

A playbook lists what the reviewer needs to see, the screencast step by step and a reviewer notes template. It covers the Pages, Messenger, Instagram, WhatsApp and Login permissions; run `npx @omarelnasherty/cleared playbook` for the list, or see [docs/playbooks.md](docs/playbooks.md).

```
npx @omarelnasherty/cleared privacy-policy
```

Prints what a reviewer looks for in your privacy policy, as a [checklist](docs/privacy-policy.md). It doesn't write policy text for you.

## When you get rejected

Look up the exact message in [docs/rejections](docs/rejections/README.md). Each page explains what the message means and how to fix it. The doctor and the playbooks link to the matching page.

All the docs are in [docs/](docs/README.md), and build into a static site with `npm run docs`.

## Still stuck?

If you ran the doctor, fixed everything it found, and your app is still rejected, email me at [contact@omarelnasherty.com](mailto:contact@omarelnasherty.com) with the rejection message. I've taken apps through review for Messenger, Instagram and WhatsApp.

## Good to know

- cleared runs on your machine. Your app secret and tokens stay in your environment and are never sent anywhere except Meta's own API.
- Passing every check makes a rejection much less likely. It can't guarantee approval: the final call is always Meta's reviewer.
- Policy text is your responsibility. cleared checks that the required sections exist; it doesn't write legal text for you.

cleared is an independent project. It is not affiliated with, endorsed by, or sponsored by Meta Platforms, Inc.

## License

[MIT](LICENSE)
