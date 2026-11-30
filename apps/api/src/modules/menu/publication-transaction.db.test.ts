// Atomic publishing transaction (Phase 8a.2.3; P-9 – P-12, P-16; OD-1, OD-3; D-047; G-414).
// Real PostgreSQL; MenuService runs as the restricted runtime role through withTenant(). The
// cluster superuser only seeds, inspects, holds competing locks and installs temporary failure
// triggers (functions in a throwaway schema outside `app`, removed in `finally`).
import { createHash } from 'node:crypto';

import { publicationSnapshotSchema, publishResultSchema } from '@platform/contracts';
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, inject, it } from 'vitest';

import { adminQuery, seedAccount, seedTenant } from '../../../test/db/fixtures.js';
import { createDatabase } from '../../infrastructure/database/database.js';
import type { Db } from '../../infrastructure/database/database.js';
import { TenancyService } from '../tenancy/index.js';
import { MenuService } from './menu.service.js';
import type { MenuActor } from './menu.service.js';
import { evaluatePublication } from './publication-policy.js';
import { derivePublicationProvenance } from './publication-provenance.js';
import { PUBLICATION_LOCK_PREFIX } from './menu-transaction.js';

const { adminUrl, runtimeUrl } = inject('database');

let db: Db;
let menus: MenuService;

type T = { tenantId: string; accountId: string; slug: string; actor: MenuActor };

async function q<R extends Record<string, unknown>>(text: string, values: unknown[] = []) {
  return (await adminQuery<R>(adminUrl, text, values)).rows;
}

const text = (name: string, locale: 'en' | 'hu' = 'en') => ({ locale, state: 'reviewed', name });

async function tenant(): Promise<T> {
  const t = await seedTenant(adminUrl);
  const actor = { accountId: t.accountId, tenantSlug: t.slug };
  await menus.createSettings(actor, { currency: 'EUR', sourceLocale: 'en' });
  return { ...t, actor };
}

/** A publishable tenant: one menu, two categories, items with confirmed allergen facts. */
async function publishable(t: T) {
  const menu = await menus.createMenu(t.actor, { text: text('Dinner') });
  await menus.saveMenuText(t.actor, menu.id, { expectedVersion: 1, text: text('Vacsora', 'hu') });
  const mains = await menus.createCategory(t.actor, menu.id, { text: text('Mains') });
  const desserts = await menus.createCategory(t.actor, menu.id, { text: text('Desserts') });
  const item = (category: string, name: string) =>
    menus.createItem(t.actor, category, {
      text: text(name),
      price: { presentation: 'fixed', amountMinor: 900 },
      availability: 'available',
    });
  const soup = await item(mains.id, 'Soup');
  const cake = await item(desserts.id, 'Cake');
  await menus.confirmAllergen(t.actor, soup.id, 'milk', {
    state: 'contains',
    expectedVersion: null,
  });
  await menus.confirmAllergen(t.actor, soup.id, 'milk', {
    state: 'may_contain',
    expectedVersion: 1,
  });
  await menus.confirmAllergen(t.actor, soup.id, 'eggs', {
    state: 'confirmed_absent',
    expectedVersion: null,
  });
  await menus.confirmAllergen(t.actor, cake.id, 'nuts', {
    state: 'contains',
    expectedVersion: null,
  });
  return { menu, mains, desserts, soup, cake };
}

const fingerprintOf = async (t: T) => {
  const fp = (await menus.validatePublication(t.actor)).fingerprint;
  if (fp === null) throw new Error('fixture: no fingerprint');
  return fp;
};

/** Everything a publish may write, for one tenant. */
async function written(t: { tenantId: string }) {
  const [row] = await q<{ activity: number; publications: number; provenance: number }>(
    `SELECT (SELECT count(*)::int FROM app.menu_activity
             WHERE tenant_id = $1 AND action = 'menu.published') AS activity,
            (SELECT count(*)::int FROM app.menu_publications WHERE tenant_id = $1) AS publications,
            (SELECT count(*)::int FROM app.menu_publication_allergen_provenance
             WHERE tenant_id = $1) AS provenance`,
    [t.tenantId],
  );
  return row;
}

const refused = (p: Promise<unknown>, kind: string) =>
  expect(p).rejects.toMatchObject({ name: 'PublicationRefusedError', kind });
const notFound = (p: Promise<unknown>) =>
  expect(p).rejects.toMatchObject({ name: 'MenuDomainError', kind: 'not_found' });

/** A superuser connection holding this tenant's publication lock until `release()`. */
async function holdPublicationLock(tenantId: string) {
  const client = new pg.Client({ connectionString: adminUrl });
  await client.connect();
  await client.query('BEGIN');
  await client.query('SELECT pg_advisory_xact_lock(hashtextextended($1 || $2, 0))', [
    PUBLICATION_LOCK_PREFIX,
    tenantId,
  ]);
  return {
    release: async () => {
      await client.query('COMMIT');
      await client.end();
    },
  };
}

/** Resolves after `ms` with whether `p` has settled by then. */
async function settledWithin(p: Promise<unknown>, ms: number): Promise<boolean> {
  let done = false;
  void p.then(
    () => (done = true),
    () => (done = true),
  );
  await new Promise((r) => setTimeout(r, ms));
  return done;
}

/** Installs a temporary failing trigger on an app table; returns its removal. */
async function sabotage(table: string, options: { deferred?: boolean; when?: string } = {}) {
  const name = `sabotage_${table}`;
  await q('CREATE SCHEMA IF NOT EXISTS test_sabotage');
  await q(`CREATE OR REPLACE FUNCTION test_sabotage.fail() RETURNS trigger LANGUAGE plpgsql
           AS $$ BEGIN RAISE EXCEPTION 'injected failure on %', TG_TABLE_NAME; END $$`);
  await q(
    options.deferred === true
      ? `CREATE CONSTRAINT TRIGGER ${name} AFTER INSERT ON app.${table}
         DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION test_sabotage.fail()`
      : `CREATE TRIGGER ${name} BEFORE INSERT ON app.${table} FOR EACH ROW
         ${options.when === undefined ? '' : `WHEN (${options.when})`}
         EXECUTE FUNCTION test_sabotage.fail()`,
  );
  return async () => {
    await q(`DROP TRIGGER IF EXISTS ${name} ON app.${table}`);
  };
}

beforeAll(() => {
  db = createDatabase({ connectionString: runtimeUrl, maxConnections: 10 });
  menus = new MenuService(db, new TenancyService(db));
});

afterAll(async () => {
  await q('DROP SCHEMA IF EXISTS test_sabotage CASCADE');
  await db.destroy();
});

describe('a successful publication', () => {
  it('commits exactly one snapshot, its provenance and one activity, atomically', async () => {
    const t = await tenant();
    const f = await publishable(t);
    const fingerprint = await fingerprintOf(t);
    const { state, evaluation } = await menus.evaluatePublicationState(t.actor);
    const result = await menus.publish(t.actor, { fingerprint });
    expect(publishResultSchema.parse(result)).toEqual(result);
    expect(result).toMatchObject({ sequence: 1, fingerprint, schemaVersion: 1, created: true });
    expect(result.activeItems).toBe(2);
    expect(await written(t)).toEqual({ activity: 1, publications: 1, provenance: 3 });

    // The stored bytes are exactly the canonical serialization; the database agrees on SHA-256.
    const [stored] = await q<{ id: string; body: string; actor: string; bytes: number }>(
      `SELECT id, convert_from(snapshot, 'UTF8') AS body, actor_account_id AS actor,
              serialized_bytes AS bytes FROM app.menu_publications WHERE tenant_id = $1`,
      [t.tenantId],
    );
    expect(stored?.body).toBe(evaluation.serialized);
    expect(
      createHash('sha256')
        .update(stored?.body ?? '', 'utf8')
        .digest('hex'),
    ).toBe(fingerprint);
    expect(stored?.actor).toBe(t.accountId);
    expect(stored?.bytes).toBe(result.serializedBytes);
    expect(publicationSnapshotSchema.safeParse(JSON.parse(stored?.body ?? '')).success).toBe(true);
    expect(stored?.body).not.toMatch(
      /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/,
    );

    // OD-1: the activity refers to the publication; it keeps its own identity.
    const activity = await q<{ type: string; entity: string; actor: string; own: string }>(
      `SELECT entity_type AS type, entity_id AS entity, actor_account_id AS actor, id::text AS own
       FROM app.menu_activity WHERE tenant_id = $1 AND action = 'menu.published'`,
      [t.tenantId],
    );
    expect(activity).toHaveLength(1);
    expect(activity[0]).toMatchObject({
      type: 'publication',
      entity: stored?.id,
      actor: t.accountId,
    });

    // G-414: one row per published fact, exactly the derived rows, linked to the latest history.
    const derived = derivePublicationProvenance(evaluation, state.allergenSources);
    if (!derived.ok) throw new Error('fixture provenance');
    const rows = await q<Record<string, unknown>>(
      `SELECT v.menu_index, v.category_index, v.subcategory_index, v.item_index, v.item_id,
              v.allergen, v.history_id::text AS history_id, v.state,
              h.confirmed_by, h.id = (SELECT max(x.id) FROM app.item_allergen_history x
                                      WHERE x.tenant_id = h.tenant_id AND x.item_id = h.item_id
                                        AND x.allergen = h.allergen) AS latest
       FROM app.menu_publication_allergen_provenance v
       JOIN app.item_allergen_history h ON h.tenant_id = v.tenant_id AND h.id = v.history_id
       WHERE v.tenant_id = $1 AND v.publication_id = $2
       ORDER BY v.category_index, v.item_index, v.allergen`,
      [t.tenantId, stored?.id],
    );
    expect(rows.map((r) => [r.category_index, r.item_id, r.allergen, r.state, r.latest])).toEqual([
      [0, f.soup.id, 'eggs', 'confirmed_absent', true],
      [0, f.soup.id, 'milk', 'may_contain', true],
      [1, f.cake.id, 'nuts', 'contains', true],
    ]);
    expect(rows).toHaveLength(derived.rows.length);
    expect(rows.every((r) => r.confirmed_by === t.accountId)).toBe(true);
  });

  it('allocates gapless sequences per tenant and leaves earlier publications unchanged', async () => {
    const t = await tenant();
    const f = await publishable(t);
    const first = await menus.publish(t.actor, { fingerprint: await fingerprintOf(t) });
    const before = await q<{ body: Buffer }>(
      'SELECT snapshot AS body FROM app.menu_publications WHERE tenant_id = $1 AND sequence = 1',
      [t.tenantId],
    );
    await menus.setItemAvailability(t.actor, f.cake.id, {
      expectedVersion: 1,
      availability: 'unavailable',
    });
    const second = await menus.publish(t.actor, { fingerprint: await fingerprintOf(t) });
    expect([first.sequence, second.sequence]).toEqual([1, 2]);
    expect(second.fingerprint).not.toBe(first.fingerprint);
    const after = await q<{ body: Buffer }>(
      'SELECT snapshot AS body FROM app.menu_publications WHERE tenant_id = $1 AND sequence = 1',
      [t.tenantId],
    );
    expect(after[0]?.body.equals(before[0]?.body ?? Buffer.alloc(0))).toBe(true);
    // The validator now sees the active publication.
    expect((await menus.validatePublication(t.actor)).findings.map((x) => x.code)).toContain(
      'content_unchanged',
    );
    // Another tenant starts at 1.
    const other = await tenant();
    await publishable(other);
    expect(
      (await menus.publish(other.actor, { fingerprint: await fingerprintOf(other) })).sequence,
    ).toBe(1);
  });
});

describe('refusals (OD-3: stale, then blocked)', () => {
  it('refuses a stale fingerprint and writes nothing; the next sequence has no gap', async () => {
    const t = await tenant();
    const f = await publishable(t);
    const old = await fingerprintOf(t);
    await menus.setItemAvailability(t.actor, f.soup.id, {
      expectedVersion: 1,
      availability: 'unavailable',
    });
    await refused(menus.publish(t.actor, { fingerprint: old }), 'fingerprint_stale');
    await refused(menus.publish(t.actor, { fingerprint: 'a'.repeat(64) }), 'fingerprint_stale');
    expect(await written(t)).toEqual({ activity: 0, publications: 0, provenance: 0 });
    expect((await menus.publish(t.actor, { fingerprint: await fingerprintOf(t) })).sequence).toBe(
      1,
    );
  });

  it('refuses a blocked state and writes nothing', async () => {
    const t = await tenant();
    const menu = await menus.createMenu(t.actor, { text: text('Csak', 'hu') }); // no source text
    const c = await menus.createCategory(t.actor, menu.id, { text: text('C') });
    await menus.createItem(t.actor, c.id, {
      text: text('I'),
      price: { presentation: 'price_on_request' },
      availability: 'available',
    });
    const validation = await menus.validatePublication(t.actor);
    expect(validation.publishable).toBe(false);
    await refused(
      menus.publish(t.actor, { fingerprint: validation.fingerprint }),
      'publication_blocked',
    );
    expect(await written(t)).toEqual({ activity: 0, publications: 0, provenance: 0 });
  });

  it('refuses a stale request even when the current state equals the active publication', async () => {
    // Published A; the owner validates a changed state X; the draft goes back to A. The X request
    // is stale (the owner never validated A again): it must not be taken as the P-12 no-op.
    const t = await tenant();
    const f = await publishable(t);
    await menus.publish(t.actor, { fingerprint: await fingerprintOf(t) });
    await menus.setItemAvailability(t.actor, f.soup.id, {
      expectedVersion: 1,
      availability: 'unavailable',
    });
    const x = await fingerprintOf(t);
    await menus.setItemAvailability(t.actor, f.soup.id, {
      expectedVersion: 2,
      availability: 'available',
    });
    await refused(menus.publish(t.actor, { fingerprint: x }), 'fingerprint_stale');
    expect(await written(t)).toEqual({ activity: 1, publications: 1, provenance: 3 });
  });

  it('reports stale before blocked when both apply', async () => {
    const t = await tenant();
    await menus.createMenu(t.actor, { text: text('Csak', 'hu') });
    await refused(menus.publish(t.actor, { fingerprint: 'b'.repeat(64) }), 'fingerprint_stale');
  });

  it('refuses a malformed request before any transaction', async () => {
    const t = await tenant();
    for (const input of [
      {},
      { fingerprint: 'XYZ' },
      { fingerprint: 'a'.repeat(64), sequence: 9 },
    ]) {
      await expect(menus.publish(t.actor, input)).rejects.toMatchObject({
        kind: 'invalid_request',
      });
    }
    expect(await written(t)).toEqual({ activity: 0, publications: 0, provenance: 0 });
  });

  it.each([
    ['a non-member', async (t: T) => ({ ...t.actor, accountId: await seedAccount(adminUrl) })],
    ['another tenant', async (t: T) => ({ ...t.actor, tenantSlug: (await tenant()).slug })],
    [
      'a suspended tenant',
      async (t: T) => {
        await q("UPDATE app.tenants SET status = 'suspended' WHERE id = $1", [t.tenantId]);
        return t.actor;
      },
    ],
    [
      'a revoked member',
      async (t: T) => {
        await q("UPDATE app.memberships SET status = 'revoked' WHERE tenant_id = $1", [t.tenantId]);
        return t.actor;
      },
    ],
  ])('refuses %s as not found and writes nothing', async (_label, make) => {
    const t = await tenant();
    await publishable(t);
    const fingerprint = await fingerprintOf(t);
    await notFound(menus.publish(await make(t), { fingerprint }));
    expect(await written(t)).toEqual({ activity: 0, publications: 0, provenance: 0 });
  });
});

describe('actor attribution with several memberships (G-416)', () => {
  /**
   * A tenant whose membership table holds a revoked previous owner as well as the active owner
   * (as after an ownership transfer), inserted before or after the active one. Staff roles do
   * not exist (role = 'owner', one active membership per tenant), so this is the multi-row case
   * the schema allows today.
   */
  async function withRevokedPrevious(order: 'revoked-first' | 'revoked-last'): Promise<T> {
    const t = await seedTenant(adminUrl, { owner: null });
    const [active, previous] = [await seedAccount(adminUrl), await seedAccount(adminUrl)];
    const insert = (account: string, status: string) =>
      q(
        `INSERT INTO app.memberships (tenant_id, account_id, role, status)
         VALUES ($1, $2, 'owner', $3)`,
        [t.tenantId, account, status],
      );
    if (order === 'revoked-first') {
      await insert(previous, 'revoked');
      await insert(active, 'active');
    } else {
      await insert(active, 'active');
      await insert(previous, 'revoked');
    }
    const actor = { accountId: active, tenantSlug: t.slug };
    await menus.createSettings(actor, { currency: 'EUR', sourceLocale: 'en' });
    return { tenantId: t.tenantId, accountId: active, slug: t.slug, actor };
  }

  it.each(['revoked-first', 'revoked-last'] as const)(
    'records the session account as publication and activity actor (%s)',
    async (order) => {
      const t = await withRevokedPrevious(order);
      await publishable(t);
      const result = await menus.publish(t.actor, { fingerprint: await fingerprintOf(t) });
      expect(result.created).toBe(true);
      const [publication] = await q<{ actor: string }>(
        'SELECT actor_account_id AS actor FROM app.menu_publications WHERE tenant_id = $1',
        [t.tenantId],
      );
      expect(publication?.actor).toBe(t.accountId);
      const activity = await q<{ actor: string }>(
        `SELECT actor_account_id AS actor FROM app.menu_activity
         WHERE tenant_id = $1 AND action = 'menu.published'`,
        [t.tenantId],
      );
      expect(activity).toEqual([{ actor: t.accountId }]);
    },
  );

  it('refuses the revoked previous owner outright', async () => {
    const t = await withRevokedPrevious('revoked-first');
    await publishable(t);
    const fingerprint = await fingerprintOf(t);
    const [previous] = await q<{ account: string }>(
      "SELECT account_id AS account FROM app.memberships WHERE tenant_id = $1 AND status = 'revoked'",
      [t.tenantId],
    );
    await notFound(
      menus.publish({ ...t.actor, accountId: previous?.account ?? '' }, { fingerprint }),
    );
    expect(await written(t)).toEqual({ activity: 0, publications: 0, provenance: 0 });
  });
});

describe('idempotency (P-12)', () => {
  it('publishing the active state again creates nothing and returns the active publication', async () => {
    const t = await tenant();
    await publishable(t);
    const fingerprint = await fingerprintOf(t);
    const first = await menus.publish(t.actor, { fingerprint });
    const again = await menus.publish(t.actor, { fingerprint });
    expect(again).toEqual({ ...first, created: false });
    expect(await written(t)).toEqual({ activity: 1, publications: 1, provenance: 3 });
  });

  it('concurrent publishes of the same state create exactly one publication', async () => {
    const t = await tenant();
    await publishable(t);
    const fingerprint = await fingerprintOf(t);
    const results = await Promise.all(
      Array.from({ length: 6 }, () => menus.publish(t.actor, { fingerprint })),
    );
    expect(results.filter((r) => r.created)).toHaveLength(1);
    expect(new Set(results.map((r) => r.sequence))).toEqual(new Set([1]));
    expect(await written(t)).toEqual({ activity: 1, publications: 1, provenance: 3 });
  });
});

describe('the publication lock (P-11)', () => {
  it('is taken before the coherent read: a change committed while waiting makes the request stale', async () => {
    const t = await tenant();
    const f = await publishable(t);
    const fingerprint = await fingerprintOf(t);
    const lock = await holdPublicationLock(t.tenantId);
    const pending = menus.publish(t.actor, { fingerprint });
    try {
      expect(await settledWithin(pending, 300)).toBe(false); // waiting for the lock
      // The draft changes and commits while the publish waits (menu writes take no
      // publication lock).
      await menus.setItemAvailability(t.actor, f.soup.id, {
        expectedVersion: 1,
        availability: 'unavailable',
      });
    } finally {
      await lock.release();
    }
    await refused(pending, 'fingerprint_stale');
    expect(await written(t)).toEqual({ activity: 0, publications: 0, provenance: 0 });
  });

  it('serialises one tenant only: another tenant publishes while the first waits', async () => {
    const a = await tenant();
    const b = await tenant();
    await publishable(a);
    await publishable(b);
    const [fa, fb] = [await fingerprintOf(a), await fingerprintOf(b)];
    const lock = await holdPublicationLock(a.tenantId);
    const pendingA = menus.publish(a.actor, { fingerprint: fa });
    try {
      expect((await menus.publish(b.actor, { fingerprint: fb })).created).toBe(true);
      expect(await settledWithin(pendingA, 200)).toBe(false);
    } finally {
      await lock.release();
    }
    expect((await pendingA).created).toBe(true);
  });

  it('a suspension that holds the tenant row first wins: the publish is refused, nothing is written', async () => {
    const t = await tenant();
    await publishable(t);
    const fingerprint = await fingerprintOf(t);
    const operator = new pg.Client({ connectionString: adminUrl });
    await operator.connect();
    try {
      // The Phase 2 order: lock the tenant row FOR UPDATE, then change its status.
      await operator.query('BEGIN');
      await operator.query('SELECT 1 FROM app.tenants WHERE id = $1 FOR UPDATE', [t.tenantId]);
      await operator.query("UPDATE app.tenants SET status = 'suspended' WHERE id = $1", [
        t.tenantId,
      ]);
      const pending = menus.publish(t.actor, { fingerprint });
      expect(await settledWithin(pending, 300)).toBe(false); // the activity insert waits (G-409)
      await operator.query('COMMIT');
      await notFound(pending);
    } finally {
      await operator.end();
    }
    expect(await written(t)).toEqual({ activity: 0, publications: 0, provenance: 0 });
  });

  it('a publish that holds the tenant row first wins: the suspension waits for its commit', async () => {
    const t = await tenant();
    await publishable(t);
    const fingerprint = await fingerprintOf(t);
    const lock = await holdPublicationLock(t.tenantId);
    // The publish writes its activity (tenant key share) and then waits for the publication lock.
    const pending = menus.publish(t.actor, { fingerprint });
    expect(await settledWithin(pending, 300)).toBe(false);
    const operator = new pg.Client({ connectionString: adminUrl });
    await operator.connect();
    try {
      await operator.query('BEGIN');
      const suspension = operator.query('SELECT 1 FROM app.tenants WHERE id = $1 FOR UPDATE', [
        t.tenantId,
      ]);
      expect(await settledWithin(suspension, 300)).toBe(false); // blocked by the publish
      await lock.release();
      expect((await pending).created).toBe(true);
      await suspension;
      await operator.query("UPDATE app.tenants SET status = 'suspended' WHERE id = $1", [
        t.tenantId,
      ]);
      await operator.query('COMMIT');
    } finally {
      await operator.end();
    }
    expect(await written(t)).toEqual({ activity: 1, publications: 1, provenance: 3 });
  });

  it('does not block menu writes, and menu writes do not block it', async () => {
    const t = await tenant();
    const f = await publishable(t);
    const lock = await holdPublicationLock(t.tenantId);
    try {
      await menus.setItemAvailability(t.actor, f.cake.id, {
        expectedVersion: 1,
        availability: 'unavailable',
      });
    } finally {
      await lock.release();
    }
    expect((await menus.publish(t.actor, { fingerprint: await fingerprintOf(t) })).created).toBe(
      true,
    );
  });
});

describe('atomic failure at every write (no partial state)', () => {
  const failing: [string, string, { deferred?: boolean; when?: string }][] = [
    ['the activity insert', 'menu_activity', { when: "NEW.action = 'menu.published'" }],
    ['the publication insert', 'menu_publications', {}],
    ['the provenance insert', 'menu_publication_allergen_provenance', {}],
    ['commit (a deferred check)', 'menu_publications', { deferred: true }],
  ];

  it.each(failing)(
    'a failure at %s leaves no activity, publication or provenance',
    async (_label, table, options) => {
      const t = await tenant();
      await publishable(t);
      const fingerprint = await fingerprintOf(t);
      const remove = await sabotage(table, options);
      try {
        await expect(menus.publish(t.actor, { fingerprint })).rejects.toThrow(/injected failure/);
      } finally {
        await remove();
      }
      expect(await written(t)).toEqual({ activity: 0, publications: 0, provenance: 0 });
      // Nothing was consumed: the same request now publishes sequence 1.
      expect((await menus.publish(t.actor, { fingerprint })).sequence).toBe(1);
    },
  );

  it('refuses when a provenance row is silently not stored (completeness check)', async () => {
    const t = await tenant();
    await publishable(t);
    const fingerprint = await fingerprintOf(t);
    // A trigger that silently drops one row: the insert succeeds but stores fewer rows.
    await q('CREATE SCHEMA IF NOT EXISTS test_sabotage');
    await q(`CREATE OR REPLACE FUNCTION test_sabotage.skip() RETURNS trigger LANGUAGE plpgsql
             AS $$ BEGIN IF NEW.allergen = 'nuts' THEN RETURN NULL; END IF; RETURN NEW; END $$`);
    await q(`CREATE TRIGGER sabotage_skip BEFORE INSERT ON app.menu_publication_allergen_provenance
             FOR EACH ROW EXECUTE FUNCTION test_sabotage.skip()`);
    try {
      await expect(menus.publish(t.actor, { fingerprint })).rejects.toMatchObject({
        name: 'PublicationIntegrityError',
      });
    } finally {
      await q('DROP TRIGGER IF EXISTS sabotage_skip ON app.menu_publication_allergen_provenance');
    }
    expect(await written(t)).toEqual({ activity: 0, publications: 0, provenance: 0 });
  });

  it('a failing coherent read leaves nothing (the runtime loses a read privilege)', async () => {
    const t = await tenant();
    await publishable(t);
    const fingerprint = await fingerprintOf(t);
    await q('REVOKE SELECT ON app.menu_settings FROM app_runtime');
    try {
      await expect(menus.publish(t.actor, { fingerprint })).rejects.toThrow(/permission denied/);
    } finally {
      await q('GRANT SELECT ON app.menu_settings TO app_runtime');
    }
    expect(await written(t)).toEqual({ activity: 0, publications: 0, provenance: 0 });
  });

  it('refuses inconsistent provenance (a fact whose latest history row disagrees) and writes nothing', async () => {
    const t = await tenant();
    const f = await publishable(t);
    // A superuser changes the fact with triggers disabled, so no history row records the change:
    // the fact says may_contain, its latest history row still says contains.
    const client = new pg.Client({ connectionString: adminUrl });
    await client.connect();
    const before = await fingerprintOf(t);
    try {
      await client.query('BEGIN');
      await client.query("SET LOCAL session_replication_role = 'replica'");
      await client.query(
        `UPDATE app.item_allergens SET state = 'may_contain'
         WHERE tenant_id = $1 AND item_id = $2 AND allergen = 'nuts'`,
        [t.tenantId, f.cake.id],
      );
      await client.query('COMMIT');
    } finally {
      await client.end();
    }
    const current = await fingerprintOf(t);
    expect(current).not.toBe(before);
    await expect(menus.publish(t.actor, { fingerprint: current })).rejects.toMatchObject({
      name: 'PublicationIntegrityError',
    });
    expect(await written(t)).toEqual({ activity: 0, publications: 0, provenance: 0 });
  });
});

describe('limits through the transaction (P-16)', () => {
  it('refuses more than 5,000 active items as blocked and writes nothing', async () => {
    const t = await tenant();
    const menu = await menus.createMenu(t.actor, { text: text('Big') });
    const c = await menus.createCategory(t.actor, menu.id, { text: text('All') });
    await q(
      `INSERT INTO app.menu_items (tenant_id, id, category_id, price_presentation, position)
       SELECT $1, gen_random_uuid(), $2, 'price_on_request', g FROM generate_series(0, 5000) g`,
      [t.tenantId, c.id],
    );
    await q(
      `INSERT INTO app.item_texts (tenant_id, item_id, locale, state, name)
       SELECT tenant_id, id, 'en', 'reviewed', 'x' FROM app.menu_items WHERE category_id = $1`,
      [c.id],
    );
    const validation = await menus.validatePublication(t.actor);
    expect(validation.activeItems).toBe(5_001);
    expect(validation.findings.map((x) => x.code)).toContain('publication_too_large');
    await refused(
      menus.publish(t.actor, { fingerprint: validation.fingerprint }),
      'publication_blocked',
    );
    expect(await written(t)).toEqual({ activity: 0, publications: 0, provenance: 0 });
  });
});

describe('evaluation consistency', () => {
  it('publishes exactly the snapshot the validation service evaluates', async () => {
    const t = await tenant();
    await publishable(t);
    const { state } = await menus.evaluatePublicationState(t.actor);
    const expected = evaluatePublication(state.input);
    const result = await menus.publish(t.actor, { fingerprint: expected.validation.fingerprint });
    expect(result.fingerprint).toBe(expected.validation.fingerprint);
    expect(result.serializedBytes).toBe(expected.validation.serializedBytes);
  });
});
