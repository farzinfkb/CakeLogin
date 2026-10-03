# Changelog

All notable changes to this project are documented here.
The format is based on [Keep a Changelog](https://keepachangelog.com/).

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
- `LICENSE` (MIT) and this changelog.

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
