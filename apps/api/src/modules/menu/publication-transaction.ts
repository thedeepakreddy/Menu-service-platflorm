import { PUBLICATION_ERROR_CODES, PUBLICATION_SCHEMA_VERSION } from '@platform/contracts';
import type { ErrorCode, PublicationErrorKind, PublicationSummary } from '@platform/contracts';
import { sql } from 'kysely';

import type { MenuTx } from './menu-transaction.js';
import { evaluatePublication } from './publication-policy.js';
import { derivePublicationProvenance } from './publication-provenance.js';
import { readPublicationState } from './publication-reader.js';

/**
 * Phase 8a.2.3 — the atomic publishing transaction (P-9 – P-12, P-16; OD-1, OD-3; G-414).
 *
 * `MenuService.publish` opens one `withTenant()` transaction and runs, in this order (owner
 * directive 8a.2.3 with the approved Option A amendment, recorded in D-047):
 *
 *  1. READ COMMITTED; the `menu.published` activity is the FIRST write (entity `publication`,
 *     the pre-generated publication id). Its tenant key key-share-locks the tenant row (G-409).
 *  2. The tenant's publication lock (`MenuTx.lockPublications`).
 *  3. The tenant and membership re-check, with a fresh snapshot after both locks.
 *  4. `publishLocked` below: the coherent single-statement read, the 8a.1 policy, then
 *     stale (409) → blocked (422) → idempotent no-op → sequence → provenance derivation →
 *     publication insert → provenance insert → completeness check.
 *  5. Commit.
 *
 * Every refusal, failure and the no-op roll the whole transaction back, so no activity,
 * publication or provenance row remains: the no-op returns through `PublicationUnchanged`.
 */
export class PublicationRefusedError extends Error {
  override name = 'PublicationRefusedError';
  readonly code: ErrorCode;

  constructor(readonly kind: PublicationErrorKind) {
    super(kind);
    this.code = PUBLICATION_ERROR_CODES[kind];
  }
}

/** Not a failure: the state is already the active publication (P-12). Rolls back the transaction. */
export class PublicationUnchanged extends Error {
  override name = 'PublicationUnchanged';

  constructor(readonly active: PublicationSummary) {
    super('publication unchanged');
  }
}

/** An integrity failure (provenance or write count); the transaction rolls back (internal error). */
export class PublicationIntegrityError extends Error {
  override name = 'PublicationIntegrityError';
}

type SummaryRow = {
  sequence: number;
  fingerprint: string;
  schema_version: number;
  published_at: Date;
  active_items: number;
  serialized_bytes: number;
};

const summary = (r: SummaryRow): PublicationSummary => ({
  sequence: r.sequence,
  fingerprint: r.fingerprint,
  schemaVersion: r.schema_version,
  publishedAt: r.published_at.toISOString(),
  activeItems: r.active_items,
  serializedBytes: r.serialized_bytes,
});

/** Steps after both locks and the re-check. Returns the new publication or throws. */
export async function publishLocked(
  tx: MenuTx,
  publicationId: string,
  requestedFingerprint: string,
): Promise<PublicationSummary> {
  // The coherent read runs only now, after both locks: it sees every committed change.
  const state = await readPublicationState(tx.trx);
  const evaluation = evaluatePublication(state.input);
  const { validation, serialized } = evaluation;

  // OD-3: a stale fingerprint is refused before a blocked publication.
  if (validation.fingerprint !== requestedFingerprint) {
    throw new PublicationRefusedError('fingerprint_stale');
  }
  if (!validation.publishable || serialized === null) {
    throw new PublicationRefusedError('publication_blocked');
  }
  // P-12: publishing the active fingerprint creates nothing.
  if (validation.fingerprint === state.input.activeFingerprint) {
    const active = await tx.one(sql<SummaryRow>`
      SELECT sequence, fingerprint, schema_version, published_at, active_items, serialized_bytes
      FROM app.menu_publications ORDER BY sequence DESC LIMIT 1
    `);
    if (active === undefined) throw new PublicationIntegrityError('active publication not found');
    throw new PublicationUnchanged(summary(active));
  }

  // Sequence: gapless under the publication lock (an aborted transaction commits nothing).
  const next = await tx.one(sql<{ sequence: number }>`
    SELECT coalesce(max(sequence), 0)::int + 1 AS sequence FROM app.menu_publications
  `);
  const sequence = next?.sequence ?? 1;

  // G-414: provenance from the same evaluation; any problem refuses the whole publication.
  const provenance = derivePublicationProvenance(evaluation, state.allergenSources);
  if (!provenance.ok) {
    throw new PublicationIntegrityError(
      `allergen provenance incomplete: ${provenance.problems.map((p) => p.kind).join(', ')}`,
    );
  }

  const bytes = Buffer.from(serialized, 'utf8');
  const inserted = await tx.one(sql<SummaryRow>`
    INSERT INTO app.menu_publications
      (tenant_id, id, sequence, fingerprint, schema_version, snapshot, serialized_bytes,
       active_items, actor_account_id)
    VALUES ((SELECT app.current_tenant_id()), ${publicationId}::uuid, ${sequence},
            ${validation.fingerprint}, ${PUBLICATION_SCHEMA_VERSION}, ${bytes}, ${bytes.length},
            ${validation.activeItems}, ${tx.accountId}::uuid)
    RETURNING sequence, fingerprint, schema_version, published_at, active_items, serialized_bytes
  `);
  if (inserted === undefined) throw new PublicationIntegrityError('publication not inserted');

  const rows = provenance.rows;
  if (rows.length > 0) {
    const result = await sql`
      INSERT INTO app.menu_publication_allergen_provenance
        (tenant_id, publication_id, menu_index, category_index, subcategory_index, item_index,
         item_id, allergen, history_id, state)
      SELECT (SELECT app.current_tenant_id()), ${publicationId}::uuid, r.m, r.c, r.s, r.i,
             r.item, r.allergen, r.history, r.state
      FROM unnest(${rows.map((r) => r.menuIndex)}::int[],
                  ${rows.map((r) => r.categoryIndex)}::int[],
                  ${rows.map((r) => r.subcategoryIndex)}::int[],
                  ${rows.map((r) => r.itemIndex)}::int[],
                  ${rows.map((r) => r.itemId)}::uuid[],
                  ${rows.map((r) => r.allergen)}::text[],
                  ${rows.map((r) => r.historyId)}::bigint[],
                  ${rows.map((r) => r.state)}::text[])
           AS r(m, c, s, i, item, allergen, history, state)
    `.execute(tx.trx);
    // Completeness: exactly one stored row per published fact (the runtime cannot read them
    // back, OD-2; the insert count is the evidence available to it).
    if (Number(result.numAffectedRows ?? -1) !== rows.length) {
      throw new PublicationIntegrityError('provenance rows not all inserted');
    }
  }
  return summary(inserted);
}
