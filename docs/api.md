# API reference

Everything is exported from `@omarelnasherty/cleared`, except the adapters, which live in `@omarelnasherty/cleared/express`, `@omarelnasherty/cleared/fastify` and `@omarelnasherty/cleared/next`. The package is ESM only and needs Node.js 20 or later, or a runtime with `node:crypto` and the Web `Request` API. How the pieces fit together is in the [callbacks guide](callbacks.md).

## Handlers

Each handler takes a Web `Request` and returns a `Promise<Response>`.

### createDataDeletionHandler(options)

```ts
import { createDataDeletionHandler } from '@omarelnasherty/cleared';

const handleDeletion = createDataDeletionHandler({
  appSecret: process.env.META_APP_SECRET!,
  statusUrl: 'https://example.com/meta/deletion-status',
  onDelete: async ({ userId, confirmationCode }) => {
    await deleteUserData(userId);
  },
});
```

| Option          | Type               | Description                                                                                                          |
| --------------- | ------------------ | -------------------------------------------------------------------------------------------------------------------- |
| `appSecret`     | `string`           | Your app secret. Read it from the environment.                                                                       |
| `statusUrl`     | string or function | The public status page. A string gets the code added as `?code=`; a function gets the code and returns the full URL. |
| `onDelete`      | function           | Gets `{ userId, confirmationCode }` and deletes the user's data. `userId` is the app-scoped ID. It may be async.     |
| `store`         | `StatusStore`      | Where statuses are kept. Defaults to a new in-memory store.                                                          |
| `maxAgeSeconds` | `number`           | Reject signed requests older than this. Default `3600`.                                                              |

Responses:

- `200` with `{ "url": "...", "confirmation_code": "..." }` after `onDelete` returns. The status is `completed`.
- `400` with `{ "error": "..." }` when the body has no valid `signed_request`: missing, malformed, wrong signature, wrong algorithm, too old, or no `user_id`. `onDelete` is not called.
- `405` for any method other than `POST`.
- `500` with `{ "error": "Deletion failed" }` when `onDelete` throws. The status is `failed`.

### createDeletionStatusHandler(options)

```ts
import { createDeletionStatusHandler } from '@omarelnasherty/cleared';

const handleStatus = createDeletionStatusHandler({ store, appName: 'Example App' });
```

| Option    | Type          | Description                                                     |
| --------- | ------------- | --------------------------------------------------------------- |
| `store`   | `StatusStore` | The same store the data deletion handler writes to.             |
| `appName` | `string`      | Shown at the bottom of the page, for example your company name. |

It serves a plain HTML page for `?code=`, in English or Arabic (`?lang=en`, `?lang=ar`, then `Accept-Language`). It answers `400` when the code is missing and `404` when the code is unknown.

### createDeauthorizeHandler(options)

```ts
import { createDeauthorizeHandler } from '@omarelnasherty/cleared';

const handleDeauthorize = createDeauthorizeHandler({
  appSecret: process.env.META_APP_SECRET!,
  onDeauthorize: async ({ userId }) => {
    await revokeSessions(userId);
  },
});
```

| Option          | Type     | Description                                                        |
| --------------- | -------- | ------------------------------------------------------------------ |
| `appSecret`     | `string` | Your app secret. Read it from the environment.                     |
| `onDeauthorize` | function | Gets `{ userId }` when the user removes your app. It may be async. |
| `maxAgeSeconds` | `number` | Reject signed requests older than this. Default `3600`.            |

It answers `200` after `onDeauthorize` returns, `400` for a bad signed request, `405` for other methods and `500` when the hook throws.

## Status store

```ts
interface StatusStore {
  get(code: string): DeletionStatus | undefined | Promise<DeletionStatus | undefined>;
  set(code: string, status: DeletionStatus): void | Promise<void>;
}

interface DeletionStatus {
  state: 'pending' | 'completed' | 'failed';
  createdAt: number; // Unix time in seconds
}
```

`createMemoryStatusStore()` returns a store kept in process memory. It is fine for one long-running server and for tests. For anything else, implement the two methods with your database, keyed by the confirmation code.

## parseSignedRequest(signedRequest, appSecret, options?)

Verifies a `signed_request` value with HMAC-SHA256 and returns its decoded payload, with `algorithm`, `issued_at` and `user_id`. It throws a `SignedRequestError` when the format, the signature, the algorithm or the age is wrong. Options: `maxAgeSeconds` (default `3600`). The handlers use it; call it yourself only if you build your own route.

```ts
import { parseSignedRequest, SignedRequestError } from '@omarelnasherty/cleared';

try {
  const signedRequest = String(form.get('signed_request') ?? '');
  const { user_id } = parseSignedRequest(signedRequest, process.env.META_APP_SECRET!);
} catch (error) {
  if (error instanceof SignedRequestError) return new Response(error.message, { status: 400 });
  throw error;
}
```

## Adapters

| Import                            | Exports                                                                   | Returns                                  |
| --------------------------------- | ------------------------------------------------------------------------- | ---------------------------------------- |
| `@omarelnasherty/cleared/express` | `dataDeletion`, `deletionStatus`, `deauthorize`, `toExpress`              | Express middleware                       |
| `@omarelnasherty/cleared/fastify` | `callbacks`, `dataDeletion`, `deletionStatus`, `deauthorize`, `toFastify` | A plugin, or Fastify route handlers      |
| `@omarelnasherty/cleared/next`    | `dataDeletion`, `deletionStatus`, `deauthorize`                           | `{ POST }` or `{ GET }` for a route file |

The adapter functions take the same options as the core handlers. `toExpress(handler)` and `toFastify(handler)` wrap any Web handler for their framework. The Fastify `callbacks` plugin takes `deletion`, `status` and `deauthorize` options and adds a route for each one given. Express and Fastify are optional peer dependencies, each needed only for its own adapter. Examples are on the [frameworks page](frameworks.md).

## Playbooks and the privacy policy checklist

The data behind `cleared playbook` and `cleared privacy-policy`, for your own tooling:

- `listPlaybooks()` returns every `Playbook`, sorted by permission.
- `getPlaybook(permission)` returns one, or `undefined`.
- `formatPlaybook(playbook, { color? })` returns the text the CLI prints.
- `screencastStart(login)` returns the login steps every screencast opens with.
- `privacyPolicyChecklist()` returns the checklist as `PolicyCheck` objects, and `formatPrivacyPolicyChecklist({ color? })` the text the CLI prints. `PRIVACY_POLICY_DOCS` lists Meta's pages on privacy policies.

`version` is the package version.
