// G-413.2 (Phase 8a.1 review): what the existing audit trail can and cannot establish about the
// provenance of an allergen fact that a publication snapshot carries. Evidence only: no schema,
// migration or persistence change. The snapshot is built by the 8a.1 policy from the M4.3 reads,
// as the restricted runtime role; the cluster superuser only seeds and inspects.
import { afterAll, beforeAll, describe, expect, inject, it } from 'vitest';

import { adminQuery, seedTenant } from '../../../test/db/fixtures.js';
import { createDatabase } from '../../infrastructure/database/database.js';
import type { Db } from '../../infrastructure/database/database.js';
import { TenancyService } from '../tenancy/index.js';
import { MenuService } from './menu.service.js';
import type { MenuActor } from './menu.service.js';
import { evaluatePublication } from './publication-policy.js';

const { adminUrl, runtimeUrl } = inject('database');

let db: Db;
let menus: MenuService;

async function q<R extends Record<string, unknown>>(text: string, values: unknown[] = []) {
  return (await adminQuery<R>(adminUrl, text, values)).rows;
}

const name = (n: string) => ({ locale: 'en', state: 'reviewed', name: n });

async function publishable(actor: MenuActor) {
  const settings = await menus.getSettings(actor);
  const trees = await Promise.all(
    (await menus.listMenus(actor)).map((m) => menus.getMenuTree(actor, m.id)),
  );
  return evaluatePublication({
    tenantActive: true,
    settings,
    menus: trees,
    activeFingerprint: null,
  });
}

/** A tenant with one item whose `milk` fact was confirmed twice and `eggs` once. */
async function confirmedItem() {
  const t = await seedTenant(adminUrl);
  const actor = { accountId: t.accountId, tenantSlug: t.slug };
  await menus.createSettings(actor, { currency: 'EUR', sourceLocale: 'en' });
  const menu = await menus.createMenu(actor, { text: name('Dinner') });
  const category = await menus.createCategory(actor, menu.id, { text: name('Mains') });
  const item = await menus.createItem(actor, category.id, {
    text: name('Soup'),
    price: { presentation: 'fixed', amountMinor: 900 },
    availability: 'available',
  });
  await menus.confirmAllergen(actor, item.id, 'milk', { state: 'contains', expectedVersion: null });
  await menus.confirmAllergen(actor, item.id, 'milk', {
    state: 'confirmed_absent',
    expectedVersion: 1,
  });
  await menus.confirmAllergen(actor, item.id, 'eggs', {
    state: 'may_contain',
    expectedVersion: null,
  });
  return { t, actor, item };
}

type History = {
  allergen: string;
  previous_state: string | null;
  new_state: string;
  confirmed_by: string;
  confirmed_at_ms: string;
};

const history = (tenantId: string, itemId: string) =>
  q<History>(
    `SELECT allergen, previous_state, new_state, confirmed_by,
            to_char(confirmed_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') AS confirmed_at_ms
     FROM app.item_allergen_history WHERE tenant_id = $1 AND item_id = $2 ORDER BY id`,
    [tenantId, itemId],
  );

beforeAll(() => {
  db = createDatabase({ connectionString: runtimeUrl, maxConnections: 4 });
  menus = new MenuService(db, new TenancyService(db));
});

afterAll(async () => {
  await db.destroy();
});

describe('G-413.2 — allergen confirmation provenance in the existing audit trail', () => {
  it('the snapshot carries the fact and its time, but no confirmer and no record id', async () => {
    const { item, actor } = await confirmedItem();
    const { snapshot, serialized } = await publishable(actor);
    expect(snapshot?.menus[0]?.categories[0]?.items[0]?.allergens.map((a) => a.state)).toEqual([
      'may_contain', // eggs
      'confirmed_absent', // milk
    ]);
    expect(serialized).not.toContain(actor.accountId);
    expect(serialized).not.toContain(item.id);
  });

  it('the history records tenant, item, allergen, transition, actor and time of every confirmation', async () => {
    const { t, item } = await confirmedItem();
    const rows = await history(t.tenantId, item.id);
    expect(rows.map((r) => [r.allergen, r.previous_state, r.new_state, r.confirmed_by])).toEqual([
      ['milk', null, 'contains', t.accountId],
      ['milk', 'contains', 'confirmed_absent', t.accountId],
      ['eggs', null, 'may_contain', t.accountId],
    ]);
  });

  it('the latest history row of a fact matches the snapshot fact, to the millisecond only', async () => {
    const { t, item, actor } = await confirmedItem();
    const facts = (await publishable(actor)).snapshot?.menus[0]?.categories[0]?.items[0]?.allergens;
    const rows = await history(t.tenantId, item.id);
    for (const fact of facts ?? []) {
      const latest = rows.filter((r) => r.allergen === fact.allergen).at(-1);
      expect(latest?.new_state).toBe(fact.state);
      expect(latest?.confirmed_at_ms).toBe(fact.confirmedAt);
    }
    // PostgreSQL keeps microseconds; the snapshot (a JavaScript Date) keeps milliseconds, so the
    // match is by the time truncated to milliseconds, not by equality.
  });

  it('the activity record names actor, item and time, but not the allergen', async () => {
    const { t, item } = await confirmedItem();
    const activity = await q<{ entity_type: string; entity_id: string; actor: string }>(
      `SELECT entity_type, entity_id, actor_account_id AS actor FROM app.menu_activity
       WHERE tenant_id = $1 AND action = 'allergen.confirmed' ORDER BY id`,
      [t.tenantId],
    );
    expect(activity).toEqual(
      Array(3).fill({ entity_type: 'item', entity_id: item.id, actor: t.accountId }),
    );
    // Activity and history are written in the same transaction (both use now()), so they can be
    // correlated by tenant, item and time; there is no key linking one to the other.
    const correlated = await q<{ n: number }>(
      `SELECT count(*)::int AS n FROM app.menu_activity a JOIN app.item_allergen_history h
         ON h.tenant_id = a.tenant_id AND h.item_id = a.entity_id AND h.confirmed_at = a.at
       WHERE a.tenant_id = $1 AND a.action = 'allergen.confirmed'`,
      [t.tenantId],
    );
    expect(correlated[0]?.n).toBe(3);
  });

  it('the confirmer stays recorded after the membership is revoked', async () => {
    const { t, item } = await confirmedItem();
    await q("UPDATE app.memberships SET status = 'revoked' WHERE tenant_id = $1", [t.tenantId]);
    const rows = await history(t.tenantId, item.id);
    expect(rows.every((r) => r.confirmed_by === t.accountId)).toBe(true);
    const fact = await q<{ confirmed_by: string }>(
      'SELECT confirmed_by FROM app.item_allergens WHERE tenant_id = $1 AND item_id = $2',
      [t.tenantId, item.id],
    );
    expect(fact.every((r) => r.confirmed_by === t.accountId)).toBe(true);
  });
});
