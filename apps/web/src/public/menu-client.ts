import { publicMenuSchema } from '@platform/contracts';
import type { PublicMenu } from '@platform/contracts';

import { isCanonicalSlug, publicApiHeaders, PublicApiUnavailableError } from './tenant-resolver';
import type { ResolveInput, ResolverConfig } from './tenant-resolver';

/**
 * The published menu of a resolved public tenant (Phase 5 Run 1; Doc 03 §3, §20; P-13 – P-15;
 * D-048, D-049; G-401).
 *
 * Called only for a tenant the layout has already resolved, with the same canonical slug: the
 * slug is the only input that selects a tenant, and no client value selects a publication.
 * The API serves the active publication of an active tenant, without allergen facts and without
 * media references, and answers every other case with one 404.
 *
 * - 200: the reply must satisfy the strict `publicMenuSchema`. Anything else (an extra field
 *   such as allergen facts or an id, a wrong type, a body that is not JSON) is an integrity
 *   failure and throws: an unvalidated menu is never rendered (fail closed).
 * - 404: the tenant has nothing published, or stopped being active since the layout resolved it.
 *   Both are "not published": nothing from the menu is shown.
 * - Anything else (timeout, network failure, 429, 5xx, redirect): throws, so the page shows the
 *   generic error state with a retry the visitor starts. There is no automatic retry here; the
 *   API itself retries a lost database connection once (R-1).
 */
export type MenuResolution = { kind: 'published'; menu: PublicMenu } | { kind: 'not-published' };

export function createMenuClient(config: ResolverConfig) {
  const doFetch = config.fetch ?? fetch;
  return async function fetchPublicMenu(input: ResolveInput): Promise<MenuResolution> {
    // Defence in depth: callers pass a resolved tenant's slug, but a non-canonical one never
    // reaches the API from here either.
    if (!isCanonicalSlug(input.slug, input.rawSegment)) return { kind: 'not-published' };
    if (config.apiOrigin === undefined) {
      throw new PublicApiUnavailableError('WEB_API_ORIGIN is not configured');
    }
    let res: Response;
    try {
      res = await doFetch(`${config.apiOrigin}/public/tenants/${input.slug}/menu`, {
        headers: publicApiHeaders(config, input.clientAddress),
        cache: 'no-store',
        redirect: 'error',
        signal: AbortSignal.timeout(config.timeoutMs ?? 5_000),
      });
    } catch {
      throw new PublicApiUnavailableError('API unreachable');
    }
    if (res.status === 404) return { kind: 'not-published' };
    if (res.status !== 200)
      throw new PublicApiUnavailableError(`API answered ${String(res.status)}`);
    let body: unknown;
    try {
      body = await res.json();
    } catch {
      throw new PublicApiUnavailableError('API reply was not JSON');
    }
    const parsed = publicMenuSchema.safeParse(body);
    if (!parsed.success)
      throw new PublicApiUnavailableError('API reply did not match the contract');
    return { kind: 'published', menu: parsed.data };
  };
}
