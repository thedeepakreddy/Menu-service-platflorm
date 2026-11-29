// Concurrency guarantees of the menu domain (Phase 4, M4.3; G-409; migration 0009). Every case
// runs real, overlapping PostgreSQL transactions: the menu side through MenuService or
// withTenant() as the restricted runtime role, the revocation side through the real Phase 2
// operator functions as app_operator. A third connection (the cluster superuser) only holds a
// lock to pause one side at a chosen point, and observes who is waiting (pg_stat_activity).
import { randomUUID } from 'node:crypto';

import { sql } from 'kysely';
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, inject, it } from 'vitest';

import {
  adminQuery,
  asRole,
  seedOperator,
  seedSession,
  seedTenant,
  tokenHash,
} from '../../../test/db/fixtures.js';
import type { Seeded } from '../../../test/db/fixtures.js';
import { createDatabase, toTenantId, withTenant } from '../../infrastructure/database/database.js';
import type { Db } from '../../infrastructure/database/database.js';
import { TenancyService } from '../tenancy/index.js';
import { MENU_CAPS } from './menu-caps.js';
import { MenuService } from './menu.service.js';
import type { MenuActor } from './menu.service.js';

const { adminUrl, runtimeUrl, operatorUrl } = inject('database');

let db: Db;
let menus: MenuService;
let operator: { accountId: string; token: string };

type T = Seeded & { slug: string; actor: MenuActor };

const name = (n: string) => ({ locale: 'en', state: 'draft', name: n });

async function tenant(currency: 'EUR' | 'HUF' = 'EUR'): Promise<T> {
  const t = await seedTenant(adminUrl);
  const actor = { accountId: t.accountId, tenantSlug: t.slug };
  await menus.createSettings(actor, { currency, sourceLocale: 'en' });
  return { ...t, actor };
}

async function itemIn(t: T, price: unknown = { presentation: 'price_on_request' }) {
  const menu = await menus.createMenu(t.actor, { text: name('M') });
  const category = await menus.createCategory(t.actor, menu.id, { text: name('C') });
  const item = await menus.createItem(t.actor, category.id, {
    text: name('I'),
    price,
    availability: 'available',
  });
  return { menu, category, item };
}

const q = async <R extends Record<string, unknown>>(text: string, values: unknown[] = []) =>
  (await adminQuery<R>(adminUrl, text, values)).rows;

/** Resolves once a backend whose current query matches `pattern` is waiting for a lock. */
async function blocked(pattern: string): Promise<void> {
  for (let i = 0; i < 400; i += 1) {
    const rows = await q<{ n: number }>(
      `SELECT count(*)::int AS n FROM pg_stat_activity
       WHERE datname = current_database() AND wait_event_type = 'Lock' AND query ILIKE $1`,
      [pattern],
    );
    if ((rows[0]?.n ?? 0) > 0) return;
    await new Promise((r) => setTimeout(r, 25));
  }
  throw new Error(`no backend blocked on ${pattern}`);
}

/** A superuser transaction holding row locks until `release()`. */
async function holdLock(statement: string, values: unknown[]) {
  const client = new pg.Client({ connectionString: adminUrl });
  await client.connect();
  await client.query('BEGIN');
  await client.query(statement, values);
  return {
    release: async () => {
      await client.query('COMMIT');
      await client.end();
    },
  };
}

const settle = <V>(p: Promise<V>) =>
  p.then(
    (value) => ({ ok: true as const, value }),
    (error: unknown) => ({ ok: false as const, error }),
  );

const suspend = (t: T) =>
  asRole(
    operatorUrl,
    `SELECT * FROM app.operator_set_tenant_status($1, $2, 'concurrency test suspension', $3, 'active', 'suspended')`,
    [tokenHash(operator.token), randomUUID(), t.slug],
  );

const transfer = (t: T) =>
  asRole(
    operatorUrl,
    `SELECT * FROM app.operator_transfer_ownership($1, $2, 'concurrency test transfer', $3, $4, 'https://idp.test', $5)`,
    [tokenHash(operator.token), randomUUID(), t.slug, t.accountId, `new-owner-${randomUUID()}`],
  );

const confirm = (t: T, itemId: string, allergen = 'milk') =>
  menus.confirmAllergen(t.actor, itemId, allergen, { state: 'contains', expectedVersion: null });

const facts = async (itemId: string) =>
  q<{ allergen: string }>('SELECT allergen FROM app.item_allergens WHERE item_id = $1', [itemId]);

beforeAll(async () => {
  db = createDatabase({ connectionString: runtimeUrl, maxConnections: 12 });
  menus = new MenuService(db, new TenancyService(db));
  operator = await seedOperator(adminUrl);
});

afterAll(async () => {
  await db.destroy();
});

describe('G-409: membership revocation and tenant status versus a confirmation', () => {
  it('a confirmation in flight makes a suspension wait; the confirmation commits first', async () => {
    const t = await tenant();
    const { item } = await itemIn(t);
    // Pause the confirmation after its tenant lock and re-check, at its item lock.
    const pause = await holdLock('SELECT 1 FROM app.menu_items WHERE id = $1 FOR UPDATE', [
      item.id,
    ]);
    const confirmation = settle(confirm(t, item.id));
    await blocked('%menu_items%FOR UPDATE%');
    const suspension = settle(suspend(t));
    await blocked('%operator_set_tenant_status%'); // waits for the confirmation's tenant lock
    await pause.release();
    expect((await confirmation).ok).toBe(true);
    expect((await suspension).ok).toBe(true);
    expect(await facts(item.id)).toHaveLength(1);
    // After the suspension, the same owner can do nothing.
    await expect(confirm(t, item.id, 'eggs')).rejects.toMatchObject({ kind: 'not_found' });
  });

  it('a suspension in flight makes a confirmation wait; it then sees the suspension and is refused', async () => {
    const t = await tenant();
    const { item } = await itemIn(t);
    await seedSession(adminUrl, t.accountId, 'owner');
    const activityBefore = await q('SELECT 1 FROM app.menu_activity WHERE tenant_id = $1', [
      t.tenantId,
    ]);
    // Pause the suspension after it has locked and updated the tenant, at the owner's sessions.
    const pause = await holdLock('SELECT 1 FROM app.sessions WHERE account_id = $1 FOR UPDATE', [
      t.accountId,
    ]);
    const suspension = settle(suspend(t));
    await blocked('%operator_set_tenant_status%');
    const confirmation = settle(confirm(t, item.id));
    await blocked('%INSERT INTO app.menu_activity%'); // its tenant lock waits
    await pause.release();
    expect((await suspension).ok).toBe(true);
    const outcome = await confirmation;
    expect(outcome.ok).toBe(false);
    expect(outcome.ok ? undefined : outcome.error).toMatchObject({ kind: 'not_found' });
    expect(await facts(item.id)).toEqual([]);
    expect(await q('SELECT 1 FROM app.menu_activity WHERE tenant_id = $1', [t.tenantId])).toEqual(
      activityBefore,
    );
  });

  it('an ownership transfer (membership revocation) in flight makes a confirmation wait and refuses it', async () => {
    const t = await tenant();
    const { item } = await itemIn(t);
    await seedSession(adminUrl, t.accountId, 'owner');
    const pause = await holdLock('SELECT 1 FROM app.sessions WHERE account_id = $1 FOR UPDATE', [
      t.accountId,
    ]);
    const revocation = settle(transfer(t));
    await blocked('%operator_transfer_ownership%');
    const confirmation = settle(confirm(t, item.id));
    await blocked('%INSERT INTO app.menu_activity%');
    await pause.release();
    expect((await revocation).ok).toBe(true);
    const outcome = await confirmation;
    expect(outcome.ok ? undefined : outcome.error).toMatchObject({ kind: 'not_found' });
    expect(await facts(item.id)).toEqual([]);
    const membership = await q<{ status: string }>(
      'SELECT status FROM app.memberships WHERE tenant_id = $1 AND account_id = $2',
      [t.tenantId, t.accountId],
    );
    expect(membership).toEqual([{ status: 'revoked' }]);
  });

  it('a confirmation in flight makes an ownership transfer wait; no deadlock', async () => {
    const t = await tenant();
    const { item } = await itemIn(t);
    const pause = await holdLock('SELECT 1 FROM app.menu_items WHERE id = $1 FOR UPDATE', [
      item.id,
    ]);
    const confirmation = settle(confirm(t, item.id));
    await blocked('%menu_items%FOR UPDATE%');
    const revocation = settle(transfer(t));
    await blocked('%operator_transfer_ownership%');
    await pause.release();
    expect((await confirmation).ok).toBe(true);
    expect((await revocation).ok).toBe(true);
    const history = await q<{ confirmed_by: string }>(
      'SELECT confirmed_by FROM app.item_allergen_history WHERE item_id = $1',
      [item.id],
    );
    expect(history).toEqual([{ confirmed_by: t.accountId }]);
    await expect(confirm(t, item.id, 'eggs')).rejects.toMatchObject({ kind: 'not_found' });
  });

  it('the activity insert holds a key-share lock on the tenant row until commit (0009)', async () => {
    const t = await tenant();
    let release!: () => void;
    const gate = new Promise<void>((r) => (release = r));
    const writer = withTenant(db, toTenantId(t.tenantId), async (trx) => {
      await sql`INSERT INTO app.menu_activity (tenant_id, actor_account_id, action, entity_type, entity_id)
                VALUES (${t.tenantId}, ${t.accountId}, 'menu.created', 'menu', ${randomUUID()})`.execute(
        trx,
      );
      await gate;
    });
    await new Promise((r) => setTimeout(r, 100));
    await expect(
      q('SELECT 1 FROM app.tenants WHERE id = $1 FOR UPDATE NOWAIT', [t.tenantId]),
    ).rejects.toMatchObject({ code: '55P03' });
    // A key-share lock still allows readers and other key-share lockers.
    await expect(
      q('SELECT 1 FROM app.tenants WHERE id = $1 FOR KEY SHARE NOWAIT', [t.tenantId]),
    ).resolves.toHaveLength(1);
    release();
    await writer;
    await expect(
      q('SELECT 1 FROM app.tenants WHERE id = $1 FOR UPDATE NOWAIT', [t.tenantId]),
    ).resolves.toHaveLength(1);
  });

  it('the actor key is checked at commit (deferred, 0009), so the first statement locks only the tenant', async () => {
    const t = await tenant();
    const stranger = randomUUID();
    let statementSucceeded = false;
    await expect(
      withTenant(db, toTenantId(t.tenantId), async (trx) => {
        await sql`INSERT INTO app.menu_activity (tenant_id, actor_account_id, action, entity_type, entity_id)
                  VALUES (${t.tenantId}, ${stranger}, 'menu.created', 'menu', ${randomUUID()})`.execute(
          trx,
        );
        statementSucceeded = true;
      }),
    ).rejects.toMatchObject({ code: '23503', constraint: 'menu_activity_actor_fk' });
    expect(statementSucceeded).toBe(true);
  });

  it('every Phase 2 function that changes tenant or membership status locks the tenant row first', async () => {
    // The G-409 guarantee depends on this locking order (0009 header); a change that breaks it
    // fails here.
    const fns = await q<{ name: string; body: string }>(
      `SELECT p.proname AS name, p.prosrc AS body FROM pg_proc p
       JOIN pg_namespace n ON n.oid = p.pronamespace
       WHERE n.nspname = 'app' AND p.prosrc ~* 'UPDATE app\\.(tenants|memberships)'`,
    );
    expect(fns.map((f) => f.name).sort()).toEqual([
      'operator_revoke_owner_membership',
      'operator_set_tenant_status',
      'operator_transfer_ownership',
    ]);
    for (const f of fns) {
      const lock = f.body.search(/FROM app\.tenants t WHERE t\.slug = p_slug\s+FOR UPDATE/);
      const update = f.body.search(/UPDATE app\.(tenants|memberships)/);
      expect(lock, f.name).toBeGreaterThanOrEqual(0);
      expect(lock, f.name).toBeLessThan(update);
    }
    // Account-level changes refuse an account that owns an active tenant.
    const account = await q<{ body: string }>(
      "SELECT prosrc AS body FROM pg_proc WHERE proname IN ('operator_set_account_status', 'operator_unlink_account_identity')",
    );
    expect(account).toHaveLength(2);
    for (const a of account) expect(a.body).toMatch(/owns_active_tenant/);
  });
});

describe('G-409: currency change versus price writes', () => {
  const pendingCurrencyChange = async (t: T, currency: string) => {
    let release!: () => void;
    const gate = new Promise<void>((r) => (release = r));
    let changed!: () => void;
    const done = new Promise<void>((r) => (changed = r));
    const tx = withTenant(db, toTenantId(t.tenantId), async (trx) => {
      await sql`UPDATE app.menu_settings SET currency = ${currency}, version = version + 1`.execute(
        trx,
      );
      changed();
      await gate;
    });
    await done;
    return { release, tx };
  };

  it('a currency change in flight makes a price write wait; it then fails the new precision', async () => {
    const t = await tenant();
    const { category } = await itemIn(t);
    const change = await pendingCurrencyChange(t, 'HUF');
    const write = settle(
      menus.createItem(t.actor, category.id, {
        text: name('Cake'),
        price: { presentation: 'fixed', amountMinor: 1999 },
        availability: 'available',
      }),
    );
    await blocked('%INSERT INTO app.menu_items%');
    change.release();
    await change.tx;
    const outcome = await write;
    expect(outcome.ok ? undefined : outcome.error).toMatchObject({ kind: 'currency_precision' });
    expect(
      await q('SELECT 1 FROM app.menu_items WHERE tenant_id = $1 AND price_minor = 1999', [
        t.tenantId,
      ]),
    ).toEqual([]);
  });

  it.each([
    [
      'an item price',
      "INSERT INTO app.menu_items (tenant_id, category_id, price_presentation, price_minor, position) VALUES ($1, $2, 'fixed', 1999, 1)",
    ],
    [
      'an option delta',
      'INSERT INTO app.modifier_options (tenant_id, group_id, price_delta_minor, position) VALUES ($1, $2, 50, 1)',
    ],
  ])(
    '%s in flight makes a currency change wait; it is then refused (locked)',
    async (_name, statement) => {
      const t = await tenant();
      const { category, item } = await itemIn(t);
      const group = await menus.createModifierGroup(t.actor, item.id, {
        text: name('G'),
        required: false,
        minSelect: 0,
        maxSelect: 1,
        options: [{ text: name('o'), priceDeltaMinor: 0, availability: 'available' }],
      });
      const parent = statement.includes('menu_items') ? category.id : group.id;
      let release!: () => void;
      const gate = new Promise<void>((r) => (release = r));
      let written!: () => void;
      const done = new Promise<void>((r) => (written = r));
      const price = withTenant(db, toTenantId(t.tenantId), async (trx) => {
        await sql
          .raw(statement.replace('$1', `'${t.tenantId}'`).replace('$2', `'${parent}'`))
          .execute(trx);
        written();
        await gate;
      });
      await done;
      const change = settle(menus.updateSettings(t.actor, { expectedVersion: 1, currency: 'HUF' }));
      await blocked('%menu_settings%FOR UPDATE%');
      release();
      await price;
      const outcome = await change;
      expect(outcome.ok ? undefined : outcome.error).toMatchObject({ kind: 'currency_locked' });
      expect(
        await q<{ currency: string }>(
          'SELECT currency FROM app.menu_settings WHERE tenant_id = $1',
          [t.tenantId],
        ),
      ).toEqual([{ currency: 'EUR' }]);
    },
  );

  it('the trigger refuses a currency change outside READ COMMITTED (PTM05), closing the snapshot race', async () => {
    const t = await tenant();
    for (const level of ['repeatable read', 'serializable'] as const) {
      await expect(
        db
          .transaction()
          .setIsolationLevel(level)
          .execute(async (trx) => {
            await sql`SELECT set_config('app.tenant_id', ${t.tenantId}, true)`.execute(trx);
            await sql`UPDATE app.menu_settings SET currency = 'HUF'`.execute(trx);
          }),
      ).rejects.toMatchObject({ code: 'PTM05' });
    }
    // The race reproduced before 0009: under REPEATABLE READ a currency change could commit after a
    // concurrent price because its snapshot did not see it. Now that transaction is refused.
    const { category } = await itemIn(t);
    const rr = new pg.Client({ connectionString: runtimeUrl });
    await rr.connect();
    try {
      await rr.query('BEGIN ISOLATION LEVEL REPEATABLE READ');
      await rr.query("SELECT set_config('app.tenant_id', $1, true)", [t.tenantId]);
      await rr.query('SELECT 1 FROM app.menus'); // snapshot taken now
      await menus.createItem(t.actor, category.id, {
        text: name('Priced'),
        price: { presentation: 'fixed', amountMinor: 1999 },
        availability: 'available',
      });
      await expect(rr.query("UPDATE app.menu_settings SET currency = 'HUF'")).rejects.toMatchObject(
        {
          code: 'PTM05',
        },
      );
    } finally {
      await rr.query('ROLLBACK');
      await rr.end();
    }
    // A change that does not touch the currency is unaffected by the guard.
    await expect(
      db
        .transaction()
        .setIsolationLevel('repeatable read')
        .execute(async (trx) => {
          await sql`SELECT set_config('app.tenant_id', ${t.tenantId}, true)`.execute(trx);
          await sql`UPDATE app.menu_settings SET source_locale = 'hu'`.execute(trx);
        }),
    ).resolves.toBeUndefined();
  });
});

describe('caps, positions and parent/child rules under concurrent writers', () => {
  it('concurrent menu creations never exceed the cap', async () => {
    const t = await tenant();
    for (let i = 0; i < MENU_CAPS.menusPerTenant - 3; i += 1) {
      await menus.createMenu(t.actor, { text: name(`M${String(i)}`) });
    }
    const results = await Promise.all(
      Array.from({ length: 6 }, (_, i) =>
        settle(menus.createMenu(t.actor, { text: name(`C${String(i)}`) })),
      ),
    );
    expect(results.filter((r) => r.ok)).toHaveLength(3);
    for (const r of results) {
      if (!r.ok) expect(r.error).toMatchObject({ kind: 'limit_reached' });
    }
    const positions = await q<{ position: number }>(
      "SELECT position FROM app.menus WHERE tenant_id = $1 AND status = 'active' ORDER BY position",
      [t.tenantId],
    );
    expect(positions.map((p) => p.position)).toEqual(
      Array.from({ length: MENU_CAPS.menusPerTenant }, (_, i) => i),
    );
  });

  it('concurrent item creations in one category get dense, unique positions', async () => {
    const t = await tenant();
    const { category } = await itemIn(t);
    const results = await Promise.all(
      Array.from({ length: 10 }, (_, i) =>
        settle(
          menus.createItem(t.actor, category.id, {
            text: name(`I${String(i)}`),
            price: { presentation: 'price_on_request' },
            availability: 'available',
          }),
        ),
      ),
    );
    expect(results.every((r) => r.ok)).toBe(true);
    const positions = await q<{ position: number }>(
      "SELECT position FROM app.menu_items WHERE category_id = $1 AND status = 'active' ORDER BY position",
      [category.id],
    );
    expect(positions.map((p) => p.position)).toEqual(Array.from({ length: 11 }, (_, i) => i));
  });

  it('archiving a category races creating an item in it: never both, never an active child of an archived parent', async () => {
    for (let round = 0; round < 8; round += 1) {
      const t = await tenant();
      const menu = await menus.createMenu(t.actor, { text: name('M') });
      const category = await menus.createCategory(t.actor, menu.id, { text: name('C') });
      const [archive, create] = await Promise.all([
        settle(menus.archiveCategory(t.actor, category.id, { expectedVersion: 1 })),
        settle(
          menus.createItem(t.actor, category.id, {
            text: name('I'),
            price: { presentation: 'price_on_request' },
            availability: 'available',
          }),
        ),
      ]);
      expect(archive.ok && create.ok).toBe(false);
      expect(archive.ok || create.ok).toBe(true);
      const kind = archive.ok ? (create.ok ? '' : create.error) : archive.error;
      expect(kind).toMatchObject({ kind: archive.ok ? 'archived_parent' : 'active_children' });
      const orphans = await q(
        `SELECT 1 FROM app.menu_items i JOIN app.menu_categories c ON c.id = i.category_id
         WHERE c.tenant_id = $1 AND c.status = 'archived' AND i.status = 'active'`,
        [t.tenantId],
      );
      expect(orphans).toEqual([]);
    }
  });

  it('archiving an option races raising max_select: the selection rule always holds', async () => {
    for (let round = 0; round < 8; round += 1) {
      const t = await tenant();
      const { item } = await itemIn(t);
      const g = await menus.createModifierGroup(t.actor, item.id, {
        text: name('G'),
        required: false,
        minSelect: 0,
        maxSelect: 1,
        options: [
          { text: name('a'), priceDeltaMinor: 0, availability: 'available' },
          { text: name('b'), priceDeltaMinor: 0, availability: 'available' },
        ],
      });
      await Promise.all([
        settle(
          menus.archiveModifierOption(t.actor, g.options[0] as string, { expectedVersion: 1 }),
        ),
        settle(menus.updateModifierGroup(t.actor, g.id, { expectedVersion: 1, maxSelect: 2 })),
      ]);
      const [state] = await q<{ max: number; active: number }>(
        `SELECT g.max_select AS max,
                (SELECT count(*)::int FROM app.modifier_options o WHERE o.group_id = g.id AND o.status = 'active') AS active
         FROM app.modifier_groups g WHERE g.id = $1`,
        [g.id],
      );
      expect(state?.max).toBeLessThanOrEqual(state?.active ?? -1);
    }
  });

  it('a reorder racing a creation either conflicts or leaves dense positions', async () => {
    const t = await tenant();
    const a = await menus.createMenu(t.actor, { text: name('A') });
    const b = await menus.createMenu(t.actor, { text: name('B') });
    const [reorder] = await Promise.all([
      settle(
        menus.reorderMenus(t.actor, {
          order: [
            { id: b.id, expectedVersion: 1 },
            { id: a.id, expectedVersion: 1 },
          ],
        }),
      ),
      settle(menus.createMenu(t.actor, { text: name('C') })),
    ]);
    if (!reorder.ok) expect(reorder.error).toMatchObject({ kind: 'position_conflict' });
    const positions = await q<{ position: number }>(
      "SELECT position FROM app.menus WHERE tenant_id = $1 AND status = 'active' ORDER BY position",
      [t.tenantId],
    );
    expect(positions.map((p) => p.position)).toEqual([0, 1, 2]);
  });
});
