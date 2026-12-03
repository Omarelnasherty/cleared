# Rejection pages

When Meta tells you something is wrong with your app, the message is often short and doesn't say what to change. Each page here is titled with the exact message, says where you see it, and gives the fix.

A message gets a page only when its wording appears in Meta's documentation or in a public report from a developer who saw it. Each page links to that source. If you got a message that isn't listed, send the exact text and where it appeared to [contact@omarelnasherty.com](mailto:contact@omarelnasherty.com).

## Data deletion callback

| Message                                                                             | Where you see it                                                         |
| ----------------------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| [Unable to confirm request was received](unable-to-confirm-request-was-received.md) | A user's Facebook settings, after they ask your app to delete their data |
| [User Data Deletion Request](user-data-deletion-request.md)                         | An email in your developer inbox                                         |

## Deauthorize callback

Meta doesn't report failed deauthorize calls: it sends the request once and doesn't show an error to you or the user. If your hook never runs, check the URL in the Facebook Login settings and test it with a signed request as described in the [callbacks guide](../callbacks.md#test-it).

## App settings and policy URLs

| Message                                                                                                                                                                   | Where you see it                                                       |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| [Invalid Privacy Policy URL](invalid-privacy-policy-url.md)                                                                                                               | The App Dashboard, when you switch the app to Live mode                |
| [We've noticed your app is missing a privacy policy URL or has a privacy policy URL that is returning an error](weve-noticed-your-app-is-missing-a-privacy-policy-url.md) | An email or developer notification about an app that is already set up |

## Webhooks

| Message                                                                                                                                               | Where you see it                                           |
| ----------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------- |
| [The URL couldn't be validated. Callback verification failed with the following errors](the-url-couldnt-be-validated-callback-verification-failed.md) | The App Dashboard, when you verify and save a callback URL |
| [The URL couldn't be validated. Response does not match challenge](the-url-couldnt-be-validated-response-does-not-match-challenge.md)                 | The App Dashboard, when you verify and save a callback URL |

## App Review

| Message                                                                                                                                                                                                       | Where you see it                                         |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------- |
| [Screencast Not Aligned with Use Case Details](screencast-not-aligned-with-use-case-details.md)                                                                                                               | The App Review results, next to a rejected permission    |
| [While reviewing this submission, we were unable to verify the requested permissions](we-were-unable-to-verify-the-requested-permissions.md)                                                                  | The reviewer's notes on a rejected permission            |
| [We have determined that your app's use case for the requested permission or feature is invalid or is not needed to support its core functionality](we-have-determined-that-your-apps-use-case-is-invalid.md) | The reviewer's notes on a rejected permission or feature |

## From the CLI

When a `cleared doctor` finding matches one of these messages, the report links to its page, in the text output and as `docs` in the JSON. `cleared playbook` links to the App Review pages.

## Format

Every page has the same parts:

1. The title is the message, copied exactly.
2. **Where you see it** and **What it means**, in a few lines.
3. **Fix**, as a list of things to check, most common first.
4. **Source**, links to the official page or the public report the wording comes from.
