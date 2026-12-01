# Privacy policy checklist

A reviewer opens your privacy policy URL and looks for a few things. This page lists them so you can check your policy before you submit. It is a checklist, not legal text: what your policy says, and whether it meets the laws that apply to you, is your responsibility.

The same list is in the CLI:

```
npx @omarelnasherty/cleared privacy-policy
```

`cleared doctor` checks the first item and looks for a mention of deletion. The rest needs a person to read the page.

## The checklist

- [ ] **The policy has a public URL and it is set in the App Dashboard.** Put it in App settings > Basic > Privacy Policy URL. It must load over HTTPS without a login, a cookie wall or a redirect to a sign-in page, from any country, and for crawlers too. A link that breaks later is also a violation, so keep it up. If it doesn't load, see [Invalid Privacy Policy URL](rejections/invalid-privacy-policy-url.md).
- [ ] **It is your own policy, for this app.** The page is clearly titled as a privacy policy and names you or your company. A policy that names another company, or a link to a platform or hosting provider policy, is not accepted.
- [ ] **It says what data you collect.** List the kinds of data you get, with examples: profile fields such as name and email, messages, page or account IDs, device and connection data. Include the data your app gets from Meta products through each permission you request.
- [ ] **It says how you process that data.** Where you store it, how long you keep it, and who else gets it, such as hosting providers, analytics or the businesses your app works for.
- [ ] **It says why you process it.** Give the purpose for each kind of data, in the same terms as your App Review submission. A reviewer compares the two, so a permission you request should match a use your policy describes.
- [ ] **It says how people can ask for their data to be deleted.** Give a specific way: a setting in your app, an email address or a form, and keep it working. If you have a [data deletion callback](callbacks.md), you can add that people can also ask from their Facebook settings, under Apps and Websites. Put this in the page HTML, not only in content added by JavaScript.
- [ ] **It matches what your app does today.** Read it again whenever you request a new permission or start keeping new data, and before each submission.

## Meta's pages

- [Privacy Policy Expectations](https://developers.facebook.com/docs/development/terms-and-policies/privacy-policy/)
- [Meta Platform Terms](https://developers.facebook.com/terms/)
