// Publication HTTP API (Phase 8a.3; D-048): the owner validate / publish / history routes and the
// public menu. Every request goes through the real application (createApp: rate-limit
// middleware, OwnerGuard, global error filter) over HTTP, with real owner sessions, to the real
// database as the restricted runtime role. The superuser only seeds and inspects.
import {
  publicMenuSchema,
  publicationHistorySchema,
  publicationValidationSchema,
  publishResultSchema,
} from '@platform/contracts';
import { afterAll, beforeAll, describe, expect, inject, it } from 'vitest';

import { createIdps, identityConfig, startTestApp } from '../../../test/db/app.js';
import type { TestApp } from '../../../test/db/app.js';
import {
  adminQuery,
  bffHeaders,
  seedOperator,
  seedSession,
  seedTenant,
  TEST_BFF_CREDENTIAL,
} from '../../../test/db/fixtures.js';

const { adminUrl, runtimeUrl } = inject('database');

let api: TestApp;

type Owner = { tenantId: string; accountId: string; slug: string; token: string };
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

const call = (o: Owner, method: string, path: string, body?: unknown, slug = o.slug) =>
  send(method, `/owner/tenants/${slug}/${path}`, body, bffHeaders(o.token));

function expectError(r: Res, status: number, code: string) {
  expect(r.status, r.text).toBe(status);
  expect(r.body).toEqual({
    error: { code, message: expect.any(String) as string, requestId: expect.any(String) as string },
  });
}

const text = (name: string, locale = 'en') => ({ locale, state: 'reviewed', name });

async function owner(): Promise<Owner> {
  const t = await seedTenant(adminUrl);
  const token = await seedSession(adminUrl, t.accountId, 'owner');
  const o = { ...t, token };
  expect(
    (await call(o, 'PUT', 'menu/settings', { currency: 'EUR', sourceLocale: 'en' })).status,
  ).toBe(201);
  return o;
}

/** A publishable menu with one item and one allergen fact; returns the item and option ids. */
async function menu(o: Owner, name = 'Soup') {
  const m = (await call(o, 'POST', 'menus', { text: text('Dinner') })).body as { id: string };
  const c = (await call(o, 'POST', `menus/${m.id}/categories`, { text: text('Mains') })).body as {
    id: string;
  };
  const i = (
    await call(o, 'POST', `categories/${c.id}/items`, {
      text: text(name),
      price: { presentation: 'fixed', amountMinor: 900 },
      availability: 'available',
    })
  ).body as { id: string };
  expect(
    (
      await call(o, 'PUT', `items/${i.id}/allergens/milk`, {
        state: 'contains',
        expectedVersion: null,
      })
    ).status,
  ).toBe(200);
  const g = (
    await call(o, 'POST', `items/${i.id}/modifier-groups`, {
      text: text('Size'),
      required: false,
      minSelect: 0,
      maxSelect: 1,
      options: [{ text: text('Large'), priceDeltaMinor: 100, availability: 'available' }],
    })
  ).body as { id: string; options: string[] };
  return { item: i.id, option: g.options[0] as string };
}

const validate = async (o: Owner) => {
  const r = await call(o, 'POST', 'publication/validation', {});
  expect(r.status, r.text).toBe(200);
  return publicationValidationSchema.parse(r.body);
};

const publish = async (o: Owner) => {
  const { fingerprint } = await validate(o);
  return call(o, 'POST', 'publications', { fingerprint });
};

const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;

beforeAll(async () => {
  api = await startTestApp({ runtimeUrl, identity: identityConfig(await createIdps()) });
});

afterAll(async () => {
  await api.close();
});

describe('owner publication routes: authentication', () => {
  const routes: [string, string][] = [
    ['POST', 'publication/validation'],
    ['POST', 'publications'],
    ['GET', 'publications'],
  ];

  it.each(routes)(
    '%s %s refuses no session, no BFF credential, a forged and an operator session',
    async (m, p) => {
      const o = await owner();
      expectError(
        await send(
          m,
          `/owner/tenants/${o.slug}/${p}`,
          {},
          { 'x-platform-bff-credential': TEST_BFF_CREDENTIAL },
        ),
        401,
        'UNAUTHORIZED',
      );
      expect(
        (
          await send(
            m,
            `/owner/tenants/${o.slug}/${p}`,
            {},
            { authorization: `Session ${o.token}` },
          )
        ).status,
      ).toBe(401);
      expect(
        (await send(m, `/owner/tenants/${o.slug}/${p}`, {}, bffHeaders('A'.repeat(43)))).status,
      ).toBe(401);
      const op = await seedOperator(adminUrl);
      expect(
        (await send(m, `/owner/tenants/${o.slug}/${p}`, {}, bffHeaders(op.token))).status,
      ).toBe(401);
    },
  );

  it.each(routes)(
    "%s %s on another tenant's slug is 404, as for an unknown tenant",
    async (m, p) => {
      const o = await owner();
      const other = await owner();
      const body = m === 'POST' && p === 'publications' ? { fingerprint: 'a'.repeat(64) } : {};
      expectError(await call(o, m, p, body, other.slug), 404, 'NOT_FOUND');
      expectError(await call(o, m, p, body, 'no-such-tenant-z'), 404, 'NOT_FOUND');
    },
  );
});

describe('POST publication/validation', () => {
  it('returns the strict validation contract and writes nothing', async () => {
    const o = await owner();
    await menu(o);
    const v = await validate(o);
    expect(v.publishable).toBe(true);
    expect(v.fingerprint).toMatch(/^[0-9a-f]{64}$/);
    const rows = await adminQuery(
      adminUrl,
      "SELECT 1 FROM app.menu_activity WHERE tenant_id = $1 AND action = 'menu.published'",
      [o.tenantId],
    );
    expect(rows.rowCount).toBe(0);
  });

  it('refuses a body other than {} and any query string', async () => {
    const o = await owner();
    expectError(
      await call(o, 'POST', 'publication/validation', { tenantId: o.tenantId }),
      400,
      'BAD_REQUEST',
    );
    expectError(await call(o, 'POST', 'publication/validation?x=1', {}), 400, 'BAD_REQUEST');
  });
});

describe('POST publications', () => {
  it('201 with the new publication, 200 for the same state again (P-12)', async () => {
    const o = await owner();
    await menu(o);
    const first = await publish(o);
    expect(first.status, first.text).toBe(201);
    expect(publishResultSchema.parse(first.body)).toMatchObject({ sequence: 1, created: true });
    const again = await publish(o);
    expect(again.status).toBe(200);
    expect(again.body).toEqual({ ...(first.body as object), created: false });
  });

  it('409 for a stale fingerprint, 422 for a blocked state, 400 for a malformed request', async () => {
    const o = await owner();
    const { item } = await menu(o);
    const { fingerprint } = await validate(o);
    expect(
      (
        await call(o, 'PUT', `items/${item}/texts/hu`, {
          expectedVersion: 1,
          text: text('Leves', 'hu'),
        })
      ).status,
    ).toBe(200);
    expectError(await call(o, 'POST', 'publications', { fingerprint }), 409, 'CONFLICT');
    // Blocked: a second menu without source-locale text.
    await call(o, 'POST', 'menus', { text: text('Csak', 'hu') });
    const blocked = await validate(o);
    expect(blocked.publishable).toBe(false);
    expectError(
      await call(o, 'POST', 'publications', { fingerprint: blocked.fingerprint }),
      422,
      'UNPROCESSABLE_ENTITY',
    );
    for (const body of [
      {},
      { fingerprint: 'XYZ' },
      { fingerprint: blocked.fingerprint, sequence: 2 },
      { fingerprint: blocked.fingerprint, actorAccountId: o.accountId },
    ]) {
      expectError(await call(o, 'POST', 'publications', body), 400, 'BAD_REQUEST');
    }
    expectError(
      await call(o, 'POST', `publications?fingerprint=${blocked.fingerprint ?? ''}`, {
        fingerprint: blocked.fingerprint,
      }),
      400,
      'BAD_REQUEST',
    );
    expect(
      (
        await adminQuery(adminUrl, 'SELECT 1 FROM app.menu_publications WHERE tenant_id = $1', [
          o.tenantId,
        ])
      ).rowCount,
    ).toBe(0);
  });
});

describe('GET publications (read-only history)', () => {
  it('lists summaries newest first, in pages of 50, with no snapshot, actor or provenance', async () => {
    const o = await owner();
    const { option } = await menu(o);
    let version = 1;
    for (let k = 0; k < 52; k += 1) {
      const r = await call(o, 'PATCH', `modifier-options/${option}`, {
        expectedVersion: version,
        priceDeltaMinor: 100 + k + 1,
      });
      expect(r.status, r.text).toBe(200);
      version = (r.body as { version: number }).version;
      expect((await publish(o)).status).toBe(201);
    }
    const page = await call(o, 'GET', 'publications');
    expect(page.status).toBe(200);
    const first = publicationHistorySchema.parse(page.body);
    expect(first.publications.map((p) => p.sequence)).toEqual(
      Array.from({ length: 50 }, (_, i) => 52 - i),
    );
    expect(first.nextBefore).toBe(3);
    const rest = publicationHistorySchema.parse(
      (await call(o, 'GET', `publications?before=${String(first.nextBefore)}`)).body,
    );
    expect(rest).toEqual({
      publications: [
        expect.objectContaining({ sequence: 2 }),
        expect.objectContaining({ sequence: 1 }),
      ] as unknown,
      nextBefore: null,
    });
    expect(page.text).not.toContain(o.accountId);
    expect(page.text).not.toContain('snapshot');
    expectError(await call(o, 'GET', 'publications?before=0'), 400, 'BAD_REQUEST');
    expectError(await call(o, 'GET', 'publications?limit=5'), 400, 'BAD_REQUEST');
  });

  it('is empty before the first publication', async () => {
    const o = await owner();
    expect((await call(o, 'GET', 'publications')).body).toEqual({
      publications: [],
      nextBefore: null,
    });
  });
});

describe('GET /public/tenants/:slug/menu (P-13 – P-15, G-401)', () => {
  it('serves the active publication without allergen facts or internal ids, no-store, no session', async () => {
    const o = await owner();
    await menu(o, 'Gulyás');
    expect((await publish(o)).status).toBe(201);
    const r = await send('GET', `/public/tenants/${o.slug}/menu`);
    expect(r.status, r.text).toBe(200);
    const body = publicMenuSchema.parse(r.body);
    expect(body.menus[0]?.categories[0]?.items[0]?.texts[0]?.name).toBe('Gulyás');
    expect(r.text).not.toContain('allergen');
    expect(r.text).not.toContain('milk');
    expect(r.text).not.toContain('confirmedAt');
    expect(r.text).not.toMatch(UUID);
    expect(r.text).not.toContain('fingerprint');
    expect(r.text).not.toContain('sequence');
    expect(r.headers.get('cache-control')).toBe('no-store');
    expect(r.headers.get('x-request-id')).not.toBeNull();
  });

  it('never serves the draft: a change appears only after it is published', async () => {
    const o = await owner();
    const { item } = await menu(o, 'Before');
    await publish(o);
    expect(
      (await call(o, 'PUT', `items/${item}/texts/en`, { expectedVersion: 1, text: text('After') }))
        .status,
    ).toBe(200);
    const draft = await send('GET', `/public/tenants/${o.slug}/menu`);
    expect(draft.text).toContain('Before');
    expect(draft.text).not.toContain('After');
    await publish(o);
    const published = await send('GET', `/public/tenants/${o.slug}/menu`);
    expect(published.text).toContain('After');
    expect(published.text).not.toContain('Before'); // only the latest publication
  });

  it('answers the same 404 for unknown, malformed, never-published, suspended and retired tenants', async () => {
    const never = await owner();
    await menu(never);
    const suspended = await owner();
    await menu(suspended);
    await publish(suspended);
    const retired = await owner();
    await menu(retired);
    await publish(retired);
    await adminQuery(adminUrl, "UPDATE app.tenants SET status = 'suspended' WHERE id = $1", [
      suspended.tenantId,
    ]);
    await adminQuery(adminUrl, "UPDATE app.tenants SET status = 'retired' WHERE id = $1", [
      retired.tenantId,
    ]);
    const answers = [];
    for (const slug of [
      'no-such-tenant-q',
      'BAD%20SLUG',
      '..',
      never.slug,
      suspended.slug,
      retired.slug,
    ]) {
      const r = await send('GET', `/public/tenants/${slug}/menu`);
      expectError(r, 404, 'NOT_FOUND');
      answers.push((r.body as { error: { code: string; message: string } }).error.message);
    }
    expect(new Set(answers).size).toBe(1); // one indistinguishable answer
  });

  it('serves each tenant only its own publication', async () => {
    const a = await owner();
    const b = await owner();
    await menu(a, 'Alpha');
    await menu(b, 'Bravo');
    await publish(a);
    await publish(b);
    const ra = await send('GET', `/public/tenants/${a.slug}/menu`);
    const rb = await send('GET', `/public/tenants/${b.slug}/menu`);
    expect(ra.text).toContain('Alpha');
    expect(ra.text).not.toContain('Bravo');
    expect(rb.text).toContain('Bravo');
    expect(rb.text).not.toContain('Alpha');
  });

  it('falls under the existing public rate limit', async () => {
    const o = await owner();
    await menu(o);
    await publish(o);
    const limited = await startTestApp({
      runtimeUrl,
      identity: identityConfig(await createIdps()),
      rateLimits: {
        policies: {
          'public-tenant': { limit: 3, windowMs: 60_000 },
          owner: { limit: 100, windowMs: 60_000 },
          operator: { limit: 100, windowMs: 60_000 },
          session: { limit: 100, windowMs: 60_000 },
        },
        maxKeys: 1000,
      },
    });
    try {
      const statuses = [];
      for (let k = 0; k < 4; k += 1)
        statuses.push((await fetch(`${limited.url}/public/tenants/${o.slug}/menu`)).status);
      expect(statuses).toEqual([200, 200, 200, 429]);
    } finally {
      await limited.close();
    }
  });
});
