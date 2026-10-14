import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { Cookies } from 'webextension-polyfill';
import type { ExportedCookie } from '../src/types';

const { setMock, getAllMock, removeMock, getStoresMock } = vi.hoisted(() => ({
  setMock: vi.fn(),
  getAllMock: vi.fn(),
  removeMock: vi.fn(),
  getStoresMock: vi.fn(),
}));

vi.mock('webextension-polyfill', () => ({
  default: {
    cookies: {
      set: setMock,
      getAll: getAllMock,
      remove: removeMock,
      getAllCookieStores: getStoresMock,
    },
  },
}));

import {
  dedupeCookies,
  formatCookies,
  cookieUrl,
  applyCookieArray,
  getCookiesForDomains,
  clearCookies,
  domainMatches,
  isExpired,
  normalizeCookie,
  isValidCookieShape,
  toEpochSeconds,
} from '../src/lib/cookies';

function cookie(partial: Partial<Cookies.Cookie> & { partitionKey?: unknown }): Cookies.Cookie {
  return {
    name: 'n',
    value: 'v',
    domain: '.example.com',
    path: '/',
    secure: true,
    httpOnly: false,
    sameSite: 'lax',
    session: false,
    hostOnly: false,
    storeId: '0',
    firstPartyDomain: '',
    ...partial,
  } as Cookies.Cookie;
}

beforeEach(() => {
  setMock.mockReset().mockResolvedValue(undefined);
  getAllMock.mockReset().mockResolvedValue([]);
  removeMock.mockReset().mockResolvedValue(undefined);
  // Default: store lookup unavailable (e.g. older browser) -> keep storeId.
  getStoresMock.mockReset().mockRejectedValue(new Error('not supported'));
});

describe('cookieUrl', () => {
  it('strips a leading dot and builds https url', () => {
    expect(cookieUrl('.github.com', '/')).toBe('https://github.com/');
    expect(cookieUrl('x.com', '/home')).toBe('https://x.com/home');
  });

  it('defaults an empty path to /', () => {
    expect(cookieUrl('x.com', '')).toBe('https://x.com/');
  });
});

describe('dedupeCookies', () => {
  it('removes cookies with the same name/domain/path/store', () => {
    const list = [cookie({ name: 'a' }), cookie({ name: 'a' }), cookie({ name: 'b' })];
    expect(dedupeCookies(list)).toHaveLength(2);
  });

  it('keeps cookies that differ by domain', () => {
    const list = [
      cookie({ name: 'a', domain: '.google.com' }),
      cookie({ name: 'a', domain: '.youtube.com' }),
    ];
    expect(dedupeCookies(list)).toHaveLength(2);
  });
});

describe('formatCookies', () => {
  it('maps browser cookies to the export shape', () => {
    const [out] = formatCookies([cookie({ name: 'sid', value: 'abc', expirationDate: 123 })]);
    expect(out).toMatchObject({
      name: 'sid',
      value: 'abc',
      domain: '.example.com',
      expirationDate: 123,
    });
  });
});

describe('getCookiesForDomains', () => {
  it('queries every domain (unpartitioned + partitioned) and de-duplicates', async () => {
    getAllMock.mockImplementation((d: { domain: string; partitionKey?: unknown }) => {
      if (d.partitionKey) return Promise.resolve([]); // no partitioned cookies here
      if (d.domain === 'google.com')
        return Promise.resolve([cookie({ name: 'a', domain: '.google.com' })]);
      return Promise.resolve([
        cookie({ name: 'a', domain: '.google.com' }),
        cookie({ name: 'b', domain: '.youtube.com' }),
      ]);
    });
    const result = await getCookiesForDomains(['google.com', 'youtube.com']);
    // 2 domains × (unpartitioned + first-party partitioned) = 4 queries.
    expect(getAllMock).toHaveBeenCalledTimes(4);
    expect(result).toHaveLength(2);
  });

  it('includes first-party partitioned (CHIPS) cookies', async () => {
    getAllMock.mockImplementation((d: { partitionKey?: unknown }) =>
      Promise.resolve(
        d.partitionKey
          ? [
              cookie({
                name: 'p',
                domain: '.chatgpt.com',
                partitionKey: { topLevelSite: 'https://chatgpt.com' },
              }),
            ]
          : [cookie({ name: 'u', domain: '.chatgpt.com' })],
      ),
    );
    const result = await getCookiesForDomains(['chatgpt.com']);
    expect(result).toHaveLength(2);
    expect(result.find((c) => c.name === 'p')?.partitionKey).toMatchObject({
      topLevelSite: 'https://chatgpt.com',
    });
  });

  it('ignores a browser that rejects the partitioned query', async () => {
    getAllMock.mockImplementation((d: { partitionKey?: unknown }) =>
      d.partitionKey
        ? Promise.reject(new Error('partitionKey not supported'))
        : Promise.resolve([cookie({ name: 'u', domain: '.chatgpt.com' })]),
    );
    const result = await getCookiesForDomains(['chatgpt.com']);
    expect(result).toHaveLength(1);
    expect(result[0].name).toBe('u');
  });
});

describe('applyCookieArray', () => {
  it('omits domain for host-only cookies and skips invalid entries', async () => {
    const arr: ExportedCookie[] = [
      {
        domain: '.x.com',
        name: 'auth',
        value: 'tok',
        path: '/',
        secure: true,
        httpOnly: true,
        sameSite: 'no_restriction',
        session: false,
        hostOnly: false,
        storeId: '0',
        expirationDate: 999,
      },
      {
        domain: 'x.com',
        name: 'host',
        value: 'h',
        path: '/',
        secure: true,
        httpOnly: false,
        sameSite: 'lax',
        session: true,
        hostOnly: true,
        storeId: '0',
      },
      { name: '', domain: '', value: '' } as ExportedCookie, // invalid -> skipped
    ];

    await applyCookieArray(arr);

    expect(setMock).toHaveBeenCalledTimes(2);
    const first = setMock.mock.calls[0][0];
    expect(first).toMatchObject({ name: 'auth', domain: '.x.com', expirationDate: 999 });
    const second = setMock.mock.calls[1][0];
    expect(second.domain).toBeUndefined(); // host-only
    expect(second.expirationDate).toBeUndefined(); // session cookie
  });

  it('counts applied vs failed from set() results', async () => {
    const good = {
      domain: '.x.com',
      name: 'a',
      value: 'v',
      path: '/',
      secure: true,
      httpOnly: false,
      sameSite: 'lax',
      session: false,
      hostOnly: false,
      storeId: '0',
    } as ExportedCookie;
    setMock.mockResolvedValueOnce({ name: 'a' }).mockResolvedValueOnce(null);
    const res = await applyCookieArray([good, { ...good, name: 'b' }]);
    expect(res.applied).toBe(1);
    expect(res.failed).toBe(1);
    expect(res.appliedNames.has('a')).toBe(true);
  });
});

describe('domainMatches', () => {
  it('matches base domain and subdomains, strips leading dot', () => {
    expect(domainMatches('.google.com', ['google.com', 'youtube.com'])).toBe(true);
    expect(domainMatches('accounts.google.com', ['google.com'])).toBe(true);
    expect(domainMatches('www.youtube.com', ['google.com', 'youtube.com'])).toBe(true);
  });

  it('rejects cookies from a different service', () => {
    expect(domainMatches('.google.com', ['github.com'])).toBe(false);
    expect(domainMatches('evilgoogle.com', ['google.com'])).toBe(false);
    expect(domainMatches('', ['google.com'])).toBe(false);
  });
});

describe('isExpired', () => {
  const now = 1_700_000_000_000; // fixed "now" in ms
  it('is true for past expirationDate', () => {
    expect(isExpired({ expirationDate: 1 } as ExportedCookie, now)).toBe(true);
  });
  it('is false for future or missing expirationDate', () => {
    expect(isExpired({ expirationDate: now / 1000 + 1000 } as ExportedCookie, now)).toBe(false);
    expect(isExpired({} as ExportedCookie, now)).toBe(false);
  });
});

describe('normalizeCookie', () => {
  it('forces Secure for SameSite=None', () => {
    const out = normalizeCookie({
      name: 'x',
      sameSite: 'no_restriction',
      secure: false,
    } as ExportedCookie);
    expect(out.secure).toBe(true);
  });

  it('fixes __Host- cookies (secure, path /, host-only)', () => {
    const out = normalizeCookie({
      name: '__Host-session',
      path: '/app',
      secure: false,
      hostOnly: false,
    } as ExportedCookie);
    expect(out).toMatchObject({ secure: true, path: '/', hostOnly: true });
  });
});

describe('isValidCookieShape (strict)', () => {
  const base = { name: 'a', value: 'v', domain: '.x.com' };
  it('accepts a minimal valid cookie', () => {
    expect(isValidCookieShape(base)).toBe(true);
  });
  it('rejects NaN / negative / Infinity expirationDate', () => {
    expect(isValidCookieShape({ ...base, expirationDate: NaN })).toBe(false);
    expect(isValidCookieShape({ ...base, expirationDate: -5 })).toBe(false);
    expect(isValidCookieShape({ ...base, expirationDate: Infinity })).toBe(false);
  });
  it('rejects non-boolean flags', () => {
    expect(isValidCookieShape({ ...base, secure: 'yes' })).toBe(false);
    expect(isValidCookieShape({ ...base, httpOnly: 1 })).toBe(false);
  });
});

describe('applyCookieArray storeId passthrough', () => {
  const c = {
    name: 'a',
    value: 'v',
    domain: '.x.com',
    path: '/',
    secure: true,
    httpOnly: false,
    sameSite: 'lax',
    session: false,
    hostOnly: false,
    storeId: 'firefox-container-3',
  } as ExportedCookie;

  it('forwards storeId when the store lookup is unavailable', async () => {
    // getAllCookieStores rejects (default) -> we can't verify, so keep it.
    await applyCookieArray([c]);
    expect(setMock.mock.calls[0][0]).toMatchObject({ storeId: 'firefox-container-3' });
  });

  it('keeps storeId when the store exists in this browser', async () => {
    getStoresMock.mockResolvedValue([{ id: 'firefox-container-3', tabIds: [] }]);
    await applyCookieArray([c]);
    expect(setMock.mock.calls[0][0]).toMatchObject({ storeId: 'firefox-container-3' });
  });

  it('drops a storeId that does not exist here (Chrome export -> Firefox)', async () => {
    // This browser only has firefox-default; the Chrome "0" store is meaningless.
    getStoresMock.mockResolvedValue([{ id: 'firefox-default', tabIds: [] }]);
    await applyCookieArray([{ ...c, storeId: '0' }]);
    const arg = setMock.mock.calls[0][0];
    expect('storeId' in arg).toBe(false); // fell back to the default store
  });
});

describe('CHIPS (partitioned cookies)', () => {
  const partition = { topLevelSite: 'https://chatgpt.com' };

  it('formatCookies preserves the partitionKey', () => {
    const [out] = formatCookies([cookie({ name: 'p', partitionKey: partition })]);
    expect(out.partitionKey).toMatchObject(partition);
  });

  it('formatCookies omits partitionKey for unpartitioned cookies', () => {
    const [out] = formatCookies([cookie({ name: 'u' })]);
    expect('partitionKey' in out).toBe(false);
  });

  it('dedupe keeps a partitioned and unpartitioned cookie of the same name', () => {
    const list = [cookie({ name: 'a' }), cookie({ name: 'a', partitionKey: partition })];
    expect(dedupeCookies(list)).toHaveLength(2);
  });

  it('dedupe collapses two cookies in the same partition', () => {
    const list = [
      cookie({ name: 'a', partitionKey: partition }),
      cookie({ name: 'a', partitionKey: partition }),
    ];
    expect(dedupeCookies(list)).toHaveLength(1);
  });

  it('forwards partitionKey to cookies.set on apply', async () => {
    const c = {
      name: 'p',
      value: 'v',
      domain: '.chatgpt.com',
      path: '/',
      secure: true,
      httpOnly: false,
      sameSite: 'lax',
      session: false,
      hostOnly: false,
      storeId: '0',
      partitionKey: partition,
    } as ExportedCookie;
    await applyCookieArray([c]);
    expect(setMock.mock.calls[0][0]).toMatchObject({ partitionKey: partition });
  });

  it('clearCookies removes a partitioned cookie with its key', async () => {
    getAllMock.mockImplementation((d: { partitionKey?: unknown }) =>
      Promise.resolve(
        d.partitionKey
          ? [cookie({ name: 'p', domain: '.chatgpt.com', partitionKey: partition })]
          : [],
      ),
    );
    await clearCookies(['chatgpt.com']);
    const removedWithKey = removeMock.mock.calls
      .map((c) => c[0] as { partitionKey?: { topLevelSite?: string } })
      .some((r) => r.partitionKey?.topLevelSite === 'https://chatgpt.com');
    expect(removedWithKey).toBe(true);
  });

  it('clearCookies tolerates a failing partitioned remove', async () => {
    getAllMock.mockImplementation((d: { partitionKey?: unknown }) =>
      Promise.resolve(
        d.partitionKey
          ? [cookie({ name: 'p', domain: '.chatgpt.com', partitionKey: partition })]
          : [cookie({ name: 'u', domain: '.chatgpt.com' })],
      ),
    );
    removeMock.mockImplementation((d: { partitionKey?: unknown }) =>
      d.partitionKey ? Promise.reject(new Error('unsupported')) : Promise.resolve(),
    );
    // The partitioned remove rejects, but clearCookies must still resolve.
    await expect(clearCookies(['chatgpt.com'])).resolves.toBeUndefined();
  });

  it('normalizeCookie forces Secure on a partitioned cookie', () => {
    const out = normalizeCookie({
      name: 'p',
      value: 'v',
      domain: '.x.com',
      secure: false,
      partitionKey: partition,
    } as ExportedCookie);
    expect(out.secure).toBe(true);
  });

  it('isValidCookieShape accepts a valid partitionKey and rejects a malformed one', () => {
    const base = { name: 'a', value: 'v', domain: '.x.com' };
    expect(isValidCookieShape({ ...base, partitionKey: partition })).toBe(true);
    expect(isValidCookieShape({ ...base, partitionKey: { topLevelSite: 5 } })).toBe(false);
    expect(isValidCookieShape({ ...base, partitionKey: { hasCrossSiteAncestor: 'yes' } })).toBe(
      false,
    );
  });
});

describe('millisecond expirations', () => {
  const now = 1_700_000_000_000;
  it('toEpochSeconds converts milliseconds and leaves seconds alone', () => {
    expect(toEpochSeconds(1_700_000_000)).toBe(1_700_000_000);
    expect(toEpochSeconds(1_700_000_000_123)).toBe(1_700_000_000);
  });
  it('isExpired understands millisecond timestamps', () => {
    expect(isExpired({ expirationDate: now - 1000 } as ExportedCookie, now)).toBe(true);
    expect(isExpired({ expirationDate: now + 60_000 } as ExportedCookie, now)).toBe(false);
  });
  it('normalizeCookie converts a millisecond expiration to seconds', () => {
    const out = normalizeCookie({
      name: 'a',
      value: 'v',
      domain: '.x.com',
      expirationDate: 1_700_000_000_500,
    } as ExportedCookie);
    expect(out.expirationDate).toBe(1_700_000_000);
  });
});

describe('normalizeCookie hostOnly inference', () => {
  const base = { name: 'a', value: 'v', path: '/' } as ExportedCookie;
  it('treats a dotted domain as a domain cookie when hostOnly is missing', () => {
    const c = { ...base, domain: '.x.com' } as Partial<ExportedCookie>;
    delete c.hostOnly;
    expect(normalizeCookie(c as ExportedCookie).hostOnly).toBe(false);
  });
  it('treats a bare domain as host-only when hostOnly is missing', () => {
    const c = { ...base, domain: 'www.x.com' } as Partial<ExportedCookie>;
    delete c.hostOnly;
    expect(normalizeCookie(c as ExportedCookie).hostOnly).toBe(true);
  });
  it('keeps an explicit hostOnly', () => {
    expect(normalizeCookie({ ...base, domain: 'x.com', hostOnly: false }).hostOnly).toBe(false);
  });
});
