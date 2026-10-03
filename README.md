<div align="center">

# 🔐 Session Login

**Quickly sign in to your favorite services by exporting and importing session cookies.**

Built by the **Paydar Server Team**

[🇮🇷 نسخه فارسی](README.fa.md) · [Privacy Policy](PRIVACY.md) · [Telegram](https://t.me/PaydarServers)

</div>

---

## About

**Session Login** is a lightweight Chrome extension (Manifest V3) that lets you **export**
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
| **Google** | Cookies | One tab covers Google account, **Gemini**, and **YouTube** (`google.com` + `youtube.com`) |
| **Twitter / X** | Cookies | `x.com` + `twitter.com` |
| **Grok** | Cookies | `grok.com` |

## Features

- 🔁 **Export & Import** sessions with one click
- 🌍 **5 languages** — English, فارسی, 中文, Русский, العربية (with full RTL support)
- 🌓 **Light / Dark theme** toggle (defaults to light, remembers your choice)
- 🎨 **Per-service accent color** that re-themes the whole popup
- 📋 Export **auto-copies** to your clipboard
- 🔒 **100% local** — no servers, no tracking, no remote code

## Tech stack

TypeScript · Vite + [@crxjs/vite-plugin](https://crxjs.dev) · Manifest V3 ·
[webextension-polyfill](https://github.com/mozilla/webextension-polyfill) (cross-browser) ·
Vitest · ESLint + Prettier. No UI framework, no runtime dependencies in the bundle besides
the polyfill. All cookie logic runs in a background **service worker**; the popup only
drives the UI.

## Installation (from source)

```bash
npm install     # install dev dependencies
npm run build   # type-check + build into dist/
```

Then load it:

1. Open `chrome://extensions` in Chrome/Edge (or any Chromium browser).
2. Turn on **Developer mode** (top-right).
3. Click **Load unpacked** and select the generated **`dist/`** folder.
4. Pin the extension and open the popup.

## Development

```bash
npm run dev        # Vite dev server with HMR (load dist/ once, then it reloads)
npm run build      # production build -> dist/
npm test           # run unit tests (Vitest)
npm run lint       # ESLint
npm run format     # Prettier
npm run typecheck  # tsc --noEmit
npm run zip        # package dist/ into session-login.zip for the store
```

## How to use

### Export a session (from the account you're logged into)

1. Open the website you're logged into (e.g. ChatGPT).
2. Click the **Session Login** icon.
3. Select the matching **service tab** (ChatGPT, Canva, Claude, GitHub, Google, Twitter, Grok).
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
├── public/icons/             # 16/32/48/128 icons
├── dist/                     # build output (load this as unpacked)
├── PRIVACY.md                # Privacy policy
├── STORE_RELEASE.md          # Chrome Web Store checklist & notes
└── README.md / README.fa.md
```

## Limitations

- **Partitioned cookies (CHIPS)** and HttpOnly cookies set with special
  partition keys may not be returned by the standard cookie APIs, so an export
  can be incomplete for sites that use them.
- **Device-bound sessions** (e.g. Google's DBSC and similar hardware/device
  binding) tie a session to the original device, so transferring cookies alone
  may not always produce a working login on another device.
- Pasting an export into the **wrong service tab** is detected and rejected
  (the export is tagged with the platform it came from).

## Disclaimer

This tool is intended for managing **your own** sessions across **your own** browsers and
devices. Transferring a session to another person, or using it to share a single account
among multiple users, may breach the terms of service of ChatGPT/OpenAI, Canva, Google,
and others — and may have security implications. You are responsible for how you use it.

---

<div align="center">
Made with ☕ by <a href="https://t.me/PaydarServers">Paydar Server Team</a>
</div>
