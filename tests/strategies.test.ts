import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import type { ExportedCookie } from '../src/types';

const { setMock, getAllMock, removeMock } = vi.hoisted(() => ({
  setMock: vi.fn(),
  getAllMock: vi.fn(),
  removeMock: vi.fn(),
}));

vi.mock('webextension-polyfill', () => ({
  default: { cookies: { set: setMock, getAll: getAllMock, remove: removeMock } },
}));

import { exportSession, applySession } from '../src/lib/strategies';
import { makeCookieEnvelope, makeTokenEnvelope } from '../src/lib/envelope';
import { PLATFORMS } from '../src/lib/platforms';

function cookie(over: Partial<ExportedCookie> = {}): ExportedCookie {
  return {
    domain: '.github.com',
    name: 'user_session',
    value: 'v',
    path: '/',
    secure: true,
    httpOnly: true,
    sameSite: 'lax',
    session: false,
    hostOnly: false,
    storeId: '0',
    expirationDate: Date.now() / 1000 + 100000,
    ...over,
  };
}

beforeEach(() => {
  setMock.mockReset().mockResolvedValue({ name: 'ok' });
  getAllMock.mockReset().mockResolvedValue([]);
  removeMock.mockReset().mockResolvedValue(undefined);
});

afterEach(() => vi.unstubAllGlobals());

describe('exportSession (cookie)', () => {
  it('wraps live cookies in a versioned envelope', async () => {
    getAllMock.mockResolvedValue([{ ...cookie(), firstPartyDomain: '' }]);
    const res = await exportSession('github', PLATFORMS.github);
    expect(res.ok).toBe(true);
    if (res.ok) {
      const env = JSON.parse(res.data);
      expect(env).toMatchObject({ v: 1, platform: 'github' });
      expect(env.cookies).toHaveLength(1);
    }
  });

  it('reports noSession when there are no cookies', async () => {
    getAllMock.mockResolvedValue([]);
    const res = await exportSession('github', PLATFORMS.github);
    expect(res).toMatchObject({ ok: false, error: 'noSession' });
  });

  it('reports noSession when only tracking cookies exist (no critical cookie)', async () => {
    getAllMock.mockResolvedValue([{ ...cookie({ name: '_ga' }), firstPartyDomain: '' }]);
    const res = await exportSession('github', PLATFORMS.github);
    expect(res).toMatchObject({ ok: false, error: 'noSession' });
  });
});

describe('exportSession (token / ChatGPT)', () => {
  it('returns an http error when the response is not ok', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 403 }));
    const res = await exportSession('chatgpt', PLATFORMS.chatgpt);
    expect(res).toMatchObject({ ok: false, error: 'http' });
  });

  it('returns http error when the body is not JSON (Cloudflare HTML)', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: () => Promise.reject(new Error('not json')),
      }),
    );
    const res = await exportSession('chatgpt', PLATFORMS.chatgpt);
    expect(res).toMatchObject({ ok: false, error: 'http' });
  });

  it('rejects an incomplete session that import could not use', async () => {
    // sessionToken only -> import needs account.id + user.id too
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({ ok: true, json: () => Promise.resolve({ sessionToken: 't' }) }),
    );
    const res = await exportSession('chatgpt', PLATFORMS.chatgpt);
    expect(res).toMatchObject({ ok: false, error: 'noSession' });
  });

  it('wraps a fully importable session', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: () => Promise.resolve({ sessionToken: 't', account: { id: 'a' }, user: { id: 'u' } }),
      }),
    );
    const res = await exportSession('chatgpt', PLATFORMS.chatgpt);
    expect(res.ok).toBe(true);
    if (res.ok) expect(JSON.parse(res.data)).toMatchObject({ platform: 'chatgpt' });
  });
});

describe('applySession (cookie)', () => {
  it('applies matching cookies and reports stats', async () => {
    const payload = JSON.stringify(makeCookieEnvelope('github', [cookie(), cookie({ name: 'b' })]));
    const res = await applySession('github', PLATFORMS.github, payload);
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.applied).toBe(2);
      expect(res.failed).toBe(0);
    }
  });

  it('rejects an envelope tagged with a different platform', async () => {
    const payload = JSON.stringify(
      makeCookieEnvelope('google', [cookie({ domain: '.google.com' })]),
    );
    const res = await applySession('github', PLATFORMS.github, payload);
    expect(res).toMatchObject({ ok: false, error: 'wrongPlatform', detectedPlatform: 'google' });
  });

  it('rejects cookies whose domain belongs to another service', async () => {
    // legacy array (no platform tag) full of google cookies, pasted on github
    const payload = JSON.stringify([cookie({ domain: '.google.com' })]);
    const res = await applySession('github', PLATFORMS.github, payload);
    expect(res).toMatchObject({ ok: false, error: 'wrongPlatform' });
  });

  it('skips expired cookies and fails with noValid when none remain', async () => {
    const payload = JSON.stringify(makeCookieEnvelope('github', [cookie({ expirationDate: 1 })]));
    const res = await applySession('github', PLATFORMS.github, payload);
    expect(res).toMatchObject({ ok: false, error: 'noValid' });
  });

  it('rolls back the previous session when the new one fails to apply', async () => {
    // The pre-existing cookie that must be restored.
    getAllMock.mockResolvedValue([
      { ...cookie({ name: 'old', value: 'KEEP' }), firstPartyDomain: '' },
    ]);
    // New cookie set() fails; restoring the old cookie succeeds.
    setMock.mockImplementation((d: { name: string }) =>
      Promise.resolve(d.name === 'old' ? { name: 'old' } : null),
    );
    const payload = JSON.stringify(makeCookieEnvelope('github', [cookie({ value: 'NEW' })]));
    const res = await applySession('github', PLATFORMS.github, payload);
    expect(res).toMatchObject({ ok: false, error: 'applyFailed' });
    // the snapshot cookie was re-set with its original value
    const restored = setMock.mock.calls.find((c) => c[0].name === 'old');
    expect(restored?.[0]).toMatchObject({ name: 'old', value: 'KEEP' });
  });

  it('reports rollbackFailed when a critical cookie cannot be restored', async () => {
    // snapshot contains the critical cookie; restoring it also fails
    getAllMock.mockResolvedValue([{ ...cookie({ name: 'user_session' }), firstPartyDomain: '' }]);
    setMock.mockResolvedValue(null); // everything fails, including restore
    const payload = JSON.stringify(makeCookieEnvelope('github', [cookie()]));
    const res = await applySession('github', PLATFORMS.github, payload);
    expect(res).toMatchObject({ ok: false, error: 'rollbackFailed' });
  });

  it('refuses (incomplete) when the import lacks the critical cookie — no wipe', async () => {
    const payload = JSON.stringify(
      makeCookieEnvelope('github', [cookie({ name: 'not_the_session' })]),
    );
    const res = await applySession('github', PLATFORMS.github, payload);
    expect(res).toMatchObject({ ok: false, error: 'incomplete' });
    expect(removeMock).not.toHaveBeenCalled(); // never cleared existing cookies
  });

  it('rolls back when a critical cookie is present but fails to set', async () => {
    getAllMock.mockResolvedValue([{ ...cookie({ name: 'old' }), firstPartyDomain: '' }]);
    // user_session is GitHub's critical cookie; make only it fail, others succeed
    setMock.mockImplementation((d: { name: string }) =>
      Promise.resolve(d.name === 'user_session' ? null : { name: d.name }),
    );
    const payload = JSON.stringify(
      makeCookieEnvelope('github', [cookie({ name: 'user_session' }), cookie({ name: 'other' })]),
    );
    const res = await applySession('github', PLATFORMS.github, payload);
    expect(res).toMatchObject({ ok: false, error: 'applyFailed' });
  });

  it('rejects a payload from a newer envelope version', async () => {
    const payload = JSON.stringify({ v: 999, platform: 'github', cookies: [cookie()] });
    const res = await applySession('github', PLATFORMS.github, payload);
    expect(res).toMatchObject({ ok: false, error: 'versionTooNew' });
  });

  it('rejects a malformed cookie (numeric name) without going destructive', async () => {
    const bad = JSON.stringify(
      makeCookieEnvelope('github', [{ ...cookie(), name: 5 } as unknown as never]),
    );
    const res = await applySession('github', PLATFORMS.github, bad);
    // no valid cookies survive shape validation -> nothing destructive happens
    expect(res.ok).toBe(false);
    expect(removeMock).not.toHaveBeenCalled();
    expect(setMock).not.toHaveBeenCalled();
  });

  it('accepts a cookie with sameSite null (Cookie-Editor style)', async () => {
    const payload = JSON.stringify(
      makeCookieEnvelope('github', [
        { ...cookie({ name: 'user_session' }), sameSite: null } as unknown as never,
      ]),
    );
    const res = await applySession('github', PLATFORMS.github, payload);
    expect(res.ok).toBe(true);
    // sameSite was omitted (not forwarded as null) when setting
    const setArg = setMock.mock.calls.find((c) => c[0].name === 'user_session')?.[0];
    expect(setArg && 'sameSite' in setArg).toBe(false);
  });

  it('rejects invalid JSON', async () => {
    const res = await applySession('github', PLATFORMS.github, 'not json');
    expect(res).toMatchObject({ ok: false, error: 'format' });
  });

  it('refuses with fpiUnsupported under Firefox First-Party Isolation', async () => {
    // getAll throws the FPI error -> no destructive work happens
    getAllMock.mockRejectedValue(new Error('…firstPartyDomain attribute was not set'));
    const payload = JSON.stringify(
      makeCookieEnvelope('github', [cookie({ name: 'user_session' })]),
    );
    const res = await applySession('github', PLATFORMS.github, payload);
    expect(res).toMatchObject({ ok: false, error: 'fpiUnsupported' });
    expect(removeMock).not.toHaveBeenCalled();
  });
});

describe('applySession (cookie) — CHIPS', () => {
  it('re-applies a partitioned cookie with its partitionKey', async () => {
    const partition = { topLevelSite: 'https://github.com' };
    const payload = JSON.stringify(
      makeCookieEnvelope('github', [
        cookie({ name: 'user_session' }),
        cookie({ name: '__Host-part', partitionKey: partition }),
      ]),
    );
    const res = await applySession('github', PLATFORMS.github, payload);
    expect(res.ok).toBe(true);
    const partSet = setMock.mock.calls.find((c) => c[0].name === '__Host-part')?.[0];
    expect(partSet).toMatchObject({ partitionKey: partition });
  });
});

describe('applySession (cookie) — Cloudflare preservation', () => {
  it("re-applies the browser's local Cloudflare cookie after clearing", async () => {
    getAllMock.mockResolvedValue([
      { ...cookie({ name: 'cf_clearance', value: 'LOCAL' }), firstPartyDomain: '' },
    ]);
    const payload = JSON.stringify(
      makeCookieEnvelope('github', [cookie({ name: 'user_session' })]),
    );
    const res = await applySession('github', PLATFORMS.github, payload);
    expect(res.ok).toBe(true);
    const cf = setMock.mock.calls.find((c) => c[0].name === 'cf_clearance')?.[0];
    expect(cf).toMatchObject({ name: 'cf_clearance', value: 'LOCAL' });
  });

  it("does not let an import's Cloudflare cookie overwrite the local one", async () => {
    getAllMock.mockResolvedValue([
      { ...cookie({ name: 'cf_clearance', value: 'LOCAL' }), firstPartyDomain: '' },
    ]);
    const payload = JSON.stringify(
      makeCookieEnvelope('github', [
        cookie({ name: 'user_session' }),
        cookie({ name: 'cf_clearance', value: 'FOREIGN' }),
      ]),
    );
    await applySession('github', PLATFORMS.github, payload);
    const cfSets = setMock.mock.calls.filter((c) => c[0].name === 'cf_clearance');
    // Only the local value is ever written; the foreign one is dropped.
    expect(cfSets.every((c) => c[0].value === 'LOCAL')).toBe(true);
  });
});

describe('applySession (ChatGPT chunked token rollback)', () => {
  it('counts a restored CHUNKED token cookie as the critical cookie (prefix match)', async () => {
    // Snapshot holds a chunked critical cookie (…session-token.0).
    getAllMock.mockResolvedValue([
      {
        ...cookie({ name: '__Secure-next-auth.session-token.0', domain: '.chatgpt.com' }),
        firstPartyDomain: '',
      },
    ]);
    // The NEW (unchunked) token set fails -> apply fails; restoring the chunk succeeds.
    setMock.mockImplementation((d: { name: string }) =>
      Promise.resolve(d.name === '__Secure-next-auth.session-token' ? null : { name: d.name }),
    );
    const payload = JSON.stringify(
      makeTokenEnvelope('chatgpt', { sessionToken: 't', account: { id: 'a' }, user: { id: 'u' } }),
    );
    const res = await applySession('chatgpt', PLATFORMS.chatgpt, payload);
    // Without prefix matching this would be a false rollbackFailed; with it, the
    // restored `.0` chunk satisfies the critical cookie -> applyFailed.
    expect(res).toMatchObject({ ok: false, error: 'applyFailed' });
  });
});

describe('applySession (token / ChatGPT)', () => {
  it('applies a valid token envelope', async () => {
    const payload = JSON.stringify(
      makeTokenEnvelope('chatgpt', { sessionToken: 't', account: { id: 'a' }, user: { id: 'u' } }),
    );
    const res = await applySession('chatgpt', PLATFORMS.chatgpt, payload);
    expect(res.ok).toBe(true);
  });

  it('fails as incomplete when required fields are missing', async () => {
    const payload = JSON.stringify(makeTokenEnvelope('chatgpt', { sessionToken: 't' }));
    const res = await applySession('chatgpt', PLATFORMS.chatgpt, payload);
    expect(res).toMatchObject({ ok: false, error: 'incomplete' });
  });
});

describe('review fixes', () => {
  it('exports only the minimal ChatGPT session (no access token / email)', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: () =>
          Promise.resolve({
            sessionToken: 't',
            accessToken: 'secret-bearer',
            account: { id: 'a', planType: 'plus' },
            user: { id: 'u', name: 'N', email: 'x@example.com' },
          }),
      }),
    );
    const res = await exportSession('chatgpt', PLATFORMS.chatgpt);
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.data).not.toContain('secret-bearer');
    expect(res.data).not.toContain('x@example.com');
    expect(JSON.parse(res.data).session).toEqual({
      sessionToken: 't',
      account: { id: 'a' },
      user: { id: 'u', name: 'N' },
    });
  });

  it('gives the ChatGPT display-name cookie an expiration', async () => {
    const payload = JSON.stringify(
      makeTokenEnvelope('chatgpt', { sessionToken: 't', account: { id: 'a' }, user: { id: 'u' } }),
    );
    await applySession('chatgpt', PLATFORMS.chatgpt, payload);
    const gn = setMock.mock.calls.find((c) => c[0].name === 'oai-gn')?.[0];
    expect(gn?.expirationDate).toBeGreaterThan(Date.now() / 1000);
  });

  it('flags an export with no session-like cookie as unverified (unknown auth cookie)', async () => {
    getAllMock.mockResolvedValue([cookie({ name: '_ga', domain: '.semrush.com' })]);
    const res = await exportSession('semrush', PLATFORMS.semrush);
    expect(res).toMatchObject({ ok: true, unverified: true });
  });

  it('does not flag an export that has a session-like cookie', async () => {
    getAllMock.mockResolvedValue([cookie({ name: 'PHPSESSID', domain: '.semrush.com' })]);
    const res = await exportSession('semrush', PLATFORMS.semrush);
    expect(res.ok).toBe(true);
    expect(res).not.toHaveProperty('unverified');
  });

  it('flags an apply with no session-like cookie as unverified', async () => {
    const payload = JSON.stringify(
      makeCookieEnvelope('semrush', [cookie({ name: '_ga', domain: '.semrush.com' })]),
    );
    const res = await applySession('semrush', PLATFORMS.semrush, payload);
    expect(res).toMatchObject({ ok: true, unverified: true });
  });

  it('never imports foreign Cloudflare cookies', async () => {
    const payload = JSON.stringify(
      makeCookieEnvelope('github', [cookie(), cookie({ name: 'cf_clearance' })]),
    );
    const res = await applySession('github', PLATFORMS.github, payload);
    expect(res.ok).toBe(true);
    expect(setMock.mock.calls.some((c) => c[0].name === 'cf_clearance')).toBe(false);
  });

  it('names ChatGPT when a token payload is applied to a cookie service', async () => {
    const payload = JSON.stringify({ sessionToken: 't', account: { id: 'a' }, user: { id: 'u' } });
    const res = await applySession('github', PLATFORMS.github, payload);
    expect(res).toMatchObject({ ok: false, error: 'wrongPlatform', detectedPlatform: 'chatgpt' });
  });

  it('names the source service when a cookie envelope is applied to ChatGPT', async () => {
    const payload = JSON.stringify(makeCookieEnvelope('github', [cookie()]));
    const res = await applySession('chatgpt', PLATFORMS.chatgpt, payload);
    expect(res).toMatchObject({ ok: false, error: 'wrongPlatform', detectedPlatform: 'github' });
  });
});
