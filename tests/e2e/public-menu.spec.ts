// Phase 5 Runs 1 and 2 — the published menu on the customer Menu tab (Doc 03 §3, §7, §8, §15,
// §16, §20; D-048 – D-051; G-401). The menus were published through the real owner API by
// publish.setup.ts.
import { appendFileSync } from 'node:fs';

import type { Browser, Page } from '@playwright/test';

import { expect, test, visitorHeaders } from './fixtures.js';
import { LONG_ITEM_NAME } from './menu-fixture-data.js';

const MENU = '/e2e-menu/menu';
const plain = (s: string) => s.replace(/[\u00a0\u202f]/g, ' ');
/**
 * Lifts the rendering containment of menu categories (G-423, CSS `content-visibility: auto`) for
 * the test reader. A category far from the viewport is not rendered, and `innerText` then reads
 * it as empty, so text checks (positive and negative) would depend on scroll position. A visitor
 * who scrolls sees every category; so does the reader after this.
 */
const renderAll = (page: Page) =>
  page.evaluate(() => {
    for (const s of Array.from(document.querySelectorAll<HTMLElement>('main .menu-section'))) {
      s.style.contentVisibility = 'visible';
    }
  });
/** The rendered text of the page content, every category included. */
const mainText = async (page: Page) => {
  await renderAll(page);
  return page.getByRole('main').innerText();
};
/** Every dish row's text, with every "Details" disclosure opened first (redesign, D-052). */
const rowsOf = async (page: Page) => {
  await renderAll(page);
  await page.evaluate(() => {
    for (const d of Array.from(document.querySelectorAll('main details'))) {
      (d as HTMLDetailsElement).open = true;
    }
  });
  return (await page.locator('main section > ul > li').allInnerTexts()).map((t) =>
    plain(t).replace(/\s+/g, ' ').trim(),
  );
};

/** Text that the fixture publishes but that must never reach a customer page. */
const NEVER_SHOWN = [
  'ALT-TEXT-MARKER', // alt text is not rendered (no image; D-048.3)
  'media:e2e-soup-photo', // D-048.3
  'Gulyásleves', // another tenant
];
/** Allergen and dietary wording (G-401), case-insensitive, anywhere in the delivered page. */
const G401 = /allerg|\bmilk\b|celery|gluten|vegan|vegetarian|confirmed_absent|may_contain|dietary/i;

const huVisitor = (browser: Browser, label: string) =>
  browser.newContext({ locale: 'hu-HU', extraHTTPHeaders: visitorHeaders(label) });

test.describe('published menu', () => {
  test('renders the published structure, content, prices, flags and options in order', async ({
    page,
  }) => {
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
    expect(await rowsOf(page)).toEqual([
      'Tomato soup Featured New Slow-cooked with basil €6.50 Details Served with toasted ' +
        'bread. A smaller bowl is available. Options (For information only) Size Required · ' +
        'Choose: 1 Small \u2212€0.50 Regular Large · unavailable +€1.50',
      'Bread basket Price on request',
      'Spaghetti al pomodoro Seasonal Fresh tomatoes and olive oil from €12.00 Details ' +
        'Options (For information only) Extras Optional · Choose: up to 2 Parmesan +€1.00 ' +
        'Chili oil',
      'Lasagne €14.50 Currently unavailable',
      `${LONG_ITEM_NAME} €9.90`,
      'Espresso €2.50',
    ]);
    // The description keeps its line break.
    await expect(main.getByText('Served with toasted bread.')).toHaveCSS('white-space', 'pre-line');
    await expect(main.getByText('Nothing is listed in this section yet.')).toHaveCount(1);
    await expect(main.getByRole('region', { name: 'Pasta' })).toBeVisible();
    await expect(main.getByRole('heading', { name: 'Lunch' })).toHaveAttribute('lang', 'en');
    // An English visitor sees no translation notice and no language marks.
    await expect(main.getByText('In English')).toHaveCount(0);
  });

  test('a Hungarian-source forint venue shows its own content and currency', async ({ page }) => {
    await page.goto('/e2e-menu-hu/menu');
    await expect(page.getByRole('heading', { level: 2, name: 'Ebéd' })).toHaveAttribute(
      'lang',
      'hu',
    );
    expect((await rowsOf(page))[0]).toMatch(/Gulyásleves\s+HUF 2,490/);
    // One language only: no menu language choice; an English visitor is told plainly.
    await expect(page.getByRole('form', { name: 'Change menu language' })).toHaveCount(0);
    await expect(
      page.getByText('This menu isn’t available in English. It is shown in its original language.'),
    ).toBeVisible();
  });
});

test.describe('languages (D-051)', () => {
  test('a Hungarian visitor gets the Hungarian text where it exists, the rest marked as English', async ({
    browser,
  }) => {
    const context = await huVisitor(browser, 'hu');
    const page = await context.newPage();
    await page.goto(MENU);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Étlap');
    const main = page.getByRole('main');
    await expect(main.getByRole('heading', { level: 2, name: 'Ebéd' })).toHaveAttribute(
      'lang',
      'hu',
    );
    await expect(main.getByRole('heading', { level: 3, name: 'Előételek' })).toHaveAttribute(
      'lang',
      'hu',
    );
    // Untranslated records stay English, marked by lang and stated on the page.
    await expect(main.getByRole('heading', { level: 3, name: 'Mains' })).toHaveAttribute(
      'lang',
      'en',
    );
    await expect(
      main.getByText('Az étlap egyes részei nincsenek lefordítva magyarra.', { exact: false }),
    ).toBeVisible();
    const rows = await rowsOf(page);
    expect(rows[0]).toBe(
      // The translated record only: its own short description, and no borrowed English one.
      'Paradicsomleves Kiemelt Új Bazsalikommal, lassan főzve 6,50 EUR Részletek ' +
        'Választási lehetőségek (Csak tájékoztatásul) Méret Kötelező · Válasszon: 1 Kicsi ' +
        '\u22120,50 EUR Regular Nagy · nem elérhető +1,50 EUR',
    );
    expect(rows[1]).toBe('Bread basket Angolul Az árról érdeklődjön');
    await expect(main.getByText('Paradicsomleves')).toHaveAttribute('lang', 'hu');
    await expect(main.getByText('Regular')).toHaveAttribute('lang', 'en');
    expect(await page.content()).not.toContain('Served with toasted bread');
    await context.close();
  });

  test('the menu language choice lists only the menu’s languages and switches both ways', async ({
    page,
  }) => {
    await page.goto(MENU);
    const choice = page.getByRole('form', { name: 'Change menu language' });
    await expect(choice.getByRole('button')).toHaveText(['English', 'Magyar']);
    await expect(choice.getByRole('button', { name: 'English' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await choice.getByRole('button', { name: 'Magyar' }).click();
    await expect(page).toHaveURL(/\/e2e-menu\/menu$/);
    await expect(page.getByRole('heading', { level: 2, name: 'Ebéd' })).toBeVisible();
    await expect(
      page.getByRole('form', { name: 'Az étlap nyelvének módosítása' }).getByRole('button', {
        name: 'Magyar',
      }),
    ).toHaveAttribute('aria-pressed', 'true');
    // The same anonymous, session-only choice applies to the whole venue, and to other venues.
    await page.goto('/e2e-menu-hu/menu');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Étlap');
    expect(await mainText(page)).not.toMatch(/Tomato|Paradicsomleves|Lunch/);
    await page.goto(MENU);
    await page
      .getByRole('form', { name: 'Az étlap nyelvének módosítása' })
      .getByRole('button', { name: 'English' })
      .click();
    await expect(page.getByRole('heading', { level: 2, name: 'Lunch' })).toBeVisible();
  });

  test('an unsupported language request is ignored, never echoed or used', async ({ browser }) => {
    const context = await browser.newContext({
      locale: 'de-DE',
      extraHTTPHeaders: { ...visitorHeaders('de'), 'accept-language': 'de-DE,fr;q=0.8' },
    });
    const page = await context.newPage();
    await page.goto(`${MENU}?lang=de&locale=hu`);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Menu');
    await expect(page.getByRole('heading', { level: 2, name: 'Lunch' })).toBeVisible();
    expect(await page.content()).not.toMatch(/lang="de"|lang="fr"/);
    await context.close();
  });
});

test.describe('section navigation', () => {
  test('lists the sections in order and jumps to them by keyboard, marking the current one', async ({
    page,
  }) => {
    await page.goto(MENU);
    const nav = page.getByRole('navigation', { name: 'Menu sections' });
    await expect(nav).toBeVisible();
    const links = nav.getByRole('link');
    const names = await links.allTextContents();
    // Menus lead their group; categories are chips; subcategories are headings, not chips
    // (redesign, D-052), at every width.
    expect(names).toEqual(['Lunch', 'Starters', 'Mains', 'Desserts', 'Drinks', 'Coffee']);
    // Before scrolling, the first category is the one being read.
    await expect(nav.getByRole('link', { name: 'Starters' })).toHaveAttribute(
      'aria-current',
      'location',
    );
    const coffee = nav.getByRole('link', { name: 'Coffee' });
    await coffee.focus();
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/#menu-2-category-1$/);
    await expect(page.getByRole('heading', { level: 3, name: 'Coffee' })).toBeInViewport();
    await expect(coffee).toHaveAttribute('aria-current', 'location');
  });

  test('reading a subcategory marks its category chip (D-052 DR-6, OD-R3-7)', async ({ page }) => {
    // A short window (the strip stays sticky above 30 rem), so the page can scroll that far.
    await page.setViewportSize({ width: page.viewportSize()?.width ?? 1280, height: 560 });
    await page.goto(MENU);
    const nav = page.getByRole('navigation', { name: 'Menu sections' });
    // Subcategories have no chip of their own.
    await expect(nav.getByRole('link', { name: 'Pasta' })).toHaveCount(0);
    // Bring the "Pasta" subcategory (under "Mains") to the top of the reading area.
    await page.evaluate(() => {
      const pasta = document.getElementById('menu-1-category-2-1');
      if (pasta === null) throw new Error('no Pasta section');
      window.scrollTo(0, pasta.getBoundingClientRect().top + window.scrollY - 40);
    });
    // The subcategory really is at the reading line (top 30 % of the window), not at the end.
    const top = await page.evaluate(
      () => document.getElementById('menu-1-category-2-1')?.getBoundingClientRect().top ?? -1,
    );
    expect(top).toBeGreaterThanOrEqual(0);
    expect(top).toBeLessThanOrEqual(560 * 0.3);
    await expect(nav.getByRole('link', { name: 'Mains' })).toHaveAttribute(
      'aria-current',
      'location',
    );
    await expect(nav.getByRole('link', { name: 'Starters' })).not.toHaveAttribute(
      'aria-current',
      'location',
    );
  });

  test('a single-section menu has no section navigation', async ({ page }) => {
    await page.goto('/e2e-menu-hu/menu');
    await expect(page.getByRole('navigation', { name: 'Menu sections' })).toHaveCount(0);
  });
});

test.describe('Home and Menu agree (G-420)', () => {
  test('a published venue’s Home says so and links straight to the menu', async ({ page }) => {
    await page.goto('/e2e-menu');
    await expect(page.getByText('The menu is published here.', { exact: false })).toBeVisible();
    await expect(page.getByText('will appear here as soon as', { exact: false })).toHaveCount(0);
    // The hero's call to action (a second "View the menu" link leads the Featured section).
    await page.getByRole('main').getByRole('link', { name: 'View the menu' }).first().click();
    await expect(page).toHaveURL('/e2e-menu/menu');
    await expect(page.getByRole('heading', { level: 2, name: 'Lunch' })).toBeVisible();
  });

  test('an unpublished venue’s Home keeps the honest "will appear" intro, with no menu link', async ({
    page,
  }) => {
    await page.goto('/e2e-cafe');
    await expect(
      page.getByText('The menu, offers and venue details will appear here', { exact: false }),
    ).toBeVisible();
    await expect(page.getByRole('link', { name: 'View the menu' })).toHaveCount(0);
  });

  test('when the menu cannot be confirmed, Home claims neither, and still works', async ({
    page,
  }) => {
    for (const slug of ['e2e-corrupt', 'e2e-sparse']) {
      expect((await page.goto(`/${slug}`))?.status()).toBe(200);
      await expect(page.getByText('Explore the venue’s pages below.')).toBeVisible();
      await expect(page.getByRole('link', { name: 'View the menu' })).toHaveCount(0);
    }
  });
});

test.describe('public field boundary (D-048, G-401)', () => {
  for (const [path, locale] of [
    [MENU, 'en'],
    [MENU, 'hu'],
    ['/e2e-menu', 'en'],
    ['/e2e-menu-hu/menu', 'en'],
  ] as const) {
    test(`${path} (${locale}): the delivered HTML carries no forbidden field or value`, async ({
      request,
    }) => {
      const res = await request.get(path, { headers: { 'accept-language': locale } });
      expect(res.status()).toBe(200);
      // The raw response includes the serialized React payload, not only the visible text.
      const raw = await res.text();
      for (const marker of NEVER_SHOWN.filter(
        (m) => !(path.includes('-hu') && m === 'Gulyásleves'),
      )) {
        expect(raw, marker).not.toContain(marker);
      }
      expect(raw).not.toMatch(G401);
      expect(raw).not.toMatch(
        /"(sequence|fingerprint|mediaRef|altText|tenantId|accountId|actor\w*|state)"/,
      );
      expect(raw).not.toMatch(/\bdraft\b|\breviewed\b/);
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

  test('items offer nothing to order, select or filter; no image is shown', async ({ page }) => {
    await page.goto(MENU);
    const content = page.locator('main section[aria-labelledby]');
    await expect(content.locator('button, input, select, textarea, form, a, img')).toHaveCount(0);
    await expect(page.getByRole('main').locator('img')).toHaveCount(0);
    // The only controls in the page body: the section links and the language choice.
    const forms = page.getByRole('main').locator('form');
    await expect(forms).toHaveCount(1);
    await expect(forms).toHaveAttribute('action', '/platform/locale');
  });
});

test.describe('isolation between tenants', () => {
  test('each venue shows only its own published menu', async ({ page }) => {
    await page.goto(MENU);
    expect(await mainText(page)).not.toMatch(/Gulyásleves|Ebéd|Levesek/);
    await page.goto('/e2e-menu-hu/menu');
    expect(await mainText(page)).not.toMatch(/Tomato|Lunch|Espresso/);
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
      pages.push(await mainText(page));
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
  test('tab order on the menu page: skip link, venue, tabs, menu language, sections, language; focus always visible', async ({
    page,
  }) => {
    await page.goto(MENU);
    const stops: string[] = [];
    for (let i = 0; i < 30; i += 1) {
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
      if (stops.filter((x) => x === stop.name).length > 1) break; // focus wrapped around
    }
    // Redesign (D-052): the header's language menu, then the menu's own language choice, the
    // section chips, and one "Details" disclosure per dish that has a description or options.
    // Dishes without details are not focus stops (nothing to operate).
    expect(stops.slice(0, 15)).toEqual([
      'Skip to content',
      'E2E Trattoria',
      'Home',
      'Menu',
      'Offers',
      'Info',
      'Language: EN',
      'English',
      'Magyar',
      'Lunch',
      'Starters',
      'Mains',
      'Desserts',
      'Drinks',
      'Coffee',
    ]);
    expect(stops.slice(15, 17).map((s) => s.split('Featured')[0]?.split('Seasonal')[0])).toEqual([
      'Tomato soup',
      'Spaghetti al pomodoro',
    ]);
    expect(stops.slice(15, 17).every((s) => s.endsWith('Details'))).toBe(true);
  });

  test('the skip link moves focus to the menu content', async ({ page }) => {
    await page.goto(MENU);
    await page.keyboard.press('Tab');
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/#main$/);
    // The next Tab continues after the skipped header: the menu's own first control, its
    // language choice (inside the main content).
    await page.keyboard.press('Tab');
    expect(
      await page.evaluate(() => ({
        text: document.activeElement?.textContent.trim(),
        inMain: document.querySelector('main')?.contains(document.activeElement) ?? false,
      })),
    ).toEqual({ text: 'English', inMain: true });
  });
});

test.describe('large menu (performance observation, Run 2 §7)', () => {
  // e2e-large: 4 menus × 10 categories × 50 items (2,000), each with three options; stored by the
  // seed as a valid snapshot (apps/api/test/db/e2e-seed.ts). Functional checks always run;
  // timings are written only when MENU_PAGE_MEASUREMENTS_FILE is set (local, never asserted).
  test('renders every item, without layout shift or horizontal overflow', async ({ browser }) => {
    const context = await browser.newContext({
      locale: 'hu-HU',
      extraHTTPHeaders: visitorHeaders('large'),
    });
    const page = await context.newPage();
    await page.addInitScript(() => {
      const w = window as unknown as { __cls: number };
      w.__cls = 0;
      new PerformanceObserver((list) => {
        for (const e of list.getEntries() as (PerformanceEntry & {
          value: number;
          hadRecentInput: boolean;
        })[]) {
          if (!e.hadRecentInput) w.__cls += e.value;
        }
      }).observe({ type: 'layout-shift', buffered: true });
    });
    const res = await page.goto('/e2e-large/menu', { waitUntil: 'load' });
    expect(res?.status()).toBe(200);
    const bytes = (await res?.body())?.length ?? 0;
    await expect(page.locator('main li.dish')).toHaveCount(2_000);
    await expect(page.locator('main li.mod')).toHaveCount(6_000);
    // Options sit in closed disclosures: present for every dish, laid out only when opened.
    await expect(page.locator('main details[open]')).toHaveCount(0);
    await expect(
      page.getByRole('navigation', { name: 'Az étlap részei' }).getByRole('link'),
    ).toHaveCount(44);
    const metrics = await page.evaluate(() => {
      const n = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming;
      return {
        ttfbMs: Math.round(n.responseStart),
        domContentLoadedMs: Math.round(n.domContentLoadedEventEnd),
        nodes: document.getElementsByTagName('*').length,
        overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        cls: (window as unknown as { __cls: number }).__cls,
      };
    });
    expect(metrics.overflow).toBeLessThanOrEqual(0);
    expect(metrics.cls).toBeLessThan(0.1);
    const file = process.env.MENU_PAGE_MEASUREMENTS_FILE;
    if (file !== undefined && file !== '') {
      appendFileSync(
        file,
        `${JSON.stringify({ project: test.info().project.name, bytes, ...metrics })}\n`,
      );
    }
    await context.close();
  });
});

test.describe('dish details (redesign, D-052)', () => {
  test('closed by default; opened and closed by keyboard; options are never selectable', async ({
    page,
  }) => {
    await page.goto(MENU);
    const soup = page.locator('main li.dish').filter({ hasText: 'Tomato soup' });
    const summary = soup.locator('summary');
    await expect(soup.locator('details')).not.toHaveAttribute('open');
    await expect(soup.getByText('Served with toasted bread.')).toBeHidden();
    await summary.focus();
    await page.keyboard.press('Enter');
    await expect(soup.locator('details')).toHaveAttribute('open');
    await expect(soup.getByText('Served with toasted bread.')).toBeVisible();
    await expect(soup.getByText('For information only', { exact: false })).toBeVisible();
    await expect(soup.locator('input, select, button, [role="checkbox"], form')).toHaveCount(0);
    await page.keyboard.press('Space');
    await expect(soup.locator('details')).not.toHaveAttribute('open');
    // A dish without a description or options has no disclosure at all.
    const bread = page.locator('main li.dish').filter({ hasText: 'Bread basket' });
    await expect(bread.locator('details, summary')).toHaveCount(0);
  });
});
