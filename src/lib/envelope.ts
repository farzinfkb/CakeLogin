import { ENVELOPE_VERSION } from '../types';
import type { CookieEnvelope, TokenEnvelope, ExportedCookie } from '../types';
export { ENVELOPE_VERSION };

export function makeCookieEnvelope(platform: string, cookies: ExportedCookie[]): CookieEnvelope {
  return { v: ENVELOPE_VERSION, platform, createdAt: new Date().toISOString(), cookies };
}

export function makeTokenEnvelope(platform: string, session: unknown): TokenEnvelope {
  return { v: ENVELOPE_VERSION, platform, createdAt: new Date().toISOString(), session };
}

export type ParsedPayload =
  | { kind: 'cookies'; platform?: string; cookies: ExportedCookie[] }
  | { kind: 'token'; platform?: string; session: unknown }
  | { kind: 'tooNew' }
  | { kind: 'invalid' };

function isRecord(x: unknown): x is Record<string, unknown> {
  return typeof x === 'object' && x !== null;
}

/**
 * Parse a pasted payload. Accepts the versioned envelope as well as the two
 * legacy shapes (a bare cookie array, or a raw ChatGPT session object/text)
 * for backward compatibility.
 */
export function parsePayload(raw: string): ParsedPayload {
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    // Legacy: loose ChatGPT text handled by the token parser downstream.
    if (/"sessionToken"\s*:/.test(raw)) return { kind: 'token', session: raw };
    return { kind: 'invalid' };
  }

  // Versioned envelope
  if (isRecord(data) && typeof data.v === 'number') {
    // Versions start at 1; 0, negatives and fractions are not real envelopes.
    if (!Number.isInteger(data.v) || data.v < 1) return { kind: 'invalid' };
    if (data.v > ENVELOPE_VERSION) return { kind: 'tooNew' };
    const platform = typeof data.platform === 'string' ? data.platform : undefined;
    if (Array.isArray(data.cookies)) {
      return { kind: 'cookies', platform, cookies: data.cookies as ExportedCookie[] };
    }
    if ('session' in data) {
      return { kind: 'token', platform, session: data.session };
    }
    return { kind: 'invalid' };
  }

  // Legacy: bare cookie array
  if (Array.isArray(data)) {
    return { kind: 'cookies', cookies: data as ExportedCookie[] };
  }

  // Legacy: raw ChatGPT session object
  if (isRecord(data) && 'sessionToken' in data) {
    return { kind: 'token', session: data };
  }

  return { kind: 'invalid' };
}
