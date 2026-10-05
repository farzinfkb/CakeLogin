import { defineManifest } from '@crxjs/vite-plugin';
import pkg from './package.json';
import { allDomains } from './src/lib/platforms';

// https only — these sites are HTTPS and cookies are addressed over https.
const hostPermissions = allDomains().map((d) => `https://*.${d}/*`);

export default defineManifest({
  manifest_version: 3,
  name: 'CakeLogin',
  version: pkg.version,
  description:
    'Export, import and apply session cookies to quickly sign in to ChatGPT, Canva, Claude, GitHub, Google, Twitter and Grok.',
  action: {
    default_popup: 'src/popup/popup.html',
    default_icon: {
      16: 'icons/icon-16.png',
      32: 'icons/icon-32.png',
      48: 'icons/icon-48.png',
      128: 'icons/icon-128.png',
    },
  },
  background: {
    service_worker: 'src/background/service-worker.ts',
    type: 'module',
  },
  icons: {
    16: 'icons/icon-16.png',
    32: 'icons/icon-32.png',
    48: 'icons/icon-48.png',
    128: 'icons/icon-128.png',
  },
  minimum_chrome_version: '103',
  permissions: ['cookies', 'storage'],
  host_permissions: hostPermissions,
  incognito: 'split',
});
