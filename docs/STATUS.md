# Phase Status Ledger

Implementation status is established only by inspected repository state and executed tests
(Doc 05 §1, §3). Planning documents are not evidence. Phase order is governed by Document 05
([D-001](DECISIONS.md#d-001)).

_Last updated: 2026-12-01_

## Phase ledger

| Phase | Title                                    | Status                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | Gate evidence                                                                                                  |
| ----- | ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| 0     | Reconnaissance & specification anchoring | verified — accepted by owner 2026-11-27                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | Commit `b963239`; baseline below                                                                               |
| 1     | Foundation                               | **CLOSED** 2026-11-27. Closure verification commit `c917c43` (clean room + CI #11 success). Independent audit PASS WITH CONDITIONS; conditions remediated; owner decisions reconciled                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | See "Phase 1 formal closure"                                                                                   |
| 2     | Tenant & identity                        | **CLOSED** 2026-11-28 — **PASS WITH CONDITIONS**. Verified closure commit `8016cc8` (clean room + CI #27 success). Owner accepted R-01 – R-08 (Phase 2 only, not production approval); PP-01 – PP-11 open                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | See "Phase 2 formal closure"; [`audit/phase-2-remediation-report.md`](audit/phase-2-remediation-report.md) §26 |
| 3     | Customer platform foundation             | **CLOSED** 2026-11-28 — accepted by the owner (D-042). Code commit `a9e27a2` (CI #39 success, clean room); closure documentation `d3a3a58` (CI #40 success). Residuals G-50 – G-57; PP-01 – PP-11 open                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | See "Phase 3 formal closure"; [`audit/phase-3-report.md`](audit/phase-3-report.md)                             |
| 4     | Menu domain                              | **CLOSED** (M4.6, 2026-11-29). M4.0 – M4.5 delivered with exact-commit CI (#41 – #50); code baseline `f8e9c99`; [closure report](audit/phase-4-closure-report.md). Not production-ready (PP-01 – PP-11 open); G-411 open; owner review of the closure record pending                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | [`architecture/phase-4-plan.md`](architecture/phase-4-plan.md)                                                 |
| 5     | Customer experience                      | **Run 1** delivered (D-050; CI #61 on `d338a55`). **Run 2 (complete customer menu experience) delivered — awaiting owner review** (2026-11-30; D-051; [plan and record](architecture/phase-5-run-2-plan.md)). Customer UI redesign delivered (D-052; CI #64 on `6ca2859`). **Run 3 (final hardening) delivered — awaiting owner review** (2026-11-30; D-053; [record](architecture/phase-5-run-3-plan.md), [verification report](audit/phase-5-run-3-verification-report.md)). Run 3 CI #65 on `3830610`. **Closure verification (2026-12-01, D-054): Phase 5 NOT closed** — Document 05 criteria unmet (search, filters, Offers and Info content, customer actions, QR context, item-detail image and safety facts, manual accessibility, performance thresholds); [verification](audit/phase-5-closure-verification.md); amendment option OD-P5C-1 awaits the owner. Not production-ready | See "Phase 5 Run 1" and "Phase 5 Run 2" below                                                                  |
| 6     | Owner workspace                          | not started                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | —                                                                                                              |
| 7     | QR & promotions                          | not started                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | —                                                                                                              |
| 8     | Publishing & analytics                   | split by D-044: **8a publishing core COMPLETE — verified with documented open gaps** (2026-11-30; 8a.1 – 8a.3, 8a.2.4 checkpoint; D-045 – D-048; [verification report](audit/phase-8a-verification-report.md)); not production-ready; independent review (PP-10) pending. **8b analytics** keeps this position, not started                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | [`architecture/phase-8a-publication-policy.md`](architecture/phase-8a-publication-policy.md)                   |
| 9     | Progressive AI & integrations            | not started                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | —                                                                                                              |
| 10    | Release hardening                        | not started                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | —                                                                                                              |

## Phase 0 baseline (inspected 2026-11-27)

| Item                                               | Observed state                                                               |
| -------------------------------------------------- | ---------------------------------------------------------------------------- |
| Repository                                         | `Menu-service-platflorm`                                                     |
| Branch                                             | `claude/new-session-7xxuoq`, created from `main` at `075182c Initial commit` |
| Working tree before Phase 0 docs                   | Clean                                                                        |
| Tracked files before Phase 0 docs                  | `README.md` only (contains only the repository name)                         |
| Application code / entry points                    | None                                                                         |
| Package manifests, lockfiles, dependencies         | None                                                                         |
| Tests, test tooling                                | None                                                                         |
| CI configuration                                   | None                                                                         |
| Infrastructure, Docker, IaC                        | None                                                                         |
| Database, migrations, schema                       | None                                                                         |
| Authentication / authorization                     | None                                                                         |
| Agent instruction files (`CLAUDE.md`, `AGENTS.md`) | None                                                                         |
| Build/test baseline                                | Not applicable — nothing to build or test                                    |

**Conclusion:** This is a greenfield repository. No requirement in Documents 01–05 is implemented.

## Implementation ledger

Requirements are mapped to code paths, tests and evidence as they are implemented. Status
becomes `verified` only after owner gate acceptance. Phase 1 rows were accepted on 2026-11-27.

| Requirement / ref                                                                           | Phase | Code paths                                                                                                                                                                                                                                                                                                  | Tests                                                                                                                                      | Status                                                                                                                                                                     |
| ------------------------------------------------------------------------------------------- | ----- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Doc 05 §13 P1: project structure / workspaces (P-101, P-109)                                | 1     | `package.json`, `pnpm-workspace.yaml`, `turbo.json`, `apps/`, `packages/`, `tests/`                                                                                                                                                                                                                         | all gates                                                                                                                                  | verified                                                                                                                                                                   |
| Doc 05 §13 P1: type standards (P-103)                                                       | 1     | `packages/config/tsconfig/*`, `tsconfig.base.json`                                                                                                                                                                                                                                                          | `pnpm typecheck`                                                                                                                           | verified                                                                                                                                                                   |
| Doc 05 §13 P1: validation standards (Zod)                                                   | 1     | `packages/contracts/src/*`                                                                                                                                                                                                                                                                                  | `packages/contracts/src/contracts.test.ts`                                                                                                 | verified                                                                                                                                                                   |
| Doc 05 §13 P1: environments (P-107)                                                         | 1     | `apps/api/src/env.ts`, `apps/web/src/env.ts`, `apps/web/next.config.ts`, `apps/*/.env.example`                                                                                                                                                                                                              | `apps/*/src/env.test.ts`, `tests/startup/env-rejection.test.ts`                                                                            | verified                                                                                                                                                                   |
| Doc 05 §13 P1: API conventions, error handling (P-108)                                      | 1     | `packages/contracts/src/errors.ts`, `apps/api/src/all-exceptions.filter.ts`, `apps/api/src/request-id.ts`                                                                                                                                                                                                   | `apps/api/src/app.test.ts`, `request-id.test.ts`, `tests/e2e/smoke.spec.ts`                                                                | verified                                                                                                                                                                   |
| Doc 05 §13 P1: API skeleton                                                                 | 1     | `apps/api/src/{main,create-app,app.module}.ts`, `apps/api/src/modules/health/*`                                                                                                                                                                                                                             | `apps/api/src/app.test.ts`, `di.test.ts`, e2e                                                                                              | verified                                                                                                                                                                   |
| Doc 05 §13 P1: frontend skeleton                                                            | 1     | `apps/web/src/app/*`, `apps/web/next.config.ts`                                                                                                                                                                                                                                                             | e2e (desktop + mobile)                                                                                                                     | verified                                                                                                                                                                   |
| Doc 05 §13 P1: testing foundations (P-105)                                                  | 1     | `*/vitest.config.ts`, `tests/e2e/playwright.config.ts`                                                                                                                                                                                                                                                      | `pnpm test`, `pnpm test:e2e`                                                                                                               | verified                                                                                                                                                                   |
| Doc 05 §13 P1: lint/format (P-104)                                                          | 1     | `eslint.config.mjs`, `packages/config/eslint.js`, `.prettierrc`                                                                                                                                                                                                                                             | `pnpm lint`, `pnpm format:check`                                                                                                           | verified                                                                                                                                                                   |
| Doc 02 §3: boundary enforcement in CI (P-104)                                               | 1     | `tests/architecture/*`                                                                                                                                                                                                                                                                                      | `tests/architecture/boundaries.test.ts`, `pnpm arch`                                                                                       | verified at acceptance; defective (audit H-01, M-01–M-03), remediated; undeclared-dependency bypass (independent audit F-02) remediated `2f15e8f`; approved (D-010, D-021) |
| Doc 05 §13 P1: CI (P-106)                                                                   | 1     | `.github/workflows/ci.yml`                                                                                                                                                                                                                                                                                  | GitHub Actions run                                                                                                                         | verified (CI run #1)                                                                                                                                                       |
| Doc 05 §5: durable context (P-110)                                                          | 1     | `CLAUDE.md`, `docs/*`                                                                                                                                                                                                                                                                                       | —                                                                                                                                          | verified                                                                                                                                                                   |
| Security foundations (Phase 1 baseline: D-019, D-020)                                       | 1     | `apps/api/src/security/`, `apps/api/src/logging/`, `apps/api/src/env.ts`, `apps/api/src/all-exceptions.filter.ts`, `apps/web/src/security-headers.ts`, `apps/web/next.config.ts`, earlier controls (x-powered-by off, generic errors, request-id sanitising, D-005, SHA-pinned Actions, read-only CI token) | `security-baseline.test.ts`, `logging/*.test.ts`, `all-exceptions.filter.test.ts`, `env.test.ts`, `security-headers.test.ts`, startup, e2e | implemented; independent audit F-01, F-04, F-05, F-07 remediated (`fc1e157`, `3f8d21f`); approved (D-019, D-020)                                                           |
| Doc 05 §13 P2: tenant resolution (D-027)                                                    | 2     | `apps/api/migrations/0002_*`, `modules/tenancy/*`                                                                                                                                                                                                                                                           | `tenancy.db.test.ts`, e2e                                                                                                                  | implemented; verified — accepted at Phase 2 closure (2026-11-28)                                                                                                           |
| Doc 05 §13 P2: owner account lifecycle (D-036, E-01)                                        | 2     | `apps/api/migrations/0006_*`, `modules/operator-tenants/*`                                                                                                                                                                                                                                                  | `operator-lifecycle.db.test.ts`                                                                                                            | implemented; verified — accepted at Phase 2 closure (2026-11-28)                                                                                                           |
| Doc 05 §13 P2: server-side tenant context (D-028)                                           | 2     | `infrastructure/database/database.ts` (`withTenant`)                                                                                                                                                                                                                                                        | `database.db.test.ts`                                                                                                                      | implemented; verified — accepted at Phase 2 closure (2026-11-28)                                                                                                           |
| Doc 05 §13 P2: permissions / memberships (D-027, D-036)                                     | 2     | `modules/tenancy/tenancy.service.ts`, `modules/identity/guards.ts`, `0006`                                                                                                                                                                                                                                  | sessions, tenancy and lifecycle suites                                                                                                     | implemented; verified — accepted at Phase 2 closure (2026-11-28)                                                                                                           |
| Doc 05 §13 P2: tenant-owned resource policies (D-028, D-035)                                | 2     | `migrations/0001`, `0005`, `0006`                                                                                                                                                                                                                                                                           | `catalog.db.test.ts`                                                                                                                       | implemented; verified — accepted at Phase 2 closure (2026-11-28)                                                                                                           |
| Doc 05 §13 P2: shared database + isolation controls (D-028, D-035)                          | 2     | roles, `role-policy.ts`, startup check, `migrate.ts`                                                                                                                                                                                                                                                        | `role-check.db.test.ts`, `startup.db.test.ts`, `migrate.db.test.ts`                                                                        | implemented; verified — accepted at Phase 2 closure (2026-11-28)                                                                                                           |
| Doc 05 §13 P2: tenant-safe cache/job boundaries (D-027)                                     | 2     | `infrastructure/tenancy/tenant-boundaries.ts`                                                                                                                                                                                                                                                               | `tenant-boundaries.db.test.ts`                                                                                                             | implemented (no cache/queue exists yet, G-19); verified — accepted at Phase 2 closure (2026-11-28)                                                                         |
| Doc 05 §13 P2: authentication (D-025, D-032, D-034)                                         | 2     | `modules/identity/*`, `apps/web/src/auth/*`                                                                                                                                                                                                                                                                 | `login-verifier.test.ts`, `sessions.db.test.ts`, web `handlers.test.ts`, `tests/e2e/login.spec.ts`                                         | implemented; verified — accepted at Phase 2 closure (2026-11-28); real ZITADEL not verified (PP-03)                                                                        |
| Phase 2 abuse controls (D-031, D-037, D-038)                                                | 2     | `infrastructure/rate-limit/*`, `apps/web/src/auth/abuse.ts`                                                                                                                                                                                                                                                 | `rate-limit.db.test.ts`, `client-address.test.ts`, web tests                                                                               | implemented (instance-local, PP-04); verified — accepted at Phase 2 closure (2026-11-28)                                                                                   |
| Phase 2 database failure handling (audit B-01)                                              | 2     | `infrastructure/database/database.ts`, `database.module.ts`, `all-exceptions.filter.ts`                                                                                                                                                                                                                     | `db-failure.db.test.ts`                                                                                                                    | implemented; verified — accepted at Phase 2 closure (2026-11-28)                                                                                                           |
| P3-01/P3-02 public tenant routing, canonical slug, no client-supplied identity (D-027, O-1) | 3     | `apps/web/src/public/`, `app/[tenant]/`, `proxy.ts`                                                                                                                                                                                                                                                         | `tenant-resolver.test.ts`; e2e `public-tenant.spec.ts`                                                                                     | implemented; verified — accepted at Phase 3 closure (2026-11-28, D-042)                                                                                                    |
| P3-03 tenant-safe error, not-found and loading states (Doc 03 §20)                          | 3     | `app/not-found.tsx`, `error.tsx`, `global-error.tsx`, `customer/pending-indicator.tsx`                                                                                                                                                                                                                      | e2e 404 matrix, byte-identical lifecycle, pending indicator                                                                                | implemented; verified — accepted at Phase 3 closure (2026-11-28, D-042)                                                                                                    |
| P3-04/P3-05 four-tab shell, honest art-directed empty states (O-4)                          | 3     | `customer/*`, `app/[tenant]/**`                                                                                                                                                                                                                                                                             | `tabs.test.ts`, `name-size.test.ts`; e2e `customer-shell.spec.ts`; screenshots                                                             | implemented; verified — accepted at Phase 3 closure (2026-11-28, D-042)                                                                                                    |
| P3-06 design tokens, default preset (O-3, O-9)                                              | 3     | `design/tokens.ts`, `app/globals.css`                                                                                                                                                                                                                                                                       | `tokens.test.ts` (contrast, raw-colour scan)                                                                                               | implemented; verified — accepted at Phase 3 closure (2026-11-28, D-042)                                                                                                    |
| P3-07/P3-08 localization en/hu, session-only locale (O-2, O-10)                             | 3     | `i18n/*`, `app/platform/locale/route.ts`                                                                                                                                                                                                                                                                    | `i18n.test.ts`, `switch.test.ts`, `format.test.ts`; e2e `locale.spec.ts`                                                                   | implemented; verified — accepted at Phase 3 closure (2026-11-28, D-042)                                                                                                    |
| P3-09 content seam: provisioned identity only (O-5)                                         | 3     | `public/tenant-resolver.ts`                                                                                                                                                                                                                                                                                 | `tenant-resolver.test.ts` (contract seam)                                                                                                  | implemented; verified — accepted at Phase 3 closure (2026-11-28, D-042)                                                                                                    |
| P3-10/P3-11 no shared caching; cross-tenant protections (O-6)                               | 3     | dynamic rendering, `cache: 'no-store'`                                                                                                                                                                                                                                                                      | e2e two-tenant, spoofing, no-store, suspension, per-visitor limits                                                                         | implemented; verified — accepted at Phase 3 closure (2026-11-28, D-042)                                                                                                    |
| P3-12 responsive and accessible                                                             | 3     | shell, tokens, `globals.css`                                                                                                                                                                                                                                                                                | e2e `accessibility.spec.ts` (axe, keyboard, reduced motion); screenshots                                                                   | implemented; verified — accepted at Phase 3 closure (2026-11-28, D-042)                                                                                                    |
| P3-13/P3-14/P3-15 public/auth boundary, nonce CSP, noindex (G-31, O-7)                      | 3     | `security-headers.ts`, `proxy.ts`                                                                                                                                                                                                                                                                           | `public-boundary.test.ts`, `security-headers.test.ts`; e2e `security-headers.spec.ts`                                                      | implemented; verified — accepted at Phase 3 closure (2026-11-28, D-042)                                                                                                    |

## Phase 1 gate evidence

### Local run (2026-11-27, container, from a clean tree)

All `node_modules`, `dist`, `.next` and Turborepo caches were deleted first. Toolchain: Node
v24.22.3, pnpm 12.22.0. Environment: `APP_ENV=test`, `TURBO_TELEMETRY_DISABLED=1`.

| #   | Command                          | Result                                                                         |
| --- | -------------------------------- | ------------------------------------------------------------------------------ |
| 1   | `pnpm install --frozen-lockfile` | exit 0                                                                         |
| 2   | `pnpm format:check`              | exit 0: "All matched files use Prettier code style!"                           |
| 3   | `pnpm lint`                      | exit 0: packages built, then `eslint . --max-warnings=0` reported no problems  |
| 4   | `pnpm typecheck`                 | exit 0: 7/7 turbo tasks                                                        |
| 5   | `pnpm test`                      | exit 0: contracts 12, web 3, api 25, tests 14 = **54 tests passed**            |
| 6   | `pnpm arch`                      | exit 0: "no dependency violations found (55 modules, 59 dependencies cruised)" |
| 7   | `pnpm build`                     | exit 0: 3/3 tasks; Next.js routes `/`, `/_not-found` static                    |
| 8   | `pnpm test:e2e`                  | exit 0: **6 passed** (3 tests × chromium-desktop, chromium-mobile)             |

### Deliberate boundary violation (real source tree)

1. Added `apps/web/src/__violation_cross_app.ts` (imports `apps/api/src/env.ts`) and
   `apps/api/src/modules/__probe/probe.ts` (imports `health/health.controller.ts`, bypassing
   `index.ts`).
2. `pnpm arch` exited 1: `error no-cross-app-imports …` and `error api-module-encapsulation …`,
   "2 dependency violations". The Vitest boundary test also failed, listing both.
3. Removed both files. `pnpm arch` exited 0 and `git status` showed no leftover files. This was
   repeated on the final code for `no-cross-app-imports`, with the same result.
4. _[Corrected 2026-11-27, audit L-03: the configuration then had **9** rules, of which 7 had
   negative fixtures. The two uncovered rules included `no-dev-deps-in-production-code`, which did
   not work (H-01). Superseded by the per-rule fixtures of the Phase 1 audit remediation.]_
   Permanent negative coverage: `tests/architecture/fixtures/violations/` proves that each of the 7
   rules rejects a violation. Running it initially caught a broken fixture path, which shows the
   assertions are not vacuous.

### Invalid configuration rejected (built artifacts)

| Case                                            | Result                                                                                                  |
| ----------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| API, no variables                               | exit 1; `APP_ENV`, `API_HOST`, `API_PORT` "is required"                                                 |
| API, `APP_ENV=sk-live-SECRET`, `API_PORT=99999` | exit 1; "APP_ENV is invalid (invalid_value)", "API_PORT is invalid (too_big)"; the value is not printed |
| Web `next start`, invalid `APP_ENV`             | exit 1; "APP_ENV is invalid"; the value is not printed                                                  |
| Web `next build`, no `APP_ENV`                  | exit 1; "APP_ENV is required"                                                                           |

The same cases are automated in `tests/startup/env-rejection.test.ts`.

### Defects found and fixed during verification

- Zod 4 reports an absent enum as `invalid_value`, so "required" was misreported. The fix checks
  presence on the raw source.
- Turborepo strict env mode hid `APP_ENV` from tasks. It is now declared in `turbo.json` (D-008).
- The relative `extends` path broke under Vite/Oxc. The base tsconfig moved into `packages/config`.
- From a clean tree, type-aware lint failed because the `@platform/contracts` declarations did not
  exist yet. `pnpm lint` now builds `packages/*` first.
- `CLAUDE.md` initially claimed that Vitest lacks decorator metadata. A probe showed this was
  false; the claim was removed and `apps/api/src/di.test.ts` now guards the behaviour.
- Lint relaxations were removed in favour of code fixes (see D-007).

### CI (GitHub Actions)

| Item                 | Value                                                                                                                                                                                                                                                                          |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Run                  | CI #1, run id `45929039778`, job `140277112902` (`ubuntu-latest`)                                                                                                                                                                                                              |
| Commit               | `f383bc09b9099445f399a5d7f5645d54f9bd4835` on `claude/new-session-7xxuoq`                                                                                                                                                                                                      |
| Conclusion           | **success** (started 2026-11-27T02:33:36Z, completed 02:34:38Z)                                                                                                                                                                                                                |
| Toolchain (from log) | Node v24.22.3, pnpm 12.22.0; "Lockfile is up to date" with `--frozen-lockfile`                                                                                                                                                                                                 |
| Steps                | install, format, lint, typecheck, test (contracts 12, web 3, api 25, tests 14), arch (55 modules, 59 dependencies, no violations), build, Playwright Chromium install (v1243, matching D-006), e2e **6 passed**. The upload-report step was skipped (it runs only on failure). |
| Note                 | The Build step was a Turborepo cache hit, because typecheck had already built all packages earlier in the same job (`^build` dependency). The build itself ran and succeeded inside the typecheck step.                                                                        |

Later documentation-only commits on the same branch:

| Run                   | Commit                     | Conclusion                                                                                                                                                                             |
| --------------------- | -------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| CI #2 (`45929507482`) | `70694d2` (STATUS.md only) | **cancelled**: superseded by run #3 under the workflow's `cancel-in-progress` concurrency rule, a few seconds after it started. Not a failure, and it produced no verification result. |
| CI #3 (`45929527945`) | `3a9009e` (STATUS.md only) | **success**                                                                                                                                                                            |

## Phase 1 acceptance

| Item                          | Record                                                                                                                                                                                                                                                                      |
| ----------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Decision                      | Phase 1 **ACCEPTED** by the owner on 2026-11-27, "based on the verification evidence you supplied"                                                                                                                                                                          |
| Accepted decisions            | P-101 – P-110 (verified); D-004, D-006, D-008, D-009 (approved); D-007 (approved, scoped to the NestJS decorated-class exception only); D-005 (approved **provisionally**, with conditions; review by the Phase 10 gate at the latest) — see [`DECISIONS.md`](DECISIONS.md) |
| Unresolved                    | Everything in [`GAPS.md`](GAPS.md) marked `open` remains open, including G-01 (incomplete Doc 02), G-03–G-13 and G-29–G-35. Acceptance of Phase 1 does not resolve any of them.                                                                                             |
| Independent audit             | **Pending.** The owner has requested an independent audit of the Phase 1 implementation by a second reviewer ("Account 2") before Phase 2. Review packet: [`audit/phase-1-review-packet.md`](audit/phase-1-review-packet.md).                                               |
| Code changes after acceptance | None. Only documentation changed after `f383bc0`. No further code changes without explicit owner authorization.                                                                                                                                                             |
| Phase 2                       | Not authorized.                                                                                                                                                                                                                                                             |

## Commit history rewrite (2026-11-27)

**Authorization:** owner instruction (never put session links on GitHub; attribute commits as
"Built by Deepak, assisted by Claude.") and explicit owner approval ("Yes") to rewrite the existing
commit messages and force-push `claude/new-session-7xxuoq`.

**What changed:** only the commit messages of the six commits after `075182c`. `Claude-Session:`
links and agent `Co-Authored-By:` trailers were removed, and the attribution line was added.
`075182c Initial commit` is untouched. **No file content changed**: each rewritten commit has the
same git tree hash as its original.

| Original commit                            | Rewritten commit                           | Tree (identical)                           | Subject                                         |
| ------------------------------------------ | ------------------------------------------ | ------------------------------------------ | ----------------------------------------------- |
| `5d7c2cb477a928a5695361316371126839280527` | `b963239f09c1260314589861941ace50e9f28f1f` | `5946ec290347472475f719b0177f99e1c1ed61d2` | Phase 0: specifications and governance docs     |
| `e0fd9eb43863dd25c816290b079ca16af550b104` | `f383bc09b9099445f399a5d7f5645d54f9bd4835` | `3cdbc960eff86ca152f56c03ef80998863570eb8` | Phase 1: foundation scaffold (**audited code**) |
| `10199e813cb9045a4219c3d682811c800723cffe` | `70694d2372ff6e6cd887945026ba55fc34d70728` | `472c4b744d804c4aafeb3bb311e79e1f33a34478` | Phase 1: record CI evidence                     |
| `0787737da3044cb0727ed5924766d84e78073bbd` | `3a9009ec6e4704996103a8972f8b7a9334580ff1` | `37c5f0caeb8ee7484d49649d9fe7a2658fd49149` | Phase 1: ledger row fix                         |
| `57c7430280046ee4455550100d49eabdd26c8521` | `afc1b98abecf2a0c3b85f4b3570182137f4dfc29` | `008cbfef70109db6fbe5d8a6de0854df32a950d8` | Phase 1: acceptance records and audit packet    |
| `8c118e8a2c7cf3f6288b878c32001ac9c20c53dd` | `3b328786a11a650054511ee89ce2941070f6701c` | `0d10724e004cf9d3b5168218d87995f41846fa84` | Docs: attribution convention                    |

**Effect on evidence:** CI runs #1 (`45929039778`), #2 and #3 ran on the **original** commit IDs.
In GitHub Actions they are listed under those IDs, which are no longer on the branch. Because the
trees are identical, run #1's result applies to the same code as `f383bc0`; this can be checked with
`git rev-parse f383bc0^{tree}` → `3cdbc960…`. CI runs again on the rewritten branch head when it is
pushed.

## Phase 1 audit remediation (2026-11-27)

**Authorization:** owner message "Phase 1 Remediation — Independent Audit Findings". This is
recorded separately from the Phase 1 acceptance above, which is unchanged. **Status:**
implemented and verified as below — **awaiting the owner's review and acceptance.** Phase 2
remains **not authorized**.

| Item               | Value                                                                                                                                   |
| ------------------ | --------------------------------------------------------------------------------------------------------------------------------------- |
| Audit              | PASS WITH CONDITIONS on `f383bc0`. Findings register: [`audit/phase-1-audit-findings.md`](audit/phase-1-audit-findings.md)              |
| Starting commit    | `47559ad7b2cffcb86b92d56bb35697383f549c71`                                                                                              |
| Remediation commit | `3343393e20d5c1d97749532cc77000d4dcc78654` (code, tests, fixtures, config, docs)                                                        |
| Scope              | H-01, M-01, M-02, M-03, L-01, L-03, L-06, L-07, L-10; G-08 re-scoped; G-36 – G-41 added. No files under `apps/` or `packages/` changed. |
| Decisions          | D-010 – D-015 (implemented, awaiting owner review; D-011's type-only scope is proposed)                                                 |

### Clean-room verification of `3343393`

A fresh clone of the commit was verified with an empty pnpm store (all 356 packages downloaded
from the registry, 0 reused), an empty Corepack cache (pnpm 12.22.0 freshly downloaded and
hash-checked), Node v24.22.3, `APP_ENV=test` and `TURBO_TELEMETRY_DISABLED=1`. Playwright used
the browsers preinstalled in the container (Chromium v1243).

| #   | Command                                              | Result                                                                                                |
| --- | ---------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| 1   | `pnpm install --frozen-lockfile --store-dir <empty>` | exit 0                                                                                                |
| 2   | `pnpm format:check`                                  | exit 0                                                                                                |
| 3   | `pnpm lint`                                          | exit 0                                                                                                |
| 4   | `pnpm typecheck`                                     | exit 0                                                                                                |
| 5   | `pnpm test`                                          | exit 0: contracts 12, web 3, api 25, tests 58 (architecture 41, policy 12, startup 5) = **98 passed** |
| 6   | `pnpm arch`                                          | exit 0: no violations (59 modules, 75 dependencies; before remediation 55 / 59)                       |
| 7   | `pnpm build`                                         | exit 0                                                                                                |
| 8   | `pnpm test:e2e`                                      | exit 0: **6 passed**                                                                                  |
| 9   | `pnpm audit` / `pnpm audit --prod`                   | "No known vulnerabilities found" (both)                                                               |
| 10  | API `node dist/main.js` without env                  | exit 1; `APP_ENV`, `API_HOST`, `API_PORT` "is required"                                               |
| 11  | API with `APP_ENV=sk-live-SECRET`, `API_PORT=99999`  | exit 1; "invalid (invalid_value)", "invalid (too_big)"; the value is not printed                      |
| 12  | `next build` without `APP_ENV`                       | exit 1; "APP_ENV is required"                                                                         |
| 13  | `pnpm install --frozen-lockfile` on Node 22.23.5     | exit 1; `ERR_PNPM_UNSUPPORTED_ENGINE` (L-01)                                                          |
| 14  | `git status` after all of the above                  | clean                                                                                                 |

### Audit bypass probes re-run on the clean clone

| Probe (audit)                                    | Before            | After                                                        |
| ------------------------------------------------ | ----------------- | ------------------------------------------------------------ |
| E1 web imports `apps/api/dist`                   | not reported      | `no-workspace-build-output-imports` + `no-cross-app-imports` |
| E1b web imports `packages/contracts/dist`        | passed every gate | `no-workspace-build-output-imports`                          |
| E4 API root file imports module internals        | not reported      | `api-module-entry-only`                                      |
| E5 runtime code imports `vitest` (devDependency) | not reported      | `no-dev-deps-in-production-code`                             |
| E10 contracts imports `node:http`                | not reported      | `contracts-allowlist`                                        |
| E7 computed `require()` path                     | not reported      | still not reported: a static-analysis limit (L-04, open)     |

### Architecture regression suite (`tests/architecture/boundaries.test.ts`, 41 tests)

- **Inventory:** the configured rules, the fixture directories and the expectations must match
  exactly (12 rules).
- **For each of the 12 rules:** (a) the rule's fixture files are in the cruised graph; (b) every
  violation belongs to that rule and comes from exactly the expected files; (c) with the rule
  removed, the fixture produces no violations.
- **Valid fixture:** all allowed patterns produce no violations, and every dependency resolves.
- **Real repository:** no violations; the sources are cruised and the fixtures are not.
- **Graph integrity (H-01):** named edges are present with their real types (`next`, `vitest`
  npm-dev, `zod`, `@nestjs/common`, `@platform/contracts` → `dist` as a non-local import), and
  no source edge is missing compared with an unexcluded baseline.

**Mutation checks** (the config was changed temporarily and restored byte-identical afterwards):

| Mutation                                                  | Result                                                                                                                                   |
| --------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| Restore the original unanchored `dist/` exclusion (H-01)  | 7 tests fail (both graph-integrity tests, the valid fixture, and the contracts-allowlist, no-dev-deps, web-no-db and build-output rules) |
| Weaken contracts-allowlist back to the framework denylist | 1 test fails (contracts-allowlist)                                                                                                       |
| Delete `api-module-entry-only`                            | 1 test fails (inventory)                                                                                                                 |
| Restrict the build-output rule to npm (non-local) imports | 1 test fails (build-output rule)                                                                                                         |
| Lower `minimumReleaseAge` to 1440                         | supply-chain policy test fails                                                                                                           |

### Corrections to earlier records

- **L-10 (audit claim):** pnpm 12.22.0 does re-verify the lockfile against `minimumReleaseAge` on
  `--frozen-lockfile` installs (reproduced: `ERR_PNPM_MINIMUM_RELEASE_AGE_VIOLATION`). The audit
  statement was incorrect; see D-015.
- **L-01:** `engines` was not enforced at Phase 1 acceptance; it is now (D-013).
- **L-03:** at acceptance, 7 of 9 rules had negative fixtures, not "each" rule. Now all 12 rules
  have them.

### Not done or not reproduced

- GitHub Actions on the remediation commit: see the CI run recorded after the push.
- L-02, L-04, L-05, L-08 and L-09 are open (out of scope). I-02 and I-03 await owner decisions.
- M-04 and M-05 were recorded as Phase 2 prerequisites (G-38) and not implemented.

## Phase 1 residual remediation (2026-11-27)

**Authorization:** owner message "Phase 1 Audit Residual Remediation — R-01 and R-02". Recorded
separately from the Phase 1 acceptance and from the first audit remediation above. **Status:**
implemented and verified as below — **awaiting owner review and independent audit.** Phase 2
remains **not authorized**.

| Item                        | Value                                                                                                                                                                    |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Starting commit             | `9a800bcc6afaccbc8dc8b5f6d0c5bbdf3a65559b`                                                                                                                               |
| Residual remediation commit | `36a8c7241059db0a5db580b734a2b00f882a4c7e` (tests, fixtures, config, docs)                                                                                               |
| Scope                       | R-01, R-02 (mandatory); R-04, R-06 (optional, implemented narrowly); R-09 governance corrections. No files under `apps/`, `packages/` or `docs/specifications/` changed. |
| Decisions                   | D-016 – D-018, and a D-010 correction (awaiting owner review)                                                                                                            |
| Left open                   | R-03, R-05, R-10 (not authorized); R-07, R-08 informational; L-02, L-04, L-05, L-08, L-09, I-02, I-03 unchanged                                                          |

### Before and after (reproduced)

| Reproduction                                                                                    | Before (`9a800bc`, scratch clone)                                                                                        | After (`36a8c72`, clean-room clone)                                                                                                 |
| ----------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------- |
| R-01: `packages/contracts/src/helper.test.ts` imports `node:http`; `laundered.ts` re-exports it | `pnpm arch` exit 0; `tsc -p tsconfig.build.json` exit 0, emitting `helper.test.js` (imports `node:http`) into the output | `pnpm arch` exit 1: `no-runtime-imports-of-test-files: packages/contracts/src/laundered.ts → packages/contracts/src/helper.test.ts` |
| R-02: `apps/api/src/modules/registry.ts` imports `./health/health.controller.js`                | `pnpm arch` exit 0                                                                                                       | `pnpm arch` exit 1: `api-module-entry-only: apps/api/src/modules/registry.ts → apps/api/src/modules/health/health.controller.ts`    |
| R-02 counterpart: `registry.ts` re-exports `./health/index.js` (public entry)                   | —                                                                                                                        | `pnpm arch` exit 0 (allowed)                                                                                                        |

### Clean-room verification of `36a8c72`

Fresh clone; empty pnpm store (356 packages downloaded, 0 reused) and empty Corepack cache; Node
v24.22.3; `APP_ENV=test`. Playwright used the browsers preinstalled in the container.

| #   | Command                                              | Result                                                                                                                 |
| --- | ---------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| 1   | `pnpm install --frozen-lockfile --store-dir <empty>` | exit 0; "Lockfile passes supply-chain policies"                                                                        |
| 2   | `pnpm format:check`                                  | exit 0                                                                                                                 |
| 3   | `pnpm lint`                                          | exit 0                                                                                                                 |
| 4   | `pnpm typecheck`                                     | exit 0                                                                                                                 |
| 5   | `pnpm test`                                          | exit 0: contracts 12, web 3, api 25, tests 74 (architecture 45, build-output 4, policy 20, startup 5) = **114 passed** |
| 6   | `pnpm arch`                                          | exit 0: no violations (66 modules, 89 dependencies; all of `tests/` now scanned)                                       |
| 7   | `pnpm build`                                         | exit 0                                                                                                                 |
| 8   | `pnpm test:e2e`                                      | exit 0: **6 passed**                                                                                                   |
| 9   | `pnpm audit` / `pnpm audit --prod`                   | "No known vulnerabilities found" (both)                                                                                |
| 10  | Frozen install on Node 22.23.5                       | exit 1: `ERR_PNPM_UNSUPPORTED_ENGINE`                                                                                  |
| 11  | `git status` after all checks and reproductions      | clean                                                                                                                  |

### Regression tests and mutation checks

- **Fixtures:** `rules/no-runtime-imports-of-test-files/` covers re-export, value, type-only,
  dynamic and `typeof import()` forms, plus `*.spec.*`, `__tests__/` and `.tsx`.
  `rules/api-module-entry-only/` gains a registry file and a re-exporting barrel directly under
  `src/modules/`. `valid/` gains a public-entry `modules/index.ts` barrel and test-to-test imports,
  and still produces no violations.
- **Real graph:** a reachability test asserts that no non-test workspace file reaches a test file
  through any chain of imports. `build-output.test.ts` asserts that no test file exists in
  `packages/contracts/dist` or `apps/api/dist`; a planted `leak.test.js` made it fail.
- **R-04:** the scanned `tests/` modules are exactly the eight source files; fixtures,
  `node_modules` and reports are not scanned.
- **R-06:** 8 new policy tests. Planting `--config.minimumReleaseAge=0` in the real `ci.yml` made
  the repository test fail and name `.github/workflows/ci.yml:43`.

Each mutation was applied temporarily and restored byte-identical:

| Mutation                                           | Result                                         |
| -------------------------------------------------- | ---------------------------------------------- |
| Delete `no-runtime-imports-of-test-files`          | 1 test fails (rule inventory)                  |
| Revert the R-02 exemption to all of `src/modules/` | 1 test fails (`api-module-entry-only` fixture) |
| Narrow the test-file pattern to `.test.ts` only    | 1 test fails (R-01 fixture)                    |
| Limit the R-01 rule to `packages/`                 | 1 test fails (R-01 fixture)                    |

### Not done or not reproduced

- GitHub Actions on the residual-remediation commit: see the CI run recorded after the push.
- R-03, R-05 and R-10 remain open (not authorized).

## Phase 1 completion work (2026-11-27)

**Authorization:** owner message "PHASE 1 — COMPLETE REMAINING WORK, CLOSEOUT PREPARATION &
FINAL VERIFICATION". **Status:** implemented and **self-verified** (an internal adversarial
review by the implementing session, not an independent audit). **Closure: CONDITIONALLY READY** —
owner decisions and an independent audit remain; see
[`audit/phase-1-closure-package.md`](audit/phase-1-closure-package.md). Phase 2 remains **not
authorized**.

| Item                                              | Value                                                          |
| ------------------------------------------------- | -------------------------------------------------------------- |
| Starting commit                                   | `a0c9534b101bf878becdad1e7f5422601a3e4e0b`                     |
| Security and logging baseline (G-36, G-38, L-05)  | `18a1a08`                                                      |
| Architecture enforcement (N-01, N-02)             | `162f480`                                                      |
| Governance, S-02, closure package, audit hand-off | `561790e`                                                      |
| Redaction hardening after adversarial review      | `19e73ab77c01d305c30a2780d8d1dbef228399d2` (final code commit) |
| Decisions                                         | D-019 – D-021 (awaiting owner review)                          |
| Specification PDFs                                | unchanged (SHA-256 verified)                                   |

### Clean-room verification of `19e73ab`

Fresh clone; empty pnpm store (356 downloaded, 0 reused) and empty Corepack cache; Node v24.22.3;
`APP_ENV=test`. Playwright used the Chromium already installed in the container (not a fresh
download).

| #   | Check                                                                                                     | Result                                                                                                                                                                                                                                      |
| --- | --------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | `pnpm install --frozen-lockfile --store-dir <empty>`                                                      | exit 0                                                                                                                                                                                                                                      |
| 2   | `pnpm format:check`, `pnpm lint`, `pnpm typecheck`                                                        | exit 0                                                                                                                                                                                                                                      |
| 3   | `pnpm test`                                                                                               | **187 passed**: contracts 12, web 8, api 85, tests 82 (architecture 54, build-output 4, policy 20, startup 8) — includes CORS, headers, logging, redaction, filter-guard, N-01, N-02 and policy tests                                       |
| 4   | `pnpm arch`                                                                                               | no violations (77 modules, 124 dependencies)                                                                                                                                                                                                |
| 5   | `pnpm build`                                                                                              | exit 0                                                                                                                                                                                                                                      |
| 6   | `pnpm test:e2e`                                                                                           | **10 passed** (adds API and web security-header checks and the CORS default)                                                                                                                                                                |
| 7   | `pnpm audit` / `pnpm audit --prod`                                                                        | no known vulnerabilities                                                                                                                                                                                                                    |
| 8   | Frozen install on Node 22.23.5                                                                            | exit 1, `ERR_PNPM_UNSUPPORTED_ENGINE`                                                                                                                                                                                                       |
| 9   | Built API via `main.ts`, with `APP_ENV=production` and `API_CORS_ALLOWED_ORIGINS=https://allowed.example` | Allowed-origin preflight: `204` with the origin echoed and no credentials header. Other origin: no CORS headers. HSTS present. Every stdout line is valid JSON. **0** occurrences of the bearer, cookie, query-token and e-mail values sent |
| 10  | N-01 reproduction (`apps/web/lib/h.ts` imports `vitest`, used from `src/`)                                | rejected: `no-dev-deps-in-production-code`                                                                                                                                                                                                  |
| 11  | `git status` afterwards                                                                                   | clean                                                                                                                                                                                                                                       |

### Mutation checks (each restored byte-identical; all caught)

| Mutation                                             | Tests failing               |
| ---------------------------------------------------- | --------------------------- |
| N-01: revert the devDependency scope to `src/`       | 1                           |
| N-01: also exempt `next.config.*`                    | 1                           |
| N-01: drop the tooling-config laundering guard       | 1                           |
| H-01: add an unanchored `node_modules/` exclusion    | 6 (anchoring and integrity) |
| N-02: revert the `pnpm arch` scan list               | 1                           |
| N-02: drop `packages` from the `pnpm arch` scan list | 1                           |
| N-02: CI stops running `pnpm arch`                   | 1                           |
| Drop `X-Frame-Options`                               | 1                           |
| CORS `credentials: true`                             | 1                           |
| CORS reflects any origin                             | 4                           |
| Accept a wildcard origin                             | 3                           |
| Allow http origins in production                     | 2                           |
| Stop redacting the `authorization` key               | 1                           |
| Stop redacting URL credentials                       | 4                           |
| Log the full URL with query string                   | 1                           |
| Log request headers                                  | 1                           |
| Stop redacting e-mail (clean-room clone)             | 1                           |
| Case-sensitive `Bearer` (clean-room clone)           | 1                           |
| Exact-name key matching (clean-room clone)           | 2                           |

### Internal adversarial review

Probes of the new redaction found six cases it missed: lowercase `bearer`, JSON-quoted tokens,
PEM keys, AWS key ids, e-mail addresses, and sensitive key variants such as `x-auth-token`. They
were fixed in `19e73ab`, with regression tests. Phone numbers, names and generic high-entropy
strings remain documented limitations.

### Not done or not reproduced

- GitHub Actions on these commits: _recorded later (F-08):_ CI #9, run `45945535843`, on
  `c788b0e` (the head that contained all four completion commits): **success**, all 14 steps
  executed. The intermediate commits `18a1a08`, `162f480`, `561790e` and `19e73ab` were pushed
  together and have no CI runs of their own; their content is covered by run #9 on the head.
- _At the time of writing_, no independent audit had been performed; see
  [`audit/phase-1-independent-audit-handoff.md`](audit/phase-1-independent-audit-handoff.md).
- G-03 – G-08, S-02, D-010 – D-021, I-02 and I-03 await owner decisions; no approval was assumed.

## Phase 1 independent-audit remediation (2026-11-27)

**Authorization:** owner message "MASTER EXECUTION PROMPT — PHASE 1 REMEDIATION, FORMAL CLOSURE &
PHASE 2 IMPLEMENTATION" (Parts IV – VII). **Input:** the independent audit of `c788b0e`
([`audit/phase-1-independent-audit-report.md`](audit/phase-1-independent-audit-report.md)),
verdict PASS WITH CONDITIONS. **Branch:** `claude/phase-1-audit-closure-x347eo`, fast-forwarded
from `c788b0e` (no history rewritten). Phase 2 had not started.

| Commit    | Scope                                                                                       |
| --------- | ------------------------------------------------------------------------------------------- |
| `fc1e157` | F-01 bounded, linear redaction; F-05 patterns; F-07 logger reserved fields and BigInt       |
| `2f15e8f` | F-02 `no-undeclared-dependencies` rule and fixture; every rule must be `error`              |
| `3f8d21f` | F-04 web HSTS decided at runtime (`apps/web/src/proxy.ts`); startup test against the build  |
| `1588494` | F-10 CI gates cannot be swallowed                                                           |
| `919542f` | F-03 (D-022), F-06 (S-02 v2), F-08 governance reconciliation, owner decisions, D-023 (I-03) |

### Before and after (reproduced on the same machine)

| Probe                                                                         | Before (`c788b0e`) | After                                                                  |
| ----------------------------------------------------------------------------- | ------------------ | ---------------------------------------------------------------------- |
| `redactString('a.'.repeat(8000))` (16 KB)                                     | 414 ms             | 0.1 ms                                                                 |
| One request with a 15.8 KB `a.a.a…` path                                      | 364 ms             | 2 ms                                                                   |
| `/health` latency with 8 such requests in flight                              | 3,019 ms           | 9 ms                                                                   |
| Synthetic secrets in a 500 error / path (`DB_PASSWORD=`, `API_TOKEN=`)        | leaked             | redacted                                                               |
| `apps/api` imports root devDependency `prettier`; `apps/web` imports `eslint` | passed every gate  | `pnpm arch` and the real-tree test fail (`no-undeclared-dependencies`) |
| Web built as `test`, started as `production`                                  | no HSTS            | HSTS on `/` and 404; none as `test`/`development`                      |

### Mutation checks (each reverted; all caught)

| Mutation                                                                 | Result                                                |
| ------------------------------------------------------------------------ | ----------------------------------------------------- |
| Restore the old `\b…+` anchoring of the e-mail rule                      | 4 linearity tests fail (~25 s each vs a 250 ms bound) |
| `no-undeclared-dependencies` matches only `npm-unknown`                  | 1 fixture test fails                                  |
| … scoped to `apps/` only                                                 | 1 fixture test fails                                  |
| … exempts type-only imports                                              | 1 fixture test fails                                  |
| … severity `warn`                                                        | not caught before; now the severity guard fails       |
| Proxy stops setting HSTS                                                 | 2 startup tests fail (production, staging)            |
| `continue-on-error` on arch / `pnpm test \|\| true` / typecheck replaced | 1 test fails each                                     |

### Owner decisions reconciled

D-010 – D-021, S-02 (v2), I-02 (accepted), I-03 (D-023) and D-005 (retained, provisional) per
Part VI; D-022 records the Doc 05 §11/§13 interpretation (F-03). Conditions and evidence:
[`DECISIONS.md`](DECISIONS.md) → "Independent-audit remediation and owner decision
reconciliation". Residuals: [`audit/phase-1-audit-findings.md`](audit/phase-1-audit-findings.md).

### Reporting note (F-11)

`pnpm test:e2e` reports **5 tests × 2 browser projects** (desktop and mobile Chromium). The three
API checks run in both projects but exercise the API, not the browser. The `pnpm build` step in
CI is a Turborepo cache hit because `lint`/`typecheck` already built every package (`^build`);
the build itself still runs and must succeed.

## Phase 1 formal closure (2026-11-27)

**Phase 1 — Foundation is CLOSED.** Closure verification commit:
**`c917c435b58cd92014b85ef344adbda84ffff2c2`** on `claude/phase-1-audit-closure-x347eo`.
This record is a documentation-only commit on top of it.

### Closure gate (owner execution prompt, Part VII)

| #   | Condition                              | Evidence                                                                                    |
| --- | -------------------------------------- | ------------------------------------------------------------------------------------------- |
| 1   | F-01 remediated and verified           | `fc1e157`; linearity tests; before/after probe (above)                                      |
| 2   | F-02 remediated and verified           | `2f15e8f`; fixture; original bypass now fails `pnpm arch`                                   |
| 3   | F-03 resolved and recorded             | [D-022](DECISIONS.md#d-022); S-02 §3                                                        |
| 4   | D-019 reconciled and verified          | `3f8d21f`; `tests/startup/web-runtime-headers.test.ts`                                      |
| 5   | D-020 reconciled and verified          | `fc1e157`; security baseline §1                                                             |
| 6   | D-021 reconciled and verified          | `2f15e8f`, `1588494`                                                                        |
| 7   | S-02 reconciled                        | S-02 v2 (labels, consistency review); G-03 – G-08 open                                      |
| 8   | Governance records accurate            | `919542f` (STATUS, DECISIONS, GAPS, findings register, closure package)                     |
| 9   | Verification gates pass                | Clean-room table below                                                                      |
| 10  | CI passes for the closure commit       | CI #11 below                                                                                |
| 11  | No unexplained CRITICAL/HIGH findings  | None open                                                                                   |
| 12  | MEDIUM findings remediated or accepted | F-01, F-02 remediated; F-03 resolved                                                        |
| 13  | Residual risks documented              | [`audit/phase-1-audit-findings.md`](audit/phase-1-audit-findings.md); GAPS G-41             |
| 14  | Phase boundary intact                  | No tenant, identity, database, menu, owner or customer feature code; runtime deps unchanged |
| 15  | Closure record cites exact evidence    | This section                                                                                |

### Clean-room verification of `c917c43`

Fresh clone, empty pnpm store (356 downloaded, 0 reused), empty Corepack cache (pnpm 12.22.0
downloaded and hash-checked), Node v24.22.3, `APP_ENV=test`, `TURBO_TELEMETRY_DISABLED=1`.
Playwright used the container's preinstalled Chromium 1243.

| #   | Command                                                              | Result                                                 |
| --- | -------------------------------------------------------------------- | ------------------------------------------------------ |
| 1   | `pnpm install --frozen-lockfile --store-dir <empty>`                 | exit 0                                                 |
| 2   | `pnpm format:check`, `pnpm lint`, `pnpm typecheck`                   | exit 0                                                 |
| 3   | `pnpm test`                                                          | **238 passed**: contracts 12, web 9, api 125, tests 92 |
| 4   | `pnpm arch`                                                          | no violations (80 modules, 132 dependencies)           |
| 5   | `pnpm build`                                                         | exit 0                                                 |
| 6   | `pnpm test:e2e`                                                      | **10 passed** (5 tests × 2 browser projects)           |
| 7   | `pnpm audit`, `pnpm audit --prod`                                    | no known vulnerabilities                               |
| 8   | Frozen install on Node 22.23.5 (`919542f`, same lockfile and config) | `ERR_PNPM_UNSUPPORTED_ENGINE`                          |
| 9   | `git status` afterwards                                              | clean                                                  |

Also verified during the remediation: the security and redaction probes (before/after table
above), CORS and header behaviour (`security-baseline.test.ts`), runtime HSTS against the built
web app, and every mutation listed above.

### CI

| Run                 | Commit    | Conclusion                                                                                                                |
| ------------------- | --------- | ------------------------------------------------------------------------------------------------------------------------- |
| #10 (`45950197753`) | `919542f` | **failure** in Typecheck: a latent race between the web typecheck and the web build (see `c917c43`). Recorded, not hidden |
| #11 (`45950544931`) | `c917c43` | **success**: all 14 steps passed, including typecheck, tests (incl. the runtime-HSTS startup test), arch and e2e          |

### What closure does not mean

Closure does not resolve G-03 – G-13 or any residual in the findings register. It does not
certify complete redaction (pattern-based; limits in the security baseline §1) or any tenant
isolation (none exists yet; it is the Phase 2 gate, D-022). Phase 2 is authorized by the owner,
conditional on this gate; it starts with the G-03 – G-08 entry decisions.

## Phase 2 — Tenant & identity: progress ledger

**Authorization:** owner, 2026-11-27, conditional on the Phase 1 gate (satisfied). Plan:
[`architecture/phase-2-plan.md`](architecture/phase-2-plan.md). Decisions: D-024 – D-031.
**Status: CLOSED 2026-11-28 (PASS WITH CONDITIONS)** — see "Phase 2 formal closure". (Earlier status, kept as history: in progress; M2.0 – M2.6 done.)

| Milestone                                | Status                                                   | Commit / evidence                                                                                                                                                                                                                                                                           |
| ---------------------------------------- | -------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| M2.0 Entry decisions and plan            | done                                                     | `aa7edec`; spike evidence in `architecture/spikes/`                                                                                                                                                                                                                                         |
| M2.1 Database foundation and isolation   | done; CI verified                                        | `eaee6e6`, CI #13 (`45952082792`) success: Kysely/pg, migrations, RLS + FORCE, `withTenant()`, startup role check, `pnpm test:db` in CI                                                                                                                                                     |
| M2.2 Tenant resolution and context       | done; CI verified                                        | `53b79c9`, CI #14 (`45952364343`) success: slug contract, `app.resolve_active_tenant`, `GET /public/tenants/:slug`; 13 real-PostgreSQL tests                                                                                                                                                |
| M2.3 Identity and authorization boundary | done; CI verified                                        | `e5933cc`, CI #15 (`45952916611`) success: jose verifier (RS256/ES256 only, iss/aud/exp/nbf/iat), separate owner/operator trust domains, operator MFA, `app.find_account` (no auto-creation), owner access only via an active membership read under RLS; 15 real-PostgreSQL + 11 unit tests |
| M2.4 Provisioning and lifecycle          | done; CI verified (#17 `45954074412`, `c82524b`)         | see "M2.4 verification": operator-only audited SECURITY DEFINER provisioning and compare-and-set lifecycle; separate operator credential; 32 real-PostgreSQL tests                                                                                                                          |
| M2.5 Abuse controls                      | done; CI verified (#18 `45954511923`, `7933042`)         | see "M2.5 verification": in-process fixed-window limits before authentication, bounded fail-closed key table; instance-local only (D-031)                                                                                                                                                   |
| M2.6 Web BFF session                     | done; CI verified (#19 `45954924558`, #20 `46008869486`) | D-032 (ZITADEL, conditional), D-033; API operator MFA proof `3b54808`; web BFF login: see "M2.6 verification"                                                                                                                                                                               |

### M2.1 verification (local, Node 24.22.3, PostgreSQL 16.15 loopback cluster, scram-sha-256)

| Command                                                           | Result                                                                                                                                             |
| ----------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm format:check`, `lint`, `typecheck`, `test`, `arch`, `build` | exit 0                                                                                                                                             |
| `pnpm test:db`                                                    | **31 passed**: migrations, RLS catalog, role safety, isolation, fail-closed, pool reuse, 200-way concurrency, source scan, built-API startup check |
| `pnpm test:e2e` (migrated e2e DB)                                 | **10 passed**                                                                                                                                      |

Mutations (each reverted; all caught): dropping `FORCE` on `memberships` (catalog test);
`WITH CHECK (true)` on `memberships` (policy test); session-level `set_config(..., false)` in
`withTenant()` (3 tests: the leak was observed — 2 rows of another tenant's data on a reused
connection); no `TEST_DATABASE_ADMIN_URL` (suite fails with a clear message, exit 1).

### M2.2 verification (local)

`format:check`, `lint`, `typecheck`, `test` (266 passed), `arch` (101 modules, 201 deps),
`build`, `test:db` (**44 passed**) — all exit 0. Mutations caught: removing the `status = 'active'`
filter (3 tests: suspended/retired visible); removing the pinned `search_path` (1 test).

### M2.3 verification (local)

All gates exit 0: `test` 283 passed, `test:db` **59 passed**, e2e 10 passed, `pnpm audit --prod`
clean (jose 6.2.18, MIT). Mutations caught: guard accepting any verified token without an account
(2 tests); owner access without the membership check (2 tests: another owner's tenant and a
revoked membership reachable); operator MFA requirement removed (1 test). Identity-provider
**vendor still undecided** (D-025): verification uses local test issuers with real ES256/RS256
signatures.

### M2.4 verification (local)

All gates exit 0: `test` 286 passed, `test:db` **91 passed**, e2e 10 passed. Covered: atomic
provisioning (tenant + owner account + membership + audit), account reuse, taken slug (409, no
audit), owner identity bound to an operator (409, nothing created), 6 invalid bodies (400 before
the database), 4 unauthorized callers (401, nothing changed), suspend → public and owner 404,
reactivate → restored, stale expected status (409), 4 invalid transitions (422), retirement
terminal, unknown tenant (404), **10 concurrent suspensions: exactly one 200, nine 409, one audit
row**, attempt/outcome log lines outside the transaction, 503 without the operator credential,
role separation (runtime cannot execute operator functions; operator cannot touch tables), built
API refuses an owner-role operator connection.

Mutations caught: no compare-and-set (3 tests), operator function granted to the runtime role
(1), no audit insert on status change (3), no attempt log (1; a first attempt at this mutation
did not apply because the code had been reformatted, and was redone).

### M2.5 verification (local)

All gates exit 0: `test` 293 passed, `test:db` **97 passed**, e2e 10 passed. Covered: window
limit and Retry-After, window reset, key independence, fail-closed capacity with bounded memory
under a 50,000-key flood, eviction; over HTTP: 429 envelope with Retry-After and security
headers, invalid slugs consume budget, failed authentication consumes budget, groups
independent, no client address in logs. Mutations caught: authentication guard ordered before the
rate limiter (2 tests); capacity failing open (2 tests; the first attempt did not apply because of
formatting and was redone). The M2.4 lifecycle suite now configures generous limits explicitly,
because its 10-way concurrency test exceeded the new operator default (429s observed).

### M2.6 (part 1) — vendor verification and API operator MFA proof (local)

Vendor facts: [`architecture/spikes/zitadel-cloud-verification.md`](architecture/spikes/zitadel-cloud-verification.md)
(official docs source on GitHub; zitadel.com itself was unreachable from the environment; commercial
items UNCONFIRMED). Key finding: ZITADEL carries `amr` only in ID tokens, so the API now requires,
for operators, the access token plus the ID token as `X-Authentication-Proof` (same issuer and
subject, `amr` contains `mfa`, recent `auth_time`) — D-033. All gates exit 0: `test` 299, `test:db`
**105**. Mutation caught: dropping the same-subject check (1 test).

### M2.6 (part 2) — web BFF login (local)

`apps/web/src/auth/`: owner and operator login with the authorization-code flow, PKCE (S256),
`state` and `nonce` (via `openid-client` 6.9.0), sealed login-transaction and session cookies
(JWE A256GCM, `__Host-`, HttpOnly, Secure, SameSite=Lax), redirect URIs built only from
`WEB_PUBLIC_ORIGIN`, operator `amr: mfa` + `max_age`, absolute session caps (owner 8 h, operator 1 h),
POST-only logout with an `Origin` check and RP-initiated end-session, 503 on provider outage,
HTTPS-only (no plain-http path). All gates exit 0: `test` 331 (web 41), `test:db` 105, e2e 10,
`pnpm audit --prod` clean.

Tests run against a strict local OIDC provider over real TLS (throwaway certificate per run):
code flow, PKCE verified by the provider, host-header spoofing, tampered/missing state, forged code,
provider error, nonce replay, missing login cookie (login CSRF), expired transaction, cross-kind
transaction, code reuse, cookie purpose confusion and tampering, session expiry and cap, operator
without MFA, stale operator authentication, ID-token proof header, logout GET/foreign/missing
origin, end-session redirect, provider outage, plain-http issuer refused.

Mutations caught: operator MFA check removed (1), logout Origin check removed (1), nonce removed
(6, re-run over TLS). Not tested: a real ZITADEL instance (no account; D-032 conditions), and a
browser-level login (Playwright) — the handlers are exercised directly with real HTTP.

## Phase 2 exit-gate assessment (2026-11-27) — SUPERSEDED

**Superseded by the remediation exit-gate matrix** in
[`audit/phase-2-remediation-report.md`](audit/phase-2-remediation-report.md) §23. The
independent audit (verdict FAIL) showed that this assessment was incomplete: it measured the plan,
not Doc 05 §13, and missed the **owner account lifecycle** criterion (E-01). It is kept unchanged
below as history.

**Status at the time: exit-gate criteria MET in the repository and CI — awaiting owner acceptance and an
independent review. Phase 2 is NOT recorded as closed.** Production use of the identity provider
remains conditional (D-032).

| #   | Criterion (`architecture/phase-2-plan.md`)                                          | Evidence                                                                                                | Result |
| --- | ----------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- | ------ |
| 1   | M2.1 – M2.5 done with tests; M2.6 done or deferred                                  | Ledger above; commits `eaee6e6`, `53b79c9`, `e5933cc`, `c82524b`, `7933042`, `3b54808`, `1b124ba`       | met    |
| 2   | Negative isolation, authentication and authorization tests on real PostgreSQL in CI | `pnpm test:db` (105) in every CI run since #13                                                          | met    |
| 3   | Tenant lifecycle provision → active → suspended → reactivated (→ retired)           | `operator-tenants.db.test.ts`                                                                           | met    |
| 4   | Every tenant-owned table passes the RLS catalog test                                | `database.db.test.ts` catalog tests                                                                     | met    |
| 5   | Full gates and CI green on the gate commit; governance updated                      | CI #20 (`46008869486`) on `1b124ba`: **success**, all steps; DECISIONS D-024 – D-033; GAPS; this ledger | met    |
| —   | D-022: tenant model and authentication boundary verified                            | Items 2 – 4 plus `identity.db.test.ts` (owner/operator separation, MFA proof)                           | met    |

**Not verified (must be done before production, not blockers for the Phase 2 code gate):**

- Against a **real ZITADEL instance** (no account/contract exists): discovery, real `amr`/`auth_time`
  values, JWT access-token setting, audience scope, key rotation, end-session and redirect rules.
- **Browser-level** login (Playwright through a real provider); the handlers are tested directly
  over real HTTP/TLS.
- The D-032 contractual conditions (EU-only processing, sub-processors, plan/MFA, pricing, SLA,
  retention, key rotation, rate limits, certifications).

**Residual risks carried forward:** instance-local rate limits and untrusted `X-Forwarded-For`
(D-031); stateless sessions — a stolen cookie is valid until expiry, account revocation at the
provider takes effect at token expiry (D-033); in-database audit rows roll back with failed
transactions, so the shipped log is the trail of record and log shipping does not exist yet
(G-32); earlier LOW/INFO residuals (G-41).

## Phase 2 audit remediation (2026-11-27)

**Status at the time: remediation complete — closure candidate.** Superseded by "Phase 2 formal
closure" below (2026-11-28).

- **Authorization:** owner message "Phase 2 Audit Remediation — Owner Authorization &
  Controlled Engineering Execution".
- **Report** (register, exit-gate matrix, review, verdict):
  [`audit/phase-2-remediation-report.md`](audit/phase-2-remediation-report.md).
- **Decisions:** D-034 – D-038. D-033 superseded.

| Commit    | Content                                              | CI                                                                       |
| --------- | ---------------------------------------------------- | ------------------------------------------------------------------------ |
| `12fc987` | API and database remediation                         | (pushed with `bd5accb`)                                                  |
| `2c759bf` | Web BFF, login abuse controls, browser e2e           | (pushed with `bd5accb`)                                                  |
| `bd5accb` | Deterministic test ports                             | #22 failure (test assumption about the CI superuser, fixed in `8184813`) |
| `8184813` | CI and mutation test fixes                           | #23 `46061170703` **success** (12 e2e incl. browser login)               |
| `390060a` | Tenant cache/job boundary; D-034 – D-038             | #24 `46061587150` **success**                                            |
| `88ef7b7` | Report, register, ledgers                            | #25 `46061906947` **success**                                            |
| `c5ece6d` | Fixes from the independent review (R2-02 and others) | #26 `46063450813` **success**                                            |

### Final verification (clean clone of `c5ece6d`, Node 24.22.3, PostgreSQL 16.15)

| Command                            | Result                                                         |
| ---------------------------------- | -------------------------------------------------------------- |
| `pnpm install --frozen-lockfile`   | ok                                                             |
| `pnpm format:check`                | pass                                                           |
| `pnpm lint`                        | pass (0 warnings)                                              |
| `pnpm typecheck`                   | pass                                                           |
| `pnpm test`                        | 393 passed (contracts 31, web 54, api 215, tests 93)           |
| `pnpm arch`                        | 0 violations (153 modules, 430 dependencies)                   |
| `pnpm build`                       | pass                                                           |
| `pnpm test:db`                     | 167 passed (real PostgreSQL)                                   |
| `pnpm test:e2e`                    | 12 passed (incl. browser login on desktop and mobile Chromium) |
| `pnpm audit` / `pnpm audit --prod` | no known vulnerabilities                                       |
| Specification PDFs                 | unchanged since `4656ab3` (`git diff` empty)                   |
| Audit report copy                  | SHA-256 `5a9102f8…2651`, unchanged                             |

**Mutation checks:** 17 run. 16 caught; M-15 is equivalent (report §17).

**Independent review:** PASS WITH CONDITIONS. Its two Phase 2 blockers, R2-02 and R2-17, are
resolved (report §24).

**Proposed verdict:** **PASS WITH CONDITIONS.** Awaiting the owner's acceptance of residual
risks R-01 – R-08. Pre-production blockers PP-01 – PP-11 stay open.

## Phase 2 formal closure (2026-11-28)

**Phase 2 — Tenant & identity is CLOSED. Verdict: PASS WITH CONDITIONS.**

**Authority:** owner message "Phase 2 — Owner Acceptance and Final Closure Instructions"
(2026-11-28): remediation accepted, subject to a final gate on the exact commit `8016cc8`. The
gate passed. Decision: [D-039](DECISIONS.md#d-039). Full record:
[`audit/phase-2-remediation-report.md`](audit/phase-2-remediation-report.md) §26.

### Closure gate (exact commit `8016cc88206b7be402179d8eb90fa7b0a3a6df9b`)

- **Identity:**
  - `git rev-parse HEAD` = `origin/claude/phase-1-audit-closure-x347eo` = `8016cc8…6df9b`;
  - branch `claude/phase-1-audit-closure-x347eo`;
  - working tree clean.
- **CI:** run #27 `46063746175` (job `140723968012`), `head_sha` = `8016cc8…6df9b`:
  **success**. Every step succeeded; the report upload was skipped because nothing failed.
- **Clean room:** fresh clone checked out at `8016cc8`, Node 24.22.3, new throwaway PostgreSQL
  16.15 cluster.

| Command                          | Result                                                                     |
| -------------------------------- | -------------------------------------------------------------------------- |
| `pnpm install --frozen-lockfile` | ok                                                                         |
| `pnpm format:check`              | pass                                                                       |
| `pnpm lint`                      | pass (0 warnings)                                                          |
| `pnpm typecheck`                 | pass                                                                       |
| `pnpm test`                      | 393 passed (contracts 31, web 54, api 215, tests 93)                       |
| `pnpm arch`                      | 0 violations (153 modules, 430 dependencies)                               |
| `pnpm build`                     | pass                                                                       |
| `pnpm test:db`                   | 167 passed                                                                 |
| `pnpm test:e2e`                  | 12 passed (incl. browser login and logout, desktop and mobile Chromium)    |
| `pnpm audit` / `--prod`          | no known vulnerabilities                                                   |
| Specification PDFs               | `git diff 4656ab3 8016cc8 -- docs/specifications` empty                    |
| Preserved audit report           | SHA-256 `5a9102f86d48dc3328f9e435f95b8d6e49869ad2cb485cb9867f8c9557232651` |

Parent-commit CI (#23 – #26) is history and is **not** relied on for this gate.

### Owner decisions recorded (D-039)

- **R-01 – R-08 accepted** for Phase 2 closure only, each with its pre-production blocker
  (report §21). This is not production approval.
- **Approved defaults** (unchanged in code):

  | Setting                             | Value              |
  | ----------------------------------- | ------------------ |
  | Owner idle session timeout          | 30 min             |
  | Operator idle session timeout       | 15 min             |
  | Web login per-client limit          | 30 requests/min    |
  | Web login global limit              | 1,200 requests/min |
  | Identity-provider token-request cap | 600 requests/min   |
  | Maximum request body                | 32 KB              |

### Carried forward (open)

- **Pre-production blockers PP-01 – PP-11** (report §22). None is resolved or waived.
- **Owner invitation flow:** not implemented; its design is unapproved (SEQ-1); it belongs to its
  designated future phase (G-48).
- **Operator-account provisioning:** PP-09 (G-47). No procedure has been invented or approved; it
  needs a separate review.
- **External human or third-party security review:** required before production (PP-10, G-49).

### What closure does not mean

It does not mean production readiness, deployment approval, or authorization to start Phase 3.
Phase 3 needs the owner's explicit authorization.

## Phase 3 closure candidate (2026-11-28)

_Status at the time: closure candidate. Superseded by "Phase 3 formal closure" below (D-042)._

**Phase 3 — Customer platform foundation is a closure candidate. It is not closed:** closure
needs the owner's acceptance. Production, merge, deployment and release are not authorized.
PP-01 – PP-11 stay open.

Authority: D-040 and the owner's Phase 3.6 execution prompt and specification. Full report:
[`audit/phase-3-report.md`](audit/phase-3-report.md). Decisions: [D-041](DECISIONS.md#d-041),
including open owner decisions OD-1 and OD-2.

**Candidate:** `a9e27a28ac76738b7734c5ca82d5ee9b32c9c190`; later commits are documentation only.

- **CI:** run #39 `46115524597` on the exact commit: **success**: every step succeeded (e2e step 06:14:09–06:15:14 UTC); the report upload was skipped because nothing failed.
- **Clean room:** a fresh clone of `a9e27a2`, Node 24.22.3, a new PostgreSQL 16.15 cluster.

  | Command                        | Result                               |
  | ------------------------------ | ------------------------------------ |
  | install                        | ok (frozen lockfile)                 |
  | format, lint, typecheck, build | pass                                 |
  | `pnpm test`                    | 566 passed                           |
  | `pnpm arch`                    | 0 violations                         |
  | `pnpm test:db`                 | 167 passed                           |
  | `pnpm test:e2e`                | 216 passed (desktop, mobile, tablet) |
  | `pnpm audit --prod`            | no known vulnerabilities             |
  | Specification PDFs             | unchanged                            |

- **Accessibility:** axe WCAG 2.2 AA found zero violations, including the error state.
- **Screenshots:** 48 captured and inspected; committed in `audit/phase-3-screenshots/`.
- **Review:** the separate-context review (an AI subagent, not human) gave **PASS WITH
  CONDITIONS**. Every finding has a disposition.
- **Earlier candidate:** `670fa20` had no exact-commit CI (#37 cancelled by my push), and #38
  failed on a flaky test, since fixed. See report §6a.
- **For the owner:**
  - decide OD-1 and OD-2 (D-041);
  - accept D-041 and the "Porcelain" preset;
  - accept the closure candidate.

## Phase 3 formal closure (2026-11-28)

**Phase 3 — Customer Platform Foundation is CLOSED**, accepted by the owner
([D-042](DECISIONS.md#d-042)).

- **Code commit:** `a9e27a2`. CI #39 `46115524597` succeeded on that exact commit, and a fresh
  clone with a new PostgreSQL cluster passed every gate (report §6).
- **Closure documentation:** `d3a3a58`. CI #40 `46115930966` succeeded.
- **OD-1 decided:** proxy hops of 0 are forbidden in staging and production. It is implemented
  by the governance step that follows this closure; the deployment topology is still unverified
  (G-53).
- **OD-2 decided:** a temporary residual; remediation to 429 stays tracked (G-54).
- **Residuals preserved:** G-50 – G-57 and PP-01 – PP-11. None is resolved or waived.
- **Not authorized:** merge, deployment, release, provisioning and Phase 5.

## Phase 4 — Menu domain: progress ledger

| Milestone | Scope                                                           | Commit / CI                                                               | Status                                    |
| --------- | --------------------------------------------------------------- | ------------------------------------------------------------------------- | ----------------------------------------- |
| M4.0      | Reconnaissance and source reconciliation                        | —                                                                         | accepted                                  |
| D-420     | Governance and configuration step                               | `7a95dac`, CI #41                                                         | accepted                                  |
| Records   | Governance reconciliation (D-043, D-044, plan)                  | `a666081`, CI #42                                                         | done                                      |
| M4.1      | Contracts (`packages/contracts/src/menu.ts`)                    | `032a0ed` CI #43; `eb993f4` CI #44                                        | accepted (closure: `eb993f4`)             |
| M4.2      | Migration 0008, RLS, grants, catalog, schema tests              | `fa25238`, CI #45                                                         | accepted                                  |
| M4.3      | Menu services, transactional operations, migration 0009         | `23ed521`, CI #46 (attempt 2; attempt-1 flake fixed in `f59f53c`, CI #47) | accepted                                  |
| M4.4      | Owner API, contract document, D-430 rule                        | `584d00f` CI #48; follow-up `f8e9c99` CI #49                              | accepted (`584d00f`, named by the owner)  |
| M4.5      | Adversarial verification (verification only; no product change) | `baec68a`, CI #50                                                         | complete; basis of the M4.6 authorization |
| M4.6      | Formal closure and reconciliation (documentation only)          | this change (CI reported at the gate)                                     | Phase 4 CLOSED; awaiting owner review     |

**M4.2 implementation ledger** (details: [phase-4-plan §10c](architecture/phase-4-plan.md)):

| Requirement                                         | Code paths                                                       | Tests                                                      | Status      |
| --------------------------------------------------- | ---------------------------------------------------------------- | ---------------------------------------------------------- | ----------- |
| Menu tables with forced RLS, policies and backstops | `apps/api/migrations/0008_menu_domain.sql`                       | `menu-schema.db.test.ts`; `catalog.db.test.ts`             | implemented |
| Composite tenant-safe foreign keys                  | `0008_menu_domain.sql`                                           | `menu-schema.db.test.ts` (composite foreign keys)          | implemented |
| CHECK constraints for the §5 limits and invariants  | `0008_menu_domain.sql`                                           | `menu-schema.db.test.ts` (CHECK constraints, money)        | implemented |
| Category depth and same-menu rule                   | `0008_menu_domain.sql` (`menu_categories_parent_fk`)             | `menu-schema.db.test.ts` (categories)                      | implemented |
| Append-only allergen history and activity           | `0008_menu_domain.sql` (triggers, revocations, policies)         | `menu-schema.db.test.ts` (allergen facts, append-only)     | implemented |
| Runtime grants and startup allowlist                | `0008_menu_domain.sql`; `infrastructure/database/role-policy.ts` | `menu-schema.db.test.ts` (grants); `role-check.db.test.ts` | implemented |
| Catalog verification of the new objects             | `infrastructure/database/catalog.db.test.ts`                     | catalog (security catalog; menu-domain adversarial)        | implemented |

**M4.2 local verification** (this session, on the M4.2 commit's tree):

| Gate                | Result                                        |
| ------------------- | --------------------------------------------- |
| `pnpm format:check` | pass                                          |
| `pnpm lint`         | pass (zero warnings)                          |
| `pnpm typecheck`    | pass                                          |
| `pnpm test`         | 596 passed (59 + 229 + 215 + 93)              |
| `pnpm test:db`      | 292 passed (was 167; +119 schema, +6 catalog) |
| `pnpm arch`         | 0 violations (205 modules)                    |
| `pnpm build`        | pass                                          |
| `pnpm test:e2e`     | 216 passed                                    |
| Specification PDFs  | unchanged                                     |

**M4.3 implementation ledger** (details: [phase-4-plan §10d](architecture/phase-4-plan.md)):

| Requirement                                                 | Code paths                                                             | Tests                                                    | Status      |
| ----------------------------------------------------------- | ---------------------------------------------------------------------- | -------------------------------------------------------- | ----------- |
| Menu, category, item, group, option and allergen operations | `apps/api/src/modules/menu/menu.service.ts`                            | `menu.service.db.test.ts`                                | implemented |
| Transaction sequence and locking convention                 | `apps/api/src/modules/menu/menu-transaction.ts`                        | `menu.service.db.test.ts`; `menu-concurrency.db.test.ts` | implemented |
| G-409 revocation and tenant-status race                     | `apps/api/migrations/0009_menu_concurrency.sql`; `menu-transaction.ts` | `menu-concurrency.db.test.ts`; catalog                   | implemented |
| G-409 currency race                                         | `0009_menu_concurrency.sql` (isolation guard); 0008 triggers           | `menu-concurrency.db.test.ts`                            | implemented |
| G-410 invariants and caps                                   | `menu.service.ts`; `menu-caps.ts`                                      | `menu.service.db.test.ts`; `menu-concurrency.db.test.ts` | implemented |
| Error kinds and database mapping (contract amendment)       | `packages/contracts/src/menu.ts`; `menu-errors.ts`                     | `menu.test.ts`; `menu-errors.test.ts`                    | implemented |

**M4.3 local verification** (this session, on the M4.3 commit's tree):

| Gate                | Result                                                          |
| ------------------- | --------------------------------------------------------------- |
| `pnpm format:check` | pass                                                            |
| `pnpm lint`         | pass (zero warnings)                                            |
| `pnpm typecheck`    | pass                                                            |
| `pnpm test`         | 619 passed (60 + 229 + 237 + 93)                                |
| `pnpm test:db`      | 352 passed (was 292; +41 service, +16 concurrency, +3 for 0009) |
| `pnpm arch`         | 0 violations (214 modules)                                      |
| `pnpm build`        | pass                                                            |
| `pnpm test:e2e`     | 216 passed                                                      |
| Mutation checks     | 11 of 11 caught (plan §10d)                                     |
| Specification PDFs  | unchanged                                                       |

**M4.4 implementation ledger** (details: [phase-4-plan §10e](architecture/phase-4-plan.md),
contract: [menu-owner-api.md](architecture/menu-owner-api.md)):

| Requirement                             | Code paths                                                         | Tests                                      | Status      |
| --------------------------------------- | ------------------------------------------------------------------ | ------------------------------------------ | ----------- |
| Owner API routes (33) over MenuService  | `apps/api/src/modules/menu/menu-owner.controller.ts`               | `menu-owner-api.db.test.ts`                | implemented |
| Registration by the composition root    | `apps/api/src/create-app.ts`; `menu.module.ts`                     | `menu-owner-api.db.test.ts` (registration) | implemented |
| Authentication and tenant authorization | OwnerGuard (Phase 2); MenuService (M4.3)                           | `menu-owner-api.db.test.ts`                | implemented |
| Response serialization and locales      | `menu-owner.controller.ts`                                         | `menu-owner-api.db.test.ts` (reads)        | implemented |
| Error mapping                           | `menu-owner.controller.ts`; `all-exceptions.filter.ts` (unchanged) | `menu-owner-api.db.test.ts` (errors)       | implemented |
| D-430 module rule                       | `tests/architecture/dependency-cruiser.config.cjs`; fixtures       | `tests/architecture/boundaries.test.ts`    | implemented |

**M4.4 local verification** (this session, on the M4.4 commit's tree):

| Gate                | Result                                                                                                                                                     |
| ------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm format:check` | pass                                                                                                                                                       |
| `pnpm lint`         | pass (zero warnings)                                                                                                                                       |
| `pnpm typecheck`    | pass                                                                                                                                                       |
| `pnpm test`         | 622 passed (60 + 229 + 237 + 96)                                                                                                                           |
| `pnpm test:db`      | 445 passed (was 352; +93 owner API)                                                                                                                        |
| `pnpm arch`         | 0 violations (216 modules); D-430 real-tree probe caught                                                                                                   |
| `pnpm build`        | pass                                                                                                                                                       |
| `pnpm test:e2e`     | 216 passed                                                                                                                                                 |
| Mutation checks     | 7 of 8 caught at M4.4. The survivor was **not** equivalent: a GET-body identity test was missing. The follow-up test now detects it (plan §10e correction) |
| Specification PDFs  | unchanged                                                                                                                                                  |

**M4.5 adversarial verification** (report:
[`audit/phase-4-m4.5-verification.md`](audit/phase-4-m4.5-verification.md)):

- **Baseline:** `f8e9c99`. Verification only; temporary tests, mutations and probes were all removed.
- **Findings:** none critical, high or medium.
  - **F-01 (low):** test gap for allergen-confirmer provenance with a revoked member; mutant K9 survived the committed
    suites. Optional test-only follow-up.
  - **F-02 – F-04:** informational.
- **Mutations:** 9; 8 detected by the committed suites, 1 (K9) only by a temporary scenario.
- **Gates on the clean tree:** format, lint, typecheck and build pass; unit tests 622; `test:db` 446; arch 0 violations;
  e2e 216.
- **Not started:** M4.6.

## Phase 4 formal closure (M4.6, 2026-11-29)

**Phase 4 — Menu domain is CLOSED**, recorded under the owner's M4.6 authorization
([closure report](audit/phase-4-closure-report.md)).

- **Delivered:** M4.1 contracts; M4.2 schema and security (0008); M4.3 domain and concurrency (0009); M4.4 owner API (33
  routes, D-430) and its GET-body regression follow-up; M4.5 adversarial verification.
- **CI:** every milestone commit has a successful CI run on its exact SHA (#41 – #50). Code baseline `f8e9c99`.
- **Findings:** F-01 is an accepted residual test gap (low; optional test-only follow-up). F-02 – F-04 are informational.
  None is critical, high or medium.
- **Open:**
  - G-401, G-402, G-403, G-404, G-406, G-407 (accepted design);
  - **G-411** (owner decision on menu reorder and item availability routes);
  - G-14.
- **Not production-ready:** PP-01 – PP-11 stay open. There is no independent review (PP-10).
- **Not authorized:** Phase 8a (next under D-044), Phase 5, merge, deployment, release and provisioning.

## Phase 8a — Publishing core: progress ledger

| Milestone | Scope                                                                                                                      | Commit / CI                                              | Status                           |
| --------- | -------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------- | -------------------------------- |
| 8a.0      | Read-only preflight (findings C-1 – C-9)                                                                                   | —                                                        | decided by the owner (D-045)     |
| 8a.1      | Contracts and validation policy (no persistence, no routes)                                                                | `f78c085`, CI #52                                        | implemented; reviewed (G-413)    |
| 8a.1-R    | G-413 review amendments and verification                                                                                   | `eb486cd`, CI #53                                        | implemented; accepted            |
| 8a.2.0    | Persistence design and schema preflight (read-only)                                                                        | —                                                        | decided by the owner (D-046)     |
| 8a.2.1    | Publication persistence schema (migration 0010)                                                                            | `54002b1`, CI #54                                        | implemented; accepted            |
| 8a.2.2    | Coherent reader and validation service (read only)                                                                         | `fb06351`, CI #55                                        | implemented; accepted            |
| 8a.2.3    | Atomic publishing transaction (D-047 order)                                                                                | `7d1ee18`, CI #56                                        | implemented; accepted            |
| 8a.2.4    | Internal adversarial verification of 8a.2 (checkpoint)                                                                     | this change                                              | passed (no critical/high/medium) |
| 8a.3      | Owner publication routes and public menu (D-048)                                                                           | `2128589` (CI #57 failed, test-only), `d604a32` (CI #58) | accepted (Phase 8a complete)     |
| Post-8a   | Review follow-up (D-049: D-048 approved, `mediaRef` excluded, G-416 closed, R-1 fixed, R-2 measured, G-414/G-412 accepted) | this change (CI reported at the gate)                    | done; awaiting review            |
| Phase 5   | Customer experience                                                                                                        | Run 1: see "Phase 5 Run 1" below                         | **not authorized**               |

**Post-8a review follow-up verification** (this session; details:
[verification report §7](audit/phase-8a-verification-report.md); decisions: D-049):

| Gate                | Result                                                                                |
| ------------------- | ------------------------------------------------------------------------------------- |
| `pnpm format:check` | pass                                                                                  |
| `pnpm lint`         | pass (zero warnings)                                                                  |
| `pnpm typecheck`    | pass                                                                                  |
| `pnpm test`         | 711 passed (82 + 229 + 304 + 96)                                                      |
| `pnpm test:db`      | 598 passed (was 585; +3 G-416, +7 follow-up, +2 R-2 measurement, +1 audit robustness) |
| `pnpm arch`         | 0 violations                                                                          |
| `pnpm build`        | pass                                                                                  |
| `pnpm test:e2e`     | 216 passed                                                                            |
| Mutation checks     | T17 caught (G-416); "no retry" caught (R-1); "`mediaRef` restored" caught (D-048.3)   |
| Specification PDFs  | unchanged                                                                             |

- **Gaps:** G-416 and G-417 (R-1) closed; G-414 accepted residual; G-412 accepted.
- **Open:** G-418 (R-2), G-401, G-402, G-404, G-406, G-411, G-415 and PP-01 – PP-11.
- **Not production-ready.**

**Phase 8a completion verification** (this session, on the final 8a tree; details:
[verification report](audit/phase-8a-verification-report.md)):

| Gate                | Result                                                                                |
| ------------------- | ------------------------------------------------------------------------------------- |
| `pnpm format:check` | pass                                                                                  |
| `pnpm lint`         | pass (zero warnings)                                                                  |
| `pnpm typecheck`    | pass                                                                                  |
| `pnpm test`         | 710 passed (82 + 229 + 303 + 96)                                                      |
| `pnpm test:db`      | 585 passed (was 559; +9 verification, +17 publication HTTP API)                       |
| `pnpm arch`         | 0 violations                                                                          |
| `pnpm build`        | pass                                                                                  |
| `pnpm test:e2e`     | 216 passed                                                                            |
| Mutation checks     | 13 of 13 new mutants caught (2 lock, 11 routes / projection / public read)            |
| Full size           | 5,000 items and a 4.06 MB / 31,500-fact publication within the 10 s timeout (≤ 1.9 s) |
| Specification PDFs  | unchanged                                                                             |

- **Open:** G-401 (no customer allergen display; gated), G-402, G-404, G-406, G-411 (deferred),
  G-412, G-414 (residual, detectable), G-415, G-416 and PP-01 – PP-11.
- **Not production-ready.**
- **Not authorized:** Phase 5, merge, deployment, release and provisioning.

**8a.2.3 local verification** (this session, on the 8a.2.3 tree; details:
[policy §11](architecture/phase-8a-publication-policy.md), decisions: D-047):

| Gate                | Result                                                                                                                       |
| ------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| `pnpm format:check` | pass                                                                                                                         |
| `pnpm lint`         | pass (zero warnings)                                                                                                         |
| `pnpm typecheck`    | pass                                                                                                                         |
| `pnpm test`         | 704 passed (unchanged)                                                                                                       |
| `pnpm test:db`      | 559 passed (was 532; +27 publishing transaction)                                                                             |
| `pnpm arch`         | 0 violations                                                                                                                 |
| `pnpm build`        | pass                                                                                                                         |
| `pnpm test:e2e`     | 216 passed                                                                                                                   |
| Mutation checks     | 16 of 17 caught; 1 equivalent under the single-active-owner membership model (the publication actor taken from "any member") |
| Specification PDFs  | unchanged                                                                                                                    |

**8a.2.2 local verification** (this session, on the 8a.2.2 tree; details:
[policy §10](architecture/phase-8a-publication-policy.md)):

| Gate                | Result                                                                                                             |
| ------------------- | ------------------------------------------------------------------------------------------------------------------ |
| `pnpm format:check` | pass                                                                                                               |
| `pnpm lint`         | pass (zero warnings)                                                                                               |
| `pnpm typecheck`    | pass                                                                                                               |
| `pnpm test`         | 704 passed (79 + 229 + 300 + 96; +10 provenance derivation)                                                        |
| `pnpm test:db`      | 532 passed (was 512; +20 reader and validation service)                                                            |
| `pnpm arch`         | 0 violations                                                                                                       |
| `pnpm build`        | pass                                                                                                               |
| `pnpm test:e2e`     | 216 passed                                                                                                         |
| Mutation checks     | 26 of 28 caught; 2 equivalent under forced RLS (the reader's explicit `tenant_id` joins, kept as defence in depth) |
| Specification PDFs  | unchanged                                                                                                          |

**8a.2.1 local verification** (this session, on the 8a.2.1 tree; details:
[policy §9](architecture/phase-8a-publication-policy.md), decisions: D-046):

| Gate                | Result                                                                                                                                                                            |
| ------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm format:check` | pass                                                                                                                                                                              |
| `pnpm lint`         | pass (zero warnings)                                                                                                                                                              |
| `pnpm typecheck`    | pass                                                                                                                                                                              |
| `pnpm test`         | 694 passed (unchanged)                                                                                                                                                            |
| `pnpm test:db`      | 512 passed (was 451; +61 publication schema)                                                                                                                                      |
| `pnpm arch`         | 0 violations                                                                                                                                                                      |
| `pnpm build`        | pass                                                                                                                                                                              |
| `pnpm test:e2e`     | 216 passed                                                                                                                                                                        |
| Mutation checks     | 29 of 30 schema mutants caught; 1 equivalent (the trigger function's `REVOKE … FROM PUBLIC`, already withheld by `app_owner`'s default privileges, which the catalog test checks) |
| Specification PDFs  | unchanged                                                                                                                                                                         |

**8a.1 implementation ledger** (details:
[phase-8a-publication-policy](architecture/phase-8a-publication-policy.md)):

| Requirement                                                          | Code paths                                                                              | Tests                                     | Status      |
| -------------------------------------------------------------------- | --------------------------------------------------------------------------------------- | ----------------------------------------- | ----------- |
| Publication, validation and snapshot contracts (P-2, P-3, P-9, P-13) | `packages/contracts/src/publication.ts`                                                 | `publication.test.ts`                     | implemented |
| Levels and fixed finding codes (P-8)                                 | `publication.ts`                                                                        | `publication.test.ts`                     | implemented |
| Deterministic validator, bounded findings (P-4 – P-8)                | `apps/api/src/modules/menu/publication-policy.ts`                                       | `publication-policy.test.ts`              | implemented |
| Canonical serialization and fingerprint (P-9, P-12)                  | `publication-policy.ts`                                                                 | `publication-policy.test.ts`              | implemented |
| Item-count and UTF-8 byte limits (P-16)                              | `publication-policy.ts`; `PUBLICATION_LIMITS`                                           | `publication-policy.test.ts` (boundaries) | implemented |
| `menu.published` vocabulary amendment (P-17)                         | `packages/contracts/src/menu.ts`; `menu-transaction.ts` (excluded from `ActivityEntry`) | `menu.test.ts`                            | implemented |

**8a.1 local verification** (this session, on the 8a.1 tree):

| Gate                | Result                                                                                        |
| ------------------- | --------------------------------------------------------------------------------------------- |
| `pnpm format:check` | pass                                                                                          |
| `pnpm lint`         | pass (zero warnings)                                                                          |
| `pnpm typecheck`    | pass                                                                                          |
| `pnpm test`         | 675 passed (77 + 229 + 273 + 96; was 622: +17 contracts, +36 policy)                          |
| `pnpm test:db`      | 446 passed (unchanged)                                                                        |
| `pnpm arch`         | 0 violations (220 modules)                                                                    |
| `pnpm build`        | pass                                                                                          |
| `pnpm test:e2e`     | 216 passed                                                                                    |
| Mutation checks     | 33 of 33 caught (28 validator, 5 contract), after one known-answer fingerprint test was added |
| Specification PDFs  | unchanged                                                                                     |

**8a.1 G-413 review amendment** (details:
[policy §8](architecture/phase-8a-publication-policy.md); decisions: D-045):

| Item    | Change                                                                          | Tests                                                 |
| ------- | ------------------------------------------------------------------------------- | ----------------------------------------------------- |
| G-413.1 | Response-contract refinement (prefix counts, truncation, publishability, order) | `publication.test.ts`; `publication-policy.test.ts`   |
| G-413.2 | Evidence only; residual G-414                                                   | `publication-provenance.db.test.ts` (existing schema) |
| G-413.3 | Wording only (structural)                                                       | `publication-policy.test.ts`                          |
| G-413.4 | None (verified); residual G-415                                                 | `publication-policy.test.ts`                          |
| G-413.5 | New warning `empty_menu`                                                        | `publication.test.ts`; `publication-policy.test.ts`   |

**G-413 amendment local verification** (this session, on the amendment tree):

| Gate                | Result                                                                                                    |
| ------------------- | --------------------------------------------------------------------------------------------------------- |
| `pnpm format:check` | pass                                                                                                      |
| `pnpm lint`         | pass (zero warnings)                                                                                      |
| `pnpm typecheck`    | pass                                                                                                      |
| `pnpm test`         | 694 passed (79 + 229 + 290 + 96; was 675: +2 contracts, +17 policy)                                       |
| `pnpm test:db`      | 451 passed (was 446; +5 provenance evidence, existing schema)                                             |
| `pnpm arch`         | 0 violations (221 modules)                                                                                |
| `pnpm build`        | pass                                                                                                      |
| `pnpm test:e2e`     | 216 passed                                                                                                |
| Mutation checks     | 46 of 46 caught (34 validator, 7 new contract, 5 original contract); one redundant contract check removed |
| Specification PDFs  | unchanged (hashes match docs/README.md)                                                                   |

- **Open:** G-401 (legal gate; no customer display), G-402, G-404, G-406, G-411 (deferred),
  G-412 (limits final; interaction accepted), G-414, G-415 and PP-01 – PP-11. G-413 is
  reconciled into its sub-decisions (D-045).
- **Not production-ready.**
- **Not authorized:** 8a.2, Phase 5, merge, deployment, release and provisioning.

## Phase 5 Run 1 — Public customer experience foundation (2026-11-30)

Authorization and implementation choices: [D-050](DECISIONS.md#d-050) (choices proposed, for the
owner's review). Plan, scope line, states and test plan:
[`architecture/phase-5-run-1-plan.md`](architecture/phase-5-run-1-plan.md).

- **Baseline:** `93df732` (= origin), CI #60 success on that SHA; PDFs verified; G-401 open.
- **What changed:** web only, plus tests and test fixtures. No API, contract, schema, migration,
  privilege, RLS, rate-limit, cache, compression or timeout change. No new dependency.

| Requirement                                                         | Code paths                                                                                   | Tests                                                                                  | Status                |
| ------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- | --------------------- |
| Published menu fetched by the resolved canonical slug only          | `apps/web/src/public/menu-client.ts`, `public/server.ts`, `app/[tenant]/menu/page.tsx`       | `menu-client.test.ts`; DB `public-experience.db.test.ts`; e2e `public-menu.spec.ts`    | implemented; verified |
| Strict public contract on the web; fail closed (G-401, D-048)       | `menu-client.ts` (`publicMenuSchema`)                                                        | `menu-client.test.ts` (allergen, `mediaRef`, ids, sequence, fingerprint); e2e raw HTML | implemented; verified |
| Web-side field allowlist; source locale only (R1-C1, R1-C2)         | `customer/menu-view.ts`                                                                      | `menu-view.test.ts`; e2e field boundary                                                | implemented; verified |
| Menu rendering: landmarks, headings, `lang`, words not colour       | `customer/published-menu.tsx`                                                                | `menu-view.test.ts` (server rendering); e2e axe (en, hu), keyboard, responsive         | implemented; verified |
| Exact minor-unit prices (R1-C5)                                     | `i18n/format.ts` (`formatMinorPrice`)                                                        | `format.test.ts`, `menu-view.test.ts`                                                  | implemented; verified |
| States: not published, empty publication, error inside the shell    | `menu/page.tsx`, `menu/error.tsx`, `customer/error-state.tsx`; strings in `i18n/messages.ts` | e2e `public-menu.spec.ts`; DB suite                                                    | implemented; verified |
| Retry really re-asks the server (F-R1-01)                           | `app/error.tsx`, `menu/error.tsx` (`retry`)                                                  | e2e (one request per press; none automatic)                                            | fixed; verified       |
| Isolation, unknown, suspended, retired, integrity (API, both calls) | existing 8a.3 API (unchanged)                                                                | DB `public-experience.db.test.ts` (13)                                                 | verified              |
| Real published fixtures for e2e                                     | `apps/api/test/db/e2e-seed.ts`, `provision-cli.ts`; `tests/e2e/publish.setup.ts` (owner API) | e2e `seed` project                                                                     | implemented           |

**Run 1 verification** (this session, final tree):

| Gate                | Result                                                                                                                        |
| ------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| `pnpm format:check` | pass                                                                                                                          |
| `pnpm lint`         | pass (zero warnings)                                                                                                          |
| `pnpm typecheck`    | pass                                                                                                                          |
| `pnpm test`         | 761 passed (82 + 279 + 304 + 96; web +50)                                                                                     |
| `pnpm test:db`      | 611 passed (was 598; +13 Run 1 public experience)                                                                             |
| `pnpm arch`         | 0 violations                                                                                                                  |
| `pnpm build`        | pass                                                                                                                          |
| `pnpm test:e2e`     | 304 passed (was 216; +1 seed, +69 Run 1 menu tests, +18 axe on 3 new pages × 2 locales, over 3 projects)                      |
| Mutation checks     | web unit 20 of 21 caught (1 equivalent: float division of minor units, checked over the whole price range); page-level 6 of 6 |
| Manual              | keyboard walk and screenshots at 320, 390, 768 and 1280 px inspected (one alignment defect found and fixed)                   |
| Specification PDFs  | unchanged                                                                                                                     |

- **Gaps:** new G-419 (two calls per menu view against the unchanged budget), G-420 (Home intro
  copy, Run 2), G-421 (contract fields not rendered until Run 2). G-404 and G-415 notes updated.
- **Open:** G-401 (no allergen or dietary display), G-402, G-404, G-406, G-411, G-415, G-418,
  G-50 – G-57, PP-01 – PP-11 (PP-10 is not an independent review). G-414 accepted residual and
  G-412 accepted trade-off unchanged.
- **Not production-ready.** Run 2 and Run 3 not started.

## Phase 5 Run 2 — Complete customer menu experience (2026-11-30)

Authorization, D-050 disposition and choices: [D-051](DECISIONS.md#d-051) (choices proposed,
for the owner's review). Plan, data mapping and outcome:
[`architecture/phase-5-run-2-plan.md`](architecture/phase-5-run-2-plan.md).

- **Baseline:** `d338a55` (= origin), CI #61 success on that SHA; PDFs verified; G-401 open.
- **What changed:**
  - web: the menu view, rendering, section navigation, menu language choice and Home state;
  - tests and test fixtures.
  - No API, contract, schema, migration, privilege, RLS, rate-limit, cache, compression or
    timeout change. No new dependency.

| Requirement                                                 | Code paths                                                                           | Tests                                                                    | Status                |
| ----------------------------------------------------------- | ------------------------------------------------------------------------------------ | ------------------------------------------------------------------------ | --------------------- |
| Item content, prices, deltas, flags, groups, options (R2-1) | `customer/menu-view.ts`, `customer/published-menu.tsx`, `app/globals.css`            | `menu-view.test.ts`; e2e content; DB `public-experience-run2.db.test.ts` | implemented; verified |
| Languages and transparent missing translations (R2-2, R2-3) | `menu-view.ts`, `published-menu.tsx`, `i18n/locale-switcher.tsx`, `i18n/messages.ts` | `menu-view.test.ts`; e2e languages (switch, missing, unsupported)        | implemented; verified |
| Section navigation (R2-4)                                   | `customer/menu-contents.tsx`, `menu-view.ts` (`navEntries`)                          | unit; e2e navigation, keyboard                                           | implemented; verified |
| Home and Menu consistency (R2-5, G-420)                     | `customer/home-state.ts`, `app/[tenant]/page.tsx`                                    | `home-state.test.ts`; e2e G-420                                          | implemented; verified |
| Field boundary and G-401                                    | unchanged strict contract; view allowlist                                            | unit; e2e raw HTML in both languages; DB fail-closed cases               | verified              |
| Performance observation                                     | `apps/api/test/db/e2e-seed.ts` (large snapshot)                                      | `menu-render.measure.test.ts`; e2e large-menu test                       | measured (G-423)      |

**Run 2 verification** (this session, final tree):

| Gate                | Result                                                                                                                                                            |
| ------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm format:check` | pass                                                                                                                                                              |
| `pnpm lint`         | pass (zero warnings)                                                                                                                                              |
| `pnpm typecheck`    | pass                                                                                                                                                              |
| `pnpm test`         | 788 passed (82 + 304 + 306 + 96; web 279 → 306)                                                                                                                   |
| `pnpm test:db`      | 621 passed (was 611; +10 Run 2)                                                                                                                                   |
| `pnpm arch`         | 0 violations                                                                                                                                                      |
| `pnpm build`        | pass                                                                                                                                                              |
| `pnpm test:e2e`     | 340 passed (was 304). Includes one recorded regression-test change: the D-037 property moved to a one-call page, and Home's two-call cost is pinned by a new test |
| Mutation checks     | unit 23 of 24 caught (1 equivalent); page level 3 of 3                                                                                                            |
| Manual              | keyboard walk and screenshots at 320, 390, 768 and 1280 px, in both languages (one navigation styling issue found and fixed)                                      |
| Specification PDFs  | unchanged                                                                                                                                                         |

- **Gaps:**
  - **Closed:** G-420 (Home/Menu) and G-421 (contract fields).
  - **Updated:** G-419 (Home is now also two calls), G-415.
  - **New:** G-422 (branding fields), G-423 (large page weight), G-424 (search and filters
    deferred).
- **Open:** G-401 (no allergen or dietary display), G-402, G-404, G-406, G-411, G-415, G-418,
  G-419, G-50 – G-57, PP-01 – PP-11 (PP-10 is not an independent review). G-414 (accepted
  residual) and G-412 (accepted trade-off) are unchanged.
- **Not production-ready.** Run 3 not started.

## Phase 5 Run 3 — planning (2026-11-30)

Planning and governance preparation only, under the owner's "Master Authorization — Phase 5
Run 3 Planning & D-051 Review". **Run 3 implementation has not started and is not authorized.**

| Document                                                                                     | Purpose                                                                           |
| -------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| [`architecture/d-051-decision-review.md`](architecture/d-051-decision-review.md)             | R2-1 – R2-7 reviewed for the owner (all still **proposed**); findings GF-1 – GF-3 |
| [`architecture/phase-5-run-3-specification.md`](architecture/phase-5-run-3-specification.md) | Run 3 scope, owner decisions OD-R3-1 – OD-R3-7, G-423, G-419 and SEO plans        |
| [`architecture/phase-5-run-3-test-matrix.md`](architecture/phase-5-run-3-test-matrix.md)     | Test, security and acceptance matrix                                              |
| [`architecture/phase-5-run-3-master-prompt.md`](architecture/phase-5-run-3-master-prompt.md) | Draft authorization for the owner to complete and issue                           |

- **Verified:** `4eab250` = origin, clean; CI #62 success on that SHA; PDF hashes unchanged.
- **Re-measured:** render and page performance (local, one machine), see the specification
  §5.1.
- **Gaps:** G-419 and G-423 annotated (G-423's compression wording corrected); new G-425 (the
  Phase 5 scope needs an owner decision). No gap was closed.
- **No code, test, API, schema, dependency or PDF change.**

## Customer UI redesign (frontend workstream, 2026-11-30)

Authorization and choices: [D-052](DECISIONS.md#d-052) (Inter approved by the owner; design
choices DR-1, DR-3 – DR-8 proposed). Record, audit, design system, media proposal, test changes
and evidence: [`architecture/customer-ui-redesign.md`](architecture/customer-ui-redesign.md).
**Phase 5 Run 3 has not started** (still planned, not authorized).

- **Baseline:** `cd48142` (= origin), CI #63 success; PDFs verified; G-401 open.
- **Changed:**
  - web presentation only: tokens, Inter (self-hosted), header, Home, Menu, Offers, Info and
    states;
  - the tests that encoded the old presentation (listed in the record §7; none weakened).
  - No API, contract, schema, migration, RLS, privilege, rate-limit, cache, compression or
    timeout change, and no new package.
- **Gates:**
  - format, lint, typecheck, build: pass;
  - unit 789;
  - `test:db` 621;
  - e2e 343;
  - architecture 0 violations.
- **Mutation:** unit 11/11; page level 4/4.
- **Gaps:** G-423 updated (large-menu cost measured; a moderate regression at 4× CPU, layout
  improved); new G-426 (media capability, proposal). G-401, G-419, PP-01 – PP-11 and the other
  gaps are unchanged.
- **Not production-ready.**

## Phase 5 Run 3 — final hardening (2026-11-30)

Authorization and choices: [D-053](DECISIONS.md#d-053) (choices R3-1 – R3-5 proposed).

- **Records:**
  - [`architecture/phase-5-run-3-plan.md`](architecture/phase-5-run-3-plan.md);
  - [`architecture/d-052-decision-review.md`](architecture/d-052-decision-review.md);
  - [`architecture/g-426-media-proposal.md`](architecture/g-426-media-proposal.md);
  - [`audit/phase-5-run-3-verification-report.md`](audit/phase-5-run-3-verification-report.md).
- **Phase 5 stays open:** its scope versus Doc 05 (G-425, OD-R3-2) needs an owner decision.
- **Baseline:** `6ca2859` (= origin), CI #64 success; PDFs verified; local re-run equal to the
  record (unit 789, `test:db` 621, e2e 343, architecture 0).
- **Changed:**
  - web: category containment (G-423), footer name wrapping (F-R3-1), fail-closed currency
    precision (F-R3-2);
  - tests: `hardening.spec.ts`, `menu-performance.spec.ts`, `contract-drift.test.ts`, and unit
    additions;
  - e2e fixtures: medium and content-limit menus;
  - documentation.
  - No API, contract, schema, migration, RLS, privilege, rate-limit, cache, compression, timeout,
    infrastructure or dependency change. The redesign is preserved.

| Requirement                                          | Code paths                                                         | Tests                                                       | Status                |
| ---------------------------------------------------- | ------------------------------------------------------------------ | ----------------------------------------------------------- | --------------------- |
| Contract drift guard (A.3, F.10)                     | —                                                                  | `apps/web/src/public/contract-drift.test.ts`                | implemented; verified |
| Regression, reflow, text spacing, target size, focus | `app/[tenant]/layout.tsx` (F-R3-1)                                 | `tests/e2e/hardening.spec.ts`                               | implemented; verified |
| Leakage, isolation, states on every tab              | unchanged                                                          | `tests/e2e/hardening.spec.ts`                               | verified              |
| G-423 containment                                    | `app/globals.css` (`.menu-section`), `customer/published-menu.tsx` | `menu-view.test.ts`; `tests/e2e/menu-performance.spec.ts`   | implemented; verified |
| G-419 request budget                                 | unchanged                                                          | `tests/e2e/hardening.spec.ts` (Menu, Info, language switch) | measured; pinned      |
| Exact currency precision (F-R3-2)                    | `customer/menu-view.ts`                                            | `menu-view.test.ts`                                         | implemented; verified |

**Run 3 verification** (this session, final tree):

| Gate                | Result                                                                      |
| ------------------- | --------------------------------------------------------------------------- |
| `pnpm format:check` | pass                                                                        |
| `pnpm lint`         | pass (zero warnings)                                                        |
| `pnpm typecheck`    | pass                                                                        |
| `pnpm test`         | 795 passed (82 + 313 + 304 + 96; web +6)                                    |
| `pnpm test:db`      | 621 passed                                                                  |
| `pnpm arch`         | 0 violations                                                                |
| `pnpm build`        | pass                                                                        |
| `pnpm test:e2e`     | 469 passed (+105 hardening, +21 performance)                                |
| Mutation checks     | 12 of 12 caught (6 unit, 6 page level)                                      |
| Manual              | screenshots of 13 pages and states at six widths reviewed; one defect fixed |
| Specification PDFs  | unchanged                                                                   |

- **Gaps:**
  - **Updated:** G-419 (measured and pinned; stays open), G-423 (fix applied; stays open: the
    thresholds are not approved, and the jump residual F-R3-4 remains), G-426 (proposal written).
  - **New:** G-427 (manual assistive-technology and cross-browser checks).
  - G-401, G-406, G-418, G-425, PP-01 – PP-11 and the accepted G-412 and G-414 are unchanged.
- **Decisions:** D-052 DR-1 and DR-3 – DR-8 reviewed individually and still proposed; OD-R3-1,
  OD-R3-2, OD-R3-4 and OD-R3-5 not decided by the authorization (recorded in D-053).
- **Not production-ready.** No later phase started; no merge, deployment, release or
  provisioning.

## Phase 5 closure verification (2026-12-01)

Owner decisions and outcome: [D-054](DECISIONS.md#d-054). Record, Document 05 / G-425 matrix,
remediation and recommendations:
[`audit/phase-5-closure-verification.md`](audit/phase-5-closure-verification.md).

- **Baseline:** `3830610` (= origin), CI #65 success; worktree clean; the five PDF hashes verified.
- **D-052:** DR-1 and DR-3 – DR-8 approved by the owner (DR-2 already approved). The DR-4 → R2-5
  and DR-6 → OD-R3-7 links are verified; OD-R3-7 now has an e2e test (mutant caught).
- **D-050:** R1-C1 – R1-C6 consolidated as approved, with the D-051 dispositions.
- **D-051:** R2-1 – R2-7 stay proposed (no owner approval on record); the parts superseded by
  DR-4, DR-5 and DR-6 are recorded.
- **G-425:** **Phase 5 is not closed.**
  - Failed or blocked: search and filters (G-424); Offers and Info content (no data until Phases 6
    and 7); customer actions; QR context (Phase 7); item-detail image and safety facts (G-426,
    G-401); manual accessibility (G-427); performance thresholds (G-423).
  - Passed with evidence: the menu, responsive navigation, localization, privacy (scope), the four
    tabs, accurate modifiers and prices with no order controls, and locale fallback.
- **Owner decisions proposed:**
  - OD-P5C-1: roadmap amendment (option A recommended);
  - OD-P5C-2: G-423 thresholds;
  - OD-P5C-3: SEO (keep `noindex`);
  - OD-P5C-4: section jump (keep anchors).
- **Gaps:** G-423, G-424 and G-425 annotated; none closed. G-401, G-419, G-426, G-427, PP-01 –
  PP-11, the accepted G-412 and G-414, and the others are unchanged.
- **Changes:**
  - documentation;
  - one e2e evidence test;
  - no application, API, contract, schema, migration, RLS, privilege, security-policy,
    rate-limit, cache, compression, timeout, dependency, infrastructure or PDF change.
- **Not production-ready.** No next phase started; no merge, deployment, release or provisioning.
