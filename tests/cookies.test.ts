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
  domainMatches,
  isExpired,
  normalizeCookie,
  isValidCookieShape,
} from '../src/lib/cookies';

function cookie(partial: Partial<Cookies.Cookie>): Cookies.Cookie {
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
  it('queries every domain and de-duplicates', async () => {
    getAllMock
      .mockResolvedValueOnce([cookie({ name: 'a', domain: '.google.com' })])
      .mockResolvedValueOnce([
        cookie({ name: 'a', domain: '.google.com' }),
        cookie({ name: 'b', domain: '.youtube.com' }),
      ]);
    const result = await getCookiesForDomains(['google.com', 'youtube.com']);
    expect(getAllMock).toHaveBeenCalledTimes(2);
    expect(result).toHaveLength(2);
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
