// Coherent publication reader and validation service (Phase 8a.2.2; P-11; G-414). Real
// PostgreSQL, the restricted runtime role through withTenant(); the cluster superuser only seeds
// and inspects. Read only: nothing here publishes (8a.2.3).
import { createHash, randomUUID } from 'node:crypto';

import { publicationValidationSchema } from '@platform/contracts';
import type { KyselyPlugin } from 'kysely';
import { sql } from 'kysely';
import { afterAll, beforeAll, describe, expect, inject, it } from 'vitest';

import { adminQuery, seedAccount, seedTenant } from '../../../test/db/fixtures.js';
import { createDatabase, toTenantId, withTenant } from '../../infrastructure/database/database.js';
import type { Db } from '../../infrastructure/database/database.js';
import { TenancyService } from '../tenancy/index.js';
import { MenuService } from './menu.service.js';
import type { MenuActor, MenuTree } from './menu.service.js';
import { evaluatePublication } from './publication-policy.js';
import type { PublicationInput } from './publication-policy.js';
import { derivePublicationProvenance } from './publication-provenance.js';
import { factKey, readPublicationState } from './publication-reader.js';

const { adminUrl, runtimeUrl } = inject('database');

let db: Db;
let menus: MenuService;

type T = { tenantId: string; accountId: string; slug: string; actor: MenuActor };

async function q<R extends Record<string, unknown>>(text: string, values: unknown[] = []) {
  return (await adminQuery<R>(adminUrl, text, values)).rows;
}

async function tenant(withSettings = true): Promise<T> {
  const t = await seedTenant(adminUrl);
  const actor = { accountId: t.accountId, tenantSlug: t.slug };
  if (withSettings) await menus.createSettings(actor, { currency: 'EUR', sourceLocale: 'en' });
  return { ...t, actor };
}

const text = (name: string, locale: 'en' | 'hu' = 'en', state = 'reviewed') => ({
  locale,
  state,
  name,
});

/** The reader's view, in the tenant's context (as the publishing transaction will call it). */
const read = (t: { tenantId: string }) =>
  withTenant(db, toTenantId(t.tenantId), (trx) => readPublicationState(trx));

/** The Phase 4 multi-statement views assembled into the same policy input. */
async function viaViews(t: T): Promise<PublicationInput> {
  const settings = await menus.getSettings(t.actor);
  const trees: MenuTree[] = [];
  for (const m of await menus.listMenus(t.actor))
    trees.push(await menus.getMenuTree(t.actor, m.id));
  return { tenantActive: true, settings, menus: trees, activeFingerprint: null };
}

/** A varied tenant: two menus, nested categories, items, groups, options, texts, facts, archive. */
async function rich(t: T) {
  const dinner = await menus.createMenu(t.actor, { text: text('Dinner') });
  await menus.saveMenuText(t.actor, dinner.id, {
    expectedVersion: 1,
    text: text('Vacsora', 'hu', 'draft'),
  });
  const lunch = await menus.createMenu(t.actor, { text: text('Lunch') });
  const mains = await menus.createCategory(t.actor, dinner.id, { text: text('Mains') });
  const pasta = await menus.createCategory(t.actor, dinner.id, {
    parentId: mains.id,
    text: text('Pasta'),
  });
  const empty = await menus.createCategory(t.actor, lunch.id, { text: text('Empty') });
  const soup = await menus.createItem(t.actor, mains.id, {
    text: { ...text('Soup'), description: 'Hot "soup" ő', altText: 'A bowl' },
    price: { presentation: 'fixed', amountMinor: 1250 },
    availability: 'available',
    mediaRef: 'media:soup',
    flags: { featured: true, new: false, seasonal: false },
  });
  const carbonara = await menus.createItem(t.actor, pasta.id, {
    text: text('Carbonara'),
    price: { presentation: 'from', amountMinor: 1490 },
    availability: 'unavailable',
  });
  const extra = await menus.createItem(t.actor, pasta.id, {
    text: text('Archived'),
    price: { presentation: 'price_on_request' },
    availability: 'available',
  });
  await menus.archiveItem(t.actor, extra.id, { expectedVersion: 1 });
  const size = await menus.createModifierGroup(t.actor, carbonara.id, {
    text: text('Size'),
    required: true,
    minSelect: 1,
    maxSelect: 1,
    options: [
      { text: text('Small'), priceDeltaMinor: 0, availability: 'available' },
      { text: text('Large'), priceDeltaMinor: 300, availability: 'unavailable' },
    ],
  });
  await menus.confirmAllergen(t.actor, soup.id, 'milk', {
    state: 'contains',
    expectedVersion: null,
  });
  await menus.confirmAllergen(t.actor, soup.id, 'milk', {
    state: 'may_contain',
    expectedVersion: 1,
  });
  await menus.confirmAllergen(t.actor, carbonara.id, 'eggs', {
    state: 'contains',
    expectedVersion: null,
  });
  // A second fact on the soup, confirmed last: its history row is the soup's newest one.
  await menus.confirmAllergen(t.actor, soup.id, 'eggs', {
    state: 'confirmed_absent',
    expectedVersion: null,
  });
  // A second top-level category, so published facts sit at more than one category index.
  const desserts = await menus.createCategory(t.actor, dinner.id, { text: text('Desserts') });
  const cake = await menus.createItem(t.actor, desserts.id, {
    text: text('Cake'),
    price: { presentation: 'fixed', amountMinor: 700 },
    availability: 'available',
  });
  await menus.confirmAllergen(t.actor, cake.id, 'nuts', {
    state: 'may_contain',
    expectedVersion: null,
  });
  return { dinner, lunch, mains, pasta, empty, soup, carbonara, extra, size, desserts, cake };
}

beforeAll(() => {
  db = createDatabase({ connectionString: runtimeUrl, maxConnections: 6 });
  menus = new MenuService(db, new TenancyService(db));
});

afterAll(async () => {
  await db.destroy();
});

describe('one statement, one snapshot (P-11)', () => {
  it('reads the whole state with exactly one SQL statement', async () => {
    const t = await tenant();
    await rich(t);
    const statements: string[] = [];
    const counter: KyselyPlugin = {
      transformQuery: (args) => {
        statements.push(args.queryId.queryId);
        return args.node;
      },
      transformResult: (args) => Promise.resolve(args.result),
    };
    const counting = db.withPlugin(counter);
    await withTenant(counting, toTenantId(t.tenantId), async (trx) => {
      statements.length = 0; // withTenant's own set_config is not part of the read
      await readPublicationState(trx);
    });
    expect(statements).toHaveLength(1);
  });

  it('never observes a half-applied change made concurrently (coherence)', async () => {
    const t = await tenant();
    const { soup } = await rich(t);
    // Invariant kept by every writer transaction: the item's price equals the number in its name.
    const control = { stop: false };
    const writer = (async () => {
      for (let k = 1; !control.stop && k < 400; k += 1) {
        await withTenant(db, toTenantId(t.tenantId), async (trx) => {
          await sql`UPDATE app.menu_items SET price_minor = ${k * 100}, version = version + 1
                    WHERE id = ${soup.id}::uuid`.execute(trx);
          await sql`SELECT pg_sleep(0.002)`.execute(trx);
          await sql`UPDATE app.item_texts SET name = ${`Soup ${String(k * 100)}`}
                    WHERE item_id = ${soup.id}::uuid AND locale = 'en'`.execute(trx);
        });
      }
    })();
    let reads = 0;
    const seen = new Set<number | null | undefined>();
    try {
      for (; reads < 60; reads += 1) {
        const { input } = await read(t);
        const item = input.menus
          .flatMap((m) => m.categories)
          .flatMap((c) => c.items)
          .find((i) => i.id === soup.id);
        const name = item?.texts.find((x) => x.locale === 'en')?.name;
        seen.add(item?.priceMinor);
        if (name !== 'Soup') expect(name).toBe(`Soup ${String(item?.priceMinor)}`);
      }
    } finally {
      control.stop = true;
      await writer;
    }
    expect(reads).toBe(60);
    // The reads really overlapped the writer: several committed states were observed.
    expect(seen.size).toBeGreaterThan(3);
  });
});

describe('representation (equal to the Phase 4 views on settled data)', () => {
  it('returns exactly the trees, settings and texts the M4.3 views return', async () => {
    const t = await tenant();
    await rich(t);
    const { input } = await read(t);
    const views = await viaViews(t);
    expect(input.settings).toEqual(views.settings);
    expect(input.menus).toEqual(views.menus);
    expect(input.tenantActive).toBe(true);
    expect(input.activeFingerprint).toBeNull();
  });

  it('gives the policy the same findings, bytes and fingerprint as the views', async () => {
    const t = await tenant();
    await rich(t);
    const fromReader = evaluatePublication((await read(t)).input);
    const fromViews = evaluatePublication(await viaViews(t));
    expect(fromReader.validation).toEqual(fromViews.validation);
    expect(fromReader.serialized).toBe(fromViews.serialized);
    expect(publicationValidationSchema.safeParse(fromReader.validation).success).toBe(true);
    // The rich fixture exercises the policy: archived, unavailable, draft, missing translations.
    const codes = fromReader.validation.findings.map((f) => f.code);
    for (const code of [
      'archived_excluded',
      'item_unavailable',
      'text_not_reviewed',
      'translation_missing',
      'empty_category',
      'empty_menu',
    ]) {
      expect(codes).toContain(code);
    }
  });

  it('keeps every level: nested categories, items, groups, options, facts, nulls', async () => {
    const t = await tenant();
    const r = await rich(t);
    const { input } = await read(t);
    const dinner = input.menus.find((m) => m.id === r.dinner.id);
    const pasta = dinner?.categories.find((c) => c.id === r.pasta.id);
    expect(pasta?.parentId).toBe(r.mains.id);
    expect(pasta?.items.map((i) => [i.id, i.status])).toEqual([
      [r.carbonara.id, 'active'],
      [r.extra.id, 'archived'],
    ]);
    const carbonara = pasta?.items[0];
    expect(
      carbonara?.modifierGroups[0]?.options.map((o) => [o.priceDeltaMinor, o.availability]),
    ).toEqual([
      [0, 'available'],
      [300, 'unavailable'],
    ]);
    expect(pasta?.items[1]?.priceMinor).toBeNull();
    expect(carbonara?.mediaRef).toBeNull();
    const lunch = input.menus.find((m) => m.id === r.lunch.id);
    expect(lunch?.categories[0]?.items).toEqual([]);
    expect(dinner?.texts.map((x) => [x.locale, x.state])).toEqual([
      ['en', 'reviewed'],
      ['hu', 'draft'],
    ]);
  });

  it('follows owner order after a reorder, not creation order', async () => {
    const t = await tenant();
    const a = await menus.createMenu(t.actor, { text: text('A') });
    const c = await menus.createCategory(t.actor, a.id, { text: text('C') });
    const first = await menus.createItem(t.actor, c.id, {
      text: text('1'),
      price: { presentation: 'price_on_request' },
      availability: 'available',
    });
    const second = await menus.createItem(t.actor, c.id, {
      text: text('2'),
      price: { presentation: 'price_on_request' },
      availability: 'available',
    });
    await menus.reorderItems(t.actor, c.id, {
      order: [
        { id: second.id, expectedVersion: 1 },
        { id: first.id, expectedVersion: 1 },
      ],
    });
    const { input } = await read(t);
    expect(input.menus[0]?.categories[0]?.items.map((i) => i.id)).toEqual([second.id, first.id]);
    expect(input.menus).toEqual((await viaViews(t)).menus);
  });

  it('reads a tenant without settings or menus', async () => {
    const t = await tenant(false);
    const { input, allergenSources } = await read(t);
    expect(input).toEqual({
      tenantActive: true,
      settings: undefined,
      menus: [],
      activeFingerprint: null,
    });
    expect(allergenSources.size).toBe(0);
  });

  it('reads the fingerprint of the highest committed publication, nothing else of it', async () => {
    const t = await tenant();
    const insert = async (sequence: number, body: string) => {
      const snapshot = Buffer.from(body);
      const fingerprint = createHash('sha256').update(snapshot).digest('hex');
      await withTenant(db, toTenantId(t.tenantId), (trx) =>
        sql`INSERT INTO app.menu_publications (tenant_id, id, sequence, fingerprint, schema_version,
              snapshot, serialized_bytes, active_items, actor_account_id)
            VALUES (${t.tenantId}, ${randomUUID()}, ${sequence}, ${fingerprint}, 1, ${snapshot},
                    ${snapshot.length}, 0, ${t.accountId})`.execute(trx),
      );
      return fingerprint;
    };
    await insert(2, '{"b":2}');
    const latest = await insert(3, '{"c":3}');
    await insert(1, '{"a":1}');
    expect((await read(t)).input.activeFingerprint).toBe(latest);
  });
});

describe('allergen facts and provenance inputs (G-414)', () => {
  it('pairs every fact with its latest history row, at database precision', async () => {
    const t = await tenant();
    const r = await rich(t);
    const { allergenSources } = await read(t);
    const rows = await q<{
      item: string;
      allergen: string;
      id: string;
      state: string;
      by: string;
      at: string;
    }>(
      `SELECT DISTINCT ON (item_id, allergen) item_id AS item, allergen, id::text AS id,
              new_state AS state, confirmed_by AS by,
              to_char(confirmed_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS at
       FROM app.item_allergen_history WHERE tenant_id = $1 ORDER BY item_id, allergen, id DESC`,
      [t.tenantId],
    );
    expect(allergenSources.size).toBe(rows.length);
    for (const row of rows) {
      expect(allergenSources.get(factKey(row.item, row.allergen))).toEqual({
        state: row.state,
        confirmedBy: row.by,
        confirmedAt: row.at,
        history: { historyId: row.id, state: row.state, confirmedBy: row.by, confirmedAt: row.at },
      });
    }
    // The soup's milk fact was confirmed twice: the latest (may_contain) is the one paired.
    expect(allergenSources.get(factKey(r.soup.id, 'milk'))?.state).toBe('may_contain');
  });

  it('derives complete, consistent provenance for every published fact (no insert)', async () => {
    const t = await tenant();
    const r = await rich(t);
    const { state, evaluation } = await menus.evaluatePublicationState(t.actor);
    const result = derivePublicationProvenance(evaluation, state.allergenSources);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    // Snapshot order: Mains' own items, then its subcategory Pasta, then the next top category.
    expect(
      result.rows.map((p) => [p.categoryIndex, p.subcategoryIndex, p.itemId, p.allergen, p.state]),
    ).toEqual([
      [0, null, r.soup.id, 'eggs', 'confirmed_absent'],
      [0, null, r.soup.id, 'milk', 'may_contain'],
      [0, 0, r.carbonara.id, 'eggs', 'contains'],
      [1, null, r.cake.id, 'nuts', 'may_contain'],
    ]);
    const latest = await q<{ id: string }>(
      `SELECT max(id)::text AS id FROM app.item_allergen_history
       WHERE tenant_id = $1 AND item_id = $2 AND allergen = 'milk'`,
      [t.tenantId, r.soup.id],
    );
    expect(result.rows[1]?.historyId).toBe(latest[0]?.id);
    expect(
      await q('SELECT 1 FROM app.menu_publication_allergen_provenance WHERE tenant_id = $1', [
        t.tenantId,
      ]),
    ).toEqual([]);
  });
});

describe('tenant isolation', () => {
  it('reads nothing of another tenant, even an item with the same id', async () => {
    const a = await tenant();
    const ra = await rich(a);
    const b = await tenant();
    // Tenant B gets a menu tree whose item reuses A's item id (ids are unique per tenant only).
    await withTenant(db, toTenantId(b.tenantId), async (trx) => {
      const m = randomUUID();
      const c = randomUUID();
      await sql`INSERT INTO app.menus (tenant_id, id, position) VALUES (${b.tenantId}, ${m}, 0)`.execute(
        trx,
      );
      await sql`INSERT INTO app.menu_categories (tenant_id, id, menu_id, position) VALUES (${b.tenantId}, ${c}, ${m}, 0)`.execute(
        trx,
      );
      await sql`INSERT INTO app.menu_items (tenant_id, id, category_id, price_presentation, position)
                VALUES (${b.tenantId}, ${ra.soup.id}, ${c}, 'price_on_request', 0)`.execute(trx);
      await sql`INSERT INTO app.item_texts (tenant_id, item_id, locale, state, name)
                VALUES (${b.tenantId}, ${ra.soup.id}, 'en', 'reviewed', 'B soup')`.execute(trx);
    });
    const { input, allergenSources } = await read(b);
    const json = JSON.stringify(input.menus);
    expect(json).not.toContain(ra.dinner.id);
    expect(json).not.toContain('Hot');
    const twin = input.menus[0]?.categories[0]?.items[0];
    expect(twin?.texts.map((x) => x.name)).toEqual(['B soup']);
    expect(twin?.allergens).toEqual([]);
    expect(allergenSources.size).toBe(0);
    expect(input.menus).toHaveLength(1);
  });

  it('reads nothing in the context of an unknown tenant', async () => {
    const { input, allergenSources } = await read({ tenantId: randomUUID() });
    expect(input).toEqual({
      tenantActive: false,
      settings: undefined,
      menus: [],
      activeFingerprint: null,
    });
    expect(allergenSources.size).toBe(0);
  });

  it('reports a suspended tenant as not active', async () => {
    const t = await tenant();
    await q("UPDATE app.tenants SET status = 'suspended' WHERE id = $1", [t.tenantId]);
    expect((await read(t)).input.tenantActive).toBe(false);
  });
});

describe('validation service (MenuService.validatePublication)', () => {
  it('returns the strict validation contract of the coherent state, deterministically', async () => {
    const t = await tenant();
    await rich(t);
    const first = await menus.validatePublication(t.actor);
    const second = await menus.validatePublication(t.actor);
    expect(publicationValidationSchema.parse(first)).toEqual(first);
    expect(second).toEqual(first);
    expect(first).toEqual(evaluatePublication((await read(t)).input).validation);
  });

  it('changes the fingerprint with published content, not with a draft-irrelevant record version', async () => {
    const t = await tenant();
    const r = await rich(t);
    const before = (await menus.validatePublication(t.actor)).fingerprint;
    // A version bump alone (no content change) leaves the fingerprint as it is.
    await withTenant(db, toTenantId(t.tenantId), (trx) =>
      sql`UPDATE app.menus SET version = version + 1 WHERE id = ${r.dinner.id}::uuid`.execute(trx),
    );
    expect((await menus.validatePublication(t.actor)).fingerprint).toBe(before);
    await menus.setItemAvailability(t.actor, r.soup.id, {
      expectedVersion: 1,
      availability: 'unavailable',
    });
    expect((await menus.validatePublication(t.actor)).fingerprint).not.toBe(before);
  });

  it('writes nothing: no activity, no publication, no provenance', async () => {
    const t = await tenant();
    await rich(t);
    const count = async () =>
      (
        await q<{ a: number; p: number; v: number }>(
          `SELECT (SELECT count(*)::int FROM app.menu_activity WHERE tenant_id = $1) AS a,
                  (SELECT count(*)::int FROM app.menu_publications WHERE tenant_id = $1) AS p,
                  (SELECT count(*)::int FROM app.menu_publication_allergen_provenance WHERE tenant_id = $1) AS v`,
          [t.tenantId],
        )
      )[0];
    const before = await count();
    await menus.validatePublication(t.actor);
    expect(await count()).toEqual(before);
  });

  it.each([
    ['a non-member', async (t: T) => ({ ...t.actor, accountId: await seedAccount(adminUrl) })],
    [
      'an unknown tenant',
      (t: T) => Promise.resolve({ ...t.actor, tenantSlug: 'no-such-tenant-y' }),
    ],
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
  ])('refuses %s as not found', async (_label, make) => {
    const t = await tenant();
    await rich(t);
    await expect(menus.validatePublication(await make(t))).rejects.toMatchObject({
      name: 'MenuDomainError',
      kind: 'not_found',
    });
  });
});
