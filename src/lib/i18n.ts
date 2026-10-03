import type { Lang, Messages } from '../types';
import en from '../locales/en.json';
import fa from '../locales/fa.json';
import zh from '../locales/zh.json';
import ru from '../locales/ru.json';
import ar from '../locales/ar.json';

export const DEFAULT_LANG: Lang = 'en';

// JSON widens `dir` to string, so an exact `satisfies Messages` can't apply;
// locale key-parity (and non-empty values) is enforced by tests/locales.test.ts.
export const LOCALES: Record<Lang, Messages> = {
  en: en as Messages,
  fa: fa as Messages,
  zh: zh as Messages,
  ru: ru as Messages,
  ar: ar as Messages,
};

export const LANG_OPTIONS: { value: Lang; label: string }[] = [
  { value: 'en', label: 'English' },
  { value: 'fa', label: 'فارسی' },
  { value: 'zh', label: '中文' },
  { value: 'ru', label: 'Русский' },
  { value: 'ar', label: 'العربية' },
];

export function isLang(value: string): value is Lang {
  return Object.hasOwn(LOCALES, value);
}

export function getMessages(lang: Lang): Messages {
  return LOCALES[lang] ?? LOCALES[DEFAULT_LANG];
}
