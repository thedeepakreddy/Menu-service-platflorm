import { createHash } from 'node:crypto';

import {
  ALLERGEN_CODES,
  PUBLICATION_FINDING_CODES,
  PUBLICATION_FINDING_LEVELS,
  PUBLICATION_LIMITS,
  publicationSnapshotSchema,
  publicationValidationSchema,
} from '@platform/contracts';
import type { AllergenState, MenuLocale, PublicationFindingCode } from '@platform/contracts';
import { describe, expect, it } from 'vitest';

import type {
  AllergenFact,
  CategoryView,
  ItemTextRecord,
  ItemView,
  MenuSettingsView,
  MenuTree,
  ModifierGroupView,
  ModifierOptionView,
  TextRecord,
} from './menu.service.js';
import {
  canonicalJson,
  evaluatePublication,
  fingerprintOf,
  utf8Bytes,
} from './publication-policy.js';
import type { PublicationInput } from './publication-policy.js';

// Deterministic fixtures: ids from a counter, a fixed confirmation time.
let counter = 0;
const uuid = () => `00000000-0000-4000-8000-${(++counter).toString(16).padStart(12, '0')}`;
const CONFIRMED_AT = new Date('2026-11-01T10:00:00.000Z');
const ACCOUNT = '11111111-1111-4111-8111-111111111111';
const UUID_PATTERN = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;

const settings: MenuSettingsView = { currency: 'EUR', sourceLocale: 'en', version: 3 };

const text = (locale: MenuLocale, name: string, state: 'draft' | 'reviewed' = 'reviewed') =>
  ({ locale, state, name, version: 1 }) satisfies TextRecord;
const bothTexts = (name: string): TextRecord[] => [text('en', name), text('hu', `${name} (hu)`)];

const itemText = (
  locale: MenuLocale,
  name: string,
  extra: Partial<ItemTextRecord> = {},
): ItemTextRecord => ({
  ...text(locale, name),
  shortDescription: null,
  description: null,
  altText: null,
  ...extra,
});

const facts = (state: AllergenState = 'confirmed_absent'): AllergenFact[] =>
  ALLERGEN_CODES.map((allergen) => ({
    allergen,
    state,
    confirmedBy: ACCOUNT,
    confirmedAt: CONFIRMED_AT,
    version: 1,
  }));

const life = (position: number | null, status: 'active' | 'archived' = 'active') => ({
  id: uuid(),
  status,
  position: status === 'active' ? position : null,
  version: 1,
});

function option(position: number, extra: Partial<ModifierOptionView> = {}): ModifierOptionView {
  return {
    ...life(position),
    priceDeltaMinor: 50,
    availability: 'available',
    texts: bothTexts(`option ${String(position)}`),
    ...extra,
  };
}

function group(position: number, extra: Partial<ModifierGroupView> = {}): ModifierGroupView {
  return {
    ...life(position),
    required: true,
    minSelect: 1,
    maxSelect: 2,
    texts: bothTexts(`group ${String(position)}`),
    options: [option(0), option(1)],
    ...extra,
  };
}

function item(position: number, extra: Partial<ItemView> = {}): ItemView {
  return {
    ...life(position),
    categoryId: uuid(),
    pricePresentation: 'fixed',
    priceMinor: 1250,
    availability: 'available',
    mediaRef: null,
    flags: { featured: false, new: false, seasonal: false },
    texts: [
      itemText('en', `item ${String(position)}`),
      itemText('hu', `tétel ${String(position)}`),
    ],
    allergens: facts(),
    modifierGroups: [],
    ...extra,
  };
}

function category(position: number, extra: Partial<CategoryView> = {}): CategoryView {
  return {
    ...life(position),
    parentId: null,
    texts: bothTexts(`category ${String(position)}`),
    items: [item(0)],
    ...extra,
  };
}

function menu(position: number | null, extra: Partial<MenuTree> = {}): MenuTree {
  return {
    ...life(position),
    texts: bothTexts(`menu ${String(position)}`),
    categories: [category(0)],
    ...extra,
  };
}

const input = (extra: Partial<PublicationInput> = {}): PublicationInput => ({
  tenantActive: true,
  settings,
  menus: [menu(0)],
  activeFingerprint: null,
  ...extra,
});

const codes = (i: PublicationInput) =>
  evaluatePublication(i).validation.findings.map((f) => f.code);
const has = (i: PublicationInput, code: PublicationFindingCode) => codes(i).includes(code);

/**
 * A menu holding `n` active items, 300 per category (the M4.3 per-category cap). Items are lean
 * (no allergen facts) unless `extra` says otherwise, so the count limit is reached before the
 * byte limit.
 */
function menuWithItems(n: number, extra: Partial<ItemView> = { allergens: [] }): MenuTree {
  const categories: CategoryView[] = [];
  for (let c = 0; c * 300 < n; c += 1) {
    const count = Math.min(300, n - c * 300);
    const items = Array.from({ length: count }, (_, i) => item(i, extra));
    categories.push(category(c, { items }));
  }
  return menu(0, { categories });
}

describe('publication policy — a clean state', () => {
  it('is publishable with no findings and a schema-valid, canonical snapshot', () => {
    const result = evaluatePublication(input());
    expect(result.validation.findings).toEqual([]);
    expect(result.validation.publishable).toBe(true);
    expect(result.validation.totals).toEqual({ blocker: 0, warning: 0, info: 0 });
    expect(publicationValidationSchema.parse(result.validation)).toEqual(result.validation);
    expect(publicationSnapshotSchema.parse(result.snapshot)).toEqual(result.snapshot);
    expect(result.serialized).toBe(canonicalJson(result.snapshot));
    expect(result.validation.serializedBytes).toBe(Buffer.byteLength(result.serialized ?? ''));
    expect(result.validation.fingerprint).toMatch(/^[0-9a-f]{64}$/);
    expect(result.validation.fingerprint).toBe(fingerprintOf(result.serialized ?? ''));
    expect(result.validation.activeItems).toBe(1);
  });

  it('exposes no record id, account id, version or confirmer in the snapshot (P-13)', () => {
    const { serialized } = evaluatePublication(input());
    expect(serialized).not.toMatch(UUID_PATTERN);
    expect(serialized).not.toContain('"version"');
    expect(serialized).not.toContain('confirmedBy');
    expect(serialized).not.toContain('position');
    expect(serialized).not.toContain('status');
  });

  it('serializes with sorted keys at every depth and no whitespace', () => {
    expect(canonicalJson({ b: 1, a: { d: [{ z: 1, y: 2 }], c: null } })).toBe(
      '{"a":{"c":null,"d":[{"y":2,"z":1}]},"b":1}',
    );
    expect(() => canonicalJson({ a: 1.5 })).toThrow();
    expect(() => canonicalJson({ a: Number.MAX_SAFE_INTEGER + 1 })).toThrow();
  });
});

describe('publication policy — determinism and fingerprint consistency (P-9)', () => {
  const rich = () => {
    const sub = category(0, { texts: bothTexts('sub') });
    const top = category(1);
    sub.parentId = top.id;
    return input({
      menus: [
        menu(1, {
          categories: [
            sub,
            top,
            category(0, {
              items: [
                item(1, { modifierGroups: [group(1), group(0)] }),
                item(0, { allergens: facts().slice(3).reverse() }),
              ],
            }),
          ],
        }),
        menu(0),
        menu(null, { status: 'archived' }),
      ],
    });
  };

  it('gives the same result for the same input, every time', () => {
    const state = rich();
    const a = evaluatePublication(state);
    const b = evaluatePublication(state);
    expect(b).toEqual(a);
    expect(b.serialized).toBe(a.serialized);
  });

  it('does not depend on the order of the input arrays', () => {
    const state = rich();
    const reversed = structuredClone(state) as PublicationInput & { menus: MenuTree[] };
    reversed.menus.reverse();
    for (const m of reversed.menus) {
      m.categories.reverse();
      m.texts.reverse();
      for (const c of m.categories) {
        c.items.reverse();
        for (const i of c.items) {
          i.texts.reverse();
          i.allergens.reverse();
          i.modifierGroups.reverse();
          for (const g of i.modifierGroups) g.options.reverse();
        }
      }
    }
    const a = evaluatePublication(state);
    const b = evaluatePublication(reversed);
    expect(b.serialized).toBe(a.serialized);
    expect(b.validation).toEqual(a.validation);
  });

  it('follows owner order (positions), not input order', () => {
    const { snapshot } = evaluatePublication(rich());
    expect(snapshot?.menus.map((m) => m.texts[0]?.name)).toEqual(['menu 0', 'menu 1']);
  });

  it('does not change with record ids or versions, only with published content', () => {
    const base = evaluatePublication(input()).validation.fingerprint;
    // Fresh ids and versions, same content.
    const renumbered = input();
    (renumbered.menus[0] as MenuTree).version = 99;
    expect(evaluatePublication(renumbered).validation.fingerprint).toBe(base);

    const changes: ((m: MenuTree) => void)[] = [
      (m) => ((m.texts[0] as TextRecord).name = 'menu 0!'),
      (m) => ((m.texts[1] as TextRecord).state = 'draft'),
      (m) => ((m.categories[0]?.items[0] as ItemView).availability = 'unavailable'),
      (m) => ((m.categories[0]?.items[0] as ItemView).priceMinor = 1251),
      (m) =>
        (((m.categories[0]?.items[0] as ItemView).allergens[0] as AllergenFact).state = 'contains'),
      (m) => ((m.categories[0]?.items[0] as ItemView).flags.new = true),
    ];
    const seen = new Set([base]);
    for (const change of changes) {
      const state = input();
      change(state.menus[0] as MenuTree);
      const fingerprint = evaluatePublication(state).validation.fingerprint;
      expect(seen.has(fingerprint)).toBe(false);
      seen.add(fingerprint);
    }
    expect(
      evaluatePublication(input({ settings: { ...settings, currency: 'HUF' } })).validation
        .fingerprint,
    ).not.toBe(base);
  });

  it('is the SHA-256 of the exact serialized bytes, in lowercase hex', () => {
    // Known answer (FIPS 180-2 test vector), then an independent hash of the stored bytes.
    expect(fingerprintOf('abc')).toBe(
      'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
    );
    const { serialized, validation } = evaluatePublication(input());
    const independent = createHash('sha256')
      .update(Buffer.from(serialized ?? '', 'utf8'))
      .digest('hex');
    expect(validation.fingerprint).toBe(independent);
  });

  it('reports content_unchanged when the state equals the active publication (P-12)', () => {
    const fingerprint = evaluatePublication(input()).validation.fingerprint;
    const again = evaluatePublication(input({ activeFingerprint: fingerprint }));
    expect(again.validation.findings.map((f) => f.code)).toEqual(['content_unchanged']);
    expect(again.validation.publishable).toBe(true);
    expect(has(input({ activeFingerprint: 'f'.repeat(64) }), 'content_unchanged')).toBe(false);
  });
});

describe('publication policy — locales and review state (P-4, P-5)', () => {
  it('blocks when a record lacks its source-locale text', () => {
    const state = input({ menus: [menu(0, { texts: [text('hu', 'csak magyar')] })] });
    const result = evaluatePublication(state).validation;
    expect(result.publishable).toBe(false);
    expect(result.findings).toContainEqual({
      level: 'blocker',
      code: 'source_text_missing',
      entity: { type: 'menu', id: state.menus[0]?.id },
      locale: 'en',
    });
  });

  it('follows the configured source locale', () => {
    const state = input({
      settings: { ...settings, sourceLocale: 'hu' },
      menus: [menu(0, { texts: [text('en', 'english only')] })],
    });
    const result = evaluatePublication(state).validation;
    expect(result.findings.find((f) => f.code === 'source_text_missing')?.locale).toBe('hu');
    expect(result.findings.find((f) => f.code === 'translation_missing')).toBeUndefined();
  });

  it('only warns about missing translations, for every kind of record', () => {
    const only = (name: string) => [text('en', name)];
    const state = input({
      menus: [
        menu(0, {
          texts: only('m'),
          categories: [
            category(0, {
              texts: only('c'),
              items: [
                item(0, {
                  texts: [itemText('en', 'i')],
                  modifierGroups: [
                    group(0, { texts: only('g'), options: [option(0, { texts: only('o') })] }),
                  ],
                }),
              ],
            }),
          ],
        }),
      ],
    });
    const result = evaluatePublication(state).validation;
    expect(result.publishable).toBe(true);
    const missing = result.findings.filter((f) => f.code === 'translation_missing');
    expect(missing.map((f) => [f.entity?.type, f.locale, f.level])).toEqual([
      ['menu', 'hu', 'warning'],
      ['category', 'hu', 'warning'],
      ['item', 'hu', 'warning'],
      ['modifier_group', 'hu', 'warning'],
      ['modifier_option', 'hu', 'warning'],
    ]);
    // An untranslated locale is absent from the snapshot; nothing is copied or invented.
    const snapshot = evaluatePublication(state).snapshot;
    expect(snapshot?.menus[0]?.texts).toEqual([{ locale: 'en', state: 'reviewed', name: 'm' }]);
  });

  it('publishes draft text and preserves its state exactly', () => {
    const state = input({
      menus: [
        menu(0, {
          texts: [text('en', 'Dinner', 'draft'), text('hu', 'Vacsora', 'reviewed')],
          categories: [
            category(0, {
              items: [
                item(0, {
                  texts: [
                    itemText('en', 'Soup', { state: 'draft' }),
                    itemText('hu', 'Leves', { state: 'draft' }),
                  ],
                }),
              ],
            }),
          ],
        }),
      ],
    });
    const { validation, snapshot } = evaluatePublication(state);
    expect(validation.publishable).toBe(true);
    expect(validation.findings.map((f) => [f.code, f.entity?.type, f.locale])).toEqual([
      ['text_not_reviewed', 'menu', 'en'],
      ['text_not_reviewed', 'item', 'en'],
      ['text_not_reviewed', 'item', 'hu'],
    ]);
    expect(snapshot?.menus[0]?.texts.map((t) => t.state)).toEqual(['draft', 'reviewed']);
    const itemTexts = snapshot?.menus[0]?.categories[0]?.items[0]?.texts;
    expect(itemTexts?.map((t) => [t.locale, t.state, t.name])).toEqual([
      ['en', 'draft', 'Soup'],
      ['hu', 'draft', 'Leves'],
    ]);
  });
});

describe('publication policy — allergen and safety facts (P-6, P-7)', () => {
  const itemWith = (allergens: AllergenFact[]) =>
    input({ menus: [menu(0, { categories: [category(0, { items: [item(0, { allergens })] })] })] });

  it('warns, without blocking, when facts are missing or unknown', () => {
    for (const allergens of [[], facts().slice(1), facts('unknown')]) {
      const result = evaluatePublication(itemWith(allergens)).validation;
      expect(result.publishable).toBe(true);
      expect(result.findings.map((f) => [f.level, f.code])).toEqual([
        ['warning', 'allergen_facts_unconfirmed'],
      ]);
    }
  });

  it('does not warn when every allergen has a confirmed fact', () => {
    const mixed = facts().map((f, i) => ({
      ...f,
      state: (['contains', 'may_contain', 'confirmed_absent'] as const)[i % 3] ?? 'contains',
    }));
    expect(evaluatePublication(itemWith(mixed)).validation.findings).toEqual([]);
  });

  it('preserves recorded facts exactly and never infers a missing one', () => {
    const recorded: AllergenFact[] = [
      {
        allergen: 'milk',
        state: 'contains',
        confirmedBy: ACCOUNT,
        confirmedAt: CONFIRMED_AT,
        version: 2,
      },
      {
        allergen: 'eggs',
        state: 'may_contain',
        confirmedBy: ACCOUNT,
        confirmedAt: CONFIRMED_AT,
        version: 1,
      },
      {
        allergen: 'fish',
        state: 'unknown',
        confirmedBy: ACCOUNT,
        confirmedAt: CONFIRMED_AT,
        version: 1,
      },
    ];
    const allergens = evaluatePublication(itemWith(recorded)).snapshot?.menus[0]?.categories[0]
      ?.items[0]?.allergens;
    expect(allergens).toEqual([
      { allergen: 'eggs', state: 'may_contain', confirmedAt: '2026-11-01T10:00:00.000Z' },
      { allergen: 'fish', state: 'unknown', confirmedAt: '2026-11-01T10:00:00.000Z' },
      { allergen: 'milk', state: 'contains', confirmedAt: '2026-11-01T10:00:00.000Z' },
    ]);
  });
});

describe('publication policy — structural blockers', () => {
  it('blocks without settings, and then builds no snapshot', () => {
    const { validation, snapshot, serialized } = evaluatePublication(
      input({ settings: undefined }),
    );
    expect(validation.findings.map((f) => f.code)).toEqual(['settings_missing']);
    expect(validation.publishable).toBe(false);
    expect(validation.fingerprint).toBeNull();
    expect(validation.serializedBytes).toBeNull();
    expect(snapshot).toBeNull();
    expect(serialized).toBeNull();
    expect(publicationValidationSchema.safeParse(validation).success).toBe(true);
  });

  it('blocks when the tenant is not active', () => {
    expect(codes(input({ tenantActive: false }))).toEqual(['tenant_not_active']);
  });

  it('blocks when no menu is active (archived menus do not count)', () => {
    expect(codes(input({ menus: [] }))).toEqual(['no_active_menu']);
    expect(codes(input({ menus: [menu(null, { status: 'archived' })] }))).toEqual([
      'no_active_menu',
      'archived_excluded',
    ]);
  });

  it('blocks a media reference without alt text in any present locale', () => {
    const withMedia = (hu: string | null) =>
      input({
        menus: [
          menu(0, {
            categories: [
              category(0, {
                items: [
                  item(0, {
                    mediaRef: 'media:soup',
                    texts: [
                      itemText('en', 'Soup', { altText: 'A bowl of soup' }),
                      itemText('hu', 'Leves', { altText: hu }),
                    ],
                  }),
                ],
              }),
            ],
          }),
        ],
      });
    expect(evaluatePublication(withMedia('Egy tál leves')).validation.findings).toEqual([]);
    const result = evaluatePublication(withMedia(null)).validation;
    expect(result.findings.map((f) => [f.level, f.code, f.locale])).toEqual([
      ['blocker', 'media_alt_text_missing', 'hu'],
    ]);
  });

  it('blocks a modifier group whose rules cannot be met by its active options', () => {
    const withGroup = (g: ModifierGroupView) =>
      input({
        menus: [
          menu(0, { categories: [category(0, { items: [item(0, { modifierGroups: [g] })] })] }),
        ],
      });
    expect(codes(withGroup(group(0, { minSelect: 2, maxSelect: 2 })))).toEqual([]);
    const archivedOption = { ...option(0), status: 'archived' as const, position: null };
    expect(
      codes(
        withGroup(group(0, { minSelect: 2, maxSelect: 2, options: [option(0), archivedOption] })),
      ),
    ).toEqual(['selection_unsatisfiable', 'archived_excluded']);
    expect(codes(withGroup(group(0, { minSelect: 1, options: [] })))).toEqual([
      'selection_unsatisfiable',
    ]);
    expect(codes(withGroup(group(0, { required: false, minSelect: 0, options: [] })))).toEqual([]);
    expect(codes(withGroup(group(0, { minSelect: 2, maxSelect: 1 })))).toEqual([
      'selection_unsatisfiable',
    ]);
  });
});

describe('publication policy — warnings and information', () => {
  it('warns about empty categories, at both levels', () => {
    const top = category(0, { items: [] });
    const sub = category(0, { items: [], parentId: top.id });
    const result = evaluatePublication(input({ menus: [menu(0, { categories: [top, sub] })] }));
    // The menu publishes no item, so it is reported too (G-413.5), before the categories.
    expect(result.validation.findings.map((f) => [f.code, f.entity?.type])).toEqual([
      ['empty_menu', 'menu'],
      ['empty_category', 'category'],
      ['empty_category', 'category'],
    ]);
    expect(result.validation.findings.slice(1).map((f) => f.entity?.id)).toEqual([sub.id, top.id]);
    expect(result.validation.publishable).toBe(true);
    // A top category whose subcategory has items is not empty.
    const filled = { ...sub, items: [item(0)] };
    expect(codes(input({ menus: [menu(0, { categories: [top, filled] })] }))).toEqual([]);
  });

  it('warns about unavailable items, and publishes them as unavailable', () => {
    const state = input({
      menus: [
        menu(0, {
          categories: [category(0, { items: [item(0, { availability: 'unavailable' })] })],
        }),
      ],
    });
    const { validation, snapshot } = evaluatePublication(state);
    expect(validation.findings.map((f) => [f.level, f.code])).toEqual([
      ['warning', 'item_unavailable'],
    ]);
    expect(snapshot?.menus[0]?.categories[0]?.items[0]?.availability).toBe('unavailable');
  });

  it('leaves archived records out and counts them once (with their subtrees)', () => {
    const archivedItem = {
      ...item(0, { modifierGroups: [group(0)] }),
      status: 'archived' as const,
      position: null,
    };
    const archivedTop = {
      ...category(1, { items: [item(0)] }),
      status: 'archived' as const,
      position: null,
    };
    const underArchived = category(0, { parentId: archivedTop.id, items: [item(0)] });
    const state = input({
      menus: [
        menu(0, {
          categories: [category(0, { items: [item(0), archivedItem] }), archivedTop, underArchived],
        }),
        menu(null, { status: 'archived' }),
      ],
    });
    const { validation, snapshot } = evaluatePublication(state);
    // archived item 1 + its group 1 + 2 options = 4; archived category 1 + its item 1 = 2;
    // its subcategory 1 + item 1 = 2; archived menu 1 + category 1 + item 1 = 3; total 11.
    expect(validation.findings).toEqual([{ level: 'info', code: 'archived_excluded', count: 11 }]);
    expect(validation.activeItems).toBe(1);
    expect(snapshot?.menus).toHaveLength(1);
    expect(snapshot?.menus[0]?.categories).toHaveLength(1);
  });
});

describe('publication policy — item-count boundary (P-16)', () => {
  it('allows exactly the maximum number of active items', () => {
    const result = evaluatePublication(
      input({ menus: [menuWithItems(PUBLICATION_LIMITS.maxActiveItems)] }),
    );
    expect(result.validation.activeItems).toBe(5_000);
    expect(result.validation.findings.map((f) => f.code)).not.toContain('publication_too_large');
    expect(result.validation.publishable).toBe(true);
  });

  it('blocks one item more, with the limit and the measured count', () => {
    const result = evaluatePublication(
      input({ menus: [menuWithItems(PUBLICATION_LIMITS.maxActiveItems + 1)] }),
    );
    expect(result.validation.publishable).toBe(false);
    expect(result.validation.findings.filter((f) => f.code === 'publication_too_large')).toEqual([
      {
        level: 'blocker',
        code: 'publication_too_large',
        detail: { measure: 'active_items', limit: 5_000, actual: 5_001 },
      },
    ]);
  });

  it('counts only active items in active parents, across menus', () => {
    const archived = { ...item(1), status: 'archived' as const, position: null };
    const half = menuWithItems(2_500);
    (half.categories[0] as CategoryView).items.push(archived);
    const other = { ...menuWithItems(2_500), position: 1 };
    const result = evaluatePublication(input({ menus: [half, other] }));
    expect(result.validation.activeItems).toBe(5_000);
    expect(codes(input({ menus: [half, other] }))).not.toContain('publication_too_large');
  });
});

describe('publication policy — the two size limits together (P-16)', () => {
  it('applies both independently: rich items reach the byte limit before the count limit', () => {
    // Every allergen confirmed: about 1.7 KB per minimal item, so 5,000 exceed 4 MiB.
    const rich = evaluatePublication(input({ menus: [menuWithItems(5_000, {})] })).validation;
    expect(rich.activeItems).toBe(5_000);
    expect(rich.findings.filter((f) => f.code === 'publication_too_large')).toEqual([
      {
        level: 'blocker',
        code: 'publication_too_large',
        detail: { measure: 'serialized_bytes', limit: 4_194_304, actual: rich.serializedBytes },
      },
    ]);
    const both = evaluatePublication(input({ menus: [menuWithItems(5_001, {})] })).validation;
    expect(
      both.findings.filter((f) => f.code === 'publication_too_large').map((f) => f.detail?.measure),
    ).toEqual(['active_items', 'serialized_bytes']);
  });
});

describe('publication policy — serialized byte boundary (P-16)', () => {
  /** One item whose description is `fill`; everything else fixed. */
  const withDescription = (fill: string) =>
    input({
      menus: [
        menu(0, {
          categories: [
            category(0, {
              items: [
                item(0, {
                  texts: [itemText('en', 'x', { description: fill }), itemText('hu', 'y')],
                }),
              ],
            }),
          ],
        }),
      ],
    });
  const base = evaluatePublication(withDescription('')).validation.serializedBytes ?? 0;
  const room = PUBLICATION_LIMITS.maxSnapshotBytes - base;

  it('measures the exact UTF-8 bytes of the canonical serialization', () => {
    for (const fill of ['abc', 'é', '€', '😀', '"\\\n', 'ő'.repeat(10)]) {
      const result = evaluatePublication(withDescription(fill));
      expect(result.validation.serializedBytes).toBe(
        Buffer.byteLength(result.serialized ?? '', 'utf8'),
      );
      expect(result.validation.serializedBytes).toBe(base + utf8Bytes(JSON.stringify(fill)) - 2);
    }
    expect(utf8Bytes('é€😀')).toBe(2 + 3 + 4);
  });

  it('allows a snapshot of exactly the maximum size', () => {
    const result = evaluatePublication(withDescription('a'.repeat(room)));
    expect(result.validation.serializedBytes).toBe(4_194_304);
    expect(result.validation.findings).toEqual([]);
    expect(result.validation.publishable).toBe(true);
  });

  it('blocks one byte more, with the limit and the measured size', () => {
    const result = evaluatePublication(withDescription('a'.repeat(room + 1)));
    expect(result.validation.publishable).toBe(false);
    expect(result.validation.findings).toEqual([
      {
        level: 'blocker',
        code: 'publication_too_large',
        detail: { measure: 'serialized_bytes', limit: 4_194_304, actual: 4_194_305 },
      },
    ]);
  });

  it('counts bytes, not characters: multi-byte text crosses the limit', () => {
    // Same number of UTF-16 code units as the exact-limit case, but 'é' is two UTF-8 bytes.
    const twoByte = evaluatePublication(withDescription(`${'a'.repeat(room - 1)}é`));
    expect(twoByte.serialized?.length).toBe(4_194_304);
    expect(twoByte.validation.serializedBytes).toBe(4_194_305);
    expect(twoByte.validation.publishable).toBe(false);
    // A four-byte character is two code units: exactly at the limit with room − 4 + 1 ASCII.
    const emoji = evaluatePublication(withDescription(`${'a'.repeat(room - 4)}😀`));
    expect(emoji.validation.serializedBytes).toBe(4_194_304);
    expect(emoji.validation.publishable).toBe(true);
    // JSON escaping counts: a quote is serialized as two bytes.
    const quote = evaluatePublication(withDescription(`${'a'.repeat(room - 1)}"`));
    expect(quote.validation.serializedBytes).toBe(4_194_305);
    expect(quote.validation.publishable).toBe(false);
  });
});

describe('publication policy — bounded findings (P-8)', () => {
  const noisy = () => {
    // 300 items, each with a draft source text and a missing translation: 600 warnings.
    const items = Array.from({ length: 300 }, (_, i) =>
      item(i, { texts: [itemText('en', `i${String(i)}`, { state: 'draft' })] }),
    );
    return input({
      menus: [menu(0, { texts: [text('hu', 'csak')], categories: [category(0, { items })] })],
    });
  };

  it('returns at most maxFindings findings, with complete totals', () => {
    const { validation } = evaluatePublication(noisy());
    expect(validation.findings).toHaveLength(PUBLICATION_LIMITS.maxFindings);
    expect(validation.truncated).toBe(true);
    expect(validation.totals).toEqual({ blocker: 1, warning: 600, info: 0 });
    expect(validation.publishable).toBe(false);
    expect(publicationValidationSchema.safeParse(validation).success).toBe(true);
    // The response stays small, whatever the menu size.
    expect(utf8Bytes(JSON.stringify(validation))).toBeLessThan(64 * 1024);
  });

  it('keeps blockers first, then the contract code order, then traversal order', () => {
    const { validation } = evaluatePublication(noisy());
    expect(validation.findings[0]?.code).toBe('source_text_missing');
    const rank = (code: PublicationFindingCode) => PUBLICATION_FINDING_CODES.indexOf(code);
    const levels = ['blocker', 'warning', 'info'];
    for (let i = 1; i < validation.findings.length; i += 1) {
      const [a, b] = [validation.findings[i - 1], validation.findings[i]];
      if (a === undefined || b === undefined) continue;
      const order =
        levels.indexOf(a.level) - levels.indexOf(b.level) || rank(a.code) - rank(b.code);
      expect(order).toBeLessThanOrEqual(0);
    }
  });

  it('is not truncated at exactly the bound', () => {
    // 100 items × (a draft source text + a missing translation) = exactly 200 warnings.
    const items = Array.from({ length: 100 }, (_, i) =>
      item(i, { texts: [itemText('en', `i${String(i)}`, { state: 'draft' })] }),
    );
    const { validation } = evaluatePublication(
      input({ menus: [menu(0, { categories: [category(0, { items })] })] }),
    );
    expect(validation.totals.warning).toBe(200);
    expect(validation.findings).toHaveLength(200);
    expect(validation.truncated).toBe(false);
  });

  it('gives every finding the level fixed for its code', () => {
    for (const f of evaluatePublication(noisy()).validation.findings) {
      expect(f.level).toBe(PUBLICATION_FINDING_LEVELS[f.code]);
    }
  });
});

// ---------------------------------------------------------------------------------------------
// G-413 review amendments (owner directive, 2026-11-29)
// ---------------------------------------------------------------------------------------------

/** `n` items whose only text is a Hungarian one: each is one source_text_missing blocker. */
const itemsMissingSource = (n: number) =>
  Array.from({ length: n }, (_, i) => item(i, { texts: [itemText('hu', `t${String(i)}`)] }));

describe('G-413.1 — the finding cap never hides a blocking result', () => {
  it('counts a blocker that is not displayed, and still refuses publication', () => {
    // 250 source_text_missing blockers fill the display; a selection blocker ranks after them.
    const unsatisfiable = group(0, { minSelect: 3, maxSelect: 3 });
    const items = [...itemsMissingSource(250), item(250, { modifierGroups: [unsatisfiable] })];
    const { validation } = evaluatePublication(
      input({ menus: [menu(0, { categories: [category(0, { items })] })] }),
    );
    expect(validation.findings).toHaveLength(200);
    expect(validation.findings.every((f) => f.code === 'source_text_missing')).toBe(true);
    expect(validation.findings.some((f) => f.code === 'selection_unsatisfiable')).toBe(false);
    expect(validation.totals).toEqual({ blocker: 251, warning: 0, info: 0 });
    expect(validation.truncated).toBe(true);
    expect(validation.publishable).toBe(false);
    expect(publicationValidationSchema.safeParse(validation).success).toBe(true);
  });

  it('always displays a blocker when one exists: blockers sort before every warning', () => {
    // 400 warnings are produced before (in traversal) the only blocker.
    const items = [
      ...Array.from({ length: 200 }, (_, i) =>
        item(i, { texts: [itemText('en', `i${String(i)}`, { state: 'draft' })] }),
      ),
      ...itemsMissingSource(1).map((i) => ({ ...i, position: 200 })),
    ];
    const { validation } = evaluatePublication(
      input({ menus: [menu(0, { categories: [category(0, { items })] })] }),
    );
    expect(validation.totals).toEqual({ blocker: 1, warning: 400, info: 0 });
    expect(validation.findings[0]).toMatchObject({ level: 'blocker', code: 'source_text_missing' });
    expect(validation.truncated).toBe(true);
    expect(validation.publishable).toBe(false);
  });

  it('is exact at the boundary: 200 findings are not truncated, 201 are', () => {
    const at = (n: number) =>
      evaluatePublication(
        input({
          menus: [menu(0, { categories: [category(0, { items: itemsMissingSource(n) })] })],
        }),
      ).validation;
    const exact = at(200);
    expect([exact.findings.length, exact.totals.blocker, exact.truncated]).toEqual([
      200,
      200,
      false,
    ]);
    const over = at(201);
    expect([over.findings.length, over.totals.blocker, over.truncated]).toEqual([200, 201, true]);
    expect(over.publishable).toBe(false);
  });

  it('displays the same deterministic subset whatever the input order', () => {
    const state = input({
      menus: [menu(0, { categories: [category(0, { items: itemsMissingSource(260) })] })],
    });
    const reversed = structuredClone(state) as PublicationInput & { menus: MenuTree[] };
    for (const m of reversed.menus) for (const c of m.categories) c.items.reverse();
    const a = evaluatePublication(state).validation;
    expect(evaluatePublication(reversed).validation).toEqual(a);
    expect(evaluatePublication(state).validation).toEqual(a);
  });

  it('the response contract rejects totals, truncation or publishability that disagree', () => {
    const { validation } = evaluatePublication(
      input({
        menus: [menu(0, { categories: [category(0, { items: itemsMissingSource(201) })] })],
      }),
    );
    const bad = [
      { ...validation, truncated: false },
      { ...validation, publishable: true },
      { ...validation, totals: { ...validation.totals, blocker: 200 } },
      { ...validation, findings: validation.findings.slice(1) },
    ];
    for (const response of bad) {
      expect(publicationValidationSchema.safeParse(response).success).toBe(false);
    }
    expect(publicationValidationSchema.safeParse(validation).success).toBe(true);
    // Order: a warning displayed before a blocker is rejected.
    const mixed = evaluatePublication(
      input({ menus: [menu(0, { texts: [text('hu', 'csak')], categories: [category(0)] })] }),
    ).validation;
    expect(mixed.findings.map((f) => f.level)).toEqual(['blocker']);
    const unordered = evaluatePublication(
      input({
        menus: [
          menu(0, {
            texts: [text('hu', 'csak')],
            categories: [category(0, { items: [item(0, { availability: 'unavailable' })] })],
          }),
        ],
      }),
    ).validation;
    expect(unordered.findings.map((f) => f.level)).toEqual(['blocker', 'warning']);
    const swapped = { ...unordered, findings: [...unordered.findings].reverse() };
    expect(publicationValidationSchema.safeParse(swapped).success).toBe(false);
  });
});

describe('G-413.3 — selection satisfiability is structural, not availability', () => {
  const withGroup = (g: ModifierGroupView) =>
    input({
      menus: [
        menu(0, { categories: [category(0, { items: [item(0, { modifierGroups: [g] })] })] }),
      ],
    });

  it('accepts a group whose active options are all unavailable', () => {
    const options = [
      option(0, { availability: 'unavailable' }),
      option(1, { availability: 'unavailable' }),
    ];
    const { validation, snapshot } = evaluatePublication(
      withGroup(group(0, { minSelect: 2, maxSelect: 2, options })),
    );
    expect(validation.findings).toEqual([]);
    expect(validation.publishable).toBe(true);
    // Availability is published as recorded, not changed and not interpreted.
    const published = snapshot?.menus[0]?.categories[0]?.items[0]?.modifierGroups[0]?.options;
    expect(published?.map((o) => o.availability)).toEqual(['unavailable', 'unavailable']);
  });

  it('refuses a group whose active options cannot meet its rules, whatever their availability', () => {
    for (const availability of ['available', 'unavailable'] as const) {
      const g = group(0, { minSelect: 3, maxSelect: 3, options: [option(0, { availability })] });
      expect(codes(withGroup(g))).toEqual(['selection_unsatisfiable']);
    }
  });

  it('does not depend on the item being available either', () => {
    const g = group(0, { minSelect: 1, maxSelect: 1, options: [option(0)] });
    const state = input({
      menus: [
        menu(0, {
          categories: [
            category(0, {
              items: [item(0, { availability: 'unavailable', modifierGroups: [g] })],
            }),
          ],
        }),
      ],
    });
    expect(codes(state)).toEqual(['item_unavailable']);
  });
});

describe('G-413.4 — alt text in each locale the snapshot carries; no fallback assumed', () => {
  const withItem = (i: ItemView) =>
    input({ menus: [menu(0, { categories: [category(0, { items: [i] })] })] });

  it('an untranslated locale is a translation warning, not a missing-alt-text blocker', () => {
    const state = withItem(
      item(0, { mediaRef: 'media:soup', texts: [itemText('en', 'Soup', { altText: 'Soup' })] }),
    );
    const { validation, snapshot } = evaluatePublication(state);
    expect(validation.findings.map((f) => [f.level, f.code, f.locale])).toEqual([
      ['warning', 'translation_missing', 'hu'],
    ]);
    expect(validation.publishable).toBe(true);
    // Nothing is copied into the missing locale.
    expect(snapshot?.menus[0]?.categories[0]?.items[0]?.texts.map((t) => t.locale)).toEqual(['en']);
  });

  it('blocks the source locale too, and reports each locale in locale order', () => {
    const state = withItem(
      item(0, {
        mediaRef: 'media:soup',
        texts: [itemText('hu', 'Leves'), itemText('en', 'Soup')],
      }),
    );
    expect(evaluatePublication(state).validation.findings.map((f) => [f.code, f.locale])).toEqual([
      ['media_alt_text_missing', 'en'],
      ['media_alt_text_missing', 'hu'],
    ]);
  });

  it('follows the configured source locale', () => {
    const state = {
      ...withItem(
        item(0, { mediaRef: 'media:soup', texts: [itemText('hu', 'Leves', { altText: null })] }),
      ),
      settings: { ...settings, sourceLocale: 'hu' as const },
    };
    expect(codes(state)).toEqual(['media_alt_text_missing', 'translation_missing']);
  });

  it('asks for no alt text without an image', () => {
    expect(codes(withItem(item(0)))).toEqual([]);
  });
});

describe('G-413.5 — empty menus and empty categories are separate warnings', () => {
  it('warns about an active menu without categories, without blocking', () => {
    const empty = menu(0, { categories: [] });
    const { validation } = evaluatePublication(input({ menus: [empty, menu(1)] }));
    expect(validation.findings).toEqual([
      { level: 'warning', code: 'empty_menu', entity: { type: 'menu', id: empty.id } },
    ]);
    expect(validation.publishable).toBe(true);
  });

  it('does not warn about a menu that publishes an item, even only in a subcategory', () => {
    const top = category(0, { items: [] });
    const sub = category(0, { parentId: top.id, items: [item(0)] });
    expect(codes(input({ menus: [menu(0, { categories: [top, sub] })] }))).toEqual([]);
    expect(codes(input())).toEqual([]);
  });

  it('counts only active items: a menu whose items are all archived is empty', () => {
    const archived = { ...item(0), status: 'archived' as const, position: null };
    const m = menu(0, { categories: [category(0, { items: [archived] })] });
    expect(codes(input({ menus: [m] }))).toEqual([
      'empty_menu',
      'empty_category',
      'archived_excluded',
    ]);
  });

  it('ignores an archived menu (it is left out, not reported as empty)', () => {
    const archived = menu(null, { status: 'archived', categories: [] });
    expect(codes(input({ menus: [menu(0), archived] }))).toEqual(['archived_excluded']);
  });

  it('reports several empty menus in owner order, and never blocks', () => {
    const a = menu(0, { categories: [] });
    const b = menu(1, { categories: [] });
    const { validation } = evaluatePublication(input({ menus: [b, a] }));
    expect(validation.findings.map((f) => [f.code, f.entity?.id])).toEqual([
      ['empty_menu', a.id],
      ['empty_menu', b.id],
    ]);
    expect(validation.totals.blocker).toBe(0);
    expect(validation.publishable).toBe(true);
  });
});
