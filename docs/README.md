# cleared docs

cleared helps you get an app on Meta's platform through App Review: data deletion and deauthorize callbacks, a `doctor` that checks your app before you submit, and a playbook for each common permission.

```
npm install @omarelnasherty/cleared
npx @omarelnasherty/cleared doctor
```

## Guides

- [Callbacks](callbacks.md): how a data deletion request flows, where the URLs go in the App Dashboard, and how to test the callback before going live.
- [Privacy policy checklist](privacy-policy.md): what a reviewer looks for in your privacy policy. It is a checklist, not legal text.
- [Rejection pages](rejections/README.md): one page for each message Meta sends about callbacks, webhooks, policy URLs and App Review, with the fix.

## Reference

The [README](../README.md) has the API for the handlers and the adapters, and the commands: `init`, `doctor`, `playbook` and `privacy-policy`. A working Express app is in [examples/express](../examples/express).

Passing every check makes a rejection less likely, but the final call is always Meta's reviewer. If you fixed everything the doctor found and your app is still rejected, see [Still stuck?](../README.md#still-stuck).
