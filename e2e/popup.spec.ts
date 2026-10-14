import { test, expect, popupUrl } from './fixtures';
import type { Page } from '@playwright/test';
import { PLATFORMS, PLATFORM_ORDER } from '../src/lib/platforms';

async function openPopup(page: Page, extensionId: string): Promise<void> {
  await page.goto(popupUrl(extensionId));
  // The switcher is built from PLATFORM_ORDER once the popup script runs.
  await expect(page.locator('input[name="platform"]')).toHaveCount(PLATFORM_ORDER.length);
}

test.describe('popup — structure', () => {
  test('renders the brand, all services, and the security warning', async ({
    page,
    extensionId,
  }) => {
    await openPopup(page, extensionId);

    await expect(page.locator('#t-title')).toHaveText('CakeLogin');
    // The picker is a dropdown; open it, then every registered service is listed.
    await page.locator('#platformTrigger').click();
    for (const id of PLATFORM_ORDER) {
      await expect(
        page.locator('.platform-option', { hasText: PLATFORMS[id].label }),
      ).toBeVisible();
    }
    // Close it again so it doesn't cover the rest of the UI.
    await page.keyboard.press('Escape');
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

    // Open the picker and choose GitHub from the list.
    await page.locator('#platformTrigger').click();
    await page.locator('.platform-option', { hasText: 'GitHub' }).click();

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
    await page.locator('#platformTrigger').click();
    await page.locator('.platform-option', { hasText: 'GitHub' }).click();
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
    await page.locator('#platformTrigger').click();
    await page.locator('.platform-option', { hasText: 'GitHub' }).click();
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

test.describe('popup — apply confirmation', () => {
  test('asks before applying a valid session, and cancelling changes nothing', async ({
    page,
    context,
    extensionId,
  }) => {
    await openPopup(page, extensionId);
    await page.locator('#platformTrigger').click();
    await page.locator('.platform-option', { hasText: 'GitHub' }).click();

    const envelope = {
      v: 1,
      platform: 'github',
      createdAt: new Date().toISOString(),
      cookies: [{ name: 'user_session', value: 'imported', domain: '.github.com', path: '/' }],
    };
    await page.locator('#sessionInput').fill(JSON.stringify(envelope));
    await page.locator('#loginBtn').click();

    // The destructive apply waits on an explicit confirmation.
    const notice = page.locator('#notice');
    await expect(notice).toBeVisible();
    await expect(notice).toHaveClass(/notice--confirm/);
    await expect(notice).toContainText('GitHub');

    await page.locator('#noticeNo').click();
    await expect(notice).toBeHidden();
    const cookies = await context.cookies('https://github.com');
    expect(cookies.some((c) => c.name === 'user_session')).toBe(false);
  });
});
