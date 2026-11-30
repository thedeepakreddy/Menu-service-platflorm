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

/** e2e-menu: every Run 1 rendering case, plus Run 2 and G-401 data that must NOT be shown. */
async function trattoria(o: Owner) {
  await o.call('PUT', 'menu/settings', { currency: 'EUR', sourceLocale: 'en' });
  const lunch = await o.menu(en('Lunch'));
  const starters = await o.category(lunch.id, en('Starters'));
  const soup = await o.item(starters.id, {
    text: {
      ...en('Tomato soup'),
      shortDescription: 'SHORT-DESCRIPTION-MARKER',
      description: 'LONG-DESCRIPTION-MARKER',
      altText: 'ALT-TEXT-MARKER',
    },
    price: fixed(650),
    availability: 'available',
    mediaRef: 'media:e2e-soup-photo',
    flags: { featured: true, new: true, seasonal: false },
  });
  // Confirmed allergen facts (G-401: never public) and a modifier group (Run 2).
  await o.call('PUT', `items/${soup.id}/allergens/milk`, {
    state: 'contains',
    expectedVersion: null,
  });
  await o.call('PUT', `items/${soup.id}/allergens/celery`, {
    state: 'confirmed_absent',
    expectedVersion: null,
  });
  await o.call('POST', `items/${soup.id}/modifier-groups`, {
    text: en('OPTION-GROUP-MARKER'),
    required: false,
    minSelect: 0,
    maxSelect: 1,
    options: [{ text: en('OPTION-MARKER'), priceDeltaMinor: 150, availability: 'available' }],
  });
  await o.item(starters.id, {
    text: en('Bread basket'),
    price: { presentation: 'price_on_request' },
    availability: 'available',
  });
  const mains = await o.category(lunch.id, en('Mains'));
  const pasta = await o.category(lunch.id, en('Pasta'), mains.id);
  await o.item(pasta.id, {
    text: en('Spaghetti al pomodoro'),
    price: { presentation: 'from', amountMinor: 1200 },
    availability: 'available',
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
  // A Hungarian draft translation: Run 1 shows the source locale only.
  await o.call('PUT', `items/${soup.id}/texts/hu`, {
    expectedVersion: await itemVersion(o, lunch.id, soup.id),
    text: { ...hu('Paradicsomleves', 'draft'), altText: 'ALT-TEXT-MARKER-HU' },
  });
  await o.publish();
}

/** The current version of an item, read from the owner menu tree (menu-owner-api.md §5). */
async function itemVersion(o: Owner, menuId: string, itemId: string): Promise<number> {
  type Tree = { categories: { items: { id: string; version: number }[] }[] };
  const tree = await o.call<Tree>('GET', `menus/${menuId}`);
  const found = tree.categories.flatMap((c) => c.items).find((i) => i.id === itemId);
  if (found === undefined) throw new Error(`item ${itemId} not found`);
  return found.version;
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
        // Its own owner-API budget, apart from every browser visitor.
        'x-platform-client-address': '192.0.2.10',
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
