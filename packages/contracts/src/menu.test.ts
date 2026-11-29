// Menu-domain contracts (Phase 4 M4.1; D-043, docs/architecture/phase-4-plan.md §5, §9).
import { describe, expect, it } from 'vitest';

import { errorCodes } from './errors.js';
import {
  ALLERGEN_CODES,
  CURRENCIES,
  MENU_ERROR_CODES,
  MENU_ERROR_KINDS,
  MENU_LIMITS,
  allergenCodeSchema,
  allergenStateSchema,
  confirmAllergenRequestSchema,
  createCategoryRequestSchema,
  createItemRequestSchema,
  createMenuRequestSchema,
  createMenuSettingsRequestSchema,
  createModifierGroupRequestSchema,
  currencyCodeSchema,
  altTextSchema,
  descriptionSchema,
  isValidAmountForCurrency,
  itemTextSchema,
  lifecycleRequestSchema,
  mediaRefSchema,
  menuActivityActionSchema,
  menuNameSchema,
  priceSchema,
  priceSchemaFor,
  reorderRequestSchema,
  saveItemTextRequestSchema,
  shortDescriptionSchema,
  textStateInputSchema,
  updateItemRequestSchema,
  updateMenuSettingsRequestSchema,
  updateModifierGroupRequestSchema,
  updateModifierOptionRequestSchema,
} from './menu.js';

const ok = (schema: { safeParse: (v: unknown) => { success: boolean } }, v: unknown) =>
  schema.safeParse(v).success;
const ID = '5f0c2a52-8a54-4c5e-9d55-3f3a1b6f8a10';
const ID2 = '6a1d3b63-9b65-4d6f-8e66-4a4b2c7a9b21';
const name = (n = 'Lángos') => ({ locale: 'hu', state: 'draft', name: n });
const option = (delta = 0) => ({
  text: name('Extra'),
  priceDeltaMinor: delta,
  availability: 'available',
});
const group = (over: Record<string, unknown> = {}) => ({
  text: name('Size'),
  required: true,
  minSelect: 1,
  maxSelect: 1,
  options: [option(), option(200)],
  ...over,
});
const item = (over: Record<string, unknown> = {}) => ({
  text: { locale: 'en', state: 'reviewed', name: 'Goulash soup' },
  price: { presentation: 'fixed', amountMinor: 249000 },
  availability: 'available',
  ...over,
});

describe('limits (D-418/D-428; plan §5)', () => {
  it('names are 1–120 code points after trimming, for every record type', () => {
    expect(ok(menuNameSchema, 'a')).toBe(true);
    expect(ok(menuNameSchema, 'a'.repeat(120))).toBe(true);
    expect(ok(menuNameSchema, 'a'.repeat(121))).toBe(false);
    expect(ok(menuNameSchema, '   ')).toBe(false);
    expect(menuNameSchema.parse('  Kávé  ')).toBe('Kávé');
    expect(MENU_LIMITS.nameMax).toBe(120); // never reduced below the approved value
  });

  it('counts code points like PostgreSQL length(), not UTF-16 units', () => {
    // 120 emoji are 240 UTF-16 units but 120 characters: accepted, as the database would.
    expect(ok(menuNameSchema, '🍷'.repeat(120))).toBe(true);
    expect(ok(menuNameSchema, '🍷'.repeat(121))).toBe(false);
  });

  it('rejects control characters; descriptions allow line feeds only', () => {
    expect(ok(menuNameSchema, 'Soup\u0000')).toBe(false);
    expect(ok(menuNameSchema, 'Soup\nof the day')).toBe(false);
    expect(ok(descriptionSchema, 'Line one\nLine two')).toBe(true);
    expect(ok(descriptionSchema, 'Tab\there')).toBe(false);
    expect(ok(descriptionSchema, 'CR\r\nLF')).toBe(false);
    expect(ok(descriptionSchema, 'x'.repeat(2000))).toBe(true);
    expect(ok(descriptionSchema, 'x'.repeat(2001))).toBe(false);
  });

  it('short descriptions and alt text: at most 500 each (owner-approved; never narrowed)', () => {
    expect(MENU_LIMITS.shortDescriptionMax).toBe(500);
    expect(MENU_LIMITS.altTextMax).toBe(500);
    const t = (over: Record<string, unknown>) => ({
      locale: 'en',
      state: 'draft',
      name: 'x',
      ...over,
    });
    for (const [field, schema] of [
      ['shortDescription', shortDescriptionSchema],
      ['altText', altTextSchema],
    ] as const) {
      // Boundary on the field schema itself …
      expect(ok(schema, 'x'.repeat(500)), field).toBe(true);
      expect(ok(schema, 'x'.repeat(501)), field).toBe(false);
      // … counted in code points, like the database …
      expect(ok(schema, '🍷'.repeat(500)), field).toBe(true);
      expect(ok(schema, '🍷'.repeat(501)), field).toBe(false);
      // … and inside the item text payload that carries it.
      expect(ok(itemTextSchema, t({ [field]: 'x'.repeat(500) })), field).toBe(true);
      expect(ok(itemTextSchema, t({ [field]: 'x'.repeat(501) })), field).toBe(false);
    }
  });
});

describe('money (D-407, D-423)', () => {
  it('amounts are integer minor units: no floats, strings or coercion', () => {
    expect(ok(priceSchema, { presentation: 'fixed', amountMinor: 1250 })).toBe(true);
    expect(ok(priceSchema, { presentation: 'fixed', amountMinor: 12.5 })).toBe(false);
    expect(ok(priceSchema, { presentation: 'fixed', amountMinor: '1250' })).toBe(false);
    expect(ok(priceSchema, { presentation: 'fixed', amountMinor: -1 })).toBe(false);
    expect(
      ok(priceSchema, { presentation: 'fixed', amountMinor: MENU_LIMITS.priceMinorMax + 1 }),
    ).toBe(false);
  });

  it('presentation decides whether an amount exists', () => {
    expect(ok(priceSchema, { presentation: 'from', amountMinor: 0 })).toBe(true);
    expect(ok(priceSchema, { presentation: 'fixed' })).toBe(false);
    expect(ok(priceSchema, { presentation: 'price_on_request' })).toBe(true);
    expect(ok(priceSchema, { presentation: 'price_on_request', amountMinor: 100 })).toBe(false);
    expect(ok(priceSchema, { presentation: 'market_price', amountMinor: 100 })).toBe(false);
  });

  it('currency precision: HUF in whole forints, EUR in cents', () => {
    expect(CURRENCIES).toEqual({
      EUR: { exponent: 2, minorStep: 1 },
      HUF: { exponent: 2, minorStep: 100 },
    });
    expect(isValidAmountForCurrency(249000, 'HUF')).toBe(true);
    expect(isValidAmountForCurrency(249050, 'HUF')).toBe(false);
    expect(isValidAmountForCurrency(1299, 'EUR')).toBe(true);
    expect(ok(priceSchemaFor('HUF'), { presentation: 'fixed', amountMinor: 249000 })).toBe(true); // 2,490 Ft
    expect(ok(priceSchemaFor('HUF'), { presentation: 'fixed', amountMinor: 2490 })).toBe(false); // 24.90 Ft
    expect(ok(priceSchemaFor('HUF'), { presentation: 'price_on_request' })).toBe(true);
  });

  it('only EUR and HUF, in ISO 4217 upper case', () => {
    expect(ok(currencyCodeSchema, 'EUR')).toBe(true);
    expect(ok(currencyCodeSchema, 'eur')).toBe(false);
    expect(ok(currencyCodeSchema, 'USD')).toBe(false);
  });

  it('price deltas may be negative, within ±9,999,999', () => {
    expect(
      ok(updateModifierOptionRequestSchema, { expectedVersion: 1, priceDeltaMinor: -500 }),
    ).toBe(true);
    expect(
      ok(updateModifierOptionRequestSchema, { expectedVersion: 1, priceDeltaMinor: 10_000_000 }),
    ).toBe(false);
    expect(
      ok(updateModifierOptionRequestSchema, { expectedVersion: 1, priceDeltaMinor: 1.5 }),
    ).toBe(false);
  });
});

describe('allergens (D-410, D-426)', () => {
  it('exactly the EU 14 categories, nothing else', () => {
    expect(ALLERGEN_CODES).toHaveLength(14);
    expect(new Set(ALLERGEN_CODES).size).toBe(14);
    expect(ok(allergenCodeSchema, 'milk')).toBe(true);
    expect(ok(allergenCodeSchema, 'vegan')).toBe(false);
    expect(ok(allergenCodeSchema, 'gluten_free')).toBe(false);
  });

  it('four states; no "free from" claim exists', () => {
    expect(allergenStateSchema.options).toEqual([
      'contains',
      'may_contain',
      'confirmed_absent',
      'unknown',
    ]);
    expect(ok(allergenStateSchema, 'free_from')).toBe(false);
  });

  it('provenance never comes from the client', () => {
    expect(ok(confirmAllergenRequestSchema, { state: 'contains', expectedVersion: null })).toBe(
      true,
    );
    expect(ok(confirmAllergenRequestSchema, { state: 'contains', expectedVersion: 3 })).toBe(true);
    for (const forged of ['confirmedBy', 'confirmedAt', 'tenantId', 'source']) {
      expect(
        ok(confirmAllergenRequestSchema, {
          state: 'contains',
          expectedVersion: null,
          [forged]: 'x',
        }),
        forged,
      ).toBe(false);
    }
    // A state must be chosen explicitly; there is no default.
    expect(ok(confirmAllergenRequestSchema, { expectedVersion: null })).toBe(false);
  });
});

describe('modifier groups (D-408)', () => {
  it('accepts valid selection rules', () => {
    expect(ok(createModifierGroupRequestSchema, group())).toBe(true);
    expect(
      ok(createModifierGroupRequestSchema, group({ required: false, minSelect: 0, maxSelect: 2 })),
    ).toBe(true);
  });

  it('refuses min > max, required with min 0, and max above the option count', () => {
    expect(ok(createModifierGroupRequestSchema, group({ minSelect: 2, maxSelect: 1 }))).toBe(false);
    expect(ok(createModifierGroupRequestSchema, group({ required: true, minSelect: 0 }))).toBe(
      false,
    );
    expect(ok(createModifierGroupRequestSchema, group({ maxSelect: 3 }))).toBe(false);
    expect(
      ok(updateModifierGroupRequestSchema, { expectedVersion: 1, minSelect: 3, maxSelect: 2 }),
    ).toBe(false);
    expect(ok(updateModifierGroupRequestSchema, { expectedVersion: 1 })).toBe(false);
  });

  it('1–30 options per group payload; max select ≤ 30', () => {
    expect(ok(createModifierGroupRequestSchema, group({ options: [] }))).toBe(false);
    const many = Array.from({ length: 31 }, () => option());
    expect(ok(createModifierGroupRequestSchema, group({ options: many }))).toBe(false);
    expect(ok(createModifierGroupRequestSchema, group({ maxSelect: 31, options: many }))).toBe(
      false,
    );
  });

  it('the largest group payload fits the 32 KB request body limit', () => {
    const longName = 'ő'.repeat(MENU_LIMITS.nameMax);
    const payload = group({
      text: { locale: 'hu', state: 'reviewed', name: longName },
      required: false,
      minSelect: 0,
      maxSelect: 30,
      options: Array.from({ length: 30 }, () => ({
        text: { locale: 'hu', state: 'reviewed', name: longName },
        priceDeltaMinor: -9_999_999,
        availability: 'unavailable',
      })),
    });
    expect(ok(createModifierGroupRequestSchema, payload)).toBe(true);
    expect(new TextEncoder().encode(JSON.stringify(payload)).length).toBeLessThan(32 * 1024);
  });
});

describe('items, texts and media (D-405, D-409, D-411, D-412, D-413)', () => {
  it('a valid item', () => {
    expect(ok(createItemRequestSchema, item())).toBe(true);
    expect(
      ok(createItemRequestSchema, item({ flags: { featured: true, new: false, seasonal: true } })),
    ).toBe(true);
  });

  it('only the three approved flags; no "popular", no free tags', () => {
    expect(
      ok(
        createItemRequestSchema,
        item({ flags: { featured: true, new: false, seasonal: false, popular: true } }),
      ),
    ).toBe(false);
    expect(ok(createItemRequestSchema, item({ tags: ['spicy'] }))).toBe(false);
  });

  it('media references are opaque tokens, never URLs, and need alt text', () => {
    expect(ok(mediaRefSchema, 'media:2026:abc-123')).toBe(true);
    expect(ok(mediaRefSchema, 'https://evil.example/x.png')).toBe(false);
    expect(ok(mediaRefSchema, '../etc/passwd')).toBe(false);
    expect(ok(createItemRequestSchema, item({ mediaRef: 'media:abc' }))).toBe(false);
    expect(
      ok(
        createItemRequestSchema,
        item({
          mediaRef: 'media:abc',
          text: { locale: 'en', state: 'draft', name: 'Soup', altText: 'A bowl of soup' },
        }),
      ),
    ).toBe(true);
  });

  it('text states: clients save draft or reviewed; "untranslated" is never stored', () => {
    expect(textStateInputSchema.options).toEqual(['draft', 'reviewed']);
    expect(
      ok(saveItemTextRequestSchema, {
        expectedVersion: 1,
        text: { locale: 'hu', state: 'untranslated', name: 'x' },
      }),
    ).toBe(false);
    expect(
      ok(saveItemTextRequestSchema, {
        expectedVersion: 1,
        text: { locale: 'de', state: 'draft', name: 'x' },
      }),
    ).toBe(false);
    expect(
      ok(saveItemTextRequestSchema, {
        expectedVersion: 1,
        text: { locale: 'hu', state: 'reviewed', name: 'Gulyásleves' },
      }),
    ).toBe(true);
  });

  it('prices and allergens are structured, never part of translated text', () => {
    expect(
      ok(saveItemTextRequestSchema, {
        expectedVersion: 1,
        text: { locale: 'en', state: 'draft', name: 'x', price: 100 },
      }),
    ).toBe(false);
    expect(
      ok(saveItemTextRequestSchema, {
        expectedVersion: 1,
        text: { locale: 'en', state: 'draft', name: 'x', allergens: ['milk'] },
      }),
    ).toBe(false);
  });

  it('an update must change something and state its version', () => {
    expect(ok(updateItemRequestSchema, { expectedVersion: 2, categoryId: ID })).toBe(true);
    expect(ok(updateItemRequestSchema, { expectedVersion: 2, mediaRef: null })).toBe(true);
    expect(ok(updateItemRequestSchema, { expectedVersion: 2 })).toBe(false);
    expect(ok(updateItemRequestSchema, { categoryId: ID })).toBe(false);
    expect(ok(updateItemRequestSchema, { expectedVersion: 0, categoryId: ID })).toBe(false);
  });
});

describe('mass assignment and tenancy (D-401; SRC-416)', () => {
  it('no payload accepts tenant, id, version, status, position or timestamps', () => {
    const forgedKeys = [
      'tenantId',
      'tenant_id',
      'id',
      'version',
      'status',
      'position',
      'createdAt',
      'archivedAt',
    ];
    const cases: [
      string,
      { safeParse: (v: unknown) => { success: boolean } },
      Record<string, unknown>,
    ][] = [
      ['menu', createMenuRequestSchema, { text: name() }],
      ['category', createCategoryRequestSchema, { text: name() }],
      ['item', createItemRequestSchema, item()],
      ['group', createModifierGroupRequestSchema, group()],
      ['settings', createMenuSettingsRequestSchema, { currency: 'HUF', sourceLocale: 'hu' }],
    ];
    for (const [label, schema, valid] of cases) {
      expect(ok(schema, valid), label).toBe(true);
      for (const key of forgedKeys)
        expect(ok(schema, { ...valid, [key]: 'x' }), `${label}.${key}`).toBe(false);
    }
  });
});

describe('ordering, lifecycle and settings (D-406, D-414, D-415, D-423)', () => {
  it('reorder lists are unique, versioned and bounded by the request size', () => {
    const entry = (id: string) => ({ id, expectedVersion: 1 });
    expect(ok(reorderRequestSchema, { order: [entry(ID), entry(ID2)] })).toBe(true);
    expect(ok(reorderRequestSchema, { order: [entry(ID), entry(ID)] })).toBe(false);
    expect(ok(reorderRequestSchema, { order: [] })).toBe(false);
    expect(ok(reorderRequestSchema, { order: [{ id: ID }] })).toBe(false);
    expect(ok(reorderRequestSchema, { order: [{ id: 'not-a-uuid', expectedVersion: 1 }] })).toBe(
      false,
    );
  });

  it('archive and restore need the version; there is no delete contract', () => {
    expect(ok(lifecycleRequestSchema, { expectedVersion: 4 })).toBe(true);
    expect(ok(lifecycleRequestSchema, {})).toBe(false);
  });

  it('settings: currency and source locale, changed only with a version', () => {
    expect(ok(updateMenuSettingsRequestSchema, { expectedVersion: 1, currency: 'EUR' })).toBe(true);
    expect(ok(updateMenuSettingsRequestSchema, { expectedVersion: 1 })).toBe(false);
    expect(ok(createMenuSettingsRequestSchema, { currency: 'HUF', sourceLocale: 'de' })).toBe(
      false,
    );
  });
});

describe('activity and errors (D-416, D-417, D-427)', () => {
  it('activity actions form a closed vocabulary', () => {
    expect(ok(menuActivityActionSchema, 'allergen.confirmed')).toBe(true);
    expect(ok(menuActivityActionSchema, 'menu.published')).toBe(true); // P-17 amendment (8a.1)
    expect(ok(menuActivityActionSchema, 'menu.unpublished')).toBe(false); // no unpublish (P-2)
    expect(ok(menuActivityActionSchema, 'menu.rolled_back')).toBe(false); // no rollback (P-2)
    expect(ok(menuActivityActionSchema, 'menu.deleted')).toBe(false); // no hard deletion
  });

  it('every domain error maps to an existing P-108 code', () => {
    for (const kind of MENU_ERROR_KINDS) {
      expect(errorCodes, kind).toContain(MENU_ERROR_CODES[kind]);
    }
    expect(MENU_ERROR_CODES.version_conflict).toBe('CONFLICT');
    expect(MENU_ERROR_CODES.not_found).toBe('NOT_FOUND');
    expect(MENU_ERROR_CODES.invalid_request).toBe('BAD_REQUEST');
  });

  it('the M4.3 amendment adds exactly limit_reached and active_children, both 422', () => {
    expect(MENU_ERROR_KINDS).toHaveLength(13);
    expect(MENU_ERROR_CODES.limit_reached).toBe('UNPROCESSABLE_ENTITY');
    expect(MENU_ERROR_CODES.active_children).toBe('UNPROCESSABLE_ENTITY');
    // The M4.1 mappings are unchanged.
    expect(MENU_ERROR_CODES.position_conflict).toBe('CONFLICT');
    expect(MENU_ERROR_CODES.archived_parent).toBe('UNPROCESSABLE_ENTITY');
    expect(MENU_ERROR_CODES.alt_text_required).toBe('UNPROCESSABLE_ENTITY');
  });
});
