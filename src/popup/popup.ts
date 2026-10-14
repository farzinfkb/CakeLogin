import browser from 'webextension-polyfill';
import { PLATFORMS, PLATFORM_ORDER, getPlatform, hostPatterns } from '../lib/platforms';
import { LOGOS, LOGO_IMG } from '../lib/logos';
import { getMessages, isLang, DEFAULT_LANG, LANG_OPTIONS } from '../lib/i18n';
import { parsePayload } from '../lib/envelope';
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

/** A small brand-coloured dot used both on the trigger and each option. */
function dotStyle(id: string): string {
  const cfg = PLATFORMS[id];
  return `linear-gradient(135deg, ${cfg.accent}, ${cfg.accent2})`;
}

const SVG_NS = 'http://www.w3.org/2000/svg';

/**
 * Paint a dot element for a service: the brand-coloured squircle with a soft
 * matching glow, and — when we have one — the brand's white logo glyph on top.
 * Services without a logo keep the plain coloured squircle.
 */
function setDot(el: HTMLElement, id: string): void {
  const cfg = PLATFORMS[id];
  el.style.background = dotStyle(id);
  el.style.setProperty('--glow', cfg.accent);
  el.replaceChildren();
  const d = LOGOS[id];
  if (d) {
    const svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('aria-hidden', 'true');
    const path = document.createElementNS(SVG_NS, 'path');
    path.setAttribute('d', d);
    svg.append(path);
    el.append(svg);
    return;
  }
  const img = LOGO_IMG[id];
  if (img) {
    const im = document.createElement('img');
    im.src = img;
    im.alt = '';
    im.setAttribute('aria-hidden', 'true');
    el.append(im);
    return;
  }
  // No logo for this service: fall back to a letter monogram (first letter of
  // the label) rather than a blank disc, so it's still distinguishable.
  const mono = document.createElement('span');
  mono.className = 'platform-mono';
  mono.setAttribute('aria-hidden', 'true');
  mono.textContent = (cfg.label[0] ?? '?').toUpperCase();
  el.append(mono);
}

/**
 * The service picker is a compact dropdown: a trigger that shows the current
 * service, and a searchable, scrollable list of options (built from the single
 * source of truth). Hidden radio inputs keep the selection state so the rest of
 * the code — and the tests — can read `input[name="platform"]:checked`.
 */
function buildSwitcher(): void {
  const host = $('platformSwitcher');
  host.replaceChildren();

  // --- trigger (shows the selected service) ---
  const trigger = document.createElement('button');
  trigger.type = 'button';
  trigger.id = 'platformTrigger';
  trigger.className = 'platform-trigger';
  trigger.setAttribute('aria-haspopup', 'listbox');
  trigger.setAttribute('aria-expanded', 'false');

  const curDot = document.createElement('span');
  curDot.id = 'platformCurrentDot';
  curDot.className = 'platform-dot';
  const curName = document.createElement('span');
  curName.id = 'platformCurrent';
  curName.className = 'platform-current';
  const chevron = document.createElement('span');
  chevron.className = 'platform-chevron';
  trigger.append(curDot, curName, chevron);

  // --- menu (search + options) ---
  // Closed/open is driven by the `.is-open` class (CSS handles visibility and
  // the enter/leave animation) — no `hidden` attribute, which would force
  // display:none and kill the transition.
  const menu = document.createElement('div');
  menu.id = 'platformMenu';
  menu.className = 'platform-menu';

  const searchWrap = document.createElement('div');
  searchWrap.className = 'platform-search-wrap';
  const search = document.createElement('input');
  search.id = 'platformSearch';
  search.className = 'platform-search';
  search.type = 'text';
  search.autocomplete = 'off';
  search.spellcheck = false;
  search.setAttribute('role', 'combobox');
  search.setAttribute('aria-expanded', 'true');
  search.setAttribute('aria-controls', 'platformOptions');
  search.addEventListener('input', () => filterOptions(search.value));
  searchWrap.append(search);

  const options = document.createElement('div');
  options.id = 'platformOptions';
  options.className = 'platform-options';
  options.setAttribute('role', 'listbox');

  PLATFORM_ORDER.forEach((id, index) => {
    const cfg = PLATFORMS[id];
    const label = document.createElement('label');
    label.className = 'platform-option';
    label.id = `platform-opt-${id}`;
    label.dataset.id = id;
    label.dataset.search = cfg.label.toLowerCase();
    label.setAttribute('role', 'option');
    label.setAttribute('aria-selected', index === 0 ? 'true' : 'false');

    const input = document.createElement('input');
    input.type = 'radio';
    input.name = 'platform';
    input.value = id;
    if (index === 0) input.checked = true;
    input.addEventListener('change', onPlatformChosen);

    const dot = document.createElement('span');
    dot.className = 'platform-dot';
    setDot(dot, id);
    const name = document.createElement('span');
    name.className = 'platform-name';
    name.textContent = cfg.label;
    const check = document.createElement('span');
    check.className = 'platform-check';
    check.setAttribute('aria-hidden', 'true');

    label.append(input, dot, name, check);
    // Pointer and keyboard share one navigation cursor.
    label.addEventListener('mousemove', () => setActive(label));
    options.append(label);
  });

  const noResults = document.createElement('div');
  noResults.id = 'platformNoResults';
  noResults.className = 'platform-no-results';
  noResults.hidden = true;

  menu.append(searchWrap, options, noResults);
  host.append(trigger, menu);

  trigger.addEventListener('click', toggleMenu);
}

/** id of the option under the navigation cursor (keyboard / hover), if any. */
let activeId: string | null = null;

function menuOpen(): boolean {
  return $('platformMenu').classList.contains('is-open');
}

function openMenu(): void {
  $('platformMenu').classList.add('is-open');
  $('platformTrigger').setAttribute('aria-expanded', 'true');
  const search = $('platformSearch') as HTMLInputElement;
  search.value = '';
  filterOptions('');
  // Start the cursor on the current selection so ↑/↓ moves from there.
  const selected = $('platformOptions').querySelector<HTMLElement>('.platform-option.is-selected');
  setActive(selected ?? visibleOptions()[0] ?? null);
  search.focus();
  document.addEventListener('click', onOutsideMenu, true);
  document.addEventListener('keydown', onMenuKeydown);
}

function closeMenu(): void {
  $('platformMenu').classList.remove('is-open');
  $('platformTrigger').setAttribute('aria-expanded', 'false');
  setActive(null);
  document.removeEventListener('click', onOutsideMenu, true);
  document.removeEventListener('keydown', onMenuKeydown);
}

function toggleMenu(): void {
  if (menuOpen()) closeMenu();
  else openMenu();
}

function onOutsideMenu(e: MouseEvent): void {
  if (!$('platformSwitcher').contains(e.target as Node)) closeMenu();
}

/** Options currently shown (search filter applied), in document order. */
function visibleOptions(): HTMLElement[] {
  return [...$('platformOptions').querySelectorAll<HTMLElement>('.platform-option')].filter(
    (el) => !el.hidden,
  );
}

/** Move the navigation cursor to `el` (or clear it), scrolling it into view. */
function setActive(el: HTMLElement | null): void {
  $('platformOptions')
    .querySelectorAll<HTMLElement>('.platform-option.is-active')
    .forEach((e) => e.classList.remove('is-active'));
  activeId = el?.dataset.id ?? null;
  const search = $('platformSearch');
  if (el) {
    el.classList.add('is-active');
    el.scrollIntoView({ block: 'nearest' });
    search.setAttribute('aria-activedescendant', el.id);
  } else {
    search.removeAttribute('aria-activedescendant');
  }
}

function moveActive(delta: number): void {
  const opts = visibleOptions();
  if (!opts.length) return;
  const current = opts.findIndex((el) => el.dataset.id === activeId);
  // Wrap around; from "nothing active" ↓ lands on the first, ↑ on the last.
  const next = (current + delta + opts.length) % opts.length;
  setActive(opts[current === -1 && delta < 0 ? opts.length - 1 : next]);
}

function onMenuKeydown(e: KeyboardEvent): void {
  switch (e.key) {
    case 'Escape':
      closeMenu();
      $('platformTrigger').focus();
      break;
    case 'Tab':
      // Focus is leaving the picker — don't leave the menu hanging open.
      closeMenu();
      break;
    case 'ArrowDown':
      e.preventDefault();
      moveActive(1);
      break;
    case 'ArrowUp':
      e.preventDefault();
      moveActive(-1);
      break;
    case 'Home':
      e.preventDefault();
      setActive(visibleOptions()[0] ?? null);
      break;
    case 'End': {
      e.preventDefault();
      const opts = visibleOptions();
      setActive(opts[opts.length - 1] ?? null);
      break;
    }
    case 'Enter': {
      e.preventDefault();
      const active = $('platformOptions').querySelector<HTMLInputElement>(
        `.platform-option.is-active input`,
      );
      if (active) {
        active.checked = true;
        onPlatformChosen();
      }
      break;
    }
  }
}

function filterOptions(query: string): void {
  const q = query.trim().toLowerCase();
  let visible = 0;
  $('platformOptions')
    .querySelectorAll<HTMLElement>('.platform-option')
    .forEach((el) => {
      const match = !q || (el.dataset.search ?? '').includes(q);
      el.hidden = !match;
      if (match) visible++;
    });
  $('platformNoResults').hidden = visible > 0;
  // Keep the cursor on a still-visible row.
  if (q && !visibleOptions().some((el) => el.dataset.id === activeId)) {
    setActive(visibleOptions()[0] ?? null);
  }
}

function onPlatformChosen(): void {
  updateUIForPlatform();
  closeMenu();
  $('platformTrigger').focus();
}

function highlightSelected(): void {
  const id = selectedPlatformId();
  $('platformOptions')
    .querySelectorAll<HTMLElement>('.platform-option')
    .forEach((el) => {
      const on = el.dataset.id === id;
      el.classList.toggle('is-selected', on);
      el.setAttribute('aria-selected', on ? 'true' : 'false');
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

  // Reflect the selection on the dropdown trigger and highlight the row.
  $('platformCurrent').textContent = cfg.label;
  setDot($('platformCurrentDot'), platform);
  highlightSelected();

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
  $('platformTrigger').setAttribute('aria-label', t.ariaService);
  ($('platformSearch') as HTMLInputElement).placeholder = t.searchService;
  $('platformNoResults').textContent = t.noServiceMatch;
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
 * `request()` directly (no prior `await`, which would void the gesture). On
 * Chrome they're granted at install; `request()` for an already-granted origin
 * resolves true without a prompt. Either way a thrown error is a real failure
 * (e.g. an origin outside `host_permissions`) and is reported as "denied".
 */
async function ensurePermissions(domains: string[]): Promise<boolean> {
  if (!browser.permissions?.request) return true;
  // Must be the exact pattern declared in `host_permissions` (HTTPS-only) — a
  // broader `*://` origin isn't covered there, so Chrome rejects the request
  // and every Export/Apply would fail with "permission denied".
  const origins = hostPatterns(domains);
  try {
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

/** The OS / browser colour scheme, used until the user picks a theme. */
function systemTheme(): Theme {
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

function start(result: { prefLang?: unknown; prefTheme?: unknown }): void {
  const pref = result.prefTheme;
  applyTheme(pref === 'dark' || pref === 'light' ? pref : systemTheme());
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
      if (res.unverified) {
        showStatus(t.warnUnverifiedExport.replace('{s}', cfg?.label ?? platform), 'warn');
      } else {
        showStatus(t.exportSuccess, 'info');
      }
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
  const rawValue = input.value;
  const payload = rawValue.trim();

  hideNotice();
  if (!payload) {
    showNotice(t.errEmpty);
    return;
  }

  if (cfg && !(await ensurePermissions(cfg.domains))) {
    showNotice(t.errPermissionDenied);
    return;
  }

  // Applying wipes the service's current cookies (signing out every account in
  // this browser), so always ask first — unless the payload can't even be
  // parsed, in which case the worker rejects it without touching anything.
  const kind = parsePayload(payload).kind;
  if (cfg && kind !== 'invalid' && kind !== 'tooNew') {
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
      if (res.unverified) {
        showStatus(t.warnUnverifiedApply, 'warn');
      } else if (failed + expired + mismatched + invalid > 0) {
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
      // (Compare against the raw value: `payload` is trimmed.)
      setTimeout(() => {
        if (input.value === rawValue) {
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
