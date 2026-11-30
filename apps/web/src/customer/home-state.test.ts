// Home intro state (Phase 5 Run 2; G-420): the Home page tells the truth about the menu and never
// claims a published menu it could not confirm.
import { describe, expect, it } from 'vitest';

import { MENU } from '../../test/public-menu-fixture';
import { MESSAGES } from '../i18n/messages';
import { PublicApiUnavailableError } from '../public/tenant-resolver';
import { homeIntro, homeMenuState, itemCount } from './home-state';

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
