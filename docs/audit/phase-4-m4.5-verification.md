# Phase 4 M4.5 — adversarial verification of the menu owner API

**Status:** verification complete, awaiting the owner's review. No product code, contract, migration, test suite or other
documentation was changed. This report and the STATUS ledger are the only files changed (owner M4.5 authorization §17).

**Who verified:** the implementing agent (Claude), in this session. This is **not an independent human review**. Every
result below was observed in this session; nothing is carried over from earlier reports without re-running it.

## 1. Executive summary

- **No critical, high or medium finding.** No cross-tenant read or write, identity substitution, authorization bypass or
  information disclosure was found through the owner API.
- **One low finding (F-01), a test gap only.** The committed suites do not cover allergen-confirmer provenance when the
  tenant has another (revoked) member. A mutant that records a different member as confirmer survived the committed
  suites. A temporary scenario detected it, and the shipped code passed that scenario. The database invariants (one
  active owner per tenant, active-confirmer trigger) prevent a wrong confirmer from ever being recorded.
- **Informational:** a duplicated `Authorization` header is refused with a plain 400 by Node's HTTP layer, before the
  application (F-02). Other observations are in §17.
- **Mutations:** 9 security mutations; 8 caught by the committed suites, 1 (K9 = F-01) caught only by the temporary
  scenario.
- **Recommendation:** accept M4.5. Optionally authorize a narrowly scoped test-only follow-up for F-01 before M4.6.

## 2. Baseline (verified from repository evidence)

| Item               | Verified value                                                                                                         |
| ------------------ | ---------------------------------------------------------------------------------------------------------------------- |
| Branch             | `claude/phase-1-audit-closure-x347eo`                                                                                  |
| HEAD at start      | `f8e9c9908c5209e875d00ba8e0564b98fe7ce388` (M4.4 GET-body regression follow-up)                                        |
| Remote at start    | same                                                                                                                   |
| Worktree at start  | clean                                                                                                                  |
| Ancestry           | `f59f53c`, `584d00f7a4cb8c846140b7d57b21ab34f18e38b5` and `f8e9c99` are ancestors of HEAD, unmodified                  |
| CI                 | #47 `46208637363` success on `f59f53c`; #48 `46210508408` success on `584d00f`; #49 `46212581931` success on `f8e9c99` |
| Specification PDFs | unchanged since `b963239`                                                                                              |

## 3. Oracle (sources used)

- the five specification PDFs (unchanged);
- D-043 (D-401 – D-430 and the M4.1 – M4.4 records);
- `docs/architecture/phase-4-plan.md` §4 – §10e;
- `docs/architecture/menu-owner-api.md` (the M4.4 contract);
- the M4.1 schemas, migrations 0008 – 0009 and the M4.3 service;
- GAPS (G-401 – G-411; G-406 for the documented superuser limitation).

No requirement was added.

## 4. Method

- **Committed suites** at `f8e9c99`: all gates (§16).
- **Temporary verification tests:** `apps/api/src/modules/menu/m45-verification.db.test.ts`, 13 tests.
  - It ran the real application over HTTP (`node:http`, so GET bodies and raw duplicate headers can be sent), with real
    owner sessions, PostgreSQL as the restricted runtime role, and the superuser only to seed and inspect.
  - It was **not committed and was removed**. A copy is kept outside the repository as session evidence.
- **Bounded mutations:** 9 (§15). Each was temporary, run against the menu test directory, restored by copy, and checked by
  SHA-256 match. None was committed or pushed.
- **Architecture probes:** 2 temporary files, removed (§14).
- **Environment:** a loopback, throwaway PostgreSQL 16 test cluster only. No production system, tenant or data was
  involved.

## 5. Route inventory

The 33 routes of `menu-owner-api.md` §3, all under `/owner/tenants/:slug/`, all behind `OwnerGuard`:

- **Settings:** `GET`, `PUT menu/settings`.
- **Menus:** `GET`, `POST menus`; `GET menus/:id`; `PUT menus/:id/texts/:locale`; `POST menus/:id/archive`, `/restore`.
- **Categories:** `POST`, `GET menus/:id/categories`; `PUT menus/:id/categories/order[?parentId=]`;
  `PUT categories/:id/texts/:locale`; `POST categories/:id/archive`, `/restore`.
- **Items:** `POST categories/:id/items`; `PUT categories/:id/items/order`; `PATCH items/:id`;
  `PUT items/:id/texts/:locale`; `POST items/:id/archive`, `/restore`.
- **Allergens:** `PUT items/:id/allergens/:code`.
- **Modifier groups:** `POST items/:id/modifier-groups`; `PUT items/:id/modifier-groups/order`; `PATCH modifier-groups/:id`;
  `PUT modifier-groups/:id/texts/:locale`; `POST modifier-groups/:id/archive`, `/restore`.
- **Modifier options:** `POST modifier-groups/:id/options`; `PUT modifier-groups/:id/options/order`;
  `PATCH modifier-options/:id`; `PUT modifier-options/:id/texts/:locale`; `POST modifier-options/:id/archive`, `/restore`.

**Inventory check:** the controller's route decorators match this list exactly (33). The committed test registers every
route and expects 401 without a session.

**Documented omissions** (not defects): `PATCH menus/:id`, `PATCH categories/:id`, `GET items/:id`, allergen-history
read, `DELETE` anything, menu reorder and item availability (G-411). Each was confirmed absent (404) by the committed
suite.

## 6. Coverage matrix

| Area                           | Committed suites                                      | M4.5 temporary scenarios                                                                                                                                                                                       | Result     |
| ------------------------------ | ----------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------- |
| A. Authentication              | 401 on all 33 routes (none, no BFF, forged, operator) | expired, revoked, deactivated account; Bearer; duplicate header; cookie                                                                                                                                        | pass; F-02 |
| A. Identity spoofing           | body (4 keys), GET body, query, tenant headers        | `x-account-id`, `x-tenant-*`, `forwarded`, `x-original-url`, `x-rewrite-url`; query `accountId`/`slug`                                                                                                         | pass       |
| B. Tenant isolation            | lifecycle 404s; cross-tenant ids on 10 routes         | **all 33 routes** with victim ids, from both slugs; full victim-state snapshot; foreign-id reorder oracle                                                                                                      | pass       |
| C. RLS and transaction context | M4.2/M4.3 RLS and withTenant suites                   | 20 concurrent interleaved failures and reads for two tenants                                                                                                                                                   | pass       |
| D. Route authorization         | §5                                                    | §5                                                                                                                                                                                                             | pass       |
| E. Contracts                   | 26 malformed cases                                    | `__proto__`, `constructor`, 40 KB body, text/plain, malformed JSON, 1e20, 1.5, 2³¹, null, arrays, 301 entries, delta and `maxSelect` bounds, repeated `parentId`, USD, control characters; status-oracle check | pass       |
| F. Domain                      | 41 service and 94 API tests                           | currency isolation between tenants                                                                                                                                                                             | pass       |
| G. Concurrency                 | 16 concurrency tests (G-409, caps, positions, races)  | 6 concurrent creates at the cap; 5 concurrent stale writes over HTTP                                                                                                                                           | pass       |
| H. Activity and audit          | M4.2 append-only; M4.3/M4.4 activity                  | one record per success, none for failures, actor and tenant attribution; confirmer provenance with a revoked member                                                                                            | pass; F-01 |
| I. Errors and disclosure       | envelope and 500 tests                                | 5 error classes scanned for internals; `x-powered-by` absent                                                                                                                                                   | pass       |
| J. Architecture                | D-430 fixtures (3); `pnpm arch`                       | 2 real-tree probes                                                                                                                                                                                             | pass       |

## 7. Findings: authentication and trust boundaries (A)

- **Refused with 401 on reads and writes:**
  - a session whose idle expiry has passed;
  - a session revoked by logout;
  - a live session whose account was deactivated;
  - a Bearer token;
  - a session presented in a cookie instead of `Authorization: Session`.
- **Identity cannot be substituted:**
  - Spoofed headers (`x-account-id`, `x-tenant-id`, `x-tenant-slug`, `x-forwarded-host`, `forwarded`, `x-original-url`,
    `x-rewrite-url`) changed nothing. The attacker saw only its own data, and a menu it created landed in its own tenant.
  - Query parameters `accountId` and `slug` were refused with 400.
  - The victim's state was byte-identical afterwards.
- **The GET-body regression test** (`menu-owner-api.db.test.ts`, line 415, committed in `f8e9c99`) was re-read and re-run.
  - **What it does:** it sends GET requests with a JSON body naming the victim's account and tenant, through `node:http`.
  - **What it asserts:**
    - 404 with no victim data on four GET routes of the victim's slug;
    - only the attacker's own data on its own slug;
    - no writes;
    - the victim's session still reads its menu.
  - It passed in the full suite (446).
- **The principal shape** cannot be influenced by a client: `OwnerGuard` sets `req.principal` from `session_validate`, and
  `actor()` requires `kind === 'owner'`. This was reviewed in code, not tested by injection.
- **F-02:** see §17.

## 8. Findings: tenant isolation (B)

- **Setup:** a victim with a full tree (menu, two categories, item, group, option, allergen fact) and an attacker owner
  with its own full tree.
- **Probe:** every one of the 33 routes was called with the victim's identifiers, from the attacker's own slug and from
  the victim's slug (69 requests). This includes:
  - a reassignment of the attacker's item into the victim's category;
  - a subcategory of the attacker's menu under the victim's top-level category;
  - the second-level reorder with the victim's `parentId`.
- **Result:**
  - **every response was 404** and none contained victim content;
  - a snapshot of all 14 menu tables for the victim tenant (including versions, activity and allergen history) was
    **identical before and after**;
  - the victim's own session then read its menu normally.
- **Reorder oracle check:** a reorder in the attacker's own scope that names the victim's item id returned 409, the same
  as a random id. The two responses were identical except for the request id, so foreign-id existence is not revealed.

## 9. Findings: RLS and transaction context (C)

- **Committed suites (all passed):**
  - the RLS policies and restrictive backstops on all 14 menu tables;
  - no-context and other-tenant behaviour;
  - the transaction-local context and the `set_config` source scan;
  - G-409 lock ordering.
- **Temporary scenario:** 20 concurrent rounds through the API's pool (5 connections). Each round made a failing write (a
  stale version) for tenant A, then reads for B and A. Every read returned only its own tenant's menu, with no leakage
  after failed transactions on reused connections.
- **Limitation:** context cleanup on pooled connections was observed through behaviour, not by inspecting connection
  state. That inspection is covered by the existing M2 test of transaction-local settings.

## 10. Findings: contracts and input (E)

**Refused, with nothing written** (the tenant still held only its fixture menu):

| Case                                           | Result                         |
| ---------------------------------------------- | ------------------------------ |
| `__proto__` key; `constructor` key             | 400                            |
| A 40 KB body                                   | 413 (the existing 32 KB limit) |
| `text/plain` body; malformed JSON              | 400                            |
| Price 1e20; version 1.5, 2³¹ or `null`         | 400                            |
| Text `null`; an array body                     | 400                            |
| A 301-entry reorder                            | 400                            |
| Delta 10,000,000; `maxSelect` 31               | 400                            |
| A repeated `parentId`; currency USD            | 400                            |
| A BEL control character; a line feed in a name | 400                            |

**No status oracle:**

- an attacker posting to a foreign tenant and to an unknown slug got identical responses, apart from the request id;
- that held for a bad body (400) and for a good body (404);
- the same was true for a GET with a random menu id.

## 11. Findings: domain integrity and lifecycle (F)

- **Committed suites (all passed):** the M4.3 rules, and every API-level 409 and 422 class.
- **Currency isolation:** the same 19.99 price was accepted for an EUR tenant and refused (422) for an HUF tenant at the
  same time.

## 12. Findings: concurrency (G)

- **Committed concurrency suite (16 tests):** passed.
- **Over HTTP:**
  - 6 concurrent menu creations at 17 menus gave exactly 3 × 201 and 3 × 422 (`limit_reached`);
  - 5 concurrent `PATCH`es with the same `expectedVersion` gave exactly one 200 and four 409. The item ended at version 2,
    with exactly one `item.updated` activity record.
- **Limitation:** deadlock behaviour under sustained production-like load was not exercised.

## 13. Findings: activity and audit (H)

- **Records:** one activity record per successful write and none for refused ones (422, 409). Every record carries the
  session account as actor and the correct tenant. The allergen history shows the session account as confirmer.
- **Append-only:** append-only enforcement and the superuser limitation (G-406) are covered by the committed M4.2 suite
  and were not re-tested beyond it.
- **F-01:** see §17.

## 14. Findings: errors, disclosure (I) and architecture (J)

- **Errors:**
  - five error classes (400, 404, 422, 409, 401) contained only `{ error: { code, message, requestId } }`;
  - no stack, SQL, constraint, SQLSTATE, framework, domain-kind or tenant-id text was present;
  - `x-powered-by` is absent;
  - the committed 500 test already shows a generic `INTERNAL_ERROR` for a real permission failure.
- **D-430:**
  - `pnpm arch` passed: 0 violations, 216 modules.
  - Probe 1: a type-only import of `menu/index.ts` from the tenancy module was reported by
    `menu-module-composition-root-only`.
  - Probe 2: a dynamic import of `menu/menu.service.ts` from the identity module was reported by both D-430 and
    `api-module-encapsulation`.
  - Both probes were removed.
  - The module exports only `MenuModule`, `MenuService`, view types, `MenuDomainError`, `menuErrorKind` and `MENU_CAPS`.
    The only importer is `create-app.ts`.

## 15. Mutation matrix

Each mutation was run against `src/modules/menu`: 163 database tests, which are the 151 committed ones plus the first 12 temporary ones. The 13th was added for K9, then restored by copy
and checked by SHA-256 match.

| ID  | Mutation                                                               | File                       | Failing tests                                                                  | Result                                   |
| --- | ---------------------------------------------------------------------- | -------------------------- | ------------------------------------------------------------------------------ | ---------------------------------------- |
| K1  | Tenant slug taken from header `x-tenant-slug`                          | `menu-owner.controller.ts` | 2                                                                              | detected                                 |
| K2  | Membership check removed from the in-transaction re-check              | `menu-transaction.ts`      | 7                                                                              | detected                                 |
| K3  | Tenant-status check removed from the re-check                          | `menu-transaction.ts`      | 1                                                                              | detected                                 |
| K4  | Optimistic version check disabled                                      | `menu-transaction.ts`      | 11                                                                             | detected                                 |
| K5  | Activity insert (tenant lock) skipped                                  | `menu-transaction.ts`      | 14                                                                             | detected                                 |
| K6  | Item cap removed                                                       | `menu.service.ts`          | 3                                                                              | detected                                 |
| K7  | Reorder version check disabled                                         | `menu-transaction.ts`      | 1                                                                              | detected                                 |
| K8  | Group `active_children` check removed                                  | `menu.service.ts`          | 1                                                                              | detected                                 |
| K9  | Allergen confirmer = highest account id among the tenant's memberships | `menu.service.ts`          | 0, committed and first temporary set; 1 with the added revoked-member scenario | **survived the committed suites** → F-01 |

**K9 in detail:**

- **Why it survived:** every fixture tenant has exactly one member, the session account, so the mutant picked the same
  account.
- **First attempt:** a scenario with a second **active** member could not be set up. The unique constraint
  `memberships_one_active_owner` refuses it, so a tenant has at most one active member.
- **Second scenario (valid state):** a **revoked** prior member with the highest id, as after an ownership transfer.
  - The shipped code passed.
  - The mutant failed: 404 instead of 200. The mutant chose the revoked member, and the active-confirmer trigger (`PTM04`)
    refused the confirmation.
- **Not called equivalent:** the mutant changes behaviour by refusing a valid confirmation, so this report does not call
  it equivalent.

## 16. Test execution (clean tree at `f8e9c99`, temporary files removed)

| Gate                | Result                                                                          |
| ------------------- | ------------------------------------------------------------------------------- |
| `pnpm format:check` | pass                                                                            |
| `pnpm lint`         | pass (zero warnings)                                                            |
| `pnpm typecheck`    | pass                                                                            |
| `pnpm test`         | 622 passed (60 + 237 + 229 + 96)                                                |
| `pnpm arch`         | 0 violations (216 modules, 651 dependencies)                                    |
| `pnpm build`        | pass                                                                            |
| `pnpm test:db`      | 446 passed (15 files)                                                           |
| `pnpm test:e2e`     | 216 passed                                                                      |
| M4.5 temporary set  | 13 of 13 passed on the shipped code; the first 12 passed three consecutive runs |

## 17. Findings

| ID   | Class         | Subsystem                                          | Summary                                                                                                                    | Confirmed | Remediation            |
| ---- | ------------- | -------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- | --------- | ---------------------- |
| F-01 | Low           | `PUT items/:id/allergens/:code`; `confirmAllergen` | Test gap: no committed test of confirmer provenance when the tenant has another member. K9 survived the committed suites.  | yes       | optional, test-only    |
| F-02 | Informational | HTTP layer (Node 24.22.3), all routes              | A duplicated `Authorization` header is refused with a plain 400, no envelope, by Node's HTTP server before the application | yes       | none                   |
| F-03 | Informational | Owner API                                          | No status oracle between foreign and unknown tenants or ids, for bad and good bodies                                       | yes       | none                   |
| F-04 | Informational | Owner API                                          | G-411 unchanged: menu reorder and item availability not exposed by decision                                                | n/a       | owner decision (G-411) |

**F-01:**

- **Preconditions:** a tenant whose memberships include an account other than the session account (a revoked prior
  owner).
- **Reproduction:**
  1. Apply K9.
  2. Seed a revoked membership with id `ffffffff-ffff-4fff-bfff-ffffffffffff`.
  3. Confirm an allergen as the owner.
- **Expected:** 200, and fact and history `confirmed_by` equal to the session account.
- **Actual on the shipped code:** as expected.
- **Actual on K9:** 404, the confirmation refused by the trigger.
- **Impact:** none on the shipped code; the database guarantees that only the session account can be the recorded
  confirmer. The gap is that a regression of this kind would not be caught by the committed suites.
- **Next step:** optionally authorize adding this one scenario to `menu-owner-api.db.test.ts` (test-only).

**F-02:**

- **Preconditions:** none.
- **Reproduction:** two `Authorization` headers (raw header array). A plain Node `http.createServer` with no application
  code answered 400 identically.
- **Impact:** the request is refused before any application code runs. `OwnerGuard`'s own duplicate-header check remains
  a second layer. Only the status code differs from the 401 of the guard. No remediation recommended.

## 18. Unverified scenarios and limitations

- Timing side-channels, such as response-time differences between foreign and unknown tenants.
- Session absolute-expiry boundaries: idle expiry was tested, and absolute expiry uses the same `session_validate`
  condition.
- Multi-instance rate limiting and deadlocks under sustained load.
- Privileged-administrator or superuser tampering: documented as G-406 and not re-tested.
- Connection state was inspected only through behaviour (§9).
- The principal shape was reviewed in code, not injected.
- This is self-verification by the implementing agent, not an independent review.

## 19. Scope statement

- **Changed:** this report and `docs/STATUS.md`.
- **Not changed:** product code, contracts, migrations, RLS, roles, authentication, tenancy, rate limits, error handling,
  committed tests, the specification PDFs.
- **Temporary only:** the test file, mutations and architecture probes, all removed and verified absent (`git status`
  clean before this commit).
- No production access, merge, deployment, release or provisioning. M4.6 not started.

## 20. Recommendation

- **Accept M4.5.** No critical, high or medium finding, and every verification area was exercised with real HTTP,
  sessions and PostgreSQL.
- **F-01:** optionally authorize a narrowly scoped, test-only follow-up adding the revoked-member provenance scenario,
  before or as part of M4.6.
- **M4.6:** may be authorized at the owner's discretion. G-411 remains an open owner decision, and the residual gaps
  stay as recorded in GAPS.
