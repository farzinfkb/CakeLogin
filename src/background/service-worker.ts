import browser from 'webextension-polyfill';
import type { Runtime } from 'webextension-polyfill';
import { getPlatform, tabMatchesFor } from '../lib/platforms';
import { exportSession, applySession } from '../lib/strategies';
import { validateRequest } from '../lib/messaging';
import { createMutex } from '../lib/mutex';
import type { WorkerRequest, ExportResponse, ApplyResponse } from '../types';

// Serialise all cookie work so two concurrent requests (double-click, two
// popups, a popup reopened mid-flight) can never interleave clear/set cycles.
const runExclusive = createMutex();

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

async function handle(req: WorkerRequest): Promise<ExportResponse | ApplyResponse> {
  const cfg = getPlatform(req.platform)!;
  if (req.type === 'EXPORT') {
    return exportSession(req.platform, cfg);
  }
  const res = await applySession(req.platform, cfg, req.payload);
  if (res.ok) await openOrReloadTabs(req.platform);
  return res;
}

browser.runtime.onMessage.addListener((message: unknown, sender: Runtime.MessageSender) => {
  // Only accept messages from this extension's own pages (the popup).
  if (sender.id !== browser.runtime.id) return undefined;
  const req = validateRequest(message);
  if (!req) return Promise.resolve({ ok: false, error: 'generic', message: 'Bad request' });
  return runExclusive(() => handle(req));
});
