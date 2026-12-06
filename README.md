<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset=".github/assets/banner-dark.png">
    <img alt="cleared. Pass Meta App Review on the first try." src=".github/assets/banner-light.png" width="100%">
  </picture>
</p>

Getting an app through Meta App Review means the same work every time: a data deletion callback that verifies the signed request, a deauthorize callback, public policy pages, working webhooks, and a screencast that shows the reviewer exactly what they asked for. Most rejections come from one of those being missing or slightly wrong.

cleared does that work for you:

- **Callbacks.** Data deletion and deauthorize handlers for Express, Next.js and anything that speaks the Web `Request` API, with the status page Meta expects.
- **Doctor.** `npx @omarelnasherty/cleared doctor` reads your app settings through the Graph API, tests your URLs, webhooks and callbacks, and tells you what will get you rejected before you submit.
- **Playbooks.** For each common permission: what the reviewer needs to see, the screencast steps, and a template for the reviewer notes.

> **Status:** 0.3.0, early development. The callbacks are ready: signed request parsing, the data deletion and deauthorize handlers, the status page and the Express and Next.js adapters, with an [example app](examples/express), a [callbacks guide](docs/callbacks.md) and the first [rejection pages](docs/rejections/README.md), and `cleared init` adds them to an Express or Next.js project. `cleared doctor` checks the environment, the app settings it can read through the Graph API, your policy pages, your webhook subscriptions and, with `--deletion-url`, your data deletion callback, and lists what you need to check by hand. `cleared playbook` covers the Pages, Messenger, Instagram, WhatsApp and Login permissions: `pages_show_list`, `pages_messaging`, `pages_manage_metadata`, `pages_read_engagement`, `instagram_business_basic`, `instagram_business_manage_messages`, `whatsapp_business_messaging`, `whatsapp_business_management`, `business_management`, `email` and `public_profile`. `cleared privacy-policy` lists what a reviewer looks for in your privacy policy. Follow the [roadmap](ROADMAP.md) for the rest.

## Install

```
npm install @omarelnasherty/cleared
```

Requires Node.js 20 or later.

## Add the callbacks to your project

```
npx @omarelnasherty/cleared init --url https://example.com
```

Run it in an Express or Next.js (App Router) project. It reads `package.json` to pick the framework, uses TypeScript when there is a `tsconfig.json`, and adds the files for the three routes under `/meta`:

- Express: `meta.ts` or `meta.js` (in `src/` when you have one) with a `metaRouter` to mount with `app.use(metaRouter)`. JavaScript projects without `"type": "module"` get CommonJS, which needs Node.js 20.19 or later to load this ESM package.
- Next.js: `lib/meta.ts` with the store, the secret and your hooks, and a `route.ts` for each callback under `app/meta/`.

It never changes your existing files: a file that already exists is kept unless you pass `--force`. Add `--dry-run` to see the list first, or `--framework express|next` when it can't tell. The new `deleteUserData` and `revokeSessions` throw until you write them, so a callback can't report a deletion that didn't happen. The report ends with the next steps, including the URLs to paste in the App Dashboard.

## Data deletion callback

```ts
import { createDataDeletionHandler } from '@omarelnasherty/cleared';

export const handleDeletion = createDataDeletionHandler({
  appSecret: process.env.META_APP_SECRET!,
  statusUrl: 'https://example.com/deletion-status',
  onDelete: async ({ userId }) => {
    await deleteUserData(userId);
  },
});
```

The handler takes a Web `Request` and returns a `Response` with `url` and `confirmation_code`.

Serve the status page at the `statusUrl`, with the same store:

```ts
import {
  createDataDeletionHandler,
  createDeletionStatusHandler,
  createMemoryStatusStore,
} from '@omarelnasherty/cleared';

const store = createMemoryStatusStore();

export const handleDeletion = createDataDeletionHandler({ /* ... */ store });
export const handleStatus = createDeletionStatusHandler({ store, appName: 'Example App' });
```

The page is plain HTML without scripts. It shows the confirmation code and the state, in English or Arabic (`?lang=ar`, or the browser language).

## Deauthorize callback

```ts
import { createDeauthorizeHandler } from '@omarelnasherty/cleared';

export const handleDeauthorize = createDeauthorizeHandler({
  appSecret: process.env.META_APP_SECRET!,
  onDeauthorize: async ({ userId }) => {
    await revokeSessions(userId);
  },
});
```

It verifies the signed request, calls `onDeauthorize` and answers 200.

## Express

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

The middleware works with or without `express.urlencoded()` in front of it, on Express 4 and 5. Errors from your hooks go to `next`. To mount any other Web handler, wrap it with `toExpress(handler)`.

## Next.js

With the App Router, each callback is a route file:

```ts
// lib/meta.ts
import { createMemoryStatusStore } from '@omarelnasherty/cleared';

export const store = createMemoryStatusStore();
export const appSecret = process.env.META_APP_SECRET!;
```

```ts
// app/meta/deletion/route.ts
import { dataDeletion } from '@omarelnasherty/cleared/next';
import { appSecret, store } from '@/lib/meta';

export const { POST } = dataDeletion({
  appSecret,
  statusUrl: 'https://example.com/meta/deletion-status',
  store,
  onDelete: ({ userId }) => deleteUserData(userId),
});
```

```ts
// app/meta/deletion-status/route.ts
import { deletionStatus } from '@omarelnasherty/cleared/next';
import { store } from '@/lib/meta';

export const { GET } = deletionStatus({ store, appName: 'Example App' });
```

```ts
// app/meta/deauthorize/route.ts
import { deauthorize } from '@omarelnasherty/cleared/next';
import { appSecret } from '@/lib/meta';

export const { POST } = deauthorize({
  appSecret,
  onDeauthorize: ({ userId }) => revokeSessions(userId),
});
```

The routes need the Node.js runtime, which is the default; the Edge runtime has no `node:crypto`. On serverless hosts the in-memory store doesn't survive between requests, so pass a `StatusStore` backed by your database.

## Hono, Bun, Deno and Workers

The core handlers take a Web `Request` and return a `Response`, so no adapter is needed:

```ts
// Hono
app.post('/meta/deletion', (c) => handleDeletion(c.req.raw));
app.get('/meta/deletion-status', (c) => handleStatus(c.req.raw));
app.post('/meta/deauthorize', (c) => handleDeauthorize(c.req.raw));
```

```ts
// Bun, Deno and Cloudflare Workers
const routes: Record<string, (request: Request) => Promise<Response>> = {
  '/meta/deletion': handleDeletion,
  '/meta/deletion-status': handleStatus,
  '/meta/deauthorize': handleDeauthorize,
};

export default {
  fetch(request: Request): Promise<Response> | Response {
    const route = routes[new URL(request.url).pathname];
    return route ? route(request) : new Response('Not found', { status: 404 });
  },
};
```

That object works as is with `bun run` and `deno serve`. On Workers, turn on the `nodejs_compat` compatibility flag for `node:crypto`, and keep statuses in KV or D1 instead of memory.

## Doctor

```
export META_APP_ID=1234567890
export META_APP_SECRET=...
npx @omarelnasherty/cleared doctor
```

It reads your app settings through the Graph API with an app access token and checks the privacy policy URL, terms of service URL, app icon, category, app domains and deauthorize callback URL.

Then it loads your privacy policy and terms of service the way a reviewer would. A page must use HTTPS, load without a login and not redirect to a sign-in page. The privacy policy should also explain how people can ask for their data to be deleted; if the doctor can't find a mention of deletion in the page HTML, it asks you to check by hand.

It also reads your webhook subscriptions. An inactive subscription or a callback that isn't reachable over HTTPS is blocking. To test the verification handshake, it sends each callback a `GET` with `hub.mode=subscribe`, a random `hub.challenge` and a random `hub.verify_token`. Your real verify token is never sent, so a correct endpoint answers 403; if it echoes the challenge, the doctor asks you to fix the token check.

When a finding matches a message Meta shows, the report links to the [rejection page](docs/rejections/README.md) for it.

To test your data deletion callback, pass its URL:

```
npx @omarelnasherty/cleared doctor --deletion-url https://example.com/meta/deletion
```

The doctor signs a test request with your app secret, the same way Meta does, for user ID `0`, and posts it to the URL. It expects a 200 with a JSON `url` and `confirmation_code`, and then loads the status page at that `url`. It also sends a request with a wrong signature, which your callback should reject. Your `onDelete` runs for user `0`, so make sure it does nothing for a user it doesn't know.

Some requirements can't be read through the API, so every report also lists them as checks to do by hand: a successful API call with each permission you request in the 30 days before you submit, business verification if you need advanced access, and switching to Live mode only after approval.

It prints a report with a green check for what passed, an amber `!` for what you need to check by hand and a red cross for what blocks your submission. It exits with 1 when something is blocking, so you can run it in CI. Add `--json` for a machine-readable report.

The secret is only read from the environment. The doctor sends it only to graph.facebook.com and never prints it or writes it anywhere. The test request to your callback carries a signature made with the secret, never the secret itself.

## Playbooks

```
npx @omarelnasherty/cleared playbook pages_messaging
```

A playbook tells you what the reviewer needs to see for one permission, the screencast step by step, and a reviewer notes template with `<placeholders>` to fill in. Every screencast starts the same way: logged out, then the full login, with Facebook Login, Facebook Login for Business for the WhatsApp permissions, or Business Login for Instagram for the Instagram ones. A playbook also names the permissions to request with it: `pages_messaging` needs `pages_manage_metadata` and `pages_show_list`. The `email` and `public_profile` playbooks start with whether you need App Review at all, since Consumer apps get Advanced Access to both automatically. Run `npx @omarelnasherty/cleared playbook` to list the permissions covered so far, and add `--json` for machine-readable output.

## Privacy policy

```
npx @omarelnasherty/cleared privacy-policy
```

Prints what a reviewer looks for in your privacy policy: a public URL, your own policy for this app, what data you collect, how and why you process it, how people can ask for deletion, and whether it still matches your app. The doctor checks the URL and looks for a mention of deletion; the rest is for you to read. The same list is in [docs/privacy-policy.md](docs/privacy-policy.md). It doesn't write policy text for you.

## Callbacks guide

[docs/callbacks.md](docs/callbacks.md) covers where the URLs go in the App Dashboard, what to change before going live, and how to test with a signed request. [examples/express](examples/express) is a working app you can run locally. If Meta reports a problem with a callback, a webhook, your privacy policy URL, your screencast or your reviewer notes, look up the exact message in [docs/rejections](docs/rejections/README.md).

The pages in `docs/` also build into a static site with `npm run docs`, written to `site/`.

## Still stuck?

If you ran the doctor, fixed everything it found, and your app is still rejected, email me at [contact@omarelnasherty.com](mailto:contact@omarelnasherty.com) with the rejection message. I've taken apps through review for Messenger, Instagram and WhatsApp.

## Good to know

- cleared runs on your machine. Your app secret and tokens stay in your environment and are never sent anywhere except Meta's own API.
- Passing every check makes a rejection much less likely. It can't guarantee approval: the final call is always Meta's reviewer.
- Policy text is your responsibility. cleared checks that the required sections exist; it doesn't write legal text for you.

cleared is an independent project. It is not affiliated with, endorsed by, or sponsored by Meta Platforms, Inc.

## License

[MIT](LICENSE)
