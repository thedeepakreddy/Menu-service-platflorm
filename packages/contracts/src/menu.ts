import { z } from 'zod';

import type { ErrorCode } from './errors.js';

/**
 * Menu-domain contracts (Phase 4 M4.1; decisions D-401 – D-430 in D-043; plan
 * docs/architecture/phase-4-plan.md). Owner-API request contracts and shared vocabularies only:
 * there is no public or customer contract here (D-402, D-430). Every object is strict, so unknown
 * keys are refused. Tenant, ids of new records, versions, timestamps and provenance are never
 * accepted from a client (mass assignment). The database enforces the same limits in M4.2.
 */

// ---------------------------------------------------------------------------------------------
// Limits (D-418 / D-428, reconciled: plan §5). Character counts are Unicode code points, the
// same unit as PostgreSQL's length(), so the contract and the database agree.
// ---------------------------------------------------------------------------------------------

export const MENU_LIMITS = {
  nameMax: 120,
  /** 500, as approved by the owner (M4.1 review correction; never narrowed). */
  shortDescriptionMax: 500,
  descriptionMax: 2000,
  /** 500, as approved by the owner (M4.1 review correction; never narrowed). */
  altTextMax: 500,
  mediaRefMax: 200,
  priceMinorMax: 99_999_999,
  priceDeltaMinorMax: 9_999_999,
  maxSelectMax: 30,
  optionsPerGroupMax: 30,
  /** Request-size bound for one reorder list (32 KB JSON body limit; plan §6). Not a quota. */
  reorderListMax: 300,
} as const;

/**
 * Code points, the unit of PostgreSQL's length() (not grapheme clusters, not UTF-16 units): each
 * surrogate pair counts once.
 */
const codePoints = (value: string): number =>
  value.replace(/[\uD800-\uDBFF][\uDC00-\uDFFF]/g, '_').length;

/** Cc = Unicode control characters. Names and short fields allow none. */
const NO_CONTROL = /^\P{Cc}*$/u;
/** Long descriptions may contain line breaks (LF) but no other control character. */
const NO_CONTROL_EXCEPT_LF = /^(?:\n|\P{Cc})*$/u;

function textSchema(max: number, pattern: RegExp, min: number) {
  return z
    .string()
    .trim()
    .refine((v) => pattern.test(v), 'control characters are not allowed')
    .refine(
      (v) => codePoints(v) >= min && codePoints(v) <= max,
      `must be ${String(min)}–${String(max)} characters`,
    );
}

/** Every name (menu, category, item, modifier group, modifier option): 1–120, not blank. */
export const menuNameSchema = textSchema(MENU_LIMITS.nameMax, NO_CONTROL, 1);
export const shortDescriptionSchema = textSchema(MENU_LIMITS.shortDescriptionMax, NO_CONTROL, 1);
export const descriptionSchema = textSchema(MENU_LIMITS.descriptionMax, NO_CONTROL_EXCEPT_LF, 1);
export const altTextSchema = textSchema(MENU_LIMITS.altTextMax, NO_CONTROL, 1);

/**
 * Opaque media reference (D-412): a token, never a URL, never fetched. No `/` is allowed, so a
 * URL can never pass.
 */
export const MEDIA_REF_PATTERN = /^[A-Za-z0-9._:-]{1,200}$/;
export const mediaRefSchema = z.string().regex(MEDIA_REF_PATTERN);

export const recordIdSchema = z.uuid();
/** Optimistic concurrency (D-415): every mutation states the version it was based on. */
export const expectedVersionSchema = z.int().min(1).max(2_147_483_647);

// ---------------------------------------------------------------------------------------------
// Vocabularies
// ---------------------------------------------------------------------------------------------

/** Menu content locales (D-040 O-2; D-413). */
export const MENU_LOCALES = ['en', 'hu'] as const;
export const menuLocaleSchema = z.enum(MENU_LOCALES);
export type MenuLocale = z.infer<typeof menuLocaleSchema>;

/**
 * Translation state of one (record, locale) (D-413, D-425). `untranslated` is never stored: it
 * means no text record exists. A client can save only `draft` or `reviewed`, and `reviewed` only
 * by an explicit owner action (nothing, including AI, sets it implicitly).
 */
export const translationStateSchema = z.enum(['untranslated', 'draft', 'reviewed']);
export const textStateInputSchema = z.enum(['draft', 'reviewed']);
export type TranslationState = z.infer<typeof translationStateSchema>;

export const recordStatusSchema = z.enum(['active', 'archived']);
export const availabilitySchema = z.enum(['available', 'unavailable']);
export type Availability = z.infer<typeof availabilitySchema>;

/** Merchandising flags (D-411): controlled content flags only; no `popular`, no free tags (D-429). */
export const itemFlagsSchema = z
  .object({ featured: z.boolean(), new: z.boolean(), seasonal: z.boolean() })
  .strict();
export type ItemFlags = z.infer<typeof itemFlagsSchema>;

/**
 * EU 14 allergen categories (Regulation (EU) No 1169/2011, Annex II), the initial taxonomy of
 * D-410, subject to legal review (G-401). Codes are stable identifiers, not display text.
 */
export const ALLERGEN_CODES = [
  'cereals_containing_gluten',
  'crustaceans',
  'eggs',
  'fish',
  'peanuts',
  'soybeans',
  'milk',
  'nuts',
  'celery',
  'mustard',
  'sesame_seeds',
  'sulphur_dioxide_and_sulphites',
  'lupin',
  'molluscs',
] as const;
export const allergenCodeSchema = z.enum(ALLERGEN_CODES);
export type AllergenCode = z.infer<typeof allergenCodeSchema>;

/**
 * Allergen states (D-410). A missing fact is `unknown`; `confirmed_absent` exists only as an
 * explicit owner confirmation, never as a default or an inference.
 */
export const allergenStateSchema = z.enum([
  'contains',
  'may_contain',
  'confirmed_absent',
  'unknown',
]);
export type AllergenState = z.infer<typeof allergenStateSchema>;

// ---------------------------------------------------------------------------------------------
// Money (D-407, D-423): integer minor units, no floats, no conversion, no tax.
// ---------------------------------------------------------------------------------------------

/**
 * Supported currencies (D-423). `exponent` is the ISO 4217 minor-unit exponent. `minorStep` is the
 * smallest accepted increment in minor units: HUF prices are whole forints (multiples of 100
 * fillér, matching how HUF is displayed); EUR accepts any cent.
 */
export const CURRENCIES = {
  EUR: { exponent: 2, minorStep: 1 },
  HUF: { exponent: 2, minorStep: 100 },
} as const;
export const currencyCodeSchema = z.enum(['EUR', 'HUF']);
export type CurrencyCode = z.infer<typeof currencyCodeSchema>;

/** True when an integer minor-unit amount respects the currency's precision (D-407). */
export function isValidAmountForCurrency(amountMinor: number, currency: CurrencyCode): boolean {
  return Number.isSafeInteger(amountMinor) && amountMinor % CURRENCIES[currency].minorStep === 0;
}

export const pricePresentationSchema = z.enum(['fixed', 'from', 'price_on_request']);
export type PricePresentation = z.infer<typeof pricePresentationSchema>;

const priceMinorSchema = z.int().min(0).max(MENU_LIMITS.priceMinorMax);
export const priceDeltaMinorSchema = z
  .int()
  .min(-MENU_LIMITS.priceDeltaMinorMax)
  .max(MENU_LIMITS.priceDeltaMinorMax);

/**
 * An item price. `fixed` and `from` require an amount; `price_on_request` forbids one. Currency
 * precision depends on the tenant's currency, which is not part of the payload: the service checks
 * it with `isValidAmountForCurrency` (M4.3), and `priceSchemaFor` does both for a known currency.
 */
export const priceSchema = z.discriminatedUnion('presentation', [
  z.object({ presentation: z.literal('fixed'), amountMinor: priceMinorSchema }).strict(),
  z.object({ presentation: z.literal('from'), amountMinor: priceMinorSchema }).strict(),
  z.object({ presentation: z.literal('price_on_request') }).strict(),
]);
export type Price = z.infer<typeof priceSchema>;

export function priceSchemaFor(currency: CurrencyCode) {
  return priceSchema.refine(
    (p) =>
      p.presentation === 'price_on_request' || isValidAmountForCurrency(p.amountMinor, currency),
    `amount must respect ${currency} precision`,
  );
}

// ---------------------------------------------------------------------------------------------
// Localized text inputs (D-413, D-425): one locale per record; prices and allergens are never text.
// ---------------------------------------------------------------------------------------------

const textBase = { locale: menuLocaleSchema, state: textStateInputSchema };

export const nameTextSchema = z.object({ ...textBase, name: menuNameSchema }).strict();
export type NameText = z.infer<typeof nameTextSchema>;

export const itemTextSchema = z
  .object({
    ...textBase,
    name: menuNameSchema,
    shortDescription: shortDescriptionSchema.optional(),
    description: descriptionSchema.optional(),
    altText: altTextSchema.optional(),
  })
  .strict();
export type ItemText = z.infer<typeof itemTextSchema>;

// ---------------------------------------------------------------------------------------------
// Owner-API requests (D-401; endpoints are fixed in the M4.4 contract document)
// ---------------------------------------------------------------------------------------------

export const createMenuSettingsRequestSchema = z
  .object({ currency: currencyCodeSchema, sourceLocale: menuLocaleSchema })
  .strict();

/** Currency may change only while no priced item exists (checked by the service, D-423). */
export const updateMenuSettingsRequestSchema = z
  .object({
    expectedVersion: expectedVersionSchema,
    currency: currencyCodeSchema.optional(),
    sourceLocale: menuLocaleSchema.optional(),
  })
  .strict()
  .refine((r) => r.currency !== undefined || r.sourceLocale !== undefined, 'nothing to change');

export const createMenuRequestSchema = z.object({ text: nameTextSchema }).strict();

/** Archive or restore a menu, category, item, modifier group or option (D-414, D-424). */
export const lifecycleRequestSchema = z.object({ expectedVersion: expectedVersionSchema }).strict();

/** Reorder siblings: the complete list, each with its version, in the new order (D-406). */
export const reorderRequestSchema = z
  .object({
    order: z
      .array(z.object({ id: recordIdSchema, expectedVersion: expectedVersionSchema }).strict())
      .min(1)
      .max(MENU_LIMITS.reorderListMax),
  })
  .strict()
  .refine((r) => new Set(r.order.map((e) => e.id)).size === r.order.length, 'duplicate id');

/** A category; `parentId` makes it a second-level category (two levels at most, D-404). */
export const createCategoryRequestSchema = z
  .object({ parentId: recordIdSchema.optional(), text: nameTextSchema })
  .strict();

const mediaWithAltRule = (r: { mediaRef?: string | null; text?: { altText?: string } }) =>
  r.mediaRef === undefined || r.mediaRef === null || r.text?.altText !== undefined;

export const createItemRequestSchema = z
  .object({
    text: itemTextSchema,
    price: priceSchema,
    availability: availabilitySchema,
    mediaRef: mediaRefSchema.optional(),
    flags: itemFlagsSchema.optional(),
  })
  .strict()
  .refine(mediaWithAltRule, 'alt text is required with a media reference');

/** Item fields only; texts, availability and modifier groups have their own operations (G-408). */
export const updateItemRequestSchema = z
  .object({
    expectedVersion: expectedVersionSchema,
    categoryId: recordIdSchema.optional(),
    price: priceSchema.optional(),
    mediaRef: mediaRefSchema.nullable().optional(),
    flags: itemFlagsSchema.optional(),
  })
  .strict()
  .refine(
    (r) =>
      r.categoryId !== undefined ||
      r.price !== undefined ||
      r.mediaRef !== undefined ||
      r.flags !== undefined,
    'nothing to change',
  );

export const setAvailabilityRequestSchema = z
  .object({ expectedVersion: expectedVersionSchema, availability: availabilitySchema })
  .strict();

/** Save one locale's text for a record (D-413, D-425). The record's version guards the edit. */
export const saveNameTextRequestSchema = z
  .object({ expectedVersion: expectedVersionSchema, text: nameTextSchema })
  .strict();
export const saveItemTextRequestSchema = z
  .object({ expectedVersion: expectedVersionSchema, text: itemTextSchema })
  .strict();

export const createModifierOptionRequestSchema = z
  .object({
    text: nameTextSchema,
    priceDeltaMinor: priceDeltaMinorSchema,
    availability: availabilitySchema,
  })
  .strict();

/** Selection rules (D-408): 0 ≤ min ≤ max ≤ 30; required ⇒ min ≥ 1. */
function selectionIssues(r: {
  required?: boolean;
  minSelect?: number;
  maxSelect?: number;
}): string[] {
  const issues: string[] = [];
  if (r.minSelect !== undefined && r.maxSelect !== undefined && r.minSelect > r.maxSelect) {
    issues.push('minSelect must not exceed maxSelect');
  }
  if (r.required === true && r.minSelect !== undefined && r.minSelect < 1) {
    issues.push('a required group needs minSelect of at least 1');
  }
  return issues;
}

const selectionCount = z.int().min(0).max(MENU_LIMITS.maxSelectMax);

/**
 * A modifier group with its first options (G-408: one group per request, at most 30 options, so
 * it fits the 32 KB body limit). The service re-checks max ≤ active options after later edits.
 */
export const createModifierGroupRequestSchema = z
  .object({
    text: nameTextSchema,
    required: z.boolean(),
    minSelect: selectionCount,
    maxSelect: selectionCount,
    options: z.array(createModifierOptionRequestSchema).min(1).max(MENU_LIMITS.optionsPerGroupMax),
  })
  .strict()
  .superRefine((r, ctx) => {
    for (const message of selectionIssues(r)) ctx.addIssue({ code: 'custom', message });
    if (r.maxSelect > r.options.length) {
      ctx.addIssue({ code: 'custom', message: 'maxSelect must not exceed the number of options' });
    }
  });

export const updateModifierGroupRequestSchema = z
  .object({
    expectedVersion: expectedVersionSchema,
    required: z.boolean().optional(),
    minSelect: selectionCount.optional(),
    maxSelect: selectionCount.optional(),
  })
  .strict()
  .superRefine((r, ctx) => {
    if (r.required === undefined && r.minSelect === undefined && r.maxSelect === undefined) {
      ctx.addIssue({ code: 'custom', message: 'nothing to change' });
    }
    for (const message of selectionIssues(r)) ctx.addIssue({ code: 'custom', message });
  });

export const updateModifierOptionRequestSchema = z
  .object({
    expectedVersion: expectedVersionSchema,
    priceDeltaMinor: priceDeltaMinorSchema.optional(),
    availability: availabilitySchema.optional(),
  })
  .strict()
  .refine(
    (r) => r.priceDeltaMinor !== undefined || r.availability !== undefined,
    'nothing to change',
  );

/**
 * Confirm one allergen fact (D-410, D-426). `expectedVersion: null` states that no fact is
 * recorded yet. Who confirmed and when are taken from the verified session, never from the body.
 */
export const confirmAllergenRequestSchema = z
  .object({
    state: allergenStateSchema,
    expectedVersion: expectedVersionSchema.nullable(),
  })
  .strict();

// ---------------------------------------------------------------------------------------------
// Activity vocabulary (D-416, D-427) and error mapping (D-417)
// ---------------------------------------------------------------------------------------------

export const MENU_ACTIVITY_ACTIONS = [
  'settings.created',
  'settings.updated',
  'menu.created',
  'menu.text_saved',
  'menu.archived',
  'menu.restored',
  'menus.reordered',
  'category.created',
  'category.text_saved',
  'category.archived',
  'category.restored',
  'categories.reordered',
  'item.created',
  'item.updated',
  'item.text_saved',
  'item.availability_set',
  'item.archived',
  'item.restored',
  'items.reordered',
  'modifier_group.created',
  'modifier_group.updated',
  'modifier_group.text_saved',
  'modifier_group.archived',
  'modifier_group.restored',
  'modifier_groups.reordered',
  'modifier_option.created',
  'modifier_option.updated',
  'modifier_option.text_saved',
  'modifier_option.archived',
  'modifier_option.restored',
  'modifier_options.reordered',
  'allergen.confirmed',
  // Phase 8a.1 amendment (owner, P-17): a successful publication. The database CHECK accepting
  // it is migration work reserved for 8a.2; until then no code may record it.
  'menu.published',
] as const;
export const menuActivityActionSchema = z.enum(MENU_ACTIVITY_ACTIONS);
/** Only successful changes are recorded (D-427); refusals appear in request logs. */
export const menuActivityOutcomeSchema = z.enum(['succeeded']);

/**
 * Domain error kinds and their P-108 code. The error envelope itself is unchanged: clients see the
 * code and a generic message; the kind is for the server (logs and tests).
 */
export const MENU_ERROR_KINDS = [
  'invalid_request',
  'not_found',
  'version_conflict',
  'position_conflict',
  'category_depth_exceeded',
  'invalid_selection_rules',
  'currency_precision',
  'currency_not_set',
  'currency_locked',
  'archived_parent',
  'alt_text_required',
  // M4.3 amendment (owner, 2026-11-28): approved resource caps, and archiving a parent that
  // still has active children (refused; no cascade).
  'limit_reached',
  'active_children',
] as const;
export type MenuErrorKind = (typeof MENU_ERROR_KINDS)[number];

export const MENU_ERROR_CODES: Readonly<Record<MenuErrorKind, ErrorCode>> = {
  invalid_request: 'BAD_REQUEST',
  not_found: 'NOT_FOUND',
  version_conflict: 'CONFLICT',
  position_conflict: 'CONFLICT',
  category_depth_exceeded: 'UNPROCESSABLE_ENTITY',
  invalid_selection_rules: 'UNPROCESSABLE_ENTITY',
  currency_precision: 'UNPROCESSABLE_ENTITY',
  currency_not_set: 'UNPROCESSABLE_ENTITY',
  currency_locked: 'UNPROCESSABLE_ENTITY',
  archived_parent: 'UNPROCESSABLE_ENTITY',
  alt_text_required: 'UNPROCESSABLE_ENTITY',
  limit_reached: 'UNPROCESSABLE_ENTITY',
  active_children: 'UNPROCESSABLE_ENTITY',
};
