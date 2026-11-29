// Publication persistence schema (Phase 8a.2.1; migration 0010; D-045, D-046; G-414). Every
// application write runs as the restricted runtime role through withTenant(); the cluster
// superuser only seeds, inspects and shows the documented administrator limits (G-406). Schema
// only: no publishing transaction exists yet, so rows are written directly by the tests.
import { createHash, randomUUID } from 'node:crypto';
import {
  copyFileSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { MENU_ACTIVITY_ACTIONS } from '@platform/contracts';
import { sql } from 'kysely';
import type { RawBuilder } from 'kysely';
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, inject, it } from 'vitest';

import { adminQuery, asRole, seedAccount, seedTenant } from '../../../test/db/fixtures.js';
import type { Seeded } from '../../../test/db/fixtures.js';
import { provisionDatabase } from '../../../test/db/provision.js';
import { createDatabase, inspectRuntimeRole, toTenantId, withTenant } from './database.js';
import type { Db, TenantTransaction } from './database.js';
import { migrate } from './migrate.js';

const { adminUrl, ownerUrl, runtimeUrl, operatorUrl } = inject('database');
const migrationsDir = inject('migrationsDir');

const PUBLICATIONS = 'menu_publications';
const PROVENANCE = 'menu_publication_allergen_provenance';
const TABLES = [PUBLICATIONS, PROVENANCE] as const;
const MAX_BYTES = 4_194_304;

let db: Db;
let A: Seeded;
let B: Seeded;

function inTenant<T>(tenant: Seeded, fn: (trx: TenantTransaction) => Promise<T>): Promise<T> {
  return withTenant(db, toTenantId(tenant.tenantId), fn);
}

async function run<R>(tenant: Seeded, query: RawBuilder<R>): Promise<R[]> {
  return inTenant(tenant, async (trx) => (await query.execute(trx)).rows);
}

async function count(table: string): Promise<number> {
  const { rows } = await adminQuery<{ n: number }>(
    adminUrl,
    `SELECT count(*)::int AS n FROM app.${table}`,
  );
  return rows[0]?.n ?? -1;
}

let sequence = 0;
type Publication = {
  id: string;
  sequence: number;
  snapshot: Buffer;
  fingerprint: string;
  bytes: number;
  items: number;
  schemaVersion: number;
  actor: string;
};

/** A consistent publication row for tenant `t`; `over` breaks exactly one property. */
function publication(t: Seeded, over: Partial<Publication> = {}): Publication {
  const snapshot = over.snapshot ?? Buffer.from(`{"schemaVersion":1,"n":${String(sequence)}}`);
  return {
    id: randomUUID(),
    sequence: (sequence += 1),
    snapshot,
    fingerprint: createHash('sha256').update(snapshot).digest('hex'),
    bytes: snapshot.length,
    items: 1,
    schemaVersion: 1,
    actor: t.accountId,
    ...over,
  };
}

const insertPublication = (t: Seeded, p: Publication, tenantId = t.tenantId) =>
  run(
    t,
    sql`INSERT INTO app.menu_publications
          (tenant_id, id, sequence, fingerprint, schema_version, snapshot, serialized_bytes,
           active_items, actor_account_id)
        VALUES (${tenantId}, ${p.id}, ${p.sequence}, ${p.fingerprint}, ${p.schemaVersion},
                ${p.snapshot}, ${p.bytes}, ${p.items}, ${p.actor})`,
  );

let menuPosition = 0;

/** One item with confirmed `milk` (contains) and `eggs` (may_contain) facts, by the runtime. */
async function itemWithFacts(t: Seeded, itemId: string = randomUUID()) {
  const ids = { menu: randomUUID(), category: randomUUID(), item: itemId };
  const position = (menuPosition += 1); // menu positions are unique within a tenant
  const tid = t.tenantId;
  await inTenant(t, async (trx) => {
    await sql`INSERT INTO app.menus (tenant_id, id, position) VALUES (${tid}, ${ids.menu}, ${position})`.execute(
      trx,
    );
    await sql`INSERT INTO app.menu_categories (tenant_id, id, menu_id, position)
              VALUES (${tid}, ${ids.category}, ${ids.menu}, 0)`.execute(trx);
    await sql`INSERT INTO app.menu_items (tenant_id, id, category_id, price_presentation, position)
              VALUES (${tid}, ${ids.item}, ${ids.category}, 'price_on_request', 0)`.execute(trx);
    for (const [allergen, state] of [
      ['milk', 'contains'],
      ['eggs', 'may_contain'],
    ]) {
      await sql`INSERT INTO app.item_allergens (tenant_id, item_id, allergen, state, confirmed_by)
                VALUES (${tid}, ${ids.item}, ${allergen}, ${state}, ${t.accountId})`.execute(trx);
    }
  });
  const history = async (allergen: string) =>
    (
      await adminQuery<{ id: string }>(
        adminUrl,
        `SELECT id::text FROM app.item_allergen_history
         WHERE tenant_id = $1 AND item_id = $2 AND allergen = $3 ORDER BY id DESC LIMIT 1`,
        [tid, ids.item, allergen],
      )
    ).rows[0]?.id as string;
  return { ...ids, milkHistory: await history('milk'), eggsHistory: await history('eggs') };
}

type Provenance = {
  publication: string;
  menuIndex: number;
  categoryIndex: number;
  subcategoryIndex: number | null;
  itemIndex: number;
  item: string;
  allergen: string;
  history: string;
  state: string;
};

const insertProvenance = (t: Seeded, p: Provenance, tenantId = t.tenantId) =>
  run(
    t,
    sql`INSERT INTO app.menu_publication_allergen_provenance
          (tenant_id, publication_id, menu_index, category_index, subcategory_index, item_index,
           item_id, allergen, history_id, state)
        VALUES (${tenantId}, ${p.publication}, ${p.menuIndex}, ${p.categoryIndex},
                ${p.subcategoryIndex}, ${p.itemIndex}, ${p.item}, ${p.allergen},
                ${p.history}::bigint, ${p.state})`,
  );

/** A published publication with an item whose facts can be linked. */
async function published(t: Seeded) {
  const p = publication(t);
  await insertPublication(t, p);
  const facts = await itemWithFacts(t);
  const milk: Provenance = {
    publication: p.id,
    menuIndex: 0,
    categoryIndex: 0,
    subcategoryIndex: null,
    itemIndex: 0,
    item: facts.item,
    allergen: 'milk',
    history: facts.milkHistory,
    state: 'contains',
  };
  return { p, facts, milk };
}

const refusedBy = (p: Promise<unknown>, pattern: RegExp) => expect(p).rejects.toThrow(pattern);
/** Refused by the provenance link trigger with this SQLSTATE (PTP01 publication, PTP02 history). */
const refusedWith = (p: Promise<unknown>, code: 'PTP01' | 'PTP02') =>
  expect(p).rejects.toMatchObject({ code });

beforeAll(async () => {
  db = createDatabase({ connectionString: runtimeUrl, maxConnections: 4 });
  A = await seedTenant(adminUrl);
  B = await seedTenant(adminUrl);
});

afterAll(async () => {
  await db.destroy();
});

describe('migration 0010 (8a.2.1)', () => {
  it('is recorded with the checksum of the file', async () => {
    const file = readFileSync(join(migrationsDir, '0010_menu_publication.sql'));
    const { rows } = await adminQuery<{ checksum: string }>(
      adminUrl,
      "SELECT checksum FROM migrations.applied WHERE name = '0010_menu_publication.sql'",
    );
    expect(rows[0]?.checksum).toBe(createHash('sha256').update(file).digest('hex'));
  });

  it('creates both tables with RLS enabled and forced, and an uncompressed external snapshot', async () => {
    const { rows } = await adminQuery<{ name: string; rls: boolean; force: boolean }>(
      adminUrl,
      `SELECT c.relname AS name, c.relrowsecurity AS rls, c.relforcerowsecurity AS force
       FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
       WHERE n.nspname = 'app' AND c.relname = ANY ($1) ORDER BY 1`,
      [[...TABLES]],
    );
    expect(rows).toEqual([
      { name: PROVENANCE, rls: true, force: true },
      { name: PUBLICATIONS, rls: true, force: true },
    ]);
    const storage = await adminQuery<{ storage: string }>(
      adminUrl,
      `SELECT attstorage AS storage FROM pg_attribute
       WHERE attrelid = 'app.menu_publications'::regclass AND attname = 'snapshot'`,
    );
    expect(storage.rows[0]?.storage).toBe('e'); // EXTERNAL: out of line, never compressed
  });

  it('defines exactly the reviewed constraints and indexes', async () => {
    const { rows } = await adminQuery<{
      tbl: string;
      name: string;
      type: string;
      deferred: boolean;
    }>(
      adminUrl,
      `SELECT conrelid::regclass::text AS tbl, conname AS name, contype AS type,
              condeferred AS deferred
       FROM pg_constraint
       WHERE conrelid IN ('app.menu_publications'::regclass,
                          'app.menu_publication_allergen_provenance'::regclass)
         AND contype IN ('p', 'u', 'f', 'c')
       ORDER BY 1, 2`,
    );
    expect(rows.map((r) => `${r.tbl} ${r.name} ${r.type}${r.deferred ? ' deferred' : ''}`)).toEqual(
      [
        `app.${PROVENANCE} ${PROVENANCE}_category_index_check c`,
        `app.${PROVENANCE} ${PROVENANCE}_fact_fk f`,
        `app.${PROVENANCE} ${PROVENANCE}_item_index_check c`,
        `app.${PROVENANCE} ${PROVENANCE}_location_unique u`,
        `app.${PROVENANCE} ${PROVENANCE}_menu_index_check c`,
        `app.${PROVENANCE} ${PROVENANCE}_pkey p`,
        `app.${PROVENANCE} ${PROVENANCE}_subcategory_index_check c`,
        `app.${PUBLICATIONS} ${PUBLICATIONS}_active_items_check c`,
        `app.${PUBLICATIONS} ${PUBLICATIONS}_actor_fk f deferred`,
        `app.${PUBLICATIONS} ${PUBLICATIONS}_byte_count c`,
        `app.${PUBLICATIONS} ${PUBLICATIONS}_fingerprint_check c`,
        `app.${PUBLICATIONS} ${PUBLICATIONS}_fingerprint_integrity c`,
        `app.${PUBLICATIONS} ${PUBLICATIONS}_pkey p`,
        `app.${PUBLICATIONS} ${PUBLICATIONS}_schema_version_check c`,
        `app.${PUBLICATIONS} ${PUBLICATIONS}_sequence_check c`,
        `app.${PUBLICATIONS} ${PUBLICATIONS}_sequence_unique u`,
        `app.${PUBLICATIONS} ${PUBLICATIONS}_serialized_bytes_check c`,
        `app.${PUBLICATIONS} ${PUBLICATIONS}_tenant_fk f`,
      ],
    );
    // Option B: no foreign key into an append-only table, and no extra key on the history.
    const intoAppendOnly = await adminQuery(
      adminUrl,
      `SELECT conname FROM pg_constraint WHERE contype = 'f'
       AND confrelid IN ('app.menu_publications'::regclass,
                         'app.item_allergen_history'::regclass)`,
    );
    expect(intoAppendOnly.rows).toEqual([]);
    const historyKeys = await adminQuery<{ name: string }>(
      adminUrl,
      `SELECT conname AS name FROM pg_constraint
       WHERE conrelid = 'app.item_allergen_history'::regclass AND contype IN ('u', 'p')`,
    );
    expect(historyKeys.rows).toEqual([{ name: 'item_allergen_history_pkey' }]);
    const index = await adminQuery(
      adminUrl,
      `SELECT 1 FROM pg_indexes WHERE schemaname = 'app'
       AND indexname = 'menu_publication_allergen_provenance_history_idx'`,
    );
    expect(index.rowCount).toBe(1);
  });

  it('leaves the restricted runtime role passing the startup role check', async () => {
    expect(await inspectRuntimeRole(db, 'runtime')).toEqual([]);
  });

  it('is atomic, and preserves existing activity records when it applies', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'migrations-0010-'));
    const name = `platform_test_a821_${String(process.pid)}`;
    try {
      for (const file of readdirSync(migrationsDir).filter((f) => f < '0010')) {
        copyFileSync(join(migrationsDir, file), join(dir, file));
      }
      const real = readFileSync(join(migrationsDir, '0010_menu_publication.sql'), 'utf8');
      writeFileSync(join(dir, '0010_menu_publication.sql'), `${real}\nSELECT 1 / 0;\n`);
      await expect(provisionDatabase(adminUrl, name, dir)).rejects.toThrow();

      const otherAdmin = new URL(adminUrl);
      otherAdmin.pathname = `/${name}`;
      const other = otherAdmin.toString();
      const tables = await adminQuery(
        other,
        `SELECT 1 FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
         WHERE n.nspname = 'app' AND c.relname = ANY ($1)`,
        [[...TABLES]],
      );
      expect(tables.rowCount).toBe(0);
      const trigger = await adminQuery(
        other,
        "SELECT 1 FROM pg_proc WHERE proname = 'menu_publication_provenance_links'",
      );
      expect(trigger.rowCount).toBe(0);

      // An activity record written under the 0009 vocabulary survives the replacement.
      const t = await seedTenant(other);
      await adminQuery(
        other,
        `INSERT INTO app.menu_activity (tenant_id, actor_account_id, action, entity_type, entity_id)
         VALUES ($1, $2, 'allergen.confirmed', 'item', $3)`,
        [t.tenantId, t.accountId, randomUUID()],
      );
      await expect(
        adminQuery(
          other,
          `INSERT INTO app.menu_activity (tenant_id, actor_account_id, action, entity_type, entity_id)
           VALUES ($1, $2, 'menu.published', 'publication', $3)`,
          [t.tenantId, t.accountId, randomUUID()],
        ),
      ).rejects.toThrow(/menu_activity_action_check/);

      const otherOwner = new URL(ownerUrl);
      otherOwner.pathname = `/${name}`;
      expect((await migrate(otherOwner.toString(), migrationsDir)).applied).toEqual([
        '0010_menu_publication.sql',
      ]);
      const kept = await adminQuery<{ action: string }>(
        other,
        'SELECT action FROM app.menu_activity WHERE tenant_id = $1',
        [t.tenantId],
      );
      expect(kept.rows).toEqual([{ action: 'allergen.confirmed' }]);
    } finally {
      rmSync(dir, { recursive: true, force: true });
      await adminQuery(adminUrl, `DROP DATABASE IF EXISTS ${name} WITH (FORCE)`);
    }
  });
});

describe('publications: integrity constraints', () => {
  it('accepts a consistent publication and sets the time on the server', async () => {
    const p = publication(A);
    await insertPublication(A, p);
    const { rows } = await adminQuery<{ fp: string; bytes: number; fresh: boolean }>(
      adminUrl,
      `SELECT encode(sha256(snapshot), 'hex') AS fp, octet_length(snapshot) AS bytes,
              published_at > now() - interval '1 minute' AS fresh
       FROM app.menu_publications WHERE tenant_id = $1 AND id = $2`,
      [A.tenantId, p.id],
    );
    expect(rows).toEqual([{ fp: p.fingerprint, bytes: p.bytes, fresh: true }]);
  });

  it('keeps the exact bytes, uncompressed, of a large compressible snapshot', async () => {
    const snapshot = Buffer.from(`{"x":"${'a'.repeat(1_000_000)}"}`);
    const p = publication(A, { snapshot });
    await insertPublication(A, p);
    const { rows } = await adminQuery<{ same: boolean; compression: string | null }>(
      adminUrl,
      `SELECT snapshot = $3 AS same, pg_column_compression(snapshot) AS compression
       FROM app.menu_publications WHERE tenant_id = $1 AND id = $2`,
      [A.tenantId, p.id, snapshot],
    );
    expect(rows).toEqual([{ same: true, compression: null }]);
  });

  it('refuses a fingerprint that is not the SHA-256 of the stored bytes', async () => {
    const other = createHash('sha256').update('something else').digest('hex');
    await refusedBy(
      insertPublication(A, publication(A, { fingerprint: other })),
      /menu_publications_fingerprint_integrity/,
    );
  });

  it.each([
    ['upper case', 'A'.repeat(64)],
    ['too short', 'a'.repeat(63)],
    ['not hex', 'g'.repeat(64)],
  ])('refuses a malformed fingerprint (%s)', async (_label, fingerprint) => {
    await refusedBy(
      insertPublication(A, publication(A, { fingerprint })),
      /menu_publications_fingerprint_check/,
    );
  });

  it('refuses a byte count that differs from the stored bytes', async () => {
    const p = publication(A);
    await refusedBy(
      insertPublication(A, { ...p, bytes: p.bytes + 1 }),
      /menu_publications_byte_count/,
    );
  });

  it('accepts exactly 4,194,304 bytes and refuses one more', async () => {
    const at = (n: number) => Buffer.alloc(n, 0x61);
    await insertPublication(A, publication(A, { snapshot: at(MAX_BYTES) }));
    await refusedBy(
      insertPublication(A, publication(A, { snapshot: at(MAX_BYTES + 1) })),
      /menu_publications_serialized_bytes_check/,
    );
    await refusedBy(
      insertPublication(A, publication(A, { snapshot: Buffer.alloc(0) })),
      /menu_publications_serialized_bytes_check/,
    );
  });

  it('accepts 0 and 5,000 active items and refuses 5,001 or a negative count', async () => {
    await insertPublication(A, publication(A, { items: 0 }));
    await insertPublication(A, publication(A, { items: 5_000 }));
    for (const items of [5_001, -1]) {
      await refusedBy(
        insertPublication(A, publication(A, { items })),
        /menu_publications_active_items_check/,
      );
    }
  });

  it('accepts schema version 1 only', async () => {
    for (const schemaVersion of [0, 2]) {
      await refusedBy(
        insertPublication(A, publication(A, { schemaVersion })),
        /menu_publications_schema_version_check/,
      );
    }
  });

  it('refuses a sequence below 1 and a repeated sequence in the same tenant only', async () => {
    await refusedBy(
      insertPublication(A, publication(A, { sequence: 0 })),
      /menu_publications_sequence_check/,
    );
    const p = publication(A);
    await insertPublication(A, p);
    await refusedBy(
      insertPublication(A, publication(A, { sequence: p.sequence })),
      /menu_publications_sequence_unique/,
    );
    await insertPublication(B, publication(B, { sequence: p.sequence })); // other tenant: fine
  });

  it('refuses a repeated publication id in the same tenant', async () => {
    const p = publication(A);
    await insertPublication(A, p);
    await refusedBy(
      insertPublication(A, { ...publication(A), id: p.id }),
      /menu_publications_pkey/,
    );
  });

  it('refuses an actor who is not a member of the tenant (checked at commit)', async () => {
    const stranger = await seedAccount(adminUrl);
    await refusedBy(
      insertPublication(A, publication(A, { actor: stranger })),
      /menu_publications_actor_fk/,
    );
    await refusedBy(
      insertPublication(A, publication(A, { actor: B.accountId })),
      /menu_publications_actor_fk/,
    );
  });

  it('refuses a publication for a tenant that does not exist', async () => {
    const ghost = { tenantId: randomUUID(), accountId: A.accountId };
    await refusedBy(insertPublication(ghost, publication(ghost)), /menu_publications_tenant_fk/);
  });
});

describe('allergen provenance (G-414): relational integrity', () => {
  it('accepts a fact linked to its own history row and state', async () => {
    const { milk } = await published(A);
    await insertProvenance(A, milk);
    expect(await count(PROVENANCE)).toBeGreaterThan(0);
  });

  it('recovers the confirmer and the microsecond time from the history row, not from a copy', async () => {
    const { p, milk } = await published(A);
    await insertProvenance(A, milk);
    const { rows } = await adminQuery<{ actor: string; exact: boolean }>(
      adminUrl,
      `SELECT h.confirmed_by AS actor, h.confirmed_at = f.confirmed_at AS exact
       FROM app.menu_publication_allergen_provenance v
       JOIN app.item_allergen_history h ON h.tenant_id = v.tenant_id AND h.id = v.history_id
       JOIN app.item_allergens f
         ON f.tenant_id = v.tenant_id AND f.item_id = v.item_id AND f.allergen = v.allergen
       WHERE v.tenant_id = $1 AND v.publication_id = $2`,
      [A.tenantId, p.id],
    );
    expect(rows).toEqual([{ actor: A.accountId, exact: true }]);
    const columns = await adminQuery<{ name: string }>(
      adminUrl,
      `SELECT attname AS name FROM pg_attribute
       WHERE attrelid = 'app.menu_publication_allergen_provenance'::regclass AND attnum > 0
         AND NOT attisdropped ORDER BY attnum`,
    );
    expect(columns.rows.map((c) => c.name)).not.toContain('confirmed_by');
    expect(columns.rows.map((c) => c.name)).not.toContain('confirmed_at');
  });

  it('keeps pointing at the published history row after a later re-confirmation', async () => {
    const { facts, milk } = await published(A);
    await insertProvenance(A, milk);
    await run(
      A,
      sql`UPDATE app.item_allergens SET state = 'confirmed_absent', version = version + 1
          WHERE item_id = ${facts.item} AND allergen = 'milk'`,
    );
    const { rows } = await adminQuery<{ state: string; latest: boolean }>(
      adminUrl,
      `SELECT h.new_state AS state,
              h.id = (SELECT max(id) FROM app.item_allergen_history x
                      WHERE x.tenant_id = h.tenant_id AND x.item_id = h.item_id
                        AND x.allergen = h.allergen) AS latest
       FROM app.menu_publication_allergen_provenance v
       JOIN app.item_allergen_history h ON h.tenant_id = v.tenant_id AND h.id = v.history_id
       WHERE v.tenant_id = $1 AND v.publication_id = $2`,
      [A.tenantId, milk.publication],
    );
    expect(rows).toEqual([{ state: 'contains', latest: false }]);
  });

  it('refuses a history row of another item', async () => {
    const { milk } = await published(A);
    const other = await itemWithFacts(A);
    await refusedWith(insertProvenance(A, { ...milk, history: other.milkHistory }), 'PTP02');
  });

  it('refuses a history row of another allergen of the same item', async () => {
    const { facts, milk } = await published(A);
    await refusedWith(insertProvenance(A, { ...milk, history: facts.eggsHistory }), 'PTP02');
  });

  it('refuses a state the history row did not record', async () => {
    const { milk } = await published(A);
    await refusedWith(insertProvenance(A, { ...milk, state: 'may_contain' }), 'PTP02');
  });

  it('refuses an allergen fact that does not exist (trigger first, then the fact key)', async () => {
    const { milk } = await published(A);
    await refusedWith(insertProvenance(A, { ...milk, allergen: 'fish' }), 'PTP02');
    // The fact key is a second, independent layer: shown with the trigger disabled in a
    // superuser transaction that is rolled back.
    const client = new pg.Client({ connectionString: adminUrl });
    await client.connect();
    try {
      await client.query('BEGIN');
      await client.query(
        `ALTER TABLE app.${PROVENANCE} DISABLE TRIGGER menu_publication_allergen_provenance_links`,
      );
      await expect(
        client.query(
          `INSERT INTO app.${PROVENANCE} (tenant_id, publication_id, menu_index, category_index,
             item_index, item_id, allergen, history_id, state)
           VALUES ($1, $2, 0, 0, 0, $3, 'fish', $4, 'contains')`,
          [A.tenantId, milk.publication, milk.item, milk.history],
        ),
      ).rejects.toThrow(/menu_publication_allergen_provenance_fact_fk/);
    } finally {
      await client.query('ROLLBACK');
      await client.end();
    }
    const enabled = await adminQuery<{ e: string }>(
      adminUrl,
      "SELECT tgenabled AS e FROM pg_trigger WHERE tgname = 'menu_publication_allergen_provenance_links'",
    );
    expect(enabled.rows).toEqual([{ e: 'O' }]);
  });

  it('refuses an unknown publication', async () => {
    const { milk } = await published(A);
    await refusedWith(insertProvenance(A, { ...milk, publication: randomUUID() }), 'PTP01');
  });

  it("refuses another tenant's publication, item or history row", async () => {
    const a = await published(A);
    const b = await published(B);
    for (const mixed of [
      { ...b.milk, publication: a.p.id },
      { ...b.milk, item: a.facts.item, history: a.facts.milkHistory },
    ]) {
      await refusedBy(
        insertProvenance(B, mixed),
        /no publication of this tenant|no matching allergen history row|_fact_fk/,
      );
    }
  });

  it('refuses a second row for the same fact or the same location', async () => {
    const { facts, milk } = await published(A);
    await insertProvenance(A, milk);
    await refusedBy(
      insertProvenance(A, { ...milk, itemIndex: 1 }),
      /menu_publication_allergen_provenance_pkey/,
    );
    // Same location (subcategory null on both) for another fact of another item.
    const other = await itemWithFacts(A);
    await refusedBy(
      insertProvenance(A, {
        ...milk,
        item: other.item,
        history: other.milkHistory,
      }),
      /menu_publication_allergen_provenance_location_unique/,
    );
    // Same item and indexes but another allergen is a different fact: accepted.
    await insertProvenance(A, {
      ...milk,
      allergen: 'eggs',
      history: facts.eggsHistory,
      state: 'may_contain',
    });
  });

  it.each([
    ['menuIndex', { menuIndex: -1 }],
    ['categoryIndex', { categoryIndex: -1 }],
    ['subcategoryIndex', { subcategoryIndex: -1 }],
    ['itemIndex', { itemIndex: -1 }],
  ])('refuses a negative %s', async (_label, over) => {
    const { milk } = await published(A);
    await refusedBy(insertProvenance(A, { ...milk, ...over }), /_check/);
  });
});

describe('provenance link trigger (Option B, D-046)', () => {
  it('is a SECURITY INVOKER trigger function owned by the migration role, executable by nobody', async () => {
    const { rows } = await adminQuery<{ secdef: boolean; owner: string; acl: string | null }>(
      adminUrl,
      `SELECT prosecdef AS secdef, pg_get_userbyid(proowner) AS owner, proacl::text AS acl
       FROM pg_proc WHERE proname = 'menu_publication_provenance_links'`,
    );
    expect(rows).toHaveLength(1);
    expect(rows[0]?.secdef).toBe(false);
    expect(rows[0]?.owner).toBe('app_owner');
    expect(rows[0]?.acl ?? '').not.toMatch(/(^|,)=X|app_runtime|app_operator|app_definer/);
    const trigger = await adminQuery<{ enabled: string; timing: number }>(
      adminUrl,
      `SELECT tgenabled AS enabled, tgtype::int AS timing FROM pg_trigger
       WHERE tgname = 'menu_publication_allergen_provenance_links'`,
    );
    // Enabled ('O'), BEFORE (2) INSERT (4) FOR EACH ROW (1).
    expect(trigger.rows).toEqual([{ enabled: 'O', timing: 7 }]);
  });

  it('accepts a valid row inserted by the runtime in its tenant context', async () => {
    const { p, milk } = await published(A);
    await insertProvenance(A, milk);
    const { rows } = await adminQuery<{ n: number }>(
      adminUrl,
      `SELECT count(*)::int AS n FROM app.menu_publication_allergen_provenance
       WHERE tenant_id = $1 AND publication_id = $2`,
      [A.tenantId, p.id],
    );
    expect(rows[0]?.n).toBe(1);
  });

  it("refuses another tenant's publication or history row even where RLS does not apply", async () => {
    // A superuser bypasses RLS, so only the trigger's own tenant conditions can refuse these.
    const a = await published(A);
    const b = await published(B);
    // Tenant B holds an item with the same id as A's (ids are unique per tenant only).
    const twin = await itemWithFacts(B, a.facts.item);
    const insertAsSuperuser = (v: Provenance, tenantId: string) =>
      adminQuery(
        adminUrl,
        `INSERT INTO app.menu_publication_allergen_provenance
           (tenant_id, publication_id, menu_index, category_index, subcategory_index, item_index,
            item_id, allergen, history_id, state)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
        [
          tenantId,
          v.publication,
          v.menuIndex,
          v.categoryIndex,
          v.subcategoryIndex,
          v.itemIndex,
          v.item,
          v.allergen,
          v.history,
          v.state,
        ],
      );
    await refusedWith(insertAsSuperuser({ ...b.milk, publication: a.p.id }, B.tenantId), 'PTP01');
    await refusedWith(
      insertAsSuperuser(
        { ...b.milk, item: twin.item, history: a.facts.milkHistory, itemIndex: 1 },
        B.tenantId,
      ),
      'PTP02',
    );
    // The same row with B's own history row of the twin item is accepted.
    await insertAsSuperuser(
      { ...b.milk, item: twin.item, history: twin.milkHistory, itemIndex: 1 },
      B.tenantId,
    );
  });

  it('checks the links even for a superuser, who bypasses RLS', async () => {
    const { milk } = await published(A);
    const insert = (over: Partial<Provenance>) => {
      const v = { ...milk, ...over };
      return adminQuery(
        adminUrl,
        `INSERT INTO app.menu_publication_allergen_provenance
           (tenant_id, publication_id, menu_index, category_index, subcategory_index, item_index,
            item_id, allergen, history_id, state)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
        [
          A.tenantId,
          v.publication,
          v.menuIndex,
          v.categoryIndex,
          v.subcategoryIndex,
          v.itemIndex,
          v.item,
          v.allergen,
          v.history,
          v.state,
        ],
      );
    };
    await refusedWith(insert({ publication: randomUUID() }), 'PTP01');
    await refusedWith(insert({ state: 'unknown' }), 'PTP02');
    await refusedWith(insert({ history: '9223372036854775807' }), 'PTP02');
  });

  it('fails closed when the runtime cannot read the referenced history (no silent pass)', async () => {
    const { milk } = await published(A);
    await adminQuery(adminUrl, 'REVOKE SELECT ON app.item_allergen_history FROM app_runtime');
    try {
      await refusedBy(insertProvenance(A, milk), /permission denied/);
    } finally {
      await adminQuery(adminUrl, 'GRANT SELECT ON app.item_allergen_history TO app_runtime');
    }
    expect(await inspectRuntimeRole(db, 'runtime')).toEqual([]);
    await insertProvenance(A, milk); // restored: the same row is now accepted
  });

  it("does not see another tenant's publication or history through RLS", async () => {
    const a = await published(A);
    const b = await published(B);
    // Stamped with B (B's context), pointing at A's publication: not visible, refused.
    await refusedWith(insertProvenance(B, { ...b.milk, publication: a.p.id }), 'PTP01');
    // Stamped with B, A's history row of the same allergen and state: not visible, refused.
    await refusedWith(insertProvenance(B, { ...b.milk, history: a.facts.milkHistory }), 'PTP02');
  });
});

describe('tenant isolation and RLS', () => {
  it('without a tenant context the runtime sees no publication and writes none', async () => {
    const client = new pg.Client({ connectionString: runtimeUrl });
    await client.connect();
    try {
      const { rows } = await client.query('SELECT 1 FROM app.menu_publications');
      expect(rows).toEqual([]);
      const p = publication(A);
      await expect(
        client.query(
          `INSERT INTO app.menu_publications (tenant_id, id, sequence, fingerprint, schema_version,
             snapshot, serialized_bytes, active_items, actor_account_id)
           VALUES ($1, $2, $3, $4, 1, $5, $6, 1, $7)`,
          [A.tenantId, p.id, p.sequence, p.fingerprint, p.snapshot, p.bytes, p.actor],
        ),
      ).rejects.toThrow(/row-level security/);
    } finally {
      await client.end();
    }
  });

  it("in another tenant's context the runtime sees none of the first tenant's publications", async () => {
    await insertPublication(A, publication(A));
    const seen = await run(
      B,
      sql<{ tenant_id: string }>`SELECT tenant_id FROM app.menu_publications`,
    );
    expect(seen.every((r) => r.tenant_id === B.tenantId)).toBe(true);
    const own = await run(
      A,
      sql<{ tenant_id: string }>`SELECT tenant_id FROM app.menu_publications`,
    );
    expect(own.length).toBeGreaterThan(0);
    expect(own.every((r) => r.tenant_id === A.tenantId)).toBe(true);
  });

  it("refuses a publication or provenance row stamped with another tenant's id", async () => {
    await refusedBy(insertPublication(B, publication(B), A.tenantId), /row-level security/);
    const { milk } = await published(A);
    // Refused before RLS by the link trigger (A's publication is not visible in B's context);
    // the RLS WITH CHECK would refuse it next.
    await refusedBy(
      insertProvenance(B, milk, A.tenantId),
      /row-level security|no publication of this tenant/,
    );
  });

  it('the runtime cannot read provenance at all, not even its own tenant', async () => {
    const { milk } = await published(A);
    await insertProvenance(A, milk);
    await refusedBy(
      run(A, sql`SELECT * FROM app.menu_publication_allergen_provenance`),
      /permission denied/,
    );
    await refusedBy(
      run(
        A,
        sql`INSERT INTO app.menu_publication_allergen_provenance
              (tenant_id, publication_id, menu_index, category_index, item_index, item_id,
               allergen, history_id, state)
            VALUES (${A.tenantId}, ${milk.publication}, 0, 0, 5, ${milk.item}, 'eggs', 1, 'x')
            RETURNING tenant_id`,
      ),
      /permission denied/,
    );
  });

  it('the migration role reads no publication or provenance row despite owning the tables', async () => {
    for (const table of TABLES) {
      const { rows } = await asRole(ownerUrl, `SELECT 1 FROM app.${table}`);
      expect(rows, table).toEqual([]);
    }
    expect(await count(PUBLICATIONS)).toBeGreaterThan(0);
  });

  it('the operator role has no access', async () => {
    for (const table of TABLES) {
      await refusedBy(asRole(operatorUrl, `SELECT 1 FROM app.${table}`), /permission denied/);
    }
  });
});

describe('append-only publications and provenance (G-406)', () => {
  const statements = (table: string): [string, string][] => [
    ['UPDATE', `UPDATE app.${table} SET tenant_id = tenant_id`],
    ['DELETE', `DELETE FROM app.${table}`],
    ['TRUNCATE', `TRUNCATE app.${table}`],
  ];

  beforeAll(async () => {
    const { milk } = await published(A);
    await insertProvenance(A, milk);
  });

  it.each(TABLES.map((t) => [t]))(
    'the runtime cannot UPDATE, DELETE or TRUNCATE %s',
    async (table) => {
      for (const [verb, statement] of statements(table)) {
        await expect(run(A, sql.raw(statement)), verb).rejects.toThrow(/permission denied/);
      }
    },
  );

  it.each(TABLES.map((t) => [t]))(
    'the migration role (owner) cannot UPDATE, DELETE or TRUNCATE %s',
    async (table) => {
      for (const [verb, statement] of statements(table)) {
        await expect(asRole(ownerUrl, statement), verb).rejects.toThrow(/permission denied/);
      }
    },
  );

  it.each(TABLES.map((t) => [t]))(
    'even a superuser UPDATE, DELETE or TRUNCATE of %s is refused by the trigger',
    async (table) => {
      const before = await count(table);
      for (const [verb, statement] of statements(table)) {
        await expect(adminQuery(adminUrl, statement), verb).rejects.toThrow(/append-only/);
      }
      expect(await count(table)).toBe(before);
    },
  );

  it('LIMITATION (documented, G-406): a superuser can bypass the triggers', async () => {
    const client = new pg.Client({ connectionString: adminUrl });
    await client.connect();
    try {
      const before = await count(PROVENANCE);
      expect(before).toBeGreaterThan(0);
      await client.query('BEGIN');
      await client.query("SET LOCAL session_replication_role = 'replica'");
      const deleted = await client.query(`DELETE FROM app.${PROVENANCE}`);
      expect(deleted.rowCount).toBe(before);
      await client.query('ROLLBACK');
      expect(await count(PROVENANCE)).toBe(before);
    } finally {
      await client.end();
    }
  });
});

describe('runtime grants and the startup role check (OD-2)', () => {
  const privileges = async (role: string, table: string) =>
    (
      await adminQuery<{ priv: string }>(
        adminUrl,
        `SELECT p AS priv FROM unnest(ARRAY['SELECT', 'INSERT', 'UPDATE', 'DELETE', 'TRUNCATE',
                                             'REFERENCES', 'TRIGGER']) AS p
         WHERE has_table_privilege($1, $2, p)
            OR (p IN ('SELECT', 'INSERT', 'UPDATE', 'REFERENCES')
                AND has_any_column_privilege($1, $2, p))
         ORDER BY 1`,
        [role, `app.${table}`],
      )
    ).rows.map((r) => r.priv);

  it('gives the runtime SELECT and INSERT on publications, INSERT only on provenance', async () => {
    expect(await privileges('app_runtime', PUBLICATIONS)).toEqual(['INSERT', 'SELECT']);
    expect(await privileges('app_runtime', PROVENANCE)).toEqual(['INSERT']);
  });

  it('gives the operator and the definer nothing', async () => {
    for (const role of ['app_operator', 'app_definer']) {
      for (const table of TABLES)
        expect(await privileges(role, table), `${role} ${table}`).toEqual([]);
    }
  });

  it('never lets the runtime choose the publication time', async () => {
    const { rows } = await adminQuery<{ ok: boolean }>(
      adminUrl,
      "SELECT has_column_privilege('app_runtime', 'app.menu_publications', 'published_at', 'INSERT') AS ok",
    );
    expect(rows[0]?.ok).toBe(false);
  });

  it('refuses startup when the runtime could read provenance', async () => {
    await adminQuery(adminUrl, `GRANT SELECT ON app.${PROVENANCE} TO app_runtime`);
    try {
      const problems = await inspectRuntimeRole(db, 'runtime');
      expect(problems.join(' ')).toContain(`table:app.${PROVENANCE}:SELECT`);
    } finally {
      await adminQuery(adminUrl, `REVOKE SELECT ON app.${PROVENANCE} FROM app_runtime`);
    }
    expect(await inspectRuntimeRole(db, 'runtime')).toEqual([]);
  });

  it('refuses startup when the runtime lacks the publication INSERT grant', async () => {
    await adminQuery(adminUrl, `REVOKE INSERT ON app.${PUBLICATIONS} FROM app_runtime`);
    try {
      const problems = await inspectRuntimeRole(db, 'runtime');
      expect(problems.join(' ')).toContain(`table:app.${PUBLICATIONS}:INSERT`);
    } finally {
      await adminQuery(
        adminUrl,
        `GRANT INSERT (tenant_id, id, sequence, fingerprint, schema_version, snapshot,
                       serialized_bytes, active_items, actor_account_id)
         ON app.${PUBLICATIONS} TO app_runtime`,
      );
    }
    expect(await inspectRuntimeRole(db, 'runtime')).toEqual([]);
  });
});

describe('activity vocabulary (P-17, OD-1)', () => {
  const definition = async (name: string) =>
    (
      await adminQuery<{ def: string }>(
        adminUrl,
        `SELECT pg_get_constraintdef(oid) AS def FROM pg_constraint
         WHERE conrelid = 'app.menu_activity'::regclass AND conname = $1`,
        [name],
      )
    ).rows[0]?.def ?? '';
  const listed = (def: string) => [...def.matchAll(/'([a-z_.]+)'::text/g)].map((m) => m[1]);

  it('the database action list equals the contract vocabulary exactly', async () => {
    expect(listed(await definition('menu_activity_action_check'))).toEqual([
      ...MENU_ACTIVITY_ACTIONS,
    ]);
  });

  it('the entity types are the six Phase 4 types plus publication', async () => {
    expect(listed(await definition('menu_activity_entity_type_check'))).toEqual([
      'menu_settings',
      'menu',
      'category',
      'item',
      'modifier_group',
      'modifier_option',
      'publication',
    ]);
  });

  it('accepts menu.published for a publication, referring to the publication id', async () => {
    const p = publication(A);
    await inTenant(A, async (trx) => {
      await sql`INSERT INTO app.menu_activity (tenant_id, actor_account_id, action, entity_type, entity_id)
                VALUES (${A.tenantId}, ${A.accountId}, 'menu.published', 'publication', ${p.id})`.execute(
        trx,
      );
      await sql`INSERT INTO app.menu_publications
                  (tenant_id, id, sequence, fingerprint, schema_version, snapshot,
                   serialized_bytes, active_items, actor_account_id)
                VALUES (${A.tenantId}, ${p.id}, ${p.sequence}, ${p.fingerprint}, 1, ${p.snapshot},
                        ${p.bytes}, 1, ${A.accountId})`.execute(trx);
    });
    const { rows } = await adminQuery<{ own: boolean }>(
      adminUrl,
      `SELECT a.id::text <> a.entity_id::text AS own
       FROM app.menu_activity a JOIN app.menu_publications p
         ON p.tenant_id = a.tenant_id AND p.id = a.entity_id
       WHERE a.tenant_id = $1 AND a.action = 'menu.published'`,
      [A.tenantId],
    );
    // The activity keeps its own identity; its entity reference is the publication id.
    expect(rows).toEqual([{ own: true }]);
  });

  it('refuses an unapproved action or entity type', async () => {
    for (const [action, entity] of [
      ['menu.unpublished', 'publication'],
      ['menu.published', 'publications'],
      ['menu.published', 'snapshot'],
    ]) {
      await refusedBy(
        run(
          A,
          sql`INSERT INTO app.menu_activity (tenant_id, actor_account_id, action, entity_type, entity_id)
              VALUES (${A.tenantId}, ${A.accountId}, ${action}, ${entity}, ${randomUUID()})`,
        ),
        /menu_activity_(action|entity_type)_check/,
      );
    }
  });
});
