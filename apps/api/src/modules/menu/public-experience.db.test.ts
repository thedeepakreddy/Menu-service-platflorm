// Phase 5 Run 1 — the two public calls the customer web app makes, over HTTP through the real
// application, as the restricted runtime role (Doc 03 §3, §20; P-13 – P-15; D-027, D-048, D-049;
// G-401). For every public state the web distinguishes, this pins what each call answers:
//   GET /public/tenants/:slug        (the layout: tenant identity)
//   GET /public/tenants/:slug/menu   (the Menu tab: the active publication)
// The superuser only seeds, changes tenant status (as an operator would) and stores a corrupt
// snapshot that the supported path can never produce.
import { publicMenuSchema, publicTenantSchema } from '@platform/contracts';
import { afterAll, beforeAll, describe, expect, inject, it } from 'vitest';

import { createIdps, identityConfig, startTestApp } from '../../../test/db/app.js';
import type { TestApp } from '../../../test/db/app.js';
import { adminQuery, seedTenant } from '../../../test/db/fixtures.js';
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

async function tenant(currency: 'EUR' | 'HUF' = 'EUR', sourceLocale = 'en'): Promise<T> {
  const t = await seedTenant(adminUrl);
  const actor = { accountId: t.accountId, tenantSlug: t.slug };
  await menus.createSettings(actor, { currency, sourceLocale });
  return { ...t, actor };
}

/** A menu whose names carry `tag`, so a page can be checked for exactly one tenant's content. */
async function draft(t: T, tag: string) {
  const m = await menus.createMenu(t.actor, { text: text(`${tag} menu`) });
  const c = await menus.createCategory(t.actor, m.id, { text: text(`${tag} category`) });
  const i = await menus.createItem(t.actor, c.id, {
    text: { ...text(`${tag} item`), altText: `${tag} alt`, description: `${tag} description` },
    price: { presentation: 'fixed', amountMinor: 1200 },
    availability: 'available',
    mediaRef: `media:${tag}`,
  });
  await menus.confirmAllergen(t.actor, i.id, 'milk', { state: 'contains', expectedVersion: null });
  return { menuId: m.id, itemId: i.id };
}

const publish = async (t: T) =>
  menus.publish(t.actor, { fingerprint: (await menus.validatePublication(t.actor)).fingerprint });

async function get(path: string) {
  const res = await fetch(`${api.url}${path}`);
  const raw = await res.text();
  return { status: res.status, raw, headers: res.headers };
}

/** Both public calls for a slug, as the web makes them (tenant first, then menu). */
async function visit(slug: string) {
  return {
    tenant: await get(`/public/tenants/${slug}`),
    menu: await get(`/public/tenants/${slug}/menu`),
  };
}

/** The 404 envelope without its per-request id: equal for every failure, by construction. */
function notFoundShape(r: { status: number; raw: string }) {
  const body = JSON.parse(r.raw) as { error: { code: string; message: string; requestId: string } };
  return {
    status: r.status,
    code: body.error.code,
    message: body.error.message,
    keys: Object.keys(body.error).sort(),
  };
}

async function writeCounts() {
  const rows = await q<{ n: string }>(
    `SELECT (SELECT count(*) FROM app.menu_publications)
          + (SELECT count(*) FROM app.menu_activity)
          + (SELECT count(*) FROM app.menu_publication_allergen_provenance)
          + (SELECT count(*) FROM app.tenants)
          + (SELECT count(*) FROM app.sessions) AS n`,
  );
  return rows[0]?.n;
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

describe('Run 1 public states', () => {
  it('published: the tenant identity, then the active publication as the strict public menu', async () => {
    const t = await tenant();
    await draft(t, 'Alpha');
    await publish(t);
    const v = await visit(t.slug);
    expect(v.tenant.status).toBe(200);
    expect(publicTenantSchema.parse(JSON.parse(v.tenant.raw)).slug).toBe(t.slug);
    expect(v.menu.status).toBe(200);
    expect(v.menu.headers.get('cache-control')).toContain('no-store');
    const menu = publicMenuSchema.parse(JSON.parse(v.menu.raw));
    expect(menu.menus[0]?.texts[0]?.name).toBe('Alpha menu');
    // G-401 and D-048.3: the confirmed allergen and the media reference never leave the API.
    for (const forbidden of [
      'allergen',
      'milk',
      'contains',
      'mediaRef',
      'media:Alpha',
      t.tenantId,
      t.accountId,
    ]) {
      expect(v.menu.raw).not.toContain(forbidden);
    }
    expect(v.menu.raw).not.toMatch(/"(id|sequence|fingerprint|publishedAt|actor\w*)"/);
  });

  it('never published: the tenant resolves, the menu is the shared 404', async () => {
    const t = await tenant();
    await draft(t, 'Draft-only');
    const v = await visit(t.slug);
    expect(v.tenant.status).toBe(200);
    expect(v.menu.status).toBe(404);
    expect(v.menu.raw).not.toContain('Draft-only'); // the draft is never served
  });

  it('the latest publication is served, never an earlier one or the newer draft', async () => {
    const t = await tenant();
    const { menuId } = await draft(t, 'First');
    await publish(t);
    await menus.saveMenuText(t.actor, menuId, { text: text('Second menu'), expectedVersion: 1 });
    await publish(t);
    await menus.saveMenuText(t.actor, menuId, {
      text: text('Unpublished menu'),
      expectedVersion: 2,
    });
    const { menu } = await visit(t.slug);
    expect(menu.raw).toContain('Second menu');
    expect(menu.raw).not.toContain('First menu');
    expect(menu.raw).not.toContain('Unpublished menu');
  });

  it('unknown, malformed, suspended and retired tenants are one indistinguishable 404 on both calls', async () => {
    const suspended = await tenant();
    await draft(suspended, 'Suspended');
    await publish(suspended);
    await q(`UPDATE app.tenants SET status = 'suspended' WHERE id = $1`, [suspended.tenantId]);
    const retired = await tenant();
    await draft(retired, 'Retired');
    await publish(retired);
    await q(`UPDATE app.tenants SET status = 'retired' WHERE id = $1`, [retired.tenantId]);
    const unknown = await visit('no-such-venue-run1');
    const shapes = new Set<string>();
    for (const slug of [
      suspended.slug,
      retired.slug,
      'no-such-venue-run1',
      'Upper-Case',
      'admin',
      'a',
    ]) {
      const v = await visit(slug);
      for (const r of [v.tenant, v.menu]) {
        expect(r.status, slug).toBe(404);
        expect(r.raw).not.toMatch(/Suspended|Retired|suspend|retire/i);
        shapes.add(JSON.stringify(notFoundShape(r)));
      }
    }
    expect(shapes.size).toBe(1);
    expect([...shapes][0]).toBe(JSON.stringify(notFoundShape(unknown.menu)));
  });

  it('a tenant suspended after the tenant call gets the 404 on the menu call (no stale menu)', async () => {
    const t = await tenant();
    await draft(t, 'Raced');
    await publish(t);
    const first = await get(`/public/tenants/${t.slug}`);
    expect(first.status).toBe(200);
    await q(`UPDATE app.tenants SET status = 'suspended' WHERE id = $1`, [t.tenantId]);
    const menu = await get(`/public/tenants/${t.slug}/menu`);
    expect(menu.status).toBe(404);
    expect(menu.raw).not.toContain('Raced');
    await q(`UPDATE app.tenants SET status = 'active' WHERE id = $1`, [t.tenantId]);
    expect((await get(`/public/tenants/${t.slug}/menu`)).raw).toContain('Raced menu');
  });

  it('an empty publication is a 200 with no item (the web shows its neutral state)', async () => {
    const t = await tenant();
    const m = await menus.createMenu(t.actor, { text: text('Coming soon') });
    await menus.createCategory(t.actor, m.id, { text: text('Specials') });
    await publish(t);
    const menu = publicMenuSchema.parse(
      JSON.parse((await get(`/public/tenants/${t.slug}/menu`)).raw),
    );
    expect(menu.menus).toHaveLength(1);
    expect(menu.menus[0]?.categories[0]?.items).toEqual([]);
  });

  it('a Hungarian-source HUF tenant is served with its own currency and source locale', async () => {
    const t = await tenant('HUF', 'hu');
    const m = await menus.createMenu(t.actor, { text: text('Ebéd', 'hu') });
    const c = await menus.createCategory(t.actor, m.id, { text: text('Levesek', 'hu') });
    await menus.createItem(t.actor, c.id, {
      text: text('Gulyásleves', 'hu'),
      price: { presentation: 'fixed', amountMinor: 249_000 },
      availability: 'available',
    });
    await publish(t);
    const menu = publicMenuSchema.parse(
      JSON.parse((await get(`/public/tenants/${t.slug}/menu`)).raw),
    );
    expect([menu.currency, menu.sourceLocale]).toEqual(['HUF', 'hu']);
    expect(menu.menus[0]?.categories[0]?.items[0]?.price).toEqual({
      presentation: 'fixed',
      amountMinor: 249_000,
    });
  });
});

describe('Run 1 isolation', () => {
  it('each slug gets only its own publication; another tenant’s publication never answers', async () => {
    const a = await tenant();
    const b = await tenant();
    const c = await tenant(); // never published
    await draft(a, 'Tenant-A');
    await draft(b, 'Tenant-B');
    await draft(c, 'Tenant-C');
    await publish(a);
    await publish(b);
    const [va, vb, vc] = [await visit(a.slug), await visit(b.slug), await visit(c.slug)];
    expect(va.menu.raw).toContain('Tenant-A menu');
    expect(va.menu.raw).not.toMatch(/Tenant-[BC]/);
    expect(vb.menu.raw).toContain('Tenant-B menu');
    expect(vb.menu.raw).not.toMatch(/Tenant-[AC]/);
    expect(vc.menu.status).toBe(404);
    expect(vc.menu.raw).not.toMatch(/Tenant-/);
  });

  it('no client value selects a tenant: ids, headers and query strings are ignored or refused', async () => {
    const a = await tenant();
    const b = await tenant();
    await draft(a, 'Owner-A');
    await draft(b, 'Owner-B');
    await publish(a);
    await publish(b);
    const attempts: [string, RequestInit][] = [
      [`/public/tenants/${a.slug}/menu?tenantId=${b.tenantId}`, {}],
      [
        `/public/tenants/${a.slug}/menu`,
        { headers: { 'x-tenant-id': b.tenantId, 'x-tenant-slug': b.slug, host: 'b.example' } },
      ],
      [`/public/tenants/${a.slug}/menu`, { headers: { cookie: `tenant=${b.slug}` } }],
    ];
    for (const [path, init] of attempts) {
      const res = await fetch(`${api.url}${path}`, init);
      const raw = await res.text();
      expect(raw, path).not.toContain('Owner-B');
      if (res.status === 200) expect(raw).toContain('Owner-A menu');
    }
    // A tenant UUID in place of the slug is just an unknown (malformed) slug.
    expect((await get(`/public/tenants/${b.tenantId}/menu`)).status).toBe(404);
  });

  it('the public calls write nothing and need no session', async () => {
    const t = await tenant();
    await draft(t, 'Readonly');
    await publish(t);
    const before = await writeCounts();
    for (let k = 0; k < 3; k += 1) {
      await visit(t.slug);
      await visit('no-such-venue-run1');
    }
    expect(await writeCounts()).toBe(before);
  });
});

describe('Run 1 integrity: a stored snapshot the contract does not allow fails closed', () => {
  it.each([
    ['an unknown top-level field', (s: Record<string, unknown>) => ({ ...s, debug: true })],
    ['an unknown schema version', (s: Record<string, unknown>) => ({ ...s, schemaVersion: 2 })],
    ['a missing menus array', (s: Record<string, unknown>) => ({ ...s, menus: undefined })],
  ])('%s: HTTP 500 with the generic envelope, no menu content', async (_n, corrupt) => {
    const t = await tenant();
    await draft(t, 'Corrupt');
    await publish(t);
    const stored = await q<{ snapshot: Buffer }>(
      'SELECT snapshot FROM app.menu_publications WHERE tenant_id = $1',
      [t.tenantId],
    );
    const original = JSON.parse((stored[0]?.snapshot as Buffer).toString('utf8')) as Record<
      string,
      unknown
    >;
    const body = JSON.stringify(corrupt(original));
    // A higher sequence with valid size and fingerprint: only the content is wrong.
    await q(
      `INSERT INTO app.menu_publications (tenant_id, id, sequence, fingerprint, schema_version,
         snapshot, serialized_bytes, active_items, actor_account_id)
       SELECT $1, gen_random_uuid(), 2, encode(sha256(convert_to($2, 'UTF8')), 'hex'), 1,
              convert_to($2, 'UTF8'), octet_length(convert_to($2, 'UTF8')), 1, $3`,
      [t.tenantId, body, t.accountId],
    );
    const v = await visit(t.slug);
    expect(v.tenant.status).toBe(200); // the tenant itself is fine
    expect(v.menu.status).toBe(500);
    const envelope = JSON.parse(v.menu.raw) as { error: Record<string, unknown> };
    expect(Object.keys(envelope)).toEqual(['error']);
    expect(Object.keys(envelope.error).sort()).toEqual(['code', 'message', 'requestId']);
    expect(envelope.error.code).toBe('INTERNAL_ERROR');
    expect(v.menu.raw).not.toMatch(/Corrupt|schemaVersion|debug|ZodError|stack/);
    // The earlier, valid publication is NOT served instead (no stale fallback).
    expect(v.menu.raw).not.toContain('Corrupt menu');
  });
});
