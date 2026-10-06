import { test as base, chromium, type BrowserContext, type Worker } from '@playwright/test';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const here = path.dirname(fileURLToPath(import.meta.url));
// The built, unpacked Chromium extension. `npm run test:e2e` builds it first.
const EXTENSION_PATH = path.resolve(here, '../dist');

/**
 * Load the real extension into a persistent Chromium context and expose its
 * generated extension id, so specs can open `chrome-extension://<id>/…`.
 *
 * `channel: 'chromium'` selects the full Chromium build and its *new* headless
 * mode, which is the only headless mode that loads extensions.
 */
export const test = base.extend<{ context: BrowserContext; extensionId: string }>({
  // eslint-disable-next-line no-empty-pattern
  context: async ({}, use) => {
    const context = await chromium.launchPersistentContext('', {
      channel: 'chromium',
      args: [`--disable-extensions-except=${EXTENSION_PATH}`, `--load-extension=${EXTENSION_PATH}`],
    });
    await use(context);
    await context.close();
  },

  extensionId: async ({ context }, use) => {
    // MV3: the id is derivable from the background service worker's URL.
    let worker: Worker | undefined = context.serviceWorkers()[0];
    if (!worker) worker = await context.waitForEvent('serviceworker');
    const extensionId = new URL(worker.url()).host;
    await use(extensionId);
  },
});

export const expect = test.expect;

/** Full URL of the extension's popup page. */
export function popupUrl(extensionId: string): string {
  return `chrome-extension://${extensionId}/src/popup/popup.html`;
}
