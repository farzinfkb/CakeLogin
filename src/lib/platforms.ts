import type { PlatformConfig } from '../types';

/**
 * Platform registry — the single source of truth for supported services.
 * `host_permissions` (manifest) and the popup's switcher are both derived
 * from this, so adding a service here is enough.
 *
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
    apiLink: 'https://chatgpt.com/api/auth/session',
    accent: '#10a37f',
    accent2: '#0ea5a0',
  },
  canva: {
    type: 'cookie',
    label: 'Canva',
    domains: ['canva.com'],
    url: 'https://www.canva.com',
    accent: '#8b3dff',
    accent2: '#00c4cc',
  },
  claude: {
    type: 'cookie',
    label: 'Claude',
    domains: ['claude.ai'],
    url: 'https://claude.ai',
    criticalCookies: ['sessionKey'],
    accent: '#d97757',
    accent2: '#c15f3c',
  },
  github: {
    type: 'cookie',
    label: 'GitHub',
    domains: ['github.com'],
    url: 'https://github.com',
    criticalCookies: ['user_session'],
    accent: '#8957e5',
    accent2: '#6e40c9',
  },
  google: {
    type: 'cookie',
    label: 'Google',
    domains: ['google.com', 'youtube.com'],
    url: 'https://www.google.com',
    // Wiping google.com signs out of every Google account (Gmail, YouTube…),
    // so applying requires an explicit confirmation.
    confirmApply: true,
    accent: '#4285f4',
    accent2: '#1a73e8',
  },
  twitter: {
    type: 'cookie',
    label: 'Twitter',
    domains: ['x.com', 'twitter.com'],
    url: 'https://x.com',
    criticalCookies: ['auth_token'],
    accent: '#1d9bf0',
    accent2: '#1a8cd8',
  },
  grok: {
    type: 'cookie',
    label: 'Grok',
    domains: ['grok.com'],
    url: 'https://grok.com',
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
  return Object.hasOwn(PLATFORMS, id) ? PLATFORMS[id] : undefined;
}

/** Tab match patterns for every domain a platform owns. */
export function tabMatchesFor(cfg: PlatformConfig): string[] {
  return cfg.domains.map((d) => `*://*.${d}/*`);
}

/** All unique cookie domains across every platform. */
export function allDomains(): string[] {
  const set = new Set<string>();
  for (const id of Object.keys(PLATFORMS)) {
    for (const d of PLATFORMS[id].domains) set.add(d);
  }
  return [...set];
}
