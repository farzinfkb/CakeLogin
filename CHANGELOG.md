# Changelog

All notable changes to this project are documented here.
The format is based on [Keep a Changelog](https://keepachangelog.com/).

## [Unreleased]

### Changed

- **Install guide rewritten (README.md / README.fa.md).** A "Download the latest
  version" link now sits at the top of both READMEs. The install section links to
  the correct repository (the old `PaydarExtention` link is gone), explains which
  release asset to download and which to skip, lists the minimum browser
  versions, and adds update and troubleshooting steps.
- **New license.** CakeLogin is no longer released under MIT. Personal use is
  free. Forks and modified versions are allowed if their source is public, they
  credit CakeLogin with a link to this repository, and they keep the same
  license. Selling it needs written permission. See `LICENSE`.

## [3.3.0] — 2026-10-14

### Security

- **ChatGPT export no longer leaks the access token.** Export now writes only
  what import needs (`sessionToken`, `account.id`, `user.id`, `user.name`) instead
  of the whole `/api/auth/session` response, which also carried the bearer
  `accessToken`, the email address and other profile data.

### Fixed

- **Apply always asks first.** Applying signs out every current account of that
  service in this browser, so a confirmation is now shown for every valid
  payload. The old per-service `confirmApply` flag was never set and is removed.
- **Unverified sessions are flagged.** For services without a known auth cookie,
  an export or apply with no session-like cookie now succeeds with a warning
  ("may not be signed in") instead of a plain success message.
- Foreign Cloudflare cookies (`cf_clearance`, `__cf_bm`) are never imported, even
  when the browser has no local ones.
- Millisecond-scale `expirationDate` values from other tools are converted to
  seconds instead of producing cookies that expire in the far future.
- A missing `hostOnly` is inferred from the domain's leading dot instead of
  turning every such cookie into a domain-wide cookie.
- The loose-text ChatGPT parser takes the user's name from the `user` object and
  handles escaped quotes.
- The `oai-gn` display-name cookie now gets the same 180-day expiration as the
  other ChatGPT cookies.
- Envelopes with a version below 1 (or a fractional version) are rejected.
- "Wrong service" errors now name the detected service in both directions
  (a ChatGPT token pasted into a cookie service, and vice versa).
- The textarea is cleared after a successful apply even when the pasted text had
  leading or trailing whitespace.
- On Firefox, only tabs in the cookie store the session was written to are
  reloaded, so tabs in other containers aren't refreshed.
- The service picker closes when focus leaves it with Tab.
- The theme follows the system colour scheme until the user picks one.
- Code formatting fixed so the CI `format:check` step passes again; corrected the
  extension description (it listed Google, which isn't supported, and only 7 of
  the 21 services) and stale comments.

## [3.2.0] — 2026-10-11

### Changed

- **Service logos in the picker.** Each service now shows its logo — a white
  glyph on the brand-coloured squircle — instead of a plain coloured dot. 13
  marks come from Simple Icons (icon files published under CC0); 7 more
  (LinkedIn, Keyword Tool, CapCut, Grok, QuillBot, Wordtune and WordHero) are
  bundled as monochrome glyphs under `public/logos/`, each derived from the
  service's own logo and used only to identify that service. A service without a
  logo falls back to a letter monogram (e.g. Mangools → "M") rather than a blank
  disc. `setDot` renders whichever applies (inline path, image, or monogram).

## [3.1.0] — 2026-10-08

### Changed

- **Redesigned service picker.** With the longer service list, the row of radio
  chips is replaced by a polished dropdown: a trigger showing the current
  service (brand-coloured app-icon dot) that opens a spring-animated, searchable,
  scrollable list. Each option carries a brand squircle with a soft matching
  glow; the current selection is marked with a subtle accent tint and a check
  rather than a loud fill. Full keyboard navigation (↑/↓/Home/End to move, Enter
  to choose, Esc to close) with a cursor shared between pointer and keyboard, a
  leading search icon, a custom scrollbar, and `prefers-reduced-motion` support.
  Hidden radio inputs keep the selection state, so the picker scales to any
  number of services. New localised `searchService` / `noServiceMatch` strings
  in all five locales.
- **Service lineup reworked.** Removed the **Google** tab — Google's Device
  Bound Session Credentials (DBSC) bind the session to the original device's
  hardware key, so copied cookies are rejected server-side and both browsers get
  signed out; cookie transfer can't work there by design.
- **Added 15 services:** LinkedIn, Semrush, Keyword Tool, Mangools, WordHero,
  Perplexity, DataCamp, Skillshare, Grammarly, QuillBot, Wordtune, CapCut,
  Strava, TickTick and Headspace — each a cookie-based entry in the platform
  registry (`host_permissions`, the popup switcher and docs derive from it).
  Confirmed auth-cookie names gate export/rollback where known (LinkedIn
  `li_at`, Perplexity `__Secure-next-auth.session-token`, Grammarly `grauth`,
  Strava `_strava4_session`); the rest omit `criticalCookies`.

## [3.0.0] — 2026-10-06

### Changed

- **Rebranded to CakeLogin**: new logo, extension name, popup title (all
  locales), npm package name, Firefox `gecko.id` (`cakelogin@farzink.com`) and
  zip filenames. Removed the Telegram handle/links everywhere. Brand source
  assets moved to `assets/brand/`.
- Footer shows the Lion & Sun flag (`public/flag-iran.svg`); Google tab accent
  is red (it's mostly used for YouTube).
- The popup's styles moved out of the inline `<style>` block into a dedicated
  `src/popup/popup.css` (bundled by Vite), shrinking `popup.html` from ~650 to
  ~90 lines — easier to maintain and allows a stricter CSP later.
- Accessibility labels are now localised: the logo/flag `alt` text and the
  theme-toggle, language, service and session-data `aria-label`s follow the
  selected language (new `aria*` keys in all five locales) instead of being
  English-only.

### Testing

- **Playwright e2e** (`npm run test:e2e`): loads the built extension into a
  real Chromium profile and drives the popup — service list, API-link
  visibility, theme toggle + persistence, language switch (RTL, localised text
  and aria-labels) + persistence, and the empty / malformed-JSON / logged-out
  error paths (a full popup → worker → strategies round-trip) and a successful
  export seeded with `context.addCookies`. Runs in CI as a separate `e2e` job
  (Chromium build; the Firefox build is covered by `web-ext lint`).

### Added

- Per-platform `criticalCookies` from real sessions: ChatGPT
  (`__Secure-next-auth.session-token`, prefix-matched for chunks), Google
  (`SID`, `__Secure-1PSID`), Canva (`CUI`), Grok (`sso`, `sso-rw`).
- Bundled Vazirmatn font now ships its `OFL.txt` license (`public/fonts/`).
- Clear `fpiUnsupported` error on Firefox First-Party Isolation instead of a
  misleading "rollback failed".

### Security & robustness

- An export is flagged as **full account access** in the UI, and the privacy
  policy spells out the risk; the exported text is unencrypted — treat it like a
  password.
- The background worker ignores messages whose `sender.id` isn't this
  extension; `runtime.sendMessage` failures are caught and surfaced instead of
  becoming unhandled rejections.
- Cookies keep their **store** (`storeId`) on import, so Firefox containers /
  incognito are no longer merged into the default store.
- **CHIPS / partitioned cookies** round-trip: first-party partitioned cookies
  are read, exported, cleared and re-applied with their `partitionKey`, instead
  of being invisible to a plain `getAll` and left behind. Degrades gracefully on
  browsers without partition support — a partitioned cookie is forced `Secure`
  (Chrome rejects it otherwise), and a failed partitioned `remove` is best-effort
  so it can't abort an apply into a rollback.
- ChatGPT apply preserves the Cloudflare cookies (`cf_clearance`, `__cf_bm`).
- Stricter cookie validation (rejects NaN/negative/∞ `expirationDate` and
  non-boolean flags); `minimum_chrome_version` set; host permissions are
  HTTPS-only.
- Release/CI now reference the `cakelogin-*.zip` artifacts (the rename broke the
  old `session-login-*.zip` glob).

### Fixed

- **Permission denied on Chrome**: `ensurePermissions` requested a `*://`
  origin that isn't covered by the HTTPS-only `host_permissions`, so Chrome
  rejected it and every Export/Apply failed. It now requests the exact
  `https://*.<domain>/*` pattern via a shared `hostPatterns` helper (the single
  source of truth for `host_permissions`, tab matching and the request).
- **Cross-browser import**: a `storeId` from another browser (Chrome's `"0"`
  vs Firefox's `firefox-default`) made every `cookies.set` fail and roll back.
  Unknown store ids are now dropped (via `getAllCookieStores`) so the cookie
  lands in the default store; a store that exists here is still preserved.
- Cloudflare cookies (`cf_clearance`, `__cf_bm`) are now preserved for **every**
  platform behind Cloudflare (Claude, Grok, Canva…), not just ChatGPT, and an
  import's foreign Cloudflare cookies no longer overwrite this browser's local
  ones.
- Critical-cookie matching is prefix-aware (`name === n || name.startsWith(n + '.')`),
  so a chunked ChatGPT token no longer trips a false `rollbackFailed`.
- `ensurePermissions` now returns `false` (not `true`) when the permission
  request throws — an honest failure instead of proceeding without access.
- Export refuses a logged-out browser (requires a critical cookie); the Apply
  textarea is only cleared if untouched; `copyLinkBtn` handles clipboard
  rejection; warnings stay visible longer and `#status` is an ARIA live region.

## [2.2.0] — 2026-10-04

### UI

- Bundled **Vazirmatn** font (locally, no remote fonts) used for Persian/Arabic
  for much nicer RTL typography.
- The light/dark toggle's sun/moon icon is now accent-coloured and larger, so
  it's clearly visible.

### Added

- **Firefox support**: `npm run build:firefox` emits `dist-firefox/` with a
  Firefox MV3 manifest (module `background.scripts`, `incognito: "spanning"`,
  `browser_specific_settings.gecko.id`, `data_collection_permissions: none`).
  On Firefox, host permissions are requested on demand (`permissions.request`),
  and cookie reads fall back to `firstPartyDomain: null` under First-Party
  Isolation.
- A worker-level **mutex** serialises apply/export so concurrent requests
  (double-click, two popups) can't interleave their clear/set cycles. The
  ChatGPT fetch has a 15s timeout so a hung request can't hold the mutex.
- Firefox host-permission request now runs directly from the user gesture (no
  prior `await`), with a clear "permission denied" message; a specific
  "newer version — update" message; `rollbackFailed` is judged on *critical*
  cookies only; `sameSite: null` (Cookie-Editor exports) is accepted; and the
  import is refused as `incomplete` (no wipe) when it lacks the critical cookie.
- **Rollback is now exception-safe**: anything that throws after cookies are
  cleared triggers a restore; a failed restore reports `rollbackFailed`.
  Imported cookies are shape-validated before anything destructive happens.
- Per-platform **critical cookies** (e.g. `user_session`, `sessionKey`,
  `auth_token`): if a critical cookie is present but fails to set, the apply is
  rolled back instead of reported as a partial success.
- Reject exports from a **newer envelope version** with an "update the
  extension" message; more precise "this session is for X" wrong-tab message.
- `web-ext lint` in CI (clean), a README EN/FA sync check, and a release-time
  check that the git tag matches `package.json`.
- More tests: mutex, message validation, rollback (restore verified),
  critical-cookie failure, version-too-new, locale `dir` and key completeness
  (68 tests total).

### Changed

- ChatGPT export now validates the full session (token + account id + user id)
  so an export can never fail as "incomplete" on import.
- `warnPartial` shows failed / expired / mismatched counts separately.
- Telegram link hardened with `rel="noopener noreferrer"`; SVG icons rendered
  via `DOMParser` instead of `innerHTML`.
- ESLint now lints `scripts/` (Node globals) instead of ignoring them.

### Breaking

- The export format is the versioned envelope `{ v, platform, createdAt, … }`.
  Older versions of this extension that expect a bare cookie array **cannot**
  import a 2.2.0 export. This version still imports the old formats.

## [2.1.0] — 2026-10-03

### Added

- Versioned export envelope `{ v, platform, createdAt, cookies | session }`;
  pasting an export into the wrong service tab is now detected and rejected.
- Snapshot + rollback on apply: if applying fails, the previous session is
  restored instead of leaving you signed out of both.
- In-app notice / confirm bar (replaces native `alert`/`confirm`), theme- and
  RTL-aware; an explicit confirmation before wiping Google accounts.
- Service-worker unit tests and locale key-parity tests (54 tests total).
- GitHub Actions CI (typecheck, lint, README-sync, test, build) and tag-based
  Release; CI also builds and uploads both the Chromium and Firefox artifacts.
- **Firefox support**: `npm run build:firefox` emits `dist-firefox/` with a
  Firefox MV3 manifest (module `background.scripts`, `incognito: "spanning"`,
  `browser_specific_settings.gecko.id`).
- README EN/FA sync guard (`npm run check:readme`).
- `LICENSE` and this changelog.

### Changed

- Full TypeScript + Vite (@crxjs/vite-plugin) + service-worker architecture;
  all cookie logic moved into the background worker.
- Upgraded toolchain: `@crxjs/vite-plugin` 3.0.0 (stable, pinned), Vite 7,
  Vitest 3; removed redundant ESLint packages; split `tsconfig.node.json`.
- `host_permissions` are generated from the platform registry; the popup
  switcher and language list are built from a single source of truth.
- ChatGPT cookie expiration is computed dynamically (now + 180 days) instead
  of a fixed timestamp; ChatGPT export checks HTTP status and non-JSON bodies.
- Imported cookies are validated against the platform's domains; already
  expired cookies are skipped and reported.
- Cross-platform `zip` packaging via a Node script (version in the filename).

## [2.0] — earlier

- Added Twitter/X and Grok; merged Google/Gemini/YouTube into one Google tab.

## [1.x] — earlier

- 1.7 — fix language dropdown overflow.
- 1.6 — fix layout overflow, wording polish.
- 1.5 — manual light/dark theme (default light).
- 1.4 — modern UI redesign.
- 1.3 — add Claude and GitHub.
- 1.2 — initial ChatGPT + Canva release.
