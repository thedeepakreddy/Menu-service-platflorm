// Home intro state (Phase 5 Run 2; G-420): the Home page tells the truth about the menu and never
// claims a published menu it could not confirm.
import { describe, expect, it } from 'vitest';

import { MENU } from '../../test/public-menu-fixture';
import { MESSAGES } from '../i18n/messages';
import { PublicApiUnavailableError } from '../public/tenant-resolver';
import { featuredDishes, homeContent, homeIntro, homeMenuState, itemCount } from './home-state';

const EMPTY = { ...MENU, menus: [{ texts: MENU.menus[0]?.texts ?? [], categories: [] }] };

describe('homeMenuState', () => {
  it('available only for a publication with at least one item', async () => {
    expect(await homeMenuState(() => Promise.resolve({ kind: 'published', menu: MENU }))).toBe(
      'available',
    );
    expect(await homeMenuState(() => Promise.resolve({ kind: 'published', menu: EMPTY }))).toBe(
      'unknown',
    );
  });

  it('not-published for a 404', async () => {
    expect(await homeMenuState(() => Promise.resolve({ kind: 'not-published' }))).toBe(
      'not-published',
    );
  });

  it('unknown when the state cannot be established (never "available" or "not published")', async () => {
    expect(await homeMenuState(() => Promise.reject(new PublicApiUnavailableError('down')))).toBe(
      'unknown',
    );
  });

  it('counts items in categories and subcategories', () => {
    const nested = structuredClone(MENU);
    const cat = nested.menus[0]?.categories[0];
    if (cat !== undefined)
      cat.subcategories = [{ texts: cat.texts, items: [...cat.items, ...cat.items] }];
    expect(itemCount(nested)).toBe(3);
  });
});

describe('homeIntro', () => {
  it('has a distinct sentence per state, in each language', () => {
    for (const locale of ['en', 'hu'] as const) {
      const m = MESSAGES[locale];
      const texts = (['available', 'not-published', 'unknown'] as const).map((s) =>
        homeIntro(s, m),
      );
      expect(new Set(texts).size).toBe(3);
      expect(texts[1]).toBe(m.home.intro); // the Phase 3 sentence, only when nothing is published
    }
  });
});

describe('homeContent and featuredDishes (redesign, D-052)', () => {
  const featured = (() => {
    const m = structuredClone(MENU);
    const item = m.menus[0]?.categories[0]?.items[0];
    if (item !== undefined) item.flags = { featured: true, new: false, seasonal: false };
    return m;
  })();

  it('an available menu comes with its view, in the visitor’s language', async () => {
    const r = await homeContent(() => Promise.resolve({ kind: 'published', menu: MENU }), 'hu');
    expect(r.state).toBe('available');
    expect(r.view?.contentLocale).toBe('en'); // the fixture has English only
    expect(r.view?.itemCount).toBe(1);
  });

  it('never carries a view when the state is not "available"', async () => {
    for (const load of [
      () => Promise.resolve({ kind: 'not-published' as const }),
      () => Promise.resolve({ kind: 'published' as const, menu: EMPTY }),
      () => Promise.reject(new PublicApiUnavailableError('down')),
    ]) {
      const r = await homeContent(load, 'en');
      expect(r.view).toBeUndefined();
      expect(r.state).not.toBe('available');
    }
  });

  it('a menu the view refuses (integrity) is unknown, with no content', async () => {
    const broken = structuredClone(MENU);
    const item = broken.menus[0]?.categories[0]?.items[0];
    if (item !== undefined) item.price = { presentation: 'fixed', amountMinor: null };
    expect(
      await homeContent(() => Promise.resolve({ kind: 'published', menu: broken }), 'en'),
    ).toEqual({ state: 'unknown' });
  });

  it('featured dishes: only flagged items, with the section they are listed in, capped', async () => {
    const r = await homeContent(() => Promise.resolve({ kind: 'published', menu: featured }), 'en');
    const view = r.view;
    if (view === undefined) throw new Error('expected a view');
    expect(featuredDishes(view).map((f) => [f.item.name, f.sectionId])).toEqual([
      ['Soup', 'menu-1-category-1'],
    ]);
    const plain = await homeContent(() => Promise.resolve({ kind: 'published', menu: MENU }), 'en');
    expect(featuredDishes(plain.view ?? view)).toEqual([]);
    const many = structuredClone(featured);
    const cat = many.menus[0]?.categories[0];
    if (cat !== undefined) {
      const one = cat.items[0];
      if (one !== undefined) cat.items = Array.from({ length: 9 }, () => structuredClone(one));
      cat.subcategories = [
        {
          texts: cat.texts,
          items: [structuredClone(cat.items[0] ?? one)].filter((x) => x !== undefined),
        },
      ];
    }
    const big = await homeContent(() => Promise.resolve({ kind: 'published', menu: many }), 'en');
    expect(featuredDishes(big.view ?? view)).toHaveLength(6);
    expect(featuredDishes(big.view ?? view, 20)).toHaveLength(10); // subcategory items count too
  });
});
