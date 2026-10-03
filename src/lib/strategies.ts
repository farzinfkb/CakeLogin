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

// --------------------------- EXPORT ---------------------------

async function exportToken(platformId: string, cfg: PlatformConfig): Promise<ExportResponse> {
  if (!cfg.apiLink) return { ok: false, error: 'generic', message: 'No API link' };
  let res: Response;
  try {
    res = await fetch(cfg.apiLink, { credentials: 'include' });
  } catch (err) {
    return { ok: false, error: 'http', message: (err as Error).message };
  }
  if (!res.ok) return { ok: false, error: 'http', message: `HTTP ${res.status}` };

  let data: { sessionToken?: unknown };
  try {
    data = await res.json();
  } catch {
    // Cloudflare / login wall returns HTML, not JSON.
    return { ok: false, error: 'http', message: 'Unexpected response (not JSON)' };
  }
  if (!data || !data.sessionToken) return { ok: false, error: 'noSession' };
  return { ok: true, data: JSON.stringify(makeTokenEnvelope(platformId, data), null, 2) };
}

async function exportCookies(platformId: string, cfg: PlatformConfig): Promise<ExportResponse> {
  const cookies = await getCookiesForDomains(cfg.domains);
  if (cookies.length === 0) return { ok: false, error: 'noSession' };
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

async function applyToken(cfg: PlatformConfig, session: unknown): Promise<ApplyResponse> {
  const parsed = parseChatgptSession(session);
  if (!parsed) return { ok: false, error: 'incomplete' };

  const snap = await snapshotCookies(cfg.domains);
  await clearCookies(cfg.domains);
  const ok = await setChatgptCookies(parsed);
  if (!ok) {
    await restoreCookies(cfg.domains, snap);
    return { ok: false, error: 'applyFailed' };
  }
  return { ok: true };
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

  const matching = cookies.filter((c) => domainMatches(c.domain, cfg.domains));
  const mismatchedSkipped = cookies.length - matching.length;
  if (matching.length === 0) return { ok: false, error: 'wrongPlatform' };

  const now = Date.now();
  const fresh = matching.filter((c) => !isExpired(c, now));
  const expiredSkipped = matching.length - fresh.length;
  if (fresh.length === 0) return { ok: false, error: 'noValid' };

  const snap = await snapshotCookies(cfg.domains);
  await clearCookies(cfg.domains);
  const { applied, failed } = await applyCookieArray(fresh);

  if (applied === 0) {
    await restoreCookies(cfg.domains, snap);
    return { ok: false, error: 'applyFailed' };
  }
  return { ok: true, applied, failed, expiredSkipped, mismatchedSkipped };
}

export async function applySession(
  platformId: string,
  cfg: PlatformConfig,
  payload: string,
): Promise<ApplyResponse> {
  const parsed = parsePayload(payload);
  if (parsed.kind === 'invalid') return { ok: false, error: 'format' };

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
