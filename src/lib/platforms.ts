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
 * `criticalCookies` is optional: when a service's auth cookie name is known it
 * gates export (refuses a logged-out browser) and guards the apply rollback.
 * Services without a confirmed auth-cookie name simply omit it.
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
  linkedin: {
    type: 'cookie',
    label: 'LinkedIn',
    domains: ['linkedin.com'],
    url: 'https://www.linkedin.com/feed/',
    // li_at is LinkedIn's primary authentication cookie.
    criticalCookies: ['li_at'],
    accent: '#0a66c2',
    accent2: '#004182',
  },
  semrush: {
    type: 'cookie',
    label: 'Semrush',
    domains: ['semrush.com'],
    url: 'https://www.semrush.com',
    accent: '#ff642d',
    accent2: '#e8411a',
  },
  keywordtool: {
    type: 'cookie',
    label: 'Keyword Tool',
    domains: ['keywordtool.io'],
    url: 'https://keywordtool.io',
    accent: '#2bb24c',
    accent2: '#1f8f3b',
  },
  mangools: {
    type: 'cookie',
    label: 'Mangools',
    domains: ['mangools.com'],
    url: 'https://app.mangools.com',
    accent: '#ff5b5b',
    accent2: '#e63946',
  },
  wordhero: {
    type: 'cookie',
    label: 'WordHero',
    domains: ['wordhero.co'],
    url: 'https://app.wordhero.co',
    accent: '#6c5ce7',
    accent2: '#4834d4',
  },
  perplexity: {
    type: 'cookie',
    label: 'Perplexity',
    domains: ['perplexity.ai'],
    url: 'https://www.perplexity.ai',
    // Perplexity signs in via NextAuth.
    criticalCookies: ['__Secure-next-auth.session-token'],
    accent: '#20808d',
    accent2: '#1a6b76',
  },
  datacamp: {
    type: 'cookie',
    label: 'DataCamp',
    domains: ['datacamp.com'],
    url: 'https://www.datacamp.com',
    accent: '#03ef62',
    accent2: '#05c050',
  },
  skillshare: {
    type: 'cookie',
    label: 'Skillshare',
    domains: ['skillshare.com'],
    url: 'https://www.skillshare.com',
    accent: '#00ff84',
    accent2: '#00c766',
  },
  grammarly: {
    type: 'cookie',
    label: 'Grammarly',
    domains: ['grammarly.com'],
    url: 'https://app.grammarly.com',
    // grauth is Grammarly's auth token cookie.
    criticalCookies: ['grauth'],
    accent: '#15c39a',
    accent2: '#0e9e7e',
  },
  quillbot: {
    type: 'cookie',
    label: 'QuillBot',
    domains: ['quillbot.com'],
    url: 'https://quillbot.com',
    accent: '#1ea672',
    accent2: '#198a5e',
  },
  wordtune: {
    type: 'cookie',
    label: 'Wordtune',
    domains: ['wordtune.com'],
    url: 'https://www.wordtune.com',
    accent: '#5f5af6',
    accent2: '#4b46e0',
  },
  capcut: {
    type: 'cookie',
    label: 'CapCut',
    domains: ['capcut.com'],
    url: 'https://www.capcut.com',
    accent: '#1c1c1e',
    accent2: '#3a3a3c',
  },
  strava: {
    type: 'cookie',
    label: 'Strava',
    domains: ['strava.com'],
    url: 'https://www.strava.com/dashboard',
    // _strava4_session is Strava's session cookie.
    criticalCookies: ['_strava4_session'],
    accent: '#fc4c02',
    accent2: '#e34402',
  },
  ticktick: {
    type: 'cookie',
    label: 'TickTick',
    domains: ['ticktick.com'],
    url: 'https://www.ticktick.com/webapp',
    accent: '#4772fa',
    accent2: '#3a5fd9',
  },
  headspace: {
    type: 'cookie',
    label: 'Headspace',
    domains: ['headspace.com'],
    url: 'https://my.headspace.com',
    accent: '#ff7e1d',
    accent2: '#f26a00',
  },
};

/** Display order in the popup's platform switcher. */
export const PLATFORM_ORDER = [
  'chatgpt',
  'canva',
  'claude',
  'github',
  'twitter',
  'grok',
  'linkedin',
  'semrush',
  'keywordtool',
  'mangools',
  'wordhero',
  'perplexity',
  'datacamp',
  'skillshare',
  'grammarly',
  'quillbot',
  'wordtune',
  'capcut',
  'strava',
  'ticktick',
  'headspace',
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
