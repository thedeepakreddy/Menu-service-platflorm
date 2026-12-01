# D-052 decision review (Phase 5 Run 3, checkpoint B)

> **Outcome (2026-12-01):** the owner approved DR-1 and DR-3 – DR-8 in
> [D-054](../DECISIONS.md#d-054) (DR-5 as the item-detail form subject to Document 03; DR-8 as an
> interim rule only). This review is kept as written.

Authority: the owner's "Master Execution Authorization — Phase 5 Run 3" (2026-11-30) and its
attached specification §8. The owner:

- approved the **overall customer-facing redesign direction**: monochrome black, white and
  grayscale UI, Inter typography, food-first presentation, and the redesigned navigation and
  layout;
- kept **DR-2 (Inter)** approved;
- did **not** blanket-approve DR-1 or DR-3 – DR-8, and asked for an individual review of each.

This review records evidence, risks and a recommendation per decision. **No status changes:**
DR-1 and DR-3 – DR-8 stay `proposed` in [D-052](../DECISIONS.md#d-052) until the owner decides
each one. Run 3's own decision record is [D-053](../DECISIONS.md#d-053).

Evidence is from the Run 3 tree (redesign baseline `6ca2859`, CI #64) and the Run 3 tests named
below.

## Summary

| ID   | Decision (short)                       | Interacts with                                    | Run 3 finding                                                          | Recommendation                                  |
| ---- | -------------------------------------- | ------------------------------------------------- | ---------------------------------------------------------------------- | ----------------------------------------------- |
| DR-1 | "Noir" monochrome preset               | D-040 O-3 (one preset, approved), G-422           | none                                                                   | Approve                                         |
| DR-3 | Black header, word tabs, language menu | D-040 O-4 (four tabs, approved), Doc 03 §5        | footer name overflow at 320 px (fixed, F-R3-1)                         | Approve                                         |
| DR-4 | Home shows published-menu facts        | D-051 R2-5 (proposed), Doc 03 §6, G-419           | none; no extra request                                                 | Approve, together with R2-5                     |
| DR-5 | Dish "Details" disclosure              | D-051 R2-1 (proposed), Doc 03 §8, G-423 option P2 | none; closed details are findable and keyboard-operable                | Approve, recording it as the Doc 03 §8 form     |
| DR-6 | Sticky section chips                   | D-051 R2-4 (proposed), OD-R3-7, WCAG 2.4.11       | the strip never fully hides a focused control (tested both directions) | Approve; it also settles OD-R3-7                |
| DR-7 | Typographic state pages with tab links | D-040 O-1 (indistinguishable 404), O-4            | none                                                                   | Approve                                         |
| DR-8 | No imagery until a media capability    | G-426, D-048.3, D-412                             | consistent with the Run 3 instruction "G-426 proposal only"            | Approve as the interim rule until G-426 decided |

## DR-1 — "Noir" preset replaces "Porcelain"

- **Decides:** the single platform preset becomes strict monochrome: two white surfaces, two
  greys, black ink with two greys, hairline and control-boundary greys, black inverse chrome and
  a black/white focus ring. There is no hue anywhere in the interface.
- **Interaction:**
  - D-040 O-3 (approved) requires one governed platform preset and no tenant themes. DR-1 changes
    _which_ preset, not that rule.
  - G-422 (venue branding) stays open: no venue colour is possible either way.
- **Evidence:**
  - `apps/web/src/design/tokens.ts` mirrors `globals.css` (`tokens.test.ts` checks it).
  - Every text pair is ≥ 4.5:1, ink ≥ 7:1, and boundaries and focus ≥ 3:1 (contrast table in
    `tokens.test.ts`).
  - The test refuses raw colours and palette utilities in the source.
  - axe (WCAG 2.2 AA tags) passes on every customer page in both languages (e2e
    `accessibility.spec.ts`), and on the 240-dish menu (`menu-performance.spec.ts`).
- **Risks:**
  - State differences rely on words, shape and fill, never hue. This is deliberate (Doc 03 §8),
    and it is tested.
  - A future brand colour needs a new decision (G-422).
- **Recommendation:** approve. It implements the owner-approved "monochrome
  black/white/grayscale" direction exactly.

## DR-3 — Header: black bar, word tabs, language menu; no phone bottom bar

- **Decides:**
  - a black header with the venue name, the four tabs as words, and a language menu;
  - the language menu is a native disclosure holding the session-only form, and Escape or an
    outside click closes it;
  - the phone bottom tab bar is removed.
- **Interaction:**
  - D-040 O-4 (approved) keeps the four-tab navigation. DR-3 keeps all four tabs at every width,
    so O-4 is met.
  - Doc 03 §5 asks for a clear active state and accessible labels; neither requires a bottom bar.
- **Evidence:**
  - e2e `customer-shell.spec.ts` (tabs, keyboard, titles, end of page) and `locale.spec.ts`
    (including Escape and the no-JavaScript form);
  - Run 3 `hardening.spec.ts`: the tabs and the language menu stay inside the viewport from
    320 px to 1440 px, including the very long venue name; target size ≥ 24 px everywhere.
- **Run 3 finding F-R3-1 (fixed):** the footer's venue name, added by the redesign, did not wrap a
  very long unbreakable word. At 320 px the page scrolled sideways by 208 px (WCAG 1.4.10). It is
  fixed in CSS (`wrap-anywhere`) and covered by the 320 – 1440 px overflow test.
- **Risks:**
  - The header's venue name truncates with an ellipsis when it is long (`truncate`). The full name
    is in the page title and in Home's heading, and the text-spacing test (1.4.12) checks that the
    page content itself loses nothing.
  - With no bottom bar, the tabs are only at the top. On a long menu, a visitor scrolls back up or
    uses the chips (DR-6).
- **Recommendation:** approve.

## DR-4 — Home shows published-menu facts

- **Decides:** when the menu state is "available", Home shows:
  - a section index;
  - counts (menus, dishes, languages);
  - the dishes the venue flagged as featured;
  - links to the other tabs.

  All of it comes from the same strict fetch and allowlist as the Menu tab. Home shows none of it
  in any other state.

- **Interaction:**
  - It amends D-051 R2-5 (proposed: "Home renders no menu content"), so the owner should decide
    the two together.
  - Doc 03 §6 lists "featured categories/items" as a Home module.
  - **G-419:** Home already made two calls since R2-5. DR-4 adds **no** request; the menu read is
    the same.
- **Evidence:**
  - `home-state.test.ts` (content gating, featured filter and cap, integrity failure shows no
    content);
  - e2e "Home and Menu agree (G-420)";
  - Run 3 leakage test: Home carries no contract key, identifier or allergen word.
- **Risks:**
  - "Featured" reflects only the venue's own flag, never popularity (Doc 03 §7). This is tested.
  - With R2-5, Home costs two calls (G-419; see the Run 3 G-419 record).
- **Recommendation:** approve, together with R2-5. Removing it would not save a request.

## DR-5 — Dish "Details" disclosure

- **Decides:**
  - a dish with a description or options opens a native `<details>` showing them;
  - options stay information only: no checkbox, selection or cart;
  - a dish without details has no control.
- **Interaction:**
  - It refines D-051 R2-1 (proposed: dishes non-interactive).
  - Doc 03 §8 allows item detail as "a context-preserving modal/bottom sheet or accessible page,
    selected by responsive behavior and design rules". An inline disclosure is context-preserving
    and accessible, but it is a choice among those forms, so the owner should record it as the
    Doc 03 §8 form for now.
  - It is the G-423 planning option P2, adopted by the redesign.
- **Evidence:**
  - `menu-view.test.ts` (exactly one disclosure per dish with details, none otherwise, no form or
    checkbox, the "information only" label in both languages);
  - e2e "dish details" (keyboard open and close; nothing selectable);
  - Run 3 tests:
    - the last dish of a 2,000-dish page opens by keyboard after a jump (`menu-performance.spec.ts`);
    - closed details hold no forbidden field (leakage test);
    - the disclosure is a real `group` in the accessibility tree (`hardening.spec.ts`).
- **Risks:**
  - Content inside a closed disclosure is one step away. Its text stays in the page and is found by
    Chromium's scripted find (Run 3 test). Whether the browser's own find bar opens the disclosure
    could not be automated and is left for the manual check.
  - The `summary` holds the whole dish row, so a screen reader announces the row as one control.
    This is acceptable for the content and was checked in the accessibility-tree audit. A manual
    screen-reader pass is still recommended (see the Run 3 report, residual risks).
- **Recommendation:** approve, recording the inline disclosure as the Doc 03 §8 item-detail form
  until a separate item view is decided (G-425).

## DR-6 — Sticky section chips

- **Decides:**
  - a sticky chip strip at every width;
  - categories are chips, and a menu's name leads its group;
  - subcategories are headings, and reading one marks its category;
  - the first category is marked before the visitor scrolls.
- **Interaction:**
  - It amends D-051 R2-4 (proposed).
  - **OD-R3-7** (mark the parent when a hidden subcategory is being read) is already the DR-6
    behaviour, so it needs no separate change.
  - WCAG 2.4.11 (focus not obscured) applies to any sticky element.
- **Evidence:**
  - e2e "section navigation" (order, keyboard, default chip, subcategories);
  - Run 3 `hardening.spec.ts`: walking 40 focus stops forwards and backwards through the
    240-dish menu at 390 × 640 px, with the strip stuck, no focused control is entirely hidden.
    The check hit-tests five points per control, and it fails if the walk did not happen under a
    stuck strip.
  - A jump lands the heading below the strip (`menu-performance.spec.ts`).
- **Risks:**
  - The strip covers the top ~68 px of the viewport, so a focused control can be _partly_ under it
    while moving backwards. This meets 2.4.11 (AA) but not 2.4.12 (AAA, not the project target).
  - The strip is not sticky on very short viewports (≤ 30 rem height), by design.
- **Recommendation:** approve, and record OD-R3-7 as satisfied by DR-6.

## DR-7 — State pages

- **Decides:** one typographic pattern (rule, eyebrow, display heading, sentence, pill actions).
  From 1024 px, real links to the venue's other tabs sit beside it. No illustrations.
- **Interaction:** D-040 O-1 requires the unknown, suspended and retired states to be
  indistinguishable. The not-found page has no tenant links, so it reveals nothing.
- **Evidence:**
  - e2e state tests;
  - axe on every state;
  - Run 3: the unknown, suspended (also with a publication) and retired states give byte-identical
    responses on **all four tabs** once the slug and nonce are normalized (previously Home only).
  - The error and not-found responses are private, `no-store` and `noindex` and carry no
    diagnostics.
- **Risks:** none found.
- **Recommendation:** approve.

## DR-8 — No imagery until an approved media capability

- **Decides:** no photographs, placeholders or illustrations until a public media capability is
  approved (G-426).
- **Interaction:**
  - D-048.3 and D-412: `mediaRef` is internal and excluded from the public contract.
  - The Run 3 authorization says "G-426: investigation and proposal only".
  - The redesign spec allows food imagery only through approved data.
- **Evidence:**
  - the contract-drift test (alt text has a recorded "not shown" disposition; no media field may
    enter the contract);
  - e2e "items offer nothing to order … no image is shown";
  - the leakage test (no `mediaRef` or alt-text marker in any response);
  - the CSP `img-src` is unchanged.
- **Note:** the sample design canvas with openly licensed photographs was a separate preview
  artifact, outside the repository. It did not change the product and is not product content.
- **Recommendation:** approve as the interim rule. The [G-426 proposal](g-426-media-proposal.md)
  describes what would replace it.

## Owner decisions requested

1. DR-1, DR-3 – DR-8: approve, amend or reject each (recommendations above).
2. D-051 R2-1, R2-4 and R2-5 are amended by DR-5, DR-6 and DR-4. Decide each pair together.
3. Record OD-R3-7 as satisfied by DR-6, if DR-6 is approved.
