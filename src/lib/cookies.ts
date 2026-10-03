import browser from 'webextension-polyfill';
import type { Cookies } from 'webextension-polyfill';
import type { ExportedCookie, SameSite } from '../types';

/** Unique key for a cookie across name/domain/path/store. */
function cookieKey(c: Pick<Cookies.Cookie, 'name' | 'domain' | 'path' | 'storeId'>): string {
  return `${c.name}|${c.domain}|${c.path}|${c.storeId}`;
}

/** Remove duplicate cookies (pure). */
export function dedupeCookies<
  T extends Pick<Cookies.Cookie, 'name' | 'domain' | 'path' | 'storeId'>,
>(cookies: T[]): T[] {
  const seen = new Set<string>();
  const out: T[] = [];
  for (const c of cookies) {
    const key = cookieKey(c);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(c);
  }
  return out;
}

/** Convert browser cookies into the plain export shape (pure). */
export function formatCookies(cookies: Cookies.Cookie[]): ExportedCookie[] {
  return cookies.map((c) => ({
    domain: c.domain,
    expirationDate: c.expirationDate,
    hostOnly: c.hostOnly,
    httpOnly: c.httpOnly,
    name: c.name,
    path: c.path,
    sameSite: c.sameSite as SameSite,
    secure: c.secure,
    session: c.session,
    storeId: c.storeId,
    value: c.value,
  }));
}

/** Build the URL used to address a cookie, stripping a leading dot. */
export function cookieUrl(domain: string, path: string): string {
  const base = domain.startsWith('.') ? domain.substring(1) : domain;
  return 'https://' + base + (path || '/');
}

/** Does a cookie's domain belong to one of the platform's base domains? (pure) */
export function domainMatches(cookieDomain: string, baseDomains: string[]): boolean {
  if (!cookieDomain) return false;
  const d = cookieDomain.startsWith('.') ? cookieDomain.substring(1) : cookieDomain;
  return baseDomains.some((base) => d === base || d.endsWith('.' + base));
}

/** Is this cookie already expired? (pure) expirationDate is epoch seconds. */
export function isExpired(c: ExportedCookie, now: number = Date.now()): boolean {
  return typeof c.expirationDate === 'number' && c.expirationDate * 1000 <= now;
}

/**
 * Normalise a cookie so the browser will accept it (pure):
 *  - SameSite=None (no_restriction) requires Secure.
 *  - `__Host-` cookies must be Secure, path "/", and host-only (no domain).
 *  - `__Secure-` cookies must be Secure.
 */
export function normalizeCookie(c: ExportedCookie): ExportedCookie {
  const out: ExportedCookie = { ...c };
  if (out.sameSite === 'no_restriction') out.secure = true;
  if (out.name.startsWith('__Secure-')) out.secure = true;
  if (out.name.startsWith('__Host-')) {
    out.secure = true;
    out.path = '/';
    out.hostOnly = true;
  }
  return out;
}

/** Get all cookies across several domains, de-duplicated. */
export async function getCookiesForDomains(domains: string[]): Promise<Cookies.Cookie[]> {
  const all: Cookies.Cookie[] = [];
  for (const domain of domains) {
    const cookies = await browser.cookies.getAll({ domain });
    all.push(...cookies);
  }
  return dedupeCookies(all);
}

/** Snapshot current cookies (as the export shape) for rollback. */
export async function snapshotCookies(domains: string[]): Promise<ExportedCookie[]> {
  return formatCookies(await getCookiesForDomains(domains));
}

/** Remove every cookie belonging to the given domains. */
export async function clearCookies(domains: string[]): Promise<void> {
  const cookies = await getCookiesForDomains(domains);
  for (const cookie of cookies) {
    await browser.cookies.remove({
      url: cookieUrl(cookie.domain, cookie.path),
      name: cookie.name,
      storeId: cookie.storeId,
    });
  }
}

/** Set one cookie; resolves to the created cookie or null on failure. */
export async function setCookie(details: Cookies.SetDetailsType): Promise<Cookies.Cookie | null> {
  try {
    const result = await browser.cookies.set(details);
    return result ?? null;
  } catch {
    return null;
  }
}

function toSetDetails(cookie: ExportedCookie): Cookies.SetDetailsType {
  const details: Cookies.SetDetailsType = {
    url: cookieUrl(cookie.domain, cookie.path),
    name: cookie.name,
    value: cookie.value,
    path: cookie.path || '/',
    secure: cookie.secure,
    httpOnly: cookie.httpOnly,
    sameSite: cookie.sameSite,
  };
  if (!cookie.hostOnly && cookie.domain) details.domain = cookie.domain;
  if (!cookie.session && cookie.expirationDate) details.expirationDate = cookie.expirationDate;
  return details;
}

/** Apply an array of cookies, returning how many succeeded/failed. */
export async function applyCookieArray(
  cookies: ExportedCookie[],
): Promise<{ applied: number; failed: number }> {
  let applied = 0;
  let failed = 0;
  for (const cookie of cookies) {
    if (!cookie || !cookie.name || !cookie.domain) continue;
    const result = await setCookie(toSetDetails(normalizeCookie(cookie)));
    if (result) applied++;
    else failed++;
  }
  return { applied, failed };
}

/** Restore a previously captured snapshot (used for rollback). */
export async function restoreCookies(domains: string[], snapshot: ExportedCookie[]): Promise<void> {
  await clearCookies(domains);
  await applyCookieArray(snapshot);
}
