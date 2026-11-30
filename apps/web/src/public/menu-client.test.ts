// Published menu client (Phase 5 Run 1; P-13 – P-15; D-048, D-049; G-401): only a reply that
// satisfies the strict public contract is ever returned; "not published" is a 404 only; every
// other outcome is the generic error state, with no retry.
import type { PublicMenu } from '@platform/contracts';
import { describe, expect, it } from 'vitest';

import { MENU } from '../../test/public-menu-fixture';
import { createMenuClient } from './menu-client';
import { PublicApiUnavailableError } from './tenant-resolver';

type Call = { url: string; init: RequestInit | undefined };

function fakeApi(response: () => Response | Promise<Response>) {
  const calls: Call[] = [];
  const fetchFn = ((url: string, init?: RequestInit) => {
    calls.push({ url, init });
    return Promise.resolve(response());
  }) as unknown as typeof fetch;
  return { calls, fetchFn };
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
const input = (slug = 'cafe-roma', ...raw: [string | undefined] | []) => ({
  slug,
  rawSegment: raw.length === 0 ? slug : raw[0],
  clientAddress: '198.51.100.7',
});
const client = (fetchFn: typeof fetch, ...credential: [string | undefined] | []) =>
  createMenuClient({
    apiOrigin: 'http://api.test',
    bffCredential: credential.length === 0 ? 'bff' : credential[0],
    fetch: fetchFn,
  });

const item = (menu: PublicMenu) => menu.menus[0]?.categories[0]?.items[0] as object;

describe('published menu', () => {
  it('returns the validated menu, asks for exactly this slug, and never caches', async () => {
    const api = fakeApi(() => json(MENU));
    expect(await client(api.fetchFn)(input())).toEqual({ kind: 'published', menu: MENU });
    expect(api.calls).toHaveLength(1);
    expect(api.calls[0]?.url).toBe('http://api.test/public/tenants/cafe-roma/menu');
    expect(api.calls[0]?.init?.cache).toBe('no-store');
    expect(api.calls[0]?.init?.redirect).toBe('error');
    expect(api.calls[0]?.init?.signal).toBeInstanceOf(AbortSignal);
  });

  it('forwards the visitor address only with the BFF credential, and nothing else', async () => {
    const api = fakeApi(() => json(MENU));
    await client(api.fetchFn)(input());
    expect(api.calls[0]?.init?.headers).toEqual({
      accept: 'application/json',
      'x-platform-bff-credential': 'bff',
      'x-platform-client-address': '198.51.100.7',
    });
    const anonymous = fakeApi(() => json(MENU));
    await client(anonymous.fetchFn, undefined)(input());
    expect(anonymous.calls[0]?.init?.headers).toEqual({ accept: 'application/json' });
  });

  it('a 404 is "not published"', async () => {
    const api = fakeApi(() => json({ error: { code: 'NOT_FOUND' } }, 404));
    expect(await client(api.fetchFn)(input())).toEqual({ kind: 'not-published' });
  });

  it.each([
    ['upper case', 'Cafe-Roma', 'Cafe-Roma'],
    ['percent-encoded', 'cafe-roma', 'cafe%2Droma'],
    ['reserved', 'admin', 'admin'],
    ['missing raw segment', 'cafe-roma', undefined],
    ['path injection', 'cafe/../x', 'cafe%2F..%2Fx'],
  ])('a non-canonical slug (%s) never reaches the API', async (_n, slug, raw) => {
    const api = fakeApi(() => json(MENU));
    expect(await client(api.fetchFn)(input(slug, raw))).toEqual({ kind: 'not-published' });
    expect(api.calls).toHaveLength(0);
  });
});

describe('fail closed: every other reply is the error state', () => {
  it.each([500, 502, 503, 429, 401, 403, 400, 204, 301])('status %i', async (status) => {
    const api = fakeApi(() => new Response(status === 204 ? null : '{}', { status }));
    await expect(client(api.fetchFn)(input())).rejects.toBeInstanceOf(PublicApiUnavailableError);
    expect(api.calls).toHaveLength(1); // no retry
  });

  it('network failure and timeout', async () => {
    const down = (() => Promise.reject(new TypeError('fetch failed'))) as unknown as typeof fetch;
    await expect(client(down)(input())).rejects.toBeInstanceOf(PublicApiUnavailableError);
    const slow = ((_u: string, init?: RequestInit) =>
      new Promise((_r, reject) => {
        init?.signal?.addEventListener('abort', () => {
          reject(new DOMException('timeout', 'TimeoutError'));
        });
      })) as unknown as typeof fetch;
    const timed = createMenuClient({
      apiOrigin: 'http://api.test',
      bffCredential: undefined,
      fetch: slow,
      timeoutMs: 20,
    });
    await expect(timed(input())).rejects.toBeInstanceOf(PublicApiUnavailableError);
  });

  it('no API origin configured', async () => {
    const run = createMenuClient({ apiOrigin: undefined, bffCredential: undefined });
    await expect(run(input())).rejects.toBeInstanceOf(PublicApiUnavailableError);
  });

  it('a body that is not JSON', async () => {
    const api = fakeApi(() => new Response('<html>', { status: 200 }));
    await expect(client(api.fetchFn)(input())).rejects.toBeInstanceOf(PublicApiUnavailableError);
  });

  // G-401 and D-048.3 on the web side: even if the API ever sent them, these never render.
  it.each([
    ['allergen facts on an item', { ...item(MENU), allergens: [{ allergen: 'milk' }] }],
    ['a media reference', { ...item(MENU), mediaRef: 'media:x' }],
    ['a record id', { ...item(MENU), id: '5f0c0a9e-0000-4000-8000-000000000000' }],
    ['a dietary label', { ...item(MENU), dietary: ['vegan'] }],
  ])('an item with %s', async (_n, hostile) => {
    const body = structuredClone(MENU) as unknown as {
      menus: { categories: { items: unknown[] }[] }[];
    };
    (body.menus[0]?.categories[0] as { items: unknown[] }).items = [hostile];
    const api = fakeApi(() => json(body));
    await expect(client(api.fetchFn)(input())).rejects.toBeInstanceOf(PublicApiUnavailableError);
  });

  it.each([
    ['sequence', { sequence: 3 }],
    ['fingerprint', { fingerprint: 'a'.repeat(64) }],
    ['tenant id', { tenantId: '5f0c0a9e-0000-4000-8000-000000000000' }],
    ['unknown schema version', { schemaVersion: 2 }],
    ['unsupported currency', { currency: 'USD' }],
  ])('a top-level %s', async (_n, extra) => {
    const api = fakeApi(() => json({ ...MENU, ...extra }));
    await expect(client(api.fetchFn)(input())).rejects.toBeInstanceOf(PublicApiUnavailableError);
  });
});
