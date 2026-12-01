// Phase 5 Run 3 — final hardening of the customer experience (Run 3 specification §3, §6, §8;
// test matrix §A, §B, §D, §E, §F). These extend the Run 1, Run 2 and redesign suites; none of
// them replaces or weakens an existing test. Real browser, built web app, built API, real
// PostgreSQL; menus published by the seed project (publish.setup.ts) or stored by the e2e seed.
import type { Page } from '@playwright/test';

import { expect, test, visitorHeaders } from './fixtures.js';

/** Absolute URL on the web app (Playwright's request API keeps encoded paths as given). */
const web = (baseURL: string | undefined, path: string) => `${baseURL ?? ''}${path}`;

/** Every customer page and state the public experience has (Runs 1 – 3, redesign). */
const PAGES = [
  ['home, published', '/e2e-menu'],
  ['menu, published', '/e2e-menu/menu'],
  ['offers', '/e2e-menu/offers'],
  ['info', '/e2e-menu/info'],
  ['home, not published', '/e2e-cafe'],
  ['menu, not published', '/e2e-cafe/menu'],
  ['menu, empty publication', '/e2e-sparse/menu'],
  ['menu, hungarian source', '/e2e-menu-hu/menu'],
  ['menu, content limits', '/e2e-extremes/menu'],
  ['home, long name', '/e2e-long'],
  ['menu, error state', '/e2e-corrupt/menu'],
  ['not found', '/no-such-venue'],
  ['platform root', '/'],
] as const;

const WIDTHS = [320, 390, 768, 1024, 1280, 1440] as const;

/** Opens every "Details" disclosure, so hidden content is measured too. */
const openAll = (page: Page) =>
  page.evaluate(() => {
    for (const d of Array.from(document.querySelectorAll('main details'))) {
      (d as HTMLDetailsElement).open = true;
    }
  });

const overflowOf = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

test.describe('responsive regression (matrix B.5, B.9; Doc 03 §16)', () => {
  test('no horizontal overflow on any page or state at 320 – 1440 px, with details open', async ({
    page,
  }) => {
    test.setTimeout(180_000);
    for (const width of WIDTHS) {
      await page.setViewportSize({ width, height: 900 });
      for (const [name, path] of PAGES) {
        await page.goto(path);
        await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
        await openAll(page);
        expect(await overflowOf(page), `${name} at ${String(width)} px`).toBeLessThanOrEqual(0);
      }
    }
  });

  test('the venue tabs and the language menu stay inside the viewport at every width', async ({
    page,
  }) => {
    for (const width of WIDTHS) {
      await page.setViewportSize({ width, height: 900 });
      for (const path of ['/e2e-menu/menu', '/e2e-long']) {
        await page.goto(path);
        const nav = page.getByRole('navigation', { name: 'Main' });
        for (const link of await nav.getByRole('link').all()) {
          const box = await link.boundingBox();
          expect(box, `${path} ${String(width)}`).not.toBeNull();
          expect(box?.x ?? -1).toBeGreaterThanOrEqual(0);
          expect((box?.x ?? 0) + (box?.width ?? Infinity)).toBeLessThanOrEqual(width);
        }
        const language = page.locator('header summary');
        if ((await language.count()) > 0) {
          const box = await language.boundingBox();
          expect(
            (box?.x ?? 0) + (box?.width ?? Infinity),
            `${path} ${String(width)}`,
          ).toBeLessThanOrEqual(width);
        }
      }
    }
  });

  test('content at the limits reflows at 320 px: nothing clipped, every option listed', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 320, height: 800 });
    const res = await page.goto('/e2e-extremes/menu');
    expect(res?.status()).toBe(200);
    await openAll(page);
    // Lift the category containment (G-423) so `innerText` reads every category.
    await page.evaluate(() => {
      for (const s of Array.from(document.querySelectorAll<HTMLElement>('main .menu-section'))) {
        s.style.contentVisibility = 'visible';
      }
    });
    await expect(page.locator('main li.mod')).toHaveCount(30);
    // The largest whole-forint price and differences are shown exactly (HUF is whole forints,
    // D-407), in the visitor's interface locale; the menu text stays Hungarian.
    const text = (await page.locator('main').innerText()).replace(/[\u00a0\u202f]/g, ' ');
    expect(text).toContain('HUF 999,999');
    expect(text).toContain('+HUF 99,999');
    expect(text).toContain('\u2212HUF 99,999');
    expect(await overflowOf(page)).toBeLessThanOrEqual(0);
    // No dish text is cut off: every name, lead and description box fits its content.
    const clipped = await page.evaluate(() =>
      Array.from(
        document.querySelectorAll<HTMLElement>(
          'main .dish-name, main .dish-name-off, main .dish-lead, main .dish-description, main .mod-name',
        ),
      )
        .filter((el) => el.scrollWidth > el.clientWidth + 1)
        .map((el) => el.className),
    );
    expect(clipped).toEqual([]);
  });
});

test.describe('text spacing (WCAG 1.4.12)', () => {
  test('the WCAG text-spacing override loses no content and adds no overflow', async ({
    browser,
  }) => {
    // The override plays the visitor's own style sheet; the page's CSP must not block it here.
    const context = await browser.newContext({
      bypassCSP: true,
      extraHTTPHeaders: visitorHeaders('spacing'),
    });
    const page = await context.newPage();
    const spacing =
      '* { line-height: 1.5 !important; letter-spacing: 0.12em !important; ' +
      'word-spacing: 0.16em !important; } p { margin-bottom: 2em !important; }';
    for (const width of [320, 1280]) {
      await page.setViewportSize({ width, height: 900 });
      for (const path of ['/e2e-menu', '/e2e-menu/menu', '/e2e-menu/offers', '/no-such-venue']) {
        await page.goto(path);
        await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
        await page.addStyleTag({ content: spacing });
        await openAll(page);
        expect(await overflowOf(page), `${path} ${String(width)}`).toBeLessThanOrEqual(0);
        // Inside the page content nothing is clipped (the header's venue name may truncate by
        // design, DR-3; the full name is the page's own heading or title).
        const clipped = await page.evaluate(() =>
          Array.from(document.querySelectorAll<HTMLElement>('main *'))
            .filter((el) => {
              const style = getComputedStyle(el);
              const hides = style.overflowX !== 'visible' || style.textOverflow === 'ellipsis';
              const scrolls = el.tagName === 'UL' && style.overflowX === 'auto';
              return hides && !scrolls && el.scrollWidth > el.clientWidth + 1;
            })
            .map((el) => `${el.tagName}.${el.className}`),
        );
        expect(clipped, `${path} ${String(width)}`).toEqual([]);
      }
    }
    await context.close();
  });
});

test.describe('target size (WCAG 2.5.8)', () => {
  test('every control is at least 24 × 24 CSS px, except links inside running text', async ({
    page,
  }) => {
    for (const width of [390, 1280]) {
      await page.setViewportSize({ width, height: 900 });
      for (const [name, path] of PAGES) {
        await page.goto(path);
        await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
        const small = await page.evaluate(() =>
          Array.from(
            document.querySelectorAll<HTMLElement>('a[href], button, summary, input, select'),
          )
            .filter((el) => {
              const r = el.getBoundingClientRect();
              if (r.width === 0 && r.height === 0) return false; // not rendered (closed menu)
              if (el.classList.contains('sr-only')) return false;
              const inline = getComputedStyle(el).display === 'inline';
              return !inline && (r.width < 24 || r.height < 24);
            })
            .map((el) => `${el.tagName} "${el.textContent.trim().slice(0, 30)}"`),
        );
        expect(small, `${name} at ${String(width)} px`).toEqual([]);
      }
    }
  });
});

test.describe('focus not obscured (WCAG 2.4.11)', () => {
  /**
   * True when the focused element is entirely hidden behind the sticky section strip: at its
   * centre and at four points just inside its corners, the topmost element belongs to the strip.
   */
  const hiddenBehindStrip = (page: Page) =>
    page.evaluate(() => {
      const el = document.activeElement;
      const strip = document.querySelector('nav[aria-label="Menu sections"]');
      if (!(el instanceof HTMLElement) || strip === null || strip.contains(el)) return false;
      const r = el.getBoundingClientRect();
      const points = [
        [r.left + r.width / 2, r.top + r.height / 2],
        [r.left + 2, r.top + 2],
        [r.right - 2, r.top + 2],
        [r.left + 2, r.bottom - 2],
        [r.right - 2, r.bottom - 2],
      ] as const;
      return points.every(([x, y]) => {
        const hit = document.elementFromPoint(x, y);
        return hit !== null && strip.contains(hit);
      });
    });

  for (const [direction, key] of [
    ['forwards', 'Tab'],
    ['backwards', 'Shift+Tab'],
  ] as const) {
    test(`moving ${direction} through the menu, no focus stop hides under the sticky strip`, async ({
      page,
    }) => {
      // The 240-dish menu, so the strip is stuck for most of the walk.
      await page.setViewportSize({ width: 390, height: 640 });
      await page.goto('/e2e-medium/menu');
      await expect(page.getByRole('navigation', { name: 'Menu sections' })).toBeVisible();
      if (key === 'Shift+Tab') {
        // Start at the last dish and walk up the page.
        await page.locator('main summary').last().focus();
      }
      const obscured: string[] = [];
      let stuck = 0;
      for (let i = 0; i < 40; i += 1) {
        await page.keyboard.press(key);
        stuck += (await page.evaluate(() => {
          const strip = document.querySelector('nav[aria-label="Menu sections"]');
          return strip !== null && strip.getBoundingClientRect().top <= 1 && window.scrollY > 0;
        }))
          ? 1
          : 0;
        if (await hiddenBehindStrip(page)) {
          obscured.push(
            await page.evaluate(() => (document.activeElement?.textContent ?? '').slice(0, 40)),
          );
        }
      }
      // The walk really happened under a stuck strip (the check is not vacuous).
      expect(stuck).toBeGreaterThanOrEqual(15);
      expect(obscured).toEqual([]);
    });
  }
});

test.describe('accessibility tree structure (matrix B.7; WCAG 1.3.1, 2.4.6, 3.1.2)', () => {
  /** Heading levels in document order, from the accessibility tree. */
  const levels = (page: Page) =>
    page.evaluate(() =>
      Array.from(document.querySelectorAll('h1, h2, h3, h4, h5, h6')).map((h) =>
        Number(h.tagName.slice(1)),
      ),
    );

  for (const [name, path] of PAGES.filter(([, p]) => p !== '/')) {
    test(`${name}: one banner, main and footer; one h1; no skipped heading level`, async ({
      page,
    }) => {
      await page.goto(path);
      await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
      await expect(page.getByRole('main')).toHaveCount(1);
      const found = await levels(page);
      expect(found[0], path).toBe(1);
      found.slice(1).forEach((level, i) => {
        expect(level - (found[i] ?? 0), `${path} heading ${String(i + 1)}`).toBeLessThanOrEqual(1);
      });
      if (name !== 'not found') {
        await expect(page.getByRole('banner')).toHaveCount(1);
        await expect(page.getByRole('contentinfo')).toHaveCount(1);
      }
    });
  }

  test('the menu exposes its structure: tabs, sections, regions, lists and language', async ({
    page,
  }) => {
    await page.goto('/e2e-menu/menu');
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(
      page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Menu' }),
    ).toHaveAttribute('aria-current', 'page');
    const sections = page.getByRole('navigation', { name: 'Menu sections' });
    await expect(sections.getByRole('link', { name: 'Starters' })).toHaveAttribute(
      'aria-current',
      'location',
    );
    await expect(page.getByRole('main').getByRole('region', { name: 'Lunch' })).toBeVisible();
    await expect(page.getByRole('main').getByRole('region', { name: 'Starters' })).toBeVisible();
    // Dishes are list items; the disclosure is a real, named, collapsed control.
    const soup = page.getByRole('main').getByRole('listitem').filter({ hasText: 'Tomato soup' });
    await expect(soup.getByRole('group')).toHaveCount(1);
    expect(await soup.locator('summary').evaluate((s) => s.parentElement?.tagName)).toBe('DETAILS');
    const snapshot = await page.getByRole('navigation', { name: 'Menu sections' }).ariaSnapshot();
    expect(snapshot).toContain('- link "Starters"');
    expect(snapshot).toContain('- list');
  });

  test('text inside a closed "Details" disclosure is still in the page and findable', async ({
    page,
  }) => {
    await page.goto('/e2e-menu/menu');
    const soup = page.locator('main li.dish').filter({ hasText: 'Tomato soup' });
    await expect(soup.locator('details')).not.toHaveAttribute('open');
    // Chromium's scripted find searches the closed disclosure's text. (Whether the browser's own
    // find bar also opens the disclosure cannot be driven from a test; recorded as manual.)
    const found = await page.evaluate(() =>
      (window as unknown as { find: (s: string) => boolean }).find('Served with toasted bread'),
    );
    expect(found).toBe(true);
  });

  test('a Hungarian visitor gets lang="hu" on the page and lang="en" on English-only records', async ({
    browser,
  }) => {
    const context = await browser.newContext({
      locale: 'hu-HU',
      extraHTTPHeaders: visitorHeaders('hu-tree'),
    });
    const page = await context.newPage();
    await page.goto('/e2e-menu/menu');
    await expect(page.locator('html')).toHaveAttribute('lang', 'hu');
    const english = page.locator('main [lang="en"]');
    expect(await english.count()).toBeGreaterThan(0);
    for (const el of await english.all()) expect((await el.textContent())?.trim()).not.toBe('');
    await context.close();
  });
});

test.describe('leakage on every page and state (matrix F.4, F.5, F.13, F.14)', () => {
  /**
   * Contract field names that must never reach the browser, not even in the React payload, where
   * keys appear JSON-escaped (`\"key\":`), so the optional backslashes matter.
   */
  const CONTRACT_KEYS =
    /\\?"(amountMinor|priceDeltaMinor|modifierGroups|minSelect|maxSelect|availability|presentation|sourceLocale|schemaVersion|texts|shortDescription|altText|mediaRef|allergens?|sequence|fingerprint|tenantId|accountId|state)\\?":/;
  const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;
  const G401 =
    /allerg|\bmilk\b|celery|gluten|vegan|vegetarian|confirmed_absent|may_contain|dietary/i;
  const DIAGNOSTICS = /node_modules|\bat [\w.<>]+ \(|stack|ECONNREFUSED|ZodError|Unexpected token/;

  for (const locale of ['en', 'hu'] as const) {
    test(`${locale}: no contract field, identifier, allergen word or diagnostic in any response`, async ({
      request,
      baseURL,
    }) => {
      for (const [name, path] of PAGES) {
        const res = await request.get(web(baseURL, path), {
          headers: { 'accept-language': locale },
        });
        const raw = await res.text();
        expect(raw, `${name}: contract key`).not.toMatch(CONTRACT_KEYS);
        expect(raw, `${name}: identifier`).not.toMatch(UUID);
        expect(raw, `${name}: G-401`).not.toMatch(G401);
        expect(raw, `${name}: diagnostics`).not.toMatch(DIAGNOSTICS);
        expect(raw, `${name}: other tenant`).not.toMatch(/E2E (Bistro|Closed|Retired)/);
        expect(raw, `${name}: alt text or media`).not.toMatch(/ALT-TEXT-MARKER|media:e2e/);
      }
    });
  }

  test('the client component receives only section ids, names, levels and languages', async ({
    request,
  }) => {
    const raw = await (await request.get('/e2e-menu/menu')).text();
    // The navigation's props are serialized into the React payload as escaped JSON. There is
    // exactly one `entries` list, and each entry has exactly these four keys: no dish, price,
    // option or record identity.
    const lists = [...raw.matchAll(/\\"entries\\":(\[.*?\])\}/g)].map(
      (m) => JSON.parse((m[1] ?? '').replaceAll('\\"', '"')) as Record<string, unknown>[],
    );
    expect(lists).toHaveLength(1);
    expect(lists[0]).toHaveLength(8);
    for (const entry of lists[0] ?? []) {
      expect(Object.keys(entry).sort()).toEqual(['id', 'lang', 'level', 'name']);
    }
  });
});

test.describe('indistinguishable tenant states on every tab (matrix F.11; O-1, D-027)', () => {
  for (const tab of ['', '/menu', '/offers', '/info']) {
    test(`unknown, suspended (also with a publication) and retired: identical${tab || ' home'}`, async ({
      request,
      baseURL,
    }) => {
      const VOLATILE = new Set([
        'date',
        'x-request-id',
        'content-length',
        'content-security-policy',
      ]);
      const raw = async (slug: string) => {
        const path = `/${slug}${tab}`;
        const res = await request.get(web(baseURL, path), { maxRedirects: 0 });
        const headers = res.headers();
        const nonce = /'nonce-([^']+)'/.exec(headers['content-security-policy'] ?? '')?.[1] ?? '';
        const body = (await res.text()).replaceAll(nonce, 'NONCE').replaceAll(slug, 'SLUG');
        const kept = Object.entries(headers)
          .filter(([name]) => !VOLATILE.has(name))
          .map(([name, value]) => [name, value.replaceAll(nonce, 'NONCE').replaceAll(slug, 'SLUG')])
          .sort(([a = ''], [b = '']) => a.localeCompare(b));
        return { status: res.status(), headers: kept, body };
      };
      const unknown = await raw('no-such-venue');
      expect(unknown.status).toBe(404);
      for (const slug of ['e2e-closed', 'e2e-paused', 'e2e-gone']) {
        expect(await raw(slug), slug).toEqual(unknown);
      }
    });
  }

  test('trailing and doubled slashes never reach another tenant or a different page', async ({
    request,
    baseURL,
  }) => {
    for (const path of ['/e2e-menu/', '/e2e-menu/menu/', '//e2e-menu', '/e2e-menu//menu']) {
      const res = await request.get(web(baseURL, path), { maxRedirects: 0 });
      const status = res.status();
      if (status >= 300 && status < 400) {
        // A redirect may only normalize to the same venue's canonical path, on this origin.
        const location = res.headers().location ?? '';
        expect(location, path).toMatch(/^(\/|http:\/\/localhost:\d+\/)e2e-menu(\/menu)?$/);
      } else {
        expect([200, 404], path).toContain(status);
        if (status === 200) expect(await res.text()).toContain('E2E Trattoria');
      }
    }
  });
});

test.describe('error and not-found responses (matrix A.8, E.1, E.3)', () => {
  test('the error state and the not-found page are private, never stored and noindex', async ({
    request,
  }) => {
    for (const [path, status] of [
      ['/e2e-corrupt/menu', 500],
      ['/no-such-venue', 404],
      ['/e2e-menu', 200],
      ['/', 200],
    ] as const) {
      const res = await request.get(path);
      expect(res.status(), path).toBe(status);
      expect(res.headers()['cache-control'], path).toMatch(/private/);
      expect(res.headers()['cache-control'], path).toMatch(/no-store/);
      expect(res.headers()['x-robots-tag'], path).toBe('noindex, nofollow');
    }
  });

  test('no sitemap, robots file, structured data or invented description is published', async ({
    request,
  }) => {
    for (const path of ['/sitemap.xml', '/robots.txt']) {
      expect((await request.get(path)).status(), path).toBe(404);
    }
    for (const path of ['/e2e-menu', '/e2e-menu/menu', '/e2e-menu/info']) {
      const raw = await (await request.get(path)).text();
      expect(raw, path).not.toContain('application/ld+json');
      expect(raw, path).not.toMatch(/<meta name="description"/);
    }
  });
});

test.describe('request budget per page (G-419; matrix D.2, D.3; no limit changed)', () => {
  /** A reserved address the shared hash never produces (last octet 255), one per project. */
  const reserved = (block: number) => {
    const project = ['chromium-desktop', 'chromium-mobile', 'chromium-tablet'].indexOf(
      test.info().project.name,
    );
    return { 'x-forwarded-for': `198.18.${String(block + project)}.255` };
  };

  test('a Menu view costs two public calls: 60 views, then refused', async ({
    request,
    baseURL,
  }) => {
    const headers = reserved(30);
    const statuses: number[] = [];
    for (let i = 0; i < 62; i += 1) {
      statuses.push((await request.get(web(baseURL, '/e2e-menu/menu'), { headers })).status());
    }
    expect(statuses.slice(0, 60).every((s) => s === 200)).toBe(true);
    expect(statuses.slice(60)).toEqual([500, 500]);
  });

  test('an Info view costs one public call: 120 views, then refused', async ({
    request,
    baseURL,
  }) => {
    const headers = reserved(40);
    const statuses: number[] = [];
    for (let i = 0; i < 121; i += 1) {
      statuses.push((await request.get(web(baseURL, '/e2e-menu/info'), { headers })).status());
    }
    expect(statuses.slice(0, 120).every((s) => s === 200)).toBe(true);
    expect(statuses.at(-1)).toBe(500);
  });

  test('the language switch itself costs no public call', async ({ request, baseURL }) => {
    const headers = reserved(50);
    for (let i = 0; i < 59; i += 1) {
      expect((await request.get(web(baseURL, '/e2e-menu/menu'), { headers })).status()).toBe(200);
    }
    // 118 calls used. The switch is a POST answered by a redirect, without asking the API.
    const switched = await request.post(web(baseURL, '/platform/locale'), {
      headers: { ...headers, origin: baseURL ?? '' },
      form: { locale: 'hu', return: '/e2e-menu/menu' },
      maxRedirects: 0,
    });
    expect(switched.status()).toBe(303);
    // So the 60th view (calls 119 and 120) still succeeds, and the 61st is refused.
    expect((await request.get(web(baseURL, '/e2e-menu/menu'), { headers })).status()).toBe(200);
    expect((await request.get(web(baseURL, '/e2e-menu/menu'), { headers })).status()).toBe(500);
  });
});
