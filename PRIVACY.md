# Privacy Policy — CakeLogin

_Last updated: 2026-10-06_

**CakeLogin** ("the extension") is a browser tool that lets you export, import,
and apply session cookies so you can quickly sign in to ChatGPT, Canva, Claude,
GitHub, Google (including Gemini and YouTube), Twitter/X, and Grok.

## What data the extension handles

- **Session cookies and tokens** for the sites you explicitly choose (ChatGPT, Canva,
  Claude, GitHub, Google/Gemini/YouTube, Twitter/X, Grok). These are read or written
  **only** when you press the **Export** or **Apply & Login** button inside the popup.
- **Your language and theme preference**, stored locally so the popup remembers them.

## How the data is used

- Data is processed **entirely on your own device**, inside your browser.
- The extension does **not** send your cookies, tokens, or any personal data to the
  developer or to any third-party server. There is no analytics, tracking, or remote
  logging of any kind.
- The only network requests the extension makes are:
  - Reading your ChatGPT session from `https://chatgpt.com/api/auth/session` when you
    press **Export** (this request goes to ChatGPT, using your own browser session).
  - Opening or reloading the service's website after you apply a session.

## Where the data is stored

- Cookies are managed through the browser's own cookie store via the `cookies` API.
- Preferences are kept in `chrome.storage.local` on your device.
- When you export a session, the text is placed in the popup field and copied to your
  clipboard. What you do with that exported text afterwards is under your control.

## Security note

An exported session is equivalent to **full access to that account** — anyone who
obtains it can sign in as you, without a password or 2FA. Treat the exported text like a
password: do not share it, store it only somewhere you trust, and clear your clipboard
after pasting it. The extension does not encrypt the export.

## Data sharing

The extension does **not** sell, share, or transfer any user data to anyone.

## Your control

- You can clear preferences by removing the extension.
- You can remove any applied session by logging out on the target website or clearing
  that site's cookies in your browser.

## Contact

Questions about this policy: open an issue on the project repository.
