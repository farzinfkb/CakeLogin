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

/**
 * Open the service after apply: reload every matching tab, or open one.
 * On Firefox, tabs carry a `cookieStoreId` (containers / private browsing); only
 * tabs in a store the session was written to are reloaded, so a tab in another
 * container isn't needlessly refreshed. (Chrome has no cookieStoreId on tabs.)
 */
async function openOrReloadTabs(platformId: string, storeIds: string[] = []): Promise<void> {
  const cfg = getPlatform(platformId);
  if (!cfg) return;
  const stores = new Set(storeIds);
  const inStore = (id: string | undefined) => id == null || stores.size === 0 || stores.has(id);
  try {
    const tabs = (await browser.tabs.query({ url: tabMatchesFor(cfg) })).filter(
      (t) => t.id != null && inStore(t.cookieStoreId),
    );
    if (tabs.length > 0) {
      await Promise.all(tabs.map((t) => browser.tabs.reload(t.id!)));
    } else {
      // A session written into a single Firefox container opens in that container.
      const [only] = stores.size === 1 ? [...stores] : [];
      const container = only?.startsWith('firefox-container-') ? only : undefined;
      await browser.tabs.create(
        container ? { url: cfg.url, cookieStoreId: container } : { url: cfg.url },
      );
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
  if (!res.ok) return res;
  const { storeIds, ...rest } = res;
  await openOrReloadTabs(req.platform, storeIds);
  return rest; // store ids are internal to the worker
}

browser.runtime.onMessage.addListener((message: unknown, sender: Runtime.MessageSender) => {
  // Only accept messages from this extension's own pages (the popup).
  if (sender.id !== browser.runtime.id) return undefined;
  const req = validateRequest(message);
  if (!req) return Promise.resolve({ ok: false, error: 'generic', message: 'Bad request' });
  return runExclusive(() => handle(req));
});
