import type { MenuLocale, PublicMenu } from '@platform/contracts';

import type { Messages } from '../i18n/messages';
import type { MenuResolution } from '../public/menu-client';
import { toMenuView } from './menu-view';
import type { ItemView, MenuView, SectionView } from './menu-view';

/**
 * What the Home intro may say about the menu (Phase 5 Run 2; G-420; Doc 03 §6, §20).
 *
 * - `available`: a publication with at least one item; Home says so and links to it.
 * - `not-published`: nothing published; the Phase 3 intro ("will appear as soon as…").
 * - `unknown`: the state could not be established (API failure, a reply outside the contract)
 *   or the publication lists no item; a neutral intro that claims neither.
 * A failure here degrades only Home's menu sentence and hides its menu content; the Menu tab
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

/** Home's data: the menu state and, when a menu is available, its customer view (D-052). */
export type HomeContent = { state: HomeMenuState; view?: MenuView };

/**
 * Like `homeMenuState`, plus the view of an available menu in the visitor's language, built by
 * the same allowlist as the Menu tab (`toMenuView`). A menu the view refuses (integrity) is
 * `unknown`, with no content: Home never shows part of a menu the Menu tab would refuse.
 */
export async function homeContent(
  load: () => Promise<MenuResolution>,
  locale: MenuLocale,
): Promise<HomeContent> {
  let published: MenuResolution;
  try {
    published = await load();
  } catch {
    return { state: 'unknown' };
  }
  if (published.kind === 'not-published') return { state: 'not-published' };
  if (itemCount(published.menu) === 0) return { state: 'unknown' };
  try {
    return { state: 'available', view: toMenuView(published.menu, locale) };
  } catch {
    return { state: 'unknown' };
  }
}

/** A featured dish and the section it is listed in (for a link to that section). */
export type FeaturedDish = { item: ItemView; sectionId: string };

/** Dishes the venue flagged as featured, in published order, at most `limit`. */
export function featuredDishes(view: MenuView, limit = 6): FeaturedDish[] {
  const found: FeaturedDish[] = [];
  const visit = (section: SectionView) => {
    for (const item of section.items) {
      if (item.flags.includes('featured')) found.push({ item, sectionId: section.id });
    }
    for (const sub of section.subsections) visit(sub);
  };
  for (const menu of view.menus) for (const category of menu.categories) visit(category);
  return found.slice(0, limit);
}
