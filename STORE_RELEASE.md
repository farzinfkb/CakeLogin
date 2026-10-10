# Chrome Web Store — Release Checklist & Notes

_Current version: 3.1.0 — supports ChatGPT, Canva, Claude, GitHub, Twitter/X,
Grok, LinkedIn, Semrush, Keyword Tool, Mangools, WordHero, Perplexity, DataCamp,
Skillshare, Grammarly, QuillBot, Wordtune, CapCut, Strava, TickTick and Headspace._

## ✅ Fixed in code

- **No remote code / no external resources.** Removed Google Fonts and jsDelivr
  font links; the UI now uses system fonts only. The extension loads nothing from
  third-party servers (MV3 "no remote code" compliant, better privacy).
- **Proper icons.** Source PNGs (16/32/48/128) live in `public/icons/` and are
  emitted to `dist/icons/` by the build; the manifest references them in both
  `icons` and `action.default_icon`.
- **Manifest metadata.** Added `author`, `homepage_url`, and a clearer, accurate
  `description`.
- **Minimal permissions.** Only `cookies` + `storage`, with host permissions scoped
  to the supported sites.

## 📋 You must provide in the Store listing

1. **Privacy policy URL** — host `PRIVACY.md` at a public URL (e.g. a public GitHub
   repo + GitHub Pages, or a public Gist) and paste the link in the Developer
   Dashboard → Privacy tab. **Required**, because the extension handles authentication
   data.
2. **Permission justifications** (Privacy tab). Suggested text:
   - `cookies`: "Read and set the user's own session cookies for the supported
     sites so the user can export a session and re-apply it to sign in."
   - `storage`: "Store the user's language and theme preference locally."
   - Host permissions: "Required by the cookies API to read/write cookies for the
     specific sites the extension supports."
   - Remote code use: **No**, the extension does not use remote code.
3. **Data usage disclosures** (Privacy tab): declare that it handles
   "Authentication information", processed locally, **not sold or transferred**.
4. **Screenshots** (1280×800 or 640×400) and a 128×128 store icon.

## ⚠️ Policy risks you should weigh before submitting

These are **not code bugs** — they are review/approval risks specific to what this
extension does:

1. **Session/cookie transfer is heavily scrutinized.** Extensions whose purpose is to
   export and import login sessions can be rejected under the "facilitating
   unauthorized access / account sharing" area of the Developer Program Policies,
   especially if the exported session is meant to be used by a *different* person or on
   a *different* account. If the use case is **the same user moving their own session
   between their own browsers/devices**, make that explicit in the listing description.
2. **Third-party trademarks** ("ChatGPT", "Canva", "Claude", "GitHub") in the name,
   description, or icon. Nominative use ("works with ChatGPT") is usually acceptable,
   but the listing must **not imply endorsement or affiliation**. Keep the product
   name generic (currently "CakeLogin" — good) and avoid using those logos in the
   icon.
3. **Target sites' Terms of Service.** ChatGPT/OpenAI, Canva, etc. generally prohibit
   account/credential sharing. Even if Google approves the extension, distributing it
   could violate those ToS. This is a legal consideration for you, not a Google rule.

## Packaging (Chrome Web Store)

```bash
npm ci
npm run build     # outputs the unpacked extension into dist/
npm run zip       # creates cakelogin-<version>.zip from dist/
```

Upload `cakelogin-<version>.zip` in the Developer Dashboard. Only `dist/` is the
shippable extension — `src/`, `tests/`, configs and `node_modules/` are **not** part of
the package. (CI also produces this zip on every push and on each `v*` tag.)

## Packaging (Firefox / AMO)

```bash
npm run build:firefox   # outputs dist-firefox/ with a Firefox MV3 manifest
npm run lint:ext        # web-ext lint (must be clean)
npm run zip:firefox     # creates cakelogin-firefox-<version>.zip
```

AMO notes:

- **Source code upload.** AMO requires reviewable source for minified/bundled code.
  Submit the repository (or a source archive) together with exact build steps:
  `npm ci && npm run build:firefox`. This README/CHANGELOG and `package.json` scripts
  document that.
- **Data collection.** The Firefox manifest declares
  `browser_specific_settings.gecko.data_collection_permissions: { required: ["none"] }`
  — the extension collects/transmits no user data. Keep the AMO data-collection answers
  consistent with this.
- **Host permissions are optional on Firefox** and are requested at runtime the first
  time you Export/Apply for a service; approve the prompt for cookies to work.
- **Bundled font license.** The Vazirmatn font ships under the SIL Open Font License;
  its `OFL.txt` is bundled next to the fonts in `public/fonts/` (→ `dist/fonts/`), as the
  license requires.
- **Version bumps.** Neither store accepts a re-used version. Bump `package.json`
  (the manifest version is derived from it) before each submission; the release workflow
  enforces that the git tag matches.
