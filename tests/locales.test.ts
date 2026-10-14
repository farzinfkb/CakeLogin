import { describe, it, expect } from 'vitest';
import en from '../src/locales/en.json';
import fa from '../src/locales/fa.json';
import zh from '../src/locales/zh.json';
import ru from '../src/locales/ru.json';
import ar from '../src/locales/ar.json';

import type { Messages } from '../src/types';

const locales = { en, fa, zh, ru, ar } as const;

// Derived from the Messages type: `satisfies` makes TS fail here if a key is
// added to or removed from Messages without updating this map, so the list can
// never silently drift.
const KEY_MAP = {
  dir: true,
  title: true,
  copyBtn: true,
  copied: true,
  placeGPT: true,
  placeCookie: true,
  loginBtn: true,
  exportBtn: true,
  exportSuccess: true,
  status: true,
  secWarn: true,
  footer: true,
  ariaLogo: true,
  ariaTheme: true,
  ariaLang: true,
  ariaService: true,
  ariaSession: true,
  ariaFlag: true,
  searchService: true,
  noServiceMatch: true,
  errEmpty: true,
  errFormat: true,
  errIncomplete: true,
  errCookie: true,
  errNoSession: true,
  errWrongPlatform: true,
  errNoValid: true,
  errApplyFailed: true,
  errHttp: true,
  warnPartial: true,
  errRollbackFailed: true,
  errVersionTooNew: true,
  errPermissionDenied: true,
  errFpiUnsupported: true,
  errWrongPlatformFor: true,
  warnUnverifiedExport: true,
  warnUnverifiedApply: true,
  confirmWipe: true,
  confirmYes: true,
  confirmNo: true,
} satisfies Record<keyof Messages, true>;

const EXPECTED_KEYS = Object.keys(KEY_MAP).sort();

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
      expect(messages.warnUnverifiedExport).toContain('{s}');
      for (const tok of ['{f}', '{e}', '{m}', '{i}']) expect(messages.warnPartial).toContain(tok);
    }
  });
});
