// The Run 1 menu view and its rendering (Phase 5 Run 1; Doc 03 §7, §16, §20; D-048; G-401,
// G-415): an allowlist of rendered fields, source-locale text only, a correct heading order and
// landmarks, honest availability and price wording, and fail-closed integrity.
import type { PublicMenu } from '@platform/contracts';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import { MENU } from '../../test/public-menu-fixture';
import { formatMinorPrice } from '../i18n/format';
import { MESSAGES } from '../i18n/messages';
import type { Locale } from '../i18n/messages';
import { MenuIntegrityError, toMenuView } from './menu-view';
import { PublishedMenu, priceText } from './published-menu';

type Item = PublicMenu['menus'][number]['categories'][number]['items'][number];
const t = (name: string, locale: 'en' | 'hu' = 'en') => ({
  locale,
  state: 'reviewed' as const,
  name,
});
const it_ = (name: string, extra: Partial<Item> = {}, hu?: string): Item => ({
  texts: [
    {
      ...t(name),
      shortDescription: 'SHORT-DESCRIPTION-MARKER',
      description: 'LONG-DESCRIPTION-MARKER',
      altText: 'ALT-TEXT-MARKER',
    },
    ...(hu === undefined
      ? []
      : [{ ...t(hu, 'hu'), shortDescription: null, description: null, altText: null }]),
  ],
  price: { presentation: 'fixed', amountMinor: 1250 },
  availability: 'available',
  flags: { featured: true, new: true, seasonal: true },
  modifierGroups: [
    {
      texts: [t('OPTION-GROUP-MARKER')],
      required: false,
      minSelect: 0,
      maxSelect: 1,
      options: [{ texts: [t('OPTION-MARKER')], priceDeltaMinor: 100, availability: 'available' }],
    },
  ],
  ...extra,
});

/** Two menus; nested categories; every price form; a translation; an empty section. */
const RICH: PublicMenu = {
  schemaVersion: 1,
  currency: 'EUR',
  sourceLocale: 'en',
  menus: [
    {
      texts: [t('Lunch'), t('Ebéd', 'hu')],
      categories: [
        {
          texts: [t('Starters')],
          items: [
            it_('Tomato soup', {}, 'Paradicsomleves'),
            it_('Bread basket', {
              price: { presentation: 'price_on_request', amountMinor: null },
            }),
          ],
          subcategories: [],
        },
        {
          texts: [t('Mains')],
          items: [],
          subcategories: [
            {
              texts: [t('Pasta')],
              items: [
                it_('Spaghetti', { price: { presentation: 'from', amountMinor: 1200 } }),
                it_('Lasagne', { availability: 'unavailable' }),
              ],
            },
            { texts: [t('Seasonal')], items: [] },
          ],
        },
      ],
    },
    { texts: [t('Drinks')], categories: [] },
  ],
};

const render = (menu: PublicMenu, locale: Locale = 'en') =>
  renderToStaticMarkup(
    createElement(PublishedMenu, {
      view: toMenuView(menu),
      title: MESSAGES[locale].nav.menu,
      messages: MESSAGES[locale],
      locale,
    }),
  );
// Intl uses no-break and narrow no-break spaces; compare with ordinary spaces.
const plain = (s: string) => s.replace(/[\u00a0\u202f]/g, ' ');

describe('toMenuView', () => {
  it('keeps the published order and hierarchy, with names only from the source locale', () => {
    const view = toMenuView(RICH);
    expect(view.lang).toBe('en');
    expect(view.itemCount).toBe(4);
    expect(view.menus.map((m) => m.name)).toEqual(['Lunch', 'Drinks']);
    expect(view.menus[0]?.categories.map((c) => c.name)).toEqual(['Starters', 'Mains']);
    expect(view.menus[0]?.categories[1]?.subsections.map((s) => s.name)).toEqual([
      'Pasta',
      'Seasonal',
    ]);
    expect(view.menus[0]?.categories[0]?.items.map((i) => i.name)).toEqual([
      'Tomato soup',
      'Bread basket',
    ]);
  });

  it('carries exactly the Run 1 fields: no description, alt text, flags or options', () => {
    const view = toMenuView(RICH);
    const first = view.menus[0]?.categories[0]?.items[0];
    expect(first).toEqual({
      name: 'Tomato soup',
      price: { kind: 'fixed', amountMinor: 1250 },
      available: true,
    });
    const serialized = JSON.stringify(view);
    for (const marker of ['DESCRIPTION', 'ALT-TEXT', 'OPTION', 'featured', 'seasonal', 'texts']) {
      expect(serialized).not.toContain(marker);
    }
  });

  it('maps every price form and availability exactly', () => {
    const items = toMenuView(RICH).menus[0]?.categories.flatMap((c) => [
      ...c.items,
      ...c.subsections.flatMap((s) => s.items),
    ]);
    expect(items?.map((i) => [i.name, i.price, i.available])).toEqual([
      ['Tomato soup', { kind: 'fixed', amountMinor: 1250 }, true],
      ['Bread basket', { kind: 'on_request' }, true],
      ['Spaghetti', { kind: 'from', amountMinor: 1200 }, true],
      ['Lasagne', { kind: 'fixed', amountMinor: 1250 }, false],
    ]);
  });

  it('uses a Hungarian source locale when that is the published source (no fallback)', () => {
    const hu: PublicMenu = {
      ...RICH,
      sourceLocale: 'hu',
      menus: [
        {
          texts: [t('Lunch'), t('Ebéd', 'hu')],
          categories: [
            { texts: [t('Levesek', 'hu')], items: [it_('X', {}, 'Gulyás')], subcategories: [] },
          ],
        },
      ],
    };
    const view = toMenuView(hu);
    expect(view.lang).toBe('hu');
    expect(view.menus[0]?.name).toBe('Ebéd');
    expect(view.menus[0]?.categories[0]?.items[0]?.name).toBe('Gulyás');
  });

  it('section ids come from position only', () => {
    const view = toMenuView(RICH);
    expect(view.menus.map((m) => m.id)).toEqual(['menu-1', 'menu-2']);
    expect(view.menus[0]?.categories[1]?.id).toBe('menu-1-category-2');
    expect(view.menus[0]?.categories[1]?.subsections[1]?.id).toBe('menu-1-category-2-2');
  });

  it('counts zero items for an empty publication', () => {
    expect(toMenuView({ ...RICH, menus: [] }).itemCount).toBe(0);
    expect(toMenuView({ ...RICH, menus: [{ texts: [t('Soon')], categories: [] }] }).itemCount).toBe(
      0,
    );
  });

  it('fails closed on a record without its source-locale text', () => {
    const missing: PublicMenu = { ...RICH, sourceLocale: 'hu' }; // "Starters" has no hu text
    expect(() => toMenuView(missing)).toThrow(MenuIntegrityError);
  });

  it('fails closed on a fixed or "from" price without an amount', () => {
    for (const presentation of ['fixed', 'from'] as const) {
      const bad = structuredClone(MENU);
      const item = bad.menus[0]?.categories[0]?.items[0];
      if (item !== undefined) item.price = { presentation, amountMinor: null };
      expect(() => toMenuView(bad)).toThrow(MenuIntegrityError);
    }
  });
});

describe('PublishedMenu rendering', () => {
  it('has one main landmark and a heading order with no skipped level', () => {
    const html = render(RICH);
    expect(html.match(/<main/g)).toHaveLength(1);
    expect(html).toContain('id="main"');
    const levels = [...html.matchAll(/<h([1-6])/g)].map((m) => Number(m[1]));
    expect(levels).toEqual([1, 2, 3, 3, 4, 4, 2]);
    for (let i = 1; i < levels.length; i += 1) {
      expect((levels[i] ?? 0) - (levels[i - 1] ?? 0)).toBeLessThanOrEqual(1);
    }
  });

  it('labels every section by its heading', () => {
    const html = render(RICH);
    const sections = [...html.matchAll(/<section id="([^"]+)" aria-labelledby="([^"]+)"/g)];
    expect(sections).toHaveLength(6); // 2 menus, 2 categories, 2 subcategories
    for (const [, id, label] of sections) {
      expect(label).toBe(`${id ?? ''}-heading`);
      expect(html).toContain(`id="${label ?? ''}"`);
    }
  });

  it('marks tenant text with the source locale, and interface text stays the visitor’s', () => {
    const html = render(RICH, 'hu');
    expect(html).toContain(
      '<h1 class="text-3xl leading-tight font-semibold tracking-tight">Étlap</h1>',
    );
    expect(html).toMatch(/<h2[^>]*lang="en"[^>]*>Lunch<\/h2>/);
    expect(html).toMatch(/<span lang="en"[^>]*>Tomato soup<\/span>/);
    expect(html).toContain(MESSAGES.hu.menu.unavailable);
    expect(html).not.toContain('Paradicsomleves'); // no translation chosen in Run 1
    expect(html).not.toContain('Ebéd');
  });

  it('states availability and prices in words, never by colour alone', () => {
    const html = plain(render(RICH));
    expect(html.match(/Currently unavailable/g)).toHaveLength(1);
    expect(html).toContain(plain(formatMinorPrice('en', 1250, 'EUR')));
    expect(html).toContain(plain(`from ${formatMinorPrice('en', 1200, 'EUR')}`));
    expect(html).toContain('Price on request');
  });

  it('shows a neutral note for an empty section or menu, and none for a section with items', () => {
    const html = render(RICH);
    // "Seasonal" (empty subcategory) and "Drinks" (no category); "Mains" has a non-empty child.
    expect(html.match(new RegExp(MESSAGES.en.menu.emptySection, 'g'))).toHaveLength(2);
  });

  it('renders none of the Run 2 fields and no allergen or dietary wording', () => {
    const html = render(RICH);
    for (const marker of ['DESCRIPTION', 'ALT-TEXT', 'OPTION', '<img', 'allergen', 'vegan']) {
      expect(html.toLowerCase()).not.toContain(marker.toLowerCase());
    }
    expect(html).not.toMatch(/featured|seasonal-badge|<button|<form|<input/i);
  });

  it('renders hostile tenant text as text, never as markup', () => {
    const hostile = structuredClone(MENU);
    const item = hostile.menus[0]?.categories[0]?.items[0]?.texts[0];
    if (item !== undefined) item.name = '<img src=x onerror=alert(1)>';
    const html = render(hostile);
    expect(html).not.toContain('<img');
    expect(html).toContain('&lt;img src=x onerror=alert(1)&gt;');
  });
});

describe('priceText', () => {
  it.each([
    ['en', 'EUR', 905, '€9.05'],
    ['en', 'EUR', 0, '€0.00'],
    ['hu', 'HUF', 249000, '2490 Ft'],
    ['hu', 'EUR', 1, '0,01 EUR'],
  ] as const)('%s %s %i', (locale, currency, amountMinor, expected) => {
    const s = priceText({ kind: 'fixed', amountMinor }, { currency }, MESSAGES[locale], locale);
    expect(plain(s)).toBe(expected);
  });

  it('prefixes a "from" price with the localized word', () => {
    expect(
      priceText({ kind: 'from', amountMinor: 1200 }, { currency: 'EUR' }, MESSAGES.hu, 'hu'),
    ).toBe(`kezdő ár: ${formatMinorPrice('hu', 1200, 'EUR')}`);
  });
});
