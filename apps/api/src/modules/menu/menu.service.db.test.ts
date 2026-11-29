// Menu domain operations (Phase 4, M4.3). Every call goes through MenuService → withTenant() as
// the restricted runtime role against the real, migrated database; no mock replaces PostgreSQL.
// The cluster superuser only seeds accounts/tenants, fills caps quickly, and inspects results.
import { randomUUID } from 'node:crypto';

import { sql } from 'kysely';
import { afterAll, beforeAll, describe, expect, inject, it } from 'vitest';

import { adminQuery, seedAccount, seedTenant } from '../../../test/db/fixtures.js';
import type { Seeded } from '../../../test/db/fixtures.js';
import { createDatabase } from '../../infrastructure/database/database.js';
import type { Db } from '../../infrastructure/database/database.js';
import { TenancyService } from '../tenancy/index.js';
import { MENU_CAPS } from './menu-caps.js';
import { MenuTx } from './menu-transaction.js';
import { MenuService } from './menu.service.js';
import type { MenuActor } from './menu.service.js';

const { adminUrl, runtimeUrl } = inject('database');

let db: Db;
let menus: MenuService;

type T = Seeded & { slug: string; actor: MenuActor };

async function tenant(currency: 'EUR' | 'HUF' | null = 'EUR'): Promise<T> {
  const t = await seedTenant(adminUrl);
  const actor = { accountId: t.accountId, tenantSlug: t.slug };
  if (currency !== null) await menus.createSettings(actor, { currency, sourceLocale: 'en' });
  return { ...t, actor };
}

const name = (n: string, locale: 'en' | 'hu' = 'en') => ({ locale, state: 'draft', name: n });
const fixed = (amountMinor: number) => ({ presentation: 'fixed', amountMinor });

async function q<R extends Record<string, unknown>>(text: string, values: unknown[] = []) {
  return (await adminQuery<R>(adminUrl, text, values)).rows;
}

async function actions(t: Seeded): Promise<string[]> {
  return (
    await q<{ action: string }>(
      'SELECT action FROM app.menu_activity WHERE tenant_id = $1 ORDER BY id',
      [t.tenantId],
    )
  ).map((r) => r.action);
}

async function positions(table: string, where: string, value: string) {
  return (
    await q<{ id: string; position: number }>(
      `SELECT id, position FROM app.${table} WHERE ${where} = $1 AND status = 'active' ORDER BY position`,
      [value],
    )
  ).map((r) => r.position);
}

async function version(table: string, id: string): Promise<number> {
  return (await q<{ version: number }>(`SELECT version FROM app.${table} WHERE id = $1`, [id]))[0]
    ?.version as number;
}

const refused = (p: Promise<unknown>, kind: string) =>
  expect(p).rejects.toMatchObject({ name: 'MenuDomainError', kind });

/** A menu with a top-level category, a second-level category and an item in it. */
async function tree(t: T) {
  const menu = await menus.createMenu(t.actor, { text: name('Dinner') });
  const root = await menus.createCategory(t.actor, menu.id, { text: name('Mains') });
  const child = await menus.createCategory(t.actor, menu.id, {
    parentId: root.id,
    text: name('Pasta'),
  });
  const item = await menus.createItem(t.actor, child.id, {
    text: name('Carbonara'),
    price: fixed(1490),
    availability: 'available',
  });
  return { menu, root, child, item };
}

beforeAll(() => {
  db = createDatabase({ connectionString: runtimeUrl, maxConnections: 6 });
  menus = new MenuService(db, new TenancyService(db));
});

afterAll(async () => {
  await db.destroy();
});

describe('authorization: active tenant and active membership, re-checked in the transaction', () => {
  it('a member of an active tenant may act', async () => {
    const t = await tenant();
    await expect(menus.createMenu(t.actor, { text: name('Lunch') })).resolves.toMatchObject({
      version: 1,
    });
    expect(await actions(t)).toEqual(['settings.created', 'menu.created']);
  });

  it.each([
    [
      'an unknown tenant',
      (t: T) => Promise.resolve({ ...t.actor, tenantSlug: 'no-such-tenant-x' }),
    ],
    ['a malformed slug', (t: T) => Promise.resolve({ ...t.actor, tenantSlug: '../etc' })],
    [
      'a non-member account',
      async (t: T) => ({ ...t.actor, accountId: await seedAccount(adminUrl) }),
    ],
    ['a malformed account id', (t: T) => Promise.resolve({ ...t.actor, accountId: 'not-a-uuid' })],
    [
      'a revoked member',
      async (t: T) => {
        await q("UPDATE app.memberships SET status = 'revoked' WHERE tenant_id = $1", [t.tenantId]);
        return t.actor;
      },
    ],
    [
      'a suspended tenant',
      async (t: T) => {
        await q("UPDATE app.tenants SET status = 'suspended' WHERE id = $1", [t.tenantId]);
        return t.actor;
      },
    ],
    [
      'a retired tenant',
      async (t: T) => {
        await q("UPDATE app.tenants SET status = 'retired' WHERE id = $1", [t.tenantId]);
        return t.actor;
      },
    ],
  ])('%s is refused as not found, and nothing is written', async (_name, make) => {
    const t = await tenant();
    const before = await actions(t);
    const actor = await make(t);
    await refused(menus.createMenu(actor, { text: name('Lunch') }), 'not_found');
    await refused(menus.listMenus(actor), 'not_found');
    expect(await actions(t)).toEqual(before);
  });

  it("another tenant's records are not found, and stay unchanged", async () => {
    const a = await tenant();
    const b = await tenant();
    const { menu, item } = await tree(a);
    await refused(menus.archiveMenu(b.actor, menu.id, { expectedVersion: 1 }), 'not_found');
    await refused(
      menus.saveMenuText(b.actor, menu.id, { expectedVersion: 1, text: name('X') }),
      'not_found',
    );
    await refused(
      menus.confirmAllergen(b.actor, item.id, 'milk', { state: 'contains', expectedVersion: null }),
      'not_found',
    );
    await refused(menus.getMenuTree(b.actor, menu.id), 'not_found');
    expect(await version('menus', menu.id)).toBe(1);
    expect(await menus.listMenus(b.actor)).toEqual([]);
  });

  it('without a tenant context the transaction step refuses (RLS), it does not fall back', async () => {
    await expect(
      db.transaction().execute(async (trx) => {
        await new MenuTx(trx, randomUUID()).begin([
          { action: 'menu.created', entityType: 'menu', entityId: randomUUID() },
        ]);
      }),
    ).rejects.toThrow(/row-level security/);
  });

  it('refuses to run outside READ COMMITTED (G-409)', async () => {
    const t = await tenant();
    await expect(
      db
        .transaction()
        .setIsolationLevel('repeatable read')
        .execute(async (trx) => {
          await sql`SELECT set_config('app.tenant_id', ${t.tenantId}, true)`.execute(trx);
          await new MenuTx(trx, t.accountId).begin([
            { action: 'menu.created', entityType: 'menu', entityId: randomUUID() },
          ]);
        }),
    ).rejects.toThrow(/READ COMMITTED/);
  });

  it('invalid input and malformed identifiers are refused before any write', async () => {
    const t = await tenant();
    const before = await actions(t);
    await refused(menus.createMenu(t.actor, { text: name('') }), 'invalid_request');
    await refused(
      menus.createMenu(t.actor, { text: name('Ok'), tenantId: t.tenantId }),
      'invalid_request',
    );
    await refused(menus.archiveMenu(t.actor, 'nope', { expectedVersion: 1 }), 'not_found');
    expect(await actions(t)).toEqual(before);
  });
});

describe('settings (D-423, D-425)', () => {
  it('is created once, updated with its version, and readable', async () => {
    const t = await tenant(null);
    await menus.createSettings(t.actor, { currency: 'EUR', sourceLocale: 'hu' });
    await refused(
      menus.createSettings(t.actor, { currency: 'HUF', sourceLocale: 'en' }),
      'version_conflict',
    );
    await refused(
      menus.updateSettings(t.actor, { expectedVersion: 2, sourceLocale: 'en' }),
      'version_conflict',
    );
    await expect(
      menus.updateSettings(t.actor, { expectedVersion: 1, sourceLocale: 'en' }),
    ).resolves.toEqual({
      version: 2,
    });
    expect(await menus.getSettings(t.actor)).toEqual({
      currency: 'EUR',
      sourceLocale: 'en',
      version: 2,
    });
  });

  it('the currency changes freely until a price exists, then is locked (trigger, PTM03)', async () => {
    const t = await tenant();
    const { item } = await tree(t);
    await refused(
      menus.updateSettings(t.actor, { expectedVersion: 1, currency: 'HUF' }),
      'currency_locked',
    );
    await menus.updateItem(t.actor, item.id, {
      expectedVersion: 1,
      price: { presentation: 'price_on_request' },
    });
    await expect(
      menus.updateSettings(t.actor, { expectedVersion: 1, currency: 'HUF' }),
    ).resolves.toEqual({
      version: 2,
    });
  });

  it('an archived priced item and a non-zero option delta also lock the currency', async () => {
    const t = await tenant();
    const { item } = await tree(t);
    await menus.archiveItem(t.actor, item.id, { expectedVersion: 1 });
    await refused(
      menus.updateSettings(t.actor, { expectedVersion: 1, currency: 'HUF' }),
      'currency_locked',
    );

    const u = await tenant();
    const { child } = await tree(u);
    const free = await menus.createItem(u.actor, child.id, {
      text: name('Water'),
      price: { presentation: 'price_on_request' },
      availability: 'available',
    });
    await q(
      'UPDATE app.menu_items SET price_minor = NULL, price_presentation = $2 WHERE tenant_id = $1',
      [u.tenantId, 'price_on_request'],
    );
    await menus.createModifierGroup(u.actor, free.id, {
      text: name('Size'),
      required: false,
      minSelect: 0,
      maxSelect: 1,
      options: [{ text: name('Large'), priceDeltaMinor: 50, availability: 'available' }],
    });
    await refused(
      menus.updateSettings(u.actor, { expectedVersion: 1, currency: 'HUF' }),
      'currency_locked',
    );
  });
});

describe('menus: positions, archive and restore, reorder, caps (D-403, D-406, D-414)', () => {
  it('appends at the end; archive closes the gap and bumps moved versions; restore appends', async () => {
    const t = await tenant();
    const [m1, m2, m3] = [
      await menus.createMenu(t.actor, { text: name('A') }),
      await menus.createMenu(t.actor, { text: name('B') }),
      await menus.createMenu(t.actor, { text: name('C') }),
    ];
    const list = async () =>
      (await menus.listMenus(t.actor)).map((m) => [m.id, m.status, m.position]);
    expect(await list()).toEqual([
      [m1.id, 'active', 0],
      [m2.id, 'active', 1],
      [m3.id, 'active', 2],
    ]);
    await menus.archiveMenu(t.actor, m1.id, { expectedVersion: 1 });
    expect(await list()).toEqual([
      [m2.id, 'active', 0],
      [m3.id, 'active', 1],
      [m1.id, 'archived', null],
    ]);
    expect(await version('menus', m2.id)).toBe(2); // moved by the compaction
    await refused(menus.restoreMenu(t.actor, m1.id, { expectedVersion: 1 }), 'version_conflict');
    await menus.restoreMenu(t.actor, m1.id, { expectedVersion: 2 });
    expect((await list()).map((r) => r[0])).toEqual([m2.id, m3.id, m1.id]);
  });

  it('refuses to archive a menu with active categories (no cascade)', async () => {
    const t = await tenant();
    const { menu, root, child, item } = await tree(t);
    await refused(menus.archiveMenu(t.actor, menu.id, { expectedVersion: 1 }), 'active_children');
    await refused(
      menus.archiveCategory(t.actor, root.id, { expectedVersion: 1 }),
      'active_children',
    );
    await refused(
      menus.archiveCategory(t.actor, child.id, { expectedVersion: 1 }),
      'active_children',
    );
    // Bottom-up works.
    await menus.archiveItem(t.actor, item.id, { expectedVersion: 1 });
    await menus.archiveCategory(t.actor, child.id, { expectedVersion: 1 });
    await menus.archiveCategory(t.actor, root.id, { expectedVersion: 1 });
    await menus.archiveMenu(t.actor, menu.id, { expectedVersion: 1 });
    // Nothing archived silently: each step was explicit.
    expect((await actions(t)).filter((a) => a.endsWith('.archived'))).toEqual([
      'item.archived',
      'category.archived',
      'category.archived',
      'menu.archived',
    ]);
  });

  it('reorder needs exactly the active siblings at their versions', async () => {
    const t = await tenant();
    const a = await menus.createMenu(t.actor, { text: name('A') });
    const b = await menus.createMenu(t.actor, { text: name('B') });
    await refused(
      menus.reorderMenus(t.actor, { order: [{ id: a.id, expectedVersion: 1 }] }),
      'position_conflict',
    );
    await refused(
      menus.reorderMenus(t.actor, {
        order: [
          { id: b.id, expectedVersion: 1 },
          { id: randomUUID(), expectedVersion: 1 },
        ],
      }),
      'position_conflict',
    );
    await refused(
      menus.reorderMenus(t.actor, {
        order: [
          { id: b.id, expectedVersion: 7 },
          { id: a.id, expectedVersion: 1 },
        ],
      }),
      'version_conflict',
    );
    await menus.reorderMenus(t.actor, {
      order: [
        { id: b.id, expectedVersion: 1 },
        { id: a.id, expectedVersion: 1 },
      ],
    });
    expect((await menus.listMenus(t.actor)).map((m) => [m.id, m.position, m.version])).toEqual([
      [b.id, 0, 2],
      [a.id, 1, 2],
    ]);
  });

  it(`caps active menus at ${String(MENU_CAPS.menusPerTenant)}; archive frees capacity; restore is checked`, async () => {
    const t = await tenant();
    const created = [];
    for (let i = 0; i < MENU_CAPS.menusPerTenant; i += 1) {
      created.push(await menus.createMenu(t.actor, { text: name(`M${String(i)}`) }));
    }
    await refused(menus.createMenu(t.actor, { text: name('One too many') }), 'limit_reached');
    const first = created[0] as { id: string };
    await menus.archiveMenu(t.actor, first.id, { expectedVersion: 1 });
    const replacement = await menus.createMenu(t.actor, { text: name('Replacement') });
    await refused(menus.restoreMenu(t.actor, first.id, { expectedVersion: 2 }), 'limit_reached');
    await menus.archiveMenu(t.actor, replacement.id, { expectedVersion: 1 });
    await expect(
      menus.restoreMenu(t.actor, first.id, { expectedVersion: 2 }),
    ).resolves.toMatchObject({
      version: 3,
    });
  });

  it('a text save uses the owning record’s version and bumps both versions', async () => {
    const t = await tenant();
    const m = await menus.createMenu(t.actor, { text: name('Dinner') });
    await refused(
      menus.saveMenuText(t.actor, m.id, { expectedVersion: 2, text: name('Vacsora', 'hu') }),
      'version_conflict',
    );
    await menus.saveMenuText(t.actor, m.id, { expectedVersion: 1, text: name('Vacsora', 'hu') });
    await menus.saveMenuText(t.actor, m.id, {
      expectedVersion: 2,
      text: { locale: 'en', state: 'reviewed', name: 'Supper' },
    });
    const [summary] = await menus.listMenus(t.actor);
    expect(summary?.version).toBe(3);
    expect(summary?.texts).toEqual([
      { locale: 'en', state: 'reviewed', name: 'Supper', version: 2 },
      { locale: 'hu', state: 'draft', name: 'Vacsora', version: 1 },
    ]);
  });
});

describe('categories: depth, parents, caps (D-404)', () => {
  it('refuses a third level, a parent from another menu, and an archived parent', async () => {
    const t = await tenant();
    const { menu, child } = await tree(t);
    await refused(
      menus.createCategory(t.actor, menu.id, { parentId: child.id, text: name('Deep') }),
      'category_depth_exceeded',
    );
    const other = await menus.createMenu(t.actor, { text: name('Other') });
    const otherRoot = await menus.createCategory(t.actor, other.id, { text: name('R') });
    await refused(
      menus.createCategory(t.actor, menu.id, { parentId: otherRoot.id, text: name('X') }),
      'not_found',
    );
    const empty = await menus.createMenu(t.actor, { text: name('Empty') });
    await menus.archiveMenu(t.actor, empty.id, { expectedVersion: 1 });
    await refused(menus.createCategory(t.actor, empty.id, { text: name('Y') }), 'archived_parent');
    await menus.archiveCategory(t.actor, otherRoot.id, { expectedVersion: 1 });
    await refused(
      menus.createCategory(t.actor, other.id, { parentId: otherRoot.id, text: name('Z') }),
      'archived_parent',
    );
  });

  it('restore of a second-level category needs an active parent', async () => {
    const t = await tenant();
    const { menu, root } = await tree(t);
    const lone = await menus.createCategory(t.actor, menu.id, {
      parentId: root.id,
      text: name('Lone'),
    });
    await menus.archiveCategory(t.actor, lone.id, { expectedVersion: 1 });
    // Archive the parent (its other child and item first).
    const rows = await q<{ id: string; version: number }>(
      "SELECT id, version FROM app.menu_categories WHERE parent_id = $1 AND status = 'active'",
      [root.id],
    );
    for (const c of rows) {
      const items = await q<{ id: string; version: number }>(
        "SELECT id, version FROM app.menu_items WHERE category_id = $1 AND status = 'active'",
        [c.id],
      );
      for (const i of items) await menus.archiveItem(t.actor, i.id, { expectedVersion: i.version });
      await menus.archiveCategory(t.actor, c.id, {
        expectedVersion: await version('menu_categories', c.id),
      });
    }
    await menus.archiveCategory(t.actor, root.id, {
      expectedVersion: await version('menu_categories', root.id),
    });
    await refused(
      menus.restoreCategory(t.actor, lone.id, { expectedVersion: 2 }),
      'archived_parent',
    );
  });

  it(`caps active categories at ${String(MENU_CAPS.categoriesPerMenu)} per menu, both levels counted`, async () => {
    const t = await tenant();
    const { menu, root } = await tree(t); // two categories already
    await q(
      `INSERT INTO app.menu_categories (tenant_id, menu_id, position)
       SELECT $1, $2, g FROM generate_series(1, $3) AS g`,
      [t.tenantId, menu.id, MENU_CAPS.categoriesPerMenu - 3],
    );
    const last = await menus.createCategory(t.actor, menu.id, {
      parentId: root.id,
      text: name('Last'),
    });
    await refused(menus.createCategory(t.actor, menu.id, { text: name('Over') }), 'limit_reached');
    await refused(
      menus.createCategory(t.actor, menu.id, { parentId: root.id, text: name('Over') }),
      'limit_reached',
    );
    await menus.archiveCategory(t.actor, last.id, { expectedVersion: 1 });
    await expect(
      menus.createCategory(t.actor, menu.id, { text: name('Fits') }),
    ).resolves.toBeDefined();
  });

  it('reorders top-level and second-level categories separately', async () => {
    const t = await tenant();
    const { menu, root, child } = await tree(t);
    const second = await menus.createCategory(t.actor, menu.id, {
      parentId: root.id,
      text: name('B'),
    });
    await menus.reorderCategories(t.actor, menu.id, root.id, {
      order: [
        { id: second.id, expectedVersion: 1 },
        { id: child.id, expectedVersion: 1 },
      ],
    });
    expect(await positions('menu_categories', 'parent_id', root.id)).toEqual([0, 1]);
    await refused(
      menus.reorderCategories(t.actor, menu.id, null, {
        order: [{ id: child.id, expectedVersion: 2 }],
      }),
      'position_conflict',
    );
    await menus.reorderCategories(t.actor, menu.id, null, {
      order: [{ id: root.id, expectedVersion: 1 }],
    });
  });
});

describe('items: money, media and alt text, moves, availability, caps (D-405, D-407, D-412)', () => {
  it('HUF prices are whole forints; EUR any cent; no currency refused', async () => {
    const h = await tenant('HUF');
    const menu = await menus.createMenu(h.actor, { text: name('M') });
    const cat = await menus.createCategory(h.actor, menu.id, { text: name('C') });
    const item = (price: unknown) =>
      menus.createItem(h.actor, cat.id, { text: name('I'), price, availability: 'available' });
    await refused(item(fixed(249_050)), 'currency_precision');
    await expect(item(fixed(249_000))).resolves.toBeDefined();
    const n = await tenant(null);
    const nm = await menus.createMenu(n.actor, { text: name('M') });
    const nc = await menus.createCategory(n.actor, nm.id, { text: name('C') });
    await refused(
      menus.createItem(n.actor, nc.id, {
        text: name('I'),
        price: fixed(500),
        availability: 'available',
      }),
      'currency_not_set',
    );
    await expect(
      menus.createItem(n.actor, nc.id, {
        text: name('I'),
        price: { presentation: 'price_on_request' },
        availability: 'available',
      }),
    ).resolves.toBeDefined();
  });

  it('media needs alt text on every text record; clearing it is refused; removing media lifts it', async () => {
    const t = await tenant();
    const { child } = await tree(t);
    const base = { price: fixed(500), availability: 'available', mediaRef: 'img:1' };
    await refused(
      menus.createItem(t.actor, child.id, { ...base, text: name('No alt') }),
      'alt_text_required',
    );
    const withAlt = await menus.createItem(t.actor, child.id, {
      ...base,
      text: { ...name('Soup'), altText: 'A bowl of soup' },
    });
    // A second locale without alt text, or clearing it, while media is attached: refused.
    await refused(
      menus.saveItemText(t.actor, withAlt.id, { expectedVersion: 1, text: name('Leves', 'hu') }),
      'alt_text_required',
    );
    await refused(
      menus.saveItemText(t.actor, withAlt.id, { expectedVersion: 1, text: name('Soup') }),
      'alt_text_required',
    );
    // Remove the media: the requirement goes with it.
    await menus.updateItem(t.actor, withAlt.id, { expectedVersion: 1, mediaRef: null });
    await menus.saveItemText(t.actor, withAlt.id, {
      expectedVersion: 2,
      text: name('Leves', 'hu'),
    });
    // Attaching media again needs alt text on both records.
    await refused(
      menus.updateItem(t.actor, withAlt.id, { expectedVersion: 3, mediaRef: 'img:2' }),
      'alt_text_required',
    );
    await menus.saveItemText(t.actor, withAlt.id, {
      expectedVersion: 3,
      text: { ...name('Leves', 'hu'), altText: 'Egy tál leves' },
    });
    await expect(
      menus.updateItem(t.actor, withAlt.id, { expectedVersion: 4, mediaRef: 'img:2' }),
    ).resolves.toEqual({ id: withAlt.id, version: 5 });
  });

  it('restore revalidates the media and alt-text rule', async () => {
    const t = await tenant();
    const { child } = await tree(t);
    const item = await menus.createItem(t.actor, child.id, {
      text: { ...name('Soup'), altText: 'Soup' },
      price: fixed(500),
      availability: 'available',
      mediaRef: 'img:1',
    });
    await menus.archiveItem(t.actor, item.id, { expectedVersion: 1 });
    // A text record without alt text, written outside the service (it cannot be written through it).
    await q(
      `INSERT INTO app.item_texts (tenant_id, item_id, locale, state, name) VALUES ($1, $2, 'hu', 'draft', 'Leves')`,
      [t.tenantId, item.id],
    );
    await refused(menus.restoreItem(t.actor, item.id, { expectedVersion: 2 }), 'alt_text_required');
  });

  it('moves an item: appended in the target, gap closed in the source; refuses an archived or full target', async () => {
    const t = await tenant();
    const { menu, root, child, item } = await tree(t);
    const second = await menus.createItem(t.actor, child.id, {
      text: name('Second'),
      price: fixed(100),
      availability: 'available',
    });
    await menus.createItem(t.actor, root.id, {
      text: name('In root'),
      price: fixed(100),
      availability: 'available',
    });
    await menus.updateItem(t.actor, item.id, { expectedVersion: 1, categoryId: root.id });
    expect(await positions('menu_items', 'category_id', root.id)).toEqual([0, 1]);
    expect(await positions('menu_items', 'category_id', child.id)).toEqual([0]);
    expect(await version('menu_items', second.id)).toBe(2); // moved up by the compaction

    const archived = await menus.createCategory(t.actor, menu.id, { text: name('Old') });
    await menus.archiveCategory(t.actor, archived.id, { expectedVersion: 1 });
    await refused(
      menus.updateItem(t.actor, item.id, { expectedVersion: 2, categoryId: archived.id }),
      'archived_parent',
    );

    const full = await menus.createCategory(t.actor, menu.id, { text: name('Full') });
    await q(
      `INSERT INTO app.menu_items (tenant_id, category_id, price_presentation, position)
       SELECT $1, $2, 'price_on_request', g FROM generate_series(0, $3) AS g`,
      [t.tenantId, full.id, MENU_CAPS.itemsPerCategory - 1],
    );
    await refused(
      menus.updateItem(t.actor, item.id, { expectedVersion: 2, categoryId: full.id }),
      'limit_reached',
    );
    await refused(
      menus.createItem(t.actor, full.id, {
        text: name('Over'),
        price: fixed(1),
        availability: 'available',
      }),
      'limit_reached',
    );
    expect(await positions('menu_items', 'category_id', root.id)).toEqual([0, 1]); // nothing half-moved
  });

  it('updates price, flags and availability with optimistic concurrency', async () => {
    const t = await tenant();
    const { item } = await tree(t);
    await menus.updateItem(t.actor, item.id, {
      expectedVersion: 1,
      price: { presentation: 'from', amountMinor: 990 },
      flags: { featured: true, new: false, seasonal: true },
    });
    await refused(
      menus.setItemAvailability(t.actor, item.id, {
        expectedVersion: 1,
        availability: 'unavailable',
      }),
      'version_conflict',
    );
    await menus.setItemAvailability(t.actor, item.id, {
      expectedVersion: 2,
      availability: 'unavailable',
    });
    const row = (
      await q(
        'SELECT price_presentation, price_minor, is_featured, is_seasonal, availability, version FROM app.menu_items WHERE id = $1',
        [item.id],
      )
    )[0];
    expect(row).toEqual({
      price_presentation: 'from',
      price_minor: '990',
      is_featured: true,
      is_seasonal: true,
      availability: 'unavailable',
      version: 3,
    });
  });

  it(`caps items at ${String(MENU_CAPS.itemsPerCategory)} per category`, async () => {
    const t = await tenant();
    const { child } = await tree(t); // one item
    await q(
      `INSERT INTO app.menu_items (tenant_id, category_id, price_presentation, position)
       SELECT $1, $2, 'price_on_request', g FROM generate_series(1, $3) AS g`,
      [t.tenantId, child.id, MENU_CAPS.itemsPerCategory - 2],
    );
    const last = await menus.createItem(t.actor, child.id, {
      text: name('Last'),
      price: fixed(1),
      availability: 'available',
    });
    await refused(
      menus.createItem(t.actor, child.id, {
        text: name('Over'),
        price: fixed(1),
        availability: 'available',
      }),
      'limit_reached',
    );
    await menus.archiveItem(t.actor, last.id, { expectedVersion: 1 });
    await menus.createItem(t.actor, child.id, {
      text: name('Fits'),
      price: fixed(1),
      availability: 'available',
    });
    await refused(menus.restoreItem(t.actor, last.id, { expectedVersion: 2 }), 'limit_reached');
  });
});

describe('modifier groups and options (D-408, D-424)', () => {
  const opt = (n: string, delta = 0) => ({
    text: name(n),
    priceDeltaMinor: delta,
    availability: 'available',
  });

  it('creates a group with its options in one transaction, one activity record each', async () => {
    const t = await tenant();
    const { item } = await tree(t);
    const g = await menus.createModifierGroup(t.actor, item.id, {
      text: name('Size'),
      required: true,
      minSelect: 1,
      maxSelect: 2,
      options: [opt('S'), opt('M', 100), opt('L', -50)],
    });
    expect(g.options).toHaveLength(3);
    expect((await actions(t)).slice(-4)).toEqual([
      'modifier_group.created',
      'modifier_option.created',
      'modifier_option.created',
      'modifier_option.created',
    ]);
    expect(await positions('modifier_options', 'group_id', g.id)).toEqual([0, 1, 2]);
  });

  it('max_select never exceeds the active options of an active group', async () => {
    const t = await tenant();
    const { item } = await tree(t);
    await refused(
      menus.createModifierGroup(t.actor, item.id, {
        text: name('X'),
        required: false,
        minSelect: 0,
        maxSelect: 3,
        options: [opt('a'), opt('b')],
      }),
      'invalid_selection_rules',
    );
    const g = await menus.createModifierGroup(t.actor, item.id, {
      text: name('Size'),
      required: true,
      minSelect: 1,
      maxSelect: 2,
      options: [opt('S'), opt('M')],
    });
    await refused(
      menus.updateModifierGroup(t.actor, g.id, { expectedVersion: 1, maxSelect: 3 }),
      'invalid_selection_rules',
    );
    await refused(
      menus.updateModifierGroup(t.actor, g.id, { expectedVersion: 1, minSelect: 0 }),
      'invalid_selection_rules',
    );
    const [s] = g.options;
    await refused(
      menus.archiveModifierOption(t.actor, s, { expectedVersion: 1 }),
      'invalid_selection_rules',
    );
    await menus.createModifierOption(t.actor, g.id, opt('L'));
    await expect(
      menus.archiveModifierOption(t.actor, s as string, { expectedVersion: 1 }),
    ).resolves.toBeDefined();
  });

  it('a required group is archived by the explicit procedure: relax, archive options, archive group', async () => {
    const t = await tenant();
    const { item } = await tree(t);
    const g = await menus.createModifierGroup(t.actor, item.id, {
      text: name('Sauce'),
      required: true,
      minSelect: 1,
      maxSelect: 1,
      options: [opt('Red')],
    });
    const [red] = g.options as [string];
    await refused(
      menus.archiveModifierGroup(t.actor, g.id, { expectedVersion: 1 }),
      'active_children',
    );
    await refused(
      menus.archiveModifierOption(t.actor, red, { expectedVersion: 1 }),
      'invalid_selection_rules',
    );
    await refused(menus.archiveItem(t.actor, item.id, { expectedVersion: 1 }), 'active_children');
    await menus.updateModifierGroup(t.actor, g.id, {
      expectedVersion: 1,
      required: false,
      minSelect: 0,
      maxSelect: 0,
    });
    await menus.archiveModifierOption(t.actor, red, { expectedVersion: 1 });
    await menus.archiveModifierGroup(t.actor, g.id, { expectedVersion: 2 });
    // Restore in reverse: an archived group may be edited, then restored, then its options.
    await refused(
      menus.restoreModifierOption(t.actor, red, { expectedVersion: 2 }),
      'archived_parent',
    );
    await menus.restoreModifierGroup(t.actor, g.id, { expectedVersion: 3 });
    await menus.restoreModifierOption(t.actor, red, { expectedVersion: 2 });
    await menus.updateModifierGroup(t.actor, g.id, {
      expectedVersion: 4,
      required: true,
      minSelect: 1,
      maxSelect: 1,
    });
  });

  it('restoring a group whose max_select exceeds its active options is refused', async () => {
    const t = await tenant();
    const { item } = await tree(t);
    const g = await menus.createModifierGroup(t.actor, item.id, {
      text: name('Extras'),
      required: false,
      minSelect: 0,
      maxSelect: 1,
      options: [opt('Cheese')],
    });
    await menus.updateModifierGroup(t.actor, g.id, { expectedVersion: 1, maxSelect: 0 });
    await menus.archiveModifierOption(t.actor, g.options[0], { expectedVersion: 1 });
    await menus.archiveModifierGroup(t.actor, g.id, { expectedVersion: 2 });
    await menus.updateModifierGroup(t.actor, g.id, { expectedVersion: 3, maxSelect: 1 }); // archived: allowed
    await refused(
      menus.restoreModifierGroup(t.actor, g.id, { expectedVersion: 4 }),
      'invalid_selection_rules',
    );
  });

  it(`caps groups at ${String(MENU_CAPS.groupsPerItem)} per item and options at ${String(MENU_CAPS.optionsPerGroup)} per group`, async () => {
    const t = await tenant();
    const { item } = await tree(t);
    const groups = [];
    for (let i = 0; i < MENU_CAPS.groupsPerItem; i += 1) {
      groups.push(
        await menus.createModifierGroup(t.actor, item.id, {
          text: name(`G${String(i)}`),
          required: false,
          minSelect: 0,
          maxSelect: 1,
          options: [opt('o')],
        }),
      );
    }
    await refused(
      menus.createModifierGroup(t.actor, item.id, {
        text: name('Over'),
        required: false,
        minSelect: 0,
        maxSelect: 1,
        options: [opt('o')],
      }),
      'limit_reached',
    );
    const big = await menus.createModifierGroup(t.actor, (await tree(t)).item.id, {
      text: name('Big'),
      required: false,
      minSelect: 0,
      maxSelect: 1,
      options: Array.from({ length: MENU_CAPS.optionsPerGroup }, (_, i) => opt(`o${String(i)}`)),
    });
    await refused(menus.createModifierOption(t.actor, big.id, opt('Over')), 'limit_reached');
    await menus.archiveModifierOption(t.actor, big.options[0], { expectedVersion: 1 });
    await menus.createModifierOption(t.actor, big.id, opt('Fits'));
    await refused(
      menus.restoreModifierOption(t.actor, big.options[0], { expectedVersion: 2 }),
      'limit_reached',
    );
    expect(groups).toHaveLength(MENU_CAPS.groupsPerItem);
  });

  it('options: negative deltas, HUF precision, archived parent, update and reorder', async () => {
    const h = await tenant('HUF');
    const menu = await menus.createMenu(h.actor, { text: name('M') });
    const cat = await menus.createCategory(h.actor, menu.id, { text: name('C') });
    const item = await menus.createItem(h.actor, cat.id, {
      text: name('I'),
      price: fixed(149_000),
      availability: 'available',
    });
    await refused(
      menus.createModifierGroup(h.actor, item.id, {
        text: name('G'),
        required: false,
        minSelect: 0,
        maxSelect: 1,
        options: [opt('a', 150)],
      }),
      'currency_precision',
    );
    const g = await menus.createModifierGroup(h.actor, item.id, {
      text: name('G'),
      required: false,
      minSelect: 0,
      maxSelect: 1,
      options: [opt('a', -500), opt('b', 1000)],
    });
    const [a, b] = g.options as [string, string];
    await refused(
      menus.updateModifierOption(h.actor, a, { expectedVersion: 1, priceDeltaMinor: 99 }),
      'currency_precision',
    );
    await menus.updateModifierOption(h.actor, a, {
      expectedVersion: 1,
      availability: 'unavailable',
    });
    await menus.reorderModifierOptions(h.actor, g.id, {
      order: [
        { id: b, expectedVersion: 1 },
        { id: a, expectedVersion: 2 },
      ],
    });
    expect(await positions('modifier_options', 'group_id', g.id)).toEqual([0, 1]);
  });
});

describe('allergens: owner confirmation with provenance, history by the database (D-410, D-426)', () => {
  it('records the confirmer from the session; history is written once per confirmation by the trigger', async () => {
    const t = await tenant();
    const { item } = await tree(t);
    await menus.confirmAllergen(t.actor, item.id, 'milk', {
      state: 'contains',
      expectedVersion: null,
    });
    await refused(
      menus.confirmAllergen(t.actor, item.id, 'milk', { state: 'contains', expectedVersion: null }),
      'version_conflict',
    );
    await refused(
      menus.confirmAllergen(t.actor, item.id, 'milk', { state: 'unknown', expectedVersion: 5 }),
      'version_conflict',
    );
    await refused(
      menus.confirmAllergen(t.actor, item.id, 'eggs', { state: 'contains', expectedVersion: 1 }),
      'version_conflict',
    );
    await menus.confirmAllergen(t.actor, item.id, 'milk', {
      state: 'confirmed_absent',
      expectedVersion: 1,
    });
    await refused(
      menus.confirmAllergen(t.actor, item.id, 'garlic', {
        state: 'contains',
        expectedVersion: null,
      }),
      'invalid_request',
    );
    await refused(
      menus.confirmAllergen(t.actor, item.id, 'milk', {
        state: 'contains',
        expectedVersion: 2,
        confirmedBy: randomUUID(),
      }),
      'invalid_request',
    );
    const history = await q<{
      previous_state: string | null;
      new_state: string;
      confirmed_by: string;
    }>(
      'SELECT previous_state, new_state, confirmed_by FROM app.item_allergen_history WHERE item_id = $1 ORDER BY id',
      [item.id],
    );
    expect(history).toEqual([
      { previous_state: null, new_state: 'contains', confirmed_by: t.accountId },
      { previous_state: 'contains', new_state: 'confirmed_absent', confirmed_by: t.accountId },
    ]);
    expect((await actions(t)).filter((a) => a === 'allergen.confirmed')).toHaveLength(2);
    const [fact] = (
      await menus.getMenuTree(t.actor, (await menus.listMenus(t.actor))[0]?.id)
    ).categories
      .flatMap((c) => c.items)
      .flatMap((i) => i.allergens);
    expect(fact).toMatchObject({
      allergen: 'milk',
      state: 'confirmed_absent',
      confirmedBy: t.accountId,
      version: 2,
    });
  });
});

describe('rollback and activity: all or nothing (D-416, D-427)', () => {
  it('a refused operation leaves no change and no activity record', async () => {
    const t = await tenant();
    const { menu, item } = await tree(t);
    const before = await actions(t);
    const versions = [await version('menus', menu.id), await version('menu_items', item.id)];
    await refused(menus.archiveMenu(t.actor, menu.id, { expectedVersion: 1 }), 'active_children');
    await refused(
      menus.updateItem(t.actor, item.id, {
        expectedVersion: 9,
        flags: { featured: true, new: true, seasonal: true },
      }),
      'version_conflict',
    );
    await refused(
      menus.updateSettings(t.actor, { expectedVersion: 1, currency: 'HUF' }),
      'currency_locked',
    );
    expect(await actions(t)).toEqual(before);
    expect([await version('menus', menu.id), await version('menu_items', item.id)]).toEqual(
      versions,
    );
  });

  it('a failure after earlier statements of the same operation rolls them back', async () => {
    // Creating a group whose second option fails the HUF precision trigger: the group, its text,
    // the first option and all activity records must disappear together.
    const h = await tenant('HUF');
    const menu = await menus.createMenu(h.actor, { text: name('M') });
    const cat = await menus.createCategory(h.actor, menu.id, { text: name('C') });
    const item = await menus.createItem(h.actor, cat.id, {
      text: name('I'),
      price: fixed(100_000),
      availability: 'available',
    });
    const before = await actions(h);
    await refused(
      menus.createModifierGroup(h.actor, item.id, {
        text: name('G'),
        required: false,
        minSelect: 0,
        maxSelect: 1,
        options: [
          { text: name('ok'), priceDeltaMinor: 100, availability: 'available' },
          { text: name('bad'), priceDeltaMinor: 150, availability: 'available' },
        ],
      }),
      'currency_precision',
    );
    expect(await actions(h)).toEqual(before);
    expect(await q('SELECT 1 FROM app.modifier_groups WHERE item_id = $1', [item.id])).toEqual([]);
    expect(
      await q('SELECT 1 FROM app.modifier_options WHERE tenant_id = $1', [h.tenantId]),
    ).toEqual([]);
  });

  it('every successful operation records exactly its action', async () => {
    const t = await tenant();
    const { menu, root, child, item } = await tree(t);
    await menus.saveCategoryText(t.actor, root.id, {
      expectedVersion: 1,
      text: name('Főételek', 'hu'),
    });
    await menus.reorderItems(t.actor, child.id, { order: [{ id: item.id, expectedVersion: 1 }] });
    await menus.reorderMenus(t.actor, { order: [{ id: menu.id, expectedVersion: 1 }] });
    const rows = await q<{
      action: string;
      entity_type: string;
      entity_id: string;
      actor: string;
      outcome: string;
    }>(
      `SELECT action, entity_type, entity_id, actor_account_id AS actor, outcome FROM app.menu_activity
       WHERE tenant_id = $1 ORDER BY id`,
      [t.tenantId],
    );
    expect(rows.map((r) => [r.action, r.entity_type, r.entity_id])).toEqual([
      ['settings.created', 'menu_settings', t.tenantId],
      ['menu.created', 'menu', menu.id],
      ['category.created', 'category', root.id],
      ['category.created', 'category', child.id],
      ['item.created', 'item', item.id],
      ['category.text_saved', 'category', root.id],
      ['items.reordered', 'category', child.id],
      ['menus.reordered', 'menu_settings', t.tenantId],
    ]);
    expect(rows.every((r) => r.actor === t.accountId && r.outcome === 'succeeded')).toBe(true);
  });
});

describe('reads: settings, menu list and menu tree (tenant-scoped)', () => {
  it('returns the tree in deterministic order with texts, allergens, groups and options', async () => {
    const t = await tenant();
    const { menu, root, child, item } = await tree(t);
    await menus.saveItemText(t.actor, item.id, {
      expectedVersion: 1,
      text: { locale: 'hu', state: 'draft', name: 'Karbonára', shortDescription: 'Tészta' },
    });
    const g = await menus.createModifierGroup(t.actor, item.id, {
      text: name('Size'),
      required: false,
      minSelect: 0,
      maxSelect: 1,
      options: [{ text: name('L'), priceDeltaMinor: 200, availability: 'available' }],
    });
    const view = await menus.getMenuTree(t.actor, menu.id);
    expect(view.categories.map((c) => [c.id, c.parentId])).toEqual([
      [root.id, null],
      [child.id, root.id],
    ]);
    const [it1] = view.categories[1]?.items ?? [];
    expect(it1).toMatchObject({
      id: item.id,
      pricePresentation: 'fixed',
      priceMinor: 1490,
      version: 2,
      texts: [
        { locale: 'en', name: 'Carbonara', altText: null },
        { locale: 'hu', name: 'Karbonára', shortDescription: 'Tészta' },
      ],
    });
    expect(it1?.modifierGroups[0]).toMatchObject({
      id: g.id,
      maxSelect: 1,
      options: [{ priceDeltaMinor: 200, texts: [{ name: 'L' }] }],
    });
  });
});
