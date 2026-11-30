# Customer UI redesign — record

Authority: the owner's "Master Execution Authorization — Customer UI Redesign" (2026-11-30), the
two documents it attached (master prompt and detailed specification), and two owner
instructions during the work: a visual reference (black header, display headings, dark hero,
chip navigation, tagged dish rows, an options panel) and "use Inter rich fonts". Decisions:
[D-052](../DECISIONS.md#d-052). This is a **frontend-only** workstream; Phase 5 Run 3 has not
started.

## 1. Baseline

- `cd48142` on `claude/phase-1-audit-closure-x347eo`; local = origin; worktree clean; CI #63
  success on that SHA; PDF hashes verified.
- G-401 open. No API, contract, schema or dependency change is made.

## 2. Audit of the previous interface (what was discarded)

| Pattern                                                         | Problem                                                                    |
| --------------------------------------------------------------- | -------------------------------------------------------------------------- |
| Green accent, tinted fills, coloured pills                      | Off-brief: the UI was meant to be monochrome, with food as the only colour |
| White rounded cards with shadows around every list              | Template look; no hierarchy beyond "card"                                  |
| Illustrated empty-state panels (decorative SVG art)             | Generic, oversized, repetitive across Menu, Offers, Info, 404              |
| Icon-led tab bar fixed to the bottom on phones; icon Home cards | Decorative icons; a second navigation pattern on phones                    |
| Oversized venue name followed by three navigation cards         | Large empty areas; Home said nothing about the published menu              |
| Documentation-style side list for menu sections                 | Looked like a docs sidebar, not food browsing                              |
| System font stack                                               | No typographic identity                                                    |

Kept unchanged:

- behaviour, data mapping and the view allowlist (`menu-view.ts`);
- tenant resolution, the strict contract and fail-closed states;
- languages, `retry`, `no-store`, CSP and `noindex`.

## 3. Design system ("Noir")

- **Colour:** strict monochrome tokens (`design/tokens.ts` = `globals.css`).
  - White surfaces with two greys; black ink with two greys; a hairline and a control
    boundary; black "inverse" chrome with white text.
  - The focus ring is black, and white inside dark areas.
  - Every pair is contrast-tested (WCAG 2.2 AA; text ≥ 4.5:1, ink ≥ 7:1, boundaries and focus
    ≥ 3:1).
  - No hue anywhere; a test refuses raw colours and palette utilities.
- **Type:** Inter 4.1 variable (`wght` 100 – 900, `opsz` 14 – 32), self-hosted (§5).
  - Display headings are extra-bold with tight tracking, and the optical size switches to
    Inter Display at large sizes.
  - Body text is regular; prices use tabular figures.
- **Layout:**
  - one container (76 rem, 16 / 24 / 40 px gutters);
  - black header with the venue name, four word tabs and a language menu;
  - heavy black rules start major sections;
  - hairlines separate rows;
  - grey pills only for tags and outlined pills for states;
  - pill buttons (black, white or outlined);
  - one quiet elevation, for the Home facts bar only.
- **Components:** one class per repeated element (`.dish`, `.chip`, `.mods`, …), to keep large
  menus light (R2-7).
- **Motion:** colour and transform transitions of 150 – 200 ms only; all removed under
  `prefers-reduced-motion`.
- **States:** one typographic pattern (rule, eyebrow, display heading, sentence, pill actions)
  with, from 1024 px, a column of real links to the venue's other tabs.

## 4. Screens

| Screen                    | Composition                                                                                                                                                                                                                                                                                                                                                                           |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Header (every venue page) | Black bar: venue name, Home / Menu / Offers / Info as words (white underline for the current tab), language menu (globe and code; a native disclosure with the session-only form). Phones: name and language on one row, the four tabs full-width below. No fixed bottom bar                                                                                                          |
| Home                      | Black hero: venue name (display), the honest menu sentence (R2-5), a white "View the menu" button. When a menu is published: an "On the menu" index of real section links, a floating facts bar (menus, dishes and languages, all counted from the published menu), "Featured" (dishes the venue flagged as featured), and "Also here" links to Offers and Info with their real state |
| Menu                      | Display title and the menu-language choice; a sticky strip of section chips (black = being read, with a menu's name leading its group); menus with heavy rules; categories as display headings, subcategories as small capitals; dish rows; "Details" opens the description and an options panel marked "For information only"                                                        |
| Offers, Info              | Typographic state (nothing is published: there is no offer or venue-information data in any public contract) with the venue's other tabs beside it                                                                                                                                                                                                                                    |
| States                    | Not published, empty publication, empty section, unavailable dish or option, missing translation, error with retry (inside the venue shell), not found (identical for unknown, suspended and retired venues), platform root                                                                                                                                                           |

**Not shown, because no approved data exists:**

- photos (§6);
- tagline, hours, address, phone and contact;
- ratings, reviews or popularity;
- offers.

The visual reference's checkboxes on options are not used: they imply selection and ordering.

## 5. Font (owner instruction, D-052)

- Inter 4.1 from the official release, subset to the platform's glyphs (Latin, Latin Extended-A
  for Hungarian, punctuation, euro and minus), 109,924 bytes.
- Served from the app's own origin by `next/font/local` (part of Next.js; no new package), under
  the existing CSP `font-src 'self'`. No third-party font host.
- Licence: SIL OFL 1.1, shipped beside the file (`apps/web/src/fonts/`, with its provenance in
  that folder's README).
- The design-token test now checks the file is a WOFF2 subset with its licence, and that no
  font host (Google Fonts, Typekit, Bunny) is referenced anywhere.

## 6. Media: proposal, not implemented (G-426)

**There is no approved public image capability:**

- `mediaRef` is an opaque token, "never a URL, never fetched" (D-412), and is excluded from the
  public contract (D-048.3);
- there is no storage, upload or delivery service;
- the CSP allows images only from `self`, `data:` and `blob:`.

Showing real food photography needs all of these, each an owner decision outside this
workstream:

1. **Media storage and an owner upload path:**
   - validation: type, size, dimensions and malware scanning;
   - EXIF stripping;
   - per-tenant isolation;
   - quotas (G-15 media quotas).
2. **A public delivery contract:**
   - an amendment to D-048 and `publicMenuSchema` (for example a per-item public image URL
     with its alt text);
   - a fail-closed projection;
   - alt text required (the publishing rule already exists).
3. **Delivery:**
   - an image origin or CDN;
   - a CSP `img-src` change;
   - responsive sizes and caching;
   - transformations if wanted.
4. **Rights and policy:** owners confirm usage rights; there are takedown and retention rules.

The redesign leaves no empty image slot and uses no placeholder. When the capability exists,
dish rows, the featured cards and the Home hero can take images without a layout change.

## 7. Test changes (presentation only; no assertion weakened)

| Test                          | Change and why                                                                                                                                                                                                                                                                                                        |
| ----------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `design/tokens.test.ts`       | New token set; same floors (ink ≥ 7, text ≥ 4.5, boundaries and focus ≥ 3). Pairs for the removed accent and danger colours are gone (4 fewer cases). The font test now follows D-052 (self-hosted Inter); it still forbids `@font-face` in CSS and any third-party font host, and adds file, size and licence checks |
| `menu-view.test.ts`           | Item names are `<span>` (valid inside `<summary>`); class names. Strengthened: the only control inside dish content is a "Details" disclosure, exactly one per dish with details and none otherwise; no checkbox or form; the "information only" label in both languages                                              |
| `home-state.test.ts`          | New: Home content gating, featured selection and cap, integrity → no content                                                                                                                                                                                                                                          |
| `menu-render.measure.test.ts` | Class name of a dish row                                                                                                                                                                                                                                                                                              |
| e2e `public-menu.spec.ts`     | Rows read with disclosures opened; new text order; chips (subcategories are headings); a default current chip; two "View the menu" links on Home; dish and option selectors in the large-menu test (also: disclosures closed). New: disclosure keyboard test, no selectable options                                   |
| e2e `locale.spec.ts`          | Opens the header language menu first (also without JavaScript); new: Escape closes it and returns focus                                                                                                                                                                                                               |
| e2e `customer-shell.spec.ts`  | "Nothing hidden behind the fixed tab bar" became "the last control at the end of the page is on top" (there is no fixed bar; same protection)                                                                                                                                                                         |
| e2e `accessibility.spec.ts`   | Keyboard order: the language menu now precedes the content                                                                                                                                                                                                                                                            |

## 8. Evidence

**Gates on the final tree:**

| Gate                           | Result                                                                   |
| ------------------------------ | ------------------------------------------------------------------------ |
| Format, lint, typecheck, build | pass (lint with zero warnings)                                           |
| Unit                           | 789 (82 + 304 + 307 + 96)                                                |
| `test:db`                      | 621                                                                      |
| e2e                            | 343, three Chromium profiles; axe WCAG 2.2 AA on every page in en and hu |
| Architecture                   | 0 violations                                                             |

**Defects found and fixed during the work:**

- horizontal overflow at 390 px: the grid's auto column grew to fit an unbreakable word;
- long venue names pushing the tabs off the header from 768 px (axe contrast);
- the language menu not closing (it covered the tabs on phones);
- a lone featured dish in a three-column grid;
- empty halves on state pages;
- no chip marked before scrolling.

**Mutation:**

- unit 11 of 11: Home content gating, featured filter, cap and subcategories, disclosure rule,
  checkbox options, information-only label, contrast, a colour token, a third-party font host,
  the missing-translation mark;
- page level 4 of 4: default chip, Escape, details closed by default, long-name header.

**Performance (local, one machine, Pixel 7 width, three runs):**

| Case                                | HTML    | Transferred | DOM nodes | DOM content loaded, 1× / 4× CPU | Section jump, 4× | Open details, 4× |
| ----------------------------------- | ------- | ----------- | --------- | ------------------------------- | ---------------- | ---------------- |
| Fixture menu (6 dishes)             | 32.9 KB | 7.6 KB      | 205       | 82 – 157 ms / 105 – 184 ms      | 20 – 32 ms       | 18 – 40 ms       |
| Large (2,000 dishes, 6,000 options) | 6.74 MB | 120 KB      | 58,100    | 1.47 – 1.57 s / 3.89 – 4.38 s   | 0.75 – 0.83 s    | 0.19 – 0.34 s    |

**Compared with Run 2 on the same machine (planning re-measure):**

- the large page is 25 % larger (5.37 MB) with 31 % more nodes;
- page ready at 4× CPU is about 0.4 s slower;
- layout time **fell** (0.65 – 0.77 s, from 0.98 – 1.22 s) because closed details are not laid
  out.

Server render of the view: 15 / 240 / 2,000 items in about 8 / 43 – 62 / 394 – 494 ms (markup
18.5 KB / 263 KB / 2.15 MB). The per-dish SVG chevron was replaced by CSS during measurement.
The remaining large-menu cost is G-423: `content-visibility` (CSS) awaits the owner (Run 3
specification §5, OD-R3-4).

**Manual review:** every screen at 390, 768 and 1440 px in English and Hungarian, including an
open "Details" panel and the sticky chips while scrolling.
