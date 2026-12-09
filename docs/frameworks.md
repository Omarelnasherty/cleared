# Frameworks

The core handlers take a Web `Request` and return a `Response`. The Express, Fastify and Next.js adapters wrap them, and anything else that speaks the Web API can call them directly. Every example below serves three routes under `/meta`: the data deletion URL, the status page and the deauthorize URL. What each route does is in the [callbacks guide](callbacks.md), and every option is in the [API reference](api.md).

## Add the routes with init

```
npx @omarelnasherty/cleared init --url https://example.com
```

Run it in an Express or Next.js (App Router) project. It reads `package.json` to pick the framework, uses TypeScript when there is a `tsconfig.json`, and writes:

- Express: `meta.ts` or `meta.js` (in `src/` when you have one) with a `metaRouter` to mount with `app.use(metaRouter)`. JavaScript projects without `"type": "module"` get CommonJS, which needs Node.js 20.19 or later to load this ESM package.
- Next.js: `lib/meta.ts` with the store, the secret and your hooks, and a `route.ts` for each callback under `app/meta/`.

It never changes your existing files: a file that already exists is kept unless you pass `--force`. Add `--dry-run` to see the list first, or `--framework express|next` when it can't tell. The new `deleteUserData` and `revokeSessions` throw until you write them, so a callback can't report a deletion that didn't happen. The report ends with the next steps, including the URLs to paste in the App Dashboard.

The rest of this page is the code `init` writes, by hand, for each framework.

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

The middleware works with or without `express.urlencoded()` in front of it, on Express 4 and 5. A hook that throws gets a 500 response; any other error, such as a store that fails, goes to `next`. To mount any other Web handler, wrap it with `toExpress(handler)`.

[examples/express](../examples/express) is a working app you can run locally.

## Fastify

Register the `callbacks` plugin with a prefix:

```ts
import Fastify from 'fastify';
import { createMemoryStatusStore } from '@omarelnasherty/cleared';
import { callbacks } from '@omarelnasherty/cleared/fastify';

const app = Fastify();
const store = createMemoryStatusStore();
const appSecret = process.env.META_APP_SECRET!;

app.register(callbacks, {
  prefix: '/meta',
  deletion: {
    appSecret,
    statusUrl: 'https://example.com/meta/deletion-status',
    store,
    onDelete: ({ userId }) => deleteUserData(userId),
  },
  status: { store, appName: 'Example App' },
  deauthorize: {
    appSecret,
    onDeauthorize: ({ userId }) => revokeSessions(userId),
  },
});
```

That serves `POST /meta/deletion`, `GET /meta/deletion-status` and `POST /meta/deauthorize`. Leave out an option to skip its route. Meta posts the callbacks as forms, which Fastify doesn't read on its own, so the plugin adds a form parser inside its own scope; the rest of your app is unchanged. If you already registered `@fastify/formbody` or another form parser, the plugin uses that one.

To pick your own paths, use `dataDeletion`, `deletionStatus` and `deauthorize`, which return route handlers, and register a form parser for the POST routes yourself. `toFastify(handler)` wraps any other Web handler. Errors go to Fastify's error handler, and a hook that throws gets a 500 response. The adapter needs Fastify 5.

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

The adapter and `init` cover the App Router only. In a Pages Router project, create an `app/` folder, which works next to `pages/`, and run `init` again.

## Hono, Bun, Deno and Workers

Create the handlers once with the core API:

```ts
import {
  createDataDeletionHandler,
  createDeauthorizeHandler,
  createDeletionStatusHandler,
  createMemoryStatusStore,
} from '@omarelnasherty/cleared';

const store = createMemoryStatusStore();
const appSecret = process.env.META_APP_SECRET!;

const handleDeletion = createDataDeletionHandler({
  appSecret,
  statusUrl: 'https://example.com/meta/deletion-status',
  store,
  onDelete: ({ userId }) => deleteUserData(userId),
});
const handleStatus = createDeletionStatusHandler({ store, appName: 'Example App' });
const handleDeauthorize = createDeauthorizeHandler({
  appSecret,
  onDeauthorize: ({ userId }) => revokeSessions(userId),
});
```

Then pass them the raw request:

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

That object works as is with `bun run` and `deno serve`. On Workers, turn on the `nodejs_compat` compatibility flag for `node:crypto`, read the secret from the `env` binding, and keep statuses in KV or D1 instead of memory.
