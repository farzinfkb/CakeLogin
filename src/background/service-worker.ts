import browser from 'webextension-polyfill';
import { getPlatform, tabMatchesFor } from '../lib/platforms';
import { exportSession, applySession } from '../lib/strategies';
import type { WorkerRequest, ExportResponse, ApplyResponse } from '../types';

/** Reject absurdly large payloads early (2 MB is far above any real session). */
const MAX_PAYLOAD = 2 * 1024 * 1024;

/** Open the service after apply: reload every matching tab, or open one. */
async function openOrReloadTabs(platformId: string): Promise<void> {
  const cfg = getPlatform(platformId);
  if (!cfg) return;
  try {
    const tabs = await browser.tabs.query({ url: tabMatchesFor(cfg) });
    if (tabs.length > 0) {
      await Promise.all(tabs.filter((t) => t.id != null).map((t) => browser.tabs.reload(t.id!)));
    } else {
      await browser.tabs.create({ url: cfg.url });
    }
  } catch {
    /* tab reload/create is best-effort */
  }
}

function validate(message: unknown): WorkerRequest | null {
  if (typeof message !== 'object' || message === null) return null;
  const m = message as Record<string, unknown>;
  if (m.type !== 'EXPORT' && m.type !== 'APPLY') return null;
  if (typeof m.platform !== 'string' || !getPlatform(m.platform)) return null;
  if (m.type === 'APPLY') {
    if (typeof m.payload !== 'string' || m.payload.length === 0) return null;
    if (m.payload.length > MAX_PAYLOAD) return null;
    return { type: 'APPLY', platform: m.platform, payload: m.payload };
  }
  return { type: 'EXPORT', platform: m.platform };
}

async function handle(req: WorkerRequest): Promise<ExportResponse | ApplyResponse> {
  const cfg = getPlatform(req.platform)!;
  if (req.type === 'EXPORT') {
    return exportSession(req.platform, cfg);
  }
  const res = await applySession(req.platform, cfg, req.payload);
  if (res.ok) await openOrReloadTabs(req.platform);
  return res;
}

browser.runtime.onMessage.addListener((message: unknown) => {
  const req = validate(message);
  if (!req) return Promise.resolve({ ok: false, error: 'generic', message: 'Bad request' });
  return handle(req);
});
