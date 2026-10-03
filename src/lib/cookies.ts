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

/** Get all cookies across several domains, de-duplicated. */
export async function getCookiesForDomains(domains: string[]): Promise<Cookies.Cookie[]> {
  const all: Cookies.Cookie[] = [];
  for (const domain of domains) {
    const cookies = await browser.cookies.getAll({ domain });
    all.push(...cookies);
  }
  return dedupeCookies(all);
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

export async function setCookie(details: Cookies.SetDetailsType): Promise<void> {
  await browser.cookies.set(details);
}

/** Apply an imported array of cookies to the browser. */
export async function applyCookieArray(cookies: ExportedCookie[]): Promise<void> {
  for (const cookie of cookies) {
    if (!cookie || !cookie.name || !cookie.domain) continue;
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
    await setCookie(details);
  }
}
