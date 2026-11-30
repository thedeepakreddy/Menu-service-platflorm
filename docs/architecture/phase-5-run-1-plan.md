# Phase 5 Run 1 — Public customer experience foundation: plan and record

Authority: the owner's "Master Execution Authorization — Phase 5 Run 1" (2026-11-30), with the
Run 1 master prompt and detailed engineering specification it attached (recorded as
[D-050](../DECISIONS.md#d-050)). These supplement Documents 01 – 05 and never override them
(Doc 03, Doc 05 §13 Phase 5, D-040, D-044, D-048, D-049).

## 1. Baseline

- Branch `claude/phase-1-audit-closure-x347eo`, HEAD = origin = `93df732`, worktree clean.
- CI #60 (run 46338122267) succeeded on exactly that SHA.
- The five specification PDFs pass `sha256sum -c` against `docs/README.md`.
- G-401 is **open**: no allergen or dietary information may reach a customer in any form.

## 2. What already exists (reused, not duplicated)

| Area             | Existing foundation                                                                                                                                                                                                                 |
| ---------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Route and tenant | `apps/web/src/app/[tenant]/…` (Phase 3). Canonical-slug check, then `GET /public/tenants/:slug`; unknown, suspended, retired and non-canonical tenants are one tenant-safe 404 (D-027, D-040 O-1)                                   |
| Shell            | Header with the venue name, four-tab navigation (bottom bar on phones), skip link, locale footer, design tokens, empty, error and not-found states, pending indicator, CSP nonces, `private, no-store`, `noindex` (D-040 O-3 – O-7) |
| Public menu API  | `GET /public/tenants/:slug/menu` (8a.3, D-048, D-049). Strict v1 parse, allowlist projection with no allergen facts and no `mediaRef`; one 404 for every failure; HTTP 500 on stored-data integrity failure; `no-store`; rate limit |
| Contract         | `publicMenuSchema` in `packages/contracts` (strict at every level)                                                                                                                                                                  |

No API, contract, schema, migration, privilege, rate-limit, cache or timeout change is needed or
made. Run 1 is a web integration of the existing public menu contract.

## 3. Scope line (Run 1 versus Run 2)

**Run 1 renders the published menu as a structured, read-only list:**

- menu, category and second-level category names as a heading hierarchy, in published order;
- for each item: its name, its price as published (`fixed`, `from`, `price_on_request`) and an
  `unavailable` status in words;
- the published **source locale** only (see §5);
- neutral states for an empty publication, an empty menu and an empty section.

**Left for Run 2 (not implemented):**

- item descriptions, short descriptions, alt text, merchandising flags (featured, new,
  seasonal) and modifier groups or options, even though the public contract carries them;
- item detail, category jump navigation, search, filters, sorting and featured sections;
- a content language choice or translated menu content; Home and Info content composition.

Section `id`s (`menu-1`, `menu-1-category-2`, …) are inert scaffolding for later in-page
navigation. They come from position, never from content or record identity.

## 4. Public states (existing semantics only)

| Situation                                                    | API                    | Web result                                                                                                |
| ------------------------------------------------------------ | ---------------------- | --------------------------------------------------------------------------------------------------------- |
| Non-canonical, reserved or malformed slug                    | not called             | shared 404 (unchanged)                                                                                    |
| Unknown, suspended or retired tenant                         | tenant 404             | shared 404 (unchanged, indistinguishable)                                                                 |
| Active tenant, never published                               | tenant 200, menu 404   | the existing Phase 3 "menu is on its way" state (D-040 O-4)                                               |
| Tenant suspended between the two calls                       | tenant 200, menu 404   | the same "not published" state: nothing from the menu is shown; the next request is the 404               |
| Active tenant with a publication                             | menu 200, strict parse | the published menu (§3)                                                                                   |
| Publication with no item                                     | menu 200               | a neutral "no dishes listed" state, distinct from "not published"                                         |
| Stored snapshot fails integrity or schema                    | menu 500               | the generic error state with a visitor-initiated retry; nothing partial                                   |
| Malformed or contract-violating reply, including extra field | menu 200, parse fails  | the generic error state (fail closed); the web never renders an unvalidated menu                          |
| Timeout, network failure, 429, 5xx, redirect                 | —                      | the generic error state; no automatic client retry (the API retries a lost database connection once, R-1) |

There is no streamed loading boundary: a page is resolved completely before its first byte, so a
missing tenant is still a real 404 (Phase 3). Loading feedback is the existing per-link pending
indicator during client navigation.

## 5. Implementation choices for owner review

1. **Source locale only.** Every published record has a source-locale text (`source_text_missing`
   is a blocker), so the source text is always present. Showing a translation when the interface
   locale differs, and falling back otherwise, would be a content fallback, which no contract
   defines (G-415). Run 1 shows source-locale text, marked with its `lang`. Interface strings
   stay in the visitor's locale. Choosing a content language is Run 2.
2. **Draft texts are shown as published.** P-5 publishes draft text with its state; the public
   contract carries it. Run 1 neither hides nor labels it.
3. **Two API calls per menu page view.** The layout resolves the tenant (as in Phase 3), then
   the menu page fetches the menu. Both count against the visitor's `public-tenant` budget.
   The budget is unchanged. G-418 (response size) stays open.
4. **Prices** are formatted from integer minor units with the contract's currency exponent,
   through an exact decimal string (no floating-point division), in the interface locale.

## 6. Security boundaries

- The tenant comes only from the canonical route segment. The menu is fetched only after the
  tenant resolved, by the same slug; no client value selects a tenant or publication.
- The web parses the reply with the strict `publicMenuSchema`, so a reply carrying allergen
  facts, `mediaRef`, ids, sequence or fingerprint fails closed. The rendering components receive
  only the fields of §3.
- Allergen and dietary information is not rendered, filtered, inferred or labelled (G-401).
- Errors are generic; no detail reaches the page. The web logs nothing new.
- The public/auth import boundary test covers the new files.

## 7. Risks

| Risk                                           | Control                                                                                           |
| ---------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| Run 2 scope creep                              | §3 field list; tests assert that descriptions, flags and options are not rendered                 |
| Allergen exposure                              | strict schema on the web; render-level test with a hostile reply; e2e checks of the page text     |
| Cross-tenant mix-up                            | per-request memoization only (React `cache`); e2e with two published tenants of different content |
| Layout breakage with long names or large menus | wrap and break rules; e2e overflow checks at 320 – 1280 px; manual screenshots                    |
| Rate-limit budget halved per page              | recorded (§5.3); no limit changed                                                                 |

## 8. Test plan

- **Unit (web):** menu client (statuses, timeout, network, malformed, extra and allergen
  fields, slug mismatch, canonical-slug guard), price formatting, the view model (source locale,
  hierarchy, counts, empty states), server rendering of the menu (landmarks, heading order,
  `lang`, no forbidden text), message catalogue parity.
- **DB (API, real PostgreSQL):** the existing 8a.3 and follow-up suites, plus a Run 1 suite that
  exercises both calls the web makes, over HTTP: published, unpublished, unknown, suspended
  after publishing, a publication of another tenant, stored-data integrity failure, and that
  neither call writes.
- **E2E:** published tenant; never-published; unknown, suspended and retired; integrity
  failure; empty publication; isolation between two published tenants; public field boundary;
  loading indicator; three projects (desktop, Pixel 7, iPad width) with overflow checks; axe in
  both locales; keyboard order and visible focus.
- **Mutation:** isolation, field exposure and state mapping in the web client and view model.
- **Manual:** keyboard walk and screenshots at 320, 390, 768 and 1280 px.

## 9. Outcome (verification evidence)

Results and gate totals are in [`STATUS.md`](../STATUS.md) ("Phase 5 Run 1").

**Mutation checks** (targeted, each reverted):

| Set                        | Caught | Notes                                                                                                                                                                                                                                                                                                                                                                                                                         |
| -------------------------- | ------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Web client and view (unit) | 20/21  | No validation, no slug guard, 404 or 5xx mapping, cacheable fetch, redirects, address forwarding, first or fallback locale, availability, price forms, missing amount, dropped subcategory items, item count, description as name, `lang`, labels, notes, exponent. **Equivalent:** float division of minor units (no difference over the whole price range, checked exhaustively at both ends and on 300,000 random amounts) |
| Page level (rebuild, e2e)  | 6/6    | Empty publication rendered as a menu; failure shown as "not published"; menu memoized across requests (isolation); `reset` instead of `retry` in both boundaries; menu-level boundary removed                                                                                                                                                                                                                                 |

**Findings:**

- **F-R1-01 (fixed):** "Try again" never re-asked the server (Phase 3 `reset`). Now `retry`.
- **Layout (fixed):** the first menu column did not align with the header at desktop widths
  (found in screenshots).
- **Recovery (fixed):** a menu failure first replaced the whole venue shell (root boundary
  only). A menu-level boundary now keeps the venue's header, tabs and a way home.

**Adversarial review (no open finding):** slug injection never reaches the API (canonical check
in both calls); no client value (query, header, cookie, spoofed proxy header, tenant UUID)
selects a tenant; hostile tenant text renders as text; a reply with allergen facts, `mediaRef`,
ids, sequence or fingerprint fails closed; the delivered HTML (including the serialized React
payload) carries none of them; contract errors are not logged with content (`safeParse`); every
menu page, including the failure state, is `private, no-store`.

**Performance (local e2e only, no extrapolation):** one menu page view makes two API calls
(G-419). The fixture menus are small; the maximum-size response (about 4 MB) is measured on the
API side only (G-418) and was not exercised through the web in Run 1.
