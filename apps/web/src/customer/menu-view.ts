import type { CurrencyCode, MenuLocale, PublicMenu } from '@platform/contracts';

/**
 * The Run 1 view of a published menu (Phase 5 Run 1; Doc 03 §7; D-048; G-401, G-415).
 *
 * An explicit allowlist of what the customer page renders: names in published order, the price
 * as published and an unavailable status. Descriptions, alt text, merchandising flags and
 * modifier groups are carried by the public contract but are Run 2 content, so they never enter
 * this view. There are no allergen facts in the public contract at all (G-401).
 *
 * Text is the published SOURCE locale only. Every published record has one (the
 * `source_text_missing` blocker); choosing another locale, or falling back, would be a content
 * fallback that no contract defines (G-415). A record without its source text is therefore an
 * integrity failure and throws: the page shows the generic error state, never a partial menu.
 *
 * Section ids come from position only (`menu-1-category-2`): inert anchors for later in-page
 * navigation, never derived from content or record identity.
 */
export type PriceView = { kind: 'fixed' | 'from'; amountMinor: number } | { kind: 'on_request' };

export type ItemView = { name: string; price: PriceView; available: boolean };

export type SectionView = {
  id: string;
  name: string;
  items: ItemView[];
  subsections: SectionView[];
};

export type MenuSectionView = { id: string; name: string; categories: SectionView[] };

export type MenuView = {
  /** The published source locale: the language of every text in this view. */
  lang: MenuLocale;
  currency: CurrencyCode;
  itemCount: number;
  menus: MenuSectionView[];
};

/** Thrown when a reply that passed the contract still cannot be shown faithfully. */
export class MenuIntegrityError extends Error {
  override name = 'MenuIntegrityError';
}

type Texts = readonly { locale: MenuLocale; name: string }[];
type PublicItem = PublicMenu['menus'][number]['categories'][number]['items'][number];

function sourceName(texts: Texts, lang: MenuLocale): string {
  const text = texts.find((t) => t.locale === lang);
  if (text === undefined) throw new MenuIntegrityError('a record has no source-locale text');
  return text.name;
}

function priceView(price: PublicItem['price']): PriceView {
  if (price.presentation === 'price_on_request') return { kind: 'on_request' };
  if (price.amountMinor === null) throw new MenuIntegrityError('a priced item has no amount');
  return { kind: price.presentation, amountMinor: price.amountMinor };
}

export function toMenuView(menu: PublicMenu): MenuView {
  const lang = menu.sourceLocale;
  let itemCount = 0;
  const items = (list: readonly PublicItem[]): ItemView[] =>
    list.map((i) => {
      itemCount += 1;
      return {
        name: sourceName(i.texts, lang),
        price: priceView(i.price),
        available: i.availability === 'available',
      };
    });
  const menus = menu.menus.map((m, mi) => {
    const menuId = `menu-${String(mi + 1)}`;
    return {
      id: menuId,
      name: sourceName(m.texts, lang),
      categories: m.categories.map((c, ci) => {
        const categoryId = `${menuId}-category-${String(ci + 1)}`;
        return {
          id: categoryId,
          name: sourceName(c.texts, lang),
          items: items(c.items),
          subsections: c.subcategories.map((s, si) => ({
            id: `${categoryId}-${String(si + 1)}`,
            name: sourceName(s.texts, lang),
            items: items(s.items),
            subsections: [],
          })),
        };
      }),
    };
  });
  return { lang, currency: menu.currency, itemCount, menus };
}
