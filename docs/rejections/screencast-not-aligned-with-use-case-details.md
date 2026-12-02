# Screencast Not Aligned with Use Case Details

**Where you see it.** In the App Review results for your submission in the App Dashboard, as the reason next to a rejected permission. The reviewer's note under it often says the use case is allowed, but the screencast fails to demonstrate the end-to-end experience. Developers report it on several permissions of the same submission at once.

**What it means.** The reviewer read what you wrote about the permission, then watched the recording and couldn't follow that same story on screen. The use case itself is usually fine. What's missing is a part of the flow: the login, the permission dialog, the screen where your app uses the data, or the result of the action. Reviewers also try to repeat the steps themselves, so a recording they can't reproduce gets the same answer.

## Fix

1. **Record the whole flow, every time.** Start logged out, open your app, log in and show the permission dialog with the permission in it. Then go to the feature. A recording that starts inside the app, already logged in, is the most common cause.
2. **Show the permission doing its job.** Show the screen where your app reads or sends data with this permission, and the result where it lands: the reply on the receiving phone, the post on the Page, the Page list filled from the API. Showing a menu or a settings screen is not enough.
3. **Make the notes and the video tell the same story.** Write the reviewer notes as numbered steps that name the screens and buttons in the order the video shows them. If the notes describe a feature, the video has to show it.
4. **One recording per permission.** Don't reuse a video from another permission or an older submission. If one flow covers several permissions, still upload it for each and say in the notes where in the video each one is used.
5. **Make it easy to watch.** Record at 1080p or better with screen recording software, not a phone camera pointed at a screen. There is no need for audio. Add captions that say what each step shows, and translate the interface in the captions if it isn't in English.
6. **Let the reviewer repeat it.** The steps must work for someone outside your team: a public URL, a working login, and test data already in place. If people can sign up without the login you're reviewing, give a test account in the notes.

Run `cleared playbook <permission>` for the screencast steps and a reviewer notes template for each permission it covers. Following them makes a rejection less likely, but the reviewer always makes the final call.

## Source

- [Screen Recordings](https://developers.facebook.com/docs/app-review/submission-guide/screen-recordings), Meta for Developers: what a recording must show and how to make it.
- [Common Mistakes](https://developers.facebook.com/docs/apps/review/common-rejection-reasons/), Meta for Developers: why submissions are rejected when a permission has no recording or the app can't be reached.
- [Meta App Review resubmission pack](https://github.com/prak-gup/meegrow-social/pull/94), GitHub: the message on seven permissions of one submission.
- [Instagram account, account reach and Page posts in organic reporting](https://github.com/BBISMblockay/financehub/pull/1034), GitHub: the message with the reviewer's note about the end-to-end experience.
