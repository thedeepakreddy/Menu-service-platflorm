// Phase 5 Run 1 e2e fixtures (synthetic). NOT production tooling. Run by provision-cli.ts.
//
// Published menus are NOT written here: the e2e seed project (tests/e2e/publish.setup.ts)
// creates and publishes them through the real owner API and the real publishing transaction.
// This file only seeds what that needs (tenants, owner accounts and live owner sessions) and the
// two states the supported path cannot produce:
//   - e2e-paused: a tenant that has a valid publication and is then suspended;
//   - e2e-large: a large valid snapshot for performance observation (see `largeSnapshot`);
//   - e2e-corrupt: an active tenant whose stored snapshot violates the v1 schema (an extra field)
//     while keeping a valid size and fingerprint, as a credential-level insertion could.
// Session tokens are random per run and are never written to the repository: provision-cli
// passes them to the e2e process the same way as the database URL.
//
// Only erasable TypeScript syntax and `.ts` imports, so Node 24 can run it directly.
import pg from 'pg';

import { seedSession } from './fixtures.ts';

/** Tenants the e2e seed project publishes through the owner API. */
export const PUBLISHED_FIXTURES = [
  { slug: 'e2e-menu', displayName: 'E2E Trattoria' },
  { slug: 'e2e-menu-hu', displayName: 'E2E Csárda' },
  { slug: 'e2e-sparse', displayName: 'E2E Pop-up' },
] as const;

const ISSUER = 'https://seed.e2e.invalid';

/** A valid v1 snapshot (strict schema), for the suspended fixture. */
const PAUSED_SNAPSHOT = JSON.stringify({
  currency: 'EUR',
  menus: [
    {
      categories: [
        {
          items: [
            {
              allergens: [],
              availability: 'available',
              flags: { featured: false, new: false, seasonal: false },
              mediaRef: null,
              modifierGroups: [],
              price: { amountMinor: 700, presentation: 'fixed' },
              texts: [
                {
                  altText: null,
                  description: null,
                  locale: 'en',
                  name: 'Paused soup',
                  shortDescription: null,
                  state: 'reviewed',
                },
              ],
            },
          ],
          subcategories: [],
          texts: [{ locale: 'en', name: 'Paused category', state: 'reviewed' }],
        },
      ],
      texts: [{ locale: 'en', name: 'Paused menu', state: 'reviewed' }],
    },
  ],
  schemaVersion: 1,
  sourceLocale: 'en',
});

/**
 * A large, valid v1 snapshot (Phase 5 Run 2 performance observation only): 4 menus × 10
 * categories × 50 items = 2,000 items, each with a Hungarian translation of every second item, a
 * short description and one modifier group of three options. Built here rather than through the
 * owner API because 2,000+ owner requests would exceed the owner rate limit, which is not changed
 * for tests. Content is synthetic.
 */
export const LARGE_ITEMS = 2_000;
function largeSnapshot(): string {
  const text = (name: string, locale = 'en') => ({ locale, name, state: 'reviewed' });
  const itemText = (name: string, locale: string) => ({
    altText: null,
    description: null,
    locale,
    name,
    shortDescription: `${name}: a short synthetic description for measurement`,
    state: 'reviewed',
  });
  const menus = Array.from({ length: 4 }, (_, m) => ({
    categories: Array.from({ length: 10 }, (_, c) => ({
      items: Array.from({ length: 50 }, (_, i) => {
        const n = `Item ${String(m + 1)}.${String(c + 1)}.${String(i + 1)}`;
        return {
          allergens: [],
          availability: i % 17 === 0 ? 'unavailable' : 'available',
          flags: { featured: i % 11 === 0, new: false, seasonal: i % 13 === 0 },
          mediaRef: null,
          modifierGroups: [
            {
              maxSelect: 1,
              minSelect: 1,
              options: ['S', 'M', 'L'].map((o, k) => ({
                availability: 'available',
                priceDeltaMinor: (k - 1) * 100,
                texts: [text(`Size ${o}`)],
              })),
              required: true,
              texts: [text('Size')],
            },
          ],
          price: { amountMinor: 500 + i * 10, presentation: 'fixed' },
          texts: [itemText(n, 'en'), ...(i % 2 === 0 ? [itemText(`Tétel ${n}`, 'hu')] : [])],
        };
      }),
      subcategories: [],
      texts: [text(`Category ${String(c + 1)}`), text(`Kategória ${String(c + 1)}`, 'hu')],
    })),
    texts: [text(`Menu ${String(m + 1)}`), text(`Étlap ${String(m + 1)}`, 'hu')],
  }));
  return JSON.stringify({ currency: 'EUR', menus, schemaVersion: 1, sourceLocale: 'en' });
}

const CORRUPT_SNAPSHOT = JSON.stringify({
  ...(JSON.parse(PAUSED_SNAPSHOT) as Record<string, unknown>),
  menus: [],
  unexpectedField: 'Corrupt marker',
});

async function ownedTenant(
  admin: pg.Client,
  slug: string,
  displayName: string,
): Promise<{ tenantId: string; accountId: string }> {
  const { rows } = await admin.query<{ tenant_id: string; account_id: string }>(
    `WITH a AS (INSERT INTO app.accounts (issuer, subject, kind) VALUES ($1, $2, 'owner') RETURNING id),
          t AS (INSERT INTO app.tenants (slug, display_name) VALUES ($2, $3) RETURNING id),
          m AS (INSERT INTO app.memberships (tenant_id, account_id) SELECT t.id, a.id FROM t, a
                RETURNING tenant_id, account_id)
     SELECT tenant_id, account_id FROM m`,
    [ISSUER, slug, displayName],
  );
  const row = rows[0];
  if (row === undefined) throw new Error(`could not seed ${slug}`);
  return { tenantId: row.tenant_id, accountId: row.account_id };
}

async function storePublication(
  admin: pg.Client,
  tenantId: string,
  accountId: string,
  body: string,
  activeItems = 1,
) {
  await admin.query(
    `INSERT INTO app.menu_publications (tenant_id, id, sequence, fingerprint, schema_version,
       snapshot, serialized_bytes, active_items, actor_account_id)
     SELECT $1, gen_random_uuid(), 1, encode(sha256(convert_to($2, 'UTF8')), 'hex'), 1,
            convert_to($2, 'UTF8'), octet_length(convert_to($2, 'UTF8')), $4, $3`,
    [tenantId, body, accountId, activeItems],
  );
}

/** Seeds the Run 1 fixtures; returns `{ slug: sessionToken }` for the published fixtures. */
export async function seedPublicMenuFixtures(adminUrl: string): Promise<Record<string, string>> {
  const admin = new pg.Client({ connectionString: adminUrl });
  await admin.connect();
  const sessions: Record<string, string> = {};
  try {
    for (const f of PUBLISHED_FIXTURES) {
      const { accountId } = await ownedTenant(admin, f.slug, f.displayName);
      // Long enough for the seed project, which runs first; nothing else uses these sessions.
      sessions[f.slug] = await seedSession(adminUrl, accountId, 'owner', { absoluteSeconds: 3600 });
    }
    const paused = await ownedTenant(admin, 'e2e-paused', 'E2E Paused Venue');
    await storePublication(admin, paused.tenantId, paused.accountId, PAUSED_SNAPSHOT);
    await admin.query(`UPDATE app.tenants SET status = 'suspended' WHERE id = $1`, [
      paused.tenantId,
    ]);
    const large = await ownedTenant(admin, 'e2e-large', 'E2E Large Venue');
    await storePublication(admin, large.tenantId, large.accountId, largeSnapshot(), LARGE_ITEMS);
    const corrupt = await ownedTenant(admin, 'e2e-corrupt', 'E2E Corrupt Venue');
    await storePublication(admin, corrupt.tenantId, corrupt.accountId, CORRUPT_SNAPSHOT);
  } finally {
    await admin.end();
  }
  return sessions;
}
