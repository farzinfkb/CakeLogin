import { describe, it, expect } from 'vitest';
import {
  PLATFORMS,
  PLATFORM_ORDER,
  getPlatform,
  hostPatterns,
  tabMatchesFor,
  allDomains,
} from '../src/lib/platforms';

describe('hostPatterns', () => {
  it('produces HTTPS-only match patterns', () => {
    expect(hostPatterns(['google.com', 'youtube.com'])).toEqual([
      'https://*.google.com/*',
      'https://*.youtube.com/*',
    ]);
  });

  it('never emits an http or wildcard-scheme origin', () => {
    // Regression: a `*://` origin falls outside the HTTPS-only host_permissions,
    // so Chrome rejects permissions.request and every Export/Apply fails.
    for (const p of hostPatterns(allDomains())) {
      expect(p.startsWith('https://')).toBe(true);
    }
  });

  it('is the exact pattern used for permission requests and tab matching', () => {
    // host_permissions, tab matching and the Firefox permissions.request must
    // all agree, or a requested origin isn't covered by host_permissions.
    expect(tabMatchesFor(PLATFORMS.google)).toEqual(hostPatterns(PLATFORMS.google.domains));
  });
});

describe('getPlatform', () => {
  it('returns a known platform and undefined for unknown ids', () => {
    expect(getPlatform('github')).toBe(PLATFORMS.github);
    expect(getPlatform('nope')).toBeUndefined();
    // Prototype keys must not resolve to a platform.
    expect(getPlatform('toString')).toBeUndefined();
    expect(getPlatform('__proto__')).toBeUndefined();
  });
});

describe('PLATFORM_ORDER', () => {
  it('lists exactly the registered platforms', () => {
    expect([...PLATFORM_ORDER].sort()).toEqual(Object.keys(PLATFORMS).sort());
  });
});

describe('allDomains', () => {
  it('is de-duplicated', () => {
    const d = allDomains();
    expect(new Set(d).size).toBe(d.length);
  });
});
