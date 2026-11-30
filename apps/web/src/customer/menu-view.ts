import { MENU_LOCALES, isValidAmountForCurrency } from '@platform/contracts';
import type { CurrencyCode, MenuLocale, PublicMenu } from '@platform/contracts';

/**
 * The customer view of a published menu (Phase 5 Run 2; Doc 03 §7, §8, §15; D-048, D-049, D-051;
 * G-401, G-415).
 *
 * An explicit allowlist of what the customer page renders. Every field comes from the strict
 * public contract and nothing else: names, short and full descriptions, the price as published,
 * availability, the three controlled merchandising flags, and modifier groups with their options.
 * Alt text is not rendered (no image is shown; media is excluded, D-048.3). There are no allergen
 * facts in the public contract at all (G-401), and none can enter this view.
 *
 * Languages (D-051):
 * - `locales`: the languages the menu contains (the source plus every locale with any text).
 * - `contentLocale`: the visitor's language when the menu contains it, else the source locale.
 * - Each record is shown from ONE text record: the content locale's if it exists, else the
 *   source locale's, marked `translated: false`. Fields are never mixed between locales, and
 *   nothing is translated or generated. A record without its source text is an integrity
 *   failure and throws (the source text is a publishing blocker), so the page shows the generic
 *   error state, never a partial menu.
 *
 * Section ids come from position only (`menu-1-category-2`): anchors for in-page navigation,
 * never derived from content or record identity (G-404).
 */
export type PriceView = { kind: 'fixed' | 'from'; amountMinor: number } | { kind: 'on_request' };

/** Where a record's text came from. `translated: false` means "shown in the source locale". */
export type TextOrigin = { lang: MenuLocale; translated: boolean };

export const FLAGS = ['featured', 'new', 'seasonal'] as const;
export type Flag = (typeof FLAGS)[number];

export type OptionView = TextOrigin & { name: string; priceDeltaMinor: number; available: boolean };

export type GroupView = TextOrigin & {
  name: string;
  required: boolean;
  minSelect: number;
  maxSelect: number;
  options: OptionView[];
};

export type ItemView = TextOrigin & {
  name: string;
  shortDescription: string | null;
  description: string | null;
  price: PriceView;
  available: boolean;
  flags: Flag[];
  groups: GroupView[];
};

export type SectionView = TextOrigin & {
  id: string;
  name: string;
  items: ItemView[];
  subsections: SectionView[];
};

export type MenuSectionView = TextOrigin & { id: string; name: string; categories: SectionView[] };

export type MenuView = {
  sourceLocale: MenuLocale;
  /** The language the menu is shown in (records without it are shown in `sourceLocale`). */
  contentLocale: MenuLocale;
  /** The languages the menu contains, in platform order. Always includes `sourceLocale`. */
  locales: MenuLocale[];
  currency: CurrencyCode;
  itemCount: number;
  /** Records shown in the source locale because the content locale has no text for them. */
  untranslatedCount: number;
  menus: MenuSectionView[];
};

/** Thrown when a reply that passed the contract still cannot be shown faithfully. */
export class MenuIntegrityError extends Error {
  override name = 'MenuIntegrityError';
}

type PublicCategory = PublicMenu['menus'][number]['categories'][number];
type PublicItem = PublicCategory['items'][number];
type PublicGroup = PublicItem['modifierGroups'][number];
type AnyText = { locale: MenuLocale };

/** Every locale any text record of the menu carries. */
function collectLocales(menu: PublicMenu): Set<MenuLocale> {
  const found = new Set<MenuLocale>([menu.sourceLocale]);
  const add = (texts: readonly AnyText[]) => {
    for (const t of texts) found.add(t.locale);
  };
  const items = (list: readonly PublicItem[]) => {
    for (const i of list) {
      add(i.texts);
      for (const g of i.modifierGroups) {
        add(g.texts);
        for (const o of g.options) add(o.texts);
      }
    }
  };
  for (const m of menu.menus) {
    add(m.texts);
    for (const c of m.categories) {
      add(c.texts);
      items(c.items);
      for (const s of c.subcategories) {
        add(s.texts);
        items(s.items);
      }
    }
  }
  return found;
}

/** Empty or whitespace-only optional text is treated as absent. */
const present = (s: string | null): string | null => (s === null || s.trim() === '' ? null : s);

export function toMenuView(menu: PublicMenu, requested: MenuLocale): MenuView {
  const sourceLocale = menu.sourceLocale;
  const available = collectLocales(menu);
  const locales = MENU_LOCALES.filter((l) => available.has(l));
  const contentLocale = available.has(requested) ? requested : sourceLocale;
  let itemCount = 0;
  let untranslatedCount = 0;

  /** The one text record a record is shown from (never a mix of locales). */
  function pick<T extends AnyText>(texts: readonly T[]): T & { origin: TextOrigin } {
    // Every published record has its source text (a publishing blocker); its absence is an
    // integrity failure even when the visitor's language is present.
    const source = texts.find((t) => t.locale === sourceLocale);
    if (source === undefined) throw new MenuIntegrityError('a record has no source-locale text');
    const own = texts.find((t) => t.locale === contentLocale);
    const text = own ?? source;
    if (own === undefined) untranslatedCount += 1;
    return { ...text, origin: { lang: text.locale, translated: own !== undefined } };
  }

  /**
   * An amount the publishing path can never produce (D-407: HUF in whole forints, enforced by the
   * database) is an integrity failure, never a rounded display (Phase 5 Run 3, F-R3-2).
   */
  const exact = (amountMinor: number): number => {
    if (!isValidAmountForCurrency(amountMinor, menu.currency)) {
      throw new MenuIntegrityError('an amount does not respect the currency precision');
    }
    return amountMinor;
  };

  const priceView = (price: PublicItem['price']): PriceView => {
    if (price.presentation === 'price_on_request') return { kind: 'on_request' };
    if (price.amountMinor === null) throw new MenuIntegrityError('a priced item has no amount');
    return { kind: price.presentation, amountMinor: exact(price.amountMinor) };
  };

  const group = (g: PublicGroup): GroupView => {
    const t = pick(g.texts);
    return {
      ...t.origin,
      name: t.name,
      required: g.required,
      minSelect: g.minSelect,
      maxSelect: g.maxSelect,
      options: g.options.map((o) => {
        const ot = pick(o.texts);
        return {
          ...ot.origin,
          name: ot.name,
          priceDeltaMinor: exact(o.priceDeltaMinor),
          available: o.availability === 'available',
        };
      }),
    };
  };

  const items = (list: readonly PublicItem[]): ItemView[] =>
    list.map((i) => {
      itemCount += 1;
      const t = pick(i.texts);
      return {
        ...t.origin,
        name: t.name,
        shortDescription: present(t.shortDescription),
        description: present(t.description),
        price: priceView(i.price),
        available: i.availability === 'available',
        flags: FLAGS.filter((f) => i.flags[f]),
        groups: i.modifierGroups.map(group),
      };
    });

  const menus = menu.menus.map((m, mi) => {
    const menuId = `menu-${String(mi + 1)}`;
    const mt = pick(m.texts);
    return {
      ...mt.origin,
      id: menuId,
      name: mt.name,
      categories: m.categories.map((c: PublicCategory, ci) => {
        const categoryId = `${menuId}-category-${String(ci + 1)}`;
        const ct = pick(c.texts);
        return {
          ...ct.origin,
          id: categoryId,
          name: ct.name,
          items: items(c.items),
          subsections: c.subcategories.map((s, si) => {
            const st = pick(s.texts);
            return {
              ...st.origin,
              id: `${categoryId}-${String(si + 1)}`,
              name: st.name,
              items: items(s.items),
              subsections: [],
            };
          }),
        };
      }),
    };
  });
  return {
    sourceLocale,
    contentLocale,
    locales,
    currency: menu.currency,
    itemCount,
    untranslatedCount,
    menus,
  };
}

/** One in-page navigation entry: a section's anchor, its name and that name's language. */
export type NavEntry = { id: string; name: string; lang: MenuLocale; level: 1 | 2 | 3 };

/**
 * The section navigation (Run 2 §3.1): menus (level 1, only when there are several),
 * categories (2) and subcategories (3), in published order. Empty when there is fewer than two
 * sections to move between.
 */
export function navEntries(view: MenuView): NavEntry[] {
  const several = view.menus.length > 1;
  const entries: NavEntry[] = [];
  for (const m of view.menus) {
    if (several) entries.push({ id: m.id, name: m.name, lang: m.lang, level: 1 });
    for (const c of m.categories) {
      entries.push({ id: c.id, name: c.name, lang: c.lang, level: 2 });
      for (const s of c.subsections)
        entries.push({ id: s.id, name: s.name, lang: s.lang, level: 3 });
    }
  }
  return entries.length >= 2 ? entries : [];
}
