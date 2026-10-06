import { test, expect, popupUrl } from './fixtures';
import type { Page } from '@playwright/test';

async function openPopup(page: Page, extensionId: string): Promise<void> {
  await page.goto(popupUrl(extensionId));
  // The switcher is built from PLATFORM_ORDER once the popup script runs.
  await expect(page.locator('input[name="platform"]')).toHaveCount(7);
}

test.describe('popup — structure', () => {
  test('renders the brand, all services, and the security warning', async ({
    page,
    extensionId,
  }) => {
    await openPopup(page, extensionId);

    await expect(page.locator('#t-title')).toHaveText('CakeLogin');
    // Every registered service has a radio.
    for (const label of ['ChatGPT', 'Canva', 'Claude', 'GitHub', 'Google', 'Twitter', 'Grok']) {
      await expect(page.locator('.platform-switcher span', { hasText: label })).toBeVisible();
    }
    // ChatGPT (the default) is a token service, so the API link is shown.
    await expect(page.locator('#apiLinkBox')).toBeVisible();
    await expect(page.locator('#apiLink')).toHaveText('https://chatgpt.com/api/auth/session');
    // Persistent security reminder is populated.
    await expect(page.locator('#t-secwarn')).not.toBeEmpty();
    await expect(page.locator('.footer .brand')).toContainText('Persia');
  });

  test('switching to a cookie service hides the API link and changes the accent', async ({
    page,
    extensionId,
  }) => {
    await openPopup(page, extensionId);

    const accentOf = () =>
      page.evaluate(() =>
        getComputedStyle(document.documentElement).getPropertyValue('--accent').trim(),
      );
    const chatgptAccent = await accentOf();

    // The radio itself is visually hidden (custom styling); click its label.
    await page.locator('.platform-switcher label', { hasText: 'GitHub' }).click();

    await expect(page.locator('#apiLinkBox')).toBeHidden();
    await expect(page.locator('body')).toHaveAttribute('data-platform', 'github');
    expect(await accentOf()).not.toBe(chatgptAccent);
  });
});

test.describe('popup — theme & language', () => {
  test('theme toggle flips data-theme and persists across reopen', async ({
    page,
    extensionId,
  }) => {
    await openPopup(page, extensionId);

    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
    await page.locator('#themeToggle').click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');

    // Reopen: the stored preference is restored.
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  });

  test('switching to Persian sets RTL, localises text and aria-labels, and persists', async ({
    page,
    extensionId,
  }) => {
    await openPopup(page, extensionId);

    await page.locator('#langSelect').selectOption('fa');

    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
    await expect(page.locator('html')).toHaveAttribute('lang', 'fa');
    // Visible string is translated (not the English default).
    await expect(page.locator('#loginBtn')).not.toHaveText('Apply & Login');
    // aria-label localisation (the i18n'd accessibility labels).
    await expect(page.locator('#platformSwitcher')).toHaveAttribute('aria-label', 'سرویس');
    await expect(page.locator('#sessionInput')).toHaveAttribute('aria-label', 'داده‌های نشست');
    await expect(page.locator('#flagImg')).toHaveAttribute('alt', 'پرچم شیر و خورشید');

    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
    await expect(page.locator('#langSelect')).toHaveValue('fa');
  });
});

test.describe('popup — apply/export error paths (full worker round-trip)', () => {
  test('applying with an empty box shows the "paste data" notice', async ({
    page,
    extensionId,
  }) => {
    await openPopup(page, extensionId);

    await page.locator('#loginBtn').click();

    const notice = page.locator('#notice');
    await expect(notice).toBeVisible();
    await expect(notice).toContainText('paste');
  });

  test('applying malformed JSON is rejected as a format error', async ({ page, extensionId }) => {
    await openPopup(page, extensionId);

    await page.locator('#sessionInput').fill('this is not json');
    await page.locator('#loginBtn').click();

    const notice = page.locator('#notice');
    await expect(notice).toBeVisible();
    // errFormat — "Error processing JSON."
    await expect(notice).toContainText('JSON');
  });

  test('exporting a logged-out service reports no active session', async ({
    page,
    extensionId,
  }) => {
    await openPopup(page, extensionId);

    // GitHub: a cookie service with no cookies in this fresh profile.
    await page.locator('.platform-switcher label', { hasText: 'GitHub' }).click();
    await page.locator('#exportBtn').click();

    const notice = page.locator('#notice');
    await expect(notice).toBeVisible();
    // errNoSession — "No active session found!"
    await expect(notice).toContainText('session');
  });
});

test.describe('popup — successful export (seeded session)', () => {
  test('exports a versioned envelope when the critical cookie is present', async ({
    page,
    context,
    extensionId,
  }) => {
    // Seed GitHub's critical cookie so export sees a "logged-in" session —
    // no real login needed, exercising the full success path.
    await context.addCookies([
      { name: 'user_session', value: 'seed-value', url: 'https://github.com/' },
    ]);

    await openPopup(page, extensionId);
    await page.locator('.platform-switcher label', { hasText: 'GitHub' }).click();
    await page.locator('#exportBtn').click();

    // No error notice; the textarea now holds a github-tagged envelope.
    await expect(page.locator('#status')).toBeVisible();
    const exported = await page.locator('#sessionInput').inputValue();
    const envelope = JSON.parse(exported);
    expect(envelope.platform).toBe('github');
    expect(envelope.cookies.some((c: { name: string }) => c.name === 'user_session')).toBe(true);
    await expect(page.locator('#notice')).toBeHidden();
  });
});
