// Menu-domain schema (Phase 4, M4.2; migration 0008; D-043; plan §4, §5, §8). Every application
// write below runs as the restricted runtime role through withTenant(), the production
// mechanism; nothing here sets the tenant context any other way. The cluster superuser is used
// only to seed accounts and memberships, to inspect, and to show the administrator limits of §8.
import { randomUUID } from 'node:crypto';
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

const MENU_TABLES = [
  'menu_settings',
  'menus',
  'menu_categories',
  'menu_items',
  'modifier_groups',
  'modifier_options',
  'menu_texts',
  'category_texts',
  'item_texts',
  'modifier_group_texts',
  'modifier_option_texts',
  'item_allergens',
  'item_allergen_history',
  'menu_activity',
] as const;
const APPEND_ONLY = ['item_allergen_history', 'menu_activity'] as const;

let db: Db;
let A: Seeded;
let B: Seeded;
/** Tenant without menu settings (no currency). */
let N: Seeded;
/** Tenant with HUF. */
let H: Seeded;

/** Positions are unique per sibling scope; a counter keeps every seeded row distinct. */
let counter = 0;
const pos = () => (counter += 1);

function inTenant<T>(tenant: Seeded, fn: (trx: TenantTransaction) => Promise<T>): Promise<T> {
  return withTenant(db, toTenantId(tenant.tenantId), fn);
}

/** One statement in the tenant's context, in its own transaction. */
async function run<R>(tenant: Seeded, query: RawBuilder<R>): Promise<R[]> {
  return inTenant(tenant, async (trx) => (await query.execute(trx)).rows);
}

type Tree = {
  menu: string;
  root: string;
  child: string;
  item: string;
  group: string;
  option: string;
};

/** A complete menu tree for the tenant, written by the runtime role. */
async function seedTree(t: Seeded): Promise<Tree> {
  const id: Tree = {
    menu: randomUUID(),
    root: randomUUID(),
    child: randomUUID(),
    item: randomUUID(),
    group: randomUUID(),
    option: randomUUID(),
  };
  const tid = t.tenantId;
  await inTenant(t, async (trx) => {
    await sql`INSERT INTO app.menus (tenant_id, id, position) VALUES (${tid}, ${id.menu}, ${pos()})`.execute(
      trx,
    );
    await sql`INSERT INTO app.menu_texts (tenant_id, menu_id, locale, state, name)
              VALUES (${tid}, ${id.menu}, 'en', 'draft', 'Dinner')`.execute(trx);
    await sql`INSERT INTO app.menu_categories (tenant_id, id, menu_id, position)
              VALUES (${tid}, ${id.root}, ${id.menu}, ${pos()})`.execute(trx);
    await sql`INSERT INTO app.menu_categories (tenant_id, id, menu_id, parent_id, position)
              VALUES (${tid}, ${id.child}, ${id.menu}, ${id.root}, ${pos()})`.execute(trx);
    await sql`INSERT INTO app.category_texts (tenant_id, category_id, locale, state, name)
              VALUES (${tid}, ${id.root}, 'en', 'draft', 'Mains')`.execute(trx);
    await sql`INSERT INTO app.menu_items (tenant_id, id, category_id, price_presentation, position)
              VALUES (${tid}, ${id.item}, ${id.child}, 'price_on_request', ${pos()})`.execute(trx);
    await sql`INSERT INTO app.item_texts (tenant_id, item_id, locale, state, name)
              VALUES (${tid}, ${id.item}, 'en', 'draft', 'Soup')`.execute(trx);
    await sql`INSERT INTO app.modifier_groups (tenant_id, id, item_id, required, min_select, max_select, position)
              VALUES (${tid}, ${id.group}, ${id.item}, true, 1, 1, ${pos()})`.execute(trx);
    await sql`INSERT INTO app.modifier_group_texts (tenant_id, group_id, locale, state, name)
              VALUES (${tid}, ${id.group}, 'en', 'draft', 'Size')`.execute(trx);
    await sql`INSERT INTO app.modifier_options (tenant_id, id, group_id, position)
              VALUES (${tid}, ${id.option}, ${id.group}, ${pos()})`.execute(trx);
    await sql`INSERT INTO app.modifier_option_texts (tenant_id, option_id, locale, state, name)
              VALUES (${tid}, ${id.option}, 'en', 'draft', 'Large')`.execute(trx);
    await sql`INSERT INTO app.item_allergens (tenant_id, item_id, allergen, state, confirmed_by)
              VALUES (${tid}, ${id.item}, 'milk', 'contains', ${t.accountId})`.execute(trx);
    await sql`INSERT INTO app.menu_activity (tenant_id, actor_account_id, action, entity_type, entity_id)
              VALUES (${tid}, ${t.accountId}, 'menu.created', 'menu', ${id.menu})`.execute(trx);
  });
  return id;
}

async function settings(t: Seeded, currency: 'EUR' | 'HUF'): Promise<void> {
  await run(
    t,
    sql`INSERT INTO app.menu_settings (tenant_id, currency, source_locale)
        VALUES (${t.tenantId}, ${currency}, 'en')`,
  );
}

async function count(table: string): Promise<number> {
  const { rows } = await adminQuery<{ n: number }>(
    adminUrl,
    `SELECT count(*)::int AS n FROM app.${table}`,
  );
  return rows[0]?.n ?? -1;
}

let treeA: Tree;
let treeB: Tree;
let treeH: Tree;

beforeAll(async () => {
  db = createDatabase({ connectionString: runtimeUrl, maxConnections: 4 });
  [A, B, N, H] = [
    await seedTenant(adminUrl),
    await seedTenant(adminUrl),
    await seedTenant(adminUrl),
    await seedTenant(adminUrl),
  ];
  await settings(A, 'EUR');
  await settings(B, 'EUR');
  await settings(H, 'HUF');
  treeA = await seedTree(A);
  treeB = await seedTree(B);
  treeH = await seedTree(H);
});

afterAll(async () => {
  await db.destroy();
});

describe('migration 0008 on a fresh database', () => {
  it('creates every menu table with RLS enabled and forced', async () => {
    const { rows } = await adminQuery<{ name: string; rls: boolean; force: boolean }>(
      adminUrl,
      `SELECT c.relname AS name, c.relrowsecurity AS rls, c.relforcerowsecurity AS force
       FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
       WHERE n.nspname = 'app' AND c.relname = ANY ($1)`,
      [[...MENU_TABLES]],
    );
    expect(rows.map((r) => r.name).sort()).toEqual([...MENU_TABLES].sort());
    expect(rows.every((r) => r.rls && r.force)).toBe(true);
  });

  it('defines no SECURITY DEFINER function and grants nothing to the operator or definer', async () => {
    const { rows } = await adminQuery<{ name: string; secdef: boolean }>(
      adminUrl,
      `SELECT p.proname AS name, p.prosecdef AS secdef FROM pg_proc p
       JOIN pg_namespace n ON n.oid = p.pronamespace
       WHERE n.nspname = 'app' AND p.proname = ANY ($1)`,
      [
        [
          'menu_amount_precision',
          'menu_currency_lock',
          'item_allergen_confirm',
          'item_allergen_record_history',
          'item_allergen_history_guard',
          'menu_record_immutable',
        ],
      ],
    );
    expect(rows).toHaveLength(6);
    expect(rows.filter((r) => r.secdef)).toEqual([]);
    const grants = await adminQuery<{ role: string; tbl: string }>(
      adminUrl,
      `SELECT r AS role, t AS tbl FROM unnest($1::text[]) AS t, unnest(ARRAY['app_operator', 'app_definer']) AS r
       WHERE has_table_privilege(r, 'app.' || t, 'SELECT, INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER')`,
      [[...MENU_TABLES]],
    );
    expect(grants.rows).toEqual([]);
  });

  it('leaves the restricted runtime role passing the startup role check', async () => {
    expect(await inspectRuntimeRole(db, 'runtime')).toEqual([]);
  });

  it('is atomic: a failure late in 0008 leaves no menu object, and the real 0008 then applies', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'migrations-0008-'));
    const name = `platform_test_m42_${String(process.pid)}`;
    try {
      for (const file of readdirSync(migrationsDir).filter((f) => f < '0008')) {
        copyFileSync(join(migrationsDir, file), join(dir, file));
      }
      const real = readFileSync(join(migrationsDir, '0008_menu_domain.sql'), 'utf8');
      writeFileSync(join(dir, '0008_menu_domain.sql'), `${real}\nSELECT 1 / 0;\n`);
      await expect(provisionDatabase(adminUrl, name, dir)).rejects.toThrow();

      const otherAdmin = new URL(adminUrl);
      otherAdmin.pathname = `/${name}`;
      const tables = await adminQuery(
        otherAdmin.toString(),
        `SELECT c.relname FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
         WHERE n.nspname = 'app' AND c.relname = ANY ($1)`,
        [[...MENU_TABLES]],
      );
      expect(tables.rowCount).toBe(0);
      const functions = await adminQuery(
        otherAdmin.toString(),
        "SELECT 1 FROM pg_proc WHERE proname IN ('menu_amount_precision', 'menu_record_immutable')",
      );
      expect(functions.rowCount).toBe(0);
      const applied = await adminQuery<{ name: string }>(
        otherAdmin.toString(),
        'SELECT name FROM migrations.applied ORDER BY name',
      );
      expect(applied.rows.map((r) => r.name)).not.toContain('0008_menu_domain.sql');
      expect(applied.rows).toHaveLength(7);

      const otherOwner = new URL(ownerUrl);
      otherOwner.pathname = `/${name}`;
      const result = await migrate(otherOwner.toString(), migrationsDir);
      // 0009 (M4.3) and 0010 (8a.2.1) follow 0008 in the real directory.
      expect(result.applied).toEqual([
        '0008_menu_domain.sql',
        '0009_menu_concurrency.sql',
        '0010_menu_publication.sql',
      ]);
      const after = await adminQuery(
        otherAdmin.toString(),
        `SELECT 1 FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
         WHERE n.nspname = 'app' AND c.relname = ANY ($1)`,
        [[...MENU_TABLES]],
      );
      expect(after.rowCount).toBe(MENU_TABLES.length);
    } finally {
      rmSync(dir, { recursive: true, force: true });
      await adminQuery(adminUrl, `DROP DATABASE IF EXISTS ${name} WITH (FORCE)`);
    }
  });
});

describe('migration 0009 (M4.3, G-409) on a fresh database', () => {
  it('adds the tenant key, defers the actor key and guards the currency trigger', async () => {
    const { rows } = await adminQuery<{ name: string; deferrable: boolean; deferred: boolean }>(
      adminUrl,
      `SELECT conname AS name, condeferrable AS deferrable, condeferred AS deferred
       FROM pg_constraint WHERE conrelid = 'app.menu_activity'::regclass AND contype = 'f'
       ORDER BY conname`,
    );
    expect(rows).toEqual([
      { name: 'menu_activity_actor_fk', deferrable: true, deferred: true },
      { name: 'menu_activity_tenant_fk', deferrable: false, deferred: false },
    ]);
    const fn = await adminQuery<{ body: string; owner: string; secdef: boolean }>(
      adminUrl,
      `SELECT prosrc AS body, pg_get_userbyid(proowner) AS owner, prosecdef AS secdef
       FROM pg_proc WHERE proname = 'menu_currency_lock'`,
    );
    expect(fn.rows[0]).toMatchObject({ owner: 'app_owner', secdef: false });
    expect(fn.rows[0]?.body).toMatch(/PTM05/);
    expect(fn.rows[0]?.body).toMatch(/PTM03/);
  });

  it('is atomic: a failure late in 0009 leaves 0008 as it was, and the real 0009 then applies', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'migrations-0009-'));
    const name = `platform_test_m43_${String(process.pid)}`;
    try {
      for (const file of readdirSync(migrationsDir).filter((f) => f < '0009')) {
        copyFileSync(join(migrationsDir, file), join(dir, file));
      }
      const real = readFileSync(join(migrationsDir, '0009_menu_concurrency.sql'), 'utf8');
      writeFileSync(join(dir, '0009_menu_concurrency.sql'), `${real}\nSELECT 1 / 0;\n`);
      await expect(provisionDatabase(adminUrl, name, dir)).rejects.toThrow();

      const otherAdmin = new URL(adminUrl);
      otherAdmin.pathname = `/${name}`;
      const keys = async () =>
        (
          await adminQuery<{ name: string; deferred: boolean }>(
            otherAdmin.toString(),
            `SELECT conname AS name, condeferred AS deferred FROM pg_constraint
             WHERE conrelid = 'app.menu_activity'::regclass AND contype = 'f' ORDER BY conname`,
          )
        ).rows;
      expect(await keys()).toEqual([{ name: 'menu_activity_actor_fk', deferred: false }]);
      const body = await adminQuery<{ body: string }>(
        otherAdmin.toString(),
        "SELECT prosrc AS body FROM pg_proc WHERE proname = 'menu_currency_lock'",
      );
      expect(body.rows[0]?.body).not.toMatch(/PTM05/);
      const applied = await adminQuery<{ name: string }>(
        otherAdmin.toString(),
        'SELECT name FROM migrations.applied ORDER BY name',
      );
      expect(applied.rows.map((r) => r.name)).toContain('0008_menu_domain.sql');
      expect(applied.rows.map((r) => r.name)).not.toContain('0009_menu_concurrency.sql');

      const otherOwner = new URL(ownerUrl);
      otherOwner.pathname = `/${name}`;
      expect((await migrate(otherOwner.toString(), migrationsDir)).applied).toEqual([
        '0009_menu_concurrency.sql',
        '0010_menu_publication.sql', // 8a.2.1 follows 0009 in the real directory
      ]);
      expect(await keys()).toEqual([
        { name: 'menu_activity_actor_fk', deferred: true },
        { name: 'menu_activity_tenant_fk', deferred: false },
      ]);
    } finally {
      rmSync(dir, { recursive: true, force: true });
      await adminQuery(adminUrl, `DROP DATABASE IF EXISTS ${name} WITH (FORCE)`);
    }
  });
});

describe('tenant context (withTenant) and RLS', () => {
  it('without a tenant context the runtime sees no menu row in any table', async () => {
    for (const table of MENU_TABLES) {
      expect(await count(table), table).toBeGreaterThan(0); // the data really exists
      const { rows } = await asRole<{ n: number }>(
        runtimeUrl,
        `SELECT count(*)::int AS n FROM app.${table}`,
      );
      expect(rows[0]?.n, table).toBe(0);
    }
  });

  it('without a tenant context every write is refused', async () => {
    await expect(
      asRole(runtimeUrl, `INSERT INTO app.menus (tenant_id, position) VALUES ($1, 0)`, [
        A.tenantId,
      ]),
    ).rejects.toThrow(/row-level security/);
    const updated = await asRole(runtimeUrl, `UPDATE app.menus SET version = version + 1`);
    expect(updated.rowCount).toBe(0);
    await expect(
      asRole(
        runtimeUrl,
        `INSERT INTO app.menu_activity (tenant_id, actor_account_id, action, entity_type, entity_id)
         VALUES ($1, $2, 'menu.created', 'menu', $3)`,
        [A.tenantId, A.accountId, treeA.menu],
      ),
    ).rejects.toThrow(/row-level security/);
  });

  it("in another tenant's context the runtime sees and changes none of the first tenant's rows", async () => {
    for (const table of MENU_TABLES) {
      const rows = await run(
        B,
        sql<{ tenant_id: string }>`SELECT tenant_id FROM ${sql.table(`app.${table}`)}`,
      );
      expect(rows.length, table).toBeGreaterThan(0);
      expect(
        rows.every((r) => r.tenant_id === B.tenantId),
        table,
      ).toBe(true);
    }
    const changed = await inTenant(B, async (trx) => {
      const r =
        await sql`UPDATE app.menus SET version = version + 1 WHERE id = ${treeA.menu}`.execute(trx);
      return Number(r.numAffectedRows ?? 0n);
    });
    expect(changed).toBe(0);
  });

  it("refuses a row stamped with another tenant's id, whatever the context", async () => {
    await expect(
      run(B, sql`INSERT INTO app.menus (tenant_id, position) VALUES (${A.tenantId}, ${pos()})`),
    ).rejects.toThrow(/row-level security/);
    await expect(
      run(B, sql`UPDATE app.menus SET status = status WHERE tenant_id = ${A.tenantId}`),
    ).resolves.toEqual([]);
  });

  it('the migration role reads and writes no menu rows despite owning the tables', async () => {
    const { rows } = await asRole<{ n: number }>(
      ownerUrl,
      'SELECT count(*)::int AS n FROM app.menus',
    );
    expect(rows[0]?.n).toBe(0);
    await expect(
      asRole(ownerUrl, 'INSERT INTO app.menus (tenant_id, position) VALUES ($1, 0)', [A.tenantId]),
    ).rejects.toThrow(/row-level security/);
  });

  it('the operator role has no access to menu data', async () => {
    await expect(asRole(operatorUrl, 'SELECT * FROM app.menus')).rejects.toThrow(
      /permission denied/,
    );
  });
});

describe('composite foreign keys reject cross-tenant references', () => {
  const tid = () => B.tenantId;
  it.each([
    [
      'a category under another tenant’s menu',
      () =>
        sql`INSERT INTO app.menu_categories (tenant_id, menu_id, position) VALUES (${tid()}, ${treeA.menu}, ${pos()})`,
      'menu_categories_menu_fk',
    ],
    [
      'a subcategory under another tenant’s category',
      () =>
        sql`INSERT INTO app.menu_categories (tenant_id, menu_id, parent_id, position)
            VALUES (${tid()}, ${treeB.menu}, ${treeA.root}, ${pos()})`,
      'menu_categories_parent_fk',
    ],
    [
      'an item in another tenant’s category',
      () =>
        sql`INSERT INTO app.menu_items (tenant_id, category_id, price_presentation, position)
            VALUES (${tid()}, ${treeA.root}, 'price_on_request', ${pos()})`,
      'menu_items_category_fk',
    ],
    [
      'a modifier group on another tenant’s item',
      () =>
        sql`INSERT INTO app.modifier_groups (tenant_id, item_id, required, min_select, max_select, position)
            VALUES (${tid()}, ${treeA.item}, false, 0, 1, ${pos()})`,
      'modifier_groups_item_fk',
    ],
    [
      'an option in another tenant’s group',
      () =>
        sql`INSERT INTO app.modifier_options (tenant_id, group_id, position) VALUES (${tid()}, ${treeA.group}, ${pos()})`,
      'modifier_options_group_fk',
    ],
    [
      'a text for another tenant’s item',
      () =>
        sql`INSERT INTO app.item_texts (tenant_id, item_id, locale, state, name)
            VALUES (${tid()}, ${treeA.item}, 'hu', 'draft', 'Leves')`,
      'item_texts_item_fk',
    ],
    [
      'a text for another tenant’s menu',
      () =>
        sql`INSERT INTO app.menu_texts (tenant_id, menu_id, locale, state, name)
            VALUES (${tid()}, ${treeA.menu}, 'hu', 'draft', 'Vacsora')`,
      'menu_texts_menu_fk',
    ],
    [
      'an allergen fact for another tenant’s item',
      () =>
        sql`INSERT INTO app.item_allergens (tenant_id, item_id, allergen, state, confirmed_by)
            VALUES (${tid()}, ${treeA.item}, 'eggs', 'contains', ${B.accountId})`,
      'item_allergens_item_fk',
    ],
    [
      'an allergen fact confirmed by another tenant’s member',
      () =>
        sql`INSERT INTO app.item_allergens (tenant_id, item_id, allergen, state, confirmed_by)
            VALUES (${tid()}, ${treeB.item}, 'eggs', 'contains', ${A.accountId})`,
      // The active-member trigger runs first and refuses (it cannot see tenant A's membership).
      'PTM04',
    ],
    [
      'an activity record by another tenant’s member',
      () =>
        sql`INSERT INTO app.menu_activity (tenant_id, actor_account_id, action, entity_type, entity_id)
            VALUES (${tid()}, ${A.accountId}, 'menu.created', 'menu', ${treeB.menu})`,
      'menu_activity_actor_fk',
    ],
  ])('refuses %s', async (_name, query, expected) => {
    const failure = run(B, query());
    if (expected.startsWith('PTM')) await expect(failure).rejects.toMatchObject({ code: expected });
    else await expect(failure).rejects.toMatchObject({ code: '23503', constraint: expected });
  });

  it('accepts the same references inside one tenant (the fixtures above)', async () => {
    const rows = await run(B, sql<{ n: number }>`SELECT count(*)::int AS n FROM app.menu_items`);
    expect(rows[0]?.n).toBeGreaterThan(0);
  });
});

describe('categories: two levels at most, parent in the same menu (D-404)', () => {
  it('refuses a third level', async () => {
    await expect(
      run(
        A,
        sql`INSERT INTO app.menu_categories (tenant_id, menu_id, parent_id, position)
            VALUES (${A.tenantId}, ${treeA.menu}, ${treeA.child}, ${pos()})`,
      ),
    ).rejects.toMatchObject({ code: '23503', constraint: 'menu_categories_parent_fk' });
  });

  it('refuses a parent from another menu of the same tenant', async () => {
    const other = randomUUID();
    await run(
      A,
      sql`INSERT INTO app.menus (tenant_id, id, position) VALUES (${A.tenantId}, ${other}, ${pos()})`,
    );
    await expect(
      run(
        A,
        sql`INSERT INTO app.menu_categories (tenant_id, menu_id, parent_id, position)
            VALUES (${A.tenantId}, ${other}, ${treeA.root}, ${pos()})`,
      ),
    ).rejects.toMatchObject({ code: '23503', constraint: 'menu_categories_parent_fk' });
  });

  it('does not let the runtime re-parent a category or move it to another menu', async () => {
    await expect(
      run(A, sql`UPDATE app.menu_categories SET parent_id = NULL WHERE id = ${treeA.child}`),
    ).rejects.toThrow(/permission denied/);
    await expect(
      run(A, sql`UPDATE app.menu_categories SET menu_id = menu_id WHERE id = ${treeA.child}`),
    ).rejects.toThrow(/permission denied/);
  });

  it('lets an item move to another category of the tenant', async () => {
    const rows = await run(
      A,
      sql<{
        category_id: string;
      }>`UPDATE app.menu_items SET category_id = ${treeA.root}, position = ${pos()}
          WHERE id = ${treeA.item} RETURNING category_id`,
    );
    expect(rows).toEqual([{ category_id: treeA.root }]);
  });
});

describe('ordering (D-406): unique sibling positions, checked at commit', () => {
  it('a reorder may permute positions inside one transaction', async () => {
    const [m1, m2] = [randomUUID(), randomUUID()];
    const [p1, p2] = [pos(), pos()];
    await inTenant(A, async (trx) => {
      await sql`INSERT INTO app.menus (tenant_id, id, position) VALUES (${A.tenantId}, ${m1}, ${p1}), (${A.tenantId}, ${m2}, ${p2})`.execute(
        trx,
      );
    });
    await inTenant(A, async (trx) => {
      await sql`UPDATE app.menus SET position = ${p2} WHERE id = ${m1}`.execute(trx);
      await sql`UPDATE app.menus SET position = ${p1} WHERE id = ${m2}`.execute(trx);
    });
    const rows = await run(
      A,
      sql<{ id: string }>`SELECT id FROM app.menus WHERE id IN (${m1}, ${m2}) ORDER BY position`,
    );
    expect(rows.map((r) => r.id)).toEqual([m2, m1]);
  });

  it('a duplicate position fails at commit and rolls the whole transaction back', async () => {
    const before = await count('menu_activity');
    const clash = randomUUID();
    const taken = (
      await run(
        A,
        sql<{ position: number }>`SELECT position FROM app.menus WHERE id = ${treeA.menu}`,
      )
    )[0]?.position;
    await expect(
      inTenant(A, async (trx) => {
        await sql`INSERT INTO app.menus (tenant_id, id, position) VALUES (${A.tenantId}, ${clash}, ${taken})`.execute(
          trx,
        );
        await sql`INSERT INTO app.menu_activity (tenant_id, actor_account_id, action, entity_type, entity_id)
                  VALUES (${A.tenantId}, ${A.accountId}, 'menu.created', 'menu', ${clash})`.execute(
          trx,
        );
      }),
    ).rejects.toMatchObject({ code: '23505', constraint: 'menus_position_unique' });
    expect(await count('menu_activity')).toBe(before);
    const rows = await run(A, sql`SELECT 1 FROM app.menus WHERE id = ${clash}`);
    expect(rows).toEqual([]);
  });

  it('a failing operation leaves nothing behind (application-level rollback)', async () => {
    const id = randomUUID();
    await expect(
      inTenant(A, async (trx) => {
        await sql`INSERT INTO app.menus (tenant_id, id, position) VALUES (${A.tenantId}, ${id}, ${pos()})`.execute(
          trx,
        );
        throw new Error('later step failed');
      }),
    ).rejects.toThrow('later step failed');
    expect(await run(A, sql`SELECT 1 FROM app.menus WHERE id = ${id}`)).toEqual([]);
  });

  it('an archived record has no position and an archive time; an active one has a position', async () => {
    await expect(
      run(A, sql`UPDATE app.menus SET status = 'archived' WHERE id = ${treeA.menu}`),
    ).rejects.toMatchObject({ code: '23514' });
    const archived = await run(
      A,
      sql<{
        status: string;
      }>`UPDATE app.menus SET status = 'archived', position = NULL, archived_at = now(),
          version = version + 1 WHERE id = ${treeA.menu} RETURNING status`,
    );
    expect(archived).toEqual([{ status: 'archived' }]);
    const restored = await run(
      A,
      sql<{
        status: string;
      }>`UPDATE app.menus SET status = 'active', position = ${pos()}, archived_at = NULL,
          version = version + 1 WHERE id = ${treeA.menu} RETURNING status`,
    );
    expect(restored).toEqual([{ status: 'active' }]);
  });
});

describe('CHECK constraints (plan §5, D-407, D-408, D-410, D-412, D-413)', () => {
  const t = () => A.tenantId;
  const item = (presentation: string, price: number | null) =>
    sql`INSERT INTO app.menu_items (tenant_id, category_id, price_presentation, price_minor, position)
        VALUES (${t()}, ${treeA.root}, ${presentation}, ${price}, ${pos()})`;
  const group = (required: boolean, min: number, max: number) =>
    sql`INSERT INTO app.modifier_groups (tenant_id, item_id, required, min_select, max_select, position)
        VALUES (${t()}, ${treeA.item}, ${required}, ${min}, ${max}, ${pos()})`;
  const itemText = (column: string, value: string) =>
    sql`INSERT INTO app.item_texts (tenant_id, item_id, locale, state, name, ${sql.ref(column)})
        VALUES (${t()}, ${treeA.item}, 'hu', 'draft', 'Név', ${value})
        ON CONFLICT (tenant_id, item_id, locale) DO UPDATE SET ${sql.ref(column)} = EXCLUDED.${sql.ref(column)}`;
  const menuName = (name: string) =>
    sql`INSERT INTO app.menu_texts (tenant_id, menu_id, locale, state, name)
        VALUES (${t()}, ${treeA.menu}, 'hu', 'draft', ${name})
        ON CONFLICT (tenant_id, menu_id, locale) DO UPDATE SET name = EXCLUDED.name`;

  it.each([
    ['price_on_request with an amount', () => item('price_on_request', 100)],
    ['fixed without an amount', () => item('fixed', null)],
    ['from without an amount', () => item('from', null)],
    ['a negative price', () => item('fixed', -1)],
    ['a price above 99,999,999', () => item('fixed', 100_000_000)],
    ['an unknown presentation', () => item('market', 100)],
    [
      'a price delta below −9,999,999',
      () =>
        sql`INSERT INTO app.modifier_options (tenant_id, group_id, price_delta_minor, position)
            VALUES (${t()}, ${treeA.group}, -10000000, ${pos()})`,
    ],
    [
      'a price delta above 9,999,999',
      () =>
        sql`INSERT INTO app.modifier_options (tenant_id, group_id, price_delta_minor, position)
            VALUES (${t()}, ${treeA.group}, 10000000, ${pos()})`,
    ],
    ['min above max', () => group(false, 2, 1)],
    ['max above 30', () => group(false, 0, 31)],
    ['a negative min', () => group(false, -1, 1)],
    ['a required group with min 0', () => group(true, 0, 1)],
    ['an empty name', () => menuName('')],
    ['a blank name', () => menuName('   ')],
    ['a leading space', () => menuName(' Dinner')],
    ['a trailing space', () => menuName('Dinner ')],
    ['a tab in a name', () => menuName('Din\tner')],
    ['a line feed in a name', () => menuName('Din\nner')],
    ['a C1 control character in a name', () => menuName('Din\u0085ner')],
    ['a name of 121 code points', () => menuName('😀'.repeat(121))],
    ['a short description of 501', () => itemText('short_description', 'x'.repeat(501))],
    ['a description of 2,001', () => itemText('description', 'x'.repeat(2001))],
    ['a tab in a description', () => itemText('description', 'a\tb')],
    ['alt text of 501', () => itemText('alt_text', 'x'.repeat(501))],
    [
      'a media reference that looks like a URL',
      () =>
        sql`UPDATE app.menu_items SET media_ref = 'https://example.test/a.png' WHERE id = ${treeA.item}`,
    ],
    [
      'a media reference of 201 characters',
      () => sql`UPDATE app.menu_items SET media_ref = ${'a'.repeat(201)} WHERE id = ${treeA.item}`,
    ],
    [
      'an unsupported locale',
      () =>
        sql`INSERT INTO app.menu_texts (tenant_id, menu_id, locale, state, name)
            VALUES (${t()}, ${treeA.menu}, 'de', 'draft', 'Abendessen')`,
    ],
    [
      'the state untranslated (no row means untranslated)',
      () =>
        sql`INSERT INTO app.menu_texts (tenant_id, menu_id, locale, state, name)
            VALUES (${t()}, ${treeA.menu}, 'hu', 'untranslated', 'Vacsora')`,
    ],
    [
      'an allergen outside the EU 14',
      () =>
        sql`INSERT INTO app.item_allergens (tenant_id, item_id, allergen, state, confirmed_by)
            VALUES (${t()}, ${treeA.item}, 'garlic', 'contains', ${A.accountId})`,
    ],
    [
      'an unknown allergen state',
      () =>
        sql`INSERT INTO app.item_allergens (tenant_id, item_id, allergen, state, confirmed_by)
            VALUES (${t()}, ${treeA.item}, 'fish', 'absent', ${A.accountId})`,
    ],
    [
      'an unknown activity action',
      () =>
        sql`INSERT INTO app.menu_activity (tenant_id, actor_account_id, action, entity_type, entity_id)
            VALUES (${t()}, ${A.accountId}, 'menu.deleted', 'menu', ${treeA.menu})`,
    ],
    [
      'an activity outcome other than succeeded (D-427)',
      () =>
        sql`INSERT INTO app.menu_activity (tenant_id, actor_account_id, action, entity_type, entity_id, outcome)
            VALUES (${t()}, ${A.accountId}, 'menu.created', 'menu', ${treeA.menu}, 'failed')`,
    ],
    [
      'an unsupported currency',
      () => sql`UPDATE app.menu_settings SET currency = 'USD' WHERE tenant_id = ${t()}`,
    ],
    ['version 0', () => sql`UPDATE app.menus SET version = 0 WHERE id = ${treeA.menu}`],
  ])('refuses %s', async (_name, query) => {
    await expect(run(A, query())).rejects.toMatchObject({ code: '23514' });
  });

  it.each([
    ['a name of 120 code points (emoji count once)', () => menuName('😀'.repeat(120))],
    ['a name with accents', () => menuName('Kávéház')],
    ['a short description of 500', () => itemText('short_description', 'x'.repeat(500))],
    [
      'a description of 2,000 with line feeds',
      () => itemText('description', `a\n${'x'.repeat(1996)}\nb`),
    ],
    ['alt text of 500', () => itemText('alt_text', 'x'.repeat(500))],
    ['the largest price', () => item('fixed', 99_999_999)],
    ['a zero price', () => item('from', 0)],
    ['price on request', () => item('price_on_request', null)],
    ['a required group with min 1 and max 30', () => group(true, 1, 30)],
    [
      'a negative option delta (D-424)',
      () =>
        sql`INSERT INTO app.modifier_options (tenant_id, group_id, price_delta_minor, position)
            VALUES (${t()}, ${treeA.group}, -9999999, ${pos()})`,
    ],
    [
      'an opaque media reference',
      () =>
        sql`UPDATE app.menu_items SET media_ref = ${`media:2026.11_a-B:${'z'.repeat(150)}`} WHERE id = ${treeA.item}`,
    ],
  ])('accepts %s', async (_name, query) => {
    await expect(run(A, query())).resolves.toBeDefined();
  });
});

describe('money: currency precision and lock (D-407, D-423)', () => {
  it('HUF prices are whole forints (multiples of 100 minor units)', async () => {
    const insert = (price: number) =>
      run(
        H,
        sql`INSERT INTO app.menu_items (tenant_id, category_id, price_presentation, price_minor, position)
            VALUES (${H.tenantId}, ${treeH.root}, 'fixed', ${price}, ${pos()})`,
      );
    await expect(insert(249_050)).rejects.toMatchObject({ code: 'PTM02' });
    await expect(insert(249_000)).resolves.toBeDefined();
    await expect(
      run(
        H,
        sql`INSERT INTO app.modifier_options (tenant_id, group_id, price_delta_minor, position)
            VALUES (${H.tenantId}, ${treeH.group}, -150, ${pos()})`,
      ),
    ).rejects.toMatchObject({ code: 'PTM02' });
    await expect(
      run(H, sql`UPDATE app.menu_items SET price_minor = 249001 WHERE price_minor = 249000`),
    ).rejects.toMatchObject({ code: 'PTM02' });
  });

  it('EUR accepts any cent', async () => {
    await expect(
      run(
        A,
        sql`INSERT INTO app.menu_items (tenant_id, category_id, price_presentation, price_minor, position)
            VALUES (${A.tenantId}, ${treeA.root}, 'fixed', 1999, ${pos()})`,
      ),
    ).resolves.toBeDefined();
  });

  it('a price needs the currency to be set; price on request does not', async () => {
    const menu = randomUUID();
    const category = randomUUID();
    await inTenant(N, async (trx) => {
      await sql`INSERT INTO app.menus (tenant_id, id, position) VALUES (${N.tenantId}, ${menu}, ${pos()})`.execute(
        trx,
      );
      await sql`INSERT INTO app.menu_categories (tenant_id, id, menu_id, position)
                VALUES (${N.tenantId}, ${category}, ${menu}, ${pos()})`.execute(trx);
      await sql`INSERT INTO app.menu_items (tenant_id, category_id, price_presentation, position)
                VALUES (${N.tenantId}, ${category}, 'price_on_request', ${pos()})`.execute(trx);
    });
    await expect(
      run(
        N,
        sql`INSERT INTO app.menu_items (tenant_id, category_id, price_presentation, price_minor, position)
            VALUES (${N.tenantId}, ${category}, 'fixed', 500, ${pos()})`,
      ),
    ).rejects.toMatchObject({ code: 'PTM01' });
  });

  it('the currency may change while no price exists, and never once one does', async () => {
    const t = await seedTenant(adminUrl);
    await settings(t, 'EUR');
    const tree = await seedTree(t); // price on request only, option delta 0
    await expect(
      run(t, sql`UPDATE app.menu_settings SET currency = 'HUF', version = version + 1`),
    ).resolves.toBeDefined();
    await run(
      t,
      sql`UPDATE app.menu_items SET price_presentation = 'fixed', price_minor = 1000 WHERE id = ${tree.item}`,
    );
    await expect(run(t, sql`UPDATE app.menu_settings SET currency = 'EUR'`)).rejects.toMatchObject({
      code: 'PTM03',
    });
    // Archiving the priced item does not unlock it.
    await run(
      t,
      sql`UPDATE app.menu_items SET status = 'archived', position = NULL, archived_at = now() WHERE id = ${tree.item}`,
    );
    await expect(run(t, sql`UPDATE app.menu_settings SET currency = 'EUR'`)).rejects.toMatchObject({
      code: 'PTM03',
    });
  });
});

describe('allergen facts: active confirmer, server time, history (D-410, D-426)', () => {
  it('records each confirmation in the history with the previous state', async () => {
    await run(
      A,
      sql`INSERT INTO app.item_allergens (tenant_id, item_id, allergen, state, confirmed_by, confirmed_at)
          VALUES (${A.tenantId}, ${treeA.item}, 'celery', 'may_contain', ${A.accountId}, '2000-01-01')`,
    );
    await run(
      A,
      sql`UPDATE app.item_allergens SET state = 'confirmed_absent', version = version + 1
          WHERE item_id = ${treeA.item} AND allergen = 'celery'`,
    );
    const fact = await run(
      A,
      sql<{
        recent: boolean;
      }>`SELECT confirmed_at > now() - interval '1 hour' AS recent FROM app.item_allergens
          WHERE item_id = ${treeA.item} AND allergen = 'celery'`,
    );
    expect(fact).toEqual([{ recent: true }]); // the supplied time was replaced by server time
    const history = await run(
      A,
      sql<{ previous_state: string | null; new_state: string; confirmed_by: string }>`
        SELECT previous_state, new_state, confirmed_by FROM app.item_allergen_history
        WHERE item_id = ${treeA.item} AND allergen = 'celery' ORDER BY id`,
    );
    expect(history).toEqual([
      { previous_state: null, new_state: 'may_contain', confirmed_by: A.accountId },
      { previous_state: 'may_contain', new_state: 'confirmed_absent', confirmed_by: A.accountId },
    ]);
  });

  it('refuses a confirmer whose membership is revoked, or who is not a member', async () => {
    const revoked = await seedAccount(adminUrl);
    await adminQuery(
      adminUrl,
      `INSERT INTO app.memberships (tenant_id, account_id, status) VALUES ($1, $2, 'revoked')`,
      [A.tenantId, revoked],
    );
    await expect(
      run(
        A,
        sql`INSERT INTO app.item_allergens (tenant_id, item_id, allergen, state, confirmed_by)
            VALUES (${A.tenantId}, ${treeA.item}, 'lupin', 'contains', ${revoked})`,
      ),
    ).rejects.toMatchObject({ code: 'PTM04' });
    await expect(
      run(
        A,
        sql`UPDATE app.item_allergens SET confirmed_by = ${revoked} WHERE item_id = ${treeA.item} AND allergen = 'milk'`,
      ),
    ).rejects.toMatchObject({ code: 'PTM04' });
    await expect(
      run(
        A,
        sql`INSERT INTO app.item_allergens (tenant_id, item_id, allergen, state, confirmed_by)
            VALUES (${A.tenantId}, ${treeA.item}, 'lupin', 'contains', ${randomUUID()})`,
      ),
    ).rejects.toMatchObject({ code: 'PTM04' });
  });

  it('refuses a history row that is not written by a confirmation', async () => {
    await expect(
      run(
        A,
        sql`INSERT INTO app.item_allergen_history
              (tenant_id, item_id, allergen, previous_state, new_state, confirmed_by, confirmed_at)
            VALUES (${A.tenantId}, ${treeA.item}, 'milk', 'contains', 'confirmed_absent', ${A.accountId}, now())`,
      ),
    ).rejects.toMatchObject({ code: 'PTX02' });
  });

  it('does not let the runtime choose an activity time or identifier', async () => {
    await expect(
      run(
        A,
        sql`INSERT INTO app.menu_activity (tenant_id, actor_account_id, action, entity_type, entity_id, at)
            VALUES (${A.tenantId}, ${A.accountId}, 'menu.created', 'menu', ${treeA.menu}, '2000-01-01')`,
      ),
    ).rejects.toThrow(/permission denied/);
  });
});

describe('grants: no DELETE anywhere, immutable columns (D-414)', () => {
  it.each(MENU_TABLES.map((t) => [t]))(
    'the runtime cannot DELETE or TRUNCATE %s',
    async (table) => {
      await expect(run(A, sql`DELETE FROM ${sql.table(`app.${table}`)}`)).rejects.toThrow(
        /permission denied/,
      );
      await expect(run(A, sql`TRUNCATE ${sql.table(`app.${table}`)}`)).rejects.toThrow(
        /permission denied/,
      );
    },
  );

  it.each([
    ['menus', 'tenant_id'],
    ['menus', 'id'],
    ['menus', 'created_at'],
    ['menu_categories', 'tenant_id'],
    ['menu_items', 'tenant_id'],
    ['menu_items', 'id'],
    ['modifier_groups', 'item_id'],
    ['modifier_options', 'group_id'],
    ['menu_texts', 'locale'],
    ['item_texts', 'item_id'],
    ['item_allergens', 'allergen'],
    ['item_allergens', 'confirmed_at'],
    ['menu_settings', 'tenant_id'],
  ])('the runtime cannot UPDATE %s.%s', async (table, column) => {
    const { rows } = await adminQuery<{ ok: boolean }>(
      adminUrl,
      'SELECT has_column_privilege($1, $2, $3, $4) AS ok',
      ['app_runtime', `app.${table}`, column, 'UPDATE'],
    );
    expect(rows[0]?.ok).toBe(false);
  });

  it('nobody, not even the table owner, may TRUNCATE menu data', async () => {
    for (const table of MENU_TABLES) {
      await expect(asRole(ownerUrl, `TRUNCATE app.${table} CASCADE`), table).rejects.toThrow(
        /permission denied/,
      );
    }
  });
});

describe('append-only history and activity (plan §8; G-406)', () => {
  const statements = (table: string): [string, string][] => [
    ['UPDATE', `UPDATE app.${table} SET tenant_id = tenant_id`],
    ['DELETE', `DELETE FROM app.${table}`],
    ['TRUNCATE', `TRUNCATE app.${table}`],
  ];

  it.each(APPEND_ONLY.map((t) => [t]))(
    'the runtime cannot UPDATE, DELETE or TRUNCATE %s, even in its own tenant',
    async (table) => {
      for (const [verb, statement] of statements(table)) {
        await expect(run(A, sql.raw(statement)), verb).rejects.toThrow(/permission denied/);
      }
    },
  );

  it.each(APPEND_ONLY.map((t) => [t]))(
    'the migration role (owner) cannot UPDATE, DELETE or TRUNCATE %s',
    async (table) => {
      for (const [verb, statement] of statements(table)) {
        await expect(asRole(ownerUrl, statement), verb).rejects.toThrow(/permission denied/);
      }
    },
  );

  it.each(APPEND_ONLY.map((t) => [t]))(
    'the definer and operator roles cannot touch %s',
    async (table) => {
      await expect(
        asRole(ownerUrl, `SET ROLE app_definer; DELETE FROM app.${table}`),
      ).rejects.toThrow(/permission denied/);
      await expect(asRole(operatorUrl, `SELECT * FROM app.${table}`)).rejects.toThrow(
        /permission denied/,
      );
    },
  );

  it.each(APPEND_ONLY.map((t) => [t]))(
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
    // Shown, not prevented: a superuser may disable triggers for its session. Done inside a
    // transaction that is rolled back, so nothing is lost.
    const client = new pg.Client({ connectionString: adminUrl });
    await client.connect();
    try {
      const before = await count('menu_activity');
      await client.query('BEGIN');
      await client.query("SET LOCAL session_replication_role = 'replica'");
      const deleted = await client.query('DELETE FROM app.menu_activity');
      expect(deleted.rowCount).toBe(before);
      await client.query('ROLLBACK');
      expect(await count('menu_activity')).toBe(before);
    } finally {
      await client.end();
    }
  });
});
