// Public projection (Phase 8a.3; G-401 gate). Pure.
import { publicMenuSchema } from '@platform/contracts';
import type { PublicationSnapshot } from '@platform/contracts';
import { describe, expect, it } from 'vitest';

import { publicMenuFromBytes, toPublicMenu } from './publication-public.js';

const text = { locale: 'en' as const, state: 'reviewed' as const, name: 'Soup' };
const item = {
  texts: [{ ...text, shortDescription: null, description: 'Hot', altText: null }],
  price: { presentation: 'fixed' as const, amountMinor: 900 },
  availability: 'available' as const,
  mediaRef: 'media:soup',
  flags: { featured: false, new: false, seasonal: false },
  allergens: [
    {
      allergen: 'milk' as const,
      state: 'contains' as const,
      confirmedAt: '2026-11-01T10:00:00.000Z',
    },
  ],
  modifierGroups: [],
};
const snapshot: PublicationSnapshot = {
  schemaVersion: 1,
  currency: 'EUR',
  sourceLocale: 'en',
  menus: [
    {
      texts: [text],
      categories: [
        { texts: [text], items: [item], subcategories: [{ texts: [text], items: [item] }] },
      ],
    },
  ],
};

describe('public projection (G-401)', () => {
  it('drops every allergen fact, at both category levels, and keeps everything else', () => {
    const menu = toPublicMenu(snapshot);
    const json = JSON.stringify(menu);
    expect(json).not.toContain('allergen');
    expect(json).not.toContain('confirmedAt');
    expect(json).not.toContain('contains');
    expect(json).not.toContain('mediaRef'); // D-048.3
    const rest = {
      texts: item.texts,
      price: item.price,
      availability: item.availability,
      flags: item.flags,
      modifierGroups: item.modifierGroups,
    };
    expect(menu.menus[0]?.categories[0]?.items[0]).toEqual(rest);
    expect(menu.menus[0]?.categories[0]?.subcategories[0]?.items[0]).toEqual(rest);
    expect(menu.currency).toBe('EUR');
  });

  it('publishes exactly the approved item fields (D-048.3 allowlist)', () => {
    const menu = toPublicMenu(snapshot);
    const publicItem = menu.menus[0]?.categories[0]?.items[0] ?? {};
    expect(Object.keys(publicItem).sort()).toEqual(
      ['availability', 'flags', 'modifierGroups', 'price', 'texts'].sort(),
    );
  });

  it('has a strict public schema with no place for allergen facts', () => {
    const withFacts = structuredClone(toPublicMenu(snapshot)) as unknown as {
      menus: { categories: { items: Record<string, unknown>[] }[] }[];
    };
    const target = withFacts.menus[0]?.categories[0]?.items[0];
    if (target === undefined) throw new Error('fixture');
    target.allergens = item.allergens;
    expect(publicMenuSchema.safeParse(withFacts).success).toBe(false);
  });

  it('fails closed on stored bytes that are not a v1 snapshot', () => {
    expect(() => publicMenuFromBytes(Buffer.from('{"schemaVersion":2}'))).toThrow();
    expect(() => publicMenuFromBytes(Buffer.from('not json'))).toThrow();
    const extra = { ...snapshot, tenantId: '11111111-1111-4111-8111-111111111111' };
    expect(() => publicMenuFromBytes(Buffer.from(JSON.stringify(extra)))).toThrow();
    expect(publicMenuFromBytes(Buffer.from(JSON.stringify(snapshot)))).toEqual(
      toPublicMenu(snapshot),
    );
  });
});
