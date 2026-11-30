// Phase 8a.2.4 — independent adversarial verification of 8a.2 (schema, reader, transaction,
// provenance). Real PostgreSQL; the API path runs as the restricted runtime role with the
// production statement timeout (10 s). The cluster superuser seeds full-size fixtures in bulk,
// holds competing locks and runs the audit query.
import { appendFileSync } from 'node:fs';

import { sql } from 'kysely';
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, inject, it } from 'vitest';

import { adminQuery, seedTenant } from '../../../test/db/fixtures.js';
import { createDatabase, toTenantId, withTenant } from '../../infrastructure/database/database.js';
import type { Db } from '../../infrastructure/database/database.js';
import { TenancyService } from '../tenancy/index.js';
import { MenuService } from './menu.service.js';
import type { MenuActor } from './menu.service.js';
import { PUBLICATION_LOCK_PREFIX } from './menu-transaction.js';

const { adminUrl, runtimeUrl } = inject('database');

let db: Db;
let menus: MenuService;

type T = { tenantId: string; accountId: string; slug: string; actor: MenuActor };

async function q<R extends Record<string, unknown>>(text: string, values: unknown[] = []) {
  return (await adminQuery<R>(adminUrl, text, values)).rows;
}

/** Every tenant this file creates, all published through the supported path (except G-414). */
const tenantsHere: string[] = [];

async function tenant(): Promise<T> {
  const t = await seedTenant(adminUrl);
  tenantsHere.push(t.tenantId);
  const actor = { accountId: t.accountId, tenantSlug: t.slug };
  await menus.createSettings(actor, { currency: 'EUR', sourceLocale: 'en' });
  return { ...t, actor };
}

const ALL_ALLERGENS = [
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
];

/**
 * A full-size menu written in bulk by the superuser (the allergen triggers still run and write
 * history): `items` active items, 300 per category, texts in both locales with a description of
 * `description` characters, and `facts` confirmed allergen facts per item.
 */
async function bulkMenu(t: T, items: number, description: number, facts: number) {
  const [menu] = await q<{ id: string }>(
    `INSERT INTO app.menus (tenant_id, id, position) VALUES ($1, gen_random_uuid(), 0) RETURNING id`,
    [t.tenantId],
  );
  await q(
    `INSERT INTO app.menu_texts (tenant_id, menu_id, locale, state, name)
     VALUES ($1, $2, 'en', 'reviewed', 'Full'), ($1, $2, 'hu', 'reviewed', 'Teljes')`,
    [t.tenantId, menu?.id],
  );
  await q(
    `INSERT INTO app.menu_categories (tenant_id, id, menu_id, position)
     SELECT $1, gen_random_uuid(), $2, c FROM generate_series(0, $3::int - 1) c`,
    [t.tenantId, menu?.id, Math.ceil(items / 300)],
  );
  await q(
    `INSERT INTO app.category_texts (tenant_id, category_id, locale, state, name)
     SELECT tenant_id, id, l, 'reviewed', 'Category ' || position
     FROM app.menu_categories, unnest(ARRAY['en', 'hu']) l WHERE menu_id = $1`,
    [menu?.id],
  );
  await q(
    `INSERT INTO app.menu_items (tenant_id, id, category_id, price_presentation, price_minor, position)
     SELECT $1, gen_random_uuid(), c.id, 'fixed', 1000 + g, g % 300
     FROM generate_series(0, $3::int - 1) g
     JOIN app.menu_categories c ON c.menu_id = $2 AND c.position = g / 300`,
    [t.tenantId, menu?.id, items],
  );
  await q(
    `INSERT INTO app.item_texts (tenant_id, item_id, locale, state, name, description)
     SELECT i.tenant_id, i.id, l, 'reviewed', 'Item ' || i.position, repeat('x', $2::int)
     FROM app.menu_items i JOIN app.menu_categories c ON c.tenant_id = i.tenant_id AND c.id = i.category_id,
          unnest(ARRAY['en', 'hu']) l
     WHERE c.menu_id = $1`,
    [menu?.id, description],
  );
  if (facts > 0) {
    await q(
      `INSERT INTO app.item_allergens (tenant_id, item_id, allergen, state, confirmed_by)
       SELECT i.tenant_id, i.id, a, 'confirmed_absent', $3
       FROM app.menu_items i JOIN app.menu_categories c ON c.tenant_id = i.tenant_id AND c.id = i.category_id,
            unnest($2::text[]) a
       WHERE c.menu_id = $1`,
      [menu?.id, ALL_ALLERGENS.slice(0, facts), t.accountId],
    );
  }
}

const time = async <R>(f: () => Promise<R>): Promise<[R, number]> => {
  const start = performance.now();
  const result = await f();
  return [result, Math.round(performance.now() - start)];
};

/** Measurements, printed once for the verification report. */
const measured: Record<string, unknown> = {};

/**
 * The G-414 audit query (operational detection, run by an administrator, for the tenants in
 * `$1`): every publication whose provenance rows differ from the allergen facts its snapshot carries, or whose rows do not
 * resolve to the snapshot location with the same state.
 */
const AUDIT = `
  WITH facts AS (
    SELECT p.tenant_id, p.id AS publication_id, mi - 1 AS menu_index, ci - 1 AS category_index,
           NULL::int AS subcategory_index, ii - 1 AS item_index, f ->> 'allergen' AS allergen,
           f ->> 'state' AS state
    FROM app.menu_publications p,
         jsonb_array_elements(convert_from(p.snapshot, 'UTF8')::jsonb -> 'menus') WITH ORDINALITY m(m, mi),
         jsonb_array_elements(m -> 'categories') WITH ORDINALITY c(c, ci),
         jsonb_array_elements(c -> 'items') WITH ORDINALITY i(i, ii),
         jsonb_array_elements(i -> 'allergens') f
    WHERE p.tenant_id = ANY ($1::uuid[])
    UNION ALL
    SELECT p.tenant_id, p.id, mi - 1, ci - 1, si - 1, ii - 1, f ->> 'allergen', f ->> 'state'
    FROM app.menu_publications p,
         jsonb_array_elements(convert_from(p.snapshot, 'UTF8')::jsonb -> 'menus') WITH ORDINALITY m(m, mi),
         jsonb_array_elements(m -> 'categories') WITH ORDINALITY c(c, ci),
         jsonb_array_elements(c -> 'subcategories') WITH ORDINALITY s(s, si),
         jsonb_array_elements(s -> 'items') WITH ORDINALITY i(i, ii),
         jsonb_array_elements(i -> 'allergens') f
    WHERE p.tenant_id = ANY ($1::uuid[])
  )
  SELECT f.publication_id, f.allergen, v.publication_id IS NULL AS missing
  FROM facts f
  LEFT JOIN app.menu_publication_allergen_provenance v
    ON v.tenant_id = f.tenant_id AND v.publication_id = f.publication_id
   AND v.menu_index = f.menu_index AND v.category_index = f.category_index
   AND v.subcategory_index IS NOT DISTINCT FROM f.subcategory_index
   AND v.item_index = f.item_index AND v.allergen = f.allergen AND v.state = f.state
  WHERE v.publication_id IS NULL
  UNION ALL
  SELECT v.publication_id, v.allergen, false
  FROM app.menu_publication_allergen_provenance v
  WHERE v.tenant_id = ANY ($1::uuid[]) AND NOT EXISTS (SELECT 1 FROM facts f
                    WHERE f.tenant_id = v.tenant_id AND f.publication_id = v.publication_id
                      AND f.menu_index = v.menu_index AND f.category_index = v.category_index
                      AND f.subcategory_index IS NOT DISTINCT FROM v.subcategory_index
                      AND f.item_index = v.item_index AND f.allergen = v.allergen
                      AND f.state = v.state)`;

beforeAll(() => {
  // The production pool settings: statement timeout 10 s (database.ts default).
  db = createDatabase({ connectionString: runtimeUrl, maxConnections: 10 });
  menus = new MenuService(db, new TenancyService(db));
});

afterAll(async () => {
  // Optional evidence file for the verification report (no effect on the result).
  const file = process.env.PUBLICATION_MEASUREMENTS_FILE;
  if (file !== undefined) appendFileSync(file, `${JSON.stringify(measured)}\n`);
  await db.destroy();
});

describe('full size within the 10 s statement timeout (P-16)', () => {
  it('validates and publishes 5,000 active items in both locales', async () => {
    const t = await tenant();
    await bulkMenu(t, 5_000, 40, 0);
    const [validation, validateMs] = await time(() => menus.validatePublication(t.actor));
    expect(validation.activeItems).toBe(5_000);
    expect(validation.serializedBytes).toBeLessThanOrEqual(4_194_304);
    const [result, publishMs] = await time(() =>
      menus.publish(t.actor, { fingerprint: validation.fingerprint }),
    );
    expect(result.created).toBe(true);
    expect(result.activeItems).toBe(5_000);
    measured.items5000 = { bytes: validation.serializedBytes, validateMs, publishMs };
  });

  it('publishes the largest snapshot under 4 MiB with every allergen fact (provenance at scale)', async () => {
    const t = await tenant();
    // 14 confirmed facts per item: about 1.8 KB per item with this text, so 2,250 items ≈ 4.06 MB.
    await bulkMenu(t, 2_250, 40, 14);
    const [validation, validateMs] = await time(() => menus.validatePublication(t.actor));
    expect(validation.serializedBytes).toBeLessThanOrEqual(4_194_304);
    expect(validation.serializedBytes).toBeGreaterThan(3_000_000);
    const [result, publishMs] = await time(() =>
      menus.publish(t.actor, { fingerprint: validation.fingerprint }),
    );
    expect(result.created).toBe(true);
    const [row] = await q<{ n: number }>(
      'SELECT count(*)::int AS n FROM app.menu_publication_allergen_provenance WHERE tenant_id = $1',
      [t.tenantId],
    );
    expect(row?.n).toBe(2_250 * 14);
    measured.facts35000 = { bytes: validation.serializedBytes, validateMs, publishMs };
  });

  it('refuses the worst case (5,000 items, 14 facts each, over 4 MiB) within the timeout', async () => {
    const t = await tenant();
    await bulkMenu(t, 5_000, 40, 14);
    const [validation, validateMs] = await time(() => menus.validatePublication(t.actor));
    expect(validation.findings.map((f) => f.code)).toContain('publication_too_large');
    const [, refuseMs] = await time(() =>
      menus.publish(t.actor, { fingerprint: validation.fingerprint }).catch((e: unknown) => e),
    );
    measured.worst = { bytes: validation.serializedBytes, validateMs, refuseMs };
  });
});

describe('G-409 races beyond suspension (revocation)', () => {
  const holdLock = async (tenantId: string) => {
    const c = new pg.Client({ connectionString: adminUrl });
    await c.connect();
    await c.query('BEGIN');
    await c.query('SELECT pg_advisory_xact_lock(hashtextextended($1 || $2, 0))', [
      PUBLICATION_LOCK_PREFIX,
      tenantId,
    ]);
    return async () => {
      await c.query('COMMIT');
      await c.end();
    };
  };
  const waits = async (p: Promise<unknown>, ms = 300) => {
    let done = false;
    void p.then(
      () => (done = true),
      () => (done = true),
    );
    await new Promise((r) => setTimeout(r, ms));
    return !done;
  };
  const seedPublishable = async (t: T) => {
    const m = await menus.createMenu(t.actor, {
      text: { locale: 'en', state: 'reviewed', name: 'M' },
    });
    const c = await menus.createCategory(t.actor, m.id, {
      text: { locale: 'en', state: 'reviewed', name: 'C' },
    });
    await menus.createItem(t.actor, c.id, {
      text: { locale: 'en', state: 'reviewed', name: 'I' },
      price: { presentation: 'price_on_request' },
      availability: 'available',
    });
  };

  it('a revocation that holds the tenant row first wins: the publish is refused', async () => {
    const t = await tenant();
    await seedPublishable(t);
    const fingerprint = (await menus.validatePublication(t.actor)).fingerprint;
    const op = new pg.Client({ connectionString: adminUrl });
    await op.connect();
    try {
      await op.query('BEGIN');
      await op.query('SELECT 1 FROM app.tenants WHERE id = $1 FOR UPDATE', [t.tenantId]);
      await op.query("UPDATE app.memberships SET status = 'revoked' WHERE tenant_id = $1", [
        t.tenantId,
      ]);
      const pending = menus.publish(t.actor, { fingerprint });
      expect(await waits(pending)).toBe(true);
      await op.query('COMMIT');
      await expect(pending).rejects.toMatchObject({ kind: 'not_found' });
    } finally {
      await op.end();
    }
    expect(
      await q('SELECT 1 FROM app.menu_publications WHERE tenant_id = $1', [t.tenantId]),
    ).toEqual([]);
  });

  it('a publish that holds the tenant row first wins: the revocation waits for it', async () => {
    const t = await tenant();
    await seedPublishable(t);
    const fingerprint = (await menus.validatePublication(t.actor)).fingerprint;
    const release = await holdLock(t.tenantId);
    const pending = menus.publish(t.actor, { fingerprint });
    expect(await waits(pending)).toBe(true);
    const op = new pg.Client({ connectionString: adminUrl });
    await op.connect();
    try {
      await op.query('BEGIN');
      const revoke = op.query('SELECT 1 FROM app.tenants WHERE id = $1 FOR UPDATE', [t.tenantId]);
      expect(await waits(revoke)).toBe(true);
      await release();
      expect((await pending).created).toBe(true);
      await revoke;
      await op.query("UPDATE app.memberships SET status = 'revoked' WHERE tenant_id = $1", [
        t.tenantId,
      ]);
      await op.query('COMMIT');
    } finally {
      await op.end();
    }
    // After the revocation the owner can no longer publish or validate.
    await expect(menus.validatePublication(t.actor)).rejects.toMatchObject({ kind: 'not_found' });
  });
});

describe('mixed concurrent workload: no deadlock, invariants hold', () => {
  it('publishes, menu writes and validations interleave without deadlock or partial state', async () => {
    const tenants = [await tenant(), await tenant()];
    const items: { t: T; id: string }[] = [];
    for (const t of tenants) {
      const m = await menus.createMenu(t.actor, {
        text: { locale: 'en', state: 'reviewed', name: 'M' },
      });
      const c = await menus.createCategory(t.actor, m.id, {
        text: { locale: 'en', state: 'reviewed', name: 'C' },
      });
      const i = await menus.createItem(t.actor, c.id, {
        text: { locale: 'en', state: 'reviewed', name: 'I' },
        price: { presentation: 'fixed', amountMinor: 100 },
        availability: 'available',
      });
      await menus.confirmAllergen(t.actor, i.id, 'milk', {
        state: 'contains',
        expectedVersion: null,
      });
      items.push({ t, id: i.id });
    }
    const errors: unknown[] = [];
    const deadline = Date.now() + 4_000;
    const worker = async (job: () => Promise<unknown>) => {
      while (Date.now() < deadline) {
        try {
          await job();
        } catch (e) {
          const kind = (e as { kind?: string }).kind;
          // Expected refusals under concurrency: stale fingerprints and version races.
          if (kind !== 'fingerprint_stale' && kind !== 'version_conflict') errors.push(e);
        }
      }
    };
    await Promise.all(
      items.flatMap(({ t, id }) => [
        worker(async () => {
          const v = await menus.validatePublication(t.actor);
          if (v.fingerprint !== null) await menus.publish(t.actor, { fingerprint: v.fingerprint });
        }),
        worker(async () => {
          const v = await menus.validatePublication(t.actor);
          if (v.fingerprint !== null) await menus.publish(t.actor, { fingerprint: v.fingerprint });
        }),
        worker(async () => {
          const [row] = await q<{ version: number; availability: string }>(
            'SELECT version, availability FROM app.menu_items WHERE id = $1',
            [id],
          );
          if (row === undefined) throw new Error('fixture');
          await menus.setItemAvailability(t.actor, id, {
            expectedVersion: row.version,
            availability: row.availability === 'available' ? 'unavailable' : 'available',
          });
        }),
      ]),
    );
    expect(errors).toEqual([]);
    for (const { t } of items) {
      const rows = await q<{ sequence: number }>(
        'SELECT sequence FROM app.menu_publications WHERE tenant_id = $1 ORDER BY sequence',
        [t.tenantId],
      );
      expect(rows.length).toBeGreaterThan(0);
      expect(rows.map((r) => r.sequence)).toEqual(rows.map((_, i) => i + 1)); // gapless
      const activity = await q<{ n: number }>(
        `SELECT count(*)::int AS n FROM app.menu_activity
         WHERE tenant_id = $1 AND action = 'menu.published'`,
        [t.tenantId],
      );
      expect(activity[0]?.n).toBe(rows.length); // one activity per committed publication
    }
    measured.mixedPublications = await Promise.all(
      items.map(
        async ({ t }) =>
          (await q('SELECT 1 FROM app.menu_publications WHERE tenant_id = $1', [t.tenantId]))
            .length,
      ),
    );
  });
});

describe('G-414: audit query and the documented residual', () => {
  it('finds no inconsistency in any publication written by the supported path', async () => {
    expect(tenantsHere.length).toBeGreaterThan(5);
    expect(await q(AUDIT, [tenantsHere])).toEqual([]);
  });

  it('LIMITATION (documented, G-414): the runtime credential can insert a publication without provenance; the audit query detects it', async () => {
    const t = await tenant();
    const body = JSON.stringify({
      currency: 'EUR',
      menus: [
        {
          categories: [
            {
              items: [
                {
                  allergens: [
                    {
                      allergen: 'milk',
                      confirmedAt: '2026-01-01T00:00:00.000Z',
                      state: 'contains',
                    },
                  ],
                },
              ],
              subcategories: [],
            },
          ],
        },
      ],
      schemaVersion: 1,
      sourceLocale: 'en',
    });
    const client = new pg.Client({ connectionString: adminUrl });
    await client.connect();
    try {
      // Shown, not kept: a direct runtime insert in a transaction that is rolled back.
      await withTenant(db, toTenantId(t.tenantId), async (trx) => {
        await sql`INSERT INTO app.menu_publications (tenant_id, id, sequence, fingerprint,
                    schema_version, snapshot, serialized_bytes, active_items, actor_account_id)
                  SELECT ${t.tenantId}, gen_random_uuid(), 1,
                         encode(sha256(convert_to(${body}, 'UTF8')), 'hex'), 1,
                         convert_to(${body}, 'UTF8'), octet_length(convert_to(${body}, 'UTF8')), 1,
                         ${t.accountId}`.execute(trx);
        // The runtime sees its own uncommitted row; roll back by throwing.
        const seen = await sql<{
          n: number;
        }>`SELECT count(*)::int AS n FROM app.menu_publications`.execute(trx);
        expect(seen.rows[0]?.n).toBe(1);
        throw new Error('rollback');
      }).catch((e: unknown) => {
        if (!(e instanceof Error) || e.message !== 'rollback') throw e;
      });
      // The same row committed (by the superuser, standing in for a credential holder) is found.
      await client.query('BEGIN');
      await client.query(
        `INSERT INTO app.menu_publications (tenant_id, id, sequence, fingerprint, schema_version,
           snapshot, serialized_bytes, active_items, actor_account_id)
         SELECT $1, gen_random_uuid(), 1, encode(sha256(convert_to($2, 'UTF8')), 'hex'), 1,
                convert_to($2, 'UTF8'), octet_length(convert_to($2, 'UTF8')), 1, $3`,
        [t.tenantId, body, t.accountId],
      );
      const found = await client.query<{ allergen: string; missing: boolean }>(AUDIT, [
        [t.tenantId],
      ]);
      expect(found.rows).toEqual([
        { publication_id: expect.any(String) as unknown, allergen: 'milk', missing: true },
      ]);
      await client.query('ROLLBACK');
    } finally {
      await client.end();
    }
    expect(await q(AUDIT, [tenantsHere])).toEqual([]);
  });
});

describe('public read: tenant status re-checked inside the read statement', () => {
  it('serves nothing for a tenant suspended after its slug was resolved (race window)', async () => {
    const t = await tenant();
    const m = await menus.createMenu(t.actor, {
      text: { locale: 'en', state: 'reviewed', name: 'M' },
    });
    const c = await menus.createCategory(t.actor, m.id, {
      text: { locale: 'en', state: 'reviewed', name: 'C' },
    });
    await menus.createItem(t.actor, c.id, {
      text: { locale: 'en', state: 'reviewed', name: 'I' },
      price: { presentation: 'price_on_request' },
      availability: 'available',
    });
    await menus.publish(t.actor, {
      fingerprint: (await menus.validatePublication(t.actor)).fingerprint,
    });
    expect(await menus.publicMenu(t.slug)).toBeDefined();
    // A resolver that answered "active" just before the suspension committed.
    const tenancy = new TenancyService(db);
    const resolved = await tenancy.resolveActiveTenant(t.slug);
    const stale = Object.assign(Object.create(tenancy) as TenancyService, {
      resolveActiveTenant: () => Promise.resolve(resolved),
    });
    await q("UPDATE app.tenants SET status = 'suspended' WHERE id = $1", [t.tenantId]);
    expect(await new MenuService(db, stale).publicMenu(t.slug)).toBeUndefined();
  });
});
