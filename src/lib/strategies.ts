import type { PlatformConfig, ExportResponse, ApplyResponse, ExportedCookie } from '../types';
import {
  getCookiesForDomains,
  formatCookies,
  clearCookies,
  applyCookieArray,
  snapshotCookies,
  restoreCookies,
  setCookie,
  domainMatches,
  isExpired,
  isValidCookieShape,
  isFpiBlocking,
} from './cookies';
import {
  parseChatgptSession,
  chunkString,
  freshExpiration,
  CHUNK_SIZE,
  CHATGPT_COOKIES,
  type ChatgptSession,
} from './chatgpt';
import { makeCookieEnvelope, makeTokenEnvelope, parsePayload } from './envelope';

/**
 * Cloudflare's bot-management cookies. They're host-specific (tied to THIS
 * browser) and carry no account identity, so when we clear a session we keep
 * the local ones — wiping them can trigger a Cloudflare challenge on the next
 * request. Several of these services (ChatGPT, Claude, Grok, Canva…) sit behind
 * Cloudflare, so this applies to every platform, not just ChatGPT.
 */
const CLOUDFLARE_COOKIES = ['cf_clearance', '__cf_bm'];
function cloudflareKeep(snapshot: ExportedCookie[]): ExportedCookie[] {
  return snapshot.filter((c) => CLOUDFLARE_COOKIES.includes(c.name));
}

// --------------------------- EXPORT ---------------------------

/** Prevent a hung fetch from holding the worker mutex forever. */
const FETCH_TIMEOUT_MS = 15000;

async function exportToken(platformId: string, cfg: PlatformConfig): Promise<ExportResponse> {
  if (!cfg.apiLink) return { ok: false, error: 'generic', message: 'No API link' };
  let res: Response;
  try {
    res = await fetch(cfg.apiLink, {
      credentials: 'include',
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    });
  } catch (err) {
    return { ok: false, error: 'http', message: (err as Error).message };
  }
  if (!res.ok) return { ok: false, error: 'http', message: `HTTP ${res.status}` };

  let data: unknown;
  try {
    data = await res.json();
  } catch {
    // Cloudflare / login wall returns HTML, not JSON.
    return { ok: false, error: 'http', message: 'Unexpected response (not JSON)' };
  }
  // Export only what import can actually use (sessionToken + account + user ids),
  // so an export never produces a payload that fails as "incomplete" on import.
  if (!parseChatgptSession(data)) return { ok: false, error: 'noSession' };
  return { ok: true, data: JSON.stringify(makeTokenEnvelope(platformId, data), null, 2) };
}

async function exportCookies(platformId: string, cfg: PlatformConfig): Promise<ExportResponse> {
  const cookies = await getCookiesForDomains(cfg.domains);
  if (cookies.length === 0) return { ok: false, error: 'noSession' };
  // A logged-out browser still has tracking cookies; require a real session
  // cookie so we don't export (and later fail to apply) an empty session.
  const critical = cfg.criticalCookies ?? [];
  if (critical.length > 0 && !critical.some((n) => cookies.some((c) => nameMatches(c.name, n)))) {
    return { ok: false, error: 'noSession' };
  }
  const envelope = makeCookieEnvelope(platformId, formatCookies(cookies));
  return { ok: true, data: JSON.stringify(envelope, null, 2) };
}

export async function exportSession(
  platformId: string,
  cfg: PlatformConfig,
): Promise<ExportResponse> {
  try {
    return cfg.type === 'token'
      ? await exportToken(platformId, cfg)
      : await exportCookies(platformId, cfg);
  } catch (err) {
    return { ok: false, error: 'generic', message: (err as Error).message };
  }
}

// --------------------------- APPLY ----------------------------

/** Set ChatGPT cookies; returns false if a critical cookie could not be set. */
async function setChatgptCookies(session: ChatgptSession): Promise<boolean> {
  const url = 'https://chatgpt.com';
  const exp = freshExpiration();
  let critical = true;

  if (session.sessionToken.length > CHUNK_SIZE) {
    const chunks = chunkString(session.sessionToken);
    for (let i = 0; i < chunks.length; i++) {
      const r = await setCookie({
        url,
        domain: '.chatgpt.com',
        name: `${CHATGPT_COOKIES.sessionToken}.${i}`,
        value: chunks[i],
        path: '/',
        sameSite: 'lax',
        secure: true,
        httpOnly: true,
        expirationDate: exp,
      });
      if (!r) critical = false;
    }
  } else {
    const r = await setCookie({
      url,
      domain: '.chatgpt.com',
      name: CHATGPT_COOKIES.sessionToken,
      value: session.sessionToken,
      path: '/',
      sameSite: 'lax',
      secure: true,
      httpOnly: true,
      expirationDate: exp,
    });
    if (!r) critical = false;
  }

  const account = await setCookie({
    url,
    name: CHATGPT_COOKIES.account,
    value: session.accountId,
    path: '/',
    sameSite: 'lax',
    secure: false,
    httpOnly: false,
    expirationDate: exp,
  });
  const puid = await setCookie({
    url,
    domain: '.chatgpt.com',
    name: CHATGPT_COOKIES.puid,
    value: session.userId,
    path: '/',
    sameSite: 'lax',
    secure: true,
    httpOnly: false,
    expirationDate: exp,
  });
  // Display-name hint is non-critical.
  await setCookie({
    url,
    name: CHATGPT_COOKIES.guestName,
    value: encodeURIComponent(session.userName),
    path: '/',
    sameSite: 'lax',
    secure: false,
    httpOnly: false,
  });

  return critical && !!account && !!puid;
}

/** Match a cookie name against a critical name, allowing chunk suffixes (`<n>.0`). */
function nameMatches(name: string, critical: string): boolean {
  return name === critical || name.startsWith(critical + '.');
}
function someMatches(names: Iterable<string>, critical: string): boolean {
  for (const name of names) if (nameMatches(name, critical)) return true;
  return false;
}

/**
 * Roll back to the snapshot and pick the right error. A rollback only counts as
 * "failed" when a *critical* cookie could not be restored (an unimportant
 * cookie that fails to re-set should not alarm the user). Without a critical
 * list we fall back to "everything restored".
 */
async function rollback(cfg: PlatformConfig, snap: ExportedCookie[]): Promise<ApplyResponse> {
  const { failed, appliedNames } = await restoreCookies(cfg.domains, snap);
  const critical = cfg.criticalCookies ?? [];
  const criticalInSnap = critical.filter((n) => snap.some((c) => nameMatches(c.name, n)));
  const restoredOk =
    critical.length > 0 ? criticalInSnap.every((n) => someMatches(appliedNames, n)) : failed === 0;
  return { ok: false, error: restoredOk ? 'applyFailed' : 'rollbackFailed' };
}

/** Does the import contain at least one of the platform's critical cookies? */
function hasCritical(cfg: PlatformConfig, fresh: ExportedCookie[]): boolean {
  const critical = cfg.criticalCookies ?? [];
  if (critical.length === 0) return true; // no critical list -> can't tell, allow
  return critical.some((n) => fresh.some((c) => nameMatches(c.name, n)));
}

async function applyToken(cfg: PlatformConfig, session: unknown): Promise<ApplyResponse> {
  const parsed = parseChatgptSession(session);
  if (!parsed) return { ok: false, error: 'incomplete' };
  if (await isFpiBlocking(cfg.domains[0])) return { ok: false, error: 'fpiUnsupported' };

  // Nothing destructive happens until inside the try.
  const snap = await snapshotCookies(cfg.domains);
  // Keep Cloudflare cookies so clearing the session doesn't trigger a challenge.
  const keep = cloudflareKeep(snap);
  try {
    await clearCookies(cfg.domains);
    if (keep.length) await applyCookieArray(keep);
    if (!(await setChatgptCookies(parsed))) throw new Error('critical set failed');
    return { ok: true };
  } catch {
    return rollback(cfg, snap);
  }
}

async function applyCookies(
  platformId: string,
  cfg: PlatformConfig,
  envelopePlatform: string | undefined,
  cookies: ExportedCookie[],
): Promise<ApplyResponse> {
  // Strong signal: the export says which platform it came from.
  if (envelopePlatform && envelopePlatform !== platformId) {
    return { ok: false, error: 'wrongPlatform', detectedPlatform: envelopePlatform };
  }

  // All of this happens BEFORE anything destructive.
  const valid = cookies.filter(isValidCookieShape);
  const invalidSkipped = cookies.length - valid.length;
  const matching = valid.filter((c) => domainMatches(c.domain, cfg.domains));
  const mismatchedSkipped = valid.length - matching.length;
  if (matching.length === 0) return { ok: false, error: 'wrongPlatform' };

  const now = Date.now();
  const fresh = matching.filter((c) => !isExpired(c, now));
  const expiredSkipped = matching.length - fresh.length;
  if (fresh.length === 0) return { ok: false, error: 'noValid' };

  // If we know the critical cookies and none are present, the export is from a
  // logged-out browser — refuse before wiping the user's current session.
  if (!hasCritical(cfg, fresh)) return { ok: false, error: 'incomplete' };
  if (await isFpiBlocking(cfg.domains[0])) return { ok: false, error: 'fpiUnsupported' };

  const snap = await snapshotCookies(cfg.domains);
  // Preserve this browser's local Cloudflare cookies across the clear, and don't
  // let the import's (foreign, machine-bound) ones overwrite them.
  const cfKeep = cloudflareKeep(snap);
  const toApply = cfKeep.length ? fresh.filter((c) => !CLOUDFLARE_COOKIES.includes(c.name)) : fresh;
  try {
    await clearCookies(cfg.domains);
    if (cfKeep.length) await applyCookieArray(cfKeep);
    const { applied, failed, appliedNames } = await applyCookieArray(toApply);
    if (applied === 0) throw new Error('nothing applied');

    // Critical cookies present in the import must have been set.
    const present = (cfg.criticalCookies ?? []).filter((n) =>
      fresh.some((c) => nameMatches(c.name, n)),
    );
    const missing = present.filter((n) => !someMatches(appliedNames, n));
    if (missing.length > 0) throw new Error('critical cookie failed: ' + missing.join(','));

    return { ok: true, applied, failed, expiredSkipped, mismatchedSkipped, invalidSkipped };
  } catch {
    return rollback(cfg, snap);
  }
}

export async function applySession(
  platformId: string,
  cfg: PlatformConfig,
  payload: string,
): Promise<ApplyResponse> {
  const parsed = parsePayload(payload);
  if (parsed.kind === 'invalid') return { ok: false, error: 'format' };
  if (parsed.kind === 'tooNew') return { ok: false, error: 'versionTooNew' };

  try {
    if (cfg.type === 'token') {
      if (parsed.kind !== 'token') return { ok: false, error: 'wrongPlatform' };
      if (parsed.platform && parsed.platform !== platformId) {
        return { ok: false, error: 'wrongPlatform', detectedPlatform: parsed.platform };
      }
      return await applyToken(cfg, parsed.session);
    }

    if (parsed.kind !== 'cookies') return { ok: false, error: 'wrongPlatform' };
    return await applyCookies(platformId, cfg, parsed.platform, parsed.cookies);
  } catch (err) {
    return { ok: false, error: 'generic', message: (err as Error).message };
  }
}
