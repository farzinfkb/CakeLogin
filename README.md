<div align="center">

# 🍰 CakeLogin

**Quickly sign in to your favorite services by exporting and importing session cookies.**

Built with ❤️ In Persia 🦁☀️

[⬇️ Download the latest version](https://github.com/farzinfkb/CakeLogin/releases/latest) · [🇮🇷 نسخه فارسی](README.fa.md) · [Privacy Policy](PRIVACY.md)

</div>

---

## About

**CakeLogin** is a lightweight Chrome extension (Manifest V3) that lets you **export**
your current session from a supported service and **re-apply** it later — in another
browser, another profile, or another device of your own — without typing your password
again.

It works by reading and writing the session cookies/tokens your browser already uses.
Everything happens **locally on your device**: the extension has no backend, no analytics,
and sends nothing to any third-party server.

> ⚠️ **Use it for your own accounts.** Sharing a session with other people may violate the
> terms of service of the target site. See the [Disclaimer](#disclaimer).

## Supported services

| Service | Method | Notes |
|---------|--------|-------|
| **ChatGPT** | Session token | Reads `chatgpt.com/api/auth/session`, handles large tokens via chunking |
| **Canva** | Cookies | Full cookie array |
| **Claude** | Cookies | Full cookie array |
| **GitHub** | Cookies | Full cookie array |
| **Twitter / X** | Cookies | `x.com` + `twitter.com` |
| **Grok** | Cookies | `grok.com` |
| **LinkedIn** | Cookies | `linkedin.com` |
| **Semrush** | Cookies | `semrush.com` |
| **Keyword Tool** | Cookies | `keywordtool.io` |
| **Mangools** | Cookies | `mangools.com` |
| **WordHero** | Cookies | `wordhero.co` |
| **Perplexity** | Cookies | `perplexity.ai` |
| **DataCamp** | Cookies | `datacamp.com` |
| **Skillshare** | Cookies | `skillshare.com` |
| **Grammarly** | Cookies | `grammarly.com` |
| **QuillBot** | Cookies | `quillbot.com` |
| **Wordtune** | Cookies | `wordtune.com` |
| **CapCut** | Cookies | `capcut.com` |
| **Strava** | Cookies | `strava.com` |
| **TickTick** | Cookies | `ticktick.com` |
| **Headspace** | Cookies | `headspace.com` |

## Features

- 🔁 **Export & Import** sessions with one click
- 🌍 **5 languages** — English, فارسی, 中文, Русский, العربية (with full RTL support)
- 🌓 **Light / Dark theme** toggle (defaults to light, remembers your choice)
- 🎨 **Per-service accent color** that re-themes the whole popup
- 📋 Export **auto-copies** to your clipboard
- 🔒 **100% local** — no servers, no tracking, no remote code

## Tech stack

TypeScript · Vite 7 + [@crxjs/vite-plugin](https://crxjs.dev) 3 · Manifest V3 ·
[webextension-polyfill](https://github.com/mozilla/webextension-polyfill) ·
Vitest 3 · ESLint + Prettier. No UI framework, no runtime dependencies in the bundle
besides the polyfill. All cookie logic runs in a background **service worker**; the popup
only drives the UI.

**Browser support:** works on **Chromium** browsers (Chrome, Edge, Brave, Opera) and on
**Firefox**. The code is written against the `browser.*` API via `webextension-polyfill`.
`npm run build` produces the Chromium build in `dist/`; `npm run build:firefox` produces a
Firefox build in `dist-firefox/` with a Firefox-compatible manifest (module
`background.scripts`, `incognito: "spanning"`, and a `browser_specific_settings.gecko.id`).

## Install

> Not in the Chrome Web Store / Firefox Add-ons yet, so you install it manually —
> it only takes a minute.

**Download**

Open the **[latest release](https://github.com/farzinfkb/CakeLogin/releases/latest)**
(this link always points to the newest version) and, under **Assets**, download:

| Browser                         | File                               |
| ------------------------------- | ---------------------------------- |
| Chrome, Edge, Brave, Opera      | `cakelogin-<version>.zip`          |
| Firefox                         | `cakelogin-firefox-<version>.zip`  |

Don't use the **Source code (zip)** / **(tar.gz)** links — those are the
unbuilt source, not the extension. Older versions are on the
[Releases page](https://github.com/farzinfkb/CakeLogin/releases).

Requires Chrome (or another Chromium browser) 103+ or Firefox 128+.

**Chrome / Edge / Brave / Opera**

1. Unzip `cakelogin-<version>.zip` into a folder you'll keep (for example
   `Documents/CakeLogin`). Don't delete it later — the browser loads the
   extension from that folder.
2. Open `chrome://extensions` (Edge: `edge://extensions`) and turn on
   **Developer mode** (top-right; on Edge it's in the left sidebar).
3. Click **Load unpacked** and pick the unzipped folder — the one that has
   `manifest.json` directly inside it.
4. Pin the extension from the puzzle-piece menu and open the popup.

**Firefox**

1. Download `cakelogin-firefox-<version>.zip` (unzipping is optional).
2. Open `about:debugging#/runtime/this-firefox`.
3. Click **Load Temporary Add-on** and select the zip itself, or `manifest.json`
   inside the unzipped folder.

> On Firefox the add-on is temporary and is removed when you close the browser
> (an unsigned-build limitation), so you repeat step 3 after each restart. The
> Chromium build is easier for everyday use.

**Updating to a new version**

- **Chromium:** download the new zip, replace the *contents* of the same folder
  with the new files, then click the ↻ reload button on the CakeLogin card in
  `chrome://extensions`. Keeping the same folder keeps your settings (language
  and theme).
- **Firefox:** load the new zip the same way as above (step 3).

**Troubleshooting**

- *"Manifest file is missing or unreadable"* — you picked the wrong folder. Pick
  the one that contains `manifest.json` directly, not its parent.
- *Firefox:* the first Export or Apply for a service asks for access to that
  site. Click **Allow**; if you deny it, the action stops with *"Permission to
  access this site was denied"*.

## Development

```bash
npm run dev            # Vite dev server with HMR (load dist/ once, then it reloads)
npm run build          # production build (Chromium) -> dist/
npm run build:firefox  # Firefox build -> dist-firefox/
npm test               # run unit tests (Vitest)
npm run test:e2e       # build + Playwright e2e (loads dist/ into Chromium)
npm run lint           # ESLint
npm run format         # Prettier
npm run typecheck      # tsc --noEmit (browser + node projects)
npm run check:readme   # verify README.md and README.fa.md stay in sync
npm run zip            # package dist/ into cakelogin-<version>.zip
npm run zip:firefox    # package dist-firefox/ into cakelogin-firefox-<version>.zip
```

The Playwright e2e suite runs against the **Chromium** build; the Firefox build
is validated in CI with `web-ext lint`.

**Load your own build:** on Chromium, **Load unpacked** the `dist/` folder; on
Firefox, open `about:debugging` → **Load Temporary Add-on** and pick
`dist-firefox/manifest.json`.

> `dist/` is **generated by the build and git-ignored** — it is never committed.
> Run `npm run build` to (re)create it; that is the folder you load into the browser.

## Export format

An export is a small versioned JSON "envelope" so it can be validated and evolved:

```jsonc
{
  "v": 1,
  "platform": "github",            // which service it came from
  "createdAt": "2026-10-03T…Z",
  "cookies": [ /* cookie objects */ ]   // or "session": { … } for ChatGPT
}
```

The `platform` tag lets the extension reject a session pasted into the **wrong**
service tab. Legacy inputs (a bare cookie array, or a raw ChatGPT session object/text)
are still accepted for backward compatibility.

## Adding a new service

Thanks to the single source of truth, a new **cookie-based** service usually needs just
one entry in [`src/lib/platforms.ts`](src/lib/platforms.ts):

```ts
myservice: {
  type: 'cookie',
  label: 'MyService',
  domains: ['myservice.com'],      // + any extra domains it needs
  url: 'https://www.myservice.com',
  accent: '#1234ab',
  accent2: '#0a1b2c',
},
```

Then add its id to `PLATFORM_ORDER`. `host_permissions` (manifest) and the popup
switcher are derived automatically, so nothing else needs editing. Token-based services
(like ChatGPT) are the exception and also touch `src/lib/strategies.ts`.

## How to use

### Export a session (from the account you're logged into)

1. Open the website you're logged into (e.g. ChatGPT).
2. Click the **CakeLogin** icon.
3. Select the matching **service tab** (ChatGPT, Canva, Claude, GitHub, Twitter, Grok, LinkedIn, Perplexity, Grammarly, Strava, and the other supported services).
4. Click **Export & Copy**.
   - The session text/cookies appear in the box and are copied to your clipboard.
   - *(ChatGPT only: a helper API link is shown — the Export button fetches it for you.)*

### Import a session (sign in somewhere else)

1. Open the extension on the target browser/profile.
2. Select the **same service tab**.
3. **Paste** the exported text into the box.
4. Click **Apply & Login**.
   - The extension clears the old cookies for that service and applies the new ones.
   - The service tab is opened or reloaded so you land signed in.

### Switch language / theme

- Use the **language dropdown** (top-right) to switch UI language.
- Use the **sun/moon button** to toggle light/dark. Both choices are remembered.

## Privacy

The extension only touches cookies for the service you explicitly pick, and only when you
press a button. Preferences (language, theme) are stored in `chrome.storage.local`.
Nothing is sent anywhere. Full details in [PRIVACY.md](PRIVACY.md).

## Permissions

| Permission | Why |
|------------|-----|
| `cookies` | Read/set your own session cookies for the supported sites |
| `storage` | Remember your language and theme |
| Host permissions | Required by the cookies API, scoped to the supported sites only |

## Project structure

```
.
├── manifest.config.ts       # MV3 manifest (typed, built by crxjs)
├── vite.config.ts           # Vite + crxjs build
├── src/
│   ├── popup/
│   │   ├── popup.html        # UI markup + styles (glassmorphic, theming, RTL)
│   │   └── popup.ts          # popup controller (DOM, theme, language, messaging)
│   ├── background/
│   │   └── service-worker.ts # all cookie export/import logic
│   ├── lib/
│   │   ├── platforms.ts      # typed platform registry (7 services)
│   │   ├── cookies.ts        # cookie get/set/clear/dedupe/format
│   │   ├── chatgpt.ts        # ChatGPT token parse + chunking (pure)
│   │   └── i18n.ts           # locale loader
│   ├── locales/              # en/fa/zh/ru/ar JSON message files
│   └── types.ts              # shared types & message contracts
├── tests/                    # Vitest unit tests (pure logic)
├── e2e/                      # Playwright e2e (loads the built extension)
├── public/icons/             # 16/32/48/128 icons
├── dist/                     # build output (load this as unpacked)
├── PRIVACY.md                # Privacy policy
├── STORE_RELEASE.md          # Chrome Web Store checklist & notes
└── README.md / README.fa.md
```

## Limitations

- **Partitioned cookies (CHIPS):** first-party partitioned cookies (keyed to
  the service's own top-level site) are exported and re-applied with their
  partition key. Cookies partitioned under a _different_ top-level site (a
  third-party embed) aren't enumerated, so an export can still miss those.
- **Device-bound sessions** (hardware/device binding such as DBSC) tie a
  session to the original device, so for services that enforce it, transferring
  cookies alone may not always produce a working login on another device.
- Pasting an export into the **wrong service tab** is detected and rejected
  (the export is tagged with the platform it came from).
- **Firefox First-Party Isolation (FPI):** applying a session is refused with a
  clear message while FPI is enabled (cookie writes need a partition key we
  can't infer); exporting still works.
- **Apply replaces the current session** for that service: its cookies are
  cleared first, then the imported ones are written. The browser's local
  Cloudflare cookies (`cf_clearance`, `__cf_bm`) are preserved for every
  Cloudflare-fronted service to avoid a challenge.
- **An export is full account access** — treat the exported text like a
  password. It is copied to your clipboard; clear the clipboard when done.
- **Incognito (Chrome):** the extension uses `incognito: "split"`, so you must
  enable it for Incognito separately in `chrome://extensions`.

## Disclaimer

This tool is intended for managing **your own** sessions across **your own** browsers and
devices. Transferring a session to another person, or using it to share a single account
among multiple users, may breach the terms of service of ChatGPT/OpenAI, Canva, LinkedIn,
and others — and may have security implications. You are responsible for how you use it.

---

<div align="center">
Built with ❤️ In Persia 🦁☀️
</div>
