import { describe, it, expect } from 'vitest';
import {
  parseChatgptSession,
  minimalChatgptSession,
  chunkString,
  CHUNK_SIZE,
} from '../src/lib/chatgpt';

describe('parseChatgptSession', () => {
  it('parses a full JSON payload', () => {
    const raw = JSON.stringify({
      sessionToken: 'tok123',
      account: { id: 'acc1' },
      user: { id: 'usr1', name: 'Ada' },
    });
    expect(parseChatgptSession(raw)).toEqual({
      sessionToken: 'tok123',
      accountId: 'acc1',
      userId: 'usr1',
      userName: 'Ada',
    });
  });

  it('falls back to regex for loose text', () => {
    const raw = `garbage "sessionToken":"tok9" more "account":{"id":"a9"} "user":{"id":"u9"} "name":"Bo"`;
    const result = parseChatgptSession(raw);
    expect(result?.sessionToken).toBe('tok9');
    expect(result?.accountId).toBe('a9');
    expect(result?.userId).toBe('u9');
  });

  it('returns null when required fields are missing', () => {
    expect(parseChatgptSession('{"sessionToken":"only"}')).toBeNull();
    expect(parseChatgptSession('not json at all')).toBeNull();
  });

  it('defaults userName to empty string', () => {
    const raw = JSON.stringify({ sessionToken: 't', account: { id: 'a' }, user: { id: 'u' } });
    expect(parseChatgptSession(raw)?.userName).toBe('');
  });

  it('accepts an already-parsed session object (from the envelope)', () => {
    const obj = { sessionToken: 't2', account: { id: 'a2' }, user: { id: 'u2', name: 'Cy' } };
    expect(parseChatgptSession(obj)).toEqual({
      sessionToken: 't2',
      accountId: 'a2',
      userId: 'u2',
      userName: 'Cy',
    });
  });
});

describe('chunkString', () => {
  it('returns a single chunk for short input', () => {
    expect(chunkString('abc', 10)).toEqual(['abc']);
  });

  it('splits into fixed-size chunks', () => {
    expect(chunkString('abcdef', 2)).toEqual(['ab', 'cd', 'ef']);
  });

  it('chunks a large token under the chrome 4KB limit', () => {
    const big = 'x'.repeat(CHUNK_SIZE * 2 + 5);
    const chunks = chunkString(big);
    expect(chunks).toHaveLength(3);
    expect(chunks.every((c) => c.length <= CHUNK_SIZE)).toBe(true);
    expect(chunks.join('')).toBe(big);
  });
});

describe('parseChatgptSession (loose text)', () => {
  it('takes the name from the user object, not the first "name" field', () => {
    const raw =
      '{"account": {"id": "a", "name": "Workspace"}, "user": {"id": "u", "name": "Ali"}, ' +
      '"sessionToken": "t"';
    expect(parseChatgptSession(raw)).toMatchObject({
      accountId: 'a',
      userId: 'u',
      userName: 'Ali',
    });
  });

  it('handles escaped quotes in values', () => {
    const raw =
      '"sessionToken": "t", "account": {"id": "a"}, "user": {"id": "u", "name": "A \\"B\\" C"}';
    expect(parseChatgptSession(raw)?.userName).toBe('A "B" C');
  });
});

describe('minimalChatgptSession', () => {
  it('keeps only what import needs, in the API shape', () => {
    const s = { sessionToken: 't', accountId: 'a', userId: 'u', userName: '' };
    expect(minimalChatgptSession(s)).toEqual({
      sessionToken: 't',
      account: { id: 'a' },
      user: { id: 'u' },
    });
    expect(parseChatgptSession(minimalChatgptSession(s))).toEqual(s);
  });
});
