import type { PublicationSnapshot } from '@platform/contracts';

import type { PublicationEvaluation, SnapshotItemLocation } from './publication-policy.js';
import { factKey } from './publication-reader.js';
import type { AllergenSource } from './publication-reader.js';

/**
 * Phase 8a.2.2 — allergen provenance derivation (G-414, OD-2). Pure: no database access, no
 * write. From one evaluation and the reader's fact sources of the SAME coherent read, it derives
 * the rows the publishing transaction (8a.2.3) will insert into
 * `app.menu_publication_allergen_provenance`: one per allergen fact the snapshot carries.
 *
 * Fails closed. Rows are returned only when every published fact has a source, a latest history
 * row that recorded exactly the fact's state, confirmer and time (microseconds), and a snapshot
 * entry at the derived location with the same state and time; and when the number of rows equals
 * the number of facts in the snapshot. Otherwise the problems are returned and there are no rows.
 * Nothing is inferred and no missing history is invented.
 */
export type ProvenanceRow = SnapshotItemLocation & {
  readonly itemId: string;
  readonly allergen: string;
  readonly historyId: string;
  readonly state: string;
};

export const PROVENANCE_PROBLEMS = [
  'no_snapshot',
  'source_missing',
  'history_missing',
  'history_state_mismatch',
  'history_confirmer_mismatch',
  'history_time_mismatch',
  'snapshot_location_mismatch',
  'duplicate_fact',
  'count_mismatch',
] as const;
export type ProvenanceProblem = { kind: (typeof PROVENANCE_PROBLEMS)[number]; fact?: string };

export type ProvenanceResult =
  | { readonly ok: true; readonly rows: readonly ProvenanceRow[] }
  | { readonly ok: false; readonly problems: readonly ProvenanceProblem[] };

/** The facts at a location of the snapshot, or undefined if the location does not exist. */
function factsAt(snapshot: PublicationSnapshot, at: SnapshotItemLocation) {
  const category = snapshot.menus[at.menuIndex]?.categories[at.categoryIndex];
  const holder =
    at.subcategoryIndex === null ? category : category?.subcategories[at.subcategoryIndex];
  return holder?.items[at.itemIndex]?.allergens;
}

function snapshotFactCount(snapshot: PublicationSnapshot): number {
  let n = 0;
  for (const m of snapshot.menus) {
    for (const c of m.categories) {
      for (const i of c.items) n += i.allergens.length;
      for (const s of c.subcategories) for (const i of s.items) n += i.allergens.length;
    }
  }
  return n;
}

export function derivePublicationProvenance(
  evaluation: Pick<PublicationEvaluation, 'snapshot' | 'allergenFacts'>,
  sources: ReadonlyMap<string, AllergenSource>,
): ProvenanceResult {
  const { snapshot } = evaluation;
  if (snapshot === null) return { ok: false, problems: [{ kind: 'no_snapshot' }] };
  const problems: ProvenanceProblem[] = [];
  const rows: ProvenanceRow[] = [];
  const seen = new Set<string>();
  for (const fact of evaluation.allergenFacts) {
    const key = factKey(fact.itemId, fact.allergen);
    const problem = (kind: ProvenanceProblem['kind']) => problems.push({ kind, fact: key });
    if (seen.has(key)) {
      problem('duplicate_fact');
      continue;
    }
    seen.add(key);
    const source = sources.get(key);
    if (source === undefined) {
      problem('source_missing');
      continue;
    }
    const history = source.history;
    if (history === null) {
      problem('history_missing');
      continue;
    }
    if (history.state !== source.state) problem('history_state_mismatch');
    if (history.confirmedBy !== source.confirmedBy) problem('history_confirmer_mismatch');
    if (history.confirmedAt !== source.confirmedAt) problem('history_time_mismatch');
    const published = factsAt(snapshot, fact)?.find((a) => a.allergen === fact.allergen);
    if (
      published?.state !== source.state ||
      published.confirmedAt !== `${source.confirmedAt.slice(0, 23)}Z`
    ) {
      problem('snapshot_location_mismatch');
    }
    rows.push({
      menuIndex: fact.menuIndex,
      categoryIndex: fact.categoryIndex,
      subcategoryIndex: fact.subcategoryIndex,
      itemIndex: fact.itemIndex,
      itemId: fact.itemId,
      allergen: fact.allergen,
      historyId: history.historyId,
      state: history.state,
    });
  }
  if (problems.length === 0 && rows.length !== snapshotFactCount(snapshot)) {
    problems.push({ kind: 'count_mismatch' });
  }
  return problems.length === 0 ? { ok: true, rows } : { ok: false, problems };
}
