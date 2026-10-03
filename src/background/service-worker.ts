import browser from 'webextension-polyfill';
import { getPlatform } from '../lib/platforms';
import {
  getCookiesForDomains,
  formatCookies,
  clearCookies,
  setCookie,
  applyCookieArray,
} from '../lib/cookies';
import { parseChatgptSession, chunkString, CHUNK_SIZE } from '../lib/chatgpt';
import type {
  WorkerRequest,
  ExportResponse,
  ApplyResponse,
  PlatformConfig,
  ExportedCookie,
} from '../types';

/** Fixed, far-future expiration used for injected ChatGPT cookies. */
const CHATGPT_EXPIRATION = 1819096947;

function openOrReloadTab(cfg: PlatformConfig): void {
  browser.tabs.query({ url: cfg.tabMatch }).then((tabs) => {
    if (tabs.length > 0 && tabs[0].id != null) {
      browser.tabs.reload(tabs[0].id);
    } else {
      browser.tabs.create({ url: cfg.url });
    }
  });
}

async function handleExport(platform: string): Promise<ExportResponse> {
  const cfg = getPlatform(platform);
  if (!cfg) return { ok: false, error: 'generic', message: 'Unknown platform' };

  try {
    if (cfg.type === 'token' && cfg.apiLink) {
      const response = await fetch(cfg.apiLink);
      const data = await response.json();
      if (!data || !data.sessionToken) return { ok: false, error: 'noSession' };
      return { ok: true, data: JSON.stringify(data, null, 2) };
    }

    const cookies = await getCookiesForDomains(cfg.domains);
    if (cookies.length === 0) return { ok: false, error: 'noSession' };
    return { ok: true, data: JSON.stringify(formatCookies(cookies), null, 2) };
  } catch (err) {
    return { ok: false, error: 'generic', message: (err as Error).message };
  }
}

async function applyChatgpt(raw: string): Promise<ApplyResponse> {
  const session = parseChatgptSession(raw);
  if (!session) return { ok: false, error: 'incomplete' };

  const url = 'https://chatgpt.com';
  await clearCookies(['chatgpt.com']);

  if (session.sessionToken.length > CHUNK_SIZE) {
    const chunks = chunkString(session.sessionToken);
    for (let i = 0; i < chunks.length; i++) {
      await setCookie({
        url,
        domain: '.chatgpt.com',
        name: `__Secure-next-auth.session-token.${i}`,
        value: chunks[i],
        path: '/',
        sameSite: 'lax',
        secure: true,
        httpOnly: true,
        expirationDate: CHATGPT_EXPIRATION,
      });
    }
  } else {
    await setCookie({
      url,
      domain: '.chatgpt.com',
      name: '__Secure-next-auth.session-token',
      value: session.sessionToken,
      path: '/',
      sameSite: 'lax',
      secure: true,
      httpOnly: true,
      expirationDate: CHATGPT_EXPIRATION,
    });
  }

  await setCookie({
    url,
    name: '_account',
    value: session.accountId,
    path: '/',
    sameSite: 'lax',
    secure: false,
    httpOnly: false,
    expirationDate: CHATGPT_EXPIRATION,
  });
  await setCookie({
    url,
    domain: '.chatgpt.com',
    name: '_puid',
    value: session.userId,
    path: '/',
    sameSite: 'lax',
    secure: true,
    httpOnly: false,
    expirationDate: CHATGPT_EXPIRATION,
  });
  await setCookie({
    url,
    name: 'oai-gn',
    value: encodeURIComponent(session.userName),
    path: '/',
    sameSite: 'lax',
    secure: false,
    httpOnly: false,
  });

  return { ok: true };
}

async function handleApply(platform: string, payload: string): Promise<ApplyResponse> {
  const cfg = getPlatform(platform);
  if (!cfg) return { ok: false, error: 'generic', message: 'Unknown platform' };

  try {
    let result: ApplyResponse;

    if (cfg.type === 'token') {
      result = await applyChatgpt(payload);
    } else {
      let cookiesArray: ExportedCookie[];
      try {
        const parsed = JSON.parse(payload);
        if (!Array.isArray(parsed)) throw new Error('Not an array');
        cookiesArray = parsed as ExportedCookie[];
      } catch {
        return { ok: false, error: 'format' };
      }
      await clearCookies(cfg.domains);
      await applyCookieArray(cookiesArray);
      result = { ok: true };
    }

    if (result.ok) openOrReloadTab(cfg);
    return result;
  } catch (err) {
    return { ok: false, error: 'generic', message: (err as Error).message };
  }
}

browser.runtime.onMessage.addListener((message: unknown) => {
  const req = message as WorkerRequest;
  if (!req || typeof req.type !== 'string') return undefined;

  if (req.type === 'EXPORT') return handleExport(req.platform);
  if (req.type === 'APPLY') return handleApply(req.platform, req.payload);
  return undefined;
});
