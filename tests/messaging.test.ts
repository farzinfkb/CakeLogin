import { describe, it, expect } from 'vitest';
import { validateRequest, MAX_PAYLOAD } from '../src/lib/messaging';

describe('validateRequest', () => {
  it('accepts a well-formed EXPORT', () => {
    expect(validateRequest({ type: 'EXPORT', platform: 'github' })).toEqual({
      type: 'EXPORT',
      platform: 'github',
    });
  });

  it('accepts a well-formed APPLY', () => {
    expect(validateRequest({ type: 'APPLY', platform: 'github', payload: '[]' })).toEqual({
      type: 'APPLY',
      platform: 'github',
      payload: '[]',
    });
  });

  it('rejects unknown and prototype-key platforms', () => {
    expect(validateRequest({ type: 'EXPORT', platform: 'nope' })).toBeNull();
    expect(validateRequest({ type: 'EXPORT', platform: 'toString' })).toBeNull();
  });

  it('rejects bad message shapes', () => {
    expect(validateRequest(null)).toBeNull();
    expect(validateRequest('x')).toBeNull();
    expect(validateRequest({ type: 'NOPE', platform: 'github' })).toBeNull();
  });

  it('rejects APPLY with empty or oversized payload', () => {
    expect(validateRequest({ type: 'APPLY', platform: 'github', payload: '' })).toBeNull();
    expect(
      validateRequest({ type: 'APPLY', platform: 'github', payload: 'x'.repeat(MAX_PAYLOAD + 1) }),
    ).toBeNull();
  });
});
