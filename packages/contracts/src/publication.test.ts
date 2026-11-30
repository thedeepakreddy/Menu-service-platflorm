// Publication contracts (Phase 8a.1; owner decisions P-1 – P-18).
import { describe, expect, it } from 'vitest';

import { errorCodes } from './errors.js';
import {
  FINDING_LEVELS,
  PUBLICATION_ERROR_CODES,
  PUBLICATION_ERROR_KINDS,
  PUBLICATION_FINDING_CODES,
  PUBLICATION_FINDING_LEVELS,
  PUBLICATION_LIMITS,
  PUBLICATION_SCHEMA_VERSION,
  PUBLICATION_HISTORY_PAGE,
  publicationFindingSchema,
  publicationHistoryQuerySchema,
  publicationHistorySchema,
  publicMenuSchema,
  publicationSnapshotSchema,
  publicationSummarySchema,
  publicationValidationSchema,
  publishRequestSchema,
  publishResultSchema,
  validatePublicationRequestSchema,
} from './publication.js';

const ok = (schema: { safeParse: (v: unknown) => { success: boolean } }, v: unknown) =>
  schema.safeParse(v).success;

const FP = 'a'.repeat(64);
const many = <T>(value: T, n: number): T[] => Array.from({ length: n }, () => value);

describe('publication limits and levels (P-8, P-16)', () => {
  it('holds the owner-approved bounds exactly', () => {
    expect(PUBLICATION_LIMITS).toEqual({
      maxActiveItems: 5_000,
      maxSnapshotBytes: 4_194_304,
      maxFindings: 200,
    });
    expect(PUBLICATION_SCHEMA_VERSION).toBe(1);
    expect(FINDING_LEVELS).toEqual(['blocker', 'warning', 'info']);
  });

  it('fixes every finding code to one level (a closed, stable vocabulary)', () => {
    expect(PUBLICATION_FINDING_LEVELS).toEqual({
      tenant_not_active: 'blocker',
      settings_missing: 'blocker',
      no_active_menu: 'blocker',
      source_text_missing: 'blocker',
      media_alt_text_missing: 'blocker',
      selection_unsatisfiable: 'blocker',
      publication_too_large: 'blocker',
      translation_missing: 'warning',
      text_not_reviewed: 'warning',
      allergen_facts_unconfirmed: 'warning',
      empty_menu: 'warning',
      empty_category: 'warning',
      item_unavailable: 'warning',
      content_unchanged: 'warning',
      archived_excluded: 'info',
    });
    expect(PUBLICATION_FINDING_CODES).toEqual(Object.keys(PUBLICATION_FINDING_LEVELS));
  });

  it('keeps safety and translation gaps as warnings, never blockers (P-4, P-7)', () => {
    for (const code of ['translation_missing', 'text_not_reviewed', 'allergen_facts_unconfirmed']) {
      expect(PUBLICATION_FINDING_LEVELS[code as keyof typeof PUBLICATION_FINDING_LEVELS]).toBe(
        'warning',
      );
    }
  });

  it('maps publishing refusals to existing P-108 codes', () => {
    expect(PUBLICATION_ERROR_KINDS).toEqual(['publication_blocked', 'fingerprint_stale']);
    expect(PUBLICATION_ERROR_CODES).toEqual({
      publication_blocked: 'UNPROCESSABLE_ENTITY',
      fingerprint_stale: 'CONFLICT',
    });
    for (const code of Object.values(PUBLICATION_ERROR_CODES)) {
      expect(errorCodes).toContain(code);
    }
  });
});

describe('request contracts (P-3, P-11)', () => {
  it('validation takes an empty body only', () => {
    expect(ok(validatePublicationRequestSchema, {})).toBe(true);
    expect(ok(validatePublicationRequestSchema, { tenantId: 'x' })).toBe(false);
    expect(ok(validatePublicationRequestSchema, null)).toBe(false);
  });

  it('publishing takes exactly one lowercase SHA-256 fingerprint', () => {
    expect(ok(publishRequestSchema, { fingerprint: FP })).toBe(true);
    for (const fingerprint of [
      'a'.repeat(63),
      'a'.repeat(65),
      'A'.repeat(64),
      'g'.repeat(64),
      '',
    ]) {
      expect(ok(publishRequestSchema, { fingerprint })).toBe(false);
    }
    expect(ok(publishRequestSchema, {})).toBe(false);
  });

  it('publishing accepts no actor, tenant, sequence or snapshot from the client', () => {
    for (const extra of ['actorAccountId', 'tenantId', 'sequence', 'snapshot', 'publishedAt']) {
      expect(ok(publishRequestSchema, { fingerprint: FP, [extra]: 'x' })).toBe(false);
    }
  });
});

describe('validation response contract (P-8)', () => {
  const finding = { level: 'warning', code: 'item_unavailable' } as const;
  const response = (findings: unknown[], extra: Record<string, unknown> = {}) => ({
    publishable: true,
    schemaVersion: 1,
    fingerprint: FP,
    activeItems: 1,
    serializedBytes: 100,
    totals: { blocker: 0, warning: findings.length, info: 0 },
    findings,
    truncated: false,
    ...extra,
  });

  it('bounds the number of findings', () => {
    expect(ok(publicationValidationSchema, response(Array(200).fill(finding)))).toBe(true);
    expect(ok(publicationValidationSchema, response(Array(201).fill(finding)))).toBe(false);
  });

  it('distinguishes totals, displayed findings and truncation (G-413.1)', () => {
    const blocker = { level: 'blocker', code: 'source_text_missing' } as const;
    const truncated = response([...many(blocker, 150), ...many(finding, 50)], {
      publishable: false,
      totals: { blocker: 150, warning: 300, info: 2 },
      truncated: true,
    });
    expect(ok(publicationValidationSchema, truncated)).toBe(true);
    // A response may not display warnings while a blocker exists: blockers sort first.
    const hidden = response(Array(200).fill(finding), {
      publishable: false,
      totals: { blocker: 1, warning: 200, info: 0 },
      truncated: true,
    });
    expect(ok(publicationValidationSchema, hidden)).toBe(false);
    const shown = response([blocker, ...many(finding, 199)], {
      publishable: false,
      totals: { blocker: 1, warning: 200, info: 0 },
      truncated: true,
    });
    expect(ok(publicationValidationSchema, shown)).toBe(true);
    const inconsistent = [
      { ...truncated, truncated: false },
      { ...truncated, publishable: true },
      { ...truncated, totals: { blocker: 150, warning: 50, info: 0 } }, // equals displayed: not truncated
      { ...truncated, findings: truncated.findings.slice(0, 199) },
      { ...truncated, findings: [...truncated.findings].reverse() },
      response([{ ...finding, level: 'blocker' }], { publishable: false }),
      response([], { fingerprint: null }),
      // Counts agree, but the level is not the one fixed for the code.
      response([{ level: 'blocker', code: 'item_unavailable' }], {
        publishable: false,
        totals: { blocker: 1, warning: 0, info: 0 },
      }),
    ];
    for (const v of inconsistent) expect(ok(publicationValidationSchema, v)).toBe(false);
  });

  it('is exact at 200 and 201 findings', () => {
    expect(ok(publicationValidationSchema, response(Array(200).fill(finding)))).toBe(true);
    const over = response(Array(200).fill(finding), {
      totals: { blocker: 0, warning: 201, info: 0 },
      truncated: true,
    });
    expect(ok(publicationValidationSchema, over)).toBe(true);
    expect(ok(publicationValidationSchema, { ...over, truncated: false })).toBe(false);
  });

  it('allows a null fingerprint and size only together with no snapshot', () => {
    expect(
      ok(publicationValidationSchema, response([], { fingerprint: null, serializedBytes: null })),
    ).toBe(true);
    expect(ok(publicationValidationSchema, response([], { schemaVersion: 2 }))).toBe(false);
    expect(ok(publicationValidationSchema, response([], { extra: true }))).toBe(false);
  });

  it('rejects unknown codes, unknown entity kinds and extra fields in a finding', () => {
    expect(ok(publicationFindingSchema, finding)).toBe(true);
    expect(ok(publicationFindingSchema, { ...finding, code: 'menu_certified' })).toBe(false);
    expect(ok(publicationFindingSchema, { ...finding, level: 'error' })).toBe(false);
    expect(
      ok(publicationFindingSchema, {
        ...finding,
        entity: { type: 'tenant', id: crypto.randomUUID() },
      }),
    ).toBe(false);
    expect(ok(publicationFindingSchema, { ...finding, message: 'free text' })).toBe(false);
  });
});

describe('snapshot contract, schema version 1 (P-9, P-13)', () => {
  const text = { locale: 'en', state: 'reviewed', name: 'Soup' };
  const itemText = { ...text, shortDescription: null, description: null, altText: null };
  const item = {
    texts: [itemText],
    price: { presentation: 'fixed', amountMinor: 1250 },
    availability: 'available',
    mediaRef: null,
    flags: { featured: false, new: false, seasonal: false },
    allergens: [{ allergen: 'milk', state: 'contains', confirmedAt: '2026-11-01T10:00:00.000Z' }],
    modifierGroups: [
      {
        texts: [text],
        required: true,
        minSelect: 1,
        maxSelect: 1,
        options: [{ texts: [text], priceDeltaMinor: 0, availability: 'available' }],
      },
    ],
  };
  const snapshot = {
    schemaVersion: 1,
    currency: 'EUR',
    sourceLocale: 'en',
    menus: [
      {
        texts: [text],
        categories: [
          { texts: [text], items: [item], subcategories: [{ texts: [text], items: [] }] },
        ],
      },
    ],
  };

  it('accepts a well-formed snapshot', () => {
    expect(ok(publicationSnapshotSchema, snapshot)).toBe(true);
  });

  it('has no place for record ids, tenant, account, version or confirmer', () => {
    const id = crypto.randomUUID();
    const withMenu = (extra: object) => ({
      ...snapshot,
      menus: [{ ...snapshot.menus[0], ...extra }],
    });
    expect(ok(publicationSnapshotSchema, { ...snapshot, tenantId: id })).toBe(false);
    expect(ok(publicationSnapshotSchema, withMenu({ id }))).toBe(false);
    expect(ok(publicationSnapshotSchema, withMenu({ version: 1 }))).toBe(false);
    const confirmer = {
      ...item,
      allergens: [{ ...item.allergens[0], confirmedBy: id }],
    };
    const withItem = (i: object) => ({
      ...snapshot,
      menus: [{ texts: [text], categories: [{ texts: [text], items: [i], subcategories: [] }] }],
    });
    expect(ok(publicationSnapshotSchema, withItem(item))).toBe(true);
    expect(ok(publicationSnapshotSchema, withItem(confirmer))).toBe(false);
    expect(ok(publicationSnapshotSchema, withItem({ ...item, id }))).toBe(false);
  });

  it('keeps the review state, and has no untranslated record (absence is untranslated)', () => {
    const withState = (state: string) => ({
      ...snapshot,
      menus: [{ texts: [{ ...text, state }], categories: [] }],
    });
    expect(ok(publicationSnapshotSchema, withState('draft'))).toBe(true);
    expect(ok(publicationSnapshotSchema, withState('untranslated'))).toBe(false);
  });

  it('nests categories two levels deep only (D-405)', () => {
    const deep = {
      ...snapshot,
      menus: [
        {
          texts: [text],
          categories: [
            {
              texts: [text],
              items: [],
              subcategories: [{ texts: [text], items: [], subcategories: [] }],
            },
          ],
        },
      ],
    };
    expect(ok(publicationSnapshotSchema, deep)).toBe(false);
  });

  it('rejects another schema version', () => {
    expect(ok(publicationSnapshotSchema, { ...snapshot, schemaVersion: 2 })).toBe(false);
  });
});

describe('history and publish result (P-2, P-12)', () => {
  const summary = {
    sequence: 1,
    fingerprint: FP,
    schemaVersion: 1,
    publishedAt: '2026-11-29T12:00:00.000Z',
    activeItems: 10,
    serializedBytes: 2048,
  };

  it('lists sequence, fingerprint, version, time and size, and nothing internal', () => {
    expect(ok(publicationSummarySchema, summary)).toBe(true);
    expect(ok(publicationSummarySchema, { ...summary, sequence: 0 })).toBe(false);
    expect(ok(publicationSummarySchema, { ...summary, tenantId: crypto.randomUUID() })).toBe(false);
    expect(ok(publicationSummarySchema, { ...summary, snapshot: {} })).toBe(false);
  });

  it('reports whether a publish created a new publication', () => {
    expect(ok(publishResultSchema, { ...summary, created: true })).toBe(true);
    expect(ok(publishResultSchema, { ...summary, created: false })).toBe(true);
    expect(ok(publishResultSchema, summary)).toBe(false);
  });
});

describe('owner history and public menu contracts (8a.3)', () => {
  const summary = {
    sequence: 3,
    fingerprint: FP,
    schemaVersion: 1,
    publishedAt: '2026-11-29T12:00:00.000Z',
    activeItems: 1,
    serializedBytes: 100,
  };

  it('bounds a history page and carries a continuation sequence', () => {
    expect(PUBLICATION_HISTORY_PAGE).toBe(50);
    expect(ok(publicationHistorySchema, { publications: [summary], nextBefore: null })).toBe(true);
    expect(
      ok(publicationHistorySchema, { publications: Array(50).fill(summary), nextBefore: 1 }),
    ).toBe(true);
    expect(
      ok(publicationHistorySchema, { publications: Array(51).fill(summary), nextBefore: 1 }),
    ).toBe(false);
    expect(
      ok(publicationHistorySchema, {
        publications: [{ ...summary, snapshot: 'x' }],
        nextBefore: null,
      }),
    ).toBe(false);
  });

  it('accepts only a positive sequence as the history query', () => {
    expect(ok(publicationHistoryQuerySchema, {})).toBe(true);
    expect(ok(publicationHistoryQuerySchema, { before: '12' })).toBe(true);
    for (const before of ['0', '-1', '1.5', 'x', '01', '12345678901']) {
      expect(ok(publicationHistoryQuerySchema, { before })).toBe(false);
    }
    expect(ok(publicationHistoryQuerySchema, { before: '2', limit: '5' })).toBe(false);
  });

  it('the public menu has no allergen facts and no internal fields (G-401)', () => {
    const t = { locale: 'en', state: 'reviewed', name: 'n' };
    const publicItem = {
      texts: [{ ...t, shortDescription: null, description: null, altText: null }],
      price: { presentation: 'fixed', amountMinor: 1 },
      availability: 'available',
      flags: { featured: false, new: false, seasonal: false },
      modifierGroups: [],
    };
    const menu = (i: object) => ({
      schemaVersion: 1,
      currency: 'EUR',
      sourceLocale: 'en',
      menus: [{ texts: [t], categories: [{ texts: [t], items: [i], subcategories: [] }] }],
    });
    expect(ok(publicMenuSchema, menu(publicItem))).toBe(true);
    expect(ok(publicMenuSchema, menu({ ...publicItem, allergens: [] }))).toBe(false);
    expect(ok(publicMenuSchema, { ...menu(publicItem), sequence: 1 })).toBe(false);
    expect(ok(publicMenuSchema, { ...menu(publicItem), fingerprint: FP })).toBe(false);
    // D-048.3: no media reference in the public menu, not even null.
    expect(ok(publicMenuSchema, menu({ ...publicItem, mediaRef: null }))).toBe(false);
    expect(ok(publicMenuSchema, menu({ ...publicItem, mediaRef: 'media:x' }))).toBe(false);
  });
});
