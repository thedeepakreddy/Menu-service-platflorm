# Phase 5 Run 3 — Hardening & Completion: detailed specification

Status: **planning document, not authorized for execution.** Prepared 2026-11-30 under the
owner's "Master Authorization — Phase 5 Run 3 Planning & D-051 Review". Run 3 implementation
starts only with a separate owner authorization, which also settles the decisions in §2.
Companion documents:

- [D-051 decision review](d-051-decision-review.md)
- [Run 3 master execution prompt](phase-5-run-3-master-prompt.md)
- [Run 3 test, security and acceptance matrix](phase-5-run-3-test-matrix.md)

Run 3 completes and hardens the existing customer experience (Runs 1 and 2). It adds **no
feature**: no ordering, checkout, payment, POS, accounts, personalization, memory, delivery
tracking, reservations, analytics, search or filters. It makes no API contract, schema,
migration, RLS, privilege, security-policy, rate-limit, cache, compression or timeout change,
and adds no dependency, except where §2 records an owner decision that explicitly authorizes
one.

## 1. Verified baseline (this planning session)

| Item                              | State                                                                                                                                 |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| Branch and commit                 | `claude/phase-1-audit-closure-x347eo` at `4eab250274f3393ba4938554dbd34862b8127120`; local = origin; worktree clean                   |
| CI                                | #62 (run 46430894740) `success` on exactly `4eab250`; #61 on `d338a55` (Run 1) and #60 on `93df732` (post-8a) also `success`          |
| Specification PDFs                | All five pass `sha256sum -c` against `docs/README.md`                                                                                 |
| Decisions                         | D-050 (Run 1; choices `proposed`, see review GF-1), D-051 (Run 2; choices R2-1 – R2-7 `proposed`)                                     |
| G-401                             | **open**: no allergen or dietary information in any customer form                                                                     |
| Recorded test totals at `4eab250` | unit 788, `test:db` 621, e2e 340, architecture 0 violations (recorded at Run 2, all run by CI #62; not re-run in this planning batch) |
| Re-measured now                   | Render and delivered-page performance (§5.1); everything else above is verified from the repository and the GitHub API                |

**Gap register at baseline** (`docs/GAPS.md`):

- **Closed in Phase 5:** G-420, G-421.
- **Accepted:** G-412 (trade-off), G-414 (residual), G-407 (design).
- **Deferred:** G-424.
- **Open and relevant to Phase 5:** G-401, G-404, G-415, G-418, G-419, G-422, G-423, G-22,
  G-51, G-54, G-57, G-50.
- **Production blockers:** PP-01 – PP-11 (G-42 – G-49 and others); PP-10 is not an
  independent review.

## 2. Owner decisions required before Run 3 executes

Run 3 must not resolve any of these itself. Each has a recommended default. If the
authorization does not decide an item, its default applies and is recorded as such.

| ID      | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | Recommended                                                                                                                                                                                                                               |
| ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| OD-R3-1 | **D-051 R2-1 – R2-7 and the D-050 disposition (GF-1)**                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | Per the [decision review](d-051-decision-review.md) §4                                                                                                                                                                                    |
| OD-R3-2 | **Phase 5 scope reconciliation (governance conflict).** Doc 05 defines Phase 5 as "customer screen map and journeys from Document 03: Home/Menu/Offers/Info, item details, search, filters, responsive navigation, customer actions and state handling", exit "customer journey e2e and responsive/accessibility gates". Runs 1 – 3 deliver the menu experience only. Offers and Info content (needs owner-managed content, Phases 6 – 7), search and filters (G-424), item detail as a separate view (Doc 03 §8; Run 2 shows details inline), customer actions (Doc 03 §13) and QR context (Phase 7) are not delivered. **Phase 5 cannot be declared complete after Run 3 without a documented, approved roadmap amendment** (Doc 05 §11, §17), as D-044 did for Phase 8 | Either (a) amend: close Phase 5 as "customer menu experience" and move the listed items to named later phases, or (b) keep Phase 5 open after Run 3 with those items listed. **Run 3 claims only "Run 3 complete"** until this is decided |
| OD-R3-3 | **G-419 option** (§6)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | Option A for production (combined read; needs an API-contract decision, outside Run 3). In Run 3: measurement and tests only                                                                                                              |
| OD-R3-4 | **G-423 performance thresholds** (§5.3)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | Approve the proposed budgets as **observation thresholds** (reported, not CI-blocking) until production hardware exists (G-22)                                                                                                            |
| OD-R3-5 | **SEO items** (§7): canonical link; indexing policy; sitemap and robots; structured data                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | Canonical link only; keep `noindex` everywhere; no sitemap (conflicts with enumeration resistance); no structured data yet                                                                                                                |
| OD-R3-6 | **Draft translations** (review R2-3 (a))                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | Keep R1-C3 for Run 3; revisit with Phase 6 publishing UX                                                                                                                                                                                  |
| OD-R3-7 | **Narrow-screen navigation marking** (review R2-4 note): mark the parent category when a hidden subcategory is being read                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | Approve as an in-scope fix (web only, no new feature)                                                                                                                                                                                     |

## 3. Scope

### A. Full regression and integration

All existing suites pass unchanged on the final commit: unit, `test:db`, e2e, architecture,
policy and startup. On top of them, Run 3 adds the cross-cutting checks in the
[test matrix](phase-5-run-3-test-matrix.md) §A:

- **Publishing integration:** a publish through the owner API is visible on the next customer
  request; a republish replaces it (latest sequence only); the draft never appears; a failed
  publish leaves the previous version visible (Doc 04 §15).
- **Public contract:** the web strict parser and the API projection agree. A contract-drift
  test asserts that `publicMenuSchema`'s exact key sets are those the web view model handles.
  Adding a field to the contract must fail a test until the web allowlist explicitly decides on
  it.
- **Home and Menu:** the three Home states and the Menu states agree for the same tenant at the
  same moment (published, not published, empty, failure).
- **Tenant states:** unknown, malformed, suspended, retired and never-published, through both
  pages and both API calls; a state change between the layout call and the page call (the Run 1
  race test, extended to Home).
- **Languages:** switching, persistence for the session, unsupported values, a source-locale
  change by the owner (a republish with `sourceLocale` changed), a menu with no text in the
  visitor's language.
- **Fail-closed and retry:** the matrix §A.6 cases; `retry` re-asks once per press; no automatic
  retry; `no-store` on every customer response, including errors.
- **Rate limits:** existing behaviour pinned, never changed (§6).

### B. Customer experience hardening

- **Viewports:** the three Playwright projects (desktop Chrome, Pixel 7, iPad width) plus
  explicit 320, 390, 768, 1024, 1280 and 1440 px and 200 % and 400 % zoom (WCAG 1.4.10
  reflow at 320 CSS px). No horizontal overflow; no content behind the fixed tab bar.
- **Accessibility (WCAG 2.2 AA as the project target; no certification claimed):**
  - axe on every customer page and state, in both languages;
  - keyboard order and visible focus on every page;
  - focus not obscured by the fixed tab bar or the sticky side column (WCAG 2.4.11);
  - target size of at least 24 × 24 CSS px for every control (2.5.8);
  - text spacing override (1.4.12);
  - reduced motion;
  - contrast of every token pair (existing test), extended to the new component classes.
- **Screen readers:** a scripted structural audit (landmarks, heading outline, list
  semantics, `lang` changes, `aria-current`, status text) on the accessibility tree via
  Playwright's ARIA snapshot (no new dependency). A **manual** pass with at least one screen
  reader, documented as manual evidence; automated checks do not replace it.
- **Visual consistency:** screenshot review at the widths above for every state, with a recorded
  checklist (spacing, alignment with the header, long names and words, badges, groups). No
  pixel-diff baseline is added (it would be a new tooling decision).
- **States:** loading (pending indicator), empty publication, empty section, not published,
  unavailable item and option, error inside the shell, not found, and the venue-level error.
- **Content extremes:** maximum-length names (120), short descriptions (500), descriptions
  (2,000, with line breaks), 30 options per group, unbreakable words, maximum price
  (99,999,999 minor units) and deltas (±9,999,999), HUF and EUR, both locales.
- **Browsers:** the project's existing strategy is Chromium only (three device profiles).
  Adding Firefox or WebKit needs `playwright install` of additional browsers. That is a
  tooling change for the owner to decide; Run 3 does not add it by default, and the limitation
  is recorded.
- **Fixes:** OD-R3-7 if approved; any defect found by the above, within the web layer only.

### C. G-423 — large-menu performance: see §5

### D. G-419 — request budget: see §6

### E. SEO and discoverability: see §7

### F. Security and adversarial review: see §8 and matrix §F

### G. Governance and evidence: see §9

## 4. Explicit exclusions

- **G-401 gate:** no allergen or dietary display, claims, inference, filtering, translation or
  generation.
- **Not built:** ordering, checkout, payment, POS, accounts, personalization, memory, delivery
  tracking, reservations, analytics, search, filters, recommendations, AI assistant, Offers or
  Info content, QR flows.
- **No platform change:** no API contract, endpoint, schema, migration, RLS, privilege,
  security policy, rate limit, request budget, cache, compression or timeout change.
- **No new dependency or browser engine** without an owner decision.
- **Specification PDFs:** no change to the five PDFs.
- **Tests:** no test is weakened, skipped or removed.
- **No release:** no merge, deployment, provisioning, release or production-readiness claim.
- **No Phase 5 completion claim** without OD-R3-2.

## 5. G-423 — large-menu performance

### 5.1 Evidence (re-measured in this planning session; local, one machine, Chromium)

| Measure (three runs)                                                    | Small (fixture, 8 items) | Large (2,000 items, 6,000 options)                      |
| ----------------------------------------------------------------------- | ------------------------ | ------------------------------------------------------- |
| Server render of the view only (unit; 15 / 240 / 2,000 synthetic items) | 5.8 – 6.6 ms (15)        | 322 – 469 ms (2,000); 240 items: 40 – 50 ms             |
| Delivered HTML (decompressed)                                           | about 39 KB              | 5.37 MB                                                 |
| **Transferred** (the web server compresses)                             | about 7.8 KB             | about 118 KB (synthetic text; real menus compress less) |
| Server response (TTFB), 1× CPU                                          | 27 – 126 ms              | 0.70 – 0.77 s                                           |
| DOM content loaded, 1× CPU, 390 px                                      | 75 – 255 ms              | 1.37 – 1.48 s                                           |
| DOM content loaded, **4× CPU throttle**                                 | 111 – 151 ms             | **3.43 – 3.87 s**                                       |
| DOM nodes                                                               | 194                      | about 44,000                                            |
| Layout time at 4× CPU                                                   | 47 – 53 ms               | 0.98 – 1.22 s                                           |
| Section-link click to next frame, 4× CPU                                | 14 – 21 ms               | **550 – 620 ms**                                        |
| 20 scroll steps (frame-bound)                                           | 313 – 331 ms             | 309 – 328 ms                                            |
| JS heap after load                                                      | 2.4 – 3.4 MB             | 2.1 – 10.3 MB (noisy; DOM memory is not in the JS heap) |
| Layout shift                                                            | 0                        | 0                                                       |

**Reading:**

- Server render and transfer are acceptable at every size.
- The cost of a very large menu is in the browser: DOM size, style and layout. On a throttled
  CPU it makes the first render slow (about 3.5 s) and an in-page jump sluggish (about 0.6 s,
  above the 200 ms "good" INP guideline).
- Representative menus (up to a few hundred items) are well within budget; the 240-item server
  render is about 45 ms.
- The 4 MiB snapshot limit (G-412) permits menus of this size, so the case is real but rare.

### 5.2 Methodology for Run 3 (reproducible, no new dependency)

- **Fixtures:**
  - small: the e2e fixture;
  - medium: a 240-item stored snapshot, added to the e2e seed beside the large one;
  - large: the existing 2,000-item snapshot;
  - maximum text: 2,000 items at maximum text lengths, as R-2 measured on the API, staying
    under 4 MiB.
- **Instruments:**
  - the committed `menu-render.measure.test.ts` (server);
  - the committed large-menu e2e test, extended to medium;
  - CDP through Playwright (`Emulation.setCPUThrottlingRate` 1× and 4×,
    `Performance.getMetrics`);
  - the Navigation Timing API;
  - a click-to-next-frame probe for interaction;
  - a layout-shift observer.
  - All write to `MENU_PAGE_MEASUREMENTS_FILE`. Timings are not asserted in CI; functional
    checks (every item rendered, no overflow, CLS < 0.1) are.
- **Runs:** three per case per profile, reported as ranges with the hardware stated. Local
  figures are never extrapolated to production (G-22).

### 5.3 Proposed thresholds (for owner approval, OD-R3-4)

Proposed as **observation thresholds**: measured and reported in Run 3. A breach is a finding,
not a CI failure, until production hardware and G-22 targets exist.

| Measure (Pixel 7 profile, 4× CPU, local) | Medium (≤ 300 items) | Large (2,000 items)            |
| ---------------------------------------- | -------------------- | ------------------------------ |
| DOM content loaded                       | ≤ 1.5 s              | ≤ 4.0 s (current 3.4 – 3.9)    |
| Section-link click to next frame         | ≤ 200 ms             | ≤ 700 ms (current 0.55 – 0.62) |
| Layout shift (CLS)                       | < 0.1 (asserted)     | < 0.1 (asserted)               |
| Horizontal overflow                      | none (asserted)      | none (asserted)                |
| Server render of the view                | ≤ 100 ms             | ≤ 600 ms                       |

### 5.4 Options and trade-offs (none implemented without authorization)

| Option                                                             | Effect                                                                              | Trade-off / authority                                                                                                                                                                                |
| ------------------------------------------------------------------ | ----------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| P1 CSS `content-visibility: auto` on menu sections                 | Skips layout and paint of off-screen sections; large gain for layout and click cost | Web CSS only, no contract change. Risks: scroll-bar jumps (needs `contain-intrinsic-size`); find-in-page and anchor-jump behaviour must be re-tested. **Candidate for Run 3 if OD-R3-4 approves it** |
| P2 Collapse option groups behind a native disclosure (`<details>`) | Fewer laid-out nodes                                                                | Makes item content interactive (Run 2 rule: items non-interactive); a UX decision                                                                                                                    |
| P3 One menu per page (route per menu)                              | Bounded DOM per page                                                                | New routes and public identifiers (G-404); outside Run 3                                                                                                                                             |
| P4 Client-side rendering or virtualization                         | Small initial DOM                                                                   | Client data payload, find-in-page and accessibility costs; new architecture; outside Run 3                                                                                                           |
| P5 Avoid the duplicate React payload (server markup sent twice)    | Smaller decompressed HTML                                                           | Framework-level change (client rendering or streaming design); outside Run 3                                                                                                                         |
| P6 Lower snapshot limits                                           | Bounded worst case                                                                  | Changes accepted G-412 limits; owner decision                                                                                                                                                        |

**Recommendation:**

- Approve the thresholds as observation thresholds.
- Authorize P1 for Run 3 as the only performance change, behind its own tests (anchor jumps,
  keyboard, find-in-page smoke, CLS, axe).
- Keep P2 – P6 out of Run 3.
- Correct G-423's wording on compression.

## 6. G-419 — public API request budget

### 6.1 Current behaviour (from the code at `4eab250`)

| Customer page or action        | Public API calls per server render                              |
| ------------------------------ | --------------------------------------------------------------- |
| Home                           | 2 (tenant; menu state, R2-5)                                    |
| Menu                           | 2 (tenant; menu)                                                |
| Offers, Info                   | 1 (tenant)                                                      |
| Non-canonical or reserved slug | 0 (refused before the API)                                      |
| Unknown canonical slug         | 1 (tenant, 404)                                                 |
| Tab change (client navigation) | the same as the target page; prefetch is off                    |
| Language switch                | 0 for the POST, then the target page's calls after the redirect |
| "Try again"                    | the page's calls, once per press                                |

- The per-request memo (React `cache`) shares one tenant call between the layout and the page.
  Nothing is cached across requests (D-040 O-6).
- **Budget:** the `public-tenant` group allows 120 calls per minute per visitor address
  (D-031, D-037). The address is forwarded by the web tier with the BFF credential.
- So a single address can make about 60 Home or Menu page views per minute, or 120 Offers or
  Info views. A refused visitor sees HTTP 500 (G-54).

### 6.2 Visitor scenarios

| Scenario                                                                                                             | Calls per minute (estimate)         | Effect                                                 |
| -------------------------------------------------------------------------------------------------------------------- | ----------------------------------- | ------------------------------------------------------ |
| One diner browsing (about 6 – 10 page views per minute)                                                              | 12 – 20                             | Far below the budget                                   |
| **Many diners on the venue's Wi-Fi (one public address)**, e.g. 30 people each opening Home and Menu within a minute | about 120                           | **At the budget: further views fail (HTTP 500, G-54)** |
| Carrier-grade NAT (many unrelated visitors sharing an address)                                                       | unpredictable                       | Same risk, across venues                               |
| A scraper or abusive client on one address                                                                           | limited to 60 menu views per minute | Intended containment                                   |

The shared-address risk existed in Run 1 at one call per Home view. R2-5 halved Home's headroom.
The Menu page always needed two calls.

### 6.3 Options

| Option                                                                                                         | Calls (Home / Menu) | Trade-off / authority                                                                                                                                               |
| -------------------------------------------------------------------------------------------------------------- | ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **A. Combined public read**: one endpoint returning the public tenant identity and the active menu (or "none") | 1 / 1               | Halves calls everywhere it is used. Needs a new or changed API contract (decision, D-048 boundary preserved, same fail-closed projection). Outside Run 3 by default |
| B. State-independent Home (one call, neutral intro and a permanent menu link)                                  | 1 / 2               | Web only; amends R2-5 (Home no longer says whether a menu exists, re-opening the spirit of G-420)                                                                   |
| C. A "has published menu" flag in the public tenant response                                                   | 1 / 2               | Contract change; small; Home only                                                                                                                                   |
| D. Raise or reshape the limit (per page view, per route group)                                                 | 2 / 2               | Rate-limit policy change (D-031/D-037); owner and security review                                                                                                   |
| E. Edge or shared-store limiting with better client identity (PP-04)                                           | 2 / 2               | Production infrastructure; addresses shared-address fairness, the real risk                                                                                         |
| F. Cross-request caching                                                                                       | —                   | Conflicts with `no-store` and D-040 O-6; not recommended                                                                                                            |

**Recommendation:**

- **No budget change in Run 3.**
- Run 3 pins the per-page call counts in tests and documents the shared-address scenario with
  a reproducible e2e measurement.
- For production, decide **A together with E** under PP-04. A removes the doubling; E handles
  shared addresses.
- If the owner prefers the budget to Home's state-awareness before then, B is the only web-only
  option, and it amends R2-5.

## 7. SEO and public discoverability

**Governing requirements:**

- **Doc 03 §18:** "Public pages should have appropriate metadata, canonical behavior,
  sitemap/robots policy and structured data only when accurate"; tenant paths (D-027); no
  internal identifiers in URLs.
- **D-009, D-040 O-7 and D-041:** `noindex` on every response, including the
  `X-Robots-Tag: noindex, nofollow` header set by `apps/web/src/proxy.ts`.
- **Doc 05 Phase 10:** release readiness.

| Item                         | Current                      | Plan                                                                                                                                                                                             |
| ---------------------------- | ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Page titles                  | Accurate (venue name, tab)   | Keep; test every state's title                                                                                                                                                                   |
| Meta description             | None                         | **None:** no accurate source field exists (no venue description in the contract); inventing one is excluded                                                                                      |
| Canonical link               | None                         | If OD-R3-5 approves it: `<link rel="canonical">` to the canonical tenant path on `WEB_PUBLIC_ORIGIN`, without query strings (the locale is not in the URL, O-10). Accurate; no new data          |
| Indexing (`noindex`)         | Everywhere                   | **Keep.** Lifting it is an environment-scoped release decision (production only), not Run 3                                                                                                      |
| `robots.txt` and sitemap     | None                         | **Do not add a sitemap**: listing every active slug would defeat the indistinguishable-404 design (D-027, D-040 O-1) that hides which slugs exist. A robots policy follows the indexing decision |
| Structured data (schema.org) | None                         | **Not in Run 3:** "only when accurate" needs a reviewed mapping. Schema.org menu vocabulary includes dietary fields (G-401 risk), and the menu payload would double the page weight (G-423)      |
| `hreflang`                   | Not applicable               | No locale URLs (O-10)                                                                                                                                                                            |
| No-JavaScript 404 (G-51)     | Blank page, `noindex` header | Unchanged; retest                                                                                                                                                                                |

## 8. Security and adversarial review

Run 3 executes the adversarial plan in the [test matrix](phase-5-run-3-test-matrix.md) §F and
preserves every invariant:

- tenant only from the canonical slug;
- strict contract, failing closed;
- the web view allowlist;
- no allergen or dietary information;
- no internal identifiers, provenance, sequence or fingerprint;
- `no-store`;
- generic errors;
- the error boundary's `retry`;
- CSP nonces;
- the security headers;
- `noindex`;
- the public/auth import boundary;
- the 32 KB request limit;
- the existing rate limits.

New tests extend existing ones; none is weakened.

## 9. Governance and evidence

- Decide or record OD-R3-1 – OD-R3-7 as authorized; mark D-051 per the owner's decision; add
  the missing decision-index rows D-045 – D-051 (review GF-2).
- STATUS: the Run 3 ledger and verification table; the Phase 5 row per OD-R3-2.
- **GAPS:**
  - **Close only with evidence:** G-423, if the approved thresholds are met; G-415 stays open;
    G-419 stays open unless the owner authorizes A or B and it is implemented and tested.
  - Correct G-423's compression wording.
  - Record new findings.
  - **Never close:** G-401, G-406, G-418, PP-01 – PP-11, or the accepted G-412 and G-414.
- Evidence: a Run 3 verification report in `docs/audit/` (as Phase 8a has), with exact
  commands, totals, measurement tables with hardware stated, manual accessibility notes, and
  the screenshot checklist.
- A Phase 5 completion record only if OD-R3-2 allows it. Otherwise a "Run 3 complete, Phase 5
  open" record listing what remains.
