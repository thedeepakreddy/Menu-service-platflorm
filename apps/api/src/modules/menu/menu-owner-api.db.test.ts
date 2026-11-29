// Owner menu API (Phase 4, M4.4; docs/architecture/menu-owner-api.md). Every request goes through
// the real application (createApp: middleware, OwnerGuard, MenuModule, global error filter) over
// HTTP, with real server-side owner sessions, to the real database as the restricted runtime
// role. The cluster superuser only seeds accounts, tenants and sessions, and inspects results.
import { readFileSync } from 'node:fs';
import { request as httpRequest } from 'node:http';
import { randomUUID } from 'node:crypto';

import { afterAll, beforeAll, describe, expect, inject, it } from 'vitest';

import { createIdps, identityConfig, NO_LIMITS, startTestApp } from '../../../test/db/app.js';
import type { TestApp } from '../../../test/db/app.js';
import {
  adminQuery,
  bffHeaders,
  seedAccount,
  seedOperator,
  seedSession,
  seedTenant,
  TEST_BFF_CREDENTIAL,
} from '../../../test/db/fixtures.js';
import { MENU_CAPS } from './menu-caps.js';

const { adminUrl, runtimeUrl } = inject('database');

let api: TestApp;

type Owner = { tenantId: string; accountId: string; slug: string; token: string };

async function owner(settings: 'EUR' | 'HUF' | null = 'EUR'): Promise<Owner> {
  const t = await seedTenant(adminUrl);
  const token = await seedSession(adminUrl, t.accountId, 'owner');
  const o = { ...t, token };
  if (settings !== null) {
    const res = await call(o, 'PUT', 'menu/settings', { currency: settings, sourceLocale: 'en' });
    expect(res.status).toBe(201);
  }
  return o;
}

type Res = { status: number; body: unknown; text: string; headers: Headers };

async function send(
  method: string,
  path: string,
  body?: unknown,
  headers: Record<string, string> = {},
): Promise<Res> {
  const res = await fetch(`${api.url}${path}`, {
    method,
    headers: { 'content-type': 'application/json', ...headers },
    ...(body === undefined || method === 'GET' ? {} : { body: JSON.stringify(body) }),
  });
  const text = await res.text();
  let parsed: unknown;
  try {
    parsed = text === '' ? undefined : (JSON.parse(text) as unknown);
  } catch {
    parsed = text;
  }
  return { status: res.status, body: parsed, text, headers: res.headers };
}

/** An owner request on the owner's own tenant (or `slug`). */
function call(
  o: Owner,
  method: string,
  path: string,
  body?: unknown,
  options: { slug?: string; headers?: Record<string, string> } = {},
): Promise<Res> {
  return send(method, `/owner/tenants/${options.slug ?? o.slug}/${path}`, body, {
    ...bffHeaders(o.token),
    ...(options.headers ?? {}),
  });
}

const bodyOf = (r: Res): unknown => r.body;
const name = (n: string, locale: 'en' | 'hu' = 'en') => ({ locale, state: 'draft', name: n });
const fixed = (amountMinor: number) => ({ presentation: 'fixed', amountMinor });
type V = { id: string; version: number };

function expectError(r: Res, status: number, code: string) {
  expect(r.status, r.text).toBe(status);
  expect(r.body).toEqual({
    error: { code, message: expect.any(String) as string, requestId: expect.any(String) as string },
  });
  expect(r.headers.get('x-request-id')).toBe(
    (r.body as { error: { requestId: string } }).error.requestId,
  );
}

/** A menu with a top-level and a second-level category and an item in the latter. */
async function tree(o: Owner) {
  const menu = (await call(o, 'POST', 'menus', { text: name('Dinner') })).body as V;
  const root = (await call(o, 'POST', `menus/${menu.id}/categories`, { text: name('Mains') }))
    .body as V;
  const child = (
    await call(o, 'POST', `menus/${menu.id}/categories`, {
      parentId: root.id,
      text: name('Pasta'),
    })
  ).body as V;
  const item = (
    await call(o, 'POST', `categories/${child.id}/items`, {
      text: name('Carbonara'),
      price: fixed(1490),
      availability: 'available',
    })
  ).body as V;
  return { menu, root, child, item };
}

const positionsIn = async (categoryId: string) =>
  (
    await adminQuery<{ position: number }>(
      adminUrl,
      "SELECT position FROM app.menu_items WHERE category_id = $1 AND status = 'active' ORDER BY position",
      [categoryId],
    )
  ).rows.map((r) => r.position);

const activity = async (o: Owner) =>
  (
    await adminQuery<{ action: string; actor: string }>(
      adminUrl,
      'SELECT action, actor_account_id AS actor FROM app.menu_activity WHERE tenant_id = $1 ORDER BY id',
      [o.tenantId],
    )
  ).rows;

beforeAll(async () => {
  api = await startTestApp({ runtimeUrl, identity: identityConfig(await createIdps()) });
});

afterAll(async () => {
  await api.close();
});

/** Every route of the contract (docs/architecture/menu-owner-api.md §3), with a sample path. */
const ROUTES: [string, string][] = [
  ['GET', 'menu/settings'],
  ['PUT', 'menu/settings'],
  ['GET', 'menus'],
  ['POST', 'menus'],
  ['GET', 'menus/ID'],
  ['PUT', 'menus/ID/texts/en'],
  ['POST', 'menus/ID/archive'],
  ['POST', 'menus/ID/restore'],
  ['POST', 'menus/ID/categories'],
  ['GET', 'menus/ID/categories'],
  ['PUT', 'menus/ID/categories/order'],
  ['PUT', 'categories/ID/texts/en'],
  ['POST', 'categories/ID/archive'],
  ['POST', 'categories/ID/restore'],
  ['POST', 'categories/ID/items'],
  ['PUT', 'categories/ID/items/order'],
  ['PATCH', 'items/ID'],
  ['PUT', 'items/ID/texts/en'],
  ['POST', 'items/ID/archive'],
  ['POST', 'items/ID/restore'],
  ['PUT', 'items/ID/allergens/milk'],
  ['POST', 'items/ID/modifier-groups'],
  ['PUT', 'items/ID/modifier-groups/order'],
  ['PATCH', 'modifier-groups/ID'],
  ['PUT', 'modifier-groups/ID/texts/en'],
  ['POST', 'modifier-groups/ID/archive'],
  ['POST', 'modifier-groups/ID/restore'],
  ['POST', 'modifier-groups/ID/options'],
  ['PUT', 'modifier-groups/ID/options/order'],
  ['PATCH', 'modifier-options/ID'],
  ['PUT', 'modifier-options/ID/texts/en'],
  ['POST', 'modifier-options/ID/archive'],
  ['POST', 'modifier-options/ID/restore'],
];
const path = (p: string) => p.replace('ID', randomUUID());

describe('route registration and authentication (OwnerGuard on every route)', () => {
  it.each(ROUTES)(
    '%s %s is registered and refuses a request without a session (401)',
    async (m, p) => {
      const r = await send(
        m,
        `/owner/tenants/some-tenant/${path(p)}`,
        {},
        {
          'x-platform-bff-credential': TEST_BFF_CREDENTIAL,
        },
      );
      expectError(r, 401, 'UNAUTHORIZED');
    },
  );

  it.each(ROUTES)(
    '%s %s refuses a session without the BFF credential, a forged session and an operator session',
    async (m, p) => {
      const o = await owner(null);
      const noBff = await send(
        m,
        `/owner/tenants/${o.slug}/${path(p)}`,
        {},
        { authorization: `Session ${o.token}` },
      );
      expect(noBff.status).toBe(401);
      const forged = await send(
        m,
        `/owner/tenants/${o.slug}/${path(p)}`,
        {},
        bffHeaders('A'.repeat(43)),
      );
      expect(forged.status).toBe(401);
      const op = await seedOperator(adminUrl);
      const asOperator = await send(
        m,
        `/owner/tenants/${o.slug}/${path(p)}`,
        {},
        bffHeaders(op.token),
      );
      expect(asOperator.status).toBe(401);
    },
  );

  it('routes that are deliberately not offered do not exist (404 for an authenticated owner)', async () => {
    const o = await owner();
    const { menu, root, item } = await tree(o);
    for (const [m, p] of [
      ['PATCH', `menus/${menu.id}`],
      ['PATCH', `categories/${root.id}`],
      ['GET', `items/${item.id}`],
      ['GET', `items/${item.id}/allergens/history`],
      ['POST', 'menu/settings'],
      ['DELETE', `menus/${menu.id}`],
      ['DELETE', `items/${item.id}`],
    ] as const) {
      expectError(await call(o, m, p), 404, 'NOT_FOUND');
    }
  });

  it('the controller has no database access: it imports no database module or client', () => {
    // Code only: documentation comments may name the mechanisms the service uses.
    const source = readFileSync(new URL('./menu-owner.controller.ts', import.meta.url), 'utf8')
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .replace(/^\s*\/\/.*$/gm, '');
    expect(source).not.toMatch(/from '(kysely|pg)'|infrastructure\/database|withTenant|sql`/);
    expect(source).toMatch(/from '\.\/menu\.service\.js'/);
  });
});

describe('tenant authorization: slug, membership and lifecycle, re-checked server-side', () => {
  it.each([
    ['an unknown tenant', (o: Owner) => Promise.resolve({ ...o, slug: 'no-such-tenant-zz' })],
    ['a malformed slug', (o: Owner) => Promise.resolve({ ...o, slug: 'Not_A_Slug' })],
    [
      'a non-member owner',
      async (o: Owner) => ({
        ...o,
        token: await seedSession(adminUrl, await seedAccount(adminUrl), 'owner'),
      }),
    ],
    [
      'a revoked membership',
      async (o: Owner) => {
        await adminQuery(
          adminUrl,
          "UPDATE app.memberships SET status = 'revoked' WHERE tenant_id = $1",
          [o.tenantId],
        );
        return o;
      },
    ],
    [
      'a suspended tenant',
      async (o: Owner) => {
        await adminQuery(adminUrl, "UPDATE app.tenants SET status = 'suspended' WHERE id = $1", [
          o.tenantId,
        ]);
        return o;
      },
    ],
    [
      'a retired tenant',
      async (o: Owner) => {
        await adminQuery(adminUrl, "UPDATE app.tenants SET status = 'retired' WHERE id = $1", [
          o.tenantId,
        ]);
        return o;
      },
    ],
  ])('%s: reads and writes are the same 404, and nothing is written', async (_n, make) => {
    const o = await owner();
    const { menu, item } = await tree(o);
    const before = await activity(o);
    const who = await make(o);
    for (const r of [
      await call(who, 'GET', 'menus'),
      await call(who, 'GET', `menus/${menu.id}`),
      await call(who, 'GET', 'menu/settings'),
      await call(who, 'POST', 'menus', { text: name('X') }),
      await call(who, 'PUT', `items/${item.id}/allergens/milk`, {
        state: 'contains',
        expectedVersion: null,
      }),
      await call(who, 'POST', `menus/${menu.id}/archive`, { expectedVersion: 1 }),
    ]) {
      expectError(r, 404, 'NOT_FOUND');
    }
    expect(await activity(o)).toEqual(before);
  });

  it("cross-tenant: another tenant's ids are not found, through its own slug or the victim's", async () => {
    const a = await owner();
    const b = await owner();
    const { menu, root, child, item } = await tree(a);
    // B on A's slug: not a member.
    expectError(await call(b, 'GET', 'menus', undefined, { slug: a.slug }), 404, 'NOT_FOUND');
    // B on its own slug with A's ids: every route answers 404 and A is unchanged.
    for (const [m, p, body] of [
      ['GET', `menus/${menu.id}`, undefined],
      ['GET', `menus/${menu.id}/categories`, undefined],
      ['PUT', `menus/${menu.id}/texts/en`, { expectedVersion: 1, text: name('Hijack') }],
      ['POST', `menus/${menu.id}/archive`, { expectedVersion: 1 }],
      ['POST', `menus/${menu.id}/categories`, { text: name('Hijack') }],
      [
        'PUT',
        `menus/${menu.id}/categories/order`,
        { order: [{ id: root.id, expectedVersion: 1 }] },
      ],
      [
        'POST',
        `categories/${child.id}/items`,
        { text: name('X'), price: fixed(1), availability: 'available' },
      ],
      ['PATCH', `items/${item.id}`, { expectedVersion: 1, price: fixed(1) }],
      ['PUT', `items/${item.id}/allergens/milk`, { state: 'contains', expectedVersion: null }],
      [
        'POST',
        `items/${item.id}/modifier-groups`,
        {
          text: name('G'),
          required: false,
          minSelect: 0,
          maxSelect: 1,
          options: [{ text: name('o'), priceDeltaMinor: 0, availability: 'available' }],
        },
      ],
    ] as const) {
      expectError(await call(b, m, p, body), 404, 'NOT_FOUND');
    }
    const after = (await call(a, 'GET', `menus/${menu.id}`)).body as {
      version: number;
      texts: { name?: string }[];
    };
    expect(after.version).toBe(1);
    expect(after.texts[0]?.name).toBe('Dinner');
  });

  it('a moved item cannot be reassigned into another tenant’s category', async () => {
    const a = await owner();
    const b = await owner();
    const ta = await tree(a);
    const tb = await tree(b);
    expectError(
      await call(a, 'PATCH', `items/${ta.item.id}`, { expectedVersion: 1, categoryId: tb.root.id }),
      404,
      'NOT_FOUND',
    );
  });
});

/**
 * A GET request carrying a JSON body. `fetch` refuses to send one, but HTTP allows it and the API's
 * JSON body parser parses it, so a client can. Sent with node:http to the real application.
 */
function getWithBody(path: string, body: unknown, headers: Record<string, string>): Promise<Res> {
  const payload = JSON.stringify(body);
  const url = new URL(`${api.url}${path}`);
  return new Promise((resolve, reject) => {
    const req = httpRequest(
      {
        method: 'GET',
        hostname: url.hostname,
        port: url.port,
        path: `${url.pathname}${url.search}`,
        headers: {
          ...headers,
          'content-type': 'application/json',
          'content-length': String(Buffer.byteLength(payload)),
        },
      },
      (res) => {
        const chunks: Buffer[] = [];
        res.on('data', (c: Buffer) => chunks.push(c));
        res.on('end', () => {
          const text = Buffer.concat(chunks).toString('utf8');
          let parsed: unknown;
          try {
            parsed = text === '' ? undefined : (JSON.parse(text) as unknown);
          } catch {
            parsed = text;
          }
          const h = new Headers();
          for (const [k, v] of Object.entries(res.headers)) {
            if (typeof v === 'string') h.set(k, v);
          }
          resolve({ status: res.statusCode ?? 0, body: parsed, text, headers: h });
        });
      },
    );
    req.on('error', reject);
    req.end(payload);
  });
}

describe('spoofing: tenant and account never come from the client', () => {
  it('a GET body naming the victim account cannot make the request run as that account', async () => {
    // Victim: its own tenant, owner account and menu. Attacker: an owner of another tenant, with
    // a valid session, who knows the victim's slug, account id and menu id.
    const victim = await owner();
    const { menu } = await tree(victim);
    await adminQuery(
      adminUrl,
      "UPDATE app.menu_texts SET name = 'Victim secret menu' WHERE menu_id = $1",
      [menu.id],
    );
    const attacker = await owner();
    const identityClaim = {
      accountId: victim.accountId,
      account_id: victim.accountId,
      actorAccountId: victim.accountId,
      tenantId: victim.tenantId,
    };
    const writesBefore = await activity(victim);
    const rowsBefore = await adminQuery<{ n: number }>(
      adminUrl,
      'SELECT (SELECT count(*) FROM app.menus WHERE tenant_id = $1) + (SELECT count(*) FROM app.menu_activity WHERE tenant_id = $1) AS n',
      [victim.tenantId],
    );
    // The body really is delivered and parsed: the same channel carries a refused body on a write.
    const parsedProbe = await call(attacker, 'POST', 'menus', {
      text: name('X'),
      ...identityClaim,
    });
    expectError(parsedProbe, 400, 'BAD_REQUEST');

    // 1. On the victim's slug: the attacker's session is not a member, whatever the body says.
    for (const p of ['menus', `menus/${menu.id}`, `menus/${menu.id}/categories`, 'menu/settings']) {
      const r = await getWithBody(
        `/owner/tenants/${victim.slug}/${p}`,
        identityClaim,
        bffHeaders(attacker.token),
      );
      expectError(r, 404, 'NOT_FOUND');
      expect(r.text).not.toContain('Victim secret menu');
      expect(r.text).not.toContain(menu.id);
    }
    // 2. On the attacker's own slug: the session identity stays authoritative; the attacker sees
    //    only its own (empty) menu list, never the victim's data.
    const own = await getWithBody(
      `/owner/tenants/${attacker.slug}/menus`,
      identityClaim,
      bffHeaders(attacker.token),
    );
    expect(own.status).toBe(200);
    expect(own.body).toEqual([]);
    expect(own.text).not.toContain('Victim secret menu');
    // 3. Nothing was written for either tenant.
    expect(await activity(victim)).toEqual(writesBefore);
    expect(
      (
        await adminQuery<{ n: number }>(
          adminUrl,
          'SELECT (SELECT count(*) FROM app.menus WHERE tenant_id = $1) + (SELECT count(*) FROM app.menu_activity WHERE tenant_id = $1) AS n',
          [victim.tenantId],
        )
      ).rows,
    ).toEqual(rowsBefore.rows);
    expect((await activity(attacker)).map((a) => a.action)).toEqual(['settings.created']);
    // 4. The victim still sees its own menu with its own session (the setup is meaningful).
    const legit = await call(victim, 'GET', `menus/${menu.id}`);
    expect(legit.status).toBe(200);
    expect(legit.text).toContain('Victim secret menu');
  });

  it('a tenant id in a body is rejected (strict schemas), in a header ignored, in a query rejected', async () => {
    const a = await owner();
    const b = await owner();
    expectError(
      await call(a, 'POST', 'menus', { text: name('X'), tenantId: b.tenantId }),
      400,
      'BAD_REQUEST',
    );
    expectError(
      await call(a, 'POST', `menus?tenantId=${b.tenantId}`, { text: name('X') }),
      400,
      'BAD_REQUEST',
    );
    expectError(await call(a, 'GET', `menus?tenant=${b.slug}`), 400, 'BAD_REQUEST');
    const created = await call(
      a,
      'POST',
      'menus',
      { text: name('Mine') },
      {
        headers: {
          'x-tenant-id': b.tenantId,
          'x-tenant-slug': b.slug,
          'x-forwarded-host': `${b.slug}.example`,
        },
      },
    );
    expect(created.status).toBe(201);
    const ownersOfMenu = await adminQuery<{ tenant_id: string }>(
      adminUrl,
      'SELECT tenant_id FROM app.menus WHERE id = $1',
      [(created.body as V).id],
    );
    expect(ownersOfMenu.rows).toEqual([{ tenant_id: a.tenantId }]);
    expect((await call(b, 'GET', 'menus')).body as unknown[]).toEqual([]);
  });

  it('an account id in a body is rejected; the confirmer is always the session account', async () => {
    const o = await owner();
    const { item } = await tree(o);
    const other = await seedAccount(adminUrl);
    expectError(
      await call(o, 'PUT', `items/${item.id}/allergens/milk`, {
        state: 'contains',
        expectedVersion: null,
        confirmedBy: other,
      }),
      400,
      'BAD_REQUEST',
    );
    expectError(
      await call(o, 'POST', 'menus', { text: name('X'), actorAccountId: other }),
      400,
      'BAD_REQUEST',
    );
    for (const key of ['accountId', 'account_id', 'actor', 'confirmed_by']) {
      expectError(
        await call(o, 'PUT', `items/${item.id}/allergens/milk`, {
          state: 'contains',
          expectedVersion: null,
          [key]: other,
        }),
        400,
        'BAD_REQUEST',
      );
    }
    const ok = await call(o, 'PUT', `items/${item.id}/allergens/milk`, {
      state: 'contains',
      expectedVersion: null,
    });
    expect(ok.status).toBe(200);
    const history = await adminQuery<{ confirmed_by: string }>(
      adminUrl,
      'SELECT confirmed_by FROM app.item_allergen_history WHERE item_id = $1',
      [item.id],
    );
    expect(history.rows).toEqual([{ confirmed_by: o.accountId }]);
    expect((await activity(o)).every((a) => a.actor === o.accountId)).toBe(true);
  });
});

describe('settings: one PUT for create (201) and update (200), strictly discriminated', () => {
  it('creates, reads, updates, and refuses ambiguous or stale bodies', async () => {
    const o = await owner(null);
    expectError(await call(o, 'GET', 'menu/settings'), 404, 'NOT_FOUND'); // not yet created
    const created = await call(o, 'PUT', 'menu/settings', { currency: 'HUF', sourceLocale: 'hu' });
    expect(created.status).toBe(201);
    expect(created.body).toEqual({ version: 1 });
    expect(bodyOf(await call(o, 'GET', 'menu/settings'))).toEqual({
      currency: 'HUF',
      sourceLocale: 'hu',
      version: 1,
    });
    // Creating again: settings exist (409). A create body never updates.
    expectError(
      await call(o, 'PUT', 'menu/settings', { currency: 'EUR', sourceLocale: 'en' }),
      409,
      'CONFLICT',
    );
    // Ambiguous: create fields plus a version and an unknown key, or nothing to change.
    expectError(
      await call(o, 'PUT', 'menu/settings', {
        expectedVersion: 1,
        currency: 'EUR',
        sourceLocale: 'en',
        extra: 1,
      }),
      400,
      'BAD_REQUEST',
    );
    expectError(await call(o, 'PUT', 'menu/settings', { expectedVersion: 1 }), 400, 'BAD_REQUEST');
    expectError(await call(o, 'PUT', 'menu/settings', { currency: 'EUR' }), 400, 'BAD_REQUEST');
    expectError(
      await call(o, 'PUT', 'menu/settings', { expectedVersion: 7, sourceLocale: 'en' }),
      409,
      'CONFLICT',
    );
    const updated = await call(o, 'PUT', 'menu/settings', {
      expectedVersion: 1,
      currency: 'EUR',
      sourceLocale: 'en',
    });
    expect(updated.status).toBe(200);
    expect(updated.body).toEqual({ version: 2 });
  });

  it('the currency lock is enforced (422 via the database trigger)', async () => {
    const o = await owner();
    await tree(o); // a priced item
    expectError(
      await call(o, 'PUT', 'menu/settings', { expectedVersion: 1, currency: 'HUF' }),
      422,
      'UNPROCESSABLE_ENTITY',
    );
  });
});

describe('menus, categories, items, groups and options through the API', () => {
  it('creates and reads the whole tree; both locales are always listed, missing ones untranslated', async () => {
    const o = await owner();
    const { menu, root, child, item } = await tree(o);
    expect(
      bodyOf(
        await call(o, 'PUT', `menus/${menu.id}/texts/hu`, {
          expectedVersion: 1,
          text: { locale: 'hu', state: 'reviewed', name: 'Vacsora' },
        }),
      ),
    ).toEqual({ id: menu.id, version: 2 });
    const group = await call(o, 'POST', `items/${item.id}/modifier-groups`, {
      text: name('Size'),
      required: true,
      minSelect: 1,
      maxSelect: 1,
      options: [
        { text: name('Small'), priceDeltaMinor: 0, availability: 'available' },
        { text: name('Large'), priceDeltaMinor: 300, availability: 'available' },
      ],
    });
    expect(group.status).toBe(201);
    const g = group.body as V & { options: string[] };
    expect(g).toEqual({
      id: expect.any(String) as string,
      version: 1,
      options: [expect.any(String), expect.any(String)],
    });
    await call(o, 'PUT', `items/${item.id}/allergens/milk`, {
      state: 'contains',
      expectedVersion: null,
    });

    const list = await call(o, 'GET', 'menus');
    expect(list.status).toBe(200);
    expect(list.body).toEqual([
      {
        id: menu.id,
        status: 'active',
        position: 0,
        version: 2,
        texts: [
          { locale: 'en', state: 'draft', name: 'Dinner', version: 1 },
          { locale: 'hu', state: 'reviewed', name: 'Vacsora', version: 1 },
        ],
      },
    ]);

    const view = await call(o, 'GET', `menus/${menu.id}`);
    expect(view.status).toBe(200);
    const t = view.body as {
      categories: {
        id: string;
        parentId: string | null;
        texts: unknown[];
        items: {
          id: string;
          priceMinor: number | null;
          texts: unknown[];
          allergens: {
            allergen: string;
            state: string;
            confirmedBy: string;
            confirmedAt: string;
          }[];
          modifierGroups: {
            id: string;
            texts: unknown[];
            options: { priceDeltaMinor: number; texts: unknown[] }[];
          }[];
        }[];
      }[];
    };
    expect(t.categories.map((c) => [c.id, c.parentId])).toEqual([
      [root.id, null],
      [child.id, root.id],
    ]);
    expect(t.categories[0]?.texts).toEqual([
      { locale: 'en', state: 'draft', name: 'Mains', version: 1 },
      { locale: 'hu', state: 'untranslated' }, // no fabricated text, no fallback
    ]);
    const it0 = t.categories[1]?.items[0];
    expect(it0?.priceMinor).toBe(1490);
    expect(it0?.texts).toEqual([
      {
        locale: 'en',
        state: 'draft',
        name: 'Carbonara',
        version: 1,
        shortDescription: null,
        description: null,
        altText: null,
      },
      { locale: 'hu', state: 'untranslated' },
    ]);
    expect(it0?.allergens).toEqual([
      {
        allergen: 'milk',
        state: 'contains',
        confirmedBy: o.accountId,
        confirmedAt: expect.any(String) as string,
        version: 1,
      },
    ]);
    expect(it0?.modifierGroups[0]?.options.map((x) => x.priceDeltaMinor)).toEqual([0, 300]);
    expect(it0?.modifierGroups[0]?.options[1]?.texts).toEqual([
      { locale: 'en', state: 'draft', name: 'Large', version: 1 },
      { locale: 'hu', state: 'untranslated' },
    ]);
    // No tenant identity in any read.
    expect(view.text).not.toContain(o.tenantId);
    expect(list.text).not.toContain(o.tenantId);

    const cats = await call(o, 'GET', `menus/${menu.id}/categories`);
    expect(cats.status).toBe(200);
    expect(cats.body).toEqual((view.body as { categories: unknown }).categories);
  });

  it('archive and restore return 200 with the new version; reorders return 204 with no body', async () => {
    const o = await owner();
    const { menu, root, child, item } = await tree(o);
    const second = (
      await call(o, 'POST', `menus/${menu.id}/categories`, {
        parentId: root.id,
        text: name('Soups'),
      })
    ).body as V;
    const reorderChildren = await call(
      o,
      'PUT',
      `menus/${menu.id}/categories/order?parentId=${root.id}`,
      {
        order: [
          { id: second.id, expectedVersion: 1 },
          { id: child.id, expectedVersion: 1 },
        ],
      },
    );
    expect(reorderChildren.status).toBe(204);
    expect(reorderChildren.text).toBe('');
    const reorderTop = await call(o, 'PUT', `menus/${menu.id}/categories/order`, {
      order: [{ id: root.id, expectedVersion: 1 }],
    });
    expect(reorderTop.status).toBe(204);
    const archived = await call(o, 'POST', `items/${item.id}/archive`, { expectedVersion: 1 });
    expect(archived.status).toBe(200);
    expect(archived.body).toEqual({ id: item.id, version: 2 });
    const restored = await call(o, 'POST', `items/${item.id}/restore`, { expectedVersion: 2 });
    expect(restored.status).toBe(200);
    expect(restored.body).toEqual({ id: item.id, version: 3 });
    const items = await call(o, 'PUT', `categories/${child.id}/items/order`, {
      order: [{ id: item.id, expectedVersion: 3 }],
    });
    expect(items.status).toBe(204);
    expect(
      (
        (await call(o, 'GET', `menus/${menu.id}`)).body as {
          categories: { id: string; position: number }[];
        }
      ).categories.map((c) => [c.id, c.position]),
    ).toEqual([
      [root.id, 0],
      [second.id, 0],
      [child.id, 1],
    ]);
  });

  it('item update and category reassignment', async () => {
    const o = await owner();
    const { root, child, item } = await tree(o);
    const r = await call(o, 'PATCH', `items/${item.id}`, {
      expectedVersion: 1,
      categoryId: root.id,
      price: { presentation: 'from', amountMinor: 990 },
      flags: { featured: true, new: false, seasonal: false },
    });
    expect(r.status).toBe(200);
    expect(r.body).toEqual({ id: item.id, version: 2 });
    const moved = await adminQuery<{ category_id: string; price_minor: string }>(
      adminUrl,
      'SELECT category_id, price_minor FROM app.menu_items WHERE id = $1',
      [item.id],
    );
    expect(moved.rows).toEqual([{ category_id: root.id, price_minor: '990' }]);
    expect(await positionsIn(child.id)).toEqual([]); // the gap it left is closed
  });

  it('modifier group and option operations, texts and reorders', async () => {
    const o = await owner();
    const { item } = await tree(o);
    const g = (
      await call(o, 'POST', `items/${item.id}/modifier-groups`, {
        text: name('Extras'),
        required: false,
        minSelect: 0,
        maxSelect: 1,
        options: [{ text: name('Cheese'), priceDeltaMinor: 100, availability: 'available' }],
      })
    ).body as V & { options: string[] };
    const opt = await call(o, 'POST', `modifier-groups/${g.id}/options`, {
      text: name('Ham'),
      priceDeltaMinor: -50,
      availability: 'available',
    });
    expect(opt.status).toBe(201);
    const ham = opt.body as V;
    expect(
      bodyOf(
        await call(o, 'PATCH', `modifier-groups/${g.id}`, { expectedVersion: 1, maxSelect: 2 }),
      ),
    ).toEqual({ id: g.id, version: 2 });
    expect(
      bodyOf(
        await call(o, 'PATCH', `modifier-options/${ham.id}`, {
          expectedVersion: 1,
          availability: 'unavailable',
        }),
      ),
    ).toEqual({ id: ham.id, version: 2 });
    expect(
      bodyOf(
        await call(o, 'PUT', `modifier-groups/${g.id}/texts/hu`, {
          expectedVersion: 2,
          text: name('Extrák', 'hu'),
        }),
      ),
    ).toEqual({ id: g.id, version: 3 });
    expect(
      bodyOf(
        await call(o, 'PUT', `modifier-options/${ham.id}/texts/hu`, {
          expectedVersion: 2,
          text: name('Sonka', 'hu'),
        }),
      ),
    ).toEqual({ id: ham.id, version: 3 });
    expect(
      (
        await call(o, 'PUT', `modifier-groups/${g.id}/options/order`, {
          order: [
            { id: ham.id, expectedVersion: 3 },
            { id: g.options[0], expectedVersion: 1 },
          ],
        })
      ).status,
    ).toBe(204);
    const second = (
      await call(o, 'POST', `items/${item.id}/modifier-groups`, {
        text: name('Sauce'),
        required: false,
        minSelect: 0,
        maxSelect: 1,
        options: [{ text: name('Red'), priceDeltaMinor: 0, availability: 'available' }],
      })
    ).body as V & { options: string[] };
    expect(
      (
        await call(o, 'PUT', `items/${item.id}/modifier-groups/order`, {
          order: [
            { id: second.id, expectedVersion: 1 },
            { id: g.id, expectedVersion: 3 },
          ],
        })
      ).status,
    ).toBe(204);
    // Archive option then group via the API, then restore.
    await call(o, 'PATCH', `modifier-groups/${second.id}`, { expectedVersion: 2, maxSelect: 0 });
    expect(
      (
        await call(o, 'POST', `modifier-options/${second.options[0] ?? ''}/archive`, {
          expectedVersion: 1,
        })
      ).status,
    ).toBe(200);
    expect(
      bodyOf(await call(o, 'POST', `modifier-groups/${second.id}/archive`, { expectedVersion: 3 })),
    ).toEqual({ id: second.id, version: 4 });
    expect(
      (await call(o, 'POST', `modifier-groups/${second.id}/restore`, { expectedVersion: 4 }))
        .status,
    ).toBe(200);
    expect(
      (
        await call(o, 'POST', `modifier-options/${second.options[0] ?? ''}/restore`, {
          expectedVersion: 2,
        })
      ).status,
    ).toBe(200);
  });

  it('records activity for each successful API write, by the session account', async () => {
    const o = await owner();
    const { menu } = await tree(o);
    await call(o, 'PUT', `menus/${menu.id}/texts/hu`, {
      expectedVersion: 1,
      text: name('Vacsora', 'hu'),
    });
    expect((await activity(o)).map((a) => a.action)).toEqual([
      'settings.created',
      'menu.created',
      'category.created',
      'category.created',
      'item.created',
      'menu.text_saved',
    ]);
  });
});

describe('contract validation at the boundary (400)', () => {
  it('unexpected fields, invalid values, bad locales, locale mismatch and bad query parameters', async () => {
    const o = await owner();
    const { menu, root, item } = await tree(o);
    const bad: [string, string, unknown][] = [
      ['POST', 'menus', { text: name('') }],
      ['POST', 'menus', { text: name('x'.repeat(121)) }],
      ['POST', 'menus', { text: { locale: 'de', state: 'draft', name: 'Abend' } }],
      ['POST', 'menus', { text: { locale: 'en', state: 'untranslated', name: 'X' } }],
      ['POST', 'menus', 'not an object'],
      ['POST', `menus/${menu.id}/categories`, { text: name('X'), status: 'archived' }],
      ['POST', `menus/${menu.id}/archive`, {}],
      ['POST', `menus/${menu.id}/archive`, { expectedVersion: 0 }],
      ['POST', `menus/${menu.id}/archive`, { expectedVersion: '1' }],
      [
        'PUT',
        `menus/${menu.id}/texts/de`,
        { expectedVersion: 1, text: { locale: 'de', state: 'draft', name: 'X' } },
      ],
      ['PUT', `menus/${menu.id}/texts/hu`, { expectedVersion: 1, text: name('Mismatch', 'en') }],
      ['PUT', `menus/${menu.id}/texts/EN`, { expectedVersion: 1, text: name('Case') }],
      ['PUT', `menus/${menu.id}/categories/order`, { order: [] }],
      [
        'PUT',
        `menus/${menu.id}/categories/order?parentId=not-a-uuid`,
        { order: [{ id: root.id, expectedVersion: 1 }] },
      ],
      [
        'PUT',
        `menus/${menu.id}/categories/order?parentId=${root.id}&x=1`,
        { order: [{ id: root.id, expectedVersion: 1 }] },
      ],
      [
        'PUT',
        `menus/${menu.id}/categories/order`,
        {
          order: [
            { id: root.id, expectedVersion: 1 },
            { id: root.id, expectedVersion: 1 },
          ],
        },
      ],
      ['PATCH', `items/${item.id}`, { expectedVersion: 1 }],
      [
        'PATCH',
        `items/${item.id}`,
        { expectedVersion: 1, price: { presentation: 'fixed', amountMinor: 1.5 } },
      ],
      [
        'PATCH',
        `items/${item.id}`,
        { expectedVersion: 1, price: { presentation: 'fixed', amountMinor: -1 } },
      ],
      ['PATCH', `items/${item.id}`, { expectedVersion: 1, mediaRef: 'https://x.test/a.png' }],
      ['PATCH', `items/${item.id}`, { expectedVersion: 1, availability: 'unavailable' }],
      ['PUT', `items/${item.id}/allergens/garlic`, { state: 'contains', expectedVersion: null }],
      ['PUT', `items/${item.id}/allergens/milk`, { state: 'absent', expectedVersion: null }],
      ['PUT', `items/${item.id}/allergens/milk`, { state: 'contains' }],
      [
        'POST',
        `items/${item.id}/modifier-groups`,
        { text: name('G'), required: false, minSelect: 0, maxSelect: 1, options: [] },
      ],
      [
        'POST',
        `categories/${root.id}/items`,
        { text: name('I'), price: fixed(100), availability: 'sold_out' },
      ],
    ];
    for (const [m, p, body] of bad) {
      const r = await call(o, m, p, body);
      expect([r.status, m, p]).toEqual([400, m, p]);
      expectError(r, 400, 'BAD_REQUEST');
    }
  });

  it('malformed record identifiers are not found (404), never a different answer', async () => {
    const o = await owner();
    for (const p of ['menus/not-a-uuid', 'menus/1/categories']) {
      expectError(await call(o, 'GET', p), 404, 'NOT_FOUND');
    }
    expectError(
      await call(o, 'POST', 'menus/%27%3B--/archive', { expectedVersion: 1 }),
      404,
      'NOT_FOUND',
    );
  });
});

describe('error mapping (409, 422, 500) and no leakage', () => {
  it('409: version conflict and position conflict', async () => {
    const o = await owner();
    const { menu, root } = await tree(o);
    expectError(
      await call(o, 'PUT', `menus/${menu.id}/texts/en`, { expectedVersion: 9, text: name('X') }),
      409,
      'CONFLICT',
    );
    const other = (await call(o, 'POST', `menus/${menu.id}/categories`, { text: name('Second') }))
      .body as V;
    expectError(
      await call(o, 'PUT', `menus/${menu.id}/categories/order`, {
        order: [{ id: root.id, expectedVersion: 1 }],
      }),
      409,
      'CONFLICT',
    ); // not the complete sibling set: `other` is missing
    expect(other.version).toBe(1);
  });

  it('422: active_children, archived_parent, limit_reached, currency precision, alt text, selection rules', async () => {
    const o = await owner('HUF');
    const menu = (await call(o, 'POST', 'menus', { text: name('M') })).body as V;
    const cat = (await call(o, 'POST', `menus/${menu.id}/categories`, { text: name('C') }))
      .body as V;
    expectError(
      await call(o, 'POST', `menus/${menu.id}/archive`, { expectedVersion: 1 }),
      422,
      'UNPROCESSABLE_ENTITY',
    ); // active_children
    expectError(
      await call(o, 'POST', `categories/${cat.id}/items`, {
        text: name('I'),
        price: fixed(1999),
        availability: 'available',
      }),
      422,
      'UNPROCESSABLE_ENTITY',
    ); // currency_precision (PTM02)
    expectError(
      await call(o, 'POST', `categories/${cat.id}/items`, {
        text: name('I'),
        price: fixed(100_000),
        availability: 'available',
        mediaRef: 'img:1',
      }),
      422,
      'UNPROCESSABLE_ENTITY',
    ); // alt_text_required
    const item = (
      await call(o, 'POST', `categories/${cat.id}/items`, {
        text: name('I'),
        price: fixed(100_000),
        availability: 'available',
      })
    ).body as V;
    expectError(
      await call(o, 'POST', `items/${item.id}/modifier-groups`, {
        text: name('G'),
        required: false,
        minSelect: 0,
        maxSelect: 2,
        options: [{ text: name('o'), priceDeltaMinor: 0, availability: 'available' }],
      }),
      422,
      'UNPROCESSABLE_ENTITY',
    ); // invalid_selection_rules
    await adminQuery(
      adminUrl,
      `INSERT INTO app.menu_items (tenant_id, category_id, price_presentation, position)
       SELECT $1, $2, 'price_on_request', g FROM generate_series(1, $3) AS g`,
      [o.tenantId, cat.id, MENU_CAPS.itemsPerCategory - 1],
    );
    expectError(
      await call(o, 'POST', `categories/${cat.id}/items`, {
        text: name('Over'),
        price: fixed(100),
        availability: 'available',
      }),
      422,
      'UNPROCESSABLE_ENTITY',
    ); // limit_reached
    const empty = (await call(o, 'POST', `menus/${menu.id}/categories`, { text: name('Empty') }))
      .body as V;
    await call(o, 'POST', `categories/${empty.id}/archive`, { expectedVersion: 1 });
    expectError(
      await call(o, 'POST', `categories/${empty.id}/items`, {
        text: name('X'),
        price: fixed(100),
        availability: 'available',
      }),
      422,
      'UNPROCESSABLE_ENTITY',
    ); // archived_parent
  });

  it('422 currency not set (PTM01) for a tenant without settings', async () => {
    const o = await owner(null);
    const menu = (await call(o, 'POST', 'menus', { text: name('M') })).body as V;
    const cat = (await call(o, 'POST', `menus/${menu.id}/categories`, { text: name('C') }))
      .body as V;
    expectError(
      await call(o, 'POST', `categories/${cat.id}/items`, {
        text: name('I'),
        price: fixed(100),
        availability: 'available',
      }),
      422,
      'UNPROCESSABLE_ENTITY',
    );
  });

  it('an unexpected database refusal is a generic 500 with no detail, and nothing is written', async () => {
    const o = await owner();
    const before = await activity(o);
    // Make the runtime lack a privilege it needs (as an unexpected misconfiguration would).
    await adminQuery(adminUrl, 'REVOKE INSERT ON app.menu_texts FROM app_runtime');
    try {
      const r = await call(o, 'POST', 'menus', { text: name('Boom') });
      expectError(r, 500, 'INTERNAL_ERROR');
      expect(r.text).not.toMatch(/permission|menu_texts|denied|app_runtime|SELECT|INSERT|42501/i);
    } finally {
      await adminQuery(adminUrl, 'GRANT INSERT ON app.menu_texts TO app_runtime');
    }
    expect(await activity(o)).toEqual(before); // the activity row rolled back with the failure
    expect((await call(o, 'POST', 'menus', { text: name('Fine') })).status).toBe(201);
  });

  it('client errors carry only the generic envelope (no SQL, constraint names or values)', async () => {
    const o = await owner();
    const { menu } = await tree(o);
    const r = await call(o, 'POST', `menus/${menu.id}/archive`, { expectedVersion: 1 });
    expectError(r, 422, 'UNPROCESSABLE_ENTITY');
    expect(r.text).not.toMatch(/active_children|menu_categories|constraint|tenant/i);
  });
});

describe('rate limiting: the existing owner limit applies to the menu routes', () => {
  it('the owner group (/owner/*) limits menu requests (429 once exhausted)', async () => {
    const limited = await startTestApp({
      runtimeUrl,
      identity: identityConfig(await createIdps()),
      rateLimits: {
        ...NO_LIMITS,
        policies: { ...NO_LIMITS.policies, owner: { limit: 3, windowMs: 60_000 } },
      },
    });
    try {
      const o = await owner(null);
      const statuses: number[] = [];
      for (let i = 0; i < 4; i += 1) {
        const r = await fetch(`${limited.url}/owner/tenants/${o.slug}/menus`, {
          headers: bffHeaders(o.token),
        });
        statuses.push(r.status);
      }
      expect(statuses).toEqual([200, 200, 200, 429]);
    } finally {
      await limited.close();
    }
  });
});
