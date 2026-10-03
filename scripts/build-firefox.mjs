// Produce a Firefox-compatible build from the Chromium build in dist/.
//
// Firefox MV3 differs from Chromium:
//   - no background.service_worker  -> use background.scripts (ES module)
//   - incognito "split" unsupported -> "spanning"
//   - requires browser_specific_settings.gecko.id
//
// We reuse the already-bundled code (the same browser.* / webextension-polyfill
// bundle runs fine in a Firefox background script) and only rewrite the manifest.
import { cpSync, existsSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const src = join(root, 'dist');
const out = join(root, 'dist-firefox');

if (!existsSync(src)) {
  console.error('dist/ not found. Run `npm run build` first.');
  process.exit(1);
}

rmSync(out, { recursive: true, force: true });
cpSync(src, out, { recursive: true });

const manifestPath = join(out, 'manifest.json');
const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));

// crxjs emits a service-worker-loader.js that imports the real worker module.
// Reuse it as a module background script for Firefox.
const loader =
  manifest.background?.service_worker ?? 'service-worker-loader.js';
manifest.background = { scripts: [loader], type: 'module' };

manifest.incognito = 'spanning';

manifest.browser_specific_settings = {
  gecko: {
    id: 'session-login@paydarservers',
    strict_min_version: '128.0',
    // The extension collects/transmits no user data (everything is local).
    data_collection_permissions: { required: ['none'] },
  },
};

writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + '\n');
console.log('Wrote dist-firefox/ (Firefox MV3 manifest).');
