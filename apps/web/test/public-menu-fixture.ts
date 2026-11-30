// A minimal valid public menu (Phase 5 Run 1 unit tests): one menu, one category, one item.
import type { PublicMenu } from '@platform/contracts';

export const MENU: PublicMenu = {
  schemaVersion: 1,
  currency: 'EUR',
  sourceLocale: 'en',
  menus: [
    {
      texts: [{ locale: 'en', state: 'reviewed', name: 'Dinner' }],
      categories: [
        {
          texts: [{ locale: 'en', state: 'reviewed', name: 'Mains' }],
          items: [
            {
              texts: [
                {
                  locale: 'en',
                  state: 'reviewed',
                  name: 'Soup',
                  shortDescription: null,
                  description: null,
                  altText: null,
                },
              ],
              price: { presentation: 'fixed', amountMinor: 900 },
              availability: 'available',
              flags: { featured: false, new: false, seasonal: false },
              modifierGroups: [],
            },
          ],
          subcategories: [],
        },
      ],
    },
  ],
};
