// Phase 5 Run 1 e2e fixtures (synthetic). NOT production tooling. Run by provision-cli.ts.
//
// Published menus are NOT written here: the e2e seed project (tests/e2e/publish.setup.ts)
// creates and publishes them through the real owner API and the real publishing transaction.
// This file only seeds what that needs (tenants, owner accounts and live owner sessions) and the
// two states the supported path cannot produce:
//   - e2e-paused: a tenant that has a valid publication and is then suspended;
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
) {
  await admin.query(
    `INSERT INTO app.menu_publications (tenant_id, id, sequence, fingerprint, schema_version,
       snapshot, serialized_bytes, active_items, actor_account_id)
     SELECT $1, gen_random_uuid(), 1, encode(sha256(convert_to($2, 'UTF8')), 'hex'), 1,
            convert_to($2, 'UTF8'), octet_length(convert_to($2, 'UTF8')), 1, $3`,
    [tenantId, body, accountId],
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
    const corrupt = await ownedTenant(admin, 'e2e-corrupt', 'E2E Corrupt Venue');
    await storePublication(admin, corrupt.tenantId, corrupt.accountId, CORRUPT_SNAPSHOT);
  } finally {
    await admin.end();
  }
  return sessions;
}
