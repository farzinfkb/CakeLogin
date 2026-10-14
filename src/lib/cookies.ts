import browser from 'webextension-polyfill';
import type { Cookies } from 'webextension-polyfill';
import type { ExportedCookie, SameSite, CookiePartitionKey } from '../types';

/**
 * The polyfill types predate CHIPS, so model the extra `partitionKey` field
 * here and cast at the `browser.cookies.*` boundary.
 */
type BrowserCookie = Cookies.Cookie & { partitionKey?: CookiePartitionKey | null };

/** Stable string for a partition key, so it can take part in dedupe keys. */
function partitionKeyStr(pk?: CookiePartitionKey | null): string {
  if (!pk) return '';
  return `${pk.topLevelSite ?? ''}#${pk.hasCrossSiteAncestor ?? ''}`;
}

type KeyShape = Pick<Cookies.Cookie, 'name' | 'domain' | 'path' | 'storeId'> & {
  partitionKey?: CookiePartitionKey | null;
};

/** Unique key for a cookie across name/domain/path/store/partition. */
function cookieKey(c: KeyShape): string {
  return `${c.name}|${c.domain}|${c.path}|${c.storeId}|${partitionKeyStr(c.partitionKey)}`;
}

/** Remove duplicate cookies (pure). */
export function dedupeCookies<T extends KeyShape>(cookies: T[]): T[] {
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
export function formatCookies(cookies: BrowserCookie[]): ExportedCookie[] {
  return cookies.map((c) => {
    const out: ExportedCookie = {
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
    };
    // Preserve the CHIPS partition so partitioned cookies round-trip.
    if (c.partitionKey) out.partitionKey = c.partitionKey;
    return out;
  });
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

/**
 * Anything above this is a millisecond timestamp, not seconds: 1e11 seconds is
 * the year 5138, while millisecond timestamps for today are ~1.7e12.
 */
const MAX_EPOCH_SECONDS = 1e11;

/**
 * An expiration in epoch seconds. Some tools export milliseconds instead, which
 * would otherwise become a cookie that expires tens of thousands of years from
 * now — convert those back to seconds. (pure)
 */
export function toEpochSeconds(value: number): number {
  return value > MAX_EPOCH_SECONDS ? Math.floor(value / 1000) : value;
}

/** Is this cookie already expired? (pure) expirationDate is epoch seconds. */
export function isExpired(c: ExportedCookie, now: number = Date.now()): boolean {
  return typeof c.expirationDate === 'number' && toEpochSeconds(c.expirationDate) * 1000 <= now;
}

/**
 * Normalise a cookie so the browser will accept it (pure):
 *  - SameSite=None (no_restriction) requires Secure.
 *  - `__Host-` cookies must be Secure, path "/", and host-only (no domain).
 *  - `__Secure-` cookies must be Secure.
 *  - Millisecond expirations are converted to seconds.
 *  - A missing `hostOnly` is inferred from the domain's leading dot.
 */
export function normalizeCookie(c: ExportedCookie): ExportedCookie {
  const out: ExportedCookie = { ...c };
  if (typeof out.expirationDate === 'number') {
    out.expirationDate = toEpochSeconds(out.expirationDate);
  }
  // Exports from other tools may omit `hostOnly`. Infer it from the domain the
  // way browsers do: a leading dot means a domain cookie, otherwise host-only —
  // rather than silently widening the cookie to every subdomain.
  if (typeof out.hostOnly !== 'boolean') out.hostOnly = !(out.domain ?? '').startsWith('.');
  if (out.sameSite === 'no_restriction') out.secure = true;
  if (out.name.startsWith('__Secure-')) out.secure = true;
  // Partitioned (CHIPS) cookies must be Secure or the browser rejects them.
  if (out.partitionKey) out.secure = true;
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
  // Reject NaN / Infinity / negative values. (Millisecond-scale timestamps are
  // accepted and converted to seconds by `toEpochSeconds`.)
  if (o.expirationDate !== undefined) {
    if (typeof o.expirationDate !== 'number' || !Number.isFinite(o.expirationDate)) return false;
    if (o.expirationDate < 0) return false;
  }
  // Booleans, when present, must actually be booleans.
  for (const flag of ['secure', 'httpOnly', 'hostOnly', 'session'] as const) {
    if (o[flag] !== undefined && typeof o[flag] !== 'boolean') return false;
  }
  if (o.storeId !== undefined && typeof o.storeId !== 'string') return false;
  // Partition key (CHIPS), when present, must be a well-formed object.
  if (o.partitionKey != null) {
    if (typeof o.partitionKey !== 'object') return false;
    const pk = o.partitionKey as Record<string, unknown>;
    if (pk.topLevelSite !== undefined && typeof pk.topLevelSite !== 'string') return false;
    if (pk.hasCrossSiteAncestor !== undefined && typeof pk.hasCrossSiteAncestor !== 'boolean')
      return false;
  }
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

/**
 * Also fetch cookies partitioned (CHIPS) under this domain's own top-level
 * site — those are invisible to a plain `getAll`. Best-effort: a browser that
 * doesn't support `partitionKey` just returns nothing / throws, which we ignore.
 */
async function getPartitionedCookies(domain: string): Promise<BrowserCookie[]> {
  const base = domain.startsWith('.') ? domain.substring(1) : domain;
  try {
    const cookies = await browser.cookies.getAll({
      domain,
      partitionKey: { topLevelSite: 'https://' + base },
    } as Cookies.GetAllDetailsType);
    return cookies as BrowserCookie[];
  } catch {
    return [];
  }
}

/** Get all cookies across several domains, de-duplicated. */
export async function getCookiesForDomains(domains: string[]): Promise<BrowserCookie[]> {
  const all: BrowserCookie[] = [];
  for (const domain of domains) {
    let cookies: BrowserCookie[];
    try {
      cookies = (await browser.cookies.getAll({ domain })) as BrowserCookie[];
    } catch (err) {
      // Only retry the specific Firefox First-Party Isolation failure — don't
      // swallow unrelated errors (which would hide the real cause on Chrome).
      if (!/firstPartyDomain/i.test((err as Error).message)) throw err;
      cookies = (await browser.cookies.getAll({
        domain,
        firstPartyDomain: null,
      } as Cookies.GetAllDetailsType)) as BrowserCookie[];
    }
    all.push(...cookies);
    all.push(...(await getPartitionedCookies(domain)));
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
    const details: Cookies.RemoveDetailsType = {
      url: cookieUrl(cookie.domain, cookie.path),
      name: cookie.name,
      storeId: cookie.storeId,
    };
    if (cookie.partitionKey) {
      // A partitioned cookie is only removed when its key is supplied. Partition
      // support varies by browser/version, so a failed partitioned remove is
      // best-effort — it must not abort the whole apply into a rollback.
      (details as Cookies.RemoveDetailsType & { partitionKey: CookiePartitionKey }).partitionKey =
        cookie.partitionKey;
      try {
        await browser.cookies.remove(details);
      } catch {
        /* best-effort: leave the stale partitioned cookie rather than failing */
      }
    } else {
      await browser.cookies.remove(details);
    }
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
  // Re-create a partitioned (CHIPS) cookie in the same partition.
  if (cookie.partitionKey) {
    (details as Cookies.SetDetailsType & { partitionKey: CookiePartitionKey }).partitionKey =
      cookie.partitionKey;
  }
  return details;
}

export interface ApplyCookiesResult {
  applied: number;
  failed: number;
  /** Names of cookies that were set successfully. */
  appliedNames: Set<string>;
  /** Cookie stores the cookies were written to (e.g. Firefox containers). */
  storeIds: Set<string>;
}

/** Apply an array of cookies, returning counts and the set of applied names. */
export async function applyCookieArray(cookies: ExportedCookie[]): Promise<ApplyCookiesResult> {
  let applied = 0;
  let failed = 0;
  const appliedNames = new Set<string>();
  const storeIds = new Set<string>();
  const validStoreIds = await getValidStoreIds();
  for (const cookie of cookies) {
    if (!isValidCookieShape(cookie)) continue;
    const result = await setCookie(toSetDetails(normalizeCookie(cookie), validStoreIds));
    if (result) {
      applied++;
      appliedNames.add(cookie.name);
      if (result.storeId) storeIds.add(result.storeId);
    } else {
      failed++;
    }
  }
  return { applied, failed, appliedNames, storeIds };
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
    return { applied: 0, failed: snapshot.length, appliedNames: new Set(), storeIds: new Set() };
  }
}
