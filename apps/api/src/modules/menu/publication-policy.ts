import { createHash } from 'node:crypto';

import {
  ALLERGEN_CODES,
  FINDING_LEVELS,
  MENU_LOCALES,
  PUBLICATION_FINDING_CODES,
  PUBLICATION_FINDING_LEVELS,
  PUBLICATION_LIMITS,
  PUBLICATION_SCHEMA_VERSION,
} from '@platform/contracts';
import type {
  AllergenCode,
  MenuLocale,
  PublicationEntityType,
  PublicationFinding,
  PublicationFindingCode,
  PublicationSnapshot,
  PublicationValidation,
} from '@platform/contracts';

import type {
  CategoryView,
  ItemTextRecord,
  ItemView,
  MenuSettingsView,
  MenuTree,
  ModifierGroupView,
  ModifierOptionView,
  TextRecord,
} from './menu-views.js';

/**
 * Phase 8a.1 — the publication validation policy (owner decisions P-1, P-4 – P-9, P-12, P-16).
 *
 * Pure and deterministic: no database, clock or randomness. It takes the tenant's current menu
 * state as the M4.3 read views and returns the validation result and the snapshot that publishing
 * that state would create. The same input always gives the same findings, snapshot bytes and
 * fingerprint, whatever the order of the input arrays. Reading the state coherently and
 * publishing it are 8a.2.
 */
export type PublicationInput = {
  /** The tenant is active (the publishing transaction re-checks it, P-11). */
  readonly tenantActive: boolean;
  readonly settings: MenuSettingsView | undefined;
  /** Every menu of the tenant, active and archived, as full trees. */
  readonly menus: readonly MenuTree[];
  /** Fingerprint of the active publication, or null when nothing was published (P-10, P-12). */
  readonly activeFingerprint: string | null;
};

export type PublicationEvaluation = {
  readonly validation: PublicationValidation;
  /** Null only without settings. */
  readonly snapshot: PublicationSnapshot | null;
  /** The canonical serialization that is measured, fingerprinted and would be stored. */
  readonly serialized: string | null;
  /**
   * Where each published allergen fact sits in the snapshot, with its source record (8a.2.2,
   * G-414). Built by the same traversal as the snapshot, in snapshot order. Empty without
   * settings (no snapshot). Server-side only: never part of the snapshot or any response.
   */
  readonly allergenFacts: readonly PublishedAllergenFact[];
};

/** Snapshot location: `menus[m].categories[c]` (`.subcategories[s]` if not null) `.items[i]`. */
export type SnapshotItemLocation = {
  readonly menuIndex: number;
  readonly categoryIndex: number;
  readonly subcategoryIndex: number | null;
  readonly itemIndex: number;
};

export type PublishedAllergenFact = SnapshotItemLocation & {
  readonly itemId: string;
  readonly allergen: AllergenCode;
};

type Lifecycle = { id: string; status: 'active' | 'archived'; position: number | null };

/** Active records in owner-defined order (positions are unique within a scope, D-406). */
function activeInOrder<T extends Lifecycle>(records: readonly T[]): T[] {
  return records
    .filter((r) => r.status === 'active' && r.position !== null)
    .sort((a, b) => (a.position ?? 0) - (b.position ?? 0) || compare(a.id, b.id));
}

function compare(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

const byLocale = <T extends { locale: MenuLocale }>(texts: readonly T[]): T[] =>
  [...texts].sort((a, b) => compare(a.locale, b.locale));

const nameTexts = (texts: readonly TextRecord[]) =>
  byLocale(texts).map((t) => ({ locale: t.locale, state: t.state, name: t.name }));

const itemTexts = (texts: readonly ItemTextRecord[]) =>
  byLocale(texts).map((t) => ({
    locale: t.locale,
    state: t.state,
    name: t.name,
    shortDescription: t.shortDescription,
    description: t.description,
    altText: t.altText,
  }));

/**
 * Canonical JSON: object keys sorted by code unit at every depth, arrays in order, no whitespace.
 * Its exact UTF-8 bytes are what is measured (P-16) and fingerprinted (P-9).
 */
export function canonicalJson(value: unknown): string {
  return JSON.stringify(sortKeys(value));
}

function sortKeys(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(sortKeys);
  if (value !== null && typeof value === 'object') {
    const source = value as Record<string, unknown>;
    const sorted: Record<string, unknown> = {};
    for (const key of Object.keys(source).sort(compare)) sorted[key] = sortKeys(source[key]);
    return sorted;
  }
  if (typeof value === 'number' && !Number.isSafeInteger(value)) {
    throw new Error('snapshot numbers must be safe integers');
  }
  return value;
}

export function utf8Bytes(text: string): number {
  return Buffer.byteLength(text, 'utf8');
}

export function fingerprintOf(serialized: string): string {
  return createHash('sha256').update(serialized, 'utf8').digest('hex');
}

class Findings {
  private readonly list: PublicationFinding[] = [];

  add(code: PublicationFindingCode, extra: Omit<PublicationFinding, 'level' | 'code'> = {}): void {
    this.list.push({ level: PUBLICATION_FINDING_LEVELS[code], code, ...extra });
  }

  at(code: PublicationFindingCode, type: PublicationEntityType, id: string, locale?: MenuLocale) {
    this.add(
      code,
      locale === undefined ? { entity: { type, id } } : { entity: { type, id }, locale },
    );
  }

  /** Level, then code (contract order), then traversal order (stable sort). */
  ordered(): PublicationFinding[] {
    const rank = (f: PublicationFinding) =>
      FINDING_LEVELS.indexOf(f.level) * 1000 + PUBLICATION_FINDING_CODES.indexOf(f.code);
    return [...this.list].sort((a, b) => rank(a) - rank(b));
  }
}

/** Counts a record and everything below it (for records left out of the snapshot). */
type Subtree = {
  categories?: readonly CategoryView[];
  items?: readonly ItemView[];
  modifierGroups?: readonly ModifierGroupView[];
  options?: readonly ModifierOptionView[];
};
type Node = MenuTree | CategoryView | ItemView | ModifierGroupView | ModifierOptionView;

function subtreeSize(node: Node | Subtree): number {
  const tree = node as Subtree;
  let n = 1;
  for (const c of tree.categories ?? []) n += subtreeSize(c);
  for (const i of tree.items ?? []) n += subtreeSize(i);
  for (const g of tree.modifierGroups ?? []) n += subtreeSize(g);
  for (const o of tree.options ?? []) n += subtreeSize(o);
  return n;
}

const excludedOf = (records: readonly (Lifecycle & Node)[], included: readonly Lifecycle[]) => {
  const kept = new Set(included.map((r) => r.id));
  return records.filter((r) => !kept.has(r.id)).reduce((n, r) => n + subtreeSize(r), 0);
};

export function evaluatePublication(input: PublicationInput): PublicationEvaluation {
  const findings = new Findings();
  const source = input.settings?.sourceLocale;
  let excluded = 0;
  let activeItems = 0;

  /** P-4: the source-locale text is required; other locales are optional. P-5: drafts publish. */
  const checkTexts = (
    type: PublicationEntityType,
    id: string,
    texts: readonly { locale: MenuLocale; state: 'draft' | 'reviewed' }[],
  ) => {
    if (source === undefined) return;
    const present = new Set(texts.map((t) => t.locale));
    if (!present.has(source)) findings.at('source_text_missing', type, id, source);
    for (const locale of MENU_LOCALES) {
      if (locale !== source && !present.has(locale)) {
        findings.at('translation_missing', type, id, locale);
      }
    }
    for (const t of byLocale(texts)) {
      if (t.state !== 'reviewed') findings.at('text_not_reviewed', type, id, t.locale);
    }
  };

  const option = (o: ModifierOptionView) => {
    checkTexts('modifier_option', o.id, o.texts);
    return {
      texts: nameTexts(o.texts),
      priceDeltaMinor: o.priceDeltaMinor,
      availability: o.availability,
    };
  };

  const group = (g: ModifierGroupView) => {
    checkTexts('modifier_group', g.id, g.texts);
    const options = activeInOrder(g.options);
    excluded += excludedOf(g.options, options);
    // G-413.3: structural only. Active options against the configured rules; availability is
    // operational, published as it is, and never part of this check.
    if (options.length < g.minSelect || g.maxSelect < g.minSelect) {
      findings.at('selection_unsatisfiable', 'modifier_group', g.id);
    }
    return {
      texts: nameTexts(g.texts),
      required: g.required,
      minSelect: g.minSelect,
      maxSelect: g.maxSelect,
      options: options.map(option),
    };
  };

  const allergenFacts: PublishedAllergenFact[] = [];

  const item = (i: ItemView, location: SnapshotItemLocation) => {
    activeItems += 1;
    checkTexts('item', i.id, i.texts);
    // G-413.4: the image is checked in each locale whose text record the snapshot carries. No
    // fallback is defined for menu content, so an untranslated locale is not assumed to show it
    // (it is reported as translation_missing, not as missing alt text).
    if (i.mediaRef !== null) {
      for (const t of byLocale(i.texts)) {
        if (t.altText === null) findings.at('media_alt_text_missing', 'item', i.id, t.locale);
      }
    }
    if (i.availability === 'unavailable') findings.at('item_unavailable', 'item', i.id);
    // P-6, P-7: facts are preserved exactly as recorded; nothing is inferred or certified.
    const facts = new Map(i.allergens.map((a) => [a.allergen, a]));
    if (ALLERGEN_CODES.some((code) => (facts.get(code)?.state ?? 'unknown') === 'unknown')) {
      findings.at('allergen_facts_unconfirmed', 'item', i.id);
    }
    const groups = activeInOrder(i.modifierGroups);
    excluded += excludedOf(i.modifierGroups, groups);
    return {
      texts: itemTexts(i.texts),
      price: { presentation: i.pricePresentation, amountMinor: i.priceMinor },
      availability: i.availability,
      mediaRef: i.mediaRef,
      flags: { featured: i.flags.featured, new: i.flags.new, seasonal: i.flags.seasonal },
      allergens: ALLERGEN_CODES.flatMap((code) => {
        const fact = facts.get(code);
        if (fact === undefined) return [];
        allergenFacts.push({ ...location, itemId: i.id, allergen: code });
        return [{ allergen: code, state: fact.state, confirmedAt: fact.confirmedAt.toISOString() }];
      }),
      modifierGroups: groups.map(group),
    };
  };

  const categoryItems = (c: CategoryView, at: Omit<SnapshotItemLocation, 'itemIndex'>) => {
    checkTexts('category', c.id, c.texts);
    const items = activeInOrder(c.items);
    excluded += excludedOf(c.items, items);
    return {
      texts: nameTexts(c.texts),
      items: items.map((i, itemIndex) => item(i, { ...at, itemIndex })),
    };
  };

  const menus = activeInOrder(input.menus);
  excluded += excludedOf(input.menus, menus);
  const snapshotMenus = menus.map((m, menuIndex) => {
    checkTexts('menu', m.id, m.texts);
    const top = activeInOrder(m.categories.filter((c) => c.parentId === null));
    const included: CategoryView[] = [...top];
    const categories = top.map((c, categoryIndex) => {
      const own = categoryItems(c, { menuIndex, categoryIndex, subcategoryIndex: null });
      const subs = activeInOrder(m.categories.filter((s) => s.parentId === c.id));
      included.push(...subs);
      const subcategories = subs.map((s, subcategoryIndex) => {
        const sub = categoryItems(s, { menuIndex, categoryIndex, subcategoryIndex });
        if (sub.items.length === 0) findings.at('empty_category', 'category', s.id);
        return sub;
      });
      if (own.items.length === 0 && subcategories.every((s) => s.items.length === 0)) {
        findings.at('empty_category', 'category', c.id);
      }
      return { ...own, subcategories };
    });
    // G-413.5: an active menu that would publish no item at all (no category, or only empty
    // ones). A warning, like an empty category; the two are reported separately.
    const menuItems = categories.reduce(
      (n, c) => n + c.items.length + c.subcategories.reduce((k, s) => k + s.items.length, 0),
      0,
    );
    if (menuItems === 0) findings.at('empty_menu', 'menu', m.id);
    // A category is included only under an active parent (archived subtrees are left out).
    for (const c of m.categories) {
      if (!included.some((k) => k.id === c.id)) excluded += subtreeSize({ items: c.items });
    }
    return { texts: nameTexts(m.texts), categories };
  });

  if (!input.tenantActive) findings.add('tenant_not_active');
  if (input.settings === undefined) findings.add('settings_missing');
  if (menus.length === 0) findings.add('no_active_menu');
  if (activeItems > PUBLICATION_LIMITS.maxActiveItems) {
    findings.add('publication_too_large', {
      detail: {
        measure: 'active_items',
        limit: PUBLICATION_LIMITS.maxActiveItems,
        actual: activeItems,
      },
    });
  }

  let snapshot: PublicationSnapshot | null = null;
  let serialized: string | null = null;
  let fingerprint: string | null = null;
  let serializedBytes: number | null = null;
  if (input.settings !== undefined) {
    snapshot = {
      schemaVersion: PUBLICATION_SCHEMA_VERSION,
      currency: input.settings.currency,
      sourceLocale: input.settings.sourceLocale,
      menus: snapshotMenus,
    };
    serialized = canonicalJson(snapshot);
    serializedBytes = utf8Bytes(serialized);
    fingerprint = fingerprintOf(serialized);
    if (serializedBytes > PUBLICATION_LIMITS.maxSnapshotBytes) {
      findings.add('publication_too_large', {
        detail: {
          measure: 'serialized_bytes',
          limit: PUBLICATION_LIMITS.maxSnapshotBytes,
          actual: serializedBytes,
        },
      });
    }
    if (fingerprint === input.activeFingerprint) findings.add('content_unchanged');
  }
  if (excluded > 0) findings.add('archived_excluded', { count: excluded });

  const all = findings.ordered();
  const totals = { blocker: 0, warning: 0, info: 0 };
  for (const f of all) totals[f.level] += 1;
  return {
    validation: {
      publishable: totals.blocker === 0,
      schemaVersion: PUBLICATION_SCHEMA_VERSION,
      fingerprint,
      activeItems,
      serializedBytes,
      totals,
      findings: all.slice(0, PUBLICATION_LIMITS.maxFindings),
      truncated: all.length > PUBLICATION_LIMITS.maxFindings,
    },
    snapshot,
    serialized,
    allergenFacts: snapshot === null ? [] : allergenFacts,
  };
}
