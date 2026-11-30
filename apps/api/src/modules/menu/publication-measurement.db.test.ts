// R-2 (post-Phase 8a review): public menu resource measurement. MEASUREMENT ONLY: no limit,
// rate limit, cache, compression, timeout or contract is changed. Results are written to
// PUBLICATION_MEASUREMENTS_FILE when set (evidence for the review); assertions only check that
// the measured requests succeed within the existing contract.
import { appendFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';

import { publicMenuSchema } from '@platform/contracts';
import { afterAll, beforeAll, describe, expect, inject, it } from 'vitest';

import { createIdps, identityConfig, NO_LIMITS, startTestApp } from '../../../test/db/app.js';
import type { TestApp } from '../../../test/db/app.js';
import { adminQuery, seedTenant } from '../../../test/db/fixtures.js';
import { createDatabase } from '../../infrastructure/database/database.js';
import type { Db } from '../../infrastructure/database/database.js';
import { TenancyService } from '../tenancy/index.js';
import { MenuService } from './menu.service.js';
import { publicMenuFromBytes } from './publication-public.js';

const { adminUrl, runtimeUrl } = inject('database');

let db: Db;
let menus: MenuService;
let api: TestApp;
const measured: Record<string, unknown> = {};

async function q<R extends Record<string, unknown>>(text: string, values: unknown[] = []) {
  return (await adminQuery<R>(adminUrl, text, values)).rows;
}

/** A published tenant with `items` items, descriptions of `description` chars, `facts` facts. */
async function publishedTenant(items: number, description: number, facts: number) {
  const t = await seedTenant(adminUrl);
  const actor = { accountId: t.accountId, tenantSlug: t.slug };
  await menus.createSettings(actor, { currency: 'EUR', sourceLocale: 'en' });
  const [menu] = await q<{ id: string }>(
    `INSERT INTO app.menus (tenant_id, id, position) VALUES ($1, gen_random_uuid(), 0) RETURNING id`,
    [t.tenantId],
  );
  await q(
    `INSERT INTO app.menu_texts (tenant_id, menu_id, locale, state, name)
     VALUES ($1, $2, 'en', 'reviewed', 'Menu'), ($1, $2, 'hu', 'reviewed', 'Étlap')`,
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
     SELECT i.tenant_id, i.id, l, 'reviewed', 'Item ' || i.position, repeat('é', $2::int)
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
            unnest((ARRAY['eggs', 'fish', 'milk', 'nuts', 'celery', 'mustard', 'sesame_seeds', 'lupin',
                          'molluscs', 'peanuts', 'soybeans', 'crustaceans', 'cereals_containing_gluten',
                          'sulphur_dioxide_and_sulphites'])[1:$2]) a
       WHERE c.menu_id = $1`,
      [menu?.id, facts, t.accountId],
    );
  }
  const validation = await menus.validatePublication(actor);
  expect(validation.publishable).toBe(true);
  await menus.publish(actor, { fingerprint: validation.fingerprint });
  const [stored] = await q<{ snapshot: Buffer }>(
    'SELECT snapshot FROM app.menu_publications WHERE tenant_id = $1 ORDER BY sequence DESC LIMIT 1',
    [t.tenantId],
  );
  return { slug: t.slug, snapshotBytes: validation.serializedBytes, stored: stored?.snapshot };
}

const percentile = (values: number[], p: number) => {
  const sorted = [...values].sort((a, b) => a - b);
  return Math.round(
    sorted[Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length))] ?? 0,
  );
};

async function measure(label: string, items: number, description: number, facts: number) {
  const { slug, snapshotBytes, stored } = await publishedTenant(items, description, facts);
  if (stored === undefined) throw new Error('fixture');
  // Server-side cost of one public read's CPU part: parse the stored bytes, validate, project.
  const parseMs: number[] = [];
  const heapBefore = process.memoryUsage().heapUsed;
  for (let k = 0; k < 20; k += 1) {
    const start = performance.now();
    publicMenuFromBytes(stored);
    parseMs.push(performance.now() - start);
  }
  const heapAfter = process.memoryUsage().heapUsed;
  // End-to-end over HTTP, sequential.
  const latency: number[] = [];
  let body = '';
  for (let k = 0; k < 20; k += 1) {
    const start = performance.now();
    const res = await fetch(`${api.url}/public/tenants/${slug}/menu`);
    body = await res.text();
    latency.push(performance.now() - start);
    expect(res.status).toBe(200);
    expect(res.headers.get('cache-control')).toBe('no-store');
    expect(res.headers.get('content-encoding')).toBeNull(); // no compression today
  }
  expect(publicMenuSchema.safeParse(JSON.parse(body)).success).toBe(true);
  // Ten concurrent requests.
  const rssBefore = process.memoryUsage().rss;
  const startConcurrent = performance.now();
  const bodies = await Promise.all(
    Array.from({ length: 10 }, async () =>
      (await fetch(`${api.url}/public/tenants/${slug}/menu`)).text(),
    ),
  );
  const concurrentMs = performance.now() - startConcurrent;
  const rssAfter = process.memoryUsage().rss;
  expect(bodies.every((b) => b.length === body.length)).toBe(true);
  const responseBytes = Buffer.byteLength(body, 'utf8');
  measured[label] = {
    items,
    facts,
    snapshotBytes,
    responseBytes,
    gzipBytes: gzipSync(body).length, // evidence only: no compression is enabled
    parseValidateProjectMs: { p50: percentile(parseMs, 50), p95: percentile(parseMs, 95) },
    httpMs: { p50: percentile(latency, 50), p95: percentile(latency, 95) },
    concurrent10Ms: Math.round(concurrentMs),
    heapDeltaMB: Math.round((heapAfter - heapBefore) / 1e6),
    rssDeltaMB: Math.round((rssAfter - rssBefore) / 1e6),
  };
}

beforeAll(async () => {
  db = createDatabase({ connectionString: runtimeUrl, maxConnections: 6 });
  menus = new MenuService(db, new TenancyService(db));
  // The test app runs in this process, so its CPU and memory are this process's.
  api = await startTestApp({
    runtimeUrl,
    identity: identityConfig(await createIdps()),
    rateLimits: NO_LIMITS,
  });
});

afterAll(async () => {
  const file = process.env.PUBLICATION_MEASUREMENTS_FILE;
  if (file !== undefined) appendFileSync(file, `${JSON.stringify({ r2: measured })}\n`);
  await api.close();
  await db.destroy();
});

describe('R-2: public menu cost (measurement only)', () => {
  it('a representative menu (150 items, 7 facts each)', async () => {
    await measure('representative', 150, 80, 7);
  });

  it('the largest public response the 4 MiB snapshot allows (2,000 items, long texts, no facts)', async () => {
    // 'é' is two UTF-8 bytes: 2 locales × 408 characters ≈ 1.6 KB of description per item.
    await measure('maximum', 2_000, 408, 0);
    const max = measured.maximum as { snapshotBytes: number };
    expect(max.snapshotBytes).toBeGreaterThan(3_900_000);
    expect(max.snapshotBytes).toBeLessThanOrEqual(4_194_304);
  });
});
