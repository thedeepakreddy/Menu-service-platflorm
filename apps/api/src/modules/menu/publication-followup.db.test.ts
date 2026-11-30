// Post-Phase 8a review follow-up (owner authorization, 2026-11-30): R-1 (public read retry) and
// D-048 evidence (history paging, validation, route statuses, public field allowlist).
// Real PostgreSQL; the API runs as the restricted runtime role. The superuser only seeds,
// holds a competing lock and terminates runtime backends.
import { publicMenuSchema, publicationHistorySchema } from '@platform/contracts';
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, inject, it } from 'vitest';

import { createIdps, identityConfig, startTestApp } from '../../../test/db/app.js';
import type { TestApp } from '../../../test/db/app.js';
import { adminQuery, bffHeaders, seedSession, seedTenant } from '../../../test/db/fixtures.js';
import { createDatabase } from '../../infrastructure/database/database.js';
import type { Db } from '../../infrastructure/database/database.js';
import { TenancyService } from '../tenancy/index.js';
import { MenuService } from './menu.service.js';
import type { MenuActor } from './menu.service.js';

const { adminUrl, runtimeUrl } = inject('database');

let db: Db;
let menus: MenuService;
let api: TestApp;

type T = { tenantId: string; accountId: string; slug: string; actor: MenuActor };

async function q<R extends Record<string, unknown>>(text: string, values: unknown[] = []) {
  return (await adminQuery<R>(adminUrl, text, values)).rows;
}

const text = (name: string, locale = 'en') => ({ locale, state: 'reviewed', name });

async function tenant(): Promise<T> {
  const t = await seedTenant(adminUrl);
  const actor = { accountId: t.accountId, tenantSlug: t.slug };
  await menus.createSettings(actor, { currency: 'EUR', sourceLocale: 'en' });
  return { ...t, actor };
}

/** One menu, one item with an image reference and alt text, one option; returns the option id. */
async function publishable(t: T): Promise<string> {
  const m = await menus.createMenu(t.actor, { text: text('Dinner') });
  const c = await menus.createCategory(t.actor, m.id, { text: text('Mains') });
  const i = await menus.createItem(t.actor, c.id, {
    text: { ...text('Soup'), altText: 'A bowl of soup' },
    price: { presentation: 'fixed', amountMinor: 900 },
    availability: 'available',
    mediaRef: 'media:soup-photo',
  });
  await menus.confirmAllergen(t.actor, i.id, 'milk', { state: 'contains', expectedVersion: null });
  const g = await menus.createModifierGroup(t.actor, i.id, {
    text: text('Size'),
    required: false,
    minSelect: 0,
    maxSelect: 1,
    options: [{ text: text('Large'), priceDeltaMinor: 100, availability: 'available' }],
  });
  return g.options[0] as string;
}

const publish = async (t: T) =>
  menus.publish(t.actor, { fingerprint: (await menus.validatePublication(t.actor)).fingerprint });

/** Publishes `n` distinct states (an option price change before each). */
async function publishMany(t: T, option: string, n: number) {
  let version = 1;
  for (let k = 0; k < n; k += 1) {
    const r = await menus.updateModifierOption(t.actor, option, {
      expectedVersion: version,
      priceDeltaMinor: 200 + k,
    });
    version = r.version;
    expect((await publish(t)).created).toBe(true);
  }
}

beforeAll(async () => {
  db = createDatabase({ connectionString: runtimeUrl, maxConnections: 4 });
  menus = new MenuService(db, new TenancyService(db));
  api = await startTestApp({ runtimeUrl, identity: identityConfig(await createIdps()) });
});

afterAll(async () => {
  await api.close();
  await db.destroy();
});

describe('R-1: the public menu read is retried once after a lost connection', () => {
  /** A MenuService whose slug resolution has already happened (isolates the menu read). */
  async function serviceResolving(t: T, pool: Db) {
    const tenancy = new TenancyService(pool);
    const resolved = await tenancy.resolveActiveTenant(t.slug);
    const fixed = Object.assign(Object.create(tenancy) as TenancyService, {
      resolveActiveTenant: () => Promise.resolve(resolved),
    });
    return new MenuService(pool, fixed);
  }

  it('a read whose connection is terminated mid-query is retried and succeeds', async () => {
    const t = await tenant();
    await publishable(t);
    await publish(t);
    const pool = createDatabase({ connectionString: runtimeUrl, maxConnections: 1 });
    const blocker = new pg.Client({ connectionString: adminUrl });
    await blocker.connect();
    try {
      const service = await serviceResolving(t, pool);
      // The read waits on a table lock, so it is in flight when its backend is terminated.
      await blocker.query('BEGIN');
      await blocker.query('LOCK TABLE app.menu_publications IN ACCESS EXCLUSIVE MODE');
      const pending = service.publicMenu(t.slug);
      await new Promise((r) => setTimeout(r, 300));
      const killed = await q<{ n: number }>(
        `SELECT count(pg_terminate_backend(pid))::int AS n FROM pg_stat_activity
         WHERE usename = 'app_runtime' AND wait_event_type = 'Lock'`,
      );
      expect(killed[0]?.n).toBe(1);
      await blocker.query('COMMIT');
      const menu = await pending;
      expect(publicMenuSchema.safeParse(menu).success).toBe(true);
      expect(JSON.stringify(menu)).toContain('Soup');
    } finally {
      await blocker.end();
      await pool.destroy();
    }
  });

  it('a non-recoverable error is not retried into success: it fails as before', async () => {
    const t = await tenant();
    await publishable(t);
    await publish(t);
    const service = await serviceResolving(t, db);
    await q('REVOKE SELECT ON app.menu_publications FROM app_runtime');
    try {
      await expect(service.publicMenu(t.slug)).rejects.toThrow(/permission denied/);
    } finally {
      await q('GRANT SELECT ON app.menu_publications TO app_runtime');
    }
    // The read writes nothing, so a retry cannot duplicate any effect; tenants stay separate.
    const other = await tenant();
    await publishable(other);
    expect(await menus.publicMenu(other.slug)).toBeUndefined(); // never published
  });
});

describe('D-048.1: history pages', () => {
  it('pages deterministically by sequence, with exact cursor boundaries', async () => {
    const t = await tenant();
    const option = await publishable(t);
    await publish(t);
    await publishMany(t, option, 51); // 52 publications in all
    const first = await menus.publicationHistory(t.actor);
    expect(publicationHistorySchema.parse(first).publications).toHaveLength(50);
    expect(first.publications[0]?.sequence).toBe(52);
    expect(first.nextBefore).toBe(3);
    expect(await menus.publicationHistory(t.actor)).toEqual(first); // deterministic
    expect(
      (await menus.publicationHistory(t.actor, 3)).publications.map((p) => p.sequence),
    ).toEqual([2, 1]);
    expect(await menus.publicationHistory(t.actor, 1)).toEqual({
      publications: [],
      nextBefore: null,
    });
    const exact = await menus.publicationHistory(t.actor, 51); // exactly 50 older ones
    expect(exact.publications.map((p) => p.sequence)).toEqual(
      Array.from({ length: 50 }, (_, i) => 50 - i),
    );
    expect(exact.nextBefore).toBeNull();
    const beyond = await menus.publicationHistory(t.actor, 1_000_000);
    expect(beyond.publications[0]?.sequence).toBe(52);
  });

  it('shows each tenant only its own history', async () => {
    const a = await tenant();
    const b = await tenant();
    await publishable(a);
    await publishable(b);
    await publish(a);
    const history = await menus.publicationHistory(b.actor);
    expect(history).toEqual({ publications: [], nextBefore: null });
  });
});

describe('D-048.2 and D-048.4 over HTTP', () => {
  type Owner = T & { token: string };
  const owner = async (): Promise<Owner> => {
    const t = await tenant();
    return { ...t, token: await seedSession(adminUrl, t.accountId, 'owner') };
  };
  const call = async (o: Owner, method: string, path: string, body?: unknown, raw?: string) => {
    const res = await fetch(`${api.url}/owner/tenants/${o.slug}/${path}`, {
      method,
      headers: bffHeaders(o.token),
      ...(raw !== undefined
        ? { body: raw }
        : body === undefined
          ? {}
          : { body: JSON.stringify(body) }),
    });
    const json: unknown = await res.json();
    return { status: res.status, body: json };
  };

  it('validation is repeatable, writes nothing and refuses every body but {}', async () => {
    const o = await owner();
    await publishable(o);
    const first = await call(o, 'POST', 'publication/validation', {});
    const second = await call(o, 'POST', 'publication/validation', {});
    expect(first.status).toBe(200);
    expect(second).toEqual(first);
    for (const raw of ['[]', 'null', '"x"', '{"a":1}', '{"fingerprint":"x"}']) {
      expect((await call(o, 'POST', 'publication/validation', undefined, raw)).status, raw).toBe(
        400,
      );
    }
    const writes = await q<{ n: number }>(
      `SELECT (SELECT count(*) FROM app.menu_publications WHERE tenant_id = $1)
            + (SELECT count(*) FROM app.menu_activity WHERE tenant_id = $1 AND action = 'menu.published') AS n`,
      [o.tenantId],
    );
    expect(Number(writes[0]?.n)).toBe(0);
  });

  it('an integrity failure is a 500 with the generic envelope, and nothing is written', async () => {
    const o = await owner();
    await publishable(o);
    const v = (await call(o, 'POST', 'publication/validation', {})).body as { fingerprint: string };
    await q('CREATE SCHEMA IF NOT EXISTS test_sabotage');
    await q(`CREATE OR REPLACE FUNCTION test_sabotage.skip() RETURNS trigger LANGUAGE plpgsql
             AS $$ BEGIN RETURN NULL; END $$`);
    await q(`CREATE TRIGGER sabotage_skip BEFORE INSERT ON app.menu_publication_allergen_provenance
             FOR EACH ROW EXECUTE FUNCTION test_sabotage.skip()`);
    try {
      const r = await call(o, 'POST', 'publications', { fingerprint: v.fingerprint });
      expect(r.status).toBe(500);
      expect(r.body).toEqual({
        error: {
          code: 'INTERNAL_ERROR',
          message: expect.any(String) as string,
          requestId: expect.any(String) as string,
        },
      });
    } finally {
      await q('DROP TRIGGER IF EXISTS sabotage_skip ON app.menu_publication_allergen_provenance');
      await q('DROP SCHEMA IF EXISTS test_sabotage CASCADE');
    }
    expect(
      (await q('SELECT 1 FROM app.menu_publications WHERE tenant_id = $1', [o.tenantId])).length,
    ).toBe(0);
  });
});

describe('D-048.3: the public field allowlist (no media reference)', () => {
  it('serves exactly the approved fields at every level', async () => {
    const t = await tenant();
    await publishable(t);
    await publish(t);
    const res = await fetch(`${api.url}/public/tenants/${t.slug}/menu`);
    expect(res.status).toBe(200);
    const raw = await res.text();
    const body = publicMenuSchema.parse(JSON.parse(raw));
    expect(raw).not.toContain('mediaRef');
    expect(raw).not.toContain('media:soup-photo');
    expect(raw).not.toContain('allergen');
    expect(Object.keys(body).sort()).toEqual([
      'currency',
      'menus',
      'schemaVersion',
      'sourceLocale',
    ]);
    const item = body.menus[0]?.categories[0]?.items[0];
    expect(Object.keys(item ?? {}).sort()).toEqual([
      'availability',
      'flags',
      'modifierGroups',
      'price',
      'texts',
    ]);
    expect(Object.keys(item?.texts[0] ?? {}).sort()).toEqual([
      'altText',
      'description',
      'locale',
      'name',
      'shortDescription',
      'state',
    ]);
    expect(Object.keys(item?.modifierGroups[0]?.options[0] ?? {}).sort()).toEqual([
      'availability',
      'priceDeltaMinor',
      'texts',
    ]);
  });
});
