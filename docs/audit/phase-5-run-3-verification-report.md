# Phase 5 Run 3 — verification report

Run: Phase 5 Run 3 (final hardening), under the owner's authorization of 2026-11-30
([D-053](../DECISIONS.md#d-053), [record](../architecture/phase-5-run-3-plan.md)).

- Baseline `6ca2859` (CI #64).
- Environment: local cloud container; Node 24; PostgreSQL 16.15 on loopback; Playwright 1.63.0
  with Chromium 1243; 4 vCPU Intel Xeon 2.1 GHz; 15 GB RAM.
- Local figures are never extrapolated to production (G-22).

**No certification is claimed:** automated accessibility checks are not a WCAG conformance
statement.

## 1. Gates (final tree)

| Command             | Result                                                                                                           |
| ------------------- | ---------------------------------------------------------------------------------------------------------------- |
| `pnpm format:check` | pass                                                                                                             |
| `pnpm lint`         | pass (zero warnings)                                                                                             |
| `pnpm typecheck`    | pass                                                                                                             |
| `pnpm test`         | **795** passed (contracts 82, web 313, api 304, tests 96); baseline 789 (web +6)                                 |
| `pnpm arch`         | 0 violations (262 modules, 919 dependencies)                                                                     |
| `pnpm build`        | pass                                                                                                             |
| `pnpm test:db`      | **621** passed (unchanged; no API or database change)                                                            |
| `pnpm test:e2e`     | **469** passed, three Chromium profiles; baseline 343 (+105 `hardening.spec.ts`, +21 `menu-performance.spec.ts`) |
| CI                  | the exact final commit, see STATUS                                                                               |

Baseline re-run at `6ca2859` (same machine, this session): format, lint, typecheck and build
pass; unit 789; `test:db` 621; e2e 343; architecture 0. This equals the recorded redesign
evidence.

## 2. Security, contract and isolation evidence

| Property                  | Evidence                                                                                                                                                                                                                            |
| ------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Strict contract allowlist | `contract-drift.test.ts`: all 58 leaf fields of `publicMenuSchema` carry a recorded disposition. A new, moved or removed field fails (mutants U1, U2). No allergen, media, identity, sequence or fingerprint field (G-401, D-048.3) |
| Fail closed               | existing matrix (unit, DB, e2e); new: off-step currency amounts are an integrity failure (F-R3-2; unit; two mutants caught)                                                                                                         |
| Leakage                   | `hardening.spec.ts`, 13 pages and states in en and hu: no contract key (plain or JSON-escaped), no UUID, no allergen or dietary word, no diagnostics or stack, no other tenant's name, no alt-text or media marker                  |
| Client payload (F.13)     | exactly one serialized `entries` list (8 entries), each with only `id`, `lang`, `level` and `name` (mutant E4 caught)                                                                                                               |
| Tenant isolation          | existing isolation, header-spoofing and parallel-tenant tests pass; slash variants (`/e2e-menu/`, `//e2e-menu`, …) never reach another tenant or page                                                                               |
| Indistinguishable states  | unknown, suspended, suspended-with-publication and retired give **byte-identical** responses (status, headers, body, after slug and nonce normalization) on Home, Menu, Offers and Info                                             |
| `no-store` and `noindex`  | private, `no-store` and `noindex, nofollow` on 200, 404 and 500 responses (Home, root, not found, error state), in addition to the existing checks                                                                                  |
| SEO boundary              | no sitemap, no robots file, no structured data, no meta description                                                                                                                                                                 |
| Rate limits               | unchanged; the per-page costs are pinned (§5)                                                                                                                                                                                       |
| G-401                     | no allergen or dietary display, claim, filter or inference anywhere (leakage test; contract-drift test)                                                                                                                             |

## 3. Accessibility, responsive and language evidence (Chromium)

| Check                                | Result                                                                                                                                                                                                                                           |
| ------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| axe, WCAG 2.2 A/AA tags              | every customer page and state in en and hu (existing), plus the 240-dish menu with containment                                                                                                                                                   |
| Reflow (1.4.10), 320 – 1440 px       | 13 pages and states × 6 widths, details open: no horizontal overflow. One defect found and fixed (F-R3-1)                                                                                                                                        |
| Text spacing (1.4.12)                | the WCAG override at 320 and 1280 px on Home, Menu, Offers and not found: no overflow, no clipped content in the page body                                                                                                                       |
| Target size (2.5.8)                  | every control ≥ 24 × 24 CSS px at 390 and 1280 px on all 13 pages and states (inline links in text excepted, as the criterion allows); mutant E5 caught                                                                                          |
| Focus not obscured (2.4.11)          | 40 stops forwards and 40 backwards through the 240-dish menu under the stuck strip (desktop, phone, tablet): no control fully hidden; mutant E6 caught                                                                                           |
| Focus visible with containment       | the focus ring was clipped by containment before the clip margin was added (seen and fixed); now guarded (mutant E2 caught)                                                                                                                      |
| Structure (1.3.1, 2.4.6, 3.1.2)      | one `h1`, banner, main and footer, no skipped heading level on 12 pages; tabs with `aria-current="page"`; chips with `aria-current="location"`; regions named by headings; dish disclosures as groups; `lang="hu"` page with `lang="en"` records |
| Keyboard, reduced motion, 200 % zoom | existing tests pass; the last dish of a 2,000-dish page is reachable and opens by keyboard after a jump                                                                                                                                          |
| Languages                            | existing tests pass (switch, session-only, unsupported values, missing translation, no machine translation)                                                                                                                                      |

**Manual screenshot review:**

- every page and state at 320 and 1280 px, plus spot checks at 390, 768, 1024 and 1440 px;
- covering spacing, header alignment, long names and unbreakable words, tags, option groups, the
  open "Details" panel, and the states.

Nothing further found.

## 4. G-423 measurements

**Method:** `tests/e2e/menu-performance.spec.ts`

- run with `MENU_PAGE_MEASUREMENTS_FILE`, Pixel 7 profile, three runs per row;
- values are ranges (min – max);
- `jump` is click-to-next-frame on the last section chip; `open` is the same for the last dish's
  disclosure;
- `cls` includes the jump, which is a scripted click (a real click is excluded as recent input).

| Case, CPU         | Variant   | DOM ready (ms) | Layout (ms) | Style (ms) | Script (ms) | Jump (ms) | Open (ms) | CLS   |
| ----------------- | --------- | -------------- | ----------- | ---------- | ----------- | --------- | --------- | ----- |
| Large (2,000), 4× | redesign  | 3851 – 4275    | 597 – 702   | 352 – 462  | 235 – 305   | 707 – 816 | 119 – 155 | 0     |
| Large (2,000), 4× | per dish  | 2675 – 2939    | 58 – 73     | 94 – 112   | 269 – 319   | 619 – 737 | 61 – 68   | 0.273 |
| Large (2,000), 4× | **final** | 2652 – 3026    | 49 – 62     | 65 – 77    | 280 – 315   | 728 – 752 | 43 – 47   | 0.027 |
| Large (2,000), 1× | redesign  | 1328 – 1469    | 105 – 116   | 79 – 81    | 163 – 208   | 29 – 146  | 23 – 36   | 0     |
| Large (2,000), 1× | **final** | 1195 – 1400    | 14 – 18     | 15 – 24    | 180 – 251   | 14 – 182  | 11 – 26   | 0.027 |
| Medium (240), 4×  | redesign  | 818 – 899      | 101 – 116   | 69 – 78    | 65 – 71     | 179 – 216 | 25 – 49   | 0     |
| Medium (240), 4×  | **final** | 687 – 836      | 26 – 64     | 24 – 50    | 82 – 86     | 163 – 203 | 22 – 38   | 0.027 |
| Small (6), 4×     | redesign  | 109 – 512      | 33 – 54     | 15 – 24    | 45 – 50     | 63 – 68   | 13 – 17   | 0     |
| Small (6), 4×     | **final** | 159 – 836      | 26 – 32     | 9 – 27     | 42 – 60     | 78 – 105  | 15 – 33   | 0     |

**Size and other figures:**

- HTML (decompressed): large 6.45 MB, medium 0.79 MB, small 32 KB, unchanged by the fix (+1 KB
  of class names).
- DOM nodes: 57,098 / 6,954 / 200.
- TTFB at 1×: large 0.7 – 0.95 s.

**Reading:**

- The fix removes ~90 % of layout and ~80 % of style time on very large menus, and makes the page
  ready ~1.2 s sooner at 4× CPU.
- The small-menu DOM-ready spread is dominated by TTFB noise (21 – 367 ms).
- The small-menu jump rose by 10 – 40 ms. That is within run-to-run variation at this sample size,
  and far below the 200 ms guideline.
- The per-dish variant shifted a jumped-to heading by about 280 px (estimated against real row
  heights), so it was rejected.

**Jump residual (F-R3-4):** a profile of one jump at 4× CPU:

| Case                                                     | Total  | Script |
| -------------------------------------------------------- | ------ | ------ |
| As shipped                                               | 555 ms | 501 ms |
| Next.js router's `popstate` listener blocked (test only) | 63 ms  | 10 ms  |

The cost is the router re-rendering the page on the history entry that a hash link creates.

**Against the proposed observation thresholds (OD-R3-4, not approved):**

- large DOM ready ≤ 4.0 s: **met**;
- large jump ≤ 700 ms: **not met** (728 – 752);
- medium DOM ready ≤ 1.5 s: **met**;
- medium jump ≤ 200 ms: **borderline** (163 – 203);
- CLS < 0.1 and no overflow: **met** (asserted).

## 5. G-419 measurements

**Pinned by e2e (no limit changed):**

- Menu: 60 views per address, then refused (2 calls each).
- Info: 120 views, then refused (1 call).
- Language switch: costs no call (after 59 Menu views and a switch, the 60th view still succeeds
  and the 61st is refused).

**Measured in the browser:**

- a tab change makes exactly one server request (no prefetch);
- section links make none.

The server cost of that request is the target page's calls: the layout and the page share one
memoized tenant call per request.

Full table: [record §5](../architecture/phase-5-run-3-plan.md).

## 6. Manual checks not possible here (G-427)

To be done on real devices before release:

1. **Screen readers:** NVDA with Firefox, VoiceOver with Safari (macOS and iOS), TalkBack with
   Chrome. Check:
   - the tab bar and chip strip announcements;
   - the dish disclosure (the summary announces the whole row);
   - the language menu;
   - the error state's "Try again".
2. **Browser find bar** (Ctrl/Cmd+F) on text inside a closed "Details" disclosure and inside a
   far-off category (containment). The scripted `window.find` succeeds; the find bar's opening of
   the disclosure is not scriptable.
3. **Real Firefox and Safari** layouts at 320, 390 and 1280 px (the project tests Chromium only,
   by its existing strategy).
4. **Printing** a large menu (contained sections must print).

## 7. Mutation checks

| ID  | Mutant                                    | Caught by                                   |
| --- | ----------------------------------------- | ------------------------------------------- |
| U1  | a field added to `publicMenuSchema`       | contract-drift (unit)                       |
| U2  | `mediaRef` re-exposed in the public item  | contract-drift, two tests (unit)            |
| U3  | categories no longer contained            | `menu-view.test.ts`                         |
| U4  | subcategories contained too               | `menu-view.test.ts`                         |
| U5  | price precision check removed             | `menu-view.test.ts`                         |
| U6  | option-difference precision check removed | `menu-view.test.ts`                         |
| E1  | footer name no longer wraps               | e2e overflow, 320 – 1440 px (208 px at 320) |
| E2  | clip margin removed                       | e2e containment safety                      |
| E3  | per-dish containment added                | e2e containment safety                      |
| E4  | navigation props carry an extra field     | e2e client-payload audit                    |
| E5  | chips shrunk below 24 px                  | e2e target size                             |
| E6  | the strip grown to hide focused controls  | e2e focus not obscured (both directions)    |

**12 of 12 caught.** Every mutant was reverted, and the full suites were re-run on the final tree.
The first harness run reported E1 – E4 as "survived" because the e2e wrapper always exits 0. The
logs showed each failing for the intended reason, and the harness was corrected before E5 – E6
were read.

## 8. Integrity

- The five specification PDFs are unchanged (`sha256sum` against `docs/README.md`).
- **No change to:** API, contract, schema, migration, RLS, privilege, security policy, rate
  limit, cache, compression, timeout, infrastructure or dependencies. The lockfile and
  `package.json` files are untouched.
- The changes are web presentation, web tests, e2e tests, test fixtures and documentation.
