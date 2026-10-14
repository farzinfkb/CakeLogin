# CakeLogin — working notes for contributors and Claude

This is a **team project**: more than one person works on it at the same time.
Anyone reading the history must be able to understand each change from its
commit message alone, without re-reading the code. The rules below exist for
that.

## Git workflow

- **Never commit or push directly to `main`.** Every change goes on its own
  branch and reaches `main` through a pull request, so it gets reviewed.
- Use a descriptive branch name with a type prefix: `fix/...`, `feat/...`,
  `refactor/...`, `docs/...`, `chore/...`.
- A PR is merged only when CI is green **and** at least one other person has
  reviewed it. Don't merge your own PR without a review.
- Delete the branch after it is merged.
- If your local clone still points at the old repository name, update it:
  `git remote set-url origin https://github.com/farzinfkb/CakeLogin.git`

## Commit messages (required)

Every commit message must say **what** changed, **why**, and **what it affects**:

```
<type>: <short summary, imperative, ≤ 72 chars>

Why: the problem or the request that led to this change.

What changed:
- <file or area>: <the change, in one line>
- <file or area>: <the change, in one line>

Behaviour / impact:
- What a user or another developer will notice (UI, export format, error
  messages, permissions, stored data). Write "none" if nothing is visible.
- Anything that breaks compatibility (old exports, settings, APIs) and how
  it is handled.

Tests: what was added or run (unit, e2e, manual) and the result.
```

- `<type>` is one of `feat`, `fix`, `refactor`, `test`, `docs`, `chore`,
  `release`.
- One logical change per commit. Don't mix an unrelated refactor or a
  formatting pass into a feature or fix commit; give it its own commit.
- Don't write vague messages like "update", "fixes" or "wip" on shared
  branches.
- A pull request's description summarises its commits, under the same
  headings (Why / What changed / Behaviour / Tests).

## CHANGELOG

Any change a user can notice goes under `## [Unreleased]` in `CHANGELOG.md`
(Keep a Changelog sections: Added / Changed / Fixed / Security / Removed) in
the same commit as the code. A `release:` commit renames `[Unreleased]` to the
new version and date.

## Versioning and releases

- Versions follow SemVer: a bug fix is a **patch**, a backward-compatible
  feature is a **minor**, and an incompatible change (for example to the
  export format) is a **major**.
- The `package.json` version and the git tag must match. The release workflow
  (`.github/workflows/release.yml`) checks this and fails otherwise.
- To release:
  1. Bump the version in `package.json`.
  2. In `CHANGELOG.md`, rename `[Unreleased]` to `[X.Y.Z] — YYYY-MM-DD`.
  3. Commit this as `release: vX.Y.Z — <summary>`.
  4. Create the tag `vX.Y.Z` and push it.

  The workflow then builds, packages and publishes the GitHub release.

## Before you push

Run these. CI (`.github/workflows/ci.yml`) runs the same ones and fails if any
of them fail:

```sh
npm run typecheck
npm run lint
npm run format:check   # `npm run format` fixes it
npm run check:readme   # README.md and README.fa.md must stay in sync
npm test               # vitest unit tests
npm run test:e2e       # builds, then runs the Playwright popup tests
```

## Project map

- `src/lib/platforms.ts` is the **single source of truth** for supported
  services. `host_permissions`, the popup picker and the README check are all
  derived from it. When you add a service, also add its label to both READMEs
  and, if known, its `criticalCookies` (the auth cookie names).
- `src/lib/strategies.ts` handles export and apply. It snapshots the current
  cookies, clears them, sets the new ones, and rolls back on failure.
- `src/lib/cookies.ts` holds the cookie helpers: validation, normalisation,
  CHIPS partition keys and store ids.
- `src/lib/chatgpt.ts` handles ChatGPT's token-based session (the cookie
  names live here).
- `src/lib/envelope.ts` defines the versioned export format. Bump
  `ENVELOPE_VERSION` only for incompatible changes, and keep the legacy
  parsing paths.
- `src/background/service-worker.ts` is the background worker; all cookie
  work runs through its mutex.
- `src/popup/` is the popup UI.
- `src/locales/*.json` holds UI strings in 5 languages (en, fa, zh, ru, ar).
  Every key in `Messages` (`src/types.ts`) must exist in all five;
  `tests/locales.test.ts` enforces this.
- `scripts/build-firefox.mjs` rewrites the Chromium build's manifest for
  Firefox.

## Security notes

Exports are full account credentials. Never log cookie or token values, and
never add network calls that send them anywhere. Export only the fields that
import needs.
