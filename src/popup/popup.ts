import browser from 'webextension-polyfill';
import { PLATFORMS, PLATFORM_ORDER, getPlatform, hostPatterns } from '../lib/platforms';
import { getMessages, isLang, DEFAULT_LANG, LANG_OPTIONS } from '../lib/i18n';
import type { Lang, Theme, Messages, WorkerRequest, ExportResponse, ApplyResponse } from '../types';

let currentLang: Lang = DEFAULT_LANG;
let currentTheme: Theme = 'light';
let busy = false;
let statusTimer: ReturnType<typeof setTimeout> | undefined;

function $(id: string): HTMLElement {
  const el = document.getElementById(id);
  if (!el) throw new Error(`Missing element #${id}`);
  return el;
}

function selectedPlatformId(): string {
  const checked = document.querySelector<HTMLInputElement>('input[name="platform"]:checked');
  return checked?.value ?? PLATFORM_ORDER[0];
}

// ---- build dynamic UI from the single source of truth ----

function buildSwitcher(): void {
  const host = $('platformSwitcher');
  host.replaceChildren();
  PLATFORM_ORDER.forEach((id, index) => {
    const label = document.createElement('label');
    const input = document.createElement('input');
    input.type = 'radio';
    input.name = 'platform';
    input.value = id;
    if (index === 0) input.checked = true;
    const span = document.createElement('span');
    span.textContent = PLATFORMS[id].label;
    label.append(input, span);
    input.addEventListener('change', updateUIForPlatform);
    host.append(label);
  });
}

function buildLangSelect(): void {
  const select = $('langSelect') as HTMLSelectElement;
  select.replaceChildren();
  for (const { value, label } of LANG_OPTIONS) {
    const opt = document.createElement('option');
    opt.value = value;
    opt.textContent = label;
    select.append(opt);
  }
}

// ---- theming / language ----

function applyTheme(theme: Theme): void {
  currentTheme = theme === 'dark' ? 'dark' : 'light';
  document.documentElement.dataset.theme = currentTheme;
  // The sun/moon icons live in the markup; CSS shows the right one per theme.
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

  ($('sessionInput') as HTMLTextAreaElement).placeholder = placeholderFor(platform, t);
  updateTextareaDir();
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
  $('t-secwarn').textContent = t.secWarn;
  $('t-footer').textContent = t.footer;

  // Accessibility labels (not visible — read by screen readers).
  $('logoImg').setAttribute('alt', t.ariaLogo);
  $('flagImg').setAttribute('alt', t.ariaFlag);
  $('themeToggle').setAttribute('aria-label', t.ariaTheme);
  $('langSelect').setAttribute('aria-label', t.ariaLang);
  $('platformSwitcher').setAttribute('aria-label', t.ariaService);
  $('sessionInput').setAttribute('aria-label', t.ariaSession);

  updateUIForPlatform();
}

/**
 * Keep the placeholder readable in RTL languages while always keeping the
 * actual pasted content (JSON / tokens) left-to-right.
 */
function updateTextareaDir(): void {
  const input = $('sessionInput') as HTMLTextAreaElement;
  const rtlEmpty = getMessages(currentLang).dir === 'rtl' && input.value.length === 0;
  input.style.direction = rtlEmpty ? 'rtl' : 'ltr';
  input.style.textAlign = rtlEmpty ? 'right' : 'left';
}

// ---- status + in-app notice / confirm (no native alert/confirm) ----

function showStatus(text: string, kind: 'success' | 'info' | 'warn' = 'success'): void {
  const el = $('status');
  el.className = `status--${kind}`;
  el.style.display = 'block';
  el.textContent = text;
  if (statusTimer) clearTimeout(statusTimer);
  // Warnings carry the multi-count breakdown, so give them longer to read.
  statusTimer = setTimeout(
    () => {
      el.style.display = 'none';
    },
    kind === 'warn' ? 7000 : 3000,
  );
}

/** Resolver for an in-flight confirm, so hiding the notice cancels it safely. */
let pendingConfirm: ((value: boolean) => void) | undefined;

function hideNotice(): void {
  if (pendingConfirm) {
    const resolve = pendingConfirm;
    pendingConfirm = undefined;
    resolve(false); // an open confirm resolves to "cancel" when dismissed
  }
  const notice = $('notice');
  notice.style.display = 'none';
  notice.classList.remove('has-actions');
}

function showNotice(text: string, kind: 'error' | 'warn' = 'error'): void {
  hideNotice();
  const notice = $('notice');
  notice.className = `notice notice--${kind}`;
  $('noticeText').textContent = text;
  notice.style.display = 'block';
}

function showConfirm(text: string): Promise<boolean> {
  const t = getMessages(currentLang);
  const notice = $('notice');
  $('noticeText').textContent = text;
  $('noticeYes').textContent = t.confirmYes;
  $('noticeNo').textContent = t.confirmNo;
  notice.className = 'notice notice--confirm has-actions';
  notice.style.display = 'block';

  return new Promise((resolve) => {
    const done = (value: boolean) => {
      $('noticeYes').removeEventListener('click', onYes);
      $('noticeNo').removeEventListener('click', onNo);
      pendingConfirm = undefined;
      notice.style.display = 'none';
      notice.classList.remove('has-actions');
      resolve(value);
    };
    const onYes = () => done(true);
    const onNo = () => done(false);
    pendingConfirm = (value) => {
      $('noticeYes').removeEventListener('click', onYes);
      $('noticeNo').removeEventListener('click', onNo);
      resolve(value);
    };
    $('noticeYes').addEventListener('click', onYes);
    $('noticeNo').addEventListener('click', onNo);
  });
}

/**
 * Ensure the host permissions for this platform are granted. On Firefox MV3 host
 * permissions are optional and must be requested from a user gesture — so we call
 * `request()` directly (no prior `await`, which would void the gesture); it
 * resolves true immediately if already granted. On Chrome, host permissions are
 * granted at install and are not requestable, so a thrown error means "granted".
 */
async function ensurePermissions(domains: string[]): Promise<boolean> {
  if (!browser.permissions?.request) return true;
  // Must be the exact pattern declared in `host_permissions` (HTTPS-only) — a
  // broader `*://` origin isn't covered there, so Chrome rejects the request
  // and every Export/Apply would fail with "permission denied".
  const origins = hostPatterns(domains);
  try {
    // Already-granted host permissions resolve true without a prompt, so an
    // exception here means a real failure — report it rather than pretending.
    return await browser.permissions.request({ origins });
  } catch {
    return false;
  }
}

function setBusy(value: boolean): void {
  busy = value;
  ($('exportBtn') as HTMLButtonElement).disabled = value;
  ($('loginBtn') as HTMLButtonElement).disabled = value;
}

async function send(req: WorkerRequest): Promise<ExportResponse | ApplyResponse> {
  try {
    const res = (await browser.runtime.sendMessage(req)) as ExportResponse | ApplyResponse;
    // A missing/closed worker can resolve undefined instead of rejecting.
    if (!res) return { ok: false, error: 'generic', message: 'No response from background' };
    return res;
  } catch (err) {
    return { ok: false, error: 'generic', message: (err as Error).message };
  }
}

function applyErrorMessage(res: Extract<ApplyResponse, { ok: false }>, t: Messages): string {
  switch (res.error) {
    case 'format':
      return t.errFormat;
    case 'incomplete':
      return t.errIncomplete;
    case 'wrongPlatform':
      if (res.detectedPlatform) {
        const label = PLATFORMS[res.detectedPlatform]?.label ?? res.detectedPlatform;
        return t.errWrongPlatformFor.replace('{s}', label);
      }
      return t.errWrongPlatform;
    case 'noValid':
      return t.errNoValid;
    case 'applyFailed':
      return t.errApplyFailed;
    case 'rollbackFailed':
      return t.errRollbackFailed;
    case 'versionTooNew':
      return t.errVersionTooNew;
    case 'fpiUnsupported':
      return t.errFpiUnsupported;
    default:
      return t.errCookie + (res.message ?? '');
  }
}

// ---- init ----
function init(): void {
  buildSwitcher();
  buildLangSelect();

  browser.storage.local
    .get(['prefLang', 'prefTheme'])
    .then((result) => start(result))
    .catch(() => start({}));
}

function start(result: { prefLang?: unknown; prefTheme?: unknown }): void {
  applyTheme(result.prefTheme === 'dark' ? 'dark' : 'light');
  const stored = typeof result.prefLang === 'string' ? result.prefLang : DEFAULT_LANG;
  const lang: Lang = isLang(stored) ? stored : DEFAULT_LANG;
  ($('langSelect') as HTMLSelectElement).value = lang;
  applyLanguage(lang);
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}

$('themeToggle').addEventListener('click', () => {
  const next: Theme = currentTheme === 'dark' ? 'light' : 'dark';
  applyTheme(next);
  browser.storage.local.set({ prefTheme: next }).catch(() => {});
});

$('langSelect').addEventListener('change', (e) => {
  const value = (e.target as HTMLSelectElement).value;
  if (!isLang(value)) return;
  applyLanguage(value);
  browser.storage.local.set({ prefLang: value }).catch(() => {});
});

$('sessionInput').addEventListener('input', updateTextareaDir);

$('copyLinkBtn').addEventListener('click', () => {
  const link = $('apiLink').textContent ?? '';
  navigator.clipboard
    .writeText(link)
    .then(() => {
      const btn = $('copyLinkBtn');
      btn.textContent = getMessages(currentLang).copied;
      setTimeout(() => {
        btn.textContent = getMessages(currentLang).copyBtn;
      }, 2000);
    })
    .catch(() => {
      /* clipboard unavailable; ignore */
    });
});

$('exportBtn').addEventListener('click', async () => {
  if (busy) return;
  const platform = selectedPlatformId();
  const cfg = getPlatform(platform);
  const t = getMessages(currentLang);
  const input = $('sessionInput') as HTMLTextAreaElement;
  hideNotice();
  if (cfg && !(await ensurePermissions(cfg.domains))) {
    showNotice(t.errPermissionDenied);
    return;
  }
  if (busy) return;
  setBusy(true);
  try {
    const res = (await send({ type: 'EXPORT', platform })) as ExportResponse;
    if (res.ok) {
      input.value = res.data;
      updateTextareaDir();
      try {
        await navigator.clipboard.writeText(res.data);
      } catch {
        /* clipboard may be unavailable; the text is still in the box */
      }
      showStatus(t.exportSuccess, 'info');
    } else if (res.error === 'noSession') {
      showNotice(t.errNoSession);
    } else if (res.error === 'http') {
      showNotice(t.errHttp);
    } else {
      showNotice(t.errCookie + (res.message ?? ''));
    }
  } finally {
    setBusy(false);
  }
});

$('loginBtn').addEventListener('click', async () => {
  if (busy) return;
  const platform = selectedPlatformId();
  const cfg = getPlatform(platform);
  const t = getMessages(currentLang);
  const input = $('sessionInput') as HTMLTextAreaElement;
  const payload = input.value.trim();

  hideNotice();
  if (!payload) {
    showNotice(t.errEmpty);
    return;
  }

  if (cfg && !(await ensurePermissions(cfg.domains))) {
    showNotice(t.errPermissionDenied);
    return;
  }

  // Destructive services (Google wipes every Google account) require a confirm.
  if (cfg?.confirmApply) {
    const confirmed = await showConfirm(t.confirmWipe.replace('{s}', cfg.label));
    if (!confirmed) return;
  }

  if (busy) return; // guard against a second apply started while confirming
  setBusy(true);
  try {
    const res = (await send({ type: 'APPLY', platform, payload })) as ApplyResponse;
    if (res.ok) {
      const failed = res.failed ?? 0;
      const expired = res.expiredSkipped ?? 0;
      const mismatched = res.mismatchedSkipped ?? 0;
      const invalid = res.invalidSkipped ?? 0;
      if (failed + expired + mismatched + invalid > 0) {
        const msg = t.warnPartial
          .replace('{f}', String(failed))
          .replace('{e}', String(expired))
          .replace('{m}', String(mismatched))
          .replace('{i}', String(invalid));
        showStatus(msg, 'warn');
      } else {
        showStatus(t.status, 'success');
      }
      // Clear the box after a moment, but only if the user hasn't touched it.
      setTimeout(() => {
        if (input.value === payload) {
          input.value = '';
          updateTextareaDir();
        }
      }, 2000);
    } else {
      showNotice(applyErrorMessage(res, t));
    }
  } finally {
    setBusy(false);
  }
});
