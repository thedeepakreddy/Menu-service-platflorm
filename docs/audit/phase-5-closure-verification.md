# Phase 5 — governance consolidation and closure verification

Authority: the owner's "Master Execution Authorization — Phase 5 Governance Consolidation and
Closure" (2026-11-30) and its two attached documents (master prompt; detailed verification
specification). Decisions: [D-054](../DECISIONS.md#d-054).

This is a governance and verification batch. No feature was developed, and no application code
changed. One e2e test was added as evidence for OD-R3-7 (§3).

**Result:** Phase 5 does **not** meet the Document 05 closure criteria. **Phase 5 stays open.**
The exact missing criteria and a bounded remediation are in §5 and §6. This document makes no
production-readiness claim.

## 1. Baseline (verified in this session)

| Item              | Evidence                                                                                                                                                                                                        | Type                    |
| ----------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------- |
| Branch and commit | `claude/phase-1-audit-closure-x347eo` at `3830610147…` = origin; worktree clean                                                                                                                                 | inspected (git)         |
| CI                | #65 success on exactly `3830610`; #64 (`6ca2859`, redesign), #62 (`4eab250`, Run 2), #61 (`d338a55`, Run 1) success                                                                                             | CI (GitHub API)         |
| PDFs              | all five pass `sha256sum -c` against `docs/README.md`                                                                                                                                                           | inspected               |
| Run 1 – 3 records | D-050 – D-053; run plans; [Run 3 verification report](phase-5-run-3-verification-report.md)                                                                                                                     | inspected               |
| Test totals       | Run 3 final tree: unit 795, `test:db` 621, architecture 0 (CI #65; prior session). **This batch:** full e2e re-run on this tree after the added OD-R3-7 test: **472 passed** (469 + 3), three Chromium profiles | CI; test (this session) |

Document 05 (7 pages) and Document 03 (customer experience) were read in full from the
repository PDFs for this verification.

## 2. D-052: owner decisions recorded

Recorded in D-054 (append-only). D-052 is kept as written, with a pointer in its status line, as
D-048 → D-049 did.

| ID   | Owner decision                                      | Verification of the stated linkage                                                                                                                                                                                                                                                                                                                                                                |
| ---- | --------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| DR-1 | approved                                            | —                                                                                                                                                                                                                                                                                                                                                                                                 |
| DR-2 | remains approved                                    | —                                                                                                                                                                                                                                                                                                                                                                                                 |
| DR-3 | approved                                            | —                                                                                                                                                                                                                                                                                                                                                                                                 |
| DR-4 | approved; verify linkage to R2-5                    | **Verified.** DR-4 amends exactly one clause of R2-5, "Home renders no menu content". R2-5's three Home states (published, not published, unknown) are unchanged. `homeContent` (`customer/home-state.ts`) shows menu content only in the `available` state and maps every failure, an empty publication and integrity errors to `unknown` (unit `home-state.test.ts`; e2e "Home and Menu agree") |
| DR-5 | approved as the item-detail form, subject to Doc 03 | Recorded with the Doc 03 §8 limits: image (G-426) and verified safety facts (G-401) are not shown. Modifier selection is not offered (options are informational; Doc 03 §8 "browsing is informational in MVP")                                                                                                                                                                                    |
| DR-6 | approved; verify OD-R3-7 linkage                    | **Verified.** DR-6 states "subcategories are headings, and reading one marks its category"; that is OD-R3-7. It was implemented (`chipFor` in `customer/menu-contents.tsx`) but **not tested** until this batch: the new e2e test "reading a subcategory marks its category chip" passes on all three profiles, and a mutant that drops the parent mapping fails it                               |
| DR-7 | approved                                            | —                                                                                                                                                                                                                                                                                                                                                                                                 |
| DR-8 | approved as an interim public-product rule only     | No image capability is authorized; G-426 stays proposal-only (§7)                                                                                                                                                                                                                                                                                                                                 |

## 3. D-050 and D-051 reconciliation (exact records)

**D-050 (Run 1):**

- The record marks R1-C1 – R1-C6 `proposed`.
- The owner's Run 2 specification, quoted in D-051, says: "Review D-050 choices as
  approved/recorded; do not silently change them" and "Record D-050 approved choices according to
  governance, including narrowly scoped amendments required by actual implementation".
- D-051 records that wording and a disposition per choice. Review finding GF-1 said this had not
  been reflected in D-050 itself.

With the owner's consolidation authorization, D-054 records R1-C1 – R1-C6 as **approved** (owner,
through the Run 2 specification), subject to the D-051 dispositions:

| D-050 | Consolidated status                                                                                                        |
| ----- | -------------------------------------------------------------------------------------------------------------------------- |
| R1-C1 | approved; **superseded** by the Run 2 scope (content shown under R2-1 and DR-5)                                            |
| R1-C2 | approved; **amended** by R2-2 and R2-3, which themselves remain **proposed** (below); the implementation follows R2-2/R2-3 |
| R1-C3 | approved; kept (draft texts shown as published, no label). OD-R3-6 did not change it                                       |
| R1-C4 | approved; kept, extended by the Home states (R2-5)                                                                         |
| R1-C5 | approved; kept, extended to option deltas. Run 3 F-R3-2 adds fail-closed on off-step amounts (D-053 R3-5, proposed)        |
| R1-C6 | approved as a record of fact (two calls per Menu view); G-419 stays open                                                   |

**D-051 (Run 2):**

- **No owner approval** of R2-1 – R2-7 exists in any repository record:
  - the Run 3 planning review recommended approval but approved nothing;
  - the Run 3 authorization did not decide OD-R3-1;
  - this authorization approves D-052, not D-051.
- So the D-051 items stay **proposed**, except where an approved D-052 decision has replaced part
  of them. Nothing is reinterpreted.

| D-051 | Status after this batch                                                                                                                                                                                                                                                                                                           |
| ----- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| R2-1  | **proposed.** Its interaction form ("read-only, nothing selectable") is now governed by approved DR-5 (the "Details" disclosure; options information only). The content list, flag labels and selection-rule wording stay proposed                                                                                                |
| R2-2  | **proposed**                                                                                                                                                                                                                                                                                                                      |
| R2-3  | **proposed** (GF-3 wording note stands)                                                                                                                                                                                                                                                                                           |
| R2-4  | **proposed in part.** Its layout ("sticky side column from 1024 px; a wrapped list on smaller screens"; subcategories as entries from 1024 px) is **superseded** by approved DR-6. The anchor mechanics (positional anchors, `aria-current="location"`, no smooth scrolling, shown only with at least two sections) stay proposed |
| R2-5  | **proposed in part.** The clause "Home renders no menu content" is **superseded** by approved DR-4. The three Home states stay proposed                                                                                                                                                                                           |
| R2-6  | **proposed** (consistent with approved DR-1: one monochrome preset)                                                                                                                                                                                                                                                               |
| R2-7  | **proposed**                                                                                                                                                                                                                                                                                                                      |

**OD-R3-1 is therefore partly settled:** D-050 is consolidated, and D-051 stays open as listed
above.

## 4. Document 05 / G-425 acceptance matrix

**Criteria source:**

- Document 05 §13, Phase 5: "Implement customer screen map and journeys from Document 03:
  Home/Menu/Offers/Info, item details, search, filters, responsive navigation, customer actions and
  state handling. Respect localization, privacy, QR context, accessibility and performance
  requirements. Exit: customer journey e2e and responsive/accessibility gates".
- Document 05 §11: Phase 5 is "Home, Menu, Offers, Info, search/filter, item details, responsive
  UI"; its exit gate is "Journey/e2e/accessibility gates".
- Document 05 §11 and §17: phase order and scope change only through a documented, approved
  amendment.
- Each work-package item is read against its Document 03 section, and the exit gate against
  Document 03 §22 – §23.

**Evidence types:** CI (run by CI on the exact commit), test (automated, run locally and in CI),
manual (performed and recorded), reported (recorded by an earlier session, not re-run here), not
evidenced.

### 4.1 Work package (Doc 05 §13)

| #   | Criterion (source)                     | Evidence                                                                                                                                                                           | Type                    | Status             | Residual / limitation                                                                                                                                                       |
| --- | -------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------- | ------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| W1  | Home (Doc 03 §6)                       | Home shows identity, the menu state, the section index, counts, languages, featured dishes and links (DR-4); missing modules are omitted, not placeheld; `home-state.test.ts`; e2e | CI, test                | **partial**        | Doc 03 §6 modules without a data source: business introduction, quick actions, offers, gallery, hours, location, social. Needs owner content (Phase 6) and offers (Phase 7) |
| W2  | Menu (Doc 03 §7)                       | Published hierarchy and order, category navigation usable on small screens, item cards (name, lead, price, tags, availability), controlled flags; unit, e2e, DB                    | CI, test                | **pass** (scope)   | Item image not shown (G-426); sorting not enabled (Doc 03: "when enabled")                                                                                                  |
| W3  | Offers (Doc 03 §11)                    | Honest empty state only. No offers contract or data exists                                                                                                                         | CI, test (state only)   | **blocked**        | Offers content is Phase 7 ("QR & campaign content: offers, scheduling") work                                                                                                |
| W4  | Info (Doc 03 §12)                      | Honest empty state only. No business-information contract or data exists                                                                                                           | CI, test (state only)   | **blocked**        | Business information is Phase 6 ("business info") work                                                                                                                      |
| W5  | Item details (Doc 03 §8)               | Inline "Details" disclosure (DR-5, approved): full description, price and format, availability, modifier groups with rules and signed deltas; informational only                   | CI, test                | **partial**        | Image (G-426) and verified safety facts (G-401) are not shown. Modifier selection is not offered (informational MVP)                                                        |
| W6  | Search (Doc 03 §7, §10; screen map)    | Not implemented (G-424)                                                                                                                                                            | —                       | **fail**           | No approved decision on search semantics                                                                                                                                    |
| W7  | Filters (Doc 03 §7, §10)               | Not implemented (G-424)                                                                                                                                                            | —                       | **fail**           | Dietary filters are additionally blocked by G-401                                                                                                                           |
| W8  | Responsive navigation (Doc 03 §5, §16) | Four tabs at every width, active state, accessible labels; 13 pages × 6 widths without overflow; keyboard; tab change one request                                                  | CI, test                | **pass**           | Chromium only (G-427)                                                                                                                                                       |
| W9  | Customer actions (Doc 03 §13)          | Not implemented: no call, email, directions, external booking or inquiry. No contact or reservation data exists                                                                    | —                       | **fail / blocked** | Contact data is Phase 6; external reservations are Phase 9 ("external reservations/actions")                                                                                |
| W10 | State handling (Doc 03 §20)            | Loading (pending indicator), empty, unavailable, network/API failure with `retry`, invalid tenant (indistinguishable 404), locale fallback: all tested                             | CI, test                | **partial**        | No results (search absent), invalid QR context (Phase 7), stale content (no cache layer), AI states (Phase 9): not applicable yet                                           |
| W11 | Localization (Doc 03 §15)              | Detection, choice, session persistence, supported-locale resolution, transparent source-language fallback, locale formatting; unit and e2e                                         | CI, test                | **pass**           | R2-2 and R2-3 still proposed (§3)                                                                                                                                           |
| W12 | Privacy (Doc 03 §19)                   | Anonymous browsing, no cookie except the session-only locale, no login state; no analytics                                                                                         | CI, test                | **pass** (scope)   | Analytics are Phase 8b; none are collected                                                                                                                                  |
| W13 | QR context (Doc 03 §3)                 | Direct path entry only; no QR destination or context resolution                                                                                                                    | —                       | **blocked**        | QR context and lifecycle are Phase 7                                                                                                                                        |
| W14 | Accessibility (Doc 03 §16)             | axe WCAG 2.2 AA on every page and state (en, hu); keyboard; focus visible and not obscured; target size; reflow; text spacing; reduced motion; structure                           | CI, test                | **partial**        | No manual screen-reader pass; no find-bar check; no Firefox or Safari (G-427); no certification                                                                             |
| W15 | Performance (Doc 03 §17)               | Run 3 measurements and the containment fix (G-423)                                                                                                                                 | test, manual (measured) | **not evidenced**  | No approved thresholds (OD-R3-4, G-22); the large-menu jump is 0.73 s at 4× CPU                                                                                             |

### 4.2 Exit gate (Doc 05 §13: "customer journey e2e and responsive/accessibility gates") against Doc 03 §22

| #   | Doc 03 §22 acceptance criterion                                                          | Evidence                                                                                                      | Status                       |
| --- | ---------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- | ---------------------------- |
| J1  | QR scan or direct entry resolves the correct tenant and optional context without leakage | Direct entry: e2e isolation, header spoofing, parallel tenants, indistinguishable states. QR: none            | **partial** (QR blocked)     |
| J2  | Navigate all four tabs and return without losing coherent context                        | e2e tabs, keyboard, titles                                                                                    | **pass**                     |
| J3  | Menu category navigation, item detail and search/filters across breakpoints              | Navigation and details: e2e. Search and filters: absent                                                       | **fail** (search, filters)   |
| J4  | Modifiers, pricing and availability accurate; no order or payment controls               | unit, e2e (no form, checkbox or selectable control)                                                           | **pass**                     |
| J5  | Verified allergen facts presented safely; missing facts not inferred                     | Allergen facts are not shown at all while G-401 is open; nothing is inferred (tested)                         | **blocked** (G-401)          |
| J6  | Offers show only valid published content and timezone-correct schedule state             | No offers data                                                                                                | **blocked** (Phase 7)        |
| J7  | Info hub links, hours, contact and reservation actions behave correctly                  | No info data or actions                                                                                       | **blocked** (Phase 6 / 9)    |
| J8  | Locale switching and fallback work; stale or missing translation states visible          | e2e language tests                                                                                            | **pass**                     |
| J9  | AI grounded, optional, conservative, unavailable gracefully                              | AI absent; core browsing works without it                                                                     | **not applicable** (Phase 9) |
| J10 | Accessibility, performance, caching and analytics/privacy release gates pass             | Automated accessibility passes; manual pending; performance thresholds unapproved; release gates are Phase 10 | **partial**                  |

Of the Doc 03 §23 e2e scenarios, Run 1 – 3 cover:

- browsing categories;
- item details with unavailable items;
- language change and fallback;
- isolation across two tenants;
- keyboard, mobile, tablet and desktop layouts and reduced motion.

They do **not** cover:

- QR entry and context;
- search, filters and no-results recovery;
- modifier selection;
- offer schedules;
- contact and reservation actions;
- AI;
- a manual screen-reader pass.

## 5. Closure decision

**Phase 5 is not closed.** Mandatory Document 05 Phase 5 items are failed or blocked:

- **Not implemented, no data dependency:** search (W6) and filters (W7), with J3.
- **Blocked by later phases' data or capabilities** (owner content in Phase 6; offers and QR in
  Phase 7; external actions in Phase 9): Offers content (W3, J6), Info content (W4, J7), customer
  actions (W9, J7) and QR context (W13, J1).
- **Partial or not evidenced:** item-detail image and safety facts (W5; G-426, G-401); manual
  accessibility (W14; G-427); approved performance thresholds (W15; G-423).

Document 05 §11 and §17 allow a scope change only through a documented, approved amendment, and
none exists for Phase 5. G-425 therefore stays open. What **is** complete and evidenced: the
customer menu experience on published data (W2, W8, W11, W12, J2, J4, J8), plus the security,
isolation and fail-closed properties recorded in the Run 1 – 3 reports.

## 6. Bounded remediation (owner decision OD-P5C-1)

| Option                                                           | Content                                                                                                                                                                                                                                                                                                                                                                                                                                                              | Effect                                                                                                                                  |
| ---------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| **A. Roadmap amendment, as D-044 did for Phase 8 (recommended)** | Re-scope Phase 5 to "customer experience on published menu data". Move, by name: Offers content and QR context → Phase 7; Info content and contact/directions actions → Phase 6 (business info), with a customer slice; external reservation and inquiry → Phase 9; item image → G-426 decision; dietary display and filters → G-401 decision. **Keep** in Phase 5 a final run for search and non-dietary filters (W6, W7) and the manual accessibility pass (G-427) | Phase 5 can close after that run with evidence. The dependency-driven items get a named home instead of keeping Phase 5 open for months |
| B. Keep Phase 5 open across Phases 6 and 7                       | Deliver W3, W4, W9 and W13 as their data appears, then close Phase 5                                                                                                                                                                                                                                                                                                                                                                                                 | No amendment; Phase 5 stays open while later phases run, which Doc 05 §11 sequencing does not anticipate                                |
| C. Amendment moving search and filters too                       | As A, with search and filters also moved                                                                                                                                                                                                                                                                                                                                                                                                                             | Phase 5 could close after the manual accessibility pass, but Doc 03's Menu screen ("search, filters") would then wait for a later phase |

**Smallest work to close Phase 5 under option A:**

1. An owner decision on search semantics (fields searched: names, descriptions, category names;
   matching rules; no dietary terms while G-401 is open) and on non-dietary filters (category,
   price range, flags), with the Doc 03 §10 states (empty query, no results, reset).
   - Implementable on the web from the already-delivered public menu, without an API or contract
     change. A server-side search would be a separate decision.
2. A manual screen-reader, find-bar and Firefox/Safari pass (G-427), recorded.
3. A decision on performance thresholds (OD-R3-4; proposal in §8).

## 7. Gap consolidation (status preserved unless evidence changed)

| Gap                                      | Status after this batch                                                                                                                                                   |
| ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| G-401                                    | open; no allergen or dietary display, claim, inference or filter (contract-drift and leakage tests)                                                                       |
| G-402, G-404, G-406, G-411, G-415, G-418 | open; unchanged (not touched by Phase 5 runs beyond what their entries record)                                                                                            |
| G-412                                    | accepted trade-off; unchanged                                                                                                                                             |
| G-414                                    | accepted residual; unchanged                                                                                                                                              |
| G-419                                    | open (§9)                                                                                                                                                                 |
| G-423                                    | open (§8)                                                                                                                                                                 |
| G-424                                    | open (deferred); it is now a **Phase 5 closure blocker** (W6, W7)                                                                                                         |
| G-425                                    | open; criteria verified (this document); OD-P5C-1 added                                                                                                                   |
| G-426                                    | open; proposal only. Verified: no image storage, upload, processing, delivery, API, contract, schema or dependency exists; CSP `img-src` unchanged (`'self' data: blob:`) |
| G-427                                    | open; nothing performed since Run 3 (§10)                                                                                                                                 |
| PP-01 – PP-11                            | open; unchanged                                                                                                                                                           |

## 8. G-423 — consolidated, with a threshold proposal (not approved)

**Run 3 evidence** ([report §4](phase-5-run-3-verification-report.md)):

- one local machine, the Pixel 7 profile, three runs, ranges given;
- category containment adopted;
- per-dish containment rejected (a jump landed about 280 px off);
- 2,000 dishes at 4× CPU:
  - DOM ready 3.85 – 4.28 s → 2.65 – 3.03 s;
  - layout 0.60 – 0.70 s → 49 – 62 ms;
  - opening details 119 – 155 → 43 – 47 ms;
  - the section jump 707 – 816 → 728 – 752 ms (no change).
- **Variability:** small-menu DOM ready varies 0.11 – 0.84 s from server timing alone. Three runs
  per case is a small sample.

**Proposed thresholds** (for the owner; observation-only until production hardware exists,
G-22). They are built on the medium menu as the representative case (≤ 300 dishes), on the
Pixel 7 profile at 4× CPU, measured by `menu-performance.spec.ts`, with the median of five runs:

| Measure                    | Medium (≤ 300 dishes) | Large (2,000 dishes, the 4 MiB limit case) | Basis                                                                                       |
| -------------------------- | --------------------- | ------------------------------------------ | ------------------------------------------------------------------------------------------- |
| DOM ready                  | ≤ 1.2 s               | ≤ 3.5 s                                    | Current medians with ~30 – 40 % headroom; large improved by the fix                         |
| Click to next frame (jump) | ≤ 200 ms              | ≤ 800 ms, interim                          | 200 ms is the "good" interaction guideline; large is an interim bound until the P7 decision |
| Opening details            | ≤ 100 ms              | ≤ 100 ms                                   | Current 22 – 47 ms                                                                          |
| Layout shift (CLS)         | < 0.1 (asserted)      | < 0.1 (asserted)                           | Already asserted in CI                                                                      |
| Server render of the view  | ≤ 100 ms              | ≤ 600 ms                                   | Run 3 specification §5.3                                                                    |

G-423 stays **open** until the owner approves thresholds, the P7 choice is made (§11), and the
large-menu jump is accepted or fixed.

## 9. G-419 — consolidated

- **Pinned in e2e** (no limit changed):
  - Home and Menu: 2 calls per view, 60 views per address per minute;
  - Offers and Info: 1 call, 120 views;
  - the language switch, 0 calls;
  - section links, no request;
  - a tab change, one server request with the target page's calls;
  - `retry`, the page's calls once per press.
- **Shared-address risk** (many diners behind one venue Wi-Fi or carrier NAT address): about 30
  diners opening Home and Menu within a minute exhaust the address's budget, and further views see
  the generic error (HTTP 500, G-54).
- **Options:**
  - A: a combined public read (contract change);
  - E: edge or shared-store limiting with better client identity (PP-04, infrastructure);
  - B: a state-independent Home (amends approved DR-4 and proposed R2-5).
- **Recommendation unchanged:** A with E under PP-04, before production.
- No endpoint, rate-limit, cache, compression or infrastructure change was made. G-419 stays
  **open**.

## 10. G-427 — outstanding manual checks

Not performed (no screen reader, real find bar, Firefox or Safari in this environment):

1. NVDA with Firefox, VoiceOver with Safari (macOS and iOS), and TalkBack with Chrome, on Home,
   Menu (tabs, chips, the disclosure, the language menu), the states and "Try again".
2. The browser find bar on text in a closed disclosure and in an off-screen (contained) category.
3. Firefox and Safari layouts at 320, 390 and 1280 px.
4. Printing a large menu.

**No certification is claimed. G-427 stays open.**

## 11. SEO (OD-R3-5) and section jump (P7): recommendations, not implemented

**SEO.** Current state: every response carries `noindex, nofollow` (meta and `X-Robots-Tag`).
There is no sitemap, robots file, structured data, meta description or canonical link (tested).

| Item             | Recommendation                                                                                                                                                                                                                                                                | Privacy and risk                                                                                                      |
| ---------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| Indexing         | **Keep `noindex` everywhere** until a production, environment-scoped release decision (Phase 10). If indexing is ever enabled, only active venues' 200 pages may lose `noindex`. Error, not-found (which covers unknown, suspended and retired) and staging responses keep it | Indexing makes a venue's existence discoverable. QR distribution already makes it public; the decision is the owner's |
| Canonical link   | **Add only together with indexing.** When added: the canonical tenant path on `WEB_PUBLIC_ORIGIN`, no query string, only on 200 pages. Web-only; no API or contract change                                                                                                    | On a `noindex` page it has little effect; adding it now is churn                                                      |
| Sitemap          | **Do not add.** Listing every active slug defeats the indistinguishable-404 design (D-027, D-040 O-1)                                                                                                                                                                         | Enumeration of tenants                                                                                                |
| robots.txt       | Follows the indexing decision. Until then, the existing 404 is fine                                                                                                                                                                                                           | —                                                                                                                     |
| Structured data  | **Not until** G-401 is decided and a reviewed mapping exists. The schema.org menu vocabulary has dietary fields, and the payload would add page weight (G-423)                                                                                                                | Unverified dietary claims                                                                                             |
| Meta description | None. No accurate source field exists, and inventing one is excluded                                                                                                                                                                                                          | —                                                                                                                     |

**Section jump (P7).** On very large menus a section link costs about 0.5 s of script at 4× CPU,
because the Next.js router re-renders on the `popstate` a hash link creates. It is 163 – 203 ms on
the 240-dish menu and about 70 – 100 ms on small menus.

| Option                                         | Effect                                                                                                       | Risk                                                                                                                                  |
| ---------------------------------------------- | ------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------- |
| Keep (current; **recommended for now**)        | Standard anchor behaviour: each jump is a history entry, Back returns to the previous section, URL shareable | Slow jump on very large menus only                                                                                                    |
| P7a: `replaceState` and scroll from JavaScript | Removes the cost; the URL still shows the section                                                            | **Changes history semantics:** Back leaves the page instead of the previous section; focus handling must be re-implemented and tested |
| P7b: push a Next-compatible history state      | Keeps history entries                                                                                        | Depends on Next.js internals (`__NA` state); fragile across upgrades. Not recommended                                                 |
| P7c: scroll without changing the URL           | No cost                                                                                                      | Loses the shareable section URL and the no-JavaScript behaviour                                                                       |

No change made. A switch to P7a needs a documented owner decision.

## 12. Changes in this batch

- **Documentation:** this report; DECISIONS (D-054; status pointers in D-050, D-051 and D-052;
  index rows); GAPS (G-423, G-424, G-425); STATUS; CLAUDE.md (D-052 status).
- **Test:** one e2e test (`public-menu.spec.ts`, "reading a subcategory marks its category chip")
  as OD-R3-7 evidence. A mutant was caught.
- **Test reader fix (finding F-R3-6, found by CI #66 on `783210d`):**
  - **Cause:** Run 3's category containment (R3-1) makes `innerText` read an off-screen category as
    empty. The existing test "renders the published structure…" then failed on desktop in CI,
    with the "Espresso" row read as `""`. It had passed in CI #65 and locally, so it was
    timing-dependent.
  - **Effect:** the same cause could have let three negative isolation checks ("each venue shows
    only its own menu", "no other venue's text") pass without reading every category.
  - **Reproduced deterministically:** a short viewport gives `""`; with the containment lifted, the
    row reads "Espresso €2.50".
  - **Fix (test-only):** `renderAll` and `mainText` in `public-menu.spec.ts`, and the same step in
    the content-limits test of `hardening.spec.ts`. They lift `content-visibility` through the CSS
    object model before reading, so every check reads every category again, as before Run 3.
  - This restores the tests' strength; the product is unchanged.
  - **Evidence:** the affected tests ran five times on three profiles (75 passed); full e2e 472
    passed; CI on the final commit (STATUS).
- **No change to:** application code, API, contract, schema, migration, RLS, privilege, security
  policy, rate limit, cache, compression, timeout, dependency, infrastructure or the PDFs. No test
  was weakened.
