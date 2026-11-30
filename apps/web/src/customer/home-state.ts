import type { PublicMenu } from '@platform/contracts';

import type { Messages } from '../i18n/messages';
import type { MenuResolution } from '../public/menu-client';

/**
 * What the Home intro may say about the menu (Phase 5 Run 2; G-420; Doc 03 §6, §20).
 *
 * - `available`: a publication with at least one item; Home says so and links to it.
 * - `not-published`: nothing published; the Phase 3 intro ("will appear as soon as…").
 * - `unknown`: the state could not be established (API failure, a reply outside the contract)
 *   or the publication lists no item; a neutral intro that claims neither.
 * Home never renders menu content, so a failure here degrades only this sentence; the Menu tab
 * itself still fails closed with the error state.
 */
export type HomeMenuState = 'available' | 'not-published' | 'unknown';

export function itemCount(menu: PublicMenu): number {
  let n = 0;
  for (const m of menu.menus) {
    for (const c of m.categories) {
      n += c.items.length;
      for (const s of c.subcategories) n += s.items.length;
    }
  }
  return n;
}

export async function homeMenuState(load: () => Promise<MenuResolution>): Promise<HomeMenuState> {
  let published: MenuResolution;
  try {
    published = await load();
  } catch {
    return 'unknown';
  }
  if (published.kind === 'not-published') return 'not-published';
  return itemCount(published.menu) > 0 ? 'available' : 'unknown';
}

export function homeIntro(state: HomeMenuState, messages: Messages): string {
  if (state === 'available') return messages.home.introPublished;
  if (state === 'not-published') return messages.home.intro;
  return messages.home.introNeutral;
}
