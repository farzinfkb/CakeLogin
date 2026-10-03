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

## Installation (from source)

1. Download or clone this repository.
2. Open `chrome://extensions` in Chrome (or any Chromium browser).
3. Turn on **Developer mode** (top-right).
4. Click **Load unpacked** and select the project folder.
5. Pin the extension and open the popup.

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
├── manifest.json        # MV3 manifest
├── popup.html           # UI (glassmorphic, theming, RTL)
├── popup.js             # Logic: platform config, export/import, i18n, theme
├── icons/               # 16/32/48/128 icons
├── PRIVACY.md           # Privacy policy
├── STORE_RELEASE.md     # Chrome Web Store checklist & notes
└── README.md / README.fa.md
```

## Disclaimer

This tool is intended for managing **your own** sessions across **your own** browsers and
devices. Transferring a session to another person, or using it to share a single account
among multiple users, may breach the terms of service of ChatGPT/OpenAI, Canva, Google,
and others — and may have security implications. You are responsible for how you use it.

---

<div align="center">
Made with ☕ by <a href="https://t.me/PaydarServers">Paydar Server Team</a>
</div>
