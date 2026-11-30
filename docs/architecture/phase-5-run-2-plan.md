# Phase 5 Run 2 — Complete customer menu experience: plan and record

Authority: the owner's "Master Execution Authorization — Phase 5 Run 2" (2026-11-30), with the
Run 2 master prompt and detailed specification it attached (recorded as
[D-051](../DECISIONS.md#d-051)). They supplement Documents 01 – 05 and never override them.
Builds on Run 1 ([phase-5-run-1-plan.md](phase-5-run-1-plan.md), D-050).

## 1. Baseline

- Branch `claude/phase-1-audit-closure-x347eo`, HEAD = origin = `d338a55`, worktree clean;
  CI #61 succeeded on exactly that SHA.
- The five specification PDFs pass `sha256sum -c` against `docs/README.md`.
- G-401 is **open**: no allergen or dietary information in any form.

## 2. Data mapping (public contract → customer page)

The source is `publicMenuSchema` (strict, D-048 as amended by D-049), fetched and validated by
the Run 1 client. Nothing outside it is used; the API and contract are unchanged.

| Contract field                                    | Rendered as                                                                                                     |
| ------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| `sourceLocale`, the locales of all text records   | The menu's languages (§4); the language selector lists only locales the menu contains                           |
| `menus[].texts`                                   | Menu heading (h2) and a navigation entry                                                                        |
| `categories[].texts`, `subcategories[].texts`     | Category (h3) and subcategory (h4) headings and navigation entries, in published order                          |
| item `texts[].name`                               | Item name                                                                                                       |
| item `texts[].shortDescription`, `description`    | Lead text and full description (line breaks kept), when present; always from the same text record as the name   |
| item `texts[].altText`                            | **Not rendered**: no image is shown (media is excluded, D-048.3)                                                |
| item `texts[].state` (`draft`, `reviewed`)        | Not shown (D-050 R1-C3, kept)                                                                                   |
| `price`                                           | Exact minor units with the currency exponent: fixed, "from", or "price on request" (D-050 R1-C5)                |
| `availability`                                    | "Currently unavailable", in words                                                                               |
| `flags.featured`, `flags.new`, `flags.seasonal`   | Text labels "Featured", "New", "Seasonal" (controlled content flags, Doc 03 §7; no other claim)                 |
| `modifierGroups[]`                                | Informational list: group name, "Required"/"Optional", the selection rule from `minSelect`/`maxSelect`, options |
| option `texts`, `priceDeltaMinor`, `availability` | Option name, signed price difference (none shown for 0), "unavailable" in words                                 |
| `currency`                                        | Price formatting only                                                                                           |

**Branding:** the public tenant contract carries the slug and display name only; the platform
theme is the single default preset (D-040 O-3), and media references are excluded. Run 2 uses
the display name consistently and invents nothing else (G-422).

**Not rendered, by rule:** allergen facts (not in the contract; G-401), `mediaRef` (not in the
contract), ids, sequence, fingerprint (not in the contract).

## 3. Navigation

- A "Menu sections" navigation lists the menus, categories and (from tablet width) subcategories
  as in-page links to the positional section anchors (G-404: no public identifiers).
- Shown only when there are at least two sections to move between.
- Phones: a wrapped list above the menu (not sticky, so zoom and small screens keep their
  space). Desktop: a sticky side column.
- The current section is marked with `aria-current="location"` and by shape and weight, not
  colour alone. A small client component observes the sections; without JavaScript the links
  still work.
- Jumps are instant (no smooth scrolling): no motion to reduce, and no change to the page's
  scrolling behaviour elsewhere.
- Item entries stay non-interactive.

## 4. Languages and missing translations (D-051 choices)

- **One language state:** the existing anonymous, session-only choice (cookie, D-040 O-10) or
  `Accept-Language`. No URL locale, no profile.
- **Content language:** the visitor's language if the menu contains any text in it, otherwise
  the menu's source language.
- **Selector:** a "Menu language" control lists only the languages the menu contains, marks the
  current one (`aria-pressed`), and uses the existing switch endpoint. It is shown only when the
  menu has at least two languages.
- **Missing translation:** a record without text in the content language is shown in the
  **source language**, marked with its `lang`. The page then states it plainly. If the menu has
  no text in the visitor's language at all, the page says the menu is only available in the
  source language.
  - An item shown in the source language says so on the item ("In English").
  - A name, lead and description always come from one text record; locales are never mixed
    within a record.
  - Nothing is translated or generated.
- This is a transparent source-language state, which the Run 2 specification (§3.3) names as
  the option when no fallback is approved. G-415's alt-text concern does not arise: no image is
  shown. G-415 stays open for any future media display.

## 5. Home and Menu consistency (G-420)

Home asks for the menu state (one more public API call, G-419):

- **Published:** the intro says the menu is available, with a direct link.
- **Not published:** the existing intro.
- **Unknown (API or integrity failure):** a neutral intro that claims neither. Home shows no menu
  content either way.

## 6. Security boundaries (unchanged from Run 1)

- Tenant only from the canonical slug.
- Strict contract on the web, failing closed.
- The view model is the allowlist.
- No allergen or dietary information.
- The client navigation component receives only section ids and their names, which the page
  already shows.
- No API, contract, schema, privilege, RLS, rate-limit, cache, compression or timeout change.

## 7. Test plan

- **Unit:**
  - view model: locales, missing translations, records never mixed, flags, groups, options,
    deltas, selection rules, ordering, empty values;
  - rendering: landmarks, heading order, `lang`, words not colour, no forbidden text, no
    interactive item;
  - navigation entries;
  - Home state copy;
  - prices and deltas at the boundaries;
  - a large-menu render measurement.
- **DB:**
  - the Run 1 suite;
  - a Run 2 suite: a bilingual publication through the owner services, every Run 2 field
    delivered as published, missing translations absent rather than copied, isolation and
    fail-closed.
- **E2E:**
  - fixtures published through the owner API, now including descriptions, flags, groups,
    options and Hungarian translations (complete and missing);
  - language switching;
  - G-420;
  - navigation and its active state;
  - error and empty states;
  - responsive widths and 200 % zoom;
  - keyboard and focus;
  - axe in both languages;
  - a large stored snapshot for performance observation only.
- **Mutation:** field boundary, locale choice, record mixing, prices and deltas, availability,
  navigation and the G-401 gate.

## 8. Outcome (verification evidence)

Gate totals are in [`STATUS.md`](../STATUS.md) ("Phase 5 Run 2").

**Mutation checks** (targeted, each reverted):

| Set                             | Caught | Notes                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| ------------------------------- | ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| View, rendering and Home (unit) | 23/24  | Locale chosen even if absent; fields mixed across locales; untranslated not counted or not marked; wrong `lang`; all platform locales listed; strict source check removed; flags; option availability; blank text kept; **alt text used as a description** (first survived, a test was added); navigation rules; delta sign and zero; selection rule; notice; required label; Home states and item count. **Equivalent:** the selector hard-coded to `en`/`hu` (it is shown only when the menu contains both platform locales) |
| Page level (rebuild, e2e)       | 3/3    | No end-of-page rule in the section navigation; Home ignoring the menu state; the menu ignoring the visitor's language                                                                                                                                                                                                                                                                                                                                                                                                          |

**Findings (fixed in this run):**

- **Section navigation at the end of the page:** the last, short sections could never be marked
  as current. The rule now prefers the section the visitor jumped to (found by e2e).
- **Smooth scrolling** made programmatic scrolling asynchronous across the shell, which an
  existing test detected. It was removed: jumps are instant.
- **Navigation styling:** menus are now shown as group labels, so weight alone never marks the
  current entry (found in screenshots).
- **Markup weight:** named component classes (R2-7) cut the large page from 6.94 MB to 5.37 MB.

**Regression test change, recorded:** the D-037 test "one visitor exhausting the public budget
does not deny service to another" counted 100 successful Home views. Since R2-5, Home makes two
public calls, so the 61st Home view is refused (G-419).

- The test's property is unchanged. It now runs on a one-call page (Offers), with the same
  100-of-125 assertion.
- A new test pins Home's cost exactly: 60 views pass, then every request is refused. It uses a
  reserved visitor address (G-57).

**Adversarial review (no open finding):**

- **Tenant authority:** the language choice and section navigation never change the tenant.
  A slug, query, header or cookie cannot select another tenant (Run 1 tests, still passing).
- **Field boundary:**
  - the raw HTML in both languages, including the serialized React payload, carries no alt
    text, media reference, id, text `state`, draft or reviewed marker, allergen or dietary
    word;
  - the client navigation receives only section ids and names;
  - an unknown field, unknown locale, dietary label or unknown flag in a stored snapshot is a
    generic 500 (DB).
- **Locale handling:** an unsupported `Accept-Language` or query value is ignored and never
  echoed.

**Performance (local, this machine; not extrapolated):**

| Case (synthetic, half translated, one group of 3 options per item) | Items | Rendered markup | Server render median (7 runs × 3) |
| ------------------------------------------------------------------ | ----- | --------------- | --------------------------------- |
| Small                                                              | 15    | 16.7 KB         | 5 – 8 ms                          |
| Medium                                                             | 240   | 218 KB          | 38 – 49 ms                        |
| Large                                                              | 2,000 | 1.74 MB         | 330 – 390 ms                      |

**Delivered pages (e2e, 3 runs per project):**

| Page                          | Delivered HTML | Server response | DOM content loaded | DOM nodes | Layout shift |
| ----------------------------- | -------------- | --------------- | ------------------ | --------- | ------------ |
| Fixture menu (8 items)        | about 39 KB    | 20 – 25 ms      | 80 – 150 ms        | 194       | 0            |
| Large stored snapshot (2,000) | 5.37 MB        | 0.58 – 0.69 s   | 1.17 – 1.35 s      | ~44,000   | 0            |

- Commands:
  `MENU_RENDER_MEASUREMENTS_FILE=… pnpm --filter @platform/web exec vitest run menu-render`, and
  `MENU_PAGE_MEASUREMENTS_FILE=… pnpm test:e2e`.
- Client work: one scroll handler (passive, at most once per frame) and no request after load.
- The large page's size is G-423.
