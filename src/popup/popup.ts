import browser from 'webextension-polyfill';
import { PLATFORMS } from '../lib/platforms';
import { getMessages, isLang, DEFAULT_LANG } from '../lib/i18n';
import type { Lang, Theme, Messages, WorkerRequest, ExportResponse, ApplyResponse } from '../types';

let currentLang: Lang = DEFAULT_LANG;
let currentTheme: Theme = 'light';

const THEME_ICONS: Record<Theme, string> = {
  light:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>',
  dark: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4.2"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M19.1 4.9l-1.4 1.4M6.3 17.7l-1.4 1.4"/></svg>',
};

function $(id: string): HTMLElement {
  const el = document.getElementById(id);
  if (!el) throw new Error(`Missing element #${id}`);
  return el;
}

function selectedPlatformId(): string {
  const checked = document.querySelector<HTMLInputElement>('input[name="platform"]:checked');
  return checked?.value ?? 'chatgpt';
}

function applyTheme(theme: Theme): void {
  currentTheme = theme === 'dark' ? 'dark' : 'light';
  document.documentElement.dataset.theme = currentTheme;
  $('themeToggle').innerHTML = THEME_ICONS[currentTheme];
}

function placeholderFor(platform: string, t: Messages): string {
  if (platform === 'chatgpt') return t.placeGPT;
  const label = PLATFORMS[platform]?.label ?? platform;
  return t.placeCookie.replace('{s}', label);
}

function updateUIForPlatform(): void {
  const platform = selectedPlatformId();
  const cfg = PLATFORMS[platform];
  const t = getMessages(currentLang);

  document.body.dataset.platform = platform;
  document.documentElement.style.setProperty('--accent', cfg.accent);
  document.documentElement.style.setProperty('--accent-2', cfg.accent2);

  const apiLinkBox = $('apiLinkBox');
  if (cfg.type === 'token' && cfg.apiLink) {
    $('apiLink').textContent = cfg.apiLink;
    apiLinkBox.style.display = 'flex';
  } else {
    apiLinkBox.style.display = 'none';
  }

  const input = $('sessionInput') as HTMLTextAreaElement;
  input.placeholder = placeholderFor(platform, t);
  updateTextareaDir();
}

/**
 * Keep the placeholder readable in RTL languages while always keeping the
 * actual pasted content (JSON / tokens) left-to-right. The textarea follows
 * the UI direction only while it is empty; once it has content it is LTR.
 */
function updateTextareaDir(): void {
  const input = $('sessionInput') as HTMLTextAreaElement;
  const rtlEmpty = getMessages(currentLang).dir === 'rtl' && input.value.length === 0;
  input.style.direction = rtlEmpty ? 'rtl' : 'ltr';
  input.style.textAlign = rtlEmpty ? 'right' : 'left';
}

function applyLanguage(lang: Lang): void {
  const t = getMessages(lang);
  currentLang = lang;
  document.documentElement.lang = lang;
  document.documentElement.dir = t.dir;

  $('t-title').textContent = t.title;
  $('copyLinkBtn').textContent = t.copyBtn;
  $('loginBtn').textContent = t.loginBtn;
  $('exportBtn').textContent = t.exportBtn;
  $('t-footer').textContent = t.footer;
  updateUIForPlatform();
}

function showStatus(text: string, color = '#059669'): void {
  const el = $('status');
  el.style.color = color;
  el.style.display = 'block';
  el.textContent = text;
  setTimeout(() => {
    el.style.display = 'none';
  }, 2500);
}

async function send(req: WorkerRequest): Promise<ExportResponse | ApplyResponse> {
  return (await browser.runtime.sendMessage(req)) as ExportResponse | ApplyResponse;
}

// ---- init ----
document.addEventListener('DOMContentLoaded', () => {
  browser.storage.local.get(['prefLang', 'prefTheme']).then((result) => {
    applyTheme(result.prefTheme === 'dark' ? 'dark' : 'light');

    const stored = typeof result.prefLang === 'string' ? result.prefLang : DEFAULT_LANG;
    const lang: Lang = isLang(stored) ? stored : DEFAULT_LANG;
    const select = $('langSelect') as HTMLSelectElement;
    select.value = lang;
    applyLanguage(lang);
  });
});

$('themeToggle').addEventListener('click', () => {
  const next: Theme = currentTheme === 'dark' ? 'light' : 'dark';
  applyTheme(next);
  browser.storage.local.set({ prefTheme: next });
});

$('langSelect').addEventListener('change', (e) => {
  const value = (e.target as HTMLSelectElement).value;
  if (!isLang(value)) return;
  applyLanguage(value);
  browser.storage.local.set({ prefLang: value });
});

document.querySelectorAll<HTMLInputElement>('input[name="platform"]').forEach((radio) => {
  radio.addEventListener('change', updateUIForPlatform);
});

$('sessionInput').addEventListener('input', updateTextareaDir);

$('copyLinkBtn').addEventListener('click', () => {
  const link = $('apiLink').textContent ?? '';
  navigator.clipboard.writeText(link).then(() => {
    const btn = $('copyLinkBtn');
    btn.textContent = getMessages(currentLang).copied;
    setTimeout(() => {
      btn.textContent = getMessages(currentLang).copyBtn;
    }, 2000);
  });
});

$('exportBtn').addEventListener('click', async () => {
  const platform = selectedPlatformId();
  const t = getMessages(currentLang);
  const input = $('sessionInput') as HTMLTextAreaElement;

  const res = (await send({ type: 'EXPORT', platform })) as ExportResponse;
  if (res.ok) {
    input.value = res.data;
    updateTextareaDir();
    try {
      await navigator.clipboard.writeText(res.data);
    } catch {
      /* clipboard may be unavailable; the text is still in the box */
    }
    showStatus(t.exportSuccess, '#2563eb');
  } else if (res.error === 'noSession') {
    alert(t.errNoSession);
  } else {
    alert(t.errCookie + (res.message ?? ''));
  }
});

$('loginBtn').addEventListener('click', async () => {
  const platform = selectedPlatformId();
  const t = getMessages(currentLang);
  const input = $('sessionInput') as HTMLTextAreaElement;
  const payload = input.value.trim();

  if (!payload) {
    alert(t.errEmpty);
    return;
  }

  const res = (await send({ type: 'APPLY', platform, payload })) as ApplyResponse;
  if (res.ok) {
    showStatus(t.status);
    setTimeout(() => {
      input.value = '';
      updateTextareaDir();
    }, 2000);
  } else if (res.error === 'format') {
    alert(t.errFormat);
  } else if (res.error === 'incomplete') {
    alert(t.errIncomplete);
  } else {
    alert(t.errCookie + (res.message ?? ''));
  }
});
