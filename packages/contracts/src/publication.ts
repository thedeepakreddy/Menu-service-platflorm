import { z } from 'zod';

import type { ErrorCode } from './errors.js';
import {
  ALLERGEN_CODES,
  allergenStateSchema,
  availabilitySchema,
  currencyCodeSchema,
  itemFlagsSchema,
  menuLocaleSchema,
  pricePresentationSchema,
  recordIdSchema,
} from './menu.js';

// ---------------------------------------------------------------------------------------------
// Phase 8a.1 — publication contracts and validation policy (owner decisions P-1 – P-18, 8a.0).
// Contracts only: no persistence, route or public delivery here (8a.2 – 8a.5).
// ---------------------------------------------------------------------------------------------

/** Snapshot schema version (P-9). A change to the snapshot shape needs a new version. */
export const PUBLICATION_SCHEMA_VERSION = 1;

/**
 * Publication bounds.
 * - `maxActiveItems` and `maxSnapshotBytes` are owner-approved (P-16, both blockers). Bytes are the
 *   exact UTF-8 length of the canonical serialized snapshot; equal to the limit is allowed.
 * - `maxFindings` bounds a validation response (P-8: findings capped, totals always complete).
 */
export const PUBLICATION_LIMITS = {
  maxActiveItems: 5_000,
  maxSnapshotBytes: 4 * 1024 * 1024,
  maxFindings: 200,
} as const;

/** Finding levels (Doc 04 §15.2: blocking errors, warnings, informational notes; P-8). */
export const FINDING_LEVELS = ['blocker', 'warning', 'info'] as const;
export const findingLevelSchema = z.enum(FINDING_LEVELS);
export type FindingLevel = z.infer<typeof findingLevelSchema>;

/**
 * Stable finding codes and their fixed level (P-8, as approved in the 8a.0 report §5; `empty_menu`
 * added by the G-413.5 review amendment). The order here is the deterministic order of findings
 * within a level.
 *
 * `selection_unsatisfiable` is structural only (G-413.3): the configured rules of an active group
 * cannot be met by its active options. It does not consider availability and says nothing about
 * stock, inventory or orderability.
 */
export const PUBLICATION_FINDING_LEVELS = {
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
} as const satisfies Record<string, FindingLevel>;
export type PublicationFindingCode = keyof typeof PUBLICATION_FINDING_LEVELS;
export const PUBLICATION_FINDING_CODES = Object.keys(
  PUBLICATION_FINDING_LEVELS,
) as PublicationFindingCode[];
export const publicationFindingCodeSchema = z.enum(
  PUBLICATION_FINDING_CODES as [PublicationFindingCode, ...PublicationFindingCode[]],
);

/** Record kinds a finding may point to (owner-only response; ids are internal, D-421). */
export const publicationEntityTypeSchema = z.enum([
  'menu',
  'category',
  'item',
  'modifier_group',
  'modifier_option',
]);
export type PublicationEntityType = z.infer<typeof publicationEntityTypeSchema>;

/** SHA-256 of the canonical snapshot, lowercase hex (P-9, P-11, P-12). */
export const publicationFingerprintSchema = z.string().regex(/^[0-9a-f]{64}$/);

export const publicationFindingSchema = z
  .object({
    level: findingLevelSchema,
    code: publicationFindingCodeSchema,
    entity: z.object({ type: publicationEntityTypeSchema, id: recordIdSchema }).strict().optional(),
    locale: menuLocaleSchema.optional(),
    /** publication_too_large only: which bound, its limit and the measured value. */
    detail: z
      .object({
        measure: z.enum(['active_items', 'serialized_bytes']),
        limit: z.int().min(1),
        actual: z.int().min(0),
      })
      .strict()
      .optional(),
    /** archived_excluded only: how many archived records were left out. */
    count: z.int().min(1).optional(),
  })
  .strict();
export type PublicationFinding = z.infer<typeof publicationFindingSchema>;

/**
 * The validation response (P-3): bounded findings, complete totals, the fingerprint and size of
 * the snapshot that publishing this state would create. Without menu settings no snapshot can be
 * built (it needs the currency and source locale): `fingerprint` and `serializedBytes` are then
 * null and `settings_missing` blocks.
 *
 * Bounded output (P-8, G-413.1). Every finding is evaluated before the list is cut:
 * - `totals` counts every finding by level, displayed or not;
 * - `findings` is the displayed subset: the first `maxFindings` in the deterministic order
 *   (level, then code order, then owner order);
 * - `truncated` is true exactly when the totals exceed what is displayed;
 * - `publishable` follows `totals.blocker`, never the displayed list, so a blocker that is not
 *   displayed still prevents publication.
 * The refinement below rejects any response in which these disagree.
 */
export const publicationValidationSchema = z
  .object({
    publishable: z.boolean(),
    schemaVersion: z.literal(PUBLICATION_SCHEMA_VERSION),
    fingerprint: publicationFingerprintSchema.nullable(),
    activeItems: z.int().min(0),
    serializedBytes: z.int().min(0).nullable(),
    totals: z
      .object({ blocker: z.int().min(0), warning: z.int().min(0), info: z.int().min(0) })
      .strict(),
    findings: z.array(publicationFindingSchema).max(PUBLICATION_LIMITS.maxFindings),
    truncated: z.boolean(),
  })
  .strict()
  .superRefine((v, ctx) => {
    const total = v.totals.blocker + v.totals.warning + v.totals.info;
    const fail = (message: string) => {
      ctx.addIssue({ code: 'custom', message });
    };
    if (v.truncated !== total > PUBLICATION_LIMITS.maxFindings) {
      fail('truncated must say whether the totals exceed the displayed findings');
    }
    if (v.publishable !== (v.totals.blocker === 0)) {
      fail('publishable must follow the blocker total');
    }
    // The displayed list is a prefix of the complete ordered list, so its count per level is
    // fixed by the totals: blockers first, then warnings, then information. This also fixes its
    // length at min(total, maxFindings).
    let room = PUBLICATION_LIMITS.maxFindings;
    for (const level of FINDING_LEVELS) {
      const expected = Math.min(v.totals[level], room);
      room -= expected;
      if (v.findings.filter((f) => f.level === level).length !== expected) {
        fail('displayed findings must be the first of the complete ordered list');
      }
    }
    const rank = (f: PublicationFinding) =>
      FINDING_LEVELS.indexOf(f.level) * 1000 + PUBLICATION_FINDING_CODES.indexOf(f.code);
    if (
      v.findings.some((f, i) => i > 0 && rank(v.findings[i - 1] as PublicationFinding) > rank(f))
    ) {
      fail('findings must be in level and code order');
    }
    if (v.findings.some((f) => f.level !== PUBLICATION_FINDING_LEVELS[f.code])) {
      fail('a finding must carry the level fixed for its code');
    }
    if ((v.fingerprint === null) !== (v.serializedBytes === null)) {
      fail('fingerprint and size are both present or both absent');
    }
  });
export type PublicationValidation = z.infer<typeof publicationValidationSchema>;

/** Validation takes no input: the tenant comes from the route, the actor from the session. */
export const validatePublicationRequestSchema = z.object({}).strict();

/**
 * Publishing names the fingerprint the owner validated (P-11): a changed draft is a stale
 * fingerprint (409). Publishing the active fingerprint is idempotent (P-12). No actor, tenant or
 * snapshot is accepted from the client.
 */
export const publishRequestSchema = z
  .object({ fingerprint: publicationFingerprintSchema })
  .strict();

/**
 * Refusals of the publishing operation (P-3, P-11), mapped to existing P-108 codes; the envelope
 * is unchanged and clients see only the code. Kept apart from MENU_ERROR_KINDS until the
 * operation exists (8a.2).
 * - `publication_blocked`: the current state has at least one blocker.
 * - `fingerprint_stale`: the draft changed since the fingerprint was validated.
 */
export const PUBLICATION_ERROR_KINDS = ['publication_blocked', 'fingerprint_stale'] as const;
export type PublicationErrorKind = (typeof PUBLICATION_ERROR_KINDS)[number];
export const PUBLICATION_ERROR_CODES: Readonly<Record<PublicationErrorKind, ErrorCode>> = {
  publication_blocked: 'UNPROCESSABLE_ENTITY',
  fingerprint_stale: 'CONFLICT',
};

/** One publication, as listed in the read-only history (P-2). */
export const publicationSummarySchema = z
  .object({
    sequence: z.int().min(1),
    fingerprint: publicationFingerprintSchema,
    schemaVersion: z.int().min(1),
    publishedAt: z.iso.datetime(),
    activeItems: z.int().min(0),
    serializedBytes: z.int().min(0),
  })
  .strict();
export type PublicationSummary = z.infer<typeof publicationSummarySchema>;

/** Publish result: the active publication; `created` is false for an idempotent repeat (P-12). */
export const publishResultSchema = publicationSummarySchema
  .extend({ created: z.boolean() })
  .strict();
export type PublishResult = z.infer<typeof publishResultSchema>;

// ---------------------------------------------------------------------------------------------
// Snapshot payload, schema version 1 (P-1, P-5, P-6, P-9, P-13)
//
// One tenant-wide snapshot of all active menus. Active records only, in owner-defined order
// (array order). No record UUID, tenant id or account id appears anywhere in it. Texts keep
// their review state; a locale without a text record is simply absent (untranslated). Allergen
// facts are preserved as confirmed, never inferred; their customer-facing display stays gated by
// G-401 (decided in public delivery, 8a.5).
// ---------------------------------------------------------------------------------------------

const snapshotNameTextSchema = z
  .object({ locale: menuLocaleSchema, state: z.enum(['draft', 'reviewed']), name: z.string() })
  .strict();

const snapshotItemTextSchema = snapshotNameTextSchema
  .extend({
    shortDescription: z.string().nullable(),
    description: z.string().nullable(),
    altText: z.string().nullable(),
  })
  .strict();

const snapshotOptionSchema = z
  .object({
    texts: z.array(snapshotNameTextSchema),
    priceDeltaMinor: z.int(),
    availability: availabilitySchema,
  })
  .strict();

const snapshotGroupSchema = z
  .object({
    texts: z.array(snapshotNameTextSchema),
    required: z.boolean(),
    minSelect: z.int().min(0),
    maxSelect: z.int().min(0),
    options: z.array(snapshotOptionSchema),
  })
  .strict();

const snapshotAllergenSchema = z
  .object({
    allergen: z.enum(ALLERGEN_CODES),
    state: allergenStateSchema,
    confirmedAt: z.iso.datetime(),
  })
  .strict();

const snapshotItemSchema = z
  .object({
    texts: z.array(snapshotItemTextSchema),
    price: z
      .object({ presentation: pricePresentationSchema, amountMinor: z.int().min(0).nullable() })
      .strict(),
    availability: availabilitySchema,
    mediaRef: z.string().nullable(),
    flags: itemFlagsSchema,
    allergens: z.array(snapshotAllergenSchema),
    modifierGroups: z.array(snapshotGroupSchema),
  })
  .strict();

const snapshotSubcategorySchema = z
  .object({ texts: z.array(snapshotNameTextSchema), items: z.array(snapshotItemSchema) })
  .strict();

const snapshotCategorySchema = snapshotSubcategorySchema
  .extend({ subcategories: z.array(snapshotSubcategorySchema) })
  .strict();

export const publicationSnapshotSchema = z
  .object({
    schemaVersion: z.literal(PUBLICATION_SCHEMA_VERSION),
    currency: currencyCodeSchema,
    sourceLocale: menuLocaleSchema,
    menus: z.array(
      z
        .object({
          texts: z.array(snapshotNameTextSchema),
          categories: z.array(snapshotCategorySchema),
        })
        .strict(),
    ),
  })
  .strict();
export type PublicationSnapshot = z.infer<typeof publicationSnapshotSchema>;

// ---------------------------------------------------------------------------------------------
// Phase 8a.3 — owner history page and public delivery (P-2, P-13 – P-15; G-401; D-048)
// ---------------------------------------------------------------------------------------------

/** Owner history page size (D-048): newest first, at most this many per page. */
export const PUBLICATION_HISTORY_PAGE = 50;

/** Owner history (P-2, read only): newest first; `nextBefore` continues with older ones. */
export const publicationHistorySchema = z
  .object({
    publications: z.array(publicationSummarySchema).max(PUBLICATION_HISTORY_PAGE),
    nextBefore: z.int().min(1).nullable(),
  })
  .strict();
export type PublicationHistory = z.infer<typeof publicationHistorySchema>;

/** `?before=<sequence>` on the history route: an optional positive sequence number. */
export const publicationHistoryQuerySchema = z
  .object({
    before: z
      .string()
      .regex(/^[1-9]\d{0,9}$/)
      .optional(),
  })
  .strict();

/**
 * The public menu (P-13): the active publication's snapshot WITHOUT allergen facts. G-401 (legal
 * review of the allergen taxonomy and wording) is open, so customer-facing allergen display is
 * not allowed: this schema has no place for allergen facts at all, and is strict at every
 * level, so a response carrying them cannot validate. Showing them later needs the G-401
 * decision and a new contract version. No record id, tenant id, account id, sequence or
 * fingerprint appears. D-048.3 (owner, 2026-11-30): no media reference either (`mediaRef` is an
 * internal token until media infrastructure and its security contract are approved).
 */
const publicItemSchema = snapshotItemSchema.omit({ allergens: true, mediaRef: true }).strict();
const publicSubcategorySchema = z
  .object({ texts: z.array(snapshotNameTextSchema), items: z.array(publicItemSchema) })
  .strict();
const publicCategorySchema = publicSubcategorySchema
  .extend({ subcategories: z.array(publicSubcategorySchema) })
  .strict();
export const publicMenuSchema = z
  .object({
    schemaVersion: z.literal(PUBLICATION_SCHEMA_VERSION),
    currency: currencyCodeSchema,
    sourceLocale: menuLocaleSchema,
    menus: z.array(
      z
        .object({
          texts: z.array(snapshotNameTextSchema),
          categories: z.array(publicCategorySchema),
        })
        .strict(),
    ),
  })
  .strict();
export type PublicMenu = z.infer<typeof publicMenuSchema>;
