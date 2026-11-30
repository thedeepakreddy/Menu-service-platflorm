// Phase 5 Run 2 — the complete customer menu's data, over HTTP through the real application, as
// the restricted runtime role (Doc 03 §7, §8, §15; P-5, P-13 – P-15; D-048, D-049, D-051; G-401).
// A bilingual menu with descriptions, flags, modifier groups, signed option deltas, unavailable
// records and a partial translation is created and published through MenuService (the code the
// owner routes call). The public menu must carry every Run 2 field exactly as published, carry a
// missing translation as ABSENT (never copied from another locale), and nothing else.
import { publicMenuSchema } from '@platform/contracts';
import type { PublicMenu } from '@platform/contracts';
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

const text = (name: string, locale = 'en', state = 'reviewed') => ({ locale, state, name });

async function tenant(): Promise<T> {
  const t = await seedTenant(adminUrl);
  const actor = { accountId: t.accountId, tenantSlug: t.slug };
  await menus.createSettings(actor, { currency: 'EUR', sourceLocale: 'en' });
  return { ...t, actor };
}

const publish = async (t: T) =>
  menus.publish(t.actor, { fingerprint: (await menus.validatePublication(t.actor)).fingerprint });

async function publicMenu(slug: string): Promise<{ status: number; raw: string }> {
  const res = await fetch(`${api.url}/public/tenants/${slug}/menu`);
  return { status: res.status, raw: await res.text() };
}

/** A bilingual menu with every Run 2 field; returns nothing the test does not need. */
async function bilingual(t: T, tag: string) {
  const m = await menus.createMenu(t.actor, { text: text(`${tag} Lunch`) });
  await menus.saveMenuText(t.actor, m.id, { text: text(`${tag} Ebéd`, 'hu'), expectedVersion: 1 });
  const c = await menus.createCategory(t.actor, m.id, { text: text(`${tag} Starters`) });
  const soup = await menus.createItem(t.actor, c.id, {
    text: {
      ...text(`${tag} Soup`),
      shortDescription: `${tag} short`,
      description: `${tag} line one\nline two`,
      altText: `${tag} alt`,
    },
    price: { presentation: 'from', amountMinor: 1200 },
    availability: 'available',
    mediaRef: `media:${tag}`,
    flags: { featured: true, new: false, seasonal: true },
  });
  await menus.confirmAllergen(t.actor, soup.id, 'milk', {
    state: 'contains',
    expectedVersion: null,
  });
  const g = await menus.createModifierGroup(t.actor, soup.id, {
    text: text(`${tag} Size`),
    required: true,
    minSelect: 1,
    maxSelect: 2,
    options: [
      { text: text(`${tag} Small`), priceDeltaMinor: -9_999_999, availability: 'available' },
      { text: text(`${tag} Large`), priceDeltaMinor: 9_999_999, availability: 'unavailable' },
    ],
  });
  // A Hungarian draft translation of the item WITHOUT a description, and of one option only.
  const item = (await menus.getMenuTree(t.actor, m.id)).categories[0]?.items[0];
  await menus.saveItemText(t.actor, soup.id, {
    text: {
      ...text(`${tag} Leves`, 'hu', 'draft'),
      shortDescription: `${tag} rövid`,
      altText: 'x',
    },
    expectedVersion: item?.version ?? 0,
  });
  await menus.saveModifierOptionText(t.actor, g.options[0], {
    text: text(`${tag} Kicsi`, 'hu'),
    expectedVersion: 1,
  });
  await menus.createItem(t.actor, c.id, {
    text: text(`${tag} Bread`),
    price: { presentation: 'price_on_request' },
    availability: 'unavailable',
  });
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

describe('Run 2 content delivered exactly as published', () => {
  let t: T;
  let menu: PublicMenu;
  let raw: string;

  beforeAll(async () => {
    t = await tenant();
    await bilingual(t, 'R2');
    await publish(t);
    const r = await publicMenu(t.slug);
    expect(r.status).toBe(200);
    raw = r.raw;
    menu = publicMenuSchema.parse(JSON.parse(raw));
  });

  it('menu and category texts per locale; a missing locale is absent, never copied', () => {
    expect(menu.menus[0]?.texts).toEqual([text('R2 Lunch'), text('R2 Ebéd', 'hu')]);
    expect(menu.menus[0]?.categories[0]?.texts).toEqual([text('R2 Starters')]);
  });

  it('item texts: descriptions with line breaks; the translation keeps its own (null) description and draft state', () => {
    const soup = menu.menus[0]?.categories[0]?.items[0];
    expect(soup?.texts).toEqual([
      {
        ...text('R2 Soup'),
        shortDescription: 'R2 short',
        description: 'R2 line one\nline two',
        altText: 'R2 alt',
      },
      {
        ...text('R2 Leves', 'hu', 'draft'),
        shortDescription: 'R2 rövid',
        description: null,
        altText: 'x',
      },
    ]);
  });

  it('price, availability and flags exactly', () => {
    const [soup, bread] = menu.menus[0]?.categories[0]?.items ?? [];
    expect([soup?.price, soup?.availability, soup?.flags]).toEqual([
      { presentation: 'from', amountMinor: 1200 },
      'available',
      { featured: true, new: false, seasonal: true },
    ]);
    expect([bread?.price, bread?.availability]).toEqual([
      { presentation: 'price_on_request', amountMinor: null },
      'unavailable',
    ]);
  });

  it('modifier groups and options at the delta bounds, with a partial option translation', () => {
    const group = menu.menus[0]?.categories[0]?.items[0]?.modifierGroups[0];
    expect(group).toEqual({
      texts: [text('R2 Size')],
      required: true,
      minSelect: 1,
      maxSelect: 2,
      options: [
        {
          texts: [text('R2 Small'), text('R2 Kicsi', 'hu')],
          priceDeltaMinor: -9_999_999,
          availability: 'available',
        },
        { texts: [text('R2 Large')], priceDeltaMinor: 9_999_999, availability: 'unavailable' },
      ],
    });
  });

  it('no allergen fact, media reference, id or publication metadata (G-401, D-048)', () => {
    for (const forbidden of ['allergen', 'milk', 'contains', 'mediaRef', 'media:R2', t.tenantId]) {
      expect(raw).not.toContain(forbidden);
    }
    expect(raw).not.toMatch(/"(id|sequence|fingerprint|publishedAt|confirmedAt|actor\w*)"/);
    expect(raw).not.toMatch(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/);
  });
});

describe('Run 2 isolation and fail-closed', () => {
  it('two bilingual tenants each get only their own texts, in every locale', async () => {
    const a = await tenant();
    const b = await tenant();
    await bilingual(a, 'Alpha');
    await bilingual(b, 'Bravo');
    await publish(a);
    await publish(b);
    const ra = (await publicMenu(a.slug)).raw;
    const rb = (await publicMenu(b.slug)).raw;
    expect(ra).toContain('Alpha Ebéd');
    expect(ra).not.toContain('Bravo');
    expect(rb).toContain('Bravo Kicsi');
    expect(rb).not.toContain('Alpha');
  });

  it.each([
    [
      'an unknown field on an option',
      (s: PublicMenuLike) => {
        optionOf(s).extra = 'x';
      },
    ],
    [
      'an unknown text locale',
      (s: PublicMenuLike) => {
        menuOf(s).texts.push({ locale: 'de', state: 'reviewed', name: 'Mittag' });
      },
    ],
    [
      'a dietary label on an item',
      (s: PublicMenuLike) => {
        itemOf(s).dietary = ['vegan'];
      },
    ],
    [
      'an unknown flag',
      (s: PublicMenuLike) => {
        itemOf(s).flags.spicy = true;
      },
    ],
  ])('a stored snapshot with %s is a generic 500, never a partial menu', async (_n, corrupt) => {
    const t = await tenant();
    await bilingual(t, 'Bad');
    await publish(t);
    const stored = await adminQuery<{ snapshot: Buffer }>(
      adminUrl,
      'SELECT snapshot FROM app.menu_publications WHERE tenant_id = $1',
      [t.tenantId],
    );
    const snapshot = JSON.parse(
      (stored.rows[0]?.snapshot as Buffer).toString('utf8'),
    ) as PublicMenuLike;
    corrupt(snapshot);
    const body = JSON.stringify(snapshot);
    await adminQuery(
      adminUrl,
      `INSERT INTO app.menu_publications (tenant_id, id, sequence, fingerprint, schema_version,
         snapshot, serialized_bytes, active_items, actor_account_id)
       SELECT $1, gen_random_uuid(), 2, encode(sha256(convert_to($2, 'UTF8')), 'hex'), 1,
              convert_to($2, 'UTF8'), octet_length(convert_to($2, 'UTF8')), 2, $3`,
      [t.tenantId, body, t.accountId],
    );
    const r = await publicMenu(t.slug);
    expect(r.status).toBe(500);
    expect(r.raw).not.toMatch(/Bad |Mittag|vegan|spicy/);
  });
});

type Json = Record<string, unknown>;
type PublicMenuLike = {
  menus: (Json & {
    texts: Json[];
    categories: (Json & {
      items: (Json & { flags: Json; modifierGroups: (Json & { options: Json[] })[] })[];
    })[];
  })[];
};
const menuOf = (s: PublicMenuLike) => s.menus[0] as PublicMenuLike['menus'][number];
const itemOf = (s: PublicMenuLike) =>
  menuOf(s).categories[0]
    ?.items[0] as PublicMenuLike['menus'][number]['categories'][number]['items'][number];
const optionOf = (s: PublicMenuLike) => itemOf(s).modifierGroups[0]?.options[0] as Json;
