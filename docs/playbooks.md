# Playbooks

A playbook tells you what to prepare for one permission before you submit it for App Review: what the reviewer needs to see, the screencast step by step, and a reviewer notes template with `<placeholders>` to fill in.

```
npx @omarelnasherty/cleared playbook pages_messaging
```

Run `npx @omarelnasherty/cleared playbook` to list the permissions covered, and add `--json` for machine-readable output. The same data is available from the [API](api.md#playbooks-and-the-privacy-policy-checklist).

## Permissions covered

| Permission                           | Product          | Login                        | Request it with                            |
| ------------------------------------ | ---------------- | ---------------------------- | ------------------------------------------ |
| `business_management`                | Business Manager | Facebook Login for Business  | None                                       |
| `email`                              | Facebook Login   | Facebook Login               | None                                       |
| `instagram_business_basic`           | Instagram        | Business Login for Instagram | None                                       |
| `instagram_business_manage_messages` | Instagram        | Business Login for Instagram | `instagram_business_basic`                 |
| `pages_manage_metadata`              | Pages            | Facebook Login               | `pages_show_list`                          |
| `pages_messaging`                    | Messenger        | Facebook Login               | `pages_manage_metadata`, `pages_show_list` |
| `pages_read_engagement`              | Pages            | Facebook Login               | `pages_show_list`                          |
| `pages_show_list`                    | Pages            | Facebook Login               | None                                       |
| `public_profile`                     | Facebook Login   | Facebook Login               | None                                       |
| `whatsapp_business_management`       | WhatsApp         | Facebook Login for Business  | None                                       |
| `whatsapp_business_messaging`        | WhatsApp         | Facebook Login for Business  | `whatsapp_business_management`             |

## How to use one

1. **Check that you need it.** Request only the permissions your app uses. The `email` and `public_profile` playbooks start with whether you need App Review at all, since Consumer apps get Advanced Access to both automatically.
2. **Request the permissions it needs with it.** `pages_messaging`, for example, needs `pages_manage_metadata` and `pages_show_list` in the same submission.
3. **Make the API calls.** Each permission needs at least one successful API call in the 30 days before you submit. `cleared doctor` reminds you of this.
4. **Record the screencast.** Every screencast starts the same way: logged out, then the full login with the login in the table, and the permission dialog. Then follow the steps in the playbook. Show the flow in your own app, the way a user goes through it.
5. **Fill in the reviewer notes.** Replace every placeholder and describe the same steps the screencast shows. A reviewer compares the two.
6. **Check your privacy policy.** It should describe the data each permission gives you. See the [privacy policy checklist](privacy-policy.md).

If the submission comes back rejected, the playbook links to the [rejection page](rejections/README.md) for each App Review message, with the fix.

A complete submission makes a rejection less likely, but the reviewer always makes the final call.
