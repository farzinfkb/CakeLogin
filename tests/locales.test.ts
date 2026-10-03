import { describe, it, expect } from 'vitest';
import en from '../src/locales/en.json';
import fa from '../src/locales/fa.json';
import zh from '../src/locales/zh.json';
import ru from '../src/locales/ru.json';
import ar from '../src/locales/ar.json';

const locales = { en, fa, zh, ru, ar } as const;

describe('locale files', () => {
  const baseKeys = Object.keys(en).sort();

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

  it('keeps the {s} / {n} tokens consistent across locales', () => {
    for (const messages of Object.values(locales)) {
      expect(messages.placeCookie).toContain('{s}');
      expect(messages.confirmWipe).toContain('{s}');
      expect(messages.warnPartial).toContain('{n}');
    }
  });
});
