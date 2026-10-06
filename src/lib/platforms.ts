import type { PlatformConfig } from '../types';
import { CHATGPT_COOKIES } from './chatgpt';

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
    // The session token; may be chunked as `<name>.0`, `.1`, … (prefix-matched).
    criticalCookies: [CHATGPT_COOKIES.sessionToken],
    accent: '#10a37f',
    accent2: '#0ea5a0',
  },
  canva: {
    type: 'cookie',
    label: 'Canva',
    domains: ['canva.com'],
    url: 'https://www.canva.com',
    // CUI is Canva's logged-in user-identity cookie (absent when logged out).
    criticalCookies: ['CUI'],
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
    // Core Google account session cookies (present on .google.com/.youtube.com).
    criticalCookies: ['SID', '__Secure-1PSID'],
    // Red — this tab is mostly used for YouTube.
    accent: '#ff4e45',
    accent2: '#e62117',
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
    // sso / sso-rw are Grok's session JWT cookies.
    criticalCookies: ['sso', 'sso-rw'],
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

/**
 * Host-permission / match patterns for a set of cookie domains (HTTPS only).
 * The single source of truth for `host_permissions`, tab matching and the
 * Firefox on-demand `permissions.request` — they must all use the *same*
 * pattern, or a requested origin falls outside `host_permissions` and the
 * request is rejected.
 */
export function hostPatterns(domains: string[]): string[] {
  return domains.map((d) => `https://*.${d}/*`);
}

/** Tab match patterns for every domain a platform owns (https only). */
export function tabMatchesFor(cfg: PlatformConfig): string[] {
  return hostPatterns(cfg.domains);
}

/** All unique cookie domains across every platform. */
export function allDomains(): string[] {
  const set = new Set<string>();
  for (const id of Object.keys(PLATFORMS)) {
    for (const d of PLATFORMS[id].domains) set.add(d);
  }
  return [...set];
}
