import { getPlatform } from './platforms';
import type { WorkerRequest } from '../types';

/** Reject absurdly large payloads early (2 MB is far above any real session). */
export const MAX_PAYLOAD = 2 * 1024 * 1024;

/**
 * Validate an incoming runtime message into a typed WorkerRequest, or null.
 * Pure (aside from the platform registry lookup), so it is unit-testable.
 */
export function validateRequest(message: unknown): WorkerRequest | null {
  if (typeof message !== 'object' || message === null) return null;
  const m = message as Record<string, unknown>;
  if (m.type !== 'EXPORT' && m.type !== 'APPLY') return null;
  if (typeof m.platform !== 'string' || !getPlatform(m.platform)) return null;
  if (m.type === 'APPLY') {
    if (typeof m.payload !== 'string' || m.payload.length === 0) return null;
    if (m.payload.length > MAX_PAYLOAD) return null;
    return { type: 'APPLY', platform: m.platform, payload: m.payload };
  }
  return { type: 'EXPORT', platform: m.platform };
}
