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

const VALID_SAME_SITE: SameSite[] = ['no_restriction', 'lax', 'strict', 'unspecified'];

/**
 * Validate the shape of an imported cookie (pure). Guards against malformed
 * input (e.g. a numeric `name`) that would otherwise throw later during
 * normalisation/setting — after cookies have already been cleared.
 */
export function isValidCookieShape(c: unknown): c is ExportedCookie {
  if (typeof c !== 'object' || c === null) return false;
  const o = c as Record<string, unknown>;
  if (typeof o.name !== 'string' || o.name.length === 0) return false;
  if (typeof o.value !== 'string') return false;
  if (typeof o.domain !== 'string' || o.domain.length === 0) return false;
  if (o.path !== undefined && typeof o.path !== 'string') return false;
  // `null` (common in Cookie-Editor exports) is tolerated and treated as "unset".
  if (o.sameSite != null && !VALID_SAME_SITE.includes(o.sameSite as SameSite)) return false;
  // Reject NaN / Infinity / negative / millisecond-scale garbage.
  if (o.expirationDate !== undefined) {
    if (typeof o.expirationDate !== 'number' || !Number.isFinite(o.expirationDate)) return false;
    if (o.expirationDate < 0) return false;
  }
  // Booleans, when present, must actually be booleans.
  for (const flag of ['secure', 'httpOnly', 'hostOnly', 'session'] as const) {
    if (o[flag] !== undefined && typeof o[flag] !== 'boolean') return false;
  }
  if (o.storeId !== undefined && typeof o.storeId !== 'string') return false;
  return true;
}

/**
 * True when Firefox First-Party Isolation is blocking plain cookie calls.
 * Under FPI, writing/removing cookies needs a firstPartyDomain we can't know
 * for imported cookies, so apply is refused with a clear error instead of
 * half-clearing and then failing the rollback.
 */
export async function isFpiBlocking(domain: string): Promise<boolean> {
  try {
    await browser.cookies.getAll({ domain });
    return false;
  } catch (err) {
    return /firstPartyDomain/i.test((err as Error).message);
  }
}

/** Get all cookies across several domains, de-duplicated. */
export async function getCookiesForDomains(domains: string[]): Promise<Cookies.Cookie[]> {
  const all: Cookies.Cookie[] = [];
  for (const domain of domains) {
    let cookies: Cookies.Cookie[];
    try {
      cookies = await browser.cookies.getAll({ domain });
    } catch (err) {
      // Only retry the specific Firefox First-Party Isolation failure — don't
      // swallow unrelated errors (which would hide the real cause on Chrome).
      if (!/firstPartyDomain/i.test((err as Error).message)) throw err;
      cookies = await browser.cookies.getAll({
        domain,
        firstPartyDomain: null,
      } as Cookies.GetAllDetailsType);
    }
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

/**
 * The cookie-store ids that exist in THIS browser, or `null` if they couldn't
 * be determined (then we keep whatever storeId the cookie carries). Chrome uses
 * `"0"`/`"1"`; Firefox uses `firefox-default` / `firefox-container-N` — so a
 * store id from an export taken in another browser is meaningless here.
 */
export async function getValidStoreIds(): Promise<Set<string> | null> {
  try {
    const stores = await browser.cookies.getAllCookieStores();
    return new Set(stores.map((s) => s.id));
  } catch {
    return null;
  }
}

function toSetDetails(
  cookie: ExportedCookie,
  validStoreIds?: Set<string> | null,
): Cookies.SetDetailsType {
  const details: Cookies.SetDetailsType = {
    url: cookieUrl(cookie.domain, cookie.path),
    name: cookie.name,
    value: cookie.value,
    path: cookie.path || '/',
    secure: cookie.secure,
    httpOnly: cookie.httpOnly,
  };
  if (cookie.sameSite != null) details.sameSite = cookie.sameSite;
  if (!cookie.hostOnly && cookie.domain) details.domain = cookie.domain;
  if (!cookie.session && cookie.expirationDate) details.expirationDate = cookie.expirationDate;
  // Preserve the cookie's store (Firefox containers / incognito) — but only if
  // that store actually exists in this browser. A Chrome export's `"0"` is not
  // a valid Firefox store id, so forwarding it would make every `set` fail; in
  // that case drop it and fall back to the default store.
  if (cookie.storeId && (validStoreIds == null || validStoreIds.has(cookie.storeId))) {
    details.storeId = cookie.storeId;
  }
  return details;
}

export interface ApplyCookiesResult {
  applied: number;
  failed: number;
  /** Names of cookies that were set successfully. */
  appliedNames: Set<string>;
}

/** Apply an array of cookies, returning counts and the set of applied names. */
export async function applyCookieArray(cookies: ExportedCookie[]): Promise<ApplyCookiesResult> {
  let applied = 0;
  let failed = 0;
  const appliedNames = new Set<string>();
  const validStoreIds = await getValidStoreIds();
  for (const cookie of cookies) {
    if (!isValidCookieShape(cookie)) continue;
    const result = await setCookie(toSetDetails(normalizeCookie(cookie), validStoreIds));
    if (result) {
      applied++;
      appliedNames.add(cookie.name);
    } else {
      failed++;
    }
  }
  return { applied, failed, appliedNames };
}

/** Restore a previously captured snapshot, returning what was re-applied. */
export async function restoreCookies(
  domains: string[],
  snapshot: ExportedCookie[],
): Promise<ApplyCookiesResult> {
  try {
    await clearCookies(domains);
    return await applyCookieArray(snapshot);
  } catch {
    return { applied: 0, failed: snapshot.length, appliedNames: new Set() };
  }
}
