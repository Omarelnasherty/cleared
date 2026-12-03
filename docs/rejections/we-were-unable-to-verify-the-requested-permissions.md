# While reviewing this submission, we were unable to verify the requested permissions

**Where you see it.** In the App Review results in the App Dashboard, under "Notes from your reviewer" for a rejected permission. The sentence goes on with the reason, for example "because we noticed that your use case details did not clearly explain or give guidance on how the permission was being used". An earlier variant reads "We were not able to approve the permission that you provided because the use case is unclear."

**What it means.** The reviewer tried to check the permission and couldn't, because the text you wrote for it didn't tell them where to look or what to do. It is about your use case details and reviewer notes, not about the permission being refused for your app. Developers who resubmit with the same notes report getting the same answer again, sometimes with a link to the permission's reference page and its allowed usage.

## Fix

1. **Start from the allowed usage.** Open the permission's page in the permissions reference and read its allowed usage. Describe your feature in those terms, and name the data your app reads or the action it takes with this permission. If your feature doesn't fit, see [the use case is invalid or not needed](we-have-determined-that-your-apps-use-case-is-invalid.md).
2. **Write the notes as steps.** Number them: where to open the app, how to log in, which button to press, what appears on screen and which call uses the permission. A paragraph about what your company does doesn't tell the reviewer how to verify anything.
3. **Explain each permission on its own.** Don't paste the same text for every permission in the submission. Say what this one does that the others don't.
4. **Give the reviewer a way in.** Add test credentials or the steps to create an account, and make sure the data the feature needs is already there, such as a connected Page or an existing conversation.
5. **Match the screencast.** The notes and the recording should walk through the same steps in the same order. See [Screencast Not Aligned with Use Case Details](screencast-not-aligned-with-use-case-details.md).
6. **Answer the note.** When you resubmit, address each point the reviewer raised. Resubmitting without changes usually ends the same way.

Run `cleared playbook <permission>` for a reviewer notes template for each permission it covers. Clear notes make a rejection less likely, but the reviewer always makes the final call.

## Source

- [Permissions Reference](https://developers.facebook.com/docs/permissions), Meta for Developers: the allowed usage for each permission.
- [Submission Guide](https://developers.facebook.com/docs/resp-plat-initiatives/individual-processes/app-review/submission-guide), Meta for Developers: what to include in an App Review submission.
- [App Review With Meta Will Never Pass](https://github.com/microsoft/m365-sample-connector-csharp-aspnet/issues/35), GitHub: three reviewer notes for one permission, with both wordings of the message.
