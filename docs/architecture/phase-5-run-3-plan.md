# Phase 5 Run 3 — final hardening and completion: plan and record

Authority: the owner's "Master Execution Authorization — Phase 5 Run 3" (2026-11-30) and its two
attached documents (master prompt; final hardening and completion specification). Decisions:
[D-053](../DECISIONS.md#d-053). Planning inputs:

- [Run 3 specification](phase-5-run-3-specification.md) and [test matrix](phase-5-run-3-test-matrix.md);
- the [redesign record](customer-ui-redesign.md).

Evidence: [verification report](../audit/phase-5-run-3-verification-report.md).

**Boundary:** Run 3 only. Phase 5 stays open: the scope reconciliation G-425 / OD-R3-2 is not
decided. No later phase is started, and nothing is merged, deployed or released.

## 1. Baseline (checkpoint A)

| Item           | Verified                                                                                                                                   |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| Branch, commit | `claude/phase-1-audit-closure-x347eo` at `6ca2859`; local = origin; worktree clean                                                         |
| CI             | #64 success on exactly `6ca2859` (redesign); #62 on `4eab250` (Run 2) and #61 on `d338a55` (Run 1) also success (GitHub API)               |
| PDFs           | The five hashes match `docs/README.md`                                                                                                     |
| Local re-run   | format, lint, typecheck, build pass; unit 789; `test:db` 621; e2e 343; architecture 0 violations (equal to the recorded figures)           |
| Governance     | D-050 and D-051 choices proposed; D-052 DR-2 approved and the rest proposed; G-401, G-419, G-423, G-425 and G-426 open; PP-01 – PP-11 open |

**Reconciliation:**

- Runs 1 and 2 and the redesign records agree with the tree.
- Planning finding GF-2 (decision index ending at D-044) is fixed: index rows D-045 – D-053 were
  added (documentation only).
- GF-1 and GF-3 still await the owner, under OD-R3-1.

## 2. Scope as executed

| Matrix area                     | Run 3 work                                                                                                                                                                                                                                                                  |
| ------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A. Regression and integration   | Full suites unchanged and passing. New: contract-drift guard (A.3), no-store and `noindex` on the error, not-found and Home responses (A.8), per-page call counts (A.10, D)                                                                                                 |
| B. Experience and accessibility | No overflow on 13 pages and states × 6 widths, details open (B.9, B.5); text spacing (1.4.12); target size (2.5.8); focus not obscured both ways (2.4.11); accessibility-tree structure and `lang` (B.7); content limits (B.10)                                             |
| C. Performance (G-423)          | Medium fixture; repeatable measurement suite; two containment variants measured; one adopted (§4)                                                                                                                                                                           |
| D. Request budget (G-419)       | Menu, Info and language-switch costs pinned in e2e; tab navigation measured (§5)                                                                                                                                                                                            |
| E. SEO                          | Nothing added (OD-R3-5 undecided); tests that no sitemap, robots file, structured data or meta description exists, and that `noindex` holds on every response                                                                                                               |
| F. Security and adversarial     | Leakage on every page and state in both languages (contract keys including the escaped React payload, identifiers, allergen words, diagnostics, other tenants); client-component props audit (F.13); indistinguishable states on all four tabs (F.11); slash variants (F.2) |

**Not done, and why:**

- **Publishing-integration e2e (A.2):** covered at API level by the existing DB suites. A browser
  republish test needs per-project tenants with live owner sessions; recorded in the report.
- **Manual screen-reader pass, real find bar, Firefox and Safari:** not available in the cloud
  environment (G-427).
- **Canonical link:** not authorized (OD-R3-5).

## 3. Findings and fixes

| ID     | Finding                                                                                                                                                                                                                                         | Disposition                                                                                                                |
| ------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| F-R3-1 | Redesign regression: a very long unbreakable venue name in the footer made the page scroll sideways by 208 px at 320 px (WCAG 1.4.10). No earlier test checked the footer at that width                                                         | **Fixed** (`wrap-anywhere`); covered by the 320 – 1440 px test; mutant E1 caught                                           |
| F-R3-2 | A HUF amount that is not a whole forint was shown rounded ("HUF 1,000,000" for 999,999.99), because `Intl` formats HUF without decimals. The publishing path cannot produce one (database triggers since 0008), but the web did not fail closed | **Fixed:** such an amount is an integrity failure, so the generic error state is shown; unit test; mutants caught          |
| F-R3-3 | The existing Run 1 field-boundary test matches keys as `"key"` and misses the JSON-escaped form (`\"key\":`) inside the React payload                                                                                                           | The Run 3 leakage test checks both forms on every page and state. The old test is left as it is (still valid for the HTML) |
| F-R3-4 | G-423: the section jump on very large menus is dominated by the Next.js router's `popstate` handling (about 0.5 s of script at 4× CPU), not by layout                                                                                           | **Recorded for decision** (option P7: handle section links with `replaceState`; changes Back behaviour). Not implemented   |
| F-R3-5 | Containment (`content-visibility`) clips the focus ring at a contained element's edge                                                                                                                                                           | **Prevented:** `overflow-clip-margin` beyond the 6 px ring; tested (mutant E2 caught)                                      |
| F-R3-6 | Found after Run 3 (CI #66): with R3-1 containment, `innerText` reads an off-screen category as empty. One e2e reader became timing-dependent, and three negative isolation checks could read less than the whole menu                           | **Fixed in the closure batch** (test-only; [closure verification §12](../audit/phase-5-closure-verification.md))           |

## 4. G-423 (checkpoint F)

**Method:**

- the committed `tests/e2e/menu-performance.spec.ts`;
- the Pixel 7 profile on Chromium 1243 (Playwright 1.63.0);
- CDP CPU throttling at 1× and 4×; three runs per case;
- small (6 dishes), medium (240) and large (2,000) menus;
- the same machine and session for every variant: 4 vCPU Intel Xeon 2.1 GHz, 15 GB RAM.

**Measured per run:**

- Navigation Timing: TTFB, DOM ready and load;
- DOM nodes;
- CDP layout, style and script time;
- click-to-next-frame for a section jump and for opening a disclosure;
- layout shift through load, jump and scroll.

**Variants measured:**

- `current` (the redesign);
- `dish` (containment per dish): rejected, because a jump landed about 280 px off when the real
  row heights replaced the estimate;
- `section` (containment per category): adopted, plus a clip margin.

Results are in the [report §4](../audit/phase-5-run-3-verification-report.md). In short, at 4×
CPU on 2,000 dishes:

- DOM ready: 3.85 – 4.28 s → 2.65 – 3.03 s;
- layout: 0.60 – 0.70 s → 49 – 62 ms;
- style: 0.35 – 0.46 s → 65 – 77 ms;
- opening details: 119 – 155 ms → 43 – 47 ms;
- the jump is unchanged (F-R3-4);
- small menus are unchanged within noise.

**Safety checks:**

- jumps land below the strip;
- dishes stay in the accessibility tree and findable;
- the last dish is reachable and operable by keyboard;
- no layout shift from scrolling;
- axe on the medium menu;
- containment only on categories (unit test and e2e).

**Disposition:** fix applied. G-423 stays **open**, because the thresholds (OD-R3-4) are not
approved and the jump residual remains.

## 5. G-419 (checkpoint G)

| Action                         | Public API calls                                    | Evidence                                       |
| ------------------------------ | --------------------------------------------------- | ---------------------------------------------- |
| Home view                      | 2                                                   | e2e (60 views, then refused), existing         |
| Menu view                      | 2                                                   | e2e (60 views, then refused), Run 3            |
| Offers view                    | 1                                                   | e2e (D-037 property), existing                 |
| Info view                      | 1                                                   | e2e (120 views, then refused), Run 3           |
| Language switch                | 0 (POST and redirect; then the target page's calls) | e2e (the 60th Menu view still succeeds), Run 3 |
| Section link                   | 0 (no request)                                      | measured                                       |
| Tab change (client navigation) | one server request; the target page's calls         | measured (one request, no prefetch) and code   |
| "Try again"                    | the page's calls, once per press                    | e2e, existing                                  |

The budget is 120 per minute per visitor address (D-031, D-037), unchanged. The shared-address
scenario (many diners behind one venue Wi-Fi address) is unchanged. It needs owner option A
(combined read) with E (edge limiting) under PP-04. **G-419 stays open.**

## 6. G-426 (checkpoint H)

A proposal only: [g-426-media-proposal.md](g-426-media-proposal.md). Nothing implemented.

## 7. D-052 (checkpoint B)

Individual review: [d-052-decision-review.md](d-052-decision-review.md). DR-1 and DR-3 – DR-8
stay **proposed**, each with a recommendation. DR-2 stays approved.
