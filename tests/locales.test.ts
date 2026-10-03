import { describe, it, expect } from 'vitest';
import en from '../src/locales/en.json';
import fa from '../src/locales/fa.json';
import zh from '../src/locales/zh.json';
import ru from '../src/locales/ru.json';
import ar from '../src/locales/ar.json';

const locales = { en, fa, zh, ru, ar } as const;

// The full set of Messages keys. Keeping this explicit catches a key that is
// missing from EVERY locale (which key-parity against `en` alone would not).
const EXPECTED_KEYS = [
  'dir',
  'title',
  'copyBtn',
  'copied',
  'placeGPT',
  'placeCookie',
  'loginBtn',
  'exportBtn',
  'exportSuccess',
  'status',
  'footer',
  'errEmpty',
  'errFormat',
  'errIncomplete',
  'errCookie',
  'errNoSession',
  'errWrongPlatform',
  'errNoValid',
  'errApplyFailed',
  'errHttp',
  'warnPartial',
  'errRollbackFailed',
  'errVersionTooNew',
  'errWrongPlatformFor',
  'confirmWipe',
  'confirmYes',
  'confirmNo',
].sort();

describe('locale files', () => {
  const baseKeys = Object.keys(en).sort();

  it('en has exactly the expected Messages keys', () => {
    expect(baseKeys).toEqual(EXPECTED_KEYS);
  });

  it('every locale has a valid dir', () => {
    for (const [name, m] of Object.entries(locales)) {
      expect(['ltr', 'rtl'], name).toContain(m.dir);
    }
  });

  for (const [name, messages] of Object.entries(locales)) {
    it(`${name} has exactly the same keys as en`, () => {
      expect(Object.keys(messages).sort()).toEqual(baseKeys);
    });

    it(`${name} has no empty values`, () => {
      for (const [key, value] of Object.entries(messages)) {
        expect(value, `${name}.${key}`).not.toBe('');
      }
    });
  }

  it('keeps interpolation tokens consistent across locales', () => {
    for (const messages of Object.values(locales)) {
      expect(messages.placeCookie).toContain('{s}');
      expect(messages.confirmWipe).toContain('{s}');
      expect(messages.errWrongPlatformFor).toContain('{s}');
      for (const tok of ['{f}', '{e}', '{m}']) expect(messages.warnPartial).toContain(tok);
    }
  });
});
