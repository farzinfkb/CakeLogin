import { describe, it, expect } from 'vitest';
import { makeCookieEnvelope, makeTokenEnvelope, parsePayload } from '../src/lib/envelope';
import type { ExportedCookie } from '../src/types';

const sample = [{ name: 'a', domain: '.x.com' }] as unknown as ExportedCookie[];

describe('makeEnvelope', () => {
  it('wraps cookies with version + platform + createdAt', () => {
    const env = makeCookieEnvelope('twitter', sample);
    expect(env).toMatchObject({ v: 1, platform: 'twitter', cookies: sample });
    expect(typeof env.createdAt).toBe('string');
  });

  it('wraps a token session', () => {
    const env = makeTokenEnvelope('chatgpt', { sessionToken: 't' });
    expect(env).toMatchObject({ v: 1, platform: 'chatgpt' });
    expect(env.session).toEqual({ sessionToken: 't' });
  });
});

describe('parsePayload', () => {
  it('parses a cookie envelope and keeps the platform', () => {
    const raw = JSON.stringify(makeCookieEnvelope('google', sample));
    const parsed = parsePayload(raw);
    expect(parsed).toMatchObject({ kind: 'cookies', platform: 'google' });
  });

  it('parses a token envelope', () => {
    const raw = JSON.stringify(makeTokenEnvelope('chatgpt', { sessionToken: 't' }));
    const parsed = parsePayload(raw);
    expect(parsed).toMatchObject({ kind: 'token', platform: 'chatgpt' });
  });

  it('accepts a legacy bare cookie array (no platform)', () => {
    const parsed = parsePayload(JSON.stringify(sample));
    expect(parsed.kind).toBe('cookies');
    if (parsed.kind === 'cookies') expect(parsed.platform).toBeUndefined();
  });

  it('accepts a legacy ChatGPT session object', () => {
    const parsed = parsePayload('{"sessionToken":"t","account":{"id":"a"}}');
    expect(parsed.kind).toBe('token');
  });

  it('accepts loose ChatGPT text', () => {
    const parsed = parsePayload('noise "sessionToken":"t" noise');
    expect(parsed.kind).toBe('token');
  });

  it('returns invalid for junk', () => {
    expect(parsePayload('not json').kind).toBe('invalid');
    expect(parsePayload('{"foo":1}').kind).toBe('invalid');
  });
});

describe('parsePayload envelope version', () => {
  it('rejects version 0, negative and fractional versions', () => {
    for (const v of [0, -1, 0.5]) {
      expect(parsePayload(JSON.stringify({ v, platform: 'github', cookies: [] }))).toEqual({
        kind: 'invalid',
      });
    }
  });
});
