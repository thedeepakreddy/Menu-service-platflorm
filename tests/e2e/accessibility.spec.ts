// Accessibility gate (Phase 3 M3.6; Doc 01 §15, Doc 03 §16; D-040 O-8; P3-12): axe finds no
// WCAG 2.2 A/AA violation on any customer page in either language, the keyboard order is
// meaningful (skip link, venue, navigation, content, language: the same on every screen size,
// although the tab bar sits at the bottom on phones), and every focus stop is visibly marked.
import AxeBuilder from '@axe-core/playwright';

import { expect, test, visitorHeaders } from './fixtures.js';

const WCAG_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];
const PAGES = [
  ['platform root', '/'],
  ['tenant home', '/e2e-cafe'],
  ['menu', '/e2e-cafe/menu'],
  // Phase 5 Run 1: published menus and the empty-publication state.
  ['published menu', '/e2e-menu/menu'],
  ['hungarian-source menu', '/e2e-menu-hu/menu'],
  ['empty publication', '/e2e-sparse/menu'],
  // Phase 5 Run 2: Home of a published venue (G-420) and its menu's error-free states.
  ['published home', '/e2e-menu'],
  ['offers', '/e2e-cafe/offers'],
  ['info', '/e2e-cafe/info'],
  ['long name', '/e2e-long'],
  ['hostile name', '/e2e-markup'],
  ['not found', '/no-such-venue'],
] as const;

test('self-check: axe reports violations when they exist (the gate is not vacuous)', async ({
  page,
  baseURL,
}) => {
  // A static page with known violations, served on the app's own origin but outside React. An
  // earlier version injected them into a live page; React hydration could remove them first,
  // so the check was racy (3 of 75 local runs, and one CI run, reported nothing). This version is
  // deterministic and still proves the exact axe configuration used below reports violations.
  await page.route(`${baseURL ?? ''}/__axe-self-check`, (route) =>
    route.fulfill({
      contentType: 'text/html; charset=utf-8',
      body:
        '<!doctype html><html lang="en"><head><title>Axe self-check</title></head><body>' +
        '<main><h1>Self-check</h1>' +
        '<img src="data:image/gif;base64,R0lGODlhAQABAAAAACw="><a href="/x"></a>' +
        '<button type="button"></button></main></body></html>',
    }),
  );
  await page.goto('/__axe-self-check');
  const ids = (await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze()).violations.map(
    (v) => v.id,
  );
  expect(ids).toEqual(expect.arrayContaining(['image-alt', 'link-name', 'button-name']));
});

for (const locale of ['en-GB', 'hu-HU'] as const) {
  test.describe(`axe, ${locale}`, () => {
    for (const [name, path] of PAGES) {
      test(`${name} has no WCAG 2.2 AA violations`, async ({ browser }) => {
        const context = await browser.newContext({
          locale,
          extraHTTPHeaders: visitorHeaders(`${locale}-${name}`),
          viewport: test.info().project.use.viewport ?? null,
        });
        const page = await context.newPage();
        await page.goto(path);
        await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
        const results = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze();
        const summary = results.violations.map(
          (v) =>
            `${v.id} (${v.impact ?? '?'}): ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`,
        );
        expect(summary).toEqual([]);
        await context.close();
      });
    }
  });
}

test.describe('axe, error state (API unavailable)', () => {
  for (const [locale, heading] of [
    ['en-GB', 'Something went wrong'],
    ['hu-HU', 'Valami hiba történt'],
  ] as const) {
    test(`${locale}: the error page has no WCAG 2.2 AA violations and its own title`, async ({
      browser,
    }) => {
      // One visitor exhausts its API budget (120/min, D-037), so its next page is the error
      // state: a real, deterministic way to reach error.tsx without touching the API process.
      const context = await browser.newContext({
        locale,
        extraHTTPHeaders: visitorHeaders(`error-${locale}`),
        viewport: test.info().project.use.viewport ?? null,
      });
      for (let i = 0; i < 121; i += 1) await context.request.get('/e2e-cafe');
      const page = await context.newPage();
      const res = await page.goto('/e2e-cafe');
      expect(res?.status()).toBe(500);
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(heading);
      await expect(page).toHaveTitle(heading);
      const results = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze();
      expect(results.violations.map((v) => v.id)).toEqual([]);
      await context.close();
    });
  }
});

test.describe('keyboard (WCAG 2.1.1, 2.4.3, 2.4.7)', () => {
  test('tab order is skip link, venue, navigation, language, content; every stop shows focus', async ({
    page,
  }) => {
    await page.goto('/e2e-cafe');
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
    expect(stops).toEqual([
      'Skip to content',
      'E2E Cafe',
      'Home',
      'Menu',
      'Offers',
      'Info',
      // Redesign (D-052): the language control sits in the header, before the content.
      'Language: EN',
      'MenuThe menu is on its way',
      'OffersNo offers right now',
      'InfoVenue details coming soon',
    ]);
  });

  test('the empty-state action is reachable and operable by keyboard', async ({ page }) => {
    await page.goto('/e2e-cafe/offers');
    const back = page.getByRole('link', { name: 'Back to home' });
    await back.focus();
    await expect(back).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL('/e2e-cafe');
  });
});

test.describe('reduced motion (WCAG 2.3.3; P3-12)', () => {
  test('transitions are effectively removed when the visitor prefers reduced motion', async ({
    page,
  }) => {
    const duration = async () =>
      page
        .getByRole('navigation', { name: 'Main' })
        .locator('a span')
        .first()
        .evaluate((el) => parseFloat(getComputedStyle(el).transitionDuration));
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.goto('/e2e-cafe');
    expect(await duration()).toBeGreaterThanOrEqual(0.1);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    expect(await duration()).toBeLessThan(0.001);
  });
});
