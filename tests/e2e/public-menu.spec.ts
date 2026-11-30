// Phase 5 Run 1 — the published menu on the customer Menu tab (Doc 03 §3, §7, §16, §20; D-048,
// D-049; G-401). The menus were published through the real owner API by publish.setup.ts.
import type { Page } from '@playwright/test';

import { expect, test, visitorHeaders } from './fixtures.js';
import { LONG_ITEM_NAME } from './menu-fixture-data.js';

const MENU = '/e2e-menu/menu';
const plain = (s: string) => s.replace(/[\u00a0\u202f]/g, ' ');

/** Text that the fixture publishes but that must never reach a customer page in Run 1. */
const NEVER_SHOWN = [
  'SHORT-DESCRIPTION-MARKER', // Run 2: descriptions
  'LONG-DESCRIPTION-MARKER',
  'ALT-TEXT-MARKER', // Run 2 / media
  'OPTION-GROUP-MARKER', // Run 2: modifier groups
  'OPTION-MARKER',
  'media:e2e-soup-photo', // D-048.3
  'Paradicsomleves', // a translation: Run 1 shows the source locale only
  'Gulyásleves', // another tenant
];
/** Allergen and dietary wording (G-401), case-insensitive, anywhere in the delivered page. */
const G401 = /allerg|\bmilk\b|celery|gluten|vegan|vegetarian|confirmed_absent|may_contain|dietary/i;

test.describe('published menu', () => {
  test('renders the published structure, prices and availability in order', async ({ page }) => {
    const res = await page.goto(MENU);
    expect(res?.status()).toBe(200);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Menu');
    await expect(page).toHaveTitle('Menu – E2E Trattoria');
    const main = page.getByRole('main');
    expect(await main.getByRole('heading', { level: 2 }).allTextContents()).toEqual([
      'Lunch',
      'Drinks',
    ]);
    expect(await main.getByRole('heading', { level: 3 }).allTextContents()).toEqual([
      'Starters',
      'Mains',
      'Desserts',
      'Coffee',
    ]);
    expect(await main.getByRole('heading', { level: 4 }).allTextContents()).toEqual([
      'Pasta',
      'Seasonal specials',
    ]);
    const rows = (await main.getByRole('listitem').allInnerTexts()).map((t) =>
      plain(t).replace(/\s+/g, ' ').trim(),
    );
    expect(rows).toEqual([
      'Tomato soup €6.50',
      'Bread basket Price on request',
      'Spaghetti al pomodoro from €12.00',
      'Lasagne €14.50 Currently unavailable',
      `${LONG_ITEM_NAME} €9.90`,
      'Espresso €2.50',
    ]);
    await expect(main.getByText('Nothing is listed in this section yet.')).toHaveCount(1);
    // Every section is a region named by its heading.
    await expect(main.getByRole('region', { name: 'Pasta' })).toBeVisible();
    // Tenant text is marked with the published source locale.
    await expect(main.getByRole('heading', { name: 'Lunch' })).toHaveAttribute('lang', 'en');
  });

  test('a Hungarian visitor gets Hungarian interface text around the published source text', async ({
    browser,
  }) => {
    const context = await browser.newContext({
      locale: 'hu-HU',
      extraHTTPHeaders: visitorHeaders('hu'),
    });
    const page = await context.newPage();
    await page.goto(MENU);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Étlap');
    await expect(page.getByRole('heading', { level: 2, name: 'Lunch' })).toBeVisible();
    await expect(page.getByText('Jelenleg nem elérhető')).toBeVisible();
    await expect(page.getByText('Az árról érdeklődjön')).toBeVisible();
    expect(await page.content()).not.toContain('Paradicsomleves');
    await context.close();
  });

  test('a Hungarian-source forint venue shows its own content and currency', async ({ page }) => {
    await page.goto('/e2e-menu-hu/menu');
    await expect(page.getByRole('heading', { level: 2, name: 'Ebéd' })).toHaveAttribute(
      'lang',
      'hu',
    );
    const row = plain(await page.getByRole('main').getByRole('listitem').innerText());
    expect(row).toMatch(/Gulyásleves\s+HUF 2,490/);
  });
});

test.describe('public field boundary (D-048, G-401)', () => {
  for (const path of [MENU, '/e2e-menu', '/e2e-menu-hu/menu']) {
    test(`${path}: the delivered HTML carries no forbidden field or value`, async ({ request }) => {
      const res = await request.get(path);
      expect(res.status()).toBe(200);
      // The raw response includes the serialized React payload, not only the visible text.
      const raw = await res.text();
      for (const marker of NEVER_SHOWN.filter(
        (m) => !(path.includes('-hu') && m === 'Gulyásleves'),
      )) {
        expect(raw, marker).not.toContain(marker);
      }
      expect(raw).not.toMatch(G401);
      expect(raw).not.toMatch(/"(sequence|fingerprint|mediaRef|tenantId|accountId|actor\w*)"/);
      expect(raw).not.toMatch(
        /[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}/,
      );
    });
  }

  test('menu pages, including the failure state, are never stored by a cache (P-15, D-040 O-6)', async ({
    request,
  }) => {
    for (const path of [MENU, '/e2e-sparse/menu', '/e2e-cafe/menu', '/e2e-corrupt/menu']) {
      const res = await request.get(path);
      expect(res.headers()['cache-control'], path).toMatch(/no-store/);
      expect(res.headers()['cache-control'], path).toMatch(/private/);
    }
  });

  test('nothing on the page offers ordering, selection or filtering', async ({ page }) => {
    await page.goto(MENU);
    const main = page.getByRole('main');
    await expect(main.locator('button, input, select, textarea, form, img')).toHaveCount(0);
    await expect(main.getByRole('link')).toHaveCount(0);
  });
});

test.describe('isolation between tenants', () => {
  test('each venue shows only its own published menu', async ({ page }) => {
    await page.goto(MENU);
    expect(await page.getByRole('main').innerText()).not.toMatch(/Gulyásleves|Ebéd|Levesek/);
    await page.goto('/e2e-menu-hu/menu');
    expect(await page.getByRole('main').innerText()).not.toMatch(/Tomato|Lunch|Espresso/);
    await expect(page.getByRole('banner').getByRole('link').first()).toHaveText('E2E Csárda');
    await page.goto('/e2e-cafe/menu'); // never published: nothing from another tenant appears
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('The menu is on its way');
    expect(await page.content()).not.toMatch(/Tomato|Gulyásleves|Trattoria|Csárda/);
  });

  test('a client value cannot select another tenant', async ({ request }) => {
    for (const [path, headers] of [
      [`${MENU}?tenant=e2e-menu-hu`, {}],
      [`${MENU}?slug=e2e-menu-hu&tenantId=x`, {}],
      [MENU, { 'x-tenant-slug': 'e2e-menu-hu', cookie: 'tenant=e2e-menu-hu' }],
      [MENU, { 'x-platform-raw-segment': 'e2e-menu-hu' }], // overwritten by the proxy
    ] as const) {
      const raw = await (await request.get(path, { headers })).text();
      expect(raw, path).not.toContain('Gulyásleves');
    }
  });
});

test.describe('public states', () => {
  const notFound = async (page: Page, path: string) => {
    const res = await page.goto(path);
    expect(res?.status(), path).toBe(404);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('This page isn’t available');
    return page.content();
  };

  test('suspended (with a publication), unknown and retired venues are the same not-found page', async ({
    page,
  }) => {
    const pages = [];
    for (const path of [
      '/e2e-paused/menu',
      '/no-such-venue/menu',
      '/e2e-gone/menu',
      '/e2e-paused',
    ]) {
      const html = await notFound(page, path);
      // The slug the visitor typed is echoed in the URL; nothing else about the venue is.
      expect(html).not.toMatch(/E2E Paused Venue|Paused soup|Paused menu|suspend/i);
      pages.push(await page.getByRole('main').innerText());
    }
    expect(new Set(pages).size).toBe(1);
  });

  test('never published: the honest "on its way" state', async ({ page }) => {
    expect((await page.goto('/e2e-cafe/menu'))?.status()).toBe(200);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('The menu is on its way');
  });

  test('a publication without any item: a neutral state, distinct from "not published"', async ({
    page,
  }) => {
    expect((await page.goto('/e2e-sparse/menu'))?.status()).toBe(200);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('No dishes are listed yet');
    await expect(page.getByRole('link', { name: 'Back to home' })).toBeVisible();
    expect(await page.content()).not.toContain('Coming soon'); // no empty menu shell
  });

  test('a stored snapshot the contract does not allow: the generic error state, nothing partial', async ({
    page,
  }) => {
    // The venue itself is fine: only its menu fails, and fails closed.
    expect((await page.goto('/e2e-corrupt'))?.status()).toBe(200);
    const res = await page.goto('/e2e-corrupt/menu');
    expect(res?.status()).toBe(500);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Something went wrong');
    expect(await page.content()).not.toMatch(/Corrupt marker|unexpectedField|Paused soup/);
    // The venue's shell stays: its name and the tabs are still there to navigate away.
    await expect(page.getByRole('banner')).toContainText('E2E Corrupt Venue');
    await expect(page.getByRole('navigation', { name: 'Main' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Back to home' })).toHaveAttribute(
      'href',
      '/e2e-corrupt',
    );
    // Recovery is the visitor's choice: nothing is retried automatically...
    const requests: string[] = [];
    page.on('request', (r) => {
      if (r.url().includes('/e2e-corrupt/menu')) requests.push(r.url());
    });
    await page.waitForTimeout(1_500);
    expect(requests).toEqual([]);
    // ...and "Try again" really asks the server again (F-R1-01), once per press.
    const retry = page.getByRole('button', { name: 'Try again' });
    await retry.focus();
    await expect(retry).toBeFocused();
    const refreshed = page.waitForResponse((r) => r.url().includes('/e2e-corrupt/menu'));
    await page.keyboard.press('Enter');
    await refreshed;
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Something went wrong');
    await page.waitForTimeout(1_000);
    expect(requests).toHaveLength(1);
  });

  test('the venue-level error page (API refusing this visitor) also retries for real', async ({
    browser,
  }) => {
    // A reserved visitor address the shared hash never produces (last octet 255; fixtures.ts),
    // one per project, so exhausting it cannot throttle any other test (G-57).
    const project = ['chromium-desktop', 'chromium-mobile', 'chromium-tablet'].indexOf(
      test.info().project.name,
    );
    const context = await browser.newContext({
      extraHTTPHeaders: { 'x-forwarded-for': `198.18.${String(project + 10)}.255` },
    });
    for (let i = 0; i < 121; i += 1) await context.request.get('/e2e-cafe');
    const page = await context.newPage();
    expect((await page.goto('/e2e-cafe'))?.status()).toBe(500);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Something went wrong');
    const refreshed = page.waitForResponse((r) => r.url().includes('/e2e-cafe'));
    await page.getByRole('button', { name: 'Try again' }).click();
    await refreshed;
    await context.close();
  });
});

test.describe('loading', () => {
  test('the chosen tab shows a pending indicator while the menu page loads', async ({ page }) => {
    await page.goto('/e2e-menu');
    let release: () => void = () => undefined;
    const held = new Promise<void>((r) => {
      release = r;
    });
    await page.route('**/e2e-menu/menu**', async (route) => {
      await held;
      await route.continue();
    });
    const tab = page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Menu' });
    await tab.click();
    await expect(tab.locator('[data-pending]')).toHaveAttribute('data-pending', 'true');
    release();
    await expect(page.getByRole('heading', { level: 2, name: 'Lunch' })).toBeVisible();
    await expect(tab.locator('[data-pending]')).toHaveAttribute('data-pending', 'false');
    await expect(tab).toHaveAttribute('aria-current', 'page');
  });
});

test.describe('responsive layout', () => {
  for (const width of [320, 390, 768, 1280]) {
    test(`${String(width)} px: no horizontal overflow, long names wrap, prices stay visible`, async ({
      browser,
    }) => {
      const context = await browser.newContext({
        viewport: { width, height: 900 },
        extraHTTPHeaders: visitorHeaders(`w${String(width)}`),
      });
      const page = await context.newPage();
      await page.goto(MENU);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow).toBeLessThanOrEqual(0);
      const long = page.getByText(LONG_ITEM_NAME);
      const box = await long.boundingBox();
      expect(box).not.toBeNull();
      expect((box?.x ?? 0) + (box?.width ?? 0)).toBeLessThanOrEqual(width);
      const price = page.getByText('€9.90');
      await price.scrollIntoViewIfNeeded();
      await expect(price).toBeVisible();
      const priceBox = await price.boundingBox();
      expect((priceBox?.x ?? 0) + (priceBox?.width ?? 0)).toBeLessThanOrEqual(width);
      await context.close();
    });
  }

  test('200 % zoom equivalent (640 px CSS at 1280 px): still no horizontal overflow', async ({
    browser,
  }) => {
    const context = await browser.newContext({
      viewport: { width: 640, height: 450 },
      deviceScaleFactor: 2,
      extraHTTPHeaders: visitorHeaders('zoom'),
    });
    const page = await context.newPage();
    await page.goto(MENU);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      ),
    ).toBeLessThanOrEqual(0);
    await context.close();
  });
});

test.describe('keyboard', () => {
  test('tab order on the menu page: skip link, venue, navigation, language; focus always visible', async ({
    page,
  }) => {
    await page.goto(MENU);
    const stops: string[] = [];
    for (let i = 0; i < 12; i += 1) {
      await page.keyboard.press('Tab');
      const stop = await page.evaluate(() => {
        const el = document.activeElement as HTMLElement | null;
        if (el === null || el === document.body) return null;
        const style = getComputedStyle(el);
        return {
          name: (el.getAttribute('aria-label') ?? el.textContent).trim().replace(/\s+/g, ' '),
          outline: style.outlineStyle !== 'none' && parseFloat(style.outlineWidth) >= 2,
        };
      });
      if (stop === null) break;
      expect(stop.outline, `focus indicator on "${stop.name}"`).toBe(true);
      stops.push(stop.name);
    }
    // The menu itself is read-only text: no focus stop inside it (nothing to operate).
    expect(stops).toEqual([
      'Skip to content',
      'E2E Trattoria',
      'Home',
      'Menu',
      'Offers',
      'Info',
      'English',
      'Magyar',
    ]);
  });

  test('the skip link moves focus to the menu content', async ({ page }) => {
    await page.goto(MENU);
    await page.keyboard.press('Tab');
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/#main$/);
    // The next Tab continues after the skipped header: the first stop past the content.
    await page.keyboard.press('Tab');
    // The menu has no focus stop of its own (read-only), so it is the language choice.
    expect(await page.evaluate(() => document.activeElement?.textContent.trim())).toBe('English');
  });
});
