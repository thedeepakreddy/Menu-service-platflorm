// Allergen provenance derivation (Phase 8a.2.2; G-414). Pure: evaluated input + fact sources.
import { describe, expect, it } from 'vitest';

import type { AllergenFact, CategoryView, ItemView, MenuTree } from './menu-views.js';
import { evaluatePublication } from './publication-policy.js';
import type { PublicationInput } from './publication-policy.js';
import { derivePublicationProvenance } from './publication-provenance.js';
import { factKey } from './publication-reader.js';
import type { AllergenSource } from './publication-reader.js';

let n = 0;
const id = () => `00000000-0000-4000-8000-${(++n).toString(16).padStart(12, '0')}`;
const ACTOR = '11111111-1111-4111-8111-111111111111';
const T1 = '2026-11-01T10:00:00.123456Z';
const T2 = '2026-11-02T11:30:00.000999Z';

const fact = (allergen: AllergenFact['allergen'], state: AllergenFact['state'], at: string) => ({
  allergen,
  state,
  confirmedBy: ACTOR,
  confirmedAt: new Date(`${at.slice(0, 23)}Z`),
  version: 1,
});

const item = (position: number, allergens: AllergenFact[]): ItemView => ({
  id: id(),
  status: 'active',
  position,
  version: 1,
  categoryId: id(),
  pricePresentation: 'fixed',
  priceMinor: 100,
  availability: 'available',
  mediaRef: null,
  flags: { featured: false, new: false, seasonal: false },
  texts: [
    {
      locale: 'en',
      state: 'reviewed',
      name: `i${String(position)}`,
      version: 1,
      shortDescription: null,
      description: null,
      altText: null,
    },
  ],
  allergens,
  modifierGroups: [],
});

const category = (
  position: number,
  items: ItemView[],
  parentId: string | null = null,
): CategoryView => ({
  id: id(),
  status: 'active',
  position,
  version: 1,
  parentId,
  texts: [{ locale: 'en', state: 'reviewed', name: `c${String(position)}`, version: 1 }],
  items,
});

/** A top category with one item (milk, eggs) and a subcategory with one item (fish). */
function state() {
  const a = item(0, [fact('milk', 'contains', T1), fact('eggs', 'may_contain', T2)]);
  const b = item(0, [fact('fish', 'confirmed_absent', T1)]);
  const c = item(0, [fact('nuts', 'contains', T2)]);
  const top = category(0, [a]);
  const sub = category(0, [b], top.id);
  const menu: MenuTree = {
    id: id(),
    status: 'active',
    position: 0,
    version: 1,
    texts: [{ locale: 'en', state: 'reviewed', name: 'm', version: 1 }],
    categories: [top, sub, category(1, [c])],
  };
  const input: PublicationInput = {
    tenantActive: true,
    settings: { currency: 'EUR', sourceLocale: 'en', version: 1 },
    menus: [menu],
    activeFingerprint: null,
  };
  const sources = new Map<string, AllergenSource>();
  let h = 100;
  for (const [it, f] of [
    [a, a.allergens[0]],
    [a, a.allergens[1]],
    [b, b.allergens[0]],
    [c, c.allergens[0]],
  ] as const) {
    if (f === undefined) continue;
    const at = f.allergen === 'eggs' || f.allergen === 'nuts' ? T2 : T1;
    sources.set(factKey(it.id, f.allergen), {
      state: f.state,
      confirmedBy: ACTOR,
      confirmedAt: at,
      history: { historyId: String((h += 1)), state: f.state, confirmedBy: ACTOR, confirmedAt: at },
    });
  }
  return { input, sources, a, b, c };
}

const kinds = (r: ReturnType<typeof derivePublicationProvenance>) =>
  r.ok ? [] : r.problems.map((p) => p.kind);

describe('derivePublicationProvenance', () => {
  it('derives one row per published fact, at its snapshot location, in snapshot order', () => {
    const { input, sources, a, b, c } = state();
    const result = derivePublicationProvenance(evaluatePublication(input), sources);
    expect(result).toEqual({
      ok: true,
      rows: [
        {
          menuIndex: 0,
          categoryIndex: 0,
          subcategoryIndex: null,
          itemIndex: 0,
          itemId: a.id,
          allergen: 'eggs',
          historyId: '102',
          state: 'may_contain',
        },
        {
          menuIndex: 0,
          categoryIndex: 0,
          subcategoryIndex: null,
          itemIndex: 0,
          itemId: a.id,
          allergen: 'milk',
          historyId: '101',
          state: 'contains',
        },
        {
          menuIndex: 0,
          categoryIndex: 0,
          subcategoryIndex: 0,
          itemIndex: 0,
          itemId: b.id,
          allergen: 'fish',
          historyId: '103',
          state: 'confirmed_absent',
        },
        {
          menuIndex: 0,
          categoryIndex: 1,
          subcategoryIndex: null,
          itemIndex: 0,
          itemId: c.id,
          allergen: 'nuts',
          historyId: '104',
          state: 'contains',
        },
      ],
    });
  });

  it('is deterministic', () => {
    const { input, sources } = state();
    expect(derivePublicationProvenance(evaluatePublication(input), sources)).toEqual(
      derivePublicationProvenance(evaluatePublication(input), sources),
    );
  });

  it('refuses without a snapshot (no settings)', () => {
    const { input, sources } = state();
    expect(
      kinds(
        derivePublicationProvenance(
          evaluatePublication({ ...input, settings: undefined }),
          sources,
        ),
      ),
    ).toEqual(['no_snapshot']);
  });

  it('refuses a fact without source or without history; it never invents one', () => {
    const { input, sources, a } = state();
    const evaluation = evaluatePublication(input);
    const noSource = new Map(sources);
    noSource.delete(factKey(a.id, 'milk'));
    expect(kinds(derivePublicationProvenance(evaluation, noSource))).toEqual(['source_missing']);
    const noHistory = new Map(sources);
    const milk = sources.get(factKey(a.id, 'milk'));
    if (milk === undefined) throw new Error('fixture');
    noHistory.set(factKey(a.id, 'milk'), { ...milk, history: null });
    expect(kinds(derivePublicationProvenance(evaluation, noHistory))).toEqual(['history_missing']);
  });

  it.each([
    ['state', { state: 'unknown' }, 'history_state_mismatch'],
    [
      'confirmer',
      { confirmedBy: '22222222-2222-4222-8222-222222222222' },
      'history_confirmer_mismatch',
    ],
    [
      'time (microseconds only)',
      { confirmedAt: '2026-11-01T10:00:00.123457Z' },
      'history_time_mismatch',
    ],
  ])('refuses a latest history row that disagrees with the fact: %s', (_label, over, kind) => {
    const { input, sources, a } = state();
    const milk = sources.get(factKey(a.id, 'milk'));
    if (milk?.history == null) throw new Error('fixture');
    const changed = new Map(sources);
    changed.set(factKey(a.id, 'milk'), { ...milk, history: { ...milk.history, ...over } });
    expect(kinds(derivePublicationProvenance(evaluatePublication(input), changed))).toEqual([kind]);
  });

  it('refuses a source that disagrees with the published snapshot entry', () => {
    const { input, sources, a } = state();
    const milk = sources.get(factKey(a.id, 'milk'));
    if (milk?.history == null) throw new Error('fixture');
    const other = '2026-11-03T00:00:00.000000Z';
    const changed = new Map(sources);
    changed.set(factKey(a.id, 'milk'), {
      ...milk,
      confirmedAt: other,
      history: { ...milk.history, confirmedAt: other },
    });
    expect(kinds(derivePublicationProvenance(evaluatePublication(input), changed))).toEqual([
      'snapshot_location_mismatch',
    ]);
  });

  it('refuses a location that does not hold the fact, a duplicate and a missing fact', () => {
    const { input, sources } = state();
    const evaluation = evaluatePublication(input);
    const [first, ...rest] = evaluation.allergenFacts;
    if (first === undefined) throw new Error('fixture');
    const moved = { ...evaluation, allergenFacts: [{ ...first, itemIndex: 7 }, ...rest] };
    expect(kinds(derivePublicationProvenance(moved, sources))).toEqual([
      'snapshot_location_mismatch',
    ]);
    const twice = { ...evaluation, allergenFacts: [first, first, ...rest] };
    expect(kinds(derivePublicationProvenance(twice, sources))).toEqual(['duplicate_fact']);
    const short = { ...evaluation, allergenFacts: rest };
    expect(kinds(derivePublicationProvenance(short, sources))).toEqual(['count_mismatch']);
  });

  it('covers archived items: their facts are not published and need no provenance', () => {
    const { input, sources } = state();
    const menu = input.menus[0];
    if (menu === undefined) throw new Error('fixture');
    const archived = {
      ...item(1, [fact('nuts', 'contains', T1)]),
      status: 'archived' as const,
      position: null,
    };
    const withArchived = {
      ...input,
      menus: [
        {
          ...menu,
          categories: [
            {
              ...(menu.categories[0] as CategoryView),
              items: [...(menu.categories[0]?.items ?? []), archived],
            },
            ...menu.categories.slice(1),
          ],
        },
      ],
    };
    const result = derivePublicationProvenance(evaluatePublication(withArchived), sources);
    expect(result.ok).toBe(true);
    expect(result.ok && result.rows.map((r) => r.allergen)).toEqual([
      'eggs',
      'milk',
      'fish',
      'nuts',
    ]);
  });
});
