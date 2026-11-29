# Phase 4 — Menu domain: formal closure and reconciliation (M4.6)

**Status:** Phase 4 is recorded as **CLOSED** under the owner's M4.6 authorization (2026-11-29). This is a record of
milestone completion and development verification. It is **not** a production-readiness statement and authorizes no
merge, deployment, release or provisioning.

**Who prepared it:** the implementing agent (Claude), from repository and CI evidence verified in this session. No
independent human or third-party review of Phase 4 has occurred (PP-10).

## 1. Executive summary

Phase 4 delivered the tenant-scoped menu domain and its owner API (D-401 option B), with no UI and no public read path:

| Milestone | Delivered                                                                                                                                                               |
| --------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| M4.1      | Contracts: Zod schemas, limits, currencies, allergen codes, error mapping                                                                                               |
| M4.2      | Migration 0008: 14 tables, forced RLS with restrictive backstops, composite tenant keys, CHECK constraints, append-only history and activity, restricted runtime grants |
| M4.3      | Domain service, transactions, concurrency (G-409, migration 0009), the G-410 invariants and the approved caps                                                           |
| M4.4      | 33 owner API routes, the canonical contract document and the D-430 module rule, plus the GET-body regression follow-up                                                  |
| M4.5      | Adversarial verification: no critical, high or medium finding                                                                                                           |

Every milestone commit has a successful CI run on its exact SHA. The five specification PDFs are unchanged.

Open items are recorded and do not block closure:

- one low test-coverage gap (F-01), dispositioned as an accepted residual;
- one open owner decision (G-411);
- the long-standing production blockers (PP-01 – PP-11).

## 2. Closure recommendation

**Close Phase 4.** All closure criteria (§20) are met. Production readiness is explicitly not claimed (§15).

## 3. – 5. Baseline, remote, worktree and history

| Item                            | Verified value                                                                                                                    |
| ------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| Branch                          | `claude/phase-1-audit-closure-x347eo`                                                                                             |
| HEAD at M4.6 start              | `baec68ab45bb13f1e8a60d1f2139d49f289b2d79` (M4.5 report), equal to the remote                                                     |
| Worktree at M4.6 start          | clean                                                                                                                             |
| History preserved               | every Phase 4 commit below, plus the Phase 3 closure `a9e27a2` and `d3a3a58`, is an ancestor of HEAD; no rewrite, amend or rebase |
| Phase 4 commits since `d3a3a58` | `7a95dac`, `a666081`, `032a0ed`, `eb993f4`, `fa25238`, `23ed521`, `f59f53c`, `584d00f`, `f8e9c99`, `baec68a` (10, in order)       |

## 6. CI evidence (GitHub Actions, workflow CI, each on the exact commit)

| CI  | Run           | Commit    | Content                            | Result                                                               |
| --- | ------------- | --------- | ---------------------------------- | -------------------------------------------------------------------- |
| #41 | `46168403666` | `7a95dac` | D-420 governance                   | success                                                              |
| #42 | `46169758752` | `a666081` | Governance reconciliation          | success                                                              |
| #43 | `46170342261` | `032a0ed` | M4.1                               | success                                                              |
| #44 | `46194700623` | `eb993f4` | M4.1 correction                    | success                                                              |
| #45 | `46199297583` | `fa25238` | M4.2                               | success                                                              |
| #46 | `46204829509` | `23ed521` | M4.3                               | success on attempt 2; attempt 1 hit a Phase 2 e2e flake, since fixed |
| #47 | `46208637363` | `f59f53c` | Phase 2 login e2e stability fix    | success                                                              |
| #48 | `46210508408` | `584d00f` | M4.4                               | success                                                              |
| #49 | `46212581931` | `f8e9c99` | M4.4 GET-body regression follow-up | success                                                              |
| #50 | `46218820166` | `baec68a` | M4.5 report                        | success                                                              |

## 7. Governing sources

**Specifications:** the five PDFs in `docs/specifications/`. All SHA-256 values match `docs/README.md`, and their only
commit is `b963239`:

- Master Product & Engineering Blueprint 01;
- Architecture & Technical Specification 02;
- Customer Experience 03;
- Business Owner Dashboard 04;
- Claude Implementation Execution Plan 05.

**Decisions and records:**

- D-042 (Phase 3 closure);
- D-043 (D-401 – D-430 and the M4.1 – M4.4 records);
- D-044 (roadmap amendment S-C);
- `docs/architecture/phase-4-plan.md`;
- `docs/architecture/menu-owner-api.md`;
- `docs/audit/phase-4-m4.5-verification.md`;
- GAPS §I (G-401 – G-411).

## 8. Milestone reconciliation

| Milestone                     | Evidence                                                                                                                                                                                 | CI          | Deviations (accepted or recorded)                                                                                        | Acceptance recorded                                                                 |
| ----------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------- | ------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------- |
| M4.0 Reconciliation           | Read-only reconnaissance report; D-401 – D-421 decided by the owner                                                                                                                      | —           | none                                                                                                                     | yes (owner M4.0 review; D-043)                                                      |
| M4.0b / D-420 Governance      | `7a95dac`: Phase 3 closure recorded, OD-1 enforced, OD-2 tracked. `a666081`: D-043, D-044 (S-C), plan, traceability                                                                      | #41, #42    | two plan inconsistencies resolved (name limits kept at 120; payload granularity, G-408)                                  | yes (owner approval of D-422 – D-430, D-044)                                        |
| M4.1 Contracts                | `032a0ed`, `eb993f4`: `packages/contracts/src/menu.ts` and its tests                                                                                                                     | #43, #44    | short description and alt text corrected 160/250 → 500 on owner review                                                   | yes (owner: `eb993f4` and CI #44 are the closure reference)                         |
| M4.2 Schema and security      | `fa25238`: migration 0008, `role-policy.ts`, catalog rules, `menu-schema.db.test.ts`                                                                                                     | #45         | eight implementation choices recorded for review (plan §10c)                                                             | yes (owner, 2026-11-28; D-043)                                                      |
| M4.3 Domain                   | `23ed521`: menu module service, `MenuTx`, migration 0009, service, concurrency and error tests                                                                                           | #46         | three interpretations (plan §10d): archived records editable; confirmation on archived items; malformed ids as not found | yes (owner, 2026-11-29; D-043)                                                      |
| M4.4 Owner API                | `584d00f`: controller, registration, D-430 rule and fixtures, `menu-owner.controller.ts`, `menu-owner-api.md`, `menu-owner-api.db.test.ts`                                               | #48         | seven reconciliation points (plan §10e); G-411 opened                                                                    | yes (owner named `584d00f` the accepted M4.4 commit in the follow-up authorization) |
| M4.4 GET-body follow-up       | `f8e9c99`: one regression test. It detected the exact account-from-body mutant (200 with the victim's menu instead of 404); the controller was restored (SHA-256 match) and is unchanged | #49         | the earlier "equivalent mutant" claim was corrected in plan §10e and STATUS                                              | used by the owner as the M4.5 baseline                                              |
| M4.5 Adversarial verification | `baec68a`: `docs/audit/phase-4-m4.5-verification.md`; 13 temporary scenarios and 9 mutations, all removed                                                                                | #50         | none in product code; F-01 – F-04                                                                                        | not separately recorded; the owner authorized M4.6 on its basis                     |
| M4.6 Closure                  | This report, plus the STATUS and plan updates                                                                                                                                            | this commit | none                                                                                                                     | pending the owner's review                                                          |

None of the verification above is independent. M4.5 was self-verification by the implementing agent.

## 9. – 10. Route inventory and owner API implementation evidence

- **Route count:** the controller declares **33** routes under `@Controller('owner/tenants/:slug')`. They match
  `menu-owner-api.md` §3 exactly:
  - 31 from the M4.4 authorization;
  - plus `PUT menus/:id/texts/:locale` and `PUT items/:id/allergens/:code`, reconciled under §4.2 and §4.7.
- **Each route:**
  - is guarded by `OwnerGuard`;
  - takes the account from the session and the tenant from `:slug` only;
  - maps to one M4.3 MenuService operation;
  - validates its body with the M4.1 schema through the service;
  - uses the documented status codes: 201 create, 200 update and lifecycle, 204 reorder, settings `PUT` 201 or 200;
  - maps errors through the global envelope (400, 401, 404, 409, 422, 429, 500).
- **Documented omissions,** confirmed absent (404):
  - `PATCH menus/:id`;
  - `PATCH categories/:id`: no M4.3 capability, the authorization's condition;
  - `GET items/:id`;
  - allergen-history read;
  - `DELETE` of anything;
  - menu reorder and item availability (G-411).
- **Contract document consistency:** `menu-owner-api.md` matches the implementation. The seven reconciliation points of
  plan §10e are recorded there and in D-043.
- **Evidence:** `menu-owner-api.db.test.ts`, 94 tests (real application over HTTP, real owner sessions, PostgreSQL as the
  restricted runtime role), and the M4.5 route-by-route cross-tenant probe (69 requests, all 404, victim state identical).

## 11. M4.4 GET-body regression evidence

- **Test:** `menu-owner-api.db.test.ts`, "a GET body naming the victim account cannot make the request run as that
  account".
  - It sends GET requests with a JSON body naming the victim's account and tenant, through `node:http`.
  - It requires 404 with no victim data on the victim's slug, only the attacker's own data on its own slug, no writes,
    and the victim's own access intact.
- **Mutation result:** against the exact mutant it failed, returning 200 with the victim's menu, while the other 93
  passed. After the restore, all 94 passed.
- **CI:** #49.
- **Re-checked in M4.5:** it passed within `test:db` 446.

## 12. M4.5 adversarial verification summary

- **Coverage:** all areas A – L of the M4.5 authorization. Among the scenarios:
  - expired, revoked and deactivated sessions; Bearer, cookie and duplicate headers;
  - spoofing through headers, query strings, bodies and GET bodies;
  - all 33 routes with victim ids from both slugs;
  - pooled-connection context; contract edge cases;
  - HTTP-level concurrency; activity attribution; error disclosure; D-430 probes.
- **Mutations:** 9 security mutations. 8 were detected by the committed suites; K9 only by a temporary scenario.
- **Limitations:** timing side-channels, absolute-expiry boundaries, multi-instance rate limiting, sustained-load
  deadlocks and superuser tampering (G-406).

## 13. Findings disposition

| ID   | Class         | Description                                                                                                                                                | Evidence                                                                                                                                                                                                                 | Impact                                                                                                          | Status at closure                          | Action                                              |
| ---- | ------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------- | ------------------------------------------ | --------------------------------------------------- |
| F-01 | Low           | Committed tests do not cover allergen-confirmer provenance when the tenant has another (revoked) member. K9 (confirmer = highest member id) survived them. | A temporary revoked-member scenario detected K9 (404 instead of 200) and passed on the shipped code. A second active member cannot exist (`memberships_one_active_owner`). The trigger accepts only an active confirmer. | No demonstrated defect. Only the session account can be recorded as confirmer. The gap is regression detection. | **Accepted residual test gap** (see below) | optional, separately authorized test-only follow-up |
| F-02 | Informational | A duplicated `Authorization` header is refused by Node's HTTP server with a plain 400, before the application                                              | A plain `http.createServer` reproduced it (M4.5 §17)                                                                                                                                                                     | none; the request is refused, and the guard's own duplicate check remains                                       | closed, informational                      | none                                                |
| F-03 | Informational | No status oracle between a foreign and an unknown tenant or id                                                                                             | M4.5 §10: identical envelopes for bad and good bodies                                                                                                                                                                    | positive observation                                                                                            | closed, informational                      | none                                                |
| F-04 | Informational | Menu reorder and item availability not exposed                                                                                                             | G-411; omitted routes confirmed absent                                                                                                                                                                                   | approved M4.3 capabilities unreachable over HTTP until decided                                                  | open as G-411 (owner decision)             | owner decision                                      |

**F-01 is accepted as a residual because:**

- the database guarantees the property under test: one active member per tenant, an active-confirmer trigger, and the
  in-transaction membership re-check;
- the shipped code passed the scenario;
- no production defect was demonstrated.

Committed coverage nevertheless remains incomplete. A test-only follow-up adding the revoked-member scenario can be
authorized at any time. F-01 is **not** fixed.

## 14. Gap reconciliation (G-401 – G-411)

Statuses are as recorded in GAPS.md, verified against the evidence. GAPS.md is not edited in M4.6, as the authorization
does not permit it.

| Gap   | Original description (abridged)                                                                               | Current evidence                                                                               | Status                       | Blocks Phase 4 closure   | Blocks a future release                       | Next action                                   | Owner approval needed |
| ----- | ------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- | ---------------------------- | ------------------------ | --------------------------------------------- | --------------------------------------------- | --------------------- |
| G-401 | EU 14 taxonomy and state wording need legal review before customer display                                    | No customer display exists (no public path)                                                    | open                         | no                       | yes, before any customer display (8a/5)       | legal review                                  | yes                   |
| G-402 | Retention of archived menu content undefined; no hard deletion                                                | No deletion path exists (no DELETE grant or route)                                             | open                         | no                       | possibly (data-retention policy)              | define retention (Phase 10)                   | yes                   |
| G-403 | Availability schedules deferred; needs a tenant timezone                                                      | Manual availability only (D-409)                                                               | open (deferred)              | no                       | no                                            | owner decision in a later phase               | yes                   |
| G-404 | Public identifiers and URLs deferred to Phase 5                                                               | UUIDs appear only in authenticated owner routes                                                | open                         | no                       | yes, for public delivery                      | design in Phase 5                             | yes                   |
| G-405 | Caps proposed, not enforced                                                                                   | Approved (Q2) and enforced, active records only (M4.3; M4.5 concurrency check)                 | resolved                     | no                       | no                                            | none                                          | —                     |
| G-406 | History and activity append-only for the application, not tamper-proof against the owner's DDL or a superuser | M4.2 tests; superuser bypass demonstrated in a rolled-back transaction                         | open                         | no                       | depends on audit requirements (compare PP-05) | tamper evidence or shipping (Phase 10)        | yes                   |
| G-407 | Refused menu operations not stored in `menu_activity`                                                         | Verified in M4.3, M4.4 and M4.5 (no activity for refused writes)                               | open (accepted design)       | no                       | no                                            | none                                          | —                     |
| G-408 | Payload granularity                                                                                           | Separate operations approved at the M4.1 review                                                | resolved                     | no                       | no                                            | none                                          | —                     |
| G-409 | Revocation and currency races                                                                                 | Migration 0009; concurrency tests with the real operator functions; static locking-order guard | resolved, with stated limits | no                       | no; the limits are recorded                   | keep the static test green                    | —                     |
| G-410 | Service-level menu rules                                                                                      | Enforced in M4.3; API-level evidence in M4.4 and M4.5                                          | resolved                     | no                       | no                                            | none                                          | —                     |
| G-411 | Menu reorder and item availability have no owner route                                                        | Omitted routes confirmed absent; M4.3 operations exist and are tested                          | **open (owner decision)**    | no (explicitly deferred) | likely, for a usable owner dashboard          | owner decides whether to authorize two routes | **yes**               |

**Other Phase 4 residuals:**

- F-01 (§13);
- the plan §10c, §10d and §10e implementation choices and interpretations, all recorded for review;
- G-14 (no OpenAPI) stays open, by D-417.

## 15. Production blockers (PP-01 – PP-11) and production readiness

Unchanged by Phase 4, and **all still open**:

| ID    | Blocker                                                                                                                    |
| ----- | -------------------------------------------------------------------------------------------------------------------------- |
| PP-01 | Contractual conditions of the identity provider (ZITADEL)                                                                  |
| PP-02 | Identity-provider configuration                                                                                            |
| PP-03 | Token-shape re-verification against the real instance                                                                      |
| PP-04 | Edge or shared-store rate limiting and a single-use login store before more than one instance; trusted-proxy configuration |
| PP-05 | Operator audit to an append-only store                                                                                     |
| PP-06 | Server and proxy timeouts                                                                                                  |
| PP-07 | Back-channel logout or an accepted single-sign-on lifetime                                                                 |
| PP-08 | Production role provisioning matching `provision.ts`                                                                       |
| PP-09 | Audited operator-account provisioning                                                                                      |
| PP-10 | Independent human or third-party security review                                                                           |
| PP-11 | BFF credential generation and rotation                                                                                     |

**Phase 4 additions relevant to production:**

- the per-instance rate limiting the menu routes rely on is covered by PP-04;
- the menu activity tamper evidence of G-406 relates to PP-05;
- PP-10 now also covers the menu domain and owner API.

**Status distinctions:**

| Item                         | Status                        |
| ---------------------------- | ----------------------------- |
| Phase 4 milestone completion | complete                      |
| Development verification     | done (CI, local gates)        |
| Security verification        | self-verification (M4.5) only |
| Production-readiness review  | **not done**                  |
| Production provisioning      | **not done, not authorized**  |
| Release                      | **not authorized**            |

Phase 4 is **not** production-ready.

## 16. Architecture and implementation integrity

Existing evidence, re-confirmed where noted:

- **D-430:** dependency-cruiser rule `menu-module-composition-root-only`, with fixtures.
  - `pnpm arch` reports 0 violations on the real tree.
  - M4.4 and M4.5 real-tree probes were caught.
  - The only importer of `modules/menu/index.ts` is `apps/api/src/create-app.ts`. The web app and the public tenant
    controller do not reference the menu module (re-checked at M4.6).
- **Module surface:** `MenuModule`, `MenuService`, view types, `MenuDomainError`, `menuErrorKind`, `MENU_CAPS`.
- **Contracts:** M4.1 schemas plus the M4.3 amendment (`limit_reached`, `active_children`). No response schemas, by the
  M4.4 decision.
- **Migrations:** 0008 and 0009 are additive. Fresh-database and atomic-failure tests exist for both.
- **Database security:**
  - RLS forced, with canonical policies and restrictive backstops, on all 14 tables;
  - no SECURITY DEFINER in the menu domain;
  - the runtime has no DELETE or TRUNCATE;
  - `role-policy.ts` lists exactly the granted privileges, enforced by the startup check.
- **Transaction context:** `withTenant()` only. `MenuTx` requires READ COMMITTED, writes activity first (tenant-row lock),
  re-checks tenant and membership, and locks parents top-down.
- **Authentication:** Phase 2 `OwnerGuard` and server-side sessions, unchanged in Phase 4.
- **Exclusions intact** (re-checked at M4.6): the menu module, contracts and migrations contain no publishing, public
  path, QR, promotions, ordering, checkout, payments, POS, analytics, AI, media upload or staff roles.

## 17. Tests and CI

**Latest full local gate run,** on `f8e9c99` (the product tree is identical at `baec68a`, which changed docs only):

| Gate                           | Result                                         |
| ------------------------------ | ---------------------------------------------- |
| Format, lint, typecheck, build | pass                                           |
| Unit tests                     | 622 (contracts 60, web 229, api 237, tests 96) |
| `test:db`                      | 446                                            |
| `arch`                         | 0 violations                                   |
| e2e                            | 216                                            |

CI #50 ran the full workflow successfully on `baec68a`. **M4.6 changes documentation only**, so no product test was
re-run for closure. The closure commit's CI is reported at the gate.

## 18. Accepted deviations

- M4.1: limits corrected upward (owner review).
- M4.2: eight implementation choices (plan §10c).
- M4.3: three interpretations (plan §10d).
- M4.4: seven route and response reconciliation points (plan §10e). These include:
  - the added menu-text route;
  - the allergen route returning 200;
  - the extra `options` field on group creation;
  - `PATCH categories/:id` not implemented;
  - `GET menu/settings` returning 404 before creation;
  - G-411.

All are recorded for review. M4.3 and M4.4 were accepted with them on record. Their individual owner confirmation is not
separately recorded beyond those acceptances.

## 19. Unresolved decisions

| Decision                         | Owner                                  |
| -------------------------------- | -------------------------------------- |
| **G-411** (two routes)           | owner                                  |
| F-01 test-only follow-up         | optional; owner                        |
| G-401 legal review               | before customer display                |
| G-402 retention, G-403 schedules | later phases                           |
| G-404 public identifiers         | Phase 5                                |
| G-406 tamper evidence            | Phase 10                               |
| PP-01 – PP-11                    | before production                      |
| Phase 8a authorization           | next phase under D-044; not authorized |

## 20. Closure criteria

| Criterion                                                                                     | Met       |
| --------------------------------------------------------------------------------------------- | --------- |
| Every authorized milestone (M4.0 – M4.5) delivered, with exact-commit CI success              | yes       |
| Contracts, schema, domain and API traceable to decisions (plan §9 and its M4.2 – M4.4 tables) | yes       |
| Adversarial verification with no critical, high or medium finding                             | yes       |
| Every finding dispositioned                                                                   | yes (§13) |
| Every Phase 4 gap reconciled; none blocks closure                                             | yes (§14) |
| Exclusions not implemented                                                                    | yes (§16) |
| Specification PDFs unchanged                                                                  | yes       |
| Contract document matches the implementation                                                  | yes (§9)  |
| Production readiness not claimed; PP blockers preserved                                       | yes (§15) |

## 21. Is Phase 4 formally complete?

**Yes.** Phase 4 is recorded as **CLOSED** at closure commit (this report), with code baseline `f8e9c99` and the
verification record `baec68a`. Next: the owner's review of this record.

## 22. Outside Phase 4

- publishing and public delivery (Phase 8a);
- customer experience (Phase 5);
- owner dashboard UI;
- analytics (8b);
- AI, QR and promotions;
- ordering, checkout, payments and POS;
- media storage;
- staff roles;
- schedules (G-403);
- retention (G-402);
- tamper evidence (G-406);
- production readiness and provisioning (PP-01 – PP-11);
- Data Science Studio.

## 23. Recommended next phase

- **Phase 8a, the publishing core.** It follows Phase 4 under D-044 (S-C) and needs its own owner authorization; it is
  **not** authorized.
- **Decide first:** G-411. Optionally authorize the F-01 test-only follow-up.
- **Before any customer display** (8a or 5): plan G-401's legal review.
- Phase 5 follows 8a and remains unauthorized.

## 24. – 28. Files, commits, CI and scope

- **Files changed in M4.6:**
  - `docs/audit/phase-4-closure-report.md` (new);
  - `docs/STATUS.md` (Phase 4 row and ledger);
  - `docs/architecture/phase-4-plan.md` (status header and milestone table).
- **Closure commit and CI:** reported at the gate. A commit cannot contain its own hash.
- **Not changed:** product code, contracts, migrations, authentication, authorization, tenancy, domain services, RLS,
  roles, security configuration, tests, GAPS, DECISIONS, other documentation, the specification PDFs.
- **No deviation from the M4.6 authorization.**

## 29. Statement

No merge, deployment, release or production provisioning occurred in Phase 4 or in M4.6. Phase 5 and every other new
milestone remain unstarted.
