export type PlatformType = 'token' | 'cookie';

export interface PlatformConfig {
  type: PlatformType;
  label: string;
  /** Cookie domains this platform owns (first is primary). */
  domains: string[];
  /** URL to open after a successful apply when no tab is open. */
  url: string;
  /** Helper API link shown in the popup (token platforms only). */
  apiLink?: string;
  /**
   * Names of cookies that must be set for a real login. If any of these is
   * present in the import but fails to apply, the apply is rolled back.
   */
  criticalCookies?: string[];
  accent: string;
  accent2: string;
}

export type Lang = 'en' | 'fa' | 'zh' | 'ru' | 'ar';

export interface Messages {
  dir: 'ltr' | 'rtl';
  title: string;
  copyBtn: string;
  copied: string;
  placeGPT: string;
  /** Uses the `{s}` token for the service label. */
  placeCookie: string;
  loginBtn: string;
  exportBtn: string;
  exportSuccess: string;
  status: string;
  /** Persistent security reminder shown under the actions. */
  secWarn: string;
  footer: string;
  /** Accessibility labels (aria-label / alt) — not visible, read by screen readers. */
  ariaLogo: string;
  ariaTheme: string;
  ariaLang: string;
  ariaService: string;
  ariaSession: string;
  ariaFlag: string;
  /** Placeholder for the service-search box in the platform picker. */
  searchService: string;
  /** Shown in the picker when the search matches no service. */
  noServiceMatch: string;
  errEmpty: string;
  errFormat: string;
  errIncomplete: string;
  errCookie: string;
  errNoSession: string;
  errWrongPlatform: string;
  errNoValid: string;
  errApplyFailed: string;
  errHttp: string;
  /** Uses `{f}` failed, `{e}` expired, `{m}` mismatched, `{i}` invalid tokens. */
  warnPartial: string;
  errRollbackFailed: string;
  errVersionTooNew: string;
  errPermissionDenied: string;
  errFpiUnsupported: string;
  /** Uses the `{s}` token for the detected service label. */
  errWrongPlatformFor: string;
  /** Export succeeded, but no login cookie could be identified. */
  warnUnverifiedExport: string;
  /** Apply succeeded, but no login cookie could be identified in the import. */
  warnUnverifiedApply: string;
  /** Uses the `{s}` token for the service label. */
  confirmWipe: string;
  confirmYes: string;
  confirmNo: string;
}

export type Theme = 'light' | 'dark';

export type SameSite = 'no_restriction' | 'lax' | 'strict' | 'unspecified';

/**
 * CHIPS partition key — Cookies Having Independent Partitioned State. A cookie
 * set with the `Partitioned` attribute is scoped to a top-level site, so it
 * must be read, written and removed with its key or it's invisible.
 * `@types/webextension-polyfill` doesn't model this yet, so we carry our own.
 */
export interface CookiePartitionKey {
  /** The top-level site the cookie is partitioned under, e.g. "https://chatgpt.com". */
  topLevelSite?: string;
  /** Chrome ≥ 123: whether a cross-site ancestor is present in the frame chain. */
  hasCrossSiteAncestor?: boolean;
}

/** Plain serialisable cookie used for export/import. */
export interface ExportedCookie {
  domain: string;
  expirationDate?: number;
  hostOnly: boolean;
  httpOnly: boolean;
  name: string;
  path: string;
  sameSite: SameSite;
  secure: boolean;
  session: boolean;
  storeId: string;
  value: string;
  /** Present only for partitioned (CHIPS) cookies. */
  partitionKey?: CookiePartitionKey | null;
}

// ---- versioned export envelope ----

export const ENVELOPE_VERSION = 1;

export interface CookieEnvelope {
  v: number;
  platform: string;
  createdAt: string;
  cookies: ExportedCookie[];
}

export interface TokenEnvelope {
  v: number;
  platform: string;
  createdAt: string;
  session: unknown;
}

export type Envelope = CookieEnvelope | TokenEnvelope;

// ---- messaging between popup and background service worker ----

export type ExportRequest = { type: 'EXPORT'; platform: string };
export type ApplyRequest = { type: 'APPLY'; platform: string; payload: string };
export type WorkerRequest = ExportRequest | ApplyRequest;

export type ExportError = 'noSession' | 'http' | 'generic';
export type ApplyError =
  | 'format'
  | 'incomplete'
  | 'wrongPlatform'
  | 'noValid'
  | 'applyFailed'
  | 'rollbackFailed'
  | 'versionTooNew'
  | 'fpiUnsupported'
  | 'generic';

export type ExportResponse =
  | {
      ok: true;
      data: string;
      /** No known/likely login cookie was found — the export may be logged out. */
      unverified?: boolean;
    }
  | { ok: false; error: ExportError; message?: string };

export interface ApplyStats {
  applied: number;
  failed: number;
  expiredSkipped: number;
  mismatchedSkipped: number;
  invalidSkipped: number;
  /** No known/likely login cookie in the import — it may be a logged-out session. */
  unverified: boolean;
  /** Cookie stores written to (Firefox containers), used to pick tabs to reload. */
  storeIds: string[];
}

export type ApplyResponse =
  | ({ ok: true } & Partial<ApplyStats>)
  | { ok: false; error: ApplyError; message?: string; detectedPlatform?: string };
