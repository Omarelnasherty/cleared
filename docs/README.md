# cleared docs

cleared helps you get an app on Meta's platform through App Review: data deletion and deauthorize callbacks, a `doctor` that checks your app before you submit, and a playbook for each common permission.

```
npm install @omarelnasherty/cleared
npx @omarelnasherty/cleared doctor
```

## Guides

- [Callbacks](callbacks.md): how a data deletion request flows, where the URLs go in the App Dashboard, and how to test the callback before going live.
- [Frameworks](frameworks.md): `cleared init`, and the code for Express, Fastify, Next.js, Hono, Bun, Deno and Workers.
- [Doctor](doctor.md): what `cleared doctor` checks, how to test your data deletion callback, and the JSON report.
- [Playbooks](playbooks.md): what to prepare for each permission, and how to use a playbook for your submission.
- [Privacy policy checklist](privacy-policy.md): what a reviewer looks for in your privacy policy. It is a checklist, not legal text.
- [Rejection pages](rejections/README.md): one page for each message Meta sends about callbacks, webhooks, policy URLs and App Review, with the fix.

## Reference

- [API reference](api.md): the handlers, the status store, `parseSignedRequest` and the adapters.
- [examples/express](../examples/express): a working Express app you can run locally.

Passing every check makes a rejection less likely, but the final call is always Meta's reviewer. If you fixed everything the doctor found and your app is still rejected, see [Still stuck?](../README.md#still-stuck).
