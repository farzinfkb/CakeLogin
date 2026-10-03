export type PlatformType = 'token' | 'cookie';

export interface PlatformConfig {
  type: PlatformType;
  label: string;
  /** Cookie domains this platform owns (first is primary). */
  domains: string[];
  /** URL to open/reload after a successful apply. */
  url: string;
  /** Tab match pattern used to find an already-open tab. */
  tabMatch: string;
  /** Helper API link shown in the popup (token platforms only). */
  apiLink?: string;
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
  footer: string;
  errEmpty: string;
  errFormat: string;
  errIncomplete: string;
  errCookie: string;
  errNoSession: string;
}

export type Theme = 'light' | 'dark';

export type SameSite = 'no_restriction' | 'lax' | 'strict' | 'unspecified';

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
}

// ---- messaging between popup and background service worker ----

export type ExportRequest = { type: 'EXPORT'; platform: string };
export type ApplyRequest = { type: 'APPLY'; platform: string; payload: string };
export type WorkerRequest = ExportRequest | ApplyRequest;

export type ExportError = 'noSession' | 'generic';
export type ApplyError = 'format' | 'incomplete' | 'generic';

export type ExportResponse =
  { ok: true; data: string } | { ok: false; error: ExportError; message?: string };

export type ApplyResponse = { ok: true } | { ok: false; error: ApplyError; message?: string };
