import { ALLERGEN_CODES, MENU_LOCALES, currencyCodeSchema } from '@platform/contracts';
import { sql } from 'kysely';
import { z } from 'zod';

import type { TenantTransaction } from '../../infrastructure/database/database.js';
import type { MenuTree } from './menu-views.js';
import type { PublicationInput } from './publication-policy.js';

/**
 * Phase 8a.2.2 — the coherent publication reader (P-11; D-045, D-046; G-414).
 *
 * Reads, in ONE SQL statement, everything the 8a.1 policy (`evaluatePublication`) needs: the
 * tenant's status, its menu settings, every menu (active and archived) with categories, items,
 * modifier groups, options, all text records and allergen facts, the latest allergen history row
 * of every fact, and the fingerprint of the highest committed publication. Under READ COMMITTED a
 * single statement sees one snapshot, so the result is a state that existed at one instant; the
 * Phase 4 tree reads take one snapshot per statement and do not have this property.
 *
 * - Runs inside the caller's `withTenant()` transaction as the restricted runtime role: forced RLS
 *   limits every table to the current tenant, and every nested lookup also joins on `tenant_id`
 *   (ids are unique per tenant only). No SECURITY DEFINER, no new privilege.
 * - No row multiplication: every level is a correlated subquery aggregated with `json_agg`, never
 *   a join across levels.
 * - Deterministic order: the Phase 4 order (active by position, then archived by creation, then
 *   id), texts by locale, facts by allergen. The policy re-orders by position anyway.
 * - The result is validated with a strict schema; anything unexpected fails closed.
 * - Read only: it takes no lock and writes nothing. Publishing (8a.2.3) is not here.
 */
export type AllergenHistoryRef = {
  /** `item_allergen_history.id` (bigint, as text). */
  readonly historyId: string;
  readonly state: string;
  readonly confirmedBy: string;
  /** Full database precision (microseconds), ISO 8601 UTC. */
  readonly confirmedAt: string;
};

/**
 * The provenance inputs of one allergen fact (G-414), read in the same statement as the fact:
 * the fact as recorded (full precision) and its latest history row, or null when there is none.
 * Nothing is inferred: whether the two agree is checked by `derivePublicationProvenance`.
 */
export type AllergenSource = {
  readonly state: string;
  readonly confirmedBy: string;
  readonly confirmedAt: string;
  readonly history: AllergenHistoryRef | null;
};

export type PublicationState = {
  readonly input: PublicationInput;
  /** Every recorded allergen fact, keyed by `factKey(itemId, allergen)`. */
  readonly allergenSources: ReadonlyMap<string, AllergenSource>;
};

export const factKey = (itemId: string, allergen: string) => `${itemId}:${allergen}`;

const uuid = z.uuid();
const lifecycle = {
  id: uuid,
  status: z.enum(['active', 'archived']),
  position: z.int().min(0).nullable(),
  version: z.int().min(1),
};
const textState = z.enum(['draft', 'reviewed']);
const locale = z.enum(MENU_LOCALES);
const nameText = z
  .object({ locale, state: textState, name: z.string(), version: z.int().min(1) })
  .strict();
const itemText = nameText
  .extend({
    shortDescription: z.string().nullable(),
    description: z.string().nullable(),
    altText: z.string().nullable(),
  })
  .strict();
/** `to_char(... 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"')`. */
const microsecondTime = z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{6}Z$/);
const history = z
  .object({
    historyId: z.string().regex(/^\d+$/),
    state: z.string(),
    confirmedBy: uuid,
    confirmedAt: microsecondTime,
  })
  .strict();
const fact = z
  .object({
    allergen: z.enum(ALLERGEN_CODES),
    state: z.enum(['contains', 'may_contain', 'confirmed_absent', 'unknown']),
    confirmedBy: uuid,
    confirmedAt: microsecondTime,
    version: z.int().min(1),
    history: history.nullable(),
  })
  .strict();
const option = z
  .object({
    ...lifecycle,
    priceDeltaMinor: z.int(),
    availability: z.enum(['available', 'unavailable']),
    texts: z.array(nameText),
  })
  .strict();
const group = z
  .object({
    ...lifecycle,
    required: z.boolean(),
    minSelect: z.int().min(0),
    maxSelect: z.int().min(0),
    texts: z.array(nameText),
    options: z.array(option),
  })
  .strict();
const item = z
  .object({
    ...lifecycle,
    categoryId: uuid,
    pricePresentation: z.enum(['fixed', 'from', 'price_on_request']),
    priceMinor: z.int().nullable(),
    availability: z.enum(['available', 'unavailable']),
    mediaRef: z.string().nullable(),
    flags: z.object({ featured: z.boolean(), new: z.boolean(), seasonal: z.boolean() }).strict(),
    texts: z.array(itemText),
    allergens: z.array(fact),
    modifierGroups: z.array(group),
  })
  .strict();
const category = z
  .object({
    ...lifecycle,
    parentId: uuid.nullable(),
    texts: z.array(nameText),
    items: z.array(item),
  })
  .strict();
const menu = z
  .object({ ...lifecycle, texts: z.array(nameText), categories: z.array(category) })
  .strict();
const stateSchema = z
  .object({
    tenantStatus: z.enum(['active', 'suspended', 'retired']).nullable(),
    settings: z
      .object({ currency: currencyCodeSchema, sourceLocale: locale, version: z.int().min(1) })
      .strict()
      .nullable(),
    activeFingerprint: z
      .string()
      .regex(/^[0-9a-f]{64}$/)
      .nullable(),
    menus: z.array(menu),
  })
  .strict();

/** Milliseconds, truncated, exactly as the pg driver converts timestamptz for the Phase 4 views. */
const toDate = (microseconds: string) => new Date(`${microseconds.slice(0, 23)}Z`);

const time = (column: string) =>
  sql.raw(`to_char(${column} AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"')`);

/** Name text records of one owner, by locale. */
const nameTexts = (table: string, owner: string, parent: string) =>
  sql.raw(`coalesce((SELECT json_agg(json_build_object(
      'locale', x.locale, 'state', x.state, 'name', x.name, 'version', x.version) ORDER BY x.locale)
    FROM app.${table} x WHERE x.tenant_id = ${parent}.tenant_id AND x.${owner} = ${parent}.id), '[]')`);

/** The single statement. Every identifier above is a fixed literal; no input is interpolated. */
export const PUBLICATION_STATE_QUERY = sql<{ state: unknown }>`
  SELECT json_build_object(
    'tenantStatus', (SELECT t.status FROM app.tenants t WHERE t.id = (SELECT app.current_tenant_id())),
    'settings', (SELECT json_build_object('currency', s.currency, 'sourceLocale', s.source_locale,
                                          'version', s.version)
                 FROM app.menu_settings s WHERE s.tenant_id = (SELECT app.current_tenant_id())),
    'activeFingerprint', (SELECT p.fingerprint FROM app.menu_publications p
                          WHERE p.tenant_id = (SELECT app.current_tenant_id())
                          ORDER BY p.sequence DESC LIMIT 1),
    'menus', coalesce((SELECT json_agg(json_build_object(
        'id', m.id, 'status', m.status, 'position', m.position, 'version', m.version,
        'texts', ${nameTexts('menu_texts', 'menu_id', 'm')},
        'categories', coalesce((SELECT json_agg(json_build_object(
            'id', c.id, 'parentId', c.parent_id, 'status', c.status, 'position', c.position,
            'version', c.version,
            'texts', ${nameTexts('category_texts', 'category_id', 'c')},
            'items', coalesce((SELECT json_agg(json_build_object(
                'id', i.id, 'categoryId', i.category_id, 'status', i.status,
                'position', i.position, 'version', i.version,
                'pricePresentation', i.price_presentation, 'priceMinor', i.price_minor,
                'availability', i.availability, 'mediaRef', i.media_ref,
                'flags', json_build_object('featured', i.is_featured, 'new', i.is_new,
                                           'seasonal', i.is_seasonal),
                'texts', coalesce((SELECT json_agg(json_build_object(
                    'locale', x.locale, 'state', x.state, 'name', x.name, 'version', x.version,
                    'shortDescription', x.short_description, 'description', x.description,
                    'altText', x.alt_text) ORDER BY x.locale)
                  FROM app.item_texts x WHERE x.tenant_id = i.tenant_id AND x.item_id = i.id), '[]'),
                'allergens', coalesce((SELECT json_agg(json_build_object(
                    'allergen', a.allergen, 'state', a.state, 'confirmedBy', a.confirmed_by,
                    'confirmedAt', ${time('a.confirmed_at')}, 'version', a.version,
                    'history', (SELECT json_build_object(
                        'historyId', h.id::text, 'state', h.new_state,
                        'confirmedBy', h.confirmed_by, 'confirmedAt', ${time('h.confirmed_at')})
                      FROM app.item_allergen_history h
                      WHERE h.tenant_id = a.tenant_id AND h.item_id = a.item_id
                        AND h.allergen = a.allergen
                      ORDER BY h.id DESC LIMIT 1)) ORDER BY a.allergen)
                  FROM app.item_allergens a WHERE a.tenant_id = i.tenant_id AND a.item_id = i.id),
                  '[]'),
                'modifierGroups', coalesce((SELECT json_agg(json_build_object(
                    'id', g.id, 'status', g.status, 'position', g.position, 'version', g.version,
                    'required', g.required, 'minSelect', g.min_select, 'maxSelect', g.max_select,
                    'texts', ${nameTexts('modifier_group_texts', 'group_id', 'g')},
                    'options', coalesce((SELECT json_agg(json_build_object(
                        'id', o.id, 'status', o.status, 'position', o.position,
                        'version', o.version, 'priceDeltaMinor', o.price_delta_minor,
                        'availability', o.availability,
                        'texts', ${nameTexts('modifier_option_texts', 'option_id', 'o')})
                        ORDER BY o.status = 'archived', o.position, o.created_at, o.id)
                      FROM app.modifier_options o
                      WHERE o.tenant_id = g.tenant_id AND o.group_id = g.id), '[]'))
                    ORDER BY g.status = 'archived', g.position, g.created_at, g.id)
                  FROM app.modifier_groups g WHERE g.tenant_id = i.tenant_id AND g.item_id = i.id),
                  '[]'))
                ORDER BY i.status = 'archived', i.position, i.created_at, i.id)
              FROM app.menu_items i WHERE i.tenant_id = c.tenant_id AND i.category_id = c.id), '[]'))
            ORDER BY c.status = 'archived', c.position, c.created_at, c.id)
          FROM app.menu_categories c WHERE c.tenant_id = m.tenant_id AND c.menu_id = m.id), '[]'))
        ORDER BY m.status = 'archived', m.position, m.created_at, m.id)
      FROM app.menus m WHERE m.tenant_id = (SELECT app.current_tenant_id())), '[]')
  ) AS state
`;

/**
 * Reads the current tenant's publication state in one statement. The caller provides the
 * transaction (`withTenant()`, READ COMMITTED) and has already authorized the actor.
 */
export async function readPublicationState(trx: TenantTransaction): Promise<PublicationState> {
  const { rows } = await PUBLICATION_STATE_QUERY.execute(trx);
  if (rows.length !== 1) throw new Error('publication state: expected exactly one row');
  const parsed = stateSchema.safeParse(rows[0]?.state);
  if (!parsed.success) throw new Error('publication state: unexpected shape');
  const raw = parsed.data;
  const allergenSources = new Map<string, AllergenSource>();
  const menus: MenuTree[] = raw.menus.map((m) => ({
    ...m,
    categories: m.categories.map((c) => ({
      ...c,
      items: c.items.map((i) => ({
        ...i,
        allergens: i.allergens.map((a) => {
          allergenSources.set(factKey(i.id, a.allergen), {
            state: a.state,
            confirmedBy: a.confirmedBy,
            confirmedAt: a.confirmedAt,
            history: a.history,
          });
          return {
            allergen: a.allergen,
            state: a.state,
            confirmedBy: a.confirmedBy,
            confirmedAt: toDate(a.confirmedAt),
            version: a.version,
          };
        }),
      })),
    })),
  }));
  return {
    input: {
      tenantActive: raw.tenantStatus === 'active',
      settings: raw.settings ?? undefined,
      menus,
      activeFingerprint: raw.activeFingerprint,
    },
    allergenSources,
  };
}
