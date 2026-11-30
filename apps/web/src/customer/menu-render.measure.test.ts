// Menu rendering cost (Phase 5 Run 2 §7): the view model and server rendering for small, medium
// and large published menus. Functional assertions always run; timings are written only when
// MENU_RENDER_MEASUREMENTS_FILE names a file (local measurement, never asserted: hardware varies).
//   MENU_RENDER_MEASUREMENTS_FILE=/tmp/m.json pnpm --filter @platform/web exec vitest run menu-render
import { appendFileSync } from 'node:fs';

import type { PublicMenu } from '@platform/contracts';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import { MESSAGES } from '../i18n/messages';
import { toMenuView } from './menu-view';
import { PublishedMenu } from './published-menu';

/** A synthetic menu: `menus` × `categories` × `items`, half translated, one group of 3 options. */
function synthetic(menus: number, categories: number, items: number): PublicMenu {
  const t = (name: string, locale: 'en' | 'hu' = 'en') => ({
    locale,
    state: 'reviewed' as const,
    name,
  });
  const it_ = (name: string, locale: 'en' | 'hu') => ({
    ...t(name, locale),
    shortDescription: `${name}: a short description of typical length for a menu item`,
    description: null,
    altText: null,
  });
  return {
    schemaVersion: 1,
    currency: 'EUR',
    sourceLocale: 'en',
    menus: Array.from({ length: menus }, (_, m) => ({
      texts: [t(`Menu ${String(m)}`), t(`Étlap ${String(m)}`, 'hu')],
      categories: Array.from({ length: categories }, (_, c) => ({
        texts: [t(`Category ${String(c)}`)],
        subcategories: [],
        items: Array.from({ length: items }, (_, i) => ({
          texts: [
            it_(`Item ${String(m)}.${String(c)}.${String(i)}`, 'en'),
            ...(i % 2 === 0 ? [it_(`Tétel ${String(i)}`, 'hu')] : []),
          ],
          price: { presentation: 'fixed' as const, amountMinor: 500 + i },
          availability: i % 17 === 0 ? ('unavailable' as const) : ('available' as const),
          flags: { featured: i % 11 === 0, new: false, seasonal: false },
          modifierGroups: [
            {
              texts: [t('Size')],
              required: true,
              minSelect: 1,
              maxSelect: 1,
              options: [-100, 0, 100].map((d) => ({
                texts: [t(`Size ${String(d)}`)],
                priceDeltaMinor: d,
                availability: 'available' as const,
              })),
            },
          ],
        })),
      })),
    })),
  };
}

const CASES = [
  ['small', 1, 3, 5],
  ['medium', 2, 8, 15],
  ['large', 4, 10, 50],
] as const;

function render(menu: PublicMenu) {
  const view = toMenuView(menu, 'hu');
  return renderToStaticMarkup(
    createElement(PublishedMenu, {
      view,
      title: 'Étlap',
      messages: MESSAGES.hu,
      locale: 'hu',
      languageSwitch: true,
    }),
  );
}

describe('menu rendering at representative sizes', () => {
  for (const [name, menus, categories, items] of CASES) {
    it(`${name}: ${String(menus * categories * items)} items render completely`, () => {
      const menu = synthetic(menus, categories, items);
      const file = process.env.MENU_RENDER_MEASUREMENTS_FILE;
      const measuring = file !== undefined && file !== '';
      const runs: number[] = [];
      let html = '';
      // One render for the functional check; seven when measuring (median and maximum).
      for (let k = 0; k < (measuring ? 7 : 1); k += 1) {
        const start = performance.now();
        html = render(menu);
        runs.push(performance.now() - start);
      }
      // Every item and every option is rendered; nothing is truncated or dropped.
      expect(html.match(/<li class="menu-item">/g)).toHaveLength(menus * categories * items);
      expect(html.match(/Size -100|Size 0|Size 100/g)).toHaveLength(menus * categories * items * 3);
      if (measuring) {
        const sorted = [...runs].sort((a, b) => a - b);
        appendFileSync(
          file,
          `${JSON.stringify({
            case: name,
            items: menus * categories * items,
            htmlBytes: Buffer.byteLength(html),
            medianMs: Number((sorted[3] ?? 0).toFixed(1)),
            maxMs: Number((sorted[6] ?? 0).toFixed(1)),
          })}\n`,
        );
      }
      // A 2,000-item render takes about 0.4 s alone; allow for a fully loaded parallel run.
    }, 30_000);
  }
});
