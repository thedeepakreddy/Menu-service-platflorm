import type {
  AllergenCode,
  AllergenState,
  Availability,
  CurrencyCode,
  MenuLocale,
  PricePresentation,
} from '@platform/contracts';

/**
 * Read views of the menu domain (M4.3), shared by the service, the publication policy and the
 * publication reader. Types only: moved out of `menu.service.ts` in 8a.2.2 so that the policy
 * and the reader do not import the service (no import cycle). `menu.service.ts` re-exports them.
 */
export type TextRecord = {
  locale: MenuLocale;
  state: 'draft' | 'reviewed';
  name: string;
  version: number;
};
export type ItemTextRecord = TextRecord & {
  shortDescription: string | null;
  description: string | null;
  altText: string | null;
};
export type Lifecycle = {
  id: string;
  status: 'active' | 'archived';
  position: number | null;
  version: number;
};

export type MenuSettingsView = {
  currency: CurrencyCode;
  sourceLocale: MenuLocale;
  version: number;
};
export type MenuSummary = Lifecycle & { texts: TextRecord[] };
export type ModifierOptionView = Lifecycle & {
  priceDeltaMinor: number;
  availability: Availability;
  texts: TextRecord[];
};
export type ModifierGroupView = Lifecycle & {
  required: boolean;
  minSelect: number;
  maxSelect: number;
  texts: TextRecord[];
  options: ModifierOptionView[];
};
export type AllergenFact = {
  allergen: AllergenCode;
  state: AllergenState;
  confirmedBy: string;
  confirmedAt: Date;
  version: number;
};
export type ItemView = Lifecycle & {
  categoryId: string;
  pricePresentation: PricePresentation;
  priceMinor: number | null;
  availability: Availability;
  mediaRef: string | null;
  flags: { featured: boolean; new: boolean; seasonal: boolean };
  texts: ItemTextRecord[];
  allergens: AllergenFact[];
  modifierGroups: ModifierGroupView[];
};
export type CategoryView = Lifecycle & {
  parentId: string | null;
  texts: TextRecord[];
  items: ItemView[];
};
export type MenuTree = Lifecycle & { texts: TextRecord[]; categories: CategoryView[] };
