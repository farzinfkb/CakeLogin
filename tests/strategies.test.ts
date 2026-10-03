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

  it('wraps a valid session', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: () => Promise.resolve({ sessionToken: 't', user: { id: 'u' } }),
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
    const payload = JSON.stringify(makeCookieEnvelope('google', [cookie({ domain: '.google.com' })]));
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
    const payload = JSON.stringify(
      makeCookieEnvelope('github', [cookie({ expirationDate: 1 })]),
    );
    const res = await applySession('github', PLATFORMS.github, payload);
    expect(res).toMatchObject({ ok: false, error: 'noValid' });
  });

  it('rolls back and reports applyFailed when every set() fails', async () => {
    setMock.mockResolvedValue(null); // every set fails
    const snapshot = [cookie({ name: 'old' })];
    // snapshot read (x2 domains? github has 1) then clears; make getAll return the old cookie
    getAllMock.mockResolvedValue(snapshot.map((c) => ({ ...c, firstPartyDomain: '' })));
    const payload = JSON.stringify(makeCookieEnvelope('github', [cookie()]));
    const res = await applySession('github', PLATFORMS.github, payload);
    expect(res).toMatchObject({ ok: false, error: 'applyFailed' });
    // rollback attempted to re-set the snapshot cookie
    expect(setMock).toHaveBeenCalled();
  });

  it('rejects invalid JSON', async () => {
    const res = await applySession('github', PLATFORMS.github, 'not json');
    expect(res).toMatchObject({ ok: false, error: 'format' });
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
