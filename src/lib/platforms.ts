import type { PlatformConfig } from '../types';

/**
 * Platform registry.
 *   type 'token'  -> ChatGPT (special session token + chunking)
 *   type 'cookie' -> everyone else (cookie array, multi-domain)
 *
 * The single `google` entry intentionally covers Google account, Gemini
 * (gemini.google.com shares .google.com) and YouTube (.youtube.com) in one go.
 */
export const PLATFORMS: Record<string, PlatformConfig> = {
  chatgpt: {
    type: 'token',
    label: 'ChatGPT',
    domains: ['chatgpt.com'],
    url: 'https://chatgpt.com',
    tabMatch: '*://*.chatgpt.com/*',
    apiLink: 'https://chatgpt.com/api/auth/session',
    accent: '#10a37f',
    accent2: '#0ea5a0',
  },
  canva: {
    type: 'cookie',
    label: 'Canva',
    domains: ['canva.com'],
    url: 'https://www.canva.com',
    tabMatch: '*://*.canva.com/*',
    accent: '#8b3dff',
    accent2: '#00c4cc',
  },
  claude: {
    type: 'cookie',
    label: 'Claude',
    domains: ['claude.ai'],
    url: 'https://claude.ai',
    tabMatch: '*://*.claude.ai/*',
    accent: '#d97757',
    accent2: '#c15f3c',
  },
  github: {
    type: 'cookie',
    label: 'GitHub',
    domains: ['github.com'],
    url: 'https://github.com',
    tabMatch: '*://*.github.com/*',
    accent: '#8957e5',
    accent2: '#6e40c9',
  },
  google: {
    type: 'cookie',
    label: 'Google',
    domains: ['google.com', 'youtube.com'],
    url: 'https://www.google.com',
    tabMatch: '*://*.google.com/*',
    accent: '#4285f4',
    accent2: '#1a73e8',
  },
  twitter: {
    type: 'cookie',
    label: 'Twitter',
    domains: ['x.com', 'twitter.com'],
    url: 'https://x.com',
    tabMatch: '*://*.x.com/*',
    accent: '#1d9bf0',
    accent2: '#1a8cd8',
  },
  grok: {
    type: 'cookie',
    label: 'Grok',
    domains: ['grok.com'],
    url: 'https://grok.com',
    tabMatch: '*://*.grok.com/*',
    accent: '#536471',
    accent2: '#2f3336',
  },
};

/** Display order in the popup's platform switcher. */
export const PLATFORM_ORDER = [
  'chatgpt',
  'canva',
  'claude',
  'github',
  'google',
  'twitter',
  'grok',
] as const;

export function getPlatform(id: string): PlatformConfig | undefined {
  return PLATFORMS[id];
}
