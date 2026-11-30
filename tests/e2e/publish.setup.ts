// Phase 5 Run 1 e2e seed: builds and publishes the menu fixtures through the REAL owner API and
// publishing transaction (owner session, BFF credential, M4.4 routes, 8a.3 validation and
// publish), so the customer pages are tested against genuinely published snapshots, not
// hand-made rows. Tenants, owners and sessions come from apps/api/test/db/e2e-seed.ts; the
// per-run session tokens arrive in E2E_SEED_OWNER_SESSIONS and are never written to disk.
//
// Re-runnable: a tenant whose menu is already public is left as it is.
import { expect, request, test as setup } from '@playwright/test';
import type { APIRequestContext } from '@playwright/test';

import { API_ORIGIN, E2E_BFF_CREDENTIAL } from './e2e-env.js';
import { LONG_ITEM_NAME } from './menu-fixture-data.js';

type Text = { locale: 'en' | 'hu'; state: 'draft' | 'reviewed'; name: string };
const en = (name: string): Text => ({ locale: 'en', state: 'reviewed', name });
const hu = (name: string, state: Text['state'] = 'reviewed'): Text => ({
  locale: 'hu',
  state,
  name,
});

function sessions(): Record<string, string> {
  const raw = process.env.E2E_SEED_OWNER_SESSIONS;
  if (raw === undefined || raw === '') {
    throw new Error(
      'E2E_SEED_OWNER_SESSIONS is required (printed by apps/api/test/db/provision-cli.ts)',
    );
  }
  return JSON.parse(raw) as Record<string, string>;
}

class Owner {
  constructor(
    private readonly api: APIRequestContext,
    private readonly slug: string,
  ) {}

  async call<R = unknown>(method: string, path: string, body?: unknown): Promise<R> {
    const res = await this.api.fetch(`/owner/tenants/${this.slug}/${path}`, {
      method,
      ...(body === undefined ? {} : { data: body }),
    });
    expect(res.status(), `${method} ${path}: ${await res.text()}`).toBeLessThan(300);
    return (res.status() === 204 ? undefined : await res.json()) as R;
  }

  menu = (text: Text) => this.call<{ id: string }>('POST', 'menus', { text });
  category = (menuId: string, text: Text, parentId?: string) =>
    this.call<{ id: string }>('POST', `menus/${menuId}/categories`, {
      text,
      ...(parentId === undefined ? {} : { parentId }),
    });
  item = (categoryId: string, body: Record<string, unknown>) =>
    this.call<{ id: string; version: number }>('POST', `categories/${categoryId}/items`, body);

  async publish() {
    const v = await this.call<{ fingerprint: string; publishable: boolean }>(
      'POST',
      'publication/validation',
      {},
    );
    expect(v.publishable).toBe(true);
    await this.call('POST', 'publications', { fingerprint: v.fingerprint });
  }
}

const fixed = (amountMinor: number) => ({ presentation: 'fixed', amountMinor });

/**
 * e2e-menu: every rendering case of Runs 1 and 2 (structure, every price form, unavailable item
 * and option, flags, descriptions, modifier groups with signed deltas, a partial Hungarian
 * translation), plus data that must NOT be shown: alt text and a media reference (D-048.3) and
 * confirmed allergen facts (G-401).
 */
async function trattoria(o: Owner) {
  await o.call('PUT', 'menu/settings', { currency: 'EUR', sourceLocale: 'en' });
  const lunch = await o.menu(en('Lunch'));
  const starters = await o.category(lunch.id, en('Starters'));
  const soup = await o.item(starters.id, {
    text: {
      ...en('Tomato soup'),
      shortDescription: 'Slow-cooked with basil',
      description: 'Served with toasted bread.\nA smaller bowl is available.',
      altText: 'ALT-TEXT-MARKER',
    },
    price: fixed(650),
    availability: 'available',
    mediaRef: 'media:e2e-soup-photo',
    flags: { featured: true, new: true, seasonal: false },
  });
  // Confirmed allergen facts: stored and published, never public (G-401).
  await o.call('PUT', `items/${soup.id}/allergens/milk`, {
    state: 'contains',
    expectedVersion: null,
  });
  await o.call('PUT', `items/${soup.id}/allergens/celery`, {
    state: 'confirmed_absent',
    expectedVersion: null,
  });
  const size = await o.call<{ id: string; options: string[] }>(
    'POST',
    `items/${soup.id}/modifier-groups`,
    {
      text: en('Size'),
      required: true,
      minSelect: 1,
      maxSelect: 1,
      options: [
        { text: en('Small'), priceDeltaMinor: -50, availability: 'available' },
        { text: en('Regular'), priceDeltaMinor: 0, availability: 'available' },
        { text: en('Large'), priceDeltaMinor: 150, availability: 'unavailable' },
      ],
    },
  );
  await o.item(starters.id, {
    text: en('Bread basket'),
    price: { presentation: 'price_on_request' },
    availability: 'available',
  });
  const mains = await o.category(lunch.id, en('Mains'));
  const pasta = await o.category(lunch.id, en('Pasta'), mains.id);
  const spaghetti = await o.item(pasta.id, {
    text: { ...en('Spaghetti al pomodoro'), shortDescription: 'Fresh tomatoes and olive oil' },
    price: { presentation: 'from', amountMinor: 1200 },
    availability: 'available',
    flags: { featured: false, new: false, seasonal: true },
  });
  await o.call('POST', `items/${spaghetti.id}/modifier-groups`, {
    text: en('Extras'),
    required: false,
    minSelect: 0,
    maxSelect: 2,
    options: [
      { text: en('Parmesan'), priceDeltaMinor: 100, availability: 'available' },
      { text: en('Chili oil'), priceDeltaMinor: 0, availability: 'available' },
    ],
  });
  await o.item(pasta.id, { text: en('Lasagne'), price: fixed(1450), availability: 'unavailable' });
  await o.category(lunch.id, en('Seasonal specials'), mains.id); // empty on purpose
  const desserts = await o.category(lunch.id, en('Desserts'));
  await o.item(desserts.id, {
    text: en(LONG_ITEM_NAME),
    price: fixed(990),
    availability: 'available',
  });
  const drinks = await o.menu(en('Drinks'));
  const coffee = await o.category(drinks.id, en('Coffee'));
  await o.item(coffee.id, { text: en('Espresso'), price: fixed(250), availability: 'available' });
  // A partial Hungarian translation (the owner's own text, some of it draft). Everything else
  // stays untranslated: Run 2 shows it in English and says so (D-051).
  const v = (id: string) => versionOf(o, lunch.id, id);
  await o.call('PUT', `menus/${lunch.id}/texts/hu`, {
    expectedVersion: await versionOf(o, null, lunch.id),
    text: hu('Ebéd'),
  });
  await o.call('PUT', `categories/${starters.id}/texts/hu`, {
    expectedVersion: await v(starters.id),
    text: hu('Előételek'),
  });
  await o.call('PUT', `items/${soup.id}/texts/hu`, {
    expectedVersion: await v(soup.id),
    text: {
      ...hu('Paradicsomleves', 'draft'),
      shortDescription: 'Bazsalikommal, lassan főzve',
      altText: 'ALT-TEXT-MARKER-HU',
    },
  });
  await o.call('PUT', `modifier-groups/${size.id}/texts/hu`, {
    expectedVersion: await v(size.id),
    text: hu('Méret'),
  });
  for (const [option, name] of [
    [size.options[0], 'Kicsi'],
    [size.options[2], 'Nagy'],
  ] as const) {
    await o.call('PUT', `modifier-options/${option ?? ''}/texts/hu`, {
      expectedVersion: await v(option ?? ''),
      text: hu(name),
    });
  }
  await o.publish();
}

/**
 * The current version of any record, read from the owner API (menu-owner-api.md §5): the menu
 * list when `menuId` is null, otherwise that menu's tree.
 */
async function versionOf(o: Owner, menuId: string | null, id: string): Promise<number> {
  const root: unknown = await o.call('GET', menuId === null ? 'menus' : `menus/${menuId}`);
  const stack: unknown[] = [root];
  while (stack.length > 0) {
    const node = stack.pop();
    if (Array.isArray(node)) {
      const items: unknown[] = node;
      stack.push(...items);
    } else if (node !== null && typeof node === 'object') {
      const record = node as { id?: unknown; version?: unknown };
      if (record.id === id && typeof record.version === 'number') return record.version;
      stack.push(...(Object.values(node) as unknown[]));
    }
  }
  throw new Error(`record ${id} not found`);
}

/** e2e-menu-hu: a Hungarian-source, forint-priced venue (isolation and formatting). */
async function csarda(o: Owner) {
  await o.call('PUT', 'menu/settings', { currency: 'HUF', sourceLocale: 'hu' });
  const m = await o.menu(hu('Ebéd'));
  const soups = await o.category(m.id, hu('Levesek'));
  await o.item(soups.id, {
    text: hu('Gulyásleves'),
    price: fixed(249_000),
    availability: 'available',
  });
  await o.publish();
}

/** e2e-sparse: a publication without a single item (the neutral "nothing listed" state). */
async function popUp(o: Owner) {
  await o.call('PUT', 'menu/settings', { currency: 'EUR', sourceLocale: 'en' });
  const m = await o.menu(en('Coming soon'));
  await o.category(m.id, en('Specials'));
  await o.publish();
}

const BUILDERS: Record<string, (o: Owner) => Promise<void>> = {
  'e2e-menu': trattoria,
  'e2e-menu-hu': csarda,
  'e2e-sparse': popUp,
};

setup('publish the menu fixtures through the owner API', async () => {
  const tokens = sessions();
  for (const [slug, build] of Object.entries(BUILDERS)) {
    const token = tokens[slug];
    expect(token, `no seeded session for ${slug}`).toBeDefined();
    const api = await request.newContext({
      baseURL: API_ORIGIN,
      extraHTTPHeaders: {
        authorization: `Session ${token ?? ''}`,
        'x-platform-bff-credential': E2E_BFF_CREDENTIAL,
        // Each owner its own owner-API budget, apart from every browser visitor.
        'x-platform-client-address': `192.0.2.${String(10 + Object.keys(BUILDERS).indexOf(slug))}`,
      },
    });
    try {
      const existing = await api.fetch(`/public/tenants/${slug}/menu`);
      if (existing.status() === 200) continue; // already published by an earlier run
      await build(new Owner(api, slug));
      expect((await api.fetch(`/public/tenants/${slug}/menu`)).status()).toBe(200);
    } finally {
      await api.dispose();
    }
  }
});
