// The customer menu view and its rendering (Phase 5 Runs 1 and 2; Doc 03 §7, §8, §15, §16;
// D-048, D-050, D-051; G-401, G-415): an allowlist of rendered fields, one text record per record
// (never mixed locales), transparent missing translations, a correct heading order and
// landmarks, honest availability, flags, prices and option rules, and fail-closed integrity.
import type { PublicMenu } from '@platform/contracts';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import { MENU } from '../../test/public-menu-fixture';
import { formatMinorPrice } from '../i18n/format';
import { MESSAGES } from '../i18n/messages';
import type { Locale } from '../i18n/messages';
import { MenuIntegrityError, navEntries, toMenuView } from './menu-view';
import { deltaText, priceText, PublishedMenu, selectionRule } from './published-menu';

type Item = PublicMenu['menus'][number]['categories'][number]['items'][number];
type ItemText = Item['texts'][number];
const t = (name: string, locale: 'en' | 'hu' = 'en') => ({
  locale,
  state: 'reviewed' as const,
  name,
});
const itext = (name: string, locale: 'en' | 'hu', extra: Partial<ItemText> = {}): ItemText => ({
  ...t(name, locale),
  shortDescription: null,
  description: null,
  altText: null,
  ...extra,
});
const NO_FLAGS = { featured: false, new: false, seasonal: false };
const item = (name: string, extra: Partial<Item> = {}, hu?: Partial<ItemText> & { name: string }) =>
  ({
    texts: [
      itext(name, 'en', {
        shortDescription: `${name} short`,
        description: `${name} description\nsecond line`,
        altText: 'ALT-TEXT-MARKER',
      }),
      ...(hu === undefined ? [] : [itext(hu.name, 'hu', hu)]),
    ],
    price: { presentation: 'fixed', amountMinor: 1250 },
    availability: 'available',
    flags: NO_FLAGS,
    modifierGroups: [],
    ...extra,
  }) satisfies Item;

/**
 * Two menus; nested categories; every price form; flags; a group with signed deltas and an
 * unavailable option; a full Hungarian translation of some records and none of others.
 */
const RICH: PublicMenu = {
  schemaVersion: 1,
  currency: 'EUR',
  sourceLocale: 'en',
  menus: [
    {
      texts: [t('Lunch'), t('Ebéd', 'hu')],
      categories: [
        {
          texts: [t('Starters'), t('Előételek', 'hu')],
          items: [
            item(
              'Tomato soup',
              {
                flags: { featured: true, new: false, seasonal: true },
                modifierGroups: [
                  {
                    texts: [t('Size'), t('Méret', 'hu')],
                    required: true,
                    minSelect: 1,
                    maxSelect: 1,
                    options: [
                      {
                        texts: [t('Small'), t('Kicsi', 'hu')],
                        priceDeltaMinor: -50,
                        availability: 'available',
                      },
                      { texts: [t('Regular')], priceDeltaMinor: 0, availability: 'available' },
                      {
                        texts: [t('Large'), t('Nagy', 'hu')],
                        priceDeltaMinor: 150,
                        availability: 'unavailable',
                      },
                    ],
                  },
                ],
              },
              { name: 'Paradicsomleves', shortDescription: 'Rövid leírás', description: null },
            ),
            item('Bread basket', {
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
              texts: [t('Pasta'), t('Tészták', 'hu')],
              items: [
                item('Spaghetti', { price: { presentation: 'from', amountMinor: 1200 } }),
                item('Lasagne', { availability: 'unavailable', flags: { ...NO_FLAGS, new: true } }),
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

const render = (menu: PublicMenu, locale: Locale = 'en', languageSwitch = false) =>
  renderToStaticMarkup(
    createElement(PublishedMenu, {
      view: toMenuView(menu, locale),
      title: MESSAGES[locale].nav.menu,
      messages: MESSAGES[locale],
      locale,
      languageSwitch,
    }),
  );
// Intl uses no-break and narrow no-break spaces; compare with ordinary spaces.
const plain = (s: string) => s.replace(/[\u00a0\u202f]/g, ' ');

describe('toMenuView: structure and fields', () => {
  it('keeps the published order and hierarchy', () => {
    const view = toMenuView(RICH, 'en');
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

  it('carries exactly the allowed item fields: no alt text, state, media or allergen data', () => {
    const view = toMenuView(RICH, 'en');
    const soup = view.menus[0]?.categories[0]?.items[0];
    expect(Object.keys(soup ?? {}).sort()).toEqual([
      'available',
      'description',
      'flags',
      'groups',
      'lang',
      'name',
      'price',
      'shortDescription',
      'translated',
    ]);
    const serialized = JSON.stringify(view);
    for (const marker of ['ALT-TEXT', 'altText', 'state', 'reviewed', 'allergen', 'mediaRef']) {
      expect(serialized).not.toContain(marker);
    }
  });

  it('maps every price form, availability and flag exactly', () => {
    const items = toMenuView(RICH, 'en').menus[0]?.categories.flatMap((c) => [
      ...c.items,
      ...c.subsections.flatMap((s) => s.items),
    ]);
    expect(items?.map((i) => [i.name, i.price, i.available, i.flags])).toEqual([
      ['Tomato soup', { kind: 'fixed', amountMinor: 1250 }, true, ['featured', 'seasonal']],
      ['Bread basket', { kind: 'on_request' }, true, []],
      ['Spaghetti', { kind: 'from', amountMinor: 1200 }, true, []],
      ['Lasagne', { kind: 'fixed', amountMinor: 1250 }, false, ['new']],
    ]);
  });

  it('maps modifier groups and options with their rules, deltas and availability', () => {
    const soup = toMenuView(RICH, 'en').menus[0]?.categories[0]?.items[0];
    expect(soup?.groups).toEqual([
      {
        lang: 'en',
        translated: true,
        name: 'Size',
        required: true,
        minSelect: 1,
        maxSelect: 1,
        options: [
          { lang: 'en', translated: true, name: 'Small', priceDeltaMinor: -50, available: true },
          { lang: 'en', translated: true, name: 'Regular', priceDeltaMinor: 0, available: true },
          { lang: 'en', translated: true, name: 'Large', priceDeltaMinor: 150, available: false },
        ],
      },
    ]);
  });

  it('treats empty or blank descriptions as absent', () => {
    const bare = structuredClone(MENU);
    const text = bare.menus[0]?.categories[0]?.items[0]?.texts[0];
    if (text !== undefined) {
      text.shortDescription = '   ';
      text.description = '';
    }
    const i = toMenuView(bare, 'en').menus[0]?.categories[0]?.items[0];
    expect([i?.shortDescription, i?.description]).toEqual([null, null]);
  });

  it('never uses alt text as a description, even when there is no description', () => {
    const bare = structuredClone(MENU);
    const text = bare.menus[0]?.categories[0]?.items[0]?.texts[0];
    if (text !== undefined) {
      text.altText = 'ALT-ONLY-MARKER';
      text.description = null;
      text.shortDescription = null;
    }
    const view = toMenuView(bare, 'en');
    expect(view.menus[0]?.categories[0]?.items[0]?.description).toBeNull();
    expect(JSON.stringify(view)).not.toContain('ALT-ONLY-MARKER');
    expect(render(bare)).not.toContain('ALT-ONLY-MARKER');
  });

  it('section ids come from position only', () => {
    const view = toMenuView(RICH, 'en');
    expect(view.menus.map((m) => m.id)).toEqual(['menu-1', 'menu-2']);
    expect(view.menus[0]?.categories[1]?.id).toBe('menu-1-category-2');
    expect(view.menus[0]?.categories[1]?.subsections[1]?.id).toBe('menu-1-category-2-2');
  });

  it('counts zero items for an empty publication', () => {
    expect(toMenuView({ ...RICH, menus: [] }, 'en').itemCount).toBe(0);
    expect(
      toMenuView({ ...RICH, menus: [{ texts: [t('Soon')], categories: [] }] }, 'en').itemCount,
    ).toBe(0);
  });
});

describe('toMenuView: languages (D-051)', () => {
  it('lists only the languages the menu contains, in platform order', () => {
    expect(toMenuView(RICH, 'en').locales).toEqual(['en', 'hu']);
    expect(toMenuView(MENU, 'en').locales).toEqual(['en']);
  });

  it('shows the visitor’s language where translated, and the source text marked elsewhere', () => {
    const view = toMenuView(RICH, 'hu');
    expect(view.contentLocale).toBe('hu');
    expect([view.menus[0]?.name, view.menus[0]?.lang, view.menus[0]?.translated]).toEqual([
      'Ebéd',
      'hu',
      true,
    ]);
    const mains = view.menus[0]?.categories[1];
    expect([mains?.name, mains?.lang, mains?.translated]).toEqual(['Mains', 'en', false]);
    const soup = view.menus[0]?.categories[0]?.items[0];
    expect([soup?.name, soup?.lang, soup?.translated]).toEqual(['Paradicsomleves', 'hu', true]);
    // Untranslated records: Mains, Seasonal, Drinks, Regular, Bread basket, Spaghetti, Lasagne.
    expect(view.untranslatedCount).toBe(7);
  });

  it('never mixes locales within a record (a missing translated description is not borrowed)', () => {
    const soup = toMenuView(RICH, 'hu').menus[0]?.categories[0]?.items[0];
    expect(soup?.shortDescription).toBe('Rövid leírás');
    expect(soup?.description).toBeNull(); // the hu record has none; the en one is NOT used
    const bread = toMenuView(RICH, 'hu').menus[0]?.categories[0]?.items[1];
    expect([bread?.name, bread?.shortDescription, bread?.lang]).toEqual([
      'Bread basket',
      'Bread basket short',
      'en',
    ]);
  });

  it('a language the menu does not contain falls to the source language, wholly', () => {
    const view = toMenuView(MENU, 'hu');
    expect(view.contentLocale).toBe('en');
    expect(view.untranslatedCount).toBe(0);
    expect(view.menus[0]?.translated).toBe(true);
  });

  it('uses a Hungarian source locale when that is the published source', () => {
    const huSource: PublicMenu = {
      ...RICH,
      sourceLocale: 'hu',
      menus: [
        {
          texts: [t('Lunch'), t('Ebéd', 'hu')],
          categories: [
            {
              texts: [t('Levesek', 'hu')],
              items: [item('X', {}, { name: 'Gulyás' })],
              subcategories: [],
            },
          ],
        },
      ],
    };
    const view = toMenuView(huSource, 'en');
    expect(view.contentLocale).toBe('en');
    expect(view.menus[0]?.name).toBe('Lunch');
    expect([view.menus[0]?.categories[0]?.name, view.menus[0]?.categories[0]?.lang]).toEqual([
      'Levesek',
      'hu',
    ]);
    expect(toMenuView(huSource, 'hu').menus[0]?.categories[0]?.items[0]?.name).toBe('Gulyás');
  });

  it('fails closed on a record without its source-locale text', () => {
    const missing: PublicMenu = { ...RICH, sourceLocale: 'hu' }; // "Mains" has no hu text
    expect(() => toMenuView(missing, 'en')).toThrow(MenuIntegrityError);
  });

  it('fails closed on a fixed or "from" price without an amount', () => {
    for (const presentation of ['fixed', 'from'] as const) {
      const bad = structuredClone(MENU);
      const i = bad.menus[0]?.categories[0]?.items[0];
      if (i !== undefined) i.price = { presentation, amountMinor: null };
      expect(() => toMenuView(bad, 'en')).toThrow(MenuIntegrityError);
    }
  });

  it('fails closed on an amount the currency cannot have, instead of rounding it (F-R3-2)', () => {
    // A forint menu: every amount a whole forint (D-407 minorStep 100), so it is shown.
    const huf = structuredClone(RICH);
    huf.currency = 'HUF';
    const items = huf.menus.flatMap((m) =>
      m.categories.flatMap((c) => [...c.items, ...c.subcategories.flatMap((s) => s.items)]),
    );
    for (const i of items) {
      if (i.price.amountMinor !== null) i.price.amountMinor *= 100;
      for (const g of i.modifierGroups) for (const o of g.options) o.priceDeltaMinor *= 100;
    }
    expect(() => toMenuView(huf, 'en')).not.toThrow();
    // One fillér too many on a price, or on an option's difference: the menu is not shown.
    const price = structuredClone(huf);
    const priced = price.menus[0]?.categories[0]?.items.find((i) => i.price.amountMinor !== null);
    if (priced?.price.amountMinor != null) priced.price.amountMinor += 50;
    expect(() => toMenuView(price, 'en')).toThrow(MenuIntegrityError);
    const delta = structuredClone(huf);
    const option = delta.menus
      .flatMap((m) => m.categories.flatMap((c) => c.items))
      .flatMap((i) => i.modifierGroups.flatMap((g) => g.options))[0];
    expect(option).toBeDefined();
    if (option !== undefined) option.priceDeltaMinor -= 1;
    expect(() => toMenuView(delta, 'en')).toThrow(MenuIntegrityError);
  });
});

describe('navEntries', () => {
  it('lists menus (when several), categories and subcategories in order, with languages', () => {
    expect(navEntries(toMenuView(RICH, 'hu')).map((e) => [e.id, e.name, e.lang, e.level])).toEqual([
      ['menu-1', 'Ebéd', 'hu', 1],
      ['menu-1-category-1', 'Előételek', 'hu', 2],
      ['menu-1-category-2', 'Mains', 'en', 2],
      ['menu-1-category-2-1', 'Tészták', 'hu', 3],
      ['menu-1-category-2-2', 'Seasonal', 'en', 3],
      ['menu-2', 'Drinks', 'en', 1],
    ]);
  });

  it('is empty when there are fewer than two sections', () => {
    expect(navEntries(toMenuView(MENU, 'en'))).toEqual([]);
  });

  it('omits the menu level when there is a single menu', () => {
    const one = { ...RICH, menus: RICH.menus.slice(0, 1) };
    expect(navEntries(toMenuView(one, 'en')).map((e) => e.level)).toEqual([2, 2, 3, 3]);
  });
});

describe('PublishedMenu rendering', () => {
  it('has one main landmark and a heading order with no skipped level', () => {
    const html = render(RICH);
    expect(html.match(/<main/g)).toHaveLength(1);
    expect(html).toContain('id="main"');
    const levels = [...html.matchAll(/<h([1-6])/g)].map((m) => Number(m[1]));
    expect(levels).toEqual([1, 2, 3, 3, 4, 4, 2]);
  });

  it('labels every section by its heading, and the section navigation by its purpose', () => {
    const html = render(RICH);
    const sections = [...html.matchAll(/<section id="([^"]+)" aria-labelledby="([^"]+)"/g)];
    expect(sections).toHaveLength(6); // 2 menus, 2 categories, 2 subcategories
    for (const [, id, label] of sections) {
      expect(label).toBe(`${id ?? ''}-heading`);
      expect(html).toContain(`id="${label ?? ''}"`);
    }
    expect(html).toContain('<nav aria-label="Menu sections"');
    expect(html.match(/<a href="#menu-1-category-2"/g)).toHaveLength(1);
  });

  it('marks exactly the categories for deferred rendering (G-423), never menus or subcategories', () => {
    const html = render(RICH);
    const contained = [...html.matchAll(/<section id="([^"]+)"[^>]*class="([^"]*)"/g)]
      .filter(([, , cls]) => (cls ?? '').split(' ').includes('menu-section'))
      .map(([, id]) => id);
    expect(contained).toEqual(['menu-1-category-1', 'menu-1-category-2']);
  });

  it('marks each record with the language it is shown in; interface text stays the visitor’s', () => {
    const html = render(RICH, 'hu');
    expect(html).toContain('>Étlap</h1>');
    expect(html).toMatch(/<h2[^>]*lang="hu"[^>]*>Ebéd<\/h2>/);
    expect(html).toMatch(/<h3[^>]*lang="en"[^>]*>Mains<\/h3>/);
    expect(html).toMatch(/<span lang="hu"[^>]*>Paradicsomleves<\/span>/);
    expect(html).toMatch(/<span lang="en"[^>]*>Bread basket<\/span>/);
    expect(html).toContain(MESSAGES.hu.menu.unavailable);
  });

  it('states missing translations plainly: a page notice and a mark on the item', () => {
    const hu = plain(render(RICH, 'hu'));
    expect(hu).toContain(MESSAGES.hu.menu.partlyUntranslated);
    // Bread basket, Spaghetti and Lasagne are shown in English; the soup is translated.
    expect(hu.match(new RegExp(MESSAGES.hu.menu.inLanguage.en, 'g'))).toHaveLength(3);
    const en = render(RICH, 'en');
    expect(en).not.toContain(MESSAGES.en.menu.partlyUntranslated);
    expect(en).not.toContain(MESSAGES.en.menu.inLanguage.en);
    const englishOnly = render(MENU, 'hu');
    expect(englishOnly).toContain(MESSAGES.hu.menu.notInLanguage);
    expect(englishOnly).not.toContain(MESSAGES.hu.menu.inLanguage.en); // wholly English, said once
  });

  it('offers a menu language choice only for the menu’s languages, and only when it can work', () => {
    const html = render(RICH, 'en', true);
    expect(html).toContain('aria-label="Change menu language"');
    expect(html.match(/type="submit" value="(en|hu)"/g)).toEqual([
      'type="submit" value="en"',
      'type="submit" value="hu"',
    ]);
    expect(html).toMatch(/value="en" lang="en" aria-pressed="true"/);
    expect(render(MENU, 'en', true)).not.toContain('Change menu language'); // one language
    expect(render(RICH, 'en', false)).not.toContain('Change menu language'); // no switch
  });

  it('states availability, flags, requirements and prices in words', () => {
    const html = plain(render(RICH));
    expect(html.match(/Currently unavailable/g)).toHaveLength(1);
    for (const word of ['Featured', 'Seasonal', 'New', 'Required', 'Choose: 1', '· unavailable']) {
      expect(html).toContain(word);
    }
    expect(html).toContain(plain(formatMinorPrice('en', 1250, 'EUR')));
    expect(html).toContain(plain(`from ${formatMinorPrice('en', 1200, 'EUR')}`));
    expect(html).toContain('Price on request');
    expect(html).toContain('+€1.50');
    expect(html).toContain('−€0.50');
  });

  it('renders descriptions as text with their line breaks', () => {
    const html = render(RICH);
    expect(html).toContain('Tomato soup short');
    expect(html).toContain('class="dish-description">Tomato soup description\nsecond line<');
  });

  it('shows a neutral note for an empty section or menu, and none for a section with items', () => {
    const html = render(RICH);
    expect(html.match(new RegExp(MESSAGES.en.menu.emptySection, 'g'))).toHaveLength(2);
  });

  it('renders no image, alt text, allergen or dietary wording, and no item control', () => {
    const html = render(RICH, 'en', true);
    for (const marker of ['ALT-TEXT', '<img', 'allergen', 'vegan', 'gluten', 'dietary']) {
      expect(html.toLowerCase()).not.toContain(marker.toLowerCase());
    }
    // Inside the menu content the only control is a dish's own "Details" disclosure (D-052): one
    // per dish that has a description or options, none for the others. Options are never form
    // controls: nothing can be selected, and there is no cart or order.
    const lists = html.slice(html.indexOf('menu-1-heading'));
    expect(lists).not.toMatch(/<button|<input|<select|<textarea|<a |checkbox|<form/);
    // Options are labelled as information only, in the visitor's language.
    expect(html).toContain(`(${MESSAGES.en.menu.optionsNote})`);
    expect(render(RICH, 'hu')).toContain(`(${MESSAGES.hu.menu.optionsNote})`);
    // RICH: every item has a description; only the soup has options.
    expect(lists.match(/<details class="group"><summary class="dish-summary">/g)).toHaveLength(4);
    const bare = render(MENU);
    expect(bare).toContain('<div class="dish-plain">'); // no description, no options: no control
    expect(bare).not.toContain('<details');
  });

  it('renders hostile tenant text as text, never as markup', () => {
    const hostile = structuredClone(MENU);
    const text = hostile.menus[0]?.categories[0]?.items[0]?.texts[0];
    if (text !== undefined) {
      text.name = '<img src=x onerror=alert(1)>';
      text.description = '<script>alert(1)</script>';
    }
    const html = render(hostile);
    expect(html).not.toContain('<img');
    expect(html).not.toContain('<script>');
    expect(html).toContain('&lt;img src=x onerror=alert(1)&gt;');
  });
});

describe('prices, deltas and selection rules', () => {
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

  it('signs option deltas exactly, at the contract bounds, and shows none for zero', () => {
    expect(deltaText(0, { currency: 'EUR' }, 'en')).toBeUndefined();
    expect(deltaText(1, { currency: 'EUR' }, 'en')).toBe('+€0.01');
    expect(deltaText(-1, { currency: 'EUR' }, 'en')).toBe('−€0.01');
    expect(deltaText(9_999_999, { currency: 'EUR' }, 'en')).toBe('+€99,999.99');
    expect(deltaText(-9_999_999, { currency: 'EUR' }, 'en')).toBe('−€99,999.99');
    expect(plain(deltaText(-50_000, { currency: 'HUF' }, 'hu') ?? '')).toBe('−500 Ft');
  });

  it.each([
    [1, 1, 'Choose: 1'],
    [2, 2, 'Choose: 2'],
    [0, 3, 'Choose: up to 3'],
    [1, 3, 'Choose: 1–3'],
    [0, 0, undefined],
  ])('min %i max %i', (minSelect, maxSelect, expected) => {
    expect(selectionRule({ minSelect, maxSelect }, MESSAGES.en)).toBe(expected);
  });
});
