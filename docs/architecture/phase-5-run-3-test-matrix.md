# Phase 5 Run 3 — test, security and acceptance matrix

Status: **planning document, not authorized for execution.** Companion to the
[Run 3 specification](phase-5-run-3-specification.md). "Existing" means a test present at
`4eab250` (run green by CI #62); "new" means Run 3 adds it. No existing test is weakened,
skipped or removed. Layers: U = unit (Vitest, web), D = database/integration (`test:db`, real
PostgreSQL over HTTP), E = e2e (Playwright, three Chromium projects), M = manual, P = performance
observation.

## A. Regression and integration

| #    | Check                                                                                                                                                                             | Layer   | Status                                  |
| ---- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------- | --------------------------------------- |
| A.1  | Every existing suite passes unchanged (unit, `test:db`, e2e, architecture, policy, startup)                                                                                       | all     | existing                                |
| A.2  | Publish → visible on the next request; republish replaces it; the draft is never shown; a failed publish keeps the previous version                                               | D, E    | D existing; E new                       |
| A.3  | Contract drift: `publicMenuSchema` key sets equal the set the web view handles; a new contract field fails until the web allowlist decides                                        | U       | new                                     |
| A.4  | Home and Menu agree per tenant state (published, not published, empty, failure)                                                                                                   | E       | partly existing; extend                 |
| A.5  | Tenant states through Home and Menu and both API calls: unknown, malformed, suspended, retired, never published; state change between the two calls, on Home too                  | D, E    | partly existing; extend                 |
| A.6  | Fail-closed matrix: non-JSON body, extra field at every level, unknown locale, unknown flag, missing source text, priced item without amount, 3xx/4xx/5xx, timeout, network error | U, D, E | partly existing; complete               |
| A.7  | `retry` re-asks once per press on both boundaries; no automatic retry                                                                                                             | E       | existing                                |
| A.8  | `private, no-store` on every customer response, including 404 and 500                                                                                                             | E       | partly existing; extend to Home and 404 |
| A.9  | Language: switch, session persistence, unsupported values, no text in the visitor's language, owner changes the source locale and republishes                                     | U, E    | partly existing; extend                 |
| A.10 | Per-page API call counts pinned (§6.1 of the specification) with a counting stub API (unit) and the budget test (e2e)                                                             | U, E    | new (unit); e2e existing for Home       |

## B. Customer experience and accessibility

| #    | Check                                                                                                                                   | Layer | Status                                                                       |
| ---- | --------------------------------------------------------------------------------------------------------------------------------------- | ----- | ---------------------------------------------------------------------------- |
| B.1  | axe, WCAG 2.2 A/AA tags, every customer page and state, en and hu                                                                       | E     | existing for most; add error-in-shell, not-found in hu, large menu (sampled) |
| B.2  | Keyboard order and visible focus on every page (menu, Home, error, empty, not found)                                                    | E, M  | partly existing; extend                                                      |
| B.3  | Focus not obscured by the fixed tab bar or the sticky column (WCAG 2.4.11)                                                              | E     | new                                                                          |
| B.4  | Target size ≥ 24 × 24 CSS px for every control (2.5.8)                                                                                  | E     | new                                                                          |
| B.5  | Reflow at 320 CSS px and 400 % zoom (1.4.10); text spacing override (1.4.12)                                                            | E     | new (existing: 200 %)                                                        |
| B.6  | Reduced motion respected (no motion added)                                                                                              | E     | existing                                                                     |
| B.7  | Accessibility-tree structure: landmarks, heading outline, lists, `lang` changes, `aria-current`, form labels (Playwright ARIA snapshot) | E     | new                                                                          |
| B.8  | Manual screen-reader pass (at least one reader), documented                                                                             | M     | new                                                                          |
| B.9  | Viewports 320, 390, 768, 1024, 1280, 1440 px: no overflow, nothing behind the tab bar                                                   | E     | partly existing; extend                                                      |
| B.10 | Content extremes: maximum lengths, unbreakable words, 30 options, maximum price and deltas, HUF and EUR, both locales                   | U, E  | partly existing; extend                                                      |
| B.11 | Screenshot review checklist for every state at the widths above                                                                         | M     | new (recorded)                                                               |
| B.12 | Narrow-screen navigation marks the parent of a hidden subcategory (if OD-R3-7)                                                          | U, E  | new                                                                          |

## C. Performance (G-423)

| #   | Check                                                                                            | Layer | Status                               |
| --- | ------------------------------------------------------------------------------------------------ | ----- | ------------------------------------ |
| C.1 | Server render, small, medium and large (`menu-render.measure.test.ts`)                           | U, P  | existing                             |
| C.2 | Medium (240-item) stored snapshot added to the e2e seed                                          | E     | new                                  |
| C.3 | Delivered page, medium and large, at 1× and 4× CPU: TTFB, DOM content loaded, nodes, layout, CLS | E, P  | large existing at 1×; extend         |
| C.4 | Click-to-next-frame on section links, medium and large, at 4× CPU                                | E, P  | new                                  |
| C.5 | CLS < 0.1 and no overflow asserted; timings reported against OD-R3-4                             | E     | existing for large; extend to medium |
| C.6 | If P1 is authorized: before/after figures; anchor jumps, keyboard, find-in-page smoke, axe       | E, P  | new (conditional)                    |

## D. Request budget (G-419)

| #   | Check                                                                    | Layer | Status                      |
| --- | ------------------------------------------------------------------------ | ----- | --------------------------- |
| D.1 | Home costs two calls (60 views, then refused)                            | E     | existing                    |
| D.2 | Offers and Info cost one call (100 of 125 views succeed; D-037 property) | E     | existing (Offers); add Info |
| D.3 | Menu costs two calls                                                     | E     | new                         |
| D.4 | Shared-address scenario reproduced and documented (no limit change)      | E, P  | new                         |

## E. SEO (per OD-R3-5)

| #   | Check                                                                          | Layer | Status                  |
| --- | ------------------------------------------------------------------------------ | ----- | ----------------------- |
| E.1 | `noindex` meta and `X-Robots-Tag` on every response, including 404 and 500     | E     | existing; extend to 500 |
| E.2 | Canonical link equals the canonical tenant path on the public origin, no query | U, E  | new (conditional)       |
| E.3 | No sitemap, no structured data, no meta description                            | E     | new                     |

## F. Security and adversarial

| #    | Attack or risk                      | Test                                                                                                                                                                                                                                | Layer | Status                                            |
| ---- | ----------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----- | ------------------------------------------------- |
| F.1  | Tenant boundary manipulation        | Query, header, cookie, spoofed proxy header, host header and tenant UUID in place of the slug never select another tenant (Home, Menu, Offers, Info)                                                                                | D, E  | partly existing; extend to all pages              |
| F.2  | Slug manipulation                   | Case, percent-encoding, Unicode look-alikes, dot segments, reserved words, over-length, trailing slash and double slash: all one 404, no API call for non-canonical                                                                 | U, E  | existing; extend (trailing and double slash)      |
| F.3  | Cross-tenant leakage                | Two bilingual tenants with distinct markers; every page and every locale shows only its own; the per-request memo never crosses requests (mutant)                                                                                   | D, E  | existing; extend to Home                          |
| F.4  | Public field leakage                | Raw HTML (including the serialized React payload) for every page, state and locale contains no alt text, `mediaRef`, ids, `state`, draft or reviewed marker, sequence, fingerprint, actor, provenance or allergen and dietary words | E     | existing for menu; extend to all pages and states |
| F.5  | Internal identifiers and provenance | UUID pattern absent from every response; no `x-*` debug header                                                                                                                                                                      | E     | partly existing; extend                           |
| F.6  | Language manipulation               | Malformed and oversized `Accept-Language`; forged locale cookie values; POST to the switch from another origin or without `Content-Length`; open-redirect attempts in `return`                                                      | U, E  | existing (Phase 3); re-run and extend             |
| F.7  | Unsupported translations            | A stored snapshot with a locale outside `en`/`hu` fails closed (500); never rendered                                                                                                                                                | D     | existing                                          |
| F.8  | Unknown flags and fields            | At every level (menu, category, item, text, group, option) a stored unknown field fails closed                                                                                                                                      | D     | partly existing; complete per level               |
| F.9  | Malformed snapshots                 | Non-JSON, invalid UTF-8, wrong schema version, wrong types, empty object: generic 500, no content                                                                                                                                   | D     | partly existing; complete                         |
| F.10 | Unexpected contract changes         | Contract-drift test (A.3); mutation of the web allowlist                                                                                                                                                                            | U     | new                                               |
| F.11 | Suspended, retired, unpublished     | Indistinguishable 404 (status, body shape, headers) across Home, Menu, Offers, Info                                                                                                                                                 | D, E  | existing; extend                                  |
| F.12 | Rate-limit abuse                    | Exhaustion contained per address; others unaffected; no limit changed                                                                                                                                                               | E     | existing                                          |
| F.13 | HTML and embedded React data        | The client component receives only section ids and names (props audit); no snapshot or view object in the payload                                                                                                                   | U, E  | new (explicit)                                    |
| F.14 | Error-path leakage                  | 404, 500 and the venue-level error contain no stack, message detail, slug echo beyond the URL, or tenant data                                                                                                                       | E     | partly existing; extend                           |
| F.15 | Existing invariants                 | CSP nonce on every page; security headers; public/auth import boundary; 32 KB body limit; `no-store`                                                                                                                                | U, E  | existing                                          |
| F.16 | XSS through tenant text             | Hostile names, descriptions, option names and display names render as text in every position, including navigation and notices                                                                                                      | U, E  | partly existing; extend                           |

**Mutation targets** (each reverted):

- the web allowlist and its contract-drift guard;
- locale selection and record integrity;
- Home state;
- per-page call counts;
- navigation marking;
- the `noindex` header;
- the canonical link (if added);
- `content-visibility` (if P1 is authorized).

## G. Acceptance criteria

Run 3 is complete only when all of these hold:

1. **Gates green on the final commit:** format, lint (zero warnings), typecheck, unit,
   architecture, build, `test:db` and e2e locally, and CI on the **exact** final SHA.
2. **Matrix:** every row in §A – §F that the authorization did not exclude is implemented and
   passing; conditional rows follow OD-R3-3 – OD-R3-7.
3. **Mutation:** every target in §F is caught, or recorded as equivalent with a reason.
4. **Manual:**
   - the screen-reader pass and the screenshot checklist are recorded;
   - no unresolved WCAG 2.2 AA violation is known;
   - no certification is claimed.
5. **Performance:** G-423 figures are reported against the approved thresholds, with the
   hardware stated.
6. **Integrity:**
   - the five PDF hashes are unchanged;
   - no API, contract, schema, migration, RLS, privilege, policy, rate-limit, cache,
     compression or timeout change unless explicitly authorized;
   - no new dependency unless authorized.
7. **Governance:**
   - STATUS, GAPS and DECISIONS are updated per specification §9;
   - G-401, PP-01 – PP-11, G-412 and G-414 are unchanged;
   - the Phase 5 status follows OD-R3-2.
8. **Boundary:** no merge, deployment, provisioning or release, and no production-readiness
   claim.
