import { headers } from 'next/headers';
import { cache } from 'react';

import { parseWebEnv } from '../env';
import { webClientAddress } from '../http/client-address';
import { createMenuClient } from './menu-client';
import type { MenuResolution } from './menu-client';
import { RAW_TENANT_SEGMENT_HEADER } from './raw-segment';
import { createTenantResolver } from './tenant-resolver';
import type { ResolveInput, TenantResolution } from './tenant-resolver';

const env = parseWebEnv(process.env);
const apiConfig = { apiOrigin: env.WEB_API_ORIGIN, bffCredential: env.WEB_API_BFF_CREDENTIAL };
const resolveTenant = createTenantResolver(apiConfig);
const fetchPublicMenu = createMenuClient(apiConfig);

/** The untrusted request facts every public API call is based on. */
async function requestInput(slug: string): Promise<ResolveInput> {
  const h = await headers();
  return {
    slug,
    rawSegment: h.get(RAW_TENANT_SEGMENT_HEADER) ?? undefined,
    clientAddress: webClientAddress(h.get('x-forwarded-for'), env.WEB_TRUSTED_PROXY_HOPS ?? 0),
  };
}

/**
 * The public tenant for the current request (Phase 3). Memoized for the duration of ONE request
 * only (React `cache`), so the layout and the page share a single API call; nothing is cached
 * across requests or tenants (D-040 O-6).
 */
export const getPublicTenant = cache(async (slug: string): Promise<TenantResolution> =>
  resolveTenant(await requestInput(slug)),
);

/**
 * The published menu of a tenant the caller has ALREADY resolved with `getPublicTenant` (Phase 5
 * Run 1). Memoized for one request only, like the tenant; never across requests or tenants.
 */
export const getPublishedMenu = cache(async (slug: string): Promise<MenuResolution> =>
  fetchPublicMenu(await requestInput(slug)),
);
