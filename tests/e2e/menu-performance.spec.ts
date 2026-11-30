// Phase 5 Run 3 — menu page performance (G-423; Run 3 specification §5.2; test matrix C.2 – C.5).
//
// Functional checks always run and are asserted: every dish rendered, no horizontal overflow,
// layout shift below 0.1, section jumps land on their section, and dishes stay findable and
// reachable by keyboard. Timings are observations, never asserted (they depend on the machine;
// G-22): they are measured only when MENU_PAGE_MEASUREMENTS_FILE is set, on the Pixel 7 profile,
// MENU_PAGE_MEASUREMENT_RUNS times (default 3) per menu size and CPU rate, and appended to that
// file as JSON lines. Instruments: Navigation Timing, CDP `Performance.getMetrics` and
// `Emulation.setCPUThrottlingRate`, a layout-shift observer and a click-to-next-frame probe.
import { appendFileSync } from 'node:fs';

import AxeBuilder from '@axe-core/playwright';
import type { Browser, Page } from '@playwright/test';

import { expect, test, visitorHeaders } from './fixtures.js';

const CASES = [
  { name: 'small', path: '/e2e-menu/menu', dishes: 6 },
  { name: 'medium', path: '/e2e-medium/menu', dishes: 240 },
  { name: 'large', path: '/e2e-large/menu', dishes: 2_000 },
] as const;

/** Counts layout shifts not caused by input, from the very start of the page. */
async function observeShifts(page: Page) {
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
}

const shifts = (page: Page) => page.evaluate(() => (window as unknown as { __cls: number }).__cls);

/** Time from a click to the next rendered frame, in the page's own clock. */
const clickToFrame = (page: Page, selector: string, index: 'first' | 'last') =>
  page.evaluate(
    async ([sel, which]) => {
      const all = document.querySelectorAll<HTMLElement>(sel);
      const el = which === 'last' ? all[all.length - 1] : all[0];
      if (el === undefined) throw new Error(`no element for ${sel}`);
      const t0 = performance.now();
      el.click();
      await new Promise<void>((resolve) => {
        requestAnimationFrame(() => {
          setTimeout(resolve, 0);
        });
      });
      return Math.round(performance.now() - t0);
    },
    [selector, index] as const,
  );

async function scrollThrough(page: Page, steps: number) {
  for (let i = 0; i < steps; i += 1) {
    await page.mouse.wheel(0, 900);
    await page.waitForTimeout(30);
  }
}

test.describe('menu page performance, functional (G-423)', () => {
  for (const c of CASES.filter((x) => x.name !== 'small')) {
    test(`${c.name} menu: every dish, no overflow, no layout shift while loading or scrolling`, async ({
      browser,
    }) => {
      const context = await browser.newContext({
        extraHTTPHeaders: visitorHeaders(`perf-${c.name}`),
        viewport: test.info().project.use.viewport ?? null,
      });
      const page = await context.newPage();
      await observeShifts(page);
      expect((await page.goto(c.path, { waitUntil: 'load' }))?.status()).toBe(200);
      await expect(page.locator('main li.dish')).toHaveCount(c.dishes);
      await scrollThrough(page, 15);
      expect(await shifts(page)).toBeLessThan(0.1);
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
        ),
      ).toBeLessThanOrEqual(0);
      await context.close();
    });
  }

  test('a section jump lands on its section, and its dishes are rendered and reachable', async ({
    page,
  }) => {
    await page.goto('/e2e-large/menu');
    const strip = page.getByRole('navigation', { name: 'Menu sections' });
    const last = strip.getByRole('link').last();
    const target = (await last.getAttribute('href')) ?? '';
    await last.click();
    await expect(page).toHaveURL(new RegExp(`${target}$`));
    const section = page.locator(target);
    const heading = section.getByRole('heading').first();
    await expect(heading).toBeInViewport();
    // The heading sits below the sticky strip, not under it.
    const stripBox = await strip.boundingBox();
    const headingBox = await heading.boundingBox();
    expect(headingBox?.y ?? -1).toBeGreaterThanOrEqual(
      (stripBox?.y ?? 0) + (stripBox?.height ?? 0) - 1,
    );
    // The last dish of the page opens by keyboard, wherever it is.
    const summary = page.locator('main summary').last();
    await summary.focus();
    await expect(summary).toBeInViewport();
    await page.keyboard.press('Enter');
    await expect(page.locator('main details').last()).toHaveAttribute('open');
    await expect(page.locator('main li.dish').last().locator('li.mod').first()).toBeVisible();
  });

  test('dishes far down the page are in the accessibility tree and findable as text', async ({
    page,
  }) => {
    await page.goto('/e2e-large/menu');
    // Chromium's own find-in-page (window.find) reaches a dish at the very end of the page.
    expect(
      await page.evaluate(() =>
        (window as unknown as { find: (s: string) => boolean }).find('Item 4.10.50'),
      ),
    ).toBe(true);
    await expect(
      page.getByRole('main').getByRole('heading', { name: 'Category 10' }).last(),
    ).toHaveCount(1);
    await expect(page.getByRole('main').getByText('Item 4.10.49', { exact: true })).toHaveCount(1);
  });
});

test.describe('rendering containment stays safe (G-423 fix, Run 3)', () => {
  test('contained sections never clip a focus ring, and only categories are contained', async ({
    page,
  }) => {
    await page.goto('/e2e-menu/menu');
    // A focused control draws its ring outside its box: 3 px outline at a 3 px offset (the
    // `:focus-visible` base rule in globals.css), so a contained ancestor must allow 6 px.
    const RING = 6;
    const found = await page.evaluate(() =>
      Array.from(document.querySelectorAll<HTMLElement>('main *'))
        .filter((el) => getComputedStyle(el).contentVisibility !== 'visible')
        .map((el) => ({
          tag: el.tagName,
          labelled: el.getAttribute('aria-labelledby') ?? '',
          margin: parseFloat(getComputedStyle(el).overflowClipMargin) || 0,
        })),
    );
    // Exactly the four category sections of the fixture are contained.
    expect(found.map((f) => f.labelled)).toEqual([
      'menu-1-category-1-heading',
      'menu-1-category-2-heading',
      'menu-1-category-3-heading',
      'menu-2-category-1-heading',
    ]);
    for (const f of found) {
      expect(f.tag).toBe('SECTION');
      expect(f.margin, f.labelled).toBeGreaterThanOrEqual(RING);
    }
  });

  test('the medium menu has no WCAG 2.2 AA violation with containment in place', async ({
    page,
  }) => {
    await page.goto('/e2e-medium/menu');
    const result = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
      .analyze();
    expect(result.violations.map((v) => v.id)).toEqual([]);
  });
});

test.describe('menu page performance, measured (G-423; observation only)', () => {
  const file = process.env.MENU_PAGE_MEASUREMENTS_FILE ?? '';
  const runs = Number(process.env.MENU_PAGE_MEASUREMENT_RUNS ?? '3');
  const variant = process.env.MENU_PAGE_VARIANT ?? 'current';

  async function measure(browser: Browser, path: string, cpu: number, label: string) {
    const context = await browser.newContext({
      ...test.info().project.use,
      extraHTTPHeaders: visitorHeaders(label),
    });
    const page = await context.newPage();
    const cdp = await context.newCDPSession(page);
    await cdp.send('Performance.enable');
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: cpu });
    await observeShifts(page);
    const res = await page.goto(path, { waitUntil: 'load' });
    const bytes = (await res?.body())?.length ?? 0;
    const nav = await page.evaluate(() => {
      const n = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming;
      return {
        ttfbMs: Math.round(n.responseStart),
        dclMs: Math.round(n.domContentLoadedEventEnd),
        loadMs: Math.round(n.loadEventEnd),
        nodes: document.getElementsByTagName('*').length,
      };
    });
    const { metrics } = await cdp.send('Performance.getMetrics');
    const metric = (name: string) => metrics.find((m) => m.name === name)?.value ?? 0;
    const jumpMs = await clickToFrame(page, 'nav[aria-label] li a[href^="#"]', 'last');
    const openMs = await clickToFrame(page, 'main summary', 'last');
    await scrollThrough(page, 10);
    const row = {
      variant,
      project: test.info().project.name,
      path,
      cpu,
      bytes,
      ...nav,
      layoutMs: Math.round(metric('LayoutDuration') * 1000),
      styleMs: Math.round(metric('RecalcStyleDuration') * 1000),
      scriptMs: Math.round(metric('ScriptDuration') * 1000),
      heapMB: Math.round((metric('JSHeapUsedSize') / 1_048_576) * 10) / 10,
      jumpMs,
      openMs,
      cls: Math.round((await shifts(page)) * 1000) / 1000,
    };
    await context.close();
    return row;
  }

  test('small, medium and large menus at 1× and 4× CPU', async ({ browser }, info) => {
    // Always exercises the instruments once (small menu, 1×), so they cannot rot unnoticed.
    const smoke = await measure(browser, CASES[0].path, 1, 'perf-smoke');
    expect(smoke.nodes).toBeGreaterThan(100);
    expect(smoke.cls).toBeLessThan(0.1);
    if (file === '' || info.project.name !== 'chromium-mobile') return;
    test.setTimeout(600_000);
    for (const c of CASES) {
      for (const cpu of [1, 4]) {
        for (let run = 0; run < runs; run += 1) {
          const row = await measure(
            browser,
            c.path,
            cpu,
            `perf-${c.name}-${String(cpu)}-${String(run)}`,
          );
          appendFileSync(file, `${JSON.stringify({ case: c.name, run, ...row })}\n`);
        }
      }
    }
  });
});
