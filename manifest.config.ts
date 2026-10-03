import { defineManifest } from '@crxjs/vite-plugin';
import pkg from './package.json';

export default defineManifest({
  manifest_version: 3,
  name: 'Session Login',
  version: pkg.version,
  description:
    'Export, import and apply session cookies to quickly sign in to ChatGPT, Canva, Claude, GitHub, Google, Twitter and Grok.',
  homepage_url: 'https://t.me/PaydarServers',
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
  permissions: ['cookies', 'storage'],
  host_permissions: [
    '*://*.chatgpt.com/*',
    '*://*.canva.com/*',
    '*://*.claude.ai/*',
    '*://*.github.com/*',
    '*://*.google.com/*',
    '*://*.youtube.com/*',
    '*://*.x.com/*',
    '*://*.twitter.com/*',
    '*://*.grok.com/*',
  ],
  incognito: 'split',
});
