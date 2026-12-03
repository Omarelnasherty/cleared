# We have determined that your app's use case for the requested permission or feature is invalid or is not needed to support its core functionality

**Where you see it.** In the App Review results in the App Dashboard, as the reviewer's note on a rejected permission or feature. Developers also report the rejection reason `Disallowed Use Case` for a permission their app asked for but didn't use.

**What it means.** The reviewer understood what you described and decided the permission doesn't belong in it. Either the use case is outside what the permission allows, or your app can do what you showed without it. A common case is asking for a read permission next to a broader one that already covers the same data, or for a permission whose feature isn't in the app yet.

## Fix

1. **Check that you need it.** Look for every call in your code that depends on this permission. If none of your features breaks without it, remove it from the login scopes and from the submission. Asking for permissions you don't use is a common reason for rejection.
2. **Check for overlap.** If another permission you already have covers the same data or action, drop the narrower one.
3. **Compare with the allowed usage.** Read the permission's page in the permissions reference. If your use case isn't on it, find the permission that matches what your app does, or change the feature.
4. **Ship the feature before you ask.** If the permission is for something that isn't built yet, build it first. The reviewer has to see the app use the permission.
5. **Resubmit with a clearer case.** If you believe the use case is valid, resubmit with notes that name the feature, say why it needs this permission, and how it helps the user, and a screencast that shows it. See [While reviewing this submission, we were unable to verify the requested permissions](we-were-unable-to-verify-the-requested-permissions.md) for how to write the notes.

Run `cleared playbook <permission>` to see what the reviewer expects for each permission it covers. A narrower submission makes a rejection less likely, but the reviewer always makes the final call.

## Source

- [Permissions Reference](https://developers.facebook.com/docs/permissions), Meta for Developers: the allowed usage for each permission.
- [Common Mistakes](https://developers.facebook.com/docs/apps/review/common-rejection-reasons/), Meta for Developers: why submissions with permissions the app doesn't need are rejected.
- [facebookbusiness: remove ads_read scope](https://github.com/Appmixer-ai/appmixer-connectors/pull/1034), GitHub: the reviewer's note for `ads_read`, dropped because `ads_management` covers it.
- [Drop instagram_manage_comments scope](https://github.com/dmpl6454/Posting-Automation/pull/89), GitHub: `Disallowed Use Case` for a permission the app didn't use yet.
