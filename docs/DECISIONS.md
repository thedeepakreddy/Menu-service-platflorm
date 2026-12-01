# Decision Log

The central record of decisions that govern implementation (Doc 05 §5). Decisions are never
silently changed. To revise one, add a new entry that marks the old one `superseded`, and keep
the history.

**Statuses:** `proposed` · `approved` · `implemented` · `verified` · `blocked` · `deferred` · `superseded`

A `proposed` decision is **not** binding. It may guide drafts but must not be treated as locked
until the owner approves it.

## Index

| ID              | Title                                                                             | Status                                                  | Date       |
| --------------- | --------------------------------------------------------------------------------- | ------------------------------------------------------- | ---------- |
| [D-001](#d-001) | Document 05 is the authoritative execution roadmap                                | approved                                                | 2026-11-27 |
| [D-002](#d-002) | Phase sequencing authority and tracking of discrepancies                          | approved                                                | 2026-11-27 |
| [D-003](#d-003) | Specification placement and preservation                                          | approved                                                | 2026-11-27 |
| [P-101](#p-101) | pnpm workspaces + Turborepo                                                       | verified                                                | 2026-11-27 |
| [P-102](#p-102) | Node.js 24 LTS, pinned                                                            | verified                                                | 2026-11-27 |
| [P-103](#p-103) | Strict TypeScript from one shared base                                            | verified                                                | 2026-11-27 |
| [P-104](#p-104) | ESLint flat config + Prettier; dependency-cruiser boundaries                      | verified                                                | 2026-11-27 |
| [P-105](#p-105) | Vitest (unit/integration) + Playwright (e2e)                                      | verified                                                | 2026-11-27 |
| [P-106](#p-106) | GitHub Actions CI                                                                 | verified                                                | 2026-11-27 |
| [P-107](#p-107) | Zod-validated environment, fail fast, `.env.example` only                         | verified                                                | 2026-11-27 |
| [P-108](#p-108) | Initial API error envelope and request id convention                              | verified                                                | 2026-11-27 |
| [P-109](#p-109) | Create only `contracts` and `config` packages in Phase 1                          | verified                                                | 2026-11-27 |
| [P-110](#p-110) | `CLAUDE.md` operational guide                                                     | verified                                                | 2026-11-27 |
| [D-004](#d-004) | TypeScript pinned to 6.0.x (not 7.x)                                              | approved                                                | 2026-11-27 |
| [D-005](#d-005) | 7-day minimum release age for npm packages                                        | approved (provisional)                                  | 2026-11-27 |
| [D-006](#d-006) | `@playwright/test` pinned exactly to 1.63.0                                       | approved                                                | 2026-11-27 |
| [D-007](#d-007) | `no-extraneous-class` uses `allowWithDecorator` in `apps/api`                     | approved (scoped)                                       | 2026-11-27 |
| [D-008](#d-008) | `APP_ENV` required by every app and by build/typecheck/test                       | approved                                                | 2026-11-27 |
| [D-009](#d-009) | Web placeholder is marked `noindex`                                               | approved                                                | 2026-11-27 |
| [D-010](#d-010) | Boundary graph: build output followed-not-excluded; anchored exclusions           | approved (2026-11-27)                                   | 2026-11-27 |
| [D-011](#d-011) | `packages/contracts` dependency allowlist (zod only, incl. type-only)             | approved — strict scope incl. type-only                 | 2026-11-27 |
| [D-012](#d-012) | Web app must not import database clients or ORMs                                  | approved — interim denylist                             | 2026-11-27 |
| [D-013](#d-013) | `engineStrict: true` enforces the Node.js engine range                            | approved (2026-11-27)                                   | 2026-11-27 |
| [D-014](#d-014) | `packageManager` pinned with a Corepack integrity hash                            | approved (2026-11-27)                                   | 2026-11-27 |
| [D-015](#d-015) | Automated supply-chain policy test                                                | approved (2026-11-27)                                   | 2026-11-27 |
| [D-016](#d-016) | Runtime code must not import test files (R-01)                                    | approved (2026-11-27)                                   | 2026-11-27 |
| [D-017](#d-017) | Boundary scan covers all of `tests/` (R-04)                                       | approved (2026-11-27)                                   | 2026-11-27 |
| [D-018](#d-018) | Per-command supply-chain overrides are rejected (R-06)                            | approved — within documented limits                     | 2026-11-27 |
| [D-019](#d-019) | Security baseline: CORS default-deny allowlist; API/web security headers          | approved — amended for F-04                             | 2026-11-27 |
| [D-020](#d-020) | Structured JSON logging with redaction; controlled log levels                     | approved — amended for F-01, F-05, F-07                 | 2026-11-27 |
| [D-021](#d-021) | devDependency rule covers all workspace files (N-01); CLI scan-scope guard (N-02) | approved — amended for F-02, F-10                       | 2026-11-27 |
| [D-022](#d-022) | Doc 05 Phase 1 exit-gate conflict (§11 vs §13): interpretation                    | approved (owner amendment)                              | 2026-11-27 |
| [D-023](#d-023) | Commit author identity policy (I-03)                                              | approved (2026-11-27)                                   | 2026-11-27 |
| [D-024](#d-024) | G-03: Kysely on node-postgres; plain-SQL forward-only migrations                  | approved (delegated, Part IX)                           | 2026-11-27 |
| [D-025](#d-025) | G-04: OIDC identity architecture behind a provider port                           | approved; vendor D-032; bearer path superseded by D-034 | 2026-11-27 |
| [D-026](#d-026) | G-05: account recovery delegated to the identity provider                         | approved (delegated, Part IX)                           | 2026-11-27 |
| [D-027](#d-027) | G-06: tenant resolution and server-side tenant context                            | approved (delegated, Part IX)                           | 2026-11-27 |
| [D-028](#d-028) | G-07: PostgreSQL RLS isolation model, roles and operator access                   | approved — amended by D-035                             | 2026-11-27 |
| [D-029](#d-029) | G-08: runtime secrets management                                                  | approved (delegated, Part IX)                           | 2026-11-27 |
| [D-030](#d-030) | G-36: sessions via a server-side web BFF; CORS stays credential-free              | approved — session store refined by D-034               | 2026-11-27 |
| [D-031](#d-031) | G-34/G-38: rate limiting and request-cost controls                                | approved — amended by D-037                             | 2026-11-27 |
| [D-032](#d-032) | Identity provider: ZITADEL Cloud (EU) — validation and implementation direction   | approved (owner) — **conditional**                      | 2026-11-27 |
| [D-033](#d-033) | M2.6 web login: BFF session design and operator MFA evidence                      | **superseded** by D-034                                 | 2026-11-27 |
| [D-034](#d-034) | Revocable server-side sessions; login-time token verification; operator MFA       | approved (owner E-03) — implemented                     | 2026-11-27 |
| [D-035](#d-035) | Definer role, no owner row access, restrictive backstops, startup role allowlist  | approved (owner remediation) — implemented              | 2026-11-27 |
| [D-036](#d-036) | Owner account lifecycle and the active-tenant ownership invariant                 | approved (owner E-01) — implemented                     | 2026-11-27 |
| [D-037](#d-037) | Rate limiting: pre-parse middleware, shared group budgets, trusted-proxy model    | approved (owner remediation) — implemented              | 2026-11-27 |
| [D-038](#d-038) | Web login abuse controls                                                          | approved (owner C-03) — implemented                     | 2026-11-27 |
| [D-039](#d-039) | Phase 2 formal closure: owner acceptance of R-01 – R-08 and approved defaults     | approved (owner) — Phase 2 CLOSED, PASS WITH CONDITIONS | 2026-11-28 |
| [D-040](#d-040) | Phase 3 owner decisions O-1 – O-10 and implementation authorization               | approved (owner)                                        | 2026-11-28 |
| [D-041](#d-041) | Phase 3 engineering record: configuration, dependencies, loading, open decisions  | accepted with Phase 3 closure (D-042)                   | 2026-11-28 |
| [D-042](#d-042) | Phase 3 formal acceptance and closure; owner decisions OD-1 and OD-2              | approved (owner)                                        | 2026-11-28 |
| [D-043](#d-043) | Phase 4 menu-domain decisions D-401 – D-430                                       | approved (owner)                                        | 2026-11-28 |
| [D-044](#d-044) | Roadmap amendment S-C: Phase 8 split; publishing core (8a) after Phase 4          | approved (owner)                                        | 2026-11-28 |
| [D-045](#d-045) | Phase 8a publication policy P-1 – P-18; 8a.1 scope                                | approved (owner); choices proposed (G-413)              | 2026-11-29 |
| [D-046](#d-046) | Phase 8a.2 decisions OD-1 – OD-4; Option B provenance links                       | approved (owner)                                        | 2026-11-29 |
| [D-047](#d-047) | Phase 8a.2.3 publishing transaction order (Option A)                              | approved (owner)                                        | 2026-11-30 |
| [D-048](#d-048) | Phase 8a.3 publication HTTP contract and public delivery                          | approved with amendment (D-049)                         | 2026-11-30 |
| [D-049](#d-049) | Post-8a review: D-048 approved, G-414 and G-412 accepted                          | approved (owner)                                        | 2026-11-30 |
| [D-050](#d-050) | Phase 5 Run 1 authorization and record                                            | authorization approved; R1-C1 – C6 approved (D-054)     | 2026-11-30 |
| [D-051](#d-051) | Phase 5 Run 2 authorization, D-050 disposition and record                         | authorization approved; R2-1 – R2-7 proposed (D-054)    | 2026-11-30 |
| [D-052](#d-052) | Customer UI redesign authorization and design record                              | approved (owner): DR-2; DR-1, DR-3 – DR-8 in D-054      | 2026-11-30 |
| [D-053](#d-053) | Phase 5 Run 3 authorization and hardening record                                  | authorization approved; choices proposed                | 2026-11-30 |
| [D-054](#d-054) | Phase 5 closure verification: D-052 decisions, D-050/D-051, G-425                 | approved (owner decisions); Phase 5 not closed          | 2026-12-01 |

---

## D-001

**Title:** Document 05 is the authoritative execution roadmap
**Status:** approved
**Date / version:** 2026-11-27 · applies to the specification package v1.0
**Approval evidence:** Owner approval "Phase 0 Approval and Phase 1 Authorization", item A, Decision 1, and item B (implementation session, 2026-11-27).

**Decision.** Document 05 (Claude Implementation Execution Plan, Phases 0–10) is the
authoritative roadmap for implementation and phase sequencing. Document 01's conceptual Phases A–J
and Document 04's Stages A–G are supporting conceptual mappings, not independent roadmaps.
Differences in phase mapping are documented and reconciled, not ignored.

**Rationale.** The three documents sequence work differently. Doc 01 §19 calls its own sequence
"conceptual", and Doc 05 is written to govern execution. One governing roadmap prevents scope
drift and ambiguous phase gates.

**Constraints.** Phases may not be skipped, merged or reordered, and a future phase may not start
without its gate and explicit authorization. Phase order can change only through a documented,
approved amendment (Doc 05 §11, §17).

**Reference:** [`architecture/phase-mapping.md`](architecture/phase-mapping.md)

---

## D-002

**Title:** Phase sequencing authority and tracking of discrepancies
**Status:** approved
**Date / version:** 2026-11-27 · specification package v1.0
**Approval evidence:** Owner approval "Phase 0 Approval and Phase 1 Authorization", item A, Decision 2 (2026-11-27).

**Decision.** Sequencing discrepancies between Documents 01, 04 and 05 (onboarding, localization
and others) are tracked explicitly. Implementation follows Document 05's sequence unless a formally
approved change modifies it. A phase's scope is **not** expanded because a conceptual phase in
another document groups work differently.

**Rationale.** The documents agree on _what_ to build but group it differently. Without a rule,
an agent could justify pulling later-phase work forward by citing a different document.

**Tracking:** Discrepancies are listed as `SEQ-*` items in
[`architecture/phase-mapping.md`](architecture/phase-mapping.md#3-tracked-sequencing-discrepancies)
and summarised in [`GAPS.md`](GAPS.md).

---

## D-003

**Title:** Specification placement and preservation
**Status:** approved
**Date / version:** 2026-11-27
**Approval evidence:** Owner approval "Phase 0 Approval and Phase 1 Authorization", item A (2026-11-27).

**Decision.** The five specification PDFs are stored unmodified under `docs/specifications/`, with
SHA-256 checksums recorded in [`README.md`](README.md). Supporting documentation lives in
`docs/README.md`, `docs/DECISIONS.md`, `docs/STATUS.md`, `docs/GAPS.md` and `docs/architecture/`.
The specifications are never rewritten, replaced, altered or reinterpreted in place.

**Note.** The upload prefixes (for example `25e01e25-`) were dropped from the filenames when the
files were stored. The file contents are byte-identical to what the owner supplied, as the
checksums confirm.

---

## Phase 1 decisions (P-101 – P-110)

**Approval evidence (all ten):** Owner message "accept P-101 through P-110", Phase 1
authorization, 2026-11-27. P-108 was explicitly accepted as an _initial API convention, not an
immutable contract_.
**Status: `verified`.** The owner accepted the Phase 1 gate on 2026-11-27 ("Phase 1 is formally
ACCEPTED"), based on the local and CI verification evidence in [`STATUS.md`](STATUS.md). An
independent audit by a second reviewer is pending; its findings may lead to new decisions but do
not silently change these.

### P-101

**pnpm workspaces + Turborepo.** `pnpm-workspace.yaml` (`apps/*`, `packages/*`, `tests`) and
`turbo.json` (`build`, `typecheck`, `test`; `^build` dependencies). pnpm is pinned with
`packageManager: pnpm@12.22.0` and activated through Corepack.
_Alternatives:_ npm workspaces (no task graph or caching), Nx (heavier, more lock-in).

### P-102

**Node.js 24 LTS.** `.nvmrc` = `24.22.3`, `engines.node` = `>=24.22.3 <25`. CI reads `.nvmrc`.
Local verification used Node 24.22.3, installed from nodejs.org with its SHA-256 checked against
the official `SHASUMS256.txt`. The container's preinstalled Node 22 was not used.

_Correction (2026-11-27, audit finding L-01):_ `engines` alone was **not** enforced. pnpm only
warned, and a frozen install on Node 22 succeeded. It is enforced from the Phase 1 remediation
onwards by `engineStrict: true` ([D-013](#d-013)).

### P-103

**Strict TypeScript.** The single base is `packages/config/tsconfig/base.json` (`strict`,
`noUncheckedIndexedAccess`, `noImplicitOverride`, `noImplicitReturns`, `noUnused*`,
`isolatedModules`). Variants: `node.json` (NodeNext ESM) and `nextjs.json` (Bundler). The root
`tsconfig.base.json` only extends it.
_Implementation note:_ the base lives inside the package rather than at the root because Vite's
Oxc transformer resolves `extends` through the workspace symlink, which breaks relative
`../../../` paths. `skipLibCheck` is on (standard; it does not affect checking of our own code).

### P-104

**ESLint 10 flat config with `typescript-eslint` `strictTypeChecked`** (type-aware), plus
`consistent-type-imports` and `no-console`. Next.js and React Hooks rules for `apps/web`. Prettier 3. Module boundaries are enforced by dependency-cruiser
(`tests/architecture/dependency-cruiser.config.cjs`) through both `pnpm arch` (CLI) and a Vitest
suite that also proves each rule rejects a deliberate violation. See D-007 for the one rule option
that was changed.

_Correction (2026-11-27, audit findings H-01, M-01–M-03, L-03):_ as originally accepted, the
boundary configuration's unanchored `dist/` exclusion silently dropped every dependency on an npm
package whose code lives under `dist/` (12 of 71 edges, including `next` and `vitest`). As a
result `no-dev-deps-in-production-code` could never fire, and the framework rule for contracts was
blind to such packages. Only 7 of the 9 rules had negative fixtures, and the untested ones
included the broken rule. The Phase 1 remediation repairs this ([D-010](#d-010)–[D-012](#d-012));
see `docs/STATUS.md` → "Phase 1 audit remediation".

### P-105

**Vitest 5** for unit and API integration tests (a real HTTP server on an ephemeral port).
**Playwright** for end-to-end smoke tests against the built apps, on desktop and mobile Chromium.
See D-006 for the version pin.

### P-106

**GitHub Actions** (`.github/workflows/ci.yml`): frozen install → format → lint → typecheck →
test → arch → build → Playwright e2e. `permissions: contents: read`; checkout without persisted
credentials. Actions are pinned to full commit SHAs (checkout v6.1.0, setup-node v6.5.0,
upload-artifact v6.0.0), resolved from the official repositories with `git ls-remote`.

### P-107

**Environment validation.** `apps/api/src/env.ts` and `apps/web/src/env.ts` (Zod). The API
validates in `main.ts` before bootstrap; the web app validates in `next.config.ts`, so `next dev`,
`build`, `start` and `typegen` all refuse invalid configuration. Errors name the variable, never the
value. No defaults. Only `.env.example` files are committed. Secrets management remains open
([G-08](GAPS.md)).

### P-108

**Initial API error convention** (`packages/contracts/src/errors.ts`): the envelope
`{ error: { code, message, requestId } }`, a fixed initial code list, and the `x-request-id`
header. A client-supplied id is kept only if it matches `^[A-Za-z0-9_-]{8,128}$`; otherwise a UUID
is generated. Clients get generic messages. 5xx details are logged server-side with the request id.
The full endpoint inventory, versioning and error taxonomy remain open ([G-14](GAPS.md)).

### P-109

**Packages created in Phase 1:** `packages/contracts` and `packages/config` only. `packages/ui`,
`packages/test-utils`, `services/` and `infra/` from Doc 02 §4 are **deferred** until a phase needs
them. This is a recorded, approved deviation from Doc 02's _proposed_ structure. Cross-cutting tests
live in a `tests/` workspace package (`architecture/`, `startup/`, `e2e/`).

### P-110

**`CLAUDE.md`** is an operational guide: how to start work, toolchain, commands, layout, boundary
rules and conventions. It defers to `docs/` and states that `docs/` wins on any conflict.

---

## Implementation-time decisions (D-004 – D-009)

These came up while implementing the approved Phase 1 plan and were first recorded as `proposed`.
**Approval evidence:** Owner message at Phase 1 acceptance, 2026-11-27. D-004, D-006, D-007,
D-008 and D-009 were accepted; D-005 was accepted provisionally. Conditions are recorded under each
entry.

## D-004

**Title:** TypeScript pinned to 6.0.x (not 7.x)
**Status:** approved (2026-11-27)
**Decision.** Use `typescript ~6.0.3`.
**Rationale.** TypeScript 7.0 is the latest release, but `typescript-eslint` 8.x (required for
type-aware linting, P-104) declares `typescript >=4.8.4 <6.1.0`. Moving to 7.x would mean dropping
type-aware linting, which would weaken P-104.
**Revisit when** `typescript-eslint` supports TypeScript 7 ([G-29](GAPS.md)).

## D-005

**Title:** 7-day minimum release age for npm packages
**Status:** approved (provisional), 2026-11-27
**Conditions of approval.** Accepted _provisionally_ as a supply-chain safeguard. It is **not** a
permanent or comprehensive security policy (see "Limits" below) and must be reviewed (see
"Review requirement").

**Decision.** `minimumReleaseAge: 10080` (minutes, i.e. 7 days) in `pnpm-workspace.yaml`. pnpm will
not resolve any package version published less than 7 days before resolution.

**Rationale.** Many malicious npm releases are detected and pulled within hours to days of
publication. Refusing very fresh versions removes that window for new or updated dependencies at
negligible cost. Observed effect at installation: `@nestjs/*` resolved to 12.5.1 rather than
12.6.3, which had been published the day before.

**Override mechanism (verified).** pnpm fails with `ERR_PNPM_NO_MATURE_MATCHING_VERSION` when a
required version is too new. This was confirmed on 2026-11-27 in a throwaway workspace outside the
repository with pnpm 12.22.0: `@nestjs/common@12.6.3` was refused, and then installed once
excluded. The only permitted override is an **exact `name@version` entry** under
`minimumReleaseAgeExclude` in `pnpm-workspace.yaml`:

```yaml
minimumReleaseAgeExclude:
  - '@scope/package@1.2.3' # OV-001, see docs/DECISIONS.md D-005 override log
```

Not permitted: lowering or removing `minimumReleaseAge`, package-wide or wildcard exclusions,
approving picks through pnpm's interactive prompt (which leaves no reviewable record in
`pnpm-workspace.yaml`), and overrides made by an agent without owner approval.

**Override auditing.**

1. Each exclusion needs owner approval and a row in the override log below **before** it is
   committed: id, date, `package@version`, reason (e.g. advisory id or blocking defect), approver,
   and removal condition.
2. The exclusion line in `pnpm-workspace.yaml` must cite its override-log id in a comment. It is
   committed together with the log row and the resulting `pnpm-lock.yaml` change, in a commit
   whose message names the override id.
3. Remove the exclusion once the version is older than 7 days, or at the next dependency update,
   whichever comes first. Record the removal in the log.
4. Reviewers check that every `minimumReleaseAgeExclude` entry has an open log row and that no row
   is older than its removal condition. Since the Phase 1 remediation, CI checks automatically that
   every exclusion is an exact `name@version` with an `OV-###` row in the log below, and that the
   release age is not lowered ([D-015](#d-015)). Checking that rows are closed when their removal
   condition is met remains a manual review step.

**D-005 override log**

| Id  | Date | Package@version | Reason                         | Approver | Removal condition | Removed |
| --- | ---- | --------------- | ------------------------------ | -------- | ----------------- | ------- |
| —   | —    | —               | No overrides have been granted | —        | —                 | —       |

**Limits (what D-005 does not cover).** Vulnerability scanning and advisories, package provenance
and signature verification, licence review, typosquatting and dependency-confusion controls,
malicious code in mature versions, transitive-dependency review, GitHub Action updates, and the
Node.js/pnpm toolchain downloads. These remain open under [G-30](GAPS.md) and Phase 10 release
hardening.

**Review requirement.** Review D-005 (keep, adjust the window, or replace it with a broader
dependency policy) **no later than the Phase 10 release-hardening gate**. Review it earlier if any
of these happens: the dependency-update policy ([G-30](GAPS.md)) is decided; an override is needed
for a security fix; or pnpm changes the setting's semantics. Record the outcome as a new decision
that supersedes or confirms this one.

## D-006

**Title:** `@playwright/test` pinned exactly to 1.63.0
**Status:** approved (2026-11-27)
**Rationale.** The development container ships Chromium builds for Playwright 1.63.0. Pinning the
same version means local and CI e2e runs use the same browser revision (CI installs it with
`playwright install --with-deps chromium`). The latest release at implementation time was 1.65.1.
**Revisit** at Phase 10 or when the container's browsers are updated.

## D-007

**Title:** `@typescript-eslint/no-extraneous-class` uses its `allowWithDecorator` option in `apps/api`
**Status:** approved (scoped), 2026-11-27
**Conditions of approval.** The approval covers **only** this exception: the
`@typescript-eslint/no-extraneous-class` rule, set to `error` with `{ allowWithDecorator: true }`,
applied to `apps/api/**`, for NestJS decorated classes. It does **not** authorize any other lint
relaxation. Any further change that disables, downgrades or adds options loosening a rule (in
config or inline) needs a separate owner-approved decision recorded here _before_ it is
committed.
**Decision.** In `apps/api/**`, the rule stays at `error` with `{ allowWithDecorator: true }`.
**Rationale.** NestJS modules are, by framework design, empty decorated classes
(`@Module({...}) export class X {}`). The option exempts only decorated classes; undecorated
extraneous classes are still reported.
**Disclosure.** This is the only lint relaxation in the repository. During implementation, broader
relaxations were tried and then removed in favour of code fixes: turning this rule off, turning off
`no-unsafe-class-instance-assignment`, a `no-console` override, `allowNumber` and
`argsIgnorePattern`.

## D-008

**Title:** `APP_ENV` is required by every app and by build/typecheck/test commands
**Status:** approved (2026-11-27)
**Decision.** `APP_ENV ∈ {development, test, staging, production}` is required, with no default.
Because the web app validates in `next.config.ts`, any command that loads the Next.js config needs
it (`next build`, `next typegen` inside `typecheck`, and the startup tests). Turborepo tasks declare
it in `env` so it is passed through and included in cache keys. CI sets `APP_ENV=test`.
**Trade-off.** It is explicit and fails fast, but developers must export `APP_ENV` locally (this is
documented in `CLAUDE.md` and `README.md`).

## D-009

**Title:** Web placeholder is marked `noindex`
**Status:** approved (2026-11-27)
**Decision.** The root layout sets `robots: { index: false, follow: false }`.
**Rationale.** Keeps the Phase 1 placeholder out of search indexes if it is ever deployed. Real SEO
and robots policy belong to the customer platform phases (Doc 03 §18). Remove or replace this then.

---

## Phase 1 audit remediation decisions (D-010 – D-015)

**Authorization evidence:** Owner message "Phase 1 Remediation — Independent Audit Findings"
(2026-11-27). It authorized fixes for H-01, M-01, M-02 and M-03, related architecture tests and
fixtures, L-01, L-03 and L-07, and L-06 and L-10 if narrow. Each decision below implements that
authorization and stays **awaiting owner review** until the owner accepts the remediation. No
Phase 2 work is included.

## D-010

**Title:** Boundary graph: workspace build output is followed-not-excluded; all exclusions anchored
**Status:** implemented — awaiting owner review
**Decision.** In `tests/architecture/dependency-cruiser.config.cjs`, `node_modules` and workspace
build output (`^(apps|packages)/[^/]+/(dist|\.next)/`) are `doNotFollow`. They remain in the graph
as dependency targets, but they are not traversed. `exclude` is limited to anchored workspace
locations: the fixtures, `.turbo`, coverage and test reports, and the generated
`apps/<app>/next-env.d.ts`. A new rule, `no-workspace-build-output-imports`, rejects any source
import of a workspace build-output directory by path (`local` dependency type: value, type-only and
dynamic imports). A workspace package consumed by name through its `exports` map is not `local` and
stays allowed. A new rule, `api-module-entry-only`, extends module encapsulation to every
`apps/api` file outside `src/modules/`.
**Rationale.** Audit findings H-01 (unanchored exclusion swallowed npm `dist/` paths), M-01 (build
output not policed) and M-02 (root and bootstrap files could bypass a module's `index.ts`).
**Verification.** `tests/architecture/boundaries.test.ts`: per-rule fixtures, a valid fixture, and
graph-integrity tests comparing the configured graph against an unexcluded baseline. Restoring
the original exclusion makes 7 tests fail.

_Correction (2026-11-27, remediation audit R-02, R-03, R-09):_ the wording above overstated two
guarantees.

- `no-workspace-build-output-imports` rejects **relative-path** imports of build output, including
  `require()`, `import()` type queries and symlinked paths. It does **not** reject an
  **absolute-path** import into a package's build output, because dependency-cruiser types that as
  `undetermined`, not `local` (R-03, open). An absolute import into another app's build output is
  still rejected by `no-cross-app-imports`.
- `api-module-entry-only` originally exempted every file under `src/modules/`, so a file
  directly in `src/modules/` (a registry or barrel) could reach module internals (R-02). Since
  the residual remediation it exempts only files inside `src/modules/<name>/` ([D-016](#d-016)
  records the companion R-01 rule). Both changes are covered by fixtures.

## D-011

**Title:** `packages/contracts` dependency allowlist
**Status:** implemented — **type-only scope proposed for owner confirmation**
**Decision.** Rule `contracts-allowlist` replaces `contracts-must-be-framework-free`. Runtime
sources under `packages/contracts/src/` (test files excepted) may depend only on other
`packages/contracts/src/` files and `zod`. Everything else is rejected, including Node built-ins
(`node:*`), frameworks, ORM/database clients, HTTP clients and any other package.
**Type-only imports.** The implementation holds type-only imports to the **same** allowlist. For
example, `import type { Request } from 'express'` is rejected. Contracts are shared with browser
code and are meant to stay framework-free, and a framework type in a contract couples every
consumer to that framework. The owner asked that this be assessed carefully, so this choice is
recorded as **proposed**. The alternative, allowing type-only imports of approved packages, would
need an explicit list.
**Limits.** Test files (`*.test.ts`) are exempt. They are excluded from the build by
`tsconfig.build.json`.

## D-012

**Title:** Web app must not import database clients or ORMs
**Status:** implemented — awaiting owner review
**Decision.** Rule `web-no-db-clients` rejects any import from `apps/web/` (value, type-only or
dynamic, resolved or not) of a known database client or ORM. The list is: Prisma, MikroORM,
Drizzle, Kysely, Knex, TypeORM, Sequelize, pg/pg-pool/postgres, Neon, Vercel Postgres,
mysql/mysql2/mariadb, PlanetScale, better-sqlite3/sqlite3, libSQL, MongoDB/Mongoose and
Redis/ioredis.
**Limits.** This is necessarily a denylist, because the web app legitimately uses many packages.
A database client not on the list is not caught. When Phase 2 introduces database infrastructure,
including any workspace database package, the rule must be extended in the same change
([G-40](GAPS.md)).

## D-013

**Title:** `engineStrict: true`
**Status:** implemented — awaiting owner review
**Decision.** `engineStrict: true` in `pnpm-workspace.yaml`, so pnpm refuses to install when
Node.js does not satisfy the root `engines.node` (`>=24.22.3 <25`).
**Verification.** A frozen install on Node 22.23.5 now fails with `ERR_PNPM_UNSUPPORTED_ENGINE`,
and on Node 24.22.3 it succeeds (audit finding L-01).

## D-014

**Title:** `packageManager` pinned with a Corepack integrity hash
**Status:** implemented — awaiting owner review
**Decision.** `"packageManager": "pnpm@12.22.0+sha512.<hex>"`, generated with `corepack use`.
**Verification.** The hash equals the npm registry `dist.integrity` of `pnpm@12.22.0` (base64 →
hex comparison). With a fresh Corepack cache, the correct hash runs pnpm 12.22.0, and a tampered
hash fails with "Mismatch hashes". The frozen install and lockfile are unchanged (audit finding
L-06).

## D-015

**Title:** Automated supply-chain policy test
**Status:** implemented — awaiting owner review
**Decision.** `tests/policy/supply-chain-policy.test.ts`, which runs in `pnpm test` and CI,
checks pnpm's **effective** settings (`pnpm config get … --json`) and the root `package.json`.
It requires: `minimumReleaseAge >= 10080`; `engineStrict` true; `engines.node` declared;
`packageManager` hash-pinned; and every `minimumReleaseAgeExclude` entry an exact `name@version`
with an `OV-###` row in the D-005 override log. Nine negative cases are unit-tested. Lowering the
real release age makes the repository test fail.
**Correction to audit finding L-10.** The audit stated that CI does not re-check the release age
because it installs with `--frozen-lockfile`. **That claim was wrong.** Verified on 2026-11-27 with
pnpm 12.22.0: a lockfile created with the policy disabled, and then installed with
`--frozen-lockfile` with the policy enabled, fails with `ERR_PNPM_MINIMUM_RELEASE_AGE_VIOLATION`.
pnpm verifies the lockfile against the active policy itself. D-015 therefore protects the inputs
that pnpm check depends on (the settings and the exclusions), rather than duplicating it.

---

## Phase 1 residual remediation decisions (D-016 – D-018)

**Authorization evidence:** Owner message "Phase 1 Audit Residual Remediation — R-01 and R-02"
(2026-11-27). R-01 and R-02 were mandatory; R-04 and R-06 were optional if narrow. No Phase 2 work
is included.

## D-016

**Title:** Runtime code must not import test files
**Status:** implemented — awaiting owner review
**Decision.** New rule `no-runtime-imports-of-test-files`: no non-test file under `apps/` or
`packages/` may import a test file. A test file is matched by `(\.(test|spec)\.[cm]?[jt]sx?$)` or
a `/__tests__/` path segment, and the rule covers value, type-only, dynamic, re-export and
`typeof import()` forms. Test files may import other test files. The existing test-file
exemptions in `contracts-allowlist` and `no-dev-deps-in-production-code` are **kept unchanged**:
tests still need devDependencies, and contract tests may use test helpers. With this rule those
exemptions can no longer be reached from runtime code. As an outcome check,
`tests/architecture/build-output.test.ts` asserts that `packages/contracts/dist` and
`apps/api/dist` contain no emitted test files.
**Rationale.** Remediation-audit finding R-01: a runtime file re-exporting a `*.test.ts` file
passed every gate, and `tsc` emitted the test file, with its forbidden `node:http` import, into
`dist/`. `exclude` in `tsconfig.build.json` filters entry points only.
**Also changed (R-02):** `api-module-entry-only` now exempts only `src/modules/<name>/`, so files
directly under `src/modules/` must use module entry points (see the D-010 correction).

## D-017

**Title:** Boundary scan covers all of `tests/`
**Status:** implemented — awaiting owner review
**Decision.** `pnpm arch` and the real-repository test cruise `apps packages tests`, instead of
only `tests/architecture` and `tests/e2e`. Fixtures stay excluded. The scanned `tests/` modules
are exactly the eight source files (architecture, e2e, policy, startup and the Vitest config), and
the test asserts that `tests/startup/` and `tests/policy/` are included (remediation audit R-04).

## D-018

**Title:** Per-command supply-chain overrides are rejected
**Status:** implemented — awaiting owner review
**Decision.** `tests/policy/supply-chain-policy.test.ts` scans every `.github/workflows/*.yml`
line, and the scripts in every workspace `package.json`, for
`minimum[-_.]?release[-_.]?age` and `engine[-_.]?strict`. That covers
`pnpm_config_minimum_release_age`, `--config.minimumReleaseAge`, `minimumReleaseAgeExclude` and
`pnpm_config_engine_strict`. These settings may be set only in `pnpm-workspace.yaml`, where
D-015 verifies them.
**Rationale.** Remediation audit R-06: `pnpm_config_minimum_release_age=0` or
`--config.minimumReleaseAge=0` disables the release-age check on a frozen install, and a
step-level override was invisible to the effective-settings check.
**Limits.** An override routed through an indirectly named variable (for example
`${{ vars.SOMETHING }}` expanding to a flag) or a script outside the workspace is not detected.
Workflow changes remain subject to review.

---

## Phase 1 completion decisions (D-019 – D-021)

**Authorization evidence:** Owner message "PHASE 1 — COMPLETE REMAINING WORK, CLOSEOUT
PREPARATION & FINAL VERIFICATION" (2026-11-27). It authorized resolving G-36 and G-38, N-01 and
N-02, and narrowly scoped Phase 1 remediation. It also said not to approve owner decisions
silently. Each decision is therefore **awaiting owner review**. Full details are in
[`security/logging-and-security-baseline.md`](security/logging-and-security-baseline.md).

## D-019

**Title:** Security baseline — CORS and HTTP security headers
**Status:** implemented — awaiting owner review
**Decision.**

- `API_CORS_ALLOWED_ORIGINS` (optional) is an exact-origin allowlist. When it is absent or
  empty, CORS is not enabled.
- Startup rejects wildcards, `null`, paths, credentials and non-http(s) values, and requires
  `https://` origins in staging and production.
- `credentials: false`; methods `GET` and `HEAD` only.
- The API sends CSP `default-src 'none'; frame-ancestors 'none'`, `nosniff`, `DENY`,
  `no-referrer`, CORP `same-site`, COOP `same-origin` and `Cache-Control: no-store`, plus HSTS in
  staging and production.
- The web app sends `nosniff`, `DENY`, `strict-origin-when-cross-origin`, a restrictive
  `Permissions-Policy` and COOP, plus HSTS in staging and production.

**Rationale.** G-36 and G-38 (audit M-05): a deliberate, secure-by-default policy before any
authenticated endpoint exists.
**Deferred.** The CORS credential model and production origins (Phase 2, with G-04), the web CSP
(G-31, Phase 3), and HSTS `includeSubDomains`/`preload` (G-06, G-21).
**Note on P-107.** P-107 requires every variable and allows no silent defaults. The two new
variables are optional with documented **secure** defaults (deny cross-origin, `info`). This is
an explicit, reviewable exception, recorded here for owner approval.

## D-020

**Title:** Structured JSON logging with redaction
**Status:** implemented — awaiting owner review
**Decision.**

- The API logs JSON lines through a NestJS `LoggerService`, and every entry is deep-redacted:
  sensitive keys, bearer/basic credentials, JWTs, URL credentials and `key=value` secrets, with
  length and depth caps.
- Request logging records method, path without query, status, duration and request id. It never
  records headers, bodies, query strings, IPs or user agents.
- 5xx are logged at `error` with the redacted error and stack. 4xx are logged at `info` with
  status and code only.
- `API_LOG_LEVEL` is `error|warn|info|debug` (default `info`); `debug` is rejected in staging and
  production.
- The exception filter no longer writes responses for non-HTTP contexts or after headers have
  been sent (audit L-05).

**Rationale.** G-32 and G-38 (audit M-04); Doc 01 §11, Doc 03 §19, Doc 04 §18 and §21.
**Limits.** Redaction is pattern-based. The primary control is never passing secrets or personal
data to the logger. Client-supplied request ids remain untrusted correlation hints (L-02, open).
The observability stack (metrics, tracing, retention) is open (G-32).

## D-021

**Title:** devDependency rule covers all workspace files; architecture CLI scope guard
**Status:** implemented — awaiting owner review
**Decision.**

- `no-dev-deps-in-production-code` applies to every file under `apps/<x>/` and `packages/<x>/`,
  not only `src/`.
- The only exemptions are test files (`*.test.ts(x)`) and test-tooling config
  (`^(apps|packages)/[^/]+/vitest.config.*`). `next.config.ts` is not exempt, because
  `next start` loads it at runtime.
- `no-runtime-imports-of-test-files` also forbids runtime imports of that tooling config, so the
  exemption cannot be used for laundering.
- The architecture suite checks that:
  - the `pnpm arch` scan targets equal the real-tree scan list;
  - every `pnpm-workspace.yaml` root is scanned;
  - CI runs `pnpm arch`;
  - every top-level exclusion alternative is anchored (H-01).

**Rationale.** Audit findings N-01 and N-02.

---

## Independent-audit remediation and owner decision reconciliation (2026-11-27)

**Authorization evidence:** Owner message "MASTER EXECUTION PROMPT — PHASE 1 REMEDIATION, FORMAL
CLOSURE & PHASE 2 IMPLEMENTATION" (2026-11-27), Part VI. It approved D-010 – D-018 and D-005
(retained), and approved D-019, D-020, D-021, S-02, I-02 and I-03 **conditionally**: each only
once the named audit findings were remediated and verified. Part IV P1-R3 authorized the D-022
interpretation. The independent audit itself is preserved in
[`audit/phase-1-independent-audit-report.md`](audit/phase-1-independent-audit-report.md).

| Decision             | Owner disposition (Part VI)                           | Condition                                          | Condition evidence                                                              |
| -------------------- | ----------------------------------------------------- | -------------------------------------------------- | ------------------------------------------------------------------------------- |
| D-010, D-013 – D-017 | Approve                                               | Verification supports the implementation           | Independent audit §G (all gates reproduced); this remediation's verification    |
| D-011                | Approve the strict scope, type-only imports included  | Evidence confirms the behaviour                    | Audit probe: contracts `.spec.ts` importing `node:http` rejected; fixture suite |
| D-012                | Approve as an interim control; not exhaustive         | —                                                  | Limits recorded in D-012, G-40, R-05                                            |
| D-018                | Approve within its documented scope and limits        | —                                                  | Limits recorded in D-018; F-09 recorded below                                   |
| D-019                | Approve after F-04 is reconciled and verified         | F-04 remediated                                    | D-019 amendment below; `tests/startup/web-runtime-headers.test.ts`              |
| D-020                | Approve after F-01 is resolved and F-05 is documented | F-01 remediated; F-05 limits documented            | D-020 amendment below; `redact.test.ts`; security baseline §1                   |
| D-021                | Approve after F-02 is resolved and verified           | F-02 remediated                                    | D-021 amendment below; `rules/no-undeclared-dependencies/` fixture              |
| S-02                 | Approve after F-03 and F-06; open items stay open     | D-022 recorded; labels corrected; G-03 – G-08 open | S-02 v2 (`architecture/architecture-technical-specification-supplement.md`)     |
| I-02                 | Accept the residual; delete no CI evidence            | Description verified                               | Audit §H: old commit not fetchable by git; Actions API still serves its message |
| I-03                 | Choose a future author identity policy; no rewrite    | —                                                  | D-023                                                                           |
| D-005                | Retain as provisional; review by Phase 10             | —                                                  | Unchanged                                                                       |

The approvals take effect with the Phase 1 closure record in [`STATUS.md`](STATUS.md), which
cites the commit and CI run on which the conditions were verified.

### D-019 amendment (audit F-04)

**Change.** Web HSTS is no longer part of the `next.config.ts` headers, which Next.js compiles
into the build output. It is set per request by `apps/web/src/proxy.ts` from the runtime
`APP_ENV` (staging and production only). Environment-independent headers stay in
`next.config.ts`. **Reason.** A build made as `test` and started as `production` sent no HSTS,
which conflicts with promoting one immutable artifact (Doc 01 §17). **Also recorded (F-13):**
`Vary: Origin` is sent only to allowed origins; safe while every API response is `no-store`, and
must be revisited with any cacheable response (G-37).

### D-020 amendment (audit F-01, F-05, F-07)

**F-01.** Redaction work is bounded and linear: strings are cut to `SCAN_LIMIT` (5120 characters)
before any pattern runs; every pattern is anchored with a negative lookbehind and bounded;
objects and arrays are capped at 100 entries per level; the request path is capped at 512
characters at the source. **F-05.** Additional bounded patterns, and an honest list of what is
not detected (security baseline §1); the earlier description overstated the `key=value`
coverage. **F-07.** Caller fields cannot overwrite `time`, `level`, `context` or `fatal`; BigInt
and Date are serialized deliberately; serialization cannot throw.

### D-021 amendment (audit F-02, F-10)

**F-02.** New rule `no-undeclared-dependencies`: every workspace file (apps, packages, tests; any
import form) must declare each npm package it imports in its closest `package.json`
(dependency-cruiser types such imports `npm-no-pkg` / `npm-unknown`). The original wording of
D-021 ("no workspace file … imports devDependencies") was not true for root devDependencies that
resolve through the hoisted root `node_modules`. A test now also requires every rule to have
severity `error`, because `pnpm arch` exits 0 on warnings. **F-10.** The CLI-scope guard now
also requires every gate to run in `ci.yml` and rejects `continue-on-error`, `|| true` and
`if: false`/`always()`.

**F-09 (recorded, not changed).** `engineStrict` and `minimumReleaseAge` are enforced by pnpm's
effective configuration, so a developer can bypass them locally with environment variables such
as `pnpm_config_engine_strict=false`. CI does not set such variables (D-018 checks workflows and
scripts). Local enforcement against a deliberate override is out of scope.

## D-022

**Title:** Doc 05 Phase 1 exit-gate conflict: §11 vs §13
**Status:** approved — owner amendment/interpretation, 2026-11-27
**Approval evidence:** Owner message "MASTER EXECUTION PROMPT — PHASE 1 REMEDIATION, FORMAL
CLOSURE & PHASE 2 IMPLEMENTATION", Part IV P1-R3: "Phase 1 is the foundation phase defined by
§13, while tenant model and authentication boundary implementation are to be verified through
the Phase 2 gate, provided this interpretation does not conflict with the original five
specification documents."

**The conflict (verified in the PDF; the PDF is unchanged).**

- Doc 05 §11 (phase roadmap table), Phase 1 — Foundation: focus "Project conventions,
  environments, tenant-aware skeleton, contracts, testing and security foundations"; exit gate
  "Build/test gate; **tenant model and auth boundary verified**".
- Doc 05 §13 (phase-specific work packages), Phase 1 — Foundations: "Establish or verify project
  structure, type/validation standards, environments, API conventions, testing, logging, error
  handling and security foundations … Exit: reproducible build/checks and foundation contracts."
- Doc 05 §13 Phase 2 — Tenant and identity: "Define and verify tenant resolution and owner
  account lifecycle, server-side tenant context, permissions, tenant-owned resource policies and
  isolation tests … Exit: isolation/authentication/authorization negative tests."

The §11 Phase 1 gate requires verifying a tenant model and an auth boundary that §13 assigns to
Phase 2. The conflict was not recorded when Phase 1 was implemented: the implementation followed
§13, and S-02 §3 wrongly stated that no contradiction existed (audit F-03).

**Why Phase 1 followed §13.** §13 is the detailed work package; §11 summarizes. The decisions a
tenant model and an auth boundary depend on (ORM, RLS strategy, identity provider, tenant
resolution: G-03 – G-07) were owner-reserved "do not silently lock" items. Building them in
Phase 1 would have meant implementing Phase 2 on assumed answers, which Doc 05 §2 and §8 forbid.

**Decision.** Phase 1's exit gate is §13's: reproducible build/checks and foundation contracts,
plus the security foundations. Verification of the tenant model and the authentication boundary
moves to the **Phase 2 gate**, which already requires "isolation/authentication/authorization
negative tests" (§11 and §13 agree on that). §11's "tenant-aware skeleton" is likewise delivered
in Phase 2.

**Consistency check.** No other document assigns tenant or auth verification to the foundation
stage in a way this contradicts: Doc 01 §19 puts tenant identity, isolation enforcement and the
database model in Phase B (after Phase A foundations); Doc 04 §26 Stage A groups auth with
foundations but is a conceptual sequence governed by Doc 05 (D-001, D-002). The phase order is
unchanged; no requirement is dropped; it moves to the next gate. This is recorded as an
amendment under Doc 05 §17.

## D-023

**Title:** Commit author identity policy (I-03)
**Status:** approved (2026-11-27)
**Approval evidence:** Owner message (Part VI, I-03): "Choose and record an appropriate future
commit author identity policy. Do not rewrite historical commits."

**Decision.**

- Commits produced by an AI implementation agent keep the agent's git identity as author and
  committer (currently `Claude <noreply@anthropic.com>`). The git metadata then records honestly
  which tool produced the change; it does not attribute machine-written code to a person.
- Ownership and accountability are stated in every such commit message by the owner's
  attribution line, `Built by Deepak, assisted by Claude.` (CLAUDE.md). No session links.
- Commits the owner writes themselves use the owner's own git identity.
- Historical commits are not rewritten (it would invalidate every recorded commit id and CI
  reference). I-03 is closed by this policy.

**Alternative considered.** Author = owner, committer = agent. Rejected as the default because it
records the owner as having authored code they did not write; the owner can switch to it by
configuring `user.name`/`user.email` for future sessions and recording a superseding decision.

---

## Phase 2 entry decisions (D-024 – D-031)

**Authorization evidence:** Owner message "MASTER EXECUTION PROMPT — PHASE 1 REMEDIATION, FORMAL
CLOSURE & PHASE 2 IMPLEMENTATION" (2026-11-27), Part IX: resolve G-03 – G-08, G-36 and G-34/G-38
before Phase 2 implementation, evidence-driven, through bounded spikes where possible; Part XII:
ask the owner only for decisions that are outside the authorized scope, change the product,
introduce **a materially new vendor commitment**, or create irreversible external consequences.
Phase 1 was closed first (STATUS.md → "Phase 1 formal closure"). These decisions were taken by
the implementation agent under that delegation; each states its evidence. Any of them can be
superseded by the owner through a new entry.

## D-024

**Title:** G-03 — data access: Kysely on node-postgres; plain-SQL forward-only migrations
**Status:** approved (delegated, Part IX), 2026-11-27
**Evidence:** [`architecture/spikes/g03-g07-postgres-rls-spike.md`](architecture/spikes/g03-g07-postgres-rls-spike.md)
(real PostgreSQL 16, 90/90 PASS, re-run independently).
**Decision.**

- Runtime data access uses **Kysely** (`kysely`, MIT) over **node-postgres** (`pg`, MIT) with a
  `pg.Pool`. Kysely is a typed SQL builder with no engine and no hidden queries; raw SQL remains
  first-class (Doc 01 §9).
- Schema changes are **plain `.sql` files**, forward-only, applied in order by a small migration
  runner in `apps/api` (checksummed, one transaction per file, advisory-locked) as the migration
  role `app_owner`. RLS policies, `FORCE`, grants and functions are ordinary SQL in those files,
  so nothing in the toolchain can hide or silently drop them. A rollback is a new forward
  migration, or a restore (Doc 05 §8 backup/rollback strategy, G-10).
- Every tenant-scoped query runs through a single `withTenant()` helper; no other code may open
  a transaction or set the tenant setting (D-028).

**Prisma (the Doc 01 §9 "proposed baseline") was evaluated and not selected.** It passed the
runtime isolation checks inside interactive transactions, but RLS policies exist only as raw SQL
outside its schema model, its drift detection ignores them (a dropped policy goes unnoticed), its
introspection reports RLS as "not yet fully supported", `migrate dev` needs a shadow database,
and a bare (non-transactional) call silently returns no rows. For a platform whose primary
security property is database-enforced isolation, keeping policies first-class outweighs Prisma's
schema-first workflow. Doc 01 §9 calls Prisma "proposed … subject to architecture
specification", so this is a recorded architecture decision, not a deviation from a requirement.
**Dependency review (Doc 05 §8):** kysely 0.29.9, pg 8.23.1, @types/pg 8.23.1 — MIT, older than
7 days (D-005), no install scripts required.

## D-025

**Title:** G-04 — identity: OpenID Connect architecture behind a provider port
**Status:** architecture **approved** (delegated, Part IX). Vendor: D-032. **Amended by
[D-034](#d-034):** the API no longer accepts `Authorization: Bearer <JWT>` on owner or operator
routes. Identity tokens are verified once, at login, and requests carry a server-side session.
The rest of this entry (OIDC, PKCE, separate trust domains, `(issuer, subject)` mapping,
`jose`, asymmetric algorithms only) stands.
**Decision (architecture).**

- Owners and platform operators authenticate with an external **OpenID Connect** provider using
  the authorization-code flow with PKCE. The platform never stores or verifies passwords and
  never builds its own credential system (no compelling reason to; it would add password
  storage, breach exposure and recovery handling).
- The API is a resource server: it accepts `Authorization: Bearer <JWT>` and verifies signature
  (JWKS, asymmetric algorithms only: RS256/ES256; `none` and HS* rejected), `iss`, `aud`, `exp`,
  `nbf` and a small clock skew. Library: `jose` (MIT), no vendor SDK.
- **Owners and operators are separate trust domains**: different issuer (realm/tenant) or at least
  different client/audience, configured separately. An owner token is never accepted on operator
  routes and vice versa. Operator tokens must show multi-factor authentication (`amr`/`acr`
  claims); owner MFA is strongly recommended and becomes required when the vendor supports it.
- Identity is mapped to a platform account by `(issuer, subject)`; e-mail is not an identifier.
  Membership and permissions are platform data (D-027), never token claims alone.
- Logout and session lifetime are handled by the web BFF (D-030); the API is stateless per
  request.
- An `IdentityVerifier` port isolates the provider. Tests use a local test issuer (generated keys,
  synthetic claims), so Phase 2 can be built and verified without a vendor account.

**Open: the vendor.** Candidates meeting the architecture: managed OIDC services (for example
Auth0/Okta, Microsoft Entra External ID, AWS Cognito, Google Identity Platform) or self-hosted
(Keycloak, Zitadel). Choosing one is a cost, data-residency, contract and exit-strategy commitment
for the owner. Until chosen, no vendor is integrated and no production login exists.

## D-026

**Title:** G-05 — account recovery is delegated to the identity provider
**Status:** approved (delegated, Part IX), 2026-11-27
**Decision.** Recovery (password reset, MFA reset) is performed by the identity provider through a
**verified e-mail** flow; SMS-only recovery is not allowed. Recovery links must be single-use and
short-lived (provider configuration, checked when the vendor is chosen). Operator MFA reset
requires a second operator and is audited. Platform-side: recovery and login endpoints the
platform itself exposes are rate-limited (D-031), responses do not reveal whether an account
exists, and recovery events received from the provider are logged without secrets (D-020).
**Depends on:** the D-025 vendor choice for its concrete configuration.

## D-027

**Title:** G-06 — tenant resolution and server-side tenant context
**Status:** approved (delegated, Part IX), 2026-11-27
**Decision.**

- **Public traffic (MVP): path-based tenant URLs** with a validated slug
  (`^[a-z0-9](?:[a-z0-9-]{1,61}[a-z0-9])$`, reserved words refused). Doc 03 §18 allows paths and
  subdomains, with verified custom domains later (G-21). Paths need no wildcard DNS or
  certificates, keep HSTS `includeSubDomains` possible later, and keep one cookie origin.
- The server resolves the slug to an **active** tenant; unknown, suspended or retired tenants get
  the same tenant-safe "not found" (Doc 03 §3, §20). Internal tenant ids never appear in public
  URLs (Doc 03 §18).
- **Owner traffic: tenant from verified membership, never from the URL alone.** An owner request
  names a tenant; the server checks an active membership of the authenticated account in that
  tenant before any tenant data is read (Doc 04 §3).
- The resolved tenant is an immutable server-side value passed explicitly into `withTenant()`
  (D-028). It is never read back from client input after resolution.
- **Background jobs** carry the tenant id in their payload and open their own `withTenant()`
  transaction; a job without a tenant is refused. **Cache keys** must include the tenant id
  (Doc 03 §17); there is no cache in Phase 2.
- Membership model: an account may hold memberships in several tenants; Phase 2 has one role,
  `owner` (Doc 01 §5: one owner account per business; no staff roles).

## D-028

**Title:** G-07 — PostgreSQL row-level security isolation model, roles and operator access
**Status:** approved (delegated, Part IX), 2026-11-27. **Amended by [D-035](#d-035):**
`SECURITY DEFINER` functions are owned by `app_definer`, not `app_owner`. Operator functions
derive the operator from a session and no longer take an operator id.
**Evidence:** spike (D-024), re-proved by `pnpm test:db` in the repository.
**Decision.**

- **Shared database, shared schema** (`app`), `tenant_id uuid not null` on every tenant-owned
  table (Doc 01 §10 "shared relational database … tenant-aware schema … RLS"). This settles the
  S-02 row 9 PROPOSED model.
- **Roles:** `app_owner` owns schema and tables and is used only by migrations; `app_runtime`
  (LOGIN, NOSUPERUSER, NOBYPASSRLS, NOINHERIT, not an owner, DML grants only, no TEMP/CREATE) is
  the only role the API uses; `app_operator` (NOBYPASSRLS) is the platform-operator path. No
  application role is a superuser or has BYPASSRLS.
- **Every tenant-owned table:** `ENABLE` and `FORCE ROW LEVEL SECURITY`; policy USING and WITH
  CHECK `tenant_id = app.current_tenant_id()` in the InitPlan-friendly form; an index on
  `tenant_id`. A database test asserts that every table with a `tenant_id` column has RLS,
  `FORCE` and a policy, so a forgotten policy fails CI.
- **Tenant context:** `set_config('app.tenant_id', <validated uuid>, true)` inside the
  transaction opened by `withTenant()`, once, as the first statement. Session-level `SET` and
  `set_config(..., false)` are forbidden (checked by a test that scans the API source). Missing,
  empty or malformed context fails closed.
- **Operator access** (Doc 01 §6, Doc 04 §3): no BYPASSRLS role. Cross-tenant operator actions go
  through `SECURITY DEFINER` functions owned by `app_owner`, executable only by `app_operator`,
  each taking an operator id and a reason and writing an audit record (Phase 2: tenant
  provisioning and lifecycle). Because an in-database audit row rolls back with its transaction,
  the API also emits a structured log entry before the call; the shipped log is the trail of
  record (G-32).
- **Tests:** negative isolation tests against real PostgreSQL in CI (Doc 05 §9), including pool
  reuse, concurrency and missing context.

## D-029

**Title:** G-08 — runtime secrets management
**Status:** approved (delegated, Part IX), 2026-11-27
**Decision.**

- Secrets (database passwords, identity-provider client secrets) are **injected at runtime as
  environment variables** by the deployment platform's secret store (concrete store chosen with
  G-09). They are never committed, never baked into an image, never in `.env.example` with real
  values, and never logged: the env schema reports names only (P-107) and redaction covers URL
  credentials (D-020).
- **Separate credentials per role.** The API runtime receives only the `app_runtime` connection
  string (`API_DATABASE_URL`). The migration job alone receives the `app_owner` connection string
  (`MIGRATION_DATABASE_URL`). The API process never holds migration credentials.
- **CI** uses synthetic, job-local credentials for a throwaway database; no real secrets exist
  in CI. GitHub environment secrets are reserved for future deployment jobs (Phase 10).
- **Local development** uses a gitignored `.env` with synthetic values.
- **Rotation:** credentials are rotatable without code changes (restart with new values);
  database roles support dual-password rotation by role recreation. The rotation runbook is part
  of Phase 10 with G-09/G-10.

## D-030

**Title:** G-36 — sessions through a server-side web BFF; API CORS stays credential-free
**Status:** approved (delegated, Part IX), 2026-11-27. **Refined by [D-034](#d-034):** the
session is stored server-side in PostgreSQL. The cookie holds only an opaque token, not an
encrypted session. CORS stays credential-free.
**Decision.**

- The browser never holds identity tokens. The Next.js server (`apps/web`) acts as a
  backend-for-frontend: it runs the OIDC code flow, keeps the session server-side in an
  encrypted, `HttpOnly`, `Secure`, `SameSite=Lax`, host-only cookie, and calls the API
  server-to-server with the bearer token.
- Therefore the API keeps **`credentials: false` CORS** (D-019); no credentialed cross-origin
  browser request is ever needed. Production CORS origins stay empty unless a browser must call
  the API directly.
- **CSRF:** state-changing BFF routes require `SameSite=Lax` plus an `Origin`/`Host` check
  (and a CSRF token if a non-GET form is ever cross-site reachable). Logout clears the cookie and
  ends the provider session (RP-initiated logout).
- The BFF login flow is built when an owner-facing route first needs it; until the D-025 vendor is
  chosen, the API's token verification is tested against a local test issuer.

## D-031

**Title:** G-34/G-38 — rate limiting and request-cost controls
**Status:** approved (delegated, Part IX), 2026-11-27
**Decision.**

- **Bounded processing first** (audit F-01): body limit 100 KB, Node's 16 KB header limit, bounded
  logging, and no unbounded work per request.
- **Application rate limiting in-process** (fixed-window counters with a bounded key table) for
  authentication-relevant and tenant-resolution endpoints, keyed by route plus client address and,
  where present, account; responses are `429 TOO_MANY_REQUESTS` in the error envelope with
  `Retry-After`. No Redis: Doc 01 §9 introduces it only when justified.
- **Multi-instance limitation (recorded):** in-process limits are per instance. Before running
  more than one API instance, either an edge/load-balancer limit or a shared store is added
  (Phase 10, with G-09). The client address used for keys comes from the socket unless a trusted
  proxy is explicitly configured; `X-Forwarded-For` is not trusted by default.
- Credential-guessing protection for login itself is the identity provider's responsibility
  (D-025, D-026).

**Amended by [D-037](#d-037) (2026-11-27).** The table below describes the M2.5 implementation.
Its budgets were in fact per controller, not per group (audit D-01: operator 60/min, not 30). D-037
restores the approved per-group budgets and replaces the guard with middleware. The limits
themselves are unchanged.

**Implementation (M2.5, 2026-11-27).** `apps/api/src/infrastructure/rate-limit/`:

| Group           | Routes                      | Default limit (per instance) | Key                    |
| --------------- | --------------------------- | ---------------------------- | ---------------------- |
| `public-tenant` | `GET /public/tenants/:slug` | 120 / minute                 | group + socket address |
| `owner`         | `/owner/*`                  | 120 / minute                 | group + socket address |
| `operator`      | `/operator/*`               | 30 / minute                  | group + socket address |

- The guard runs **before** authentication, so failed authentication attempts consume the
  budget (token guessing is limited before any verification work).
- Unknown and malformed tenant slugs consume the same budget as valid ones.
- Bounded key table (50,000 keys). **Fail closed for new keys when it is full of live keys**:
  failing open would let a client bypass limits by rotating source addresses; existing keys
  keep their budgets. Expired keys are evicted first.
- 429 responses use the error envelope plus `Retry-After`, and keep the security headers.
- Logs record `rate_limited` with the group and reason only, **never the client address**
  (D-020).
- **Not distributed.** Each instance counts on its own: N instances allow up to N × limit.
  `X-Forwarded-For` is not trusted, so behind a reverse proxy all clients would share the
  proxy's key until a trusted-proxy setting exists. Both must be resolved before running more
  than one instance or deploying behind a proxy (Phase 10, with G-09). Limits reset when the
  process restarts.

---

## D-032

**Title:** Identity provider — ZITADEL Cloud, EU instance, OpenID Connect
**Status:** **approved by the owner as the authorized direction for technical validation and
implementation — conditional.** Production use is **not** approved until the conditions below
are verified and recorded.
**Approval evidence:** Owner message (2026-11-27): "ZITADEL Cloud, EU deployment, using OpenID
Connect (OIDC). Treat this as the authorized direction for technical validation and
implementation planning, subject to verification of contractual EU data residency, plan
capabilities, pricing, quotas, security requirements, licensing implications, export/recovery and
exit strategy before production use."
**Evidence:** [`architecture/spikes/zitadel-cloud-verification.md`](architecture/spikes/zitadel-cloud-verification.md).

**Decision.**

- ZITADEL Cloud is the OIDC provider for both trust domains (D-025), on one **EU** instance:
  an **operators** organization with "Force MFA" (not the local-users-only variant), its own
  project and web client; an **owners** project and web client. Self-registration off;
  e-mail-based automatic account linking off; Development mode off in production.
- ZITADEL is used **only** for authentication. The application remains the source of truth for
  tenants, memberships, owner authorization, operator separation, tenant lifecycle and
  suspension, application permissions and session policy (D-027, D-028, D-030). ZITADEL
  organizations, roles and grants are **not** used as tenancy or authorization data.
- No ZITADEL-specific code: integration is standard OIDC configured by environment variables
  (issuer, client ids, audiences, extra scopes such as
  `urn:zitadel:iam:org:project:id:{projectId}:aud`). The `IdentityVerifier` port and the web
  login use only standard discovery, JWKS, PKCE, state, nonce and RP-initiated logout.

**Conditions before production (owner to verify and record).** All eight items in the
verification record's "must be confirmed contractually" list. In particular the DPA currently
**permits processing outside the EU**, so EU residency is not yet a contractual guarantee.

**Alternatives considered.** Auth0/Okta, Microsoft Entra External ID, AWS Cognito, Google
Identity Platform (managed; generally non-EU-headquartered vendors), Keycloak (self-hosted;
operating burden). ZITADEL's EU location, Swiss operator, open-source core (exit to self-hosting)
and standard OIDC were the owner's reasons.

**Residual risks.** Residency not contractual (above). `amr` exists only in ID tokens (handled by
D-033). Token lifetimes are instance-wide. Signing keys can rotate without notice (JWKS cached
and refreshed on unknown `kid`, handled by `jose`). Cloud rate limit is per IP. Passkeys are not
exportable (exit would require passkey re-enrolment). AGPL-3.0 core: no obligation while used as
a service; self-hosting a modified version would trigger AGPL obligations.

## D-033

**Title:** M2.6 web login — BFF session design and operator MFA evidence
**Status:** **superseded by [D-034](#d-034)** (2026-11-27). Was: approved (delegated, Part IX;
refines D-025 and D-030). Kept unchanged below as history. The independent audit showed its
operator proof could be satisfied by one ID token (C-01) and was not bound to the access token
(C-02), and the owner ruled that sessions must be revocable and server-side (E-03).

**Operator MFA evidence (amends D-025).** ZITADEL carries `amr` only in the ID token. The API
therefore accepts an operator request only with **both**:

1. `Authorization: Bearer <access token>` — operator issuer and operator API audience; and
2. `X-Authentication-Proof: <ID token>` — same issuer and **same subject**, audience = the operator
   web client id, `amr` contains `mfa`, and `auth_time` within the configured maximum age.

Where an identity provider puts `amr` in access tokens, the proof is not configured and the API
checks `amr` on the access token instead (the D-025 behaviour). Either way the API itself
enforces operator MFA; the provider's "Force MFA" policy is a second layer, not the only one.

**Sessions (refines D-030).** "Server-side session" here means the session is created, held and
used only by the web server: the browser receives a single encrypted, authenticated cookie
(JWE, A256GCM, key from `WEB_SESSION_SECRET`) that its JavaScript cannot read (`HttpOnly`),
sent only over TLS (`Secure`), not cross-site (`SameSite=Lax`), host-only. Tokens never reach
browser JavaScript. It is **stateless**: there is no session table, because the web app has no
database access (D-012) and a store would need new infrastructure.

- Lifetime: the shorter of the access token's expiry and an absolute maximum (owners 8 h,
  operators 1 h). No refresh tokens are requested; on expiry the user signs in again (silently if
  the provider session is still valid).
- Invalidation: logout deletes the cookie and calls the provider's end-session endpoint;
  rotating `WEB_SESSION_SECRET` invalidates every session. **Residual:** a stolen cookie stays
  valid until its expiry; account-level revocation at the provider takes effect at token expiry.
  Business revocation is immediate regardless, because the API checks tenant status and
  membership on every request (D-027). A revocable server-side store is recorded as a follow-up
  for the owner (Phase 6/10).
- Login transaction: `state`, `nonce` and a PKCE (S256) verifier are generated per login and kept
  in a separate encrypted, 10-minute, path-scoped cookie; the callback checks all three.
- CSRF: logout is POST-only and requires `Origin` to equal the configured public origin; there
  are no other state-changing web routes in Phase 2. Redirect URIs are built from the configured
  public origin, never from request headers.
- Library: `openid-client` 6.x (MIT, certified OpenID RP library by the `jose` author) instead of a
  hand-written protocol implementation.

---

## Phase 2 audit remediation decisions (D-034 – D-038)

**Authorization evidence:** owner message "Phase 2 Audit Remediation — Owner Authorization &
Controlled Engineering Execution" (2026-11-27). It contains two binding owner decisions:

- **E-01:** "Implement the owner account lifecycle now. Do not defer it."
- **E-03:** "Require revocable server-side sessions … Prefer a PostgreSQL-backed server-side
  session store".

It also requires C-01, C-02, A-01, D-01 and B-01 to be remediated, and authorizes C-03, A-02 –
A-05, B-02 – B-04 and the rate-limit topology work.

The technical designs below were made by the implementation agent under that authorization. Each
records its evidence. The source audit is
[`audit/phase-2-independent-audit-report.md`](audit/phase-2-independent-audit-report.md); the
plan is [`architecture/phase-2-remediation-plan.md`](architecture/phase-2-remediation-plan.md).

## D-034

**Title:** Revocable server-side sessions; identity tokens verified once at login; operator MFA
as a session property
**Status:** approved (owner decision E-03; design delegated) — implemented, 2026-11-27.
Supersedes D-033 and amends D-025 and D-030.
**Evidence:**

- [`architecture/spikes/zitadel-token-contract.md`](architecture/spikes/zitadel-token-contract.md),
  confirmed against ZITADEL source code. With ZITADEL's defaults, an ID token's `aud` contains
  the project id, which is the API audience. This is why C-01 was real.
- Tests: `apps/api/src/modules/identity/login-verifier.test.ts` (28) and
  `sessions.db.test.ts` (25).
- Browser e2e: `tests/e2e/login.spec.ts`.

**Decision.**

1. **Login.** The web BFF runs the OIDC code flow (PKCE S256, state, nonce, `max_age` for
   operators). It then sends the ID token and the access token **once**, server to server, to
   `POST /auth/sessions` with the BFF credential. It keeps neither token. The API verifies
   `login-verifier.ts`:
   - **ID token:** `iss`; `aud` contains the web client; `azp` = the web client; `nonce` present;
     `iat` no more than 300 s old; `at_hash` = hash of **this** access token.
   - **Access token:** a JWT (opaque tokens are refused); same `iss` and `sub`; `aud` contains
     the API audience; `client_id` (or `azp`) = the web client; **no** `nonce`, `at_hash`,
     `auth_time` or `amr`; not the same string as the ID token.
   - **Both:** RS256/ES256 only; size ≤ 8 KB; 30 s clock skew.
   - **Operators:** `amr` contains `mfa`, and `auth_time` is no older than
     `API_OPERATOR_MFA_MAX_AGE_SECONDS` (≤ 3600).
2. **Replay.** The SHA-256 of each ID token is recorded in `app.consumed_id_tokens`. An ID token
   can create one session, ever.
3. **Session store (PostgreSQL, `app.sessions`).**
   - The token is 256 bits from the CSPRNG. Only its SHA-256 is stored.
   - The session is bound to an account of one kind, and records MFA, `auth_time`, client and
     the provider's `sid`.
   - **Absolute expiry:** owners at most 8 h; operators at most 1 h and at most `auth_time` +
     the MFA maximum age; never later than the access token. The database enforces the same
     ceilings with its own clock (CHECK constraints plus `least()` in `session_create`).
   - **Idle expiry** is renewed on use (at most every 30 s), never past the absolute expiry.
     Defaults are owners 1800 s (30 min) and operators 900 s (15 min), configurable within
     bounds. **Approved by the owner on 2026-11-28 (D-039).**
   - An operator session without MFA cannot exist (CHECK `sessions_operator_mfa`).
4. **Every authenticated request.**
   - Owner and operator routes accept only `Authorization: Session <token>` **and** the BFF
     credential.
   - Each must appear exactly once (duplicates are counted from the raw headers) and in an exact
     format.
   - The session is validated in the database on every request, so revocation is immediate and
     consistent across API instances.
   - `Authorization: Bearer` and `X-Authentication-Proof` are no longer accepted anywhere.
5. **Revocation.**
   - Logout.
   - Rotation: a new login revokes the browser's previous session (session-fixation
     protection).
   - Account deactivation, identity unlink and link.
   - Ownership transfer: both the old and the new owner.
   - Owner membership revocation.
   - Tenant suspension and retirement (that tenant's owner).
6. **Cookie.** `__Host-platform-session=<kind>.<token>`: Secure, HttpOnly, SameSite=Lax, Path=/,
   host-only; Max-Age = the absolute expiry. Browser JavaScript can read nothing. The only
   other cookie is the sealed 10-minute login transaction (JWE dir/A256GCM, key =
   `WEB_SESSION_SECRET`, exactly 32 bytes).
7. **Logout** revokes the session at the API first, then ends the provider session with
   `client_id` and `post_logout_redirect_uri`. No ID token appears in the URL (C-06).

**MFA semantics.** "MFA" means the identity provider's ID token asserts `amr` ∋ `mfa`. With
ZITADEL that means two or more factors were verified, according to its code. The API checks this
once, at login. The session's absolute expiry is bounded by `auth_time` + the maximum age, so MFA
freshness holds for the session's whole life.

**Verified vs assumed.** The ZITADEL token shapes are confirmed in ZITADEL's source code, not on
a live ZITADEL Cloud tenant (pre-production item PP-03). Tests use a local issuer that mimics
those shapes.

**Limitations.**

- The BFF credential is a shared static secret. Rotating it requires restarting both apps;
  mTLS or a signed client assertion would be stronger.
- **The database trusts the API's token verification (independent review R2-01).**
  `session_create` takes the identity, the MFA flag and `auth_time` from its caller. The
  `app_runtime` credential **alone** can therefore mint a session, including an MFA operator
  session, for any existing active account.
  - Acting as an operator then needs the separately held `app_operator` credential as well.
  - B-03 is therefore **strengthened but not eliminated**: the caller can no longer simply name
    an operator id; forging an operator action needs both credentials.
  - A database that verifies the provider's signature itself (or a signed assertion from the
    API) would be required to close it fully (residual risk R-04).
- **The session hash is the credential at the database layer (R2-06).** The operator
  functions accept the stored SHA-256, so anyone who can read `app.sessions` (only `app_definer`
  or a superuser) holds live session credentials. "Only a hash is stored" protects the HTTP
  token against a leak of the table to readers without those privileges; it does not protect
  against a database superuser.
- The provider-side SSO session can outlive a local revocation until its own expiry. Back-channel
  logout is supported by ZITADEL but not implemented (pre-production item PP-07).

## D-035

**Title:** Database privilege model: definer role, no owner row access, restrictive backstops,
function defaults, append-only audit, startup allowlist, migration identity
**Status:** approved (owner remediation authorization; design delegated) — implemented,
2026-11-27. Amends D-028.
**Evidence:**

- `apps/api/migrations/0005_definer_role_and_hardening.sql` and `0006_*.sql`.
- Tests: `catalog.db.test.ts` (16), `role-check.db.test.ts` (22) and `migrate.db.test.ts` (14).
- Mutation checks M-05 to M-10 (STATUS.md).

**Decision.**

- **`app_definer`** is a new role: NOLOGIN, NOINHERIT, not a superuser, no BYPASSRLS. It is
  created by environment provisioning, like the other roles.
  - It owns every `SECURITY DEFINER` function.
  - It holds the only cross-tenant policies, one per command its functions need: no `DELETE` on
    tenant data, and only `SELECT`/`INSERT` on the audit table.
  - Only `app_owner` is a member, `WITH INHERIT FALSE, SET TRUE`, which is needed to hand over
    function ownership.
- **`app_owner`** (migrations) keeps DDL authority but has **no row policy**. Under `FORCE` it
  reads and writes no rows, so a view it creates leaks nothing (A-02).
- **Restrictive** tenant policies on `tenants` and `memberships` for `app_runtime` and
  `app_operator`: an extra permissive policy can never widen runtime access (A-03).
- **`ALTER DEFAULT PRIVILEGES FOR ROLE app_owner REVOKE EXECUTE ON FUNCTIONS FROM PUBLIC`**
  (A-04).
- **Audit trail.** `operator_audit` refuses UPDATE, DELETE and TRUNCATE by trigger, even for a
  superuser. The owner's own privileges for them are revoked (B-04). Audit rows record the
  operator **account** and **session** derived inside the database (B-03), a unique
  `operation_id` (B-02), the target account and details.
- **Catalog test** (`catalog.db.test.ts`). The CI test fails on any:
  - table without ENABLE+FORCE RLS;
  - view without `security_invoker`;
  - materialized or foreign relation;
  - policy for another role;
  - runtime policy whose expression is not exactly the canonical tenant expression;
  - missing restrictive backstop;
  - function executable by PUBLIC or by a role outside its reviewed grant list;
  - `SECURITY DEFINER` function not owned by `app_definer` or without the pinned `search_path`;
  - function body calling `set_config`/`SET ROLE`;
  - missing default-privilege revoke;
  - mutable audit;
  - membership of `app_definer` other than `app_owner`.
- **Startup role check** (`assertSafeRuntimeRole(db, 'runtime' | 'operator')`, fail-closed). It
  is structural, not a name comparison. It refuses:
  - superuser, BYPASSRLS, CREATEROLE, CREATEDB, REPLICATION;
  - **any** role membership, direct or indirect (`pg_auth_members`, `pg_has_role(… 'MEMBER')`);
  - ownership of any non-system object or of the database;
  - database CREATE/TEMP; CREATE on any schema;
  - a preset `app.tenant_id`, or preset `role`, `session_authorization`, `row_security` or
    `app.*` settings;
  - `current_user ≠ session_user`; `row_security ≠ on`;
  - and its **effective** table, sequence and function privileges must equal the per-pool
    allowlist in `role-policy.ts` exactly. Extra or missing privileges both refuse startup.
- **Migration runner.** It refuses unless the connected role owns the database and is not a
  superuser, BYPASSRLS or CREATEROLE, and has not switched role. It refuses new files that sort
  before an applied one. It refuses top-level transaction control or role switches in a file.
  It verifies afterwards that its own transaction survived.

**Limitations (accepted, recorded).**

- `app_owner` remains the DDL authority (residual risk R-03).
  - It can **erase the audit trail in three statements without dropping anything** (independent
    review R2-08): `ALTER TABLE … DISABLE TRIGGER`, `GRANT TRUNCATE` to itself, then `TRUNCATE`.
  - It can also alter policies or `SET ROLE app_definer`. Since migration 0007 (review R2-07),
    the definer can no longer **create** objects, so a view or function created that way is
    refused.
  - The in-database audit is append-only against every **application** path. It is **not**
    tamper-proof against the migration credential. This is mitigated by review, the CI catalog
    test (which also requires the triggers to be enabled) and the migration identity check, not
    prevented.
  - True append-only audit needs the shipped log (G-32, pre-production item PP-05). The
    migration credential must be held more tightly than the runtime credentials (D-029).
- Foreign-key checks against `operator_audit` mean tenants and accounts cannot be deleted (they
  are never deleted; they are retired or deactivated).
- Production role provisioning is not in the repository (D-029, G-09). The provisioning steps in
  `apps/api/test/db/provision.ts` are the reference.

## D-036

**Title:** Owner account lifecycle and the active-tenant ownership invariant
**Status:** approved (owner decision E-01; design delegated) — implemented, 2026-11-27
**Evidence:** migration `0006`; `operator-lifecycle.db.test.ts` (29); mutation M-13.
**Decision.**

- Accounts have a status, `active` or `deactivated`. An identity (`issuer`, `subject`) can be
  unlinked (both NULL). An active account must be linked (CHECK).
- **Invariant.** Every **active** tenant has exactly one active owner membership, whose account
  is active and linked. "At most one active owner" is a partial unique index (E-10). The rest is
  enforced by the operator functions under row locks:
  - Deactivating or unlinking an account that owns an active tenant is refused (PTO01).
  - Revoking the owner of an active tenant is refused: suspend it first, or transfer instead.
  - Reactivating a tenant requires an active, linked owner.
- **Operations** are operator-only, MFA session, audited, and compare-and-set on the expected
  state (PTC01 on stale state):
  1. Set account status (deactivate or reactivate). Reactivation requires a linked identity.
  2. Revoke owner membership.
  3. Unlink identity: the account becomes deactivated and all its sessions end.
  4. Link identity: only to an unlinked account; the identity must not be bound to any account
     (PTB01). The account **stays deactivated**: two-step re-linking with an explicit, audited
     reactivation.
  5. Transfer ownership: compare-and-set on the current owner (NULL = none). The new owner must
     not be an operator identity (PTK01) or a deactivated account (PTS01). The old and new
     owners' sessions are revoked.
  6. Read tenant/owner and read account, as inputs to compare-and-set.
- **Takeover prevention.**
  - Only an MFA operator session can act.
  - Compare-and-set prevents blind transfers.
  - An identity already bound elsewhere cannot be attached.
  - E-mail is never an identifier.
  - Owner identities must come from the configured owner issuer (E-11).
- **Concurrency.** Row locks (`FOR UPDATE` / `FOR SHARE`) serialise transfer, deactivation and
  reactivation. Tests run concurrent transfers (exactly one wins) and deactivate-vs-reactivate
  races (never an active tenant with an inactive owner).
- **Out of scope (unchanged):** self-service account recovery stays with the identity provider
  (D-026). An owner UI is Phase 6. Operator account provisioning is a separate open item
  (E-05, pre-production item PP-09).

## D-037

**Title:** Rate limiting — pre-parse middleware, one shared budget per group, trusted-proxy model
**Status:** approved (owner remediation authorization) — implemented, 2026-11-27. Amends D-031.
The D-031 limits are unchanged.
**Evidence:** `rate-limit.db.test.ts` (13), `client-address.test.ts`; mutation M-11.
**Decision.**

- **One limiter per process**, applied as Express middleware **before body parsing** and before
  any authentication or database work (D-01, D-02).
  - Groups are classified from the normalised path (decoded, lower-case, repeated slashes
    collapsed), so case or slash variants share a budget.
  - Only `/health` and `/health/ready` are unlimited. Unknown paths use the public budget.
  - A new `session` group (60/min) covers `/auth/sessions`.
- **Body.** JSON only, at most 32 KB (urlencoded is no longer parsed, B-08). This is below the
  D-031 bound of 100 KB.
- **Client identity.**
  - The socket address, unless the peer is in `API_TRUSTED_PROXIES` (exact IPs/CIDRs). Then
    `X-Forwarded-For` is read right-to-left, skipping trusted hops.
  - The BFF's `X-Platform-Client-Address` is honoured only with a valid BFF credential.
  - Spoofed headers from untrusted peers are ignored.
  - IPv6 is keyed by `/64` (D-04, D-05).
- **Memory.** Insertion-ordered table with O(1) amortised eviction. Fail closed when full of
  live keys. The capacity `Retry-After` comes from the oldest window (D-03, D-06).
- **Fail-closed capacity (review R2-03).** When the 50,000-key table is full of live keys,
  every **new** client in every group is refused until windows expire. About 12,500 IPv6 /64s
  are enough (one /48 holds 65,536). This is a deliberate fail-closed choice (failing open would
  let address rotation bypass every limit), but it is a denial-of-service lever. An edge
  limiter is required (PP-04).
- **Behind the BFF without a forwarded address (review R2-04),** every browser shares the BFF's
  key for the `session` and `owner` groups. The web side therefore requires
  `WEB_TRUSTED_PROXY_HOPS` to be set explicitly in staging and production. A wrong hops value
  lets a client choose the forwarded address; this is a deployment responsibility (PP-04).
- **Not distributed (recorded honestly).** Limits are per instance. N instances allow N × limit,
  and limits reset on restart. An edge or shared-store limiter is required before more than
  one instance (pre-production item PP-04).

## D-038

**Title:** Web login abuse controls
**Status:** approved (owner remediation authorization C-03) — implemented, 2026-11-27
**Evidence:** `apps/web/src/auth/handlers.test.ts`, which reproduces the 500-callback
amplification; mutation M-12.
**Decision.**

1. **Per-client limit** on `/auth/<kind>/login` and `/callback`: 30/min, checked **before** the
   global limit, so refused requests never consume the shared budget (independent review
   R2-02).
   - The client address comes from `X-Forwarded-For` only with `WEB_TRUSTED_PROXY_HOPS` > 0.
     Next.js keeps a client-supplied header, so a directly exposed server trusts none.
   - Clients with an unknown address are not put in one shared bucket (that would let one
     attacker lock everyone out); only the global limit applies to them.
   - `WEB_TRUSTED_PROXY_HOPS` must be set explicitly in staging and production (R2-04).
2. **Global per-instance limit** on the same routes: 1200/min.
3. **Global cap on outbound token requests:** `WEB_TOKEN_REQUESTS_PER_MINUTE`, default 600 =
   10/s per instance, below ZITADEL Cloud's 50 req/s per IP.
4. **Single-use login transactions.** Each sealed login cookie carries a random id and completes
   at most one callback (bounded in-memory set, fail closed).
5. **Local checks before any provider call:** exactly one `state` equal to the transaction's,
   exactly one well-formed `code` (8–512 printable ASCII), no `error`.
6. **Discovery failures** back off for 30 s.

**Limitations.** A distributed flood can still exhaust the global limit (it bounds provider
traffic; it cannot tell legitimate users from attackers without client identity). An edge limiter
with real client addresses is required (PP-04). These controls are per instance. The single-use
set is per instance, so with several web
instances a login cookie could be redeemed once per instance. The API's ID-token replay table
still allows only one session per login, and the global caps still bound provider traffic
(pre-production item PP-04).

## D-039

**Title:** Phase 2 formal closure — owner acceptance of residual risks R-01 – R-08 and approval
of operational defaults
**Status:** approved (owner), 2026-11-28.
**Approval evidence:** owner message "Phase 2 — Owner Acceptance and Final Closure Instructions"
(2026-11-28). It accepts the Phase 2 remediation subject to a final closure gate on commit
`8016cc8`. That gate passed: see
[`audit/phase-2-remediation-report.md`](audit/phase-2-remediation-report.md) §26 and STATUS.md
"Phase 2 formal closure".

**Decision.**

1. **Accepted residual risks R-01 – R-08**, exactly as recorded in the remediation report §21,
   for **Phase 2 closure only**. This is **not** production approval. Each risk keeps its
   pre-production blocker:

   | Risk | Summary                                                     | Blocker              |
   | ---- | ----------------------------------------------------------- | -------------------- |
   | R-01 | Same-system authorship                                      | PP-10                |
   | R-02 | Token shapes verified in source code only                   | PP-01, PP-02, PP-03  |
   | R-03 | Migration role is the DDL authority and can erase the audit | PP-05, PP-08         |
   | R-04 | The runtime credential can mint sessions                    | PP-08, PP-11         |
   | R-05 | Instance-local limits                                       | PP-04                |
   | R-06 | Provider SSO outlives a local revocation                    | PP-07                |
   | R-07 | In-flight request during revocation                         | inherent, no blocker |
   | R-08 | Static BFF credential                                       | PP-11                |

2. **Approved defaults.** They must not be changed silently: a change needs a new decision.

   | Setting                             | Value                     | Where enforced                                            |
   | ----------------------------------- | ------------------------- | --------------------------------------------------------- |
   | Owner idle session timeout          | **30 minutes**            | `API_OWNER_SESSION_IDLE_SECONDS`, default 1800 (D-034)    |
   | Operator idle session timeout       | **15 minutes**            | `API_OPERATOR_SESSION_IDLE_SECONDS`, default 900 (D-034)  |
   | Web login per-client limit          | **30 requests/minute**    | `apps/web/src/auth/handlers.ts` (D-038)                   |
   | Web login global limit              | **1,200 requests/minute** | `apps/web/src/auth/handlers.ts` (D-038)                   |
   | Identity-provider token-request cap | **600 requests/minute**   | `WEB_TOKEN_REQUESTS_PER_MINUTE`, default 600 (D-038)      |
   | Maximum request body                | **32 KB**                 | `JSON_BODY_LIMIT` in `apps/api/src/create-app.ts` (D-037) |

   These are the values present in the code at `8016cc8`; none was altered by this decision.

3. **Pre-production blockers PP-01 – PP-11 remain open.** None is resolved, waived or implied
   satisfied by Phase 2 closure.
4. **Outstanding workflows, recorded as is:**
   - Owner invitation flow: not implemented; its design is unapproved (SEQ-1) and belongs to its
     designated future phase (G-48).
   - Operator-account provisioning: pre-production blocker PP-09 (G-47); no procedure is
     invented or approved without a separate review.
   - An external human or third-party security review is still required before production
     (PP-10, G-49).
5. **Verdict recorded:** **PASS WITH CONDITIONS.**

---

## D-040

**Title:** Phase 3 (Customer Platform Foundation): owner decisions O-1 – O-10 and implementation
authorization
**Status:** approved (owner), 2026-11-28.
**Approval evidence:** owner message "Phase 3 — Owner Decisions and Implementation Authorization"
(2026-11-28). It answers the planning report's decisions O-1 – O-10 and authorizes Phase 3
implementation under the reconciled plan
([`architecture/phase-3-plan.md`](architecture/phase-3-plan.md)).

| ID   | Decision                                                                                                                                                                                                                                                                      |
| ---- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| O-1  | A non-canonical slug (wrong case, encoded, reserved, malformed) returns the **same tenant-safe 404**. It is never redirected or normalized into a valid tenant route.                                                                                                         |
| O-2  | Launch locales: **English (`en`) and Hungarian (`hu`)**. English is the platform default and the fallback. Locale configuration is **platform-wide**: no tenant locale storage in the database in Phase 3. No right-to-left requirement at launch. Resolves G-23 for Phase 3. |
| O-3  | Governed **platform design tokens and one default theme preset**. No tenant theme selection, storage, customization UI or schema in Phase 3 (G-16 stays open for the tenant schema).                                                                                          |
| O-4  | Keep the **four-tab navigation** (Home, Menu, Offers, Info). Pages whose content is not yet available show deliberate, polished, honest empty or unavailable states. No broken links, unfinished placeholders or misleading content.                                          |
| O-5  | Content delivery means the **mechanism and contract seam only**, using provisioned tenant identity and platform configuration. No owner-managed or unpublished content is exposed.                                                                                            |
| O-6  | **Dynamic rendering with `private, no-store`** responses. No shared page, tenant or public-data cache in Phase 3. Resolves G-37 for Phase 3.                                                                                                                                  |
| O-7  | Keep **`noindex`** (D-009) through Phase 3.                                                                                                                                                                                                                                   |
| O-8  | Add and evaluate **`@axe-core/playwright`** as a development dependency, under D-005 dependency governance.                                                                                                                                                                   |
| O-9  | Tokens and UI components stay in **`apps/web`**. No `packages/ui` in Phase 3.                                                                                                                                                                                                 |
| O-10 | Locale is resolved from an **explicit choice (session cookie) and `Accept-Language`**, with the approved fallback. No locale segment in URLs.                                                                                                                                 |

**Additional owner constraints (binding):**

1. **Locales:** a properly typed platform string catalogue for `en` and `hu`, with no silent
   fallback to untranslated hard-coded strings.
2. **Empty states:** art-directed, real responsive UI.
3. **Mandatory gates:** accessibility, keyboard navigation, responsive behaviour and visual
   inspection. Screenshots at 320, 390, 768 and 1280 px are generated and actually inspected, and
   visual defects are fixed before closure.
4. **Isolation and security:**
   - strict tenant isolation, with no leakage, identity spoofing, host-header routing,
     cache contamination or lifecycle disclosure;
   - all Phase 1 and Phase 2 invariants kept.
5. **Boundaries and evidence:**
   - PP-01 – PP-11 stay open, and Phase 3 does not claim production approval;
   - the PDFs are immutable;
   - nothing from Phase 4 or later is implemented;
   - no unverified claims.

**Not authorized:** production deployment, release, merging, or anything else requiring separate
approval.

## D-041

**Title:** Phase 3 engineering record. It covers configuration hardening, dependency review,
loading feedback, the default preset, and the decisions still open for the owner.
**Status:** **accepted** with the Phase 3 closure acceptance (owner, 2026-11-28; see
[D-042](#d-042)). Open decisions OD-1 and OD-2 below were decided in D-042. None of this is
production approval; PP-01 – PP-11 stay open.
**Context:** these items arose while implementing and verifying Phase 3 (M3.1 – M3.6). They
include findings of the M3.6 separate-context review (see
[`audit/phase-3-report.md`](audit/phase-3-report.md)). Each stays inside D-040 and the
Phase 1–2 invariants. None changes an API contract, the database schema or the architecture.

1. **Web configuration in staging and production (`apps/web/src/env.ts`).** The web app refuses
   to start unless all of these hold, **with or without login configured**:
   - `WEB_API_ORIGIN`, `WEB_PUBLIC_ORIGIN`, `WEB_API_BFF_CREDENTIAL` and `WEB_TRUSTED_PROXY_HOPS`
     are set;
   - both origins use https.

   **Rationale:**
   - The public pages call the API.
   - The locale switch checks `Origin` against the public origin.
   - Per-visitor API limits need the BFF credential (D-037).
   - Before M3.6, a public-only deployment could use plain http origins and send the BFF
     credential and visitor addresses in clear text. This was review finding 1, fixed.

2. **Visitor attribution (`apps/web/src/http/client-address.ts`).** Only the right-most
   `WEB_TRUSTED_PROXY_HOPS` entries of `X-Forwarded-For` are read. A client that prepends any
   number of entries can no longer push itself into the shared "unknown" bucket (review
   finding 2, low part). This applies to login (D-038) and to the public pages.
3. **Dependency review (Doc 05 §8; D-005, D-040 O-8).** All are dev-only (test workspace) and
   arrived through pnpm with the minimum-release-age policy intact; the lockfile passed its
   supply-chain check.

   | Package                | Version | Licence | Published  | Install scripts | Notes                                                                                                  |
   | ---------------------- | ------- | ------- | ---------- | --------------- | ------------------------------------------------------------------------------------------------------ |
   | `@axe-core/playwright` | 4.14.0  | MPL-2.0 | 2026-10-15 | none            | Pulls in `axe-core`                                                                                    |
   | `axe-core`             | 4.14.1  | MPL-2.0 | 2026-11-16 | none            | No dependencies                                                                                        |
   | `pg`, `@types/pg`      | 8.23.1  | MIT     | —          | none            | Already reviewed for the API (D-024); used by the e2e lifecycle test through `TEST_DATABASE_ADMIN_URL` |

   MPL-2.0 is file-level copyleft. It is acceptable for an unmodified test-only dependency that
   is never shipped.

4. **Loading feedback (Doc 03 §20; P3-03).**
   - Tenant routes have **no** streamed `loading.tsx`, because one would answer a missing
     tenant with status 200 (M3.1).
   - Pages are resolved completely before their first byte.
   - Client navigations show a pending indicator on the chosen link (`useLinkStatus`,
     `customer/pending-indicator.tsx`), and an e2e test covers it.
   - Screen readers get the new page title through Next.js's route announcer.
5. **Default preset "Porcelain" (O-3).** Porcelain surfaces, green-black ink, a bottle-green
   accent and a separate blue focus ring.
   - The values are a **design proposal for owner review**.
   - No specification fixes the palette.
   - Tests enforce WCAG 2.2 AA contrast for every pairing used.
6. **Search indexing.** Besides the `noindex` meta (D-040 O-7), every web response now carries
   `X-Robots-Tag: noindex, nofollow`. This keeps noindex independent of JavaScript, which
   matters because the 404 page is rendered in the browser (G-51).
7. **Dev-only CSP relaxation.** `'unsafe-eval'` is added only when `NODE_ENV` is `development`
   **and** `APP_ENV` is neither staging nor production.

**Open owner decisions (not resolved by this record):**

- **OD-1 — `WEB_TRUSTED_PROXY_HOPS=0` in staging and production (G-53).**
  - It must be stated explicitly, but 0 is still accepted.
  - With 0, no visitor can be attributed, so all visitors share one per-client API budget of
    120 requests a minute (D-031). One visitor could then exhaust the public pages for everyone.
  - The value is not forced to 1 or more: a server exposed directly, with no proxy, cannot
    attribute visitors safely, and claiming one hop there would trust a forgeable header.
  - The owner decides: forbid 0 in staging and production (deployments must sit behind a
    proxy), or accept the risk until the deployment topology is fixed (PP-04, G-43).
- **OD-2 — status code for a rate-limited visitor (G-54).** An API 429 on a public page becomes
  the generic error page with status 500. The owner decides whether to map it to 503 or 429
  with `Retry-After`, which needs a framework approach for setting status from a page.

## D-042

**Title:** Phase 3 formal acceptance and closure; owner decisions OD-1 and OD-2
**Status:** approved (owner), 2026-11-28.
**Approval evidence:** the owner's "M4.0 Review — Owner Decisions and Authorization" message, and
the Phase 4 Engineering Specification §2 and Controlled Execution Prompt, both supplied by the
owner on 2026-11-28.

1. **Phase 3 (Customer Platform Foundation) is accepted and closed.**
   - Code commit `a9e27a2`; closure documentation commit `d3a3a58`; branch
     `claude/phase-1-audit-closure-x347eo`.
   - The acceptance covers the closure candidate as reviewed
     ([`audit/phase-3-report.md`](audit/phase-3-report.md)), including the
     [D-041](#d-041) engineering record.
   - Phase 3's scope, integrity and residuals are preserved and not reopened.
2. **OD-1:** `WEB_TRUSTED_PROXY_HOPS=0` is **forbidden in staging and production**.
   - Implemented in `apps/web/src/env.ts`, which refuses to start; covered by tests.
   - Whether the configured hops match the real deployment topology stays unverified until a
     deployment exists (G-53).
3. **OD-2:** a rate-limited public visitor seeing HTTP 500 is a **temporary residual**.
   - Remediation to 429 stays tracked (G-54).
   - It must not be changed silently as part of the Menu Domain work.
4. **Residuals preserved:**
   - G-50 (native Hungarian review), G-51 (no-JavaScript 404), G-52 – G-57;
   - PP-01 – PP-11 stay open pre-production blockers.
5. **Not authorized:** merge, deployment, release, provisioning and Phase 5 work. Phase 4 has
   accepted its M4.0 reconnaissance only. Implementation (M4.1 onward) needs the owner's approval
   of the revised Phase 4 plan.

## D-043

**Title:** Phase 4 (Menu domain) decisions D-401 – D-430
**Status:** approved (owner), 2026-11-28.
**Approval evidence:**

- the owner's "M4.0 Review — Owner Decisions and Authorization": D-401 – D-421, the
  suspended-tenant rule, security and architecture constraints, and exclusions;
- the owner's approval of the revised plan and D-422 – D-430 "incorporating the amendments and
  conditions from my review".

**Record:** [`architecture/phase-4-plan.md`](architecture/phase-4-plan.md) §2 holds every
decision with its source anchors. The full traceability matrix is in §9.

**Owner amendments applied:**

1. **Field limits are reconciled upward, never reduced.** All names are 1–120 characters, as
   approved in D-418 (plan §5).
2. **Resource caps** are documented with their justification and are **not enforced** before
   the owner's confirmation at the M4.3 gate (plan §6).
3. **D-430's composition-root exception** is narrow and explicit: only `create-app.ts`, and only
   `modules/menu/index.ts` (plan §7).
4. **The immutability guarantee is corrected.** History and activity are append-only for the
   application roles, not tamper-proof against the database owner's DDL or a superuser (plan §8,
   gap G-406).

**M4.1 review (owner, 2026-11-28):**

- **Correction:** short description and alt text allow **at most 500 characters** each, as
  approved. The implemented 160 and 250 narrowed approved limits and are corrected
  (plan §10b).
- **Confirmed:**
  - separate item and modifier-group operations (G-408 resolved);
  - category re-parenting excluded from Phase 4: the parent is set on creation and moving it is
    deferred, while moving an item to another category remains supported;
  - expected-version concurrency for modifier groups and options;
  - the character-counting documentation correction, with Phase 2 unchanged.

**M4.1 closure (owner, 2026-11-28):** approved; `eb993f4` and CI #44 are the closure
reference. M4.2 only is authorized.

**M4.2 implementation (2026-11-28; awaiting the owner's review):**

- Migration `0008_menu_domain.sql` implements plan §4 – §5 and §8 with the existing isolation
  model, and no SECURITY DEFINER function.
- Eight implementation choices are listed for review in
  [phase-4-plan §10c](architecture/phase-4-plan.md). None changes an approved decision:
  - currency lock scope;
  - precision for option deltas;
  - history written by trigger;
  - server-set confirmation and activity times;
  - the position convention for all ordered entities;
  - error codes;
  - activity entity types;
  - the catalog rule for INSERT-only policies.
- New gaps: G-409 (races) and G-410 (rules left to the M4.3 service).

**M4.2 closure (owner, 2026-11-28):** accepted on the reported implementation and CI evidence
(`fa25238`, CI #45). M4.3 only is authorized.

**M4.3 decisions (owner, 2026-11-28; final decisions on the pre-implementation report):**

- **Q1:** archiving a parent that has active children is refused with `active_children`. There
  is no cascade, and children are archived explicitly first.
- **Q2:** caps count active records only. Create and restore are checked (`limit_reached`), and
  archive frees capacity. The plan §6 values are approved for enforcement.
- **Q3:** migration 0009 is approved:
  - the activity tenant foreign key (tenant-row lock);
  - the deferred actor foreign key (lock order);
  - the currency-change isolation guard.
- **Q4:** with media attached, every text record of the item needs alt text. This applies on
  attach, text save, clear and restore.
- **Contract amendment:** the error kinds `limit_reached` and `active_children`, both mapped to
  the existing 422 code with the envelope unchanged.
- **Approved defaults:**
  - text saves use the owning record's version;
  - versions increment on every change;
  - positions are 0 … n−1;
  - create and restore append, and archive closes the gap;
  - a reorder needs exactly the active siblings;
  - parents are locked FOR UPDATE, top-down;
  - a transaction advisory lock protects the tenant's menu list;
  - creating a group records one activity entry per record;
  - minimal reads.
- **Implementation:** recorded in [phase-4-plan §10d](architecture/phase-4-plan.md), with three
  interpretations listed there for review.
  - G-405, G-409 and G-410 are resolved there. G-409 has a stated dependency on the Phase 2
    tenant-row locking order, guarded by a test.

**M4.3 closure (owner, 2026-11-29):** accepted on the reported implementation and CI evidence
(`23ed521`, CI #46; the attempt-1 login-test flake fixed separately in `f59f53c`, CI #47).

**M4.4 decisions (owner, 2026-11-29; M4.4 authorization):**

- the route set under `/owner/tenants/:slug/`, with the explicit omissions;
- settings `PUT` for create (201) and update (200), discriminated by the strict M4.1 schemas;
- responses as serialized M4.3 views, documented in
  [menu-owner-api.md](architecture/menu-owner-api.md), with `packages/contracts` unchanged;
- both locales in every read, `untranslated` when no record exists;
- reorders return 204;
- the D-430 rule.

**M4.4 implementation:** recorded in [phase-4-plan §10e](architecture/phase-4-plan.md), with
seven reconciliation points for review. Menu reorder and item availability are not exposed
(G-411).

**Suspended and retired tenants:** they cannot manage menu data; the established
indistinguishable 404 applies.

**Not authorized by this decision:**

- M4.5 and later milestones (each needs the owner's review of the previous one);
- Phase 8a and Phase 5;
- merge, deployment, release and provisioning.

## D-044

**Title:** Roadmap amendment S-C. Phase 8 is split; the publishing core (8a) follows Phase 4.
**Status:** approved (owner), 2026-11-28, as D-422.
**Authority:** Doc 05 §11 (p.4): phase order "can be amended only through a documented,
approved change". Doc 05 §17 (p.7) requires amendments to carry explicit owner approval, a
reason, the impacted phases and criteria, and a decision-log record.

**Reason:**

- Customer exposure requires published content (Doc 03 §24 p.6; Doc 05 §7 p.3), with no partial
  publication (Doc 04 §15 p.5).
- Under the original order, Phase 5 (customer experience) would render the menu before Phase 8
  provides publishing.
- Doc 01 §19 already places publishing (its Phase E) before the owner dashboard.

**Change:**

- **Phase 8a: publishing core.**
  - Scope: draft → validation → publish an immutable version; public delivery reads only the
    latest successfully published version; a failed publish keeps the previous one (Doc 04 §15;
    Doc 05 §13 Phase 8).
  - Order: directly after Phase 4.
  - Gate: its own; it is **not** authorized by this decision.
- **Phase 8b: privacy-preserving analytics.**
  - Scope: the rest of the original Phase 8.
  - Order: its original position, after Phase 7.

**Resulting order:** 0 – 4, **8a**, 5, 6, 7, **8b**, 9, 10.

**Impacted:**

- Phase 5 now depends on 8a; its exit gate tests real published content.
- Phase 4 builds the draft domain only: versions and deterministic ordering, no publish
  operation, no public read path.
- SEQ-3 is resolved ([`architecture/phase-mapping.md`](architecture/phase-mapping.md)).

**The specification PDFs are not modified.** This record amends execution order only.

## D-045

**Title:** Phase 8a publication policy. Owner decisions P-1 – P-18 and the 8a.1 scope.
**Status:** approved (owner), 2026-11-29, in the Phase 8a.1 authorization after the 8a.0
preflight. Implementation choices listed below are **proposed**, awaiting review (G-413).
**Authority:** Doc 04 §15 (lifecycle; blocking, warning and informational validation; latest
published version served; no partial publication), Doc 05 §13 Phase 8, D-044.

**Decisions (owner):**

| ID    | Decision                                                                                                                                           |
| ----- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| P-1   | One tenant-wide publication covering all active menus                                                                                              |
| P-2   | Validate, publish and read-only history; no preview, unpublish or rollback                                                                         |
| P-3   | Separate validation and publishing-operation contracts                                                                                             |
| P-4   | Source-locale text is required; missing other translations are warnings                                                                            |
| P-5   | Draft text may publish; its state is preserved                                                                                                     |
| P-6   | Verified allergen facts are preserved in the snapshot design; public display gated until G-401 is resolved                                         |
| P-7   | No tenant safety policy; unconfirmed safety facts are warnings, not certification                                                                  |
| P-8   | Blocking, warning and informational levels with fixed codes                                                                                        |
| P-9   | Immutable JSON snapshot with fingerprint, schema version, actor and timestamp                                                                      |
| P-10  | The highest successfully committed sequence is active; no pointer table                                                                            |
| P-11  | Single-statement coherent snapshot; READ COMMITTED; existing tenant lock; per-tenant publication lock; unique sequence; stale fingerprint rejected |
| P-12  | Publishing the active fingerprint is idempotent (200, no new row)                                                                                  |
| P-13  | Tenant slug public URL; no internal UUID exposure; G-404 deferred                                                                                  |
| P-14  | Identical 404 for unknown, suspended and never-published tenants; existing public rate limit; restricted runtime role                              |
| P-15  | `no-store`, no shared cache                                                                                                                        |
| P-16  | At most 5,000 active items and 4 MiB serialized snapshot per publication; both blockers; exact UTF-8 bytes; deterministic                          |
| P-17  | `menu.published` added to the activity vocabulary by contract amendment in 8a.1; the database CHECK migration is 8a.2                              |
| P-18  | All publications retained, none deleted; G-402 stays open                                                                                          |
| G-411 | Menu reorder and item availability routes deferred; not implemented                                                                                |

**8a.1 scope:** contracts, finding codes, the deterministic validator, output bounds, locale and
review-state rules, the fingerprint contract, size and count validation, the activity vocabulary
amendment, tests and governance records. Excluded: any migration or persistence, the publishing
transaction, routes, the public resolver, and everything outside publishing.

**Implementation choices (proposed, G-413):**

- `maxFindings` = 200, with complete totals and a `truncated` flag.
- Snapshot allergen facts: `{ allergen, state, confirmedAt }`. The confirmer's account id is
  omitted (P-13).
- `selection_unsatisfiable`: fewer active options than `minSelect`, or `maxSelect < minSelect`.
  Availability is not counted.
- `media_alt_text_missing`: for every present locale of an item with media.
- `empty_category`: for categories only.
- Publishing refusal kinds: `publication_blocked` (422) and `fingerprint_stale` (409). They are
  kept apart from `MENU_ERROR_KINDS` until the operation exists.

**G-413 review decisions (owner, 2026-11-29; "Phase 8a.1 — Review Amendments (G-413) and
Verification") and their implementation:**

| ID      | Owner decision                                                                                                                  | Implementation                                                                                                                                                                                                              | Disposition                            |
| ------- | ------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------- |
| G-413.1 | Displayed findings stay capped at 200; totals complete; an undisplayed blocker still blocks; explicit truncation; deterministic | Behaviour already held at `f78c085`; the validation response contract now refines it: displayed counts must be a prefix of the totals; `truncated` and `publishable` must agree with the totals; order and levels are fixed | approved; verified and tightened       |
| G-413.2 | Confirmer not in the snapshot; its provenance must not be silently lost; no new schema in this amendment                        | Existing audit trail inspected; evidence test `publication-provenance.db.test.ts`; the snapshot-to-provenance linkage is missing                                                                                            | approved; residual **G-414**           |
| G-413.3 | The selection blocker is structural, not availability                                                                           | Already structural; code `selection_unsatisfiable` kept (stable); contract and policy wording state it; tests separate it from availability                                                                                 | approved; verified                     |
| G-413.4 | Alt text for images exposed in a locale; use a fallback only where a contract defines one; invent none                          | No menu-content fallback contract exists; the blocker applies in each locale the snapshot carries; untranslated locales are warnings only                                                                                   | approved; verified; residual **G-415** |
| G-413.5 | An empty active menu is a warning; empty categories keep theirs; neither blocks                                                 | New code `empty_menu` (warning), before `empty_category`                                                                                                                                                                    | approved; implemented                  |
| G-412   | Both limits are final for 8a.1, enforced independently; no representation change, no compression                                | Unchanged; boundary tests re-run                                                                                                                                                                                            | owner-confirmed                        |

The refusal kinds `publication_blocked` and `fingerprint_stale` stay as proposed above; they take
effect only with the publishing operation (8a.2).

Details: [`architecture/phase-8a-publication-policy.md`](architecture/phase-8a-publication-policy.md).
**The specification PDFs are not modified.**

## D-046

**Title:** Phase 8a.2 owner decisions OD-1 – OD-4 and the Option B provenance links.
**Status:** approved (owner), 2026-11-29: OD-1 – OD-4 in the Phase 8a.2.1 authorization after
the 8a.2.0 preflight; Option B in the decision that followed the 8a.2.1 stop report.
**Authority:** Doc 04 §8 (provenance "where the data model supports it"), §15, §21; Doc 05
Phase 8; D-024, D-035 (B-04), D-045.

| ID       | Decision                                                                                                                                                                                                                                                                                                       |
| -------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| OD-1     | `menu.published` is recorded with the dedicated entity type `publication`; `entity_id` is the publication id. The activity record keeps its own identity `(tenant_id, id)`.                                                                                                                                    |
| OD-2     | G-414 Option A: a relational, tenant-scoped provenance record per published allergen fact (publication, snapshot location, item, allergen, history row, state). The runtime may INSERT provenance and never SELECT, UPDATE, DELETE or TRUNCATE it.                                                             |
| OD-3     | In the future publishing transaction, a stale fingerprint (409) is refused before a blocked publication (422).                                                                                                                                                                                                 |
| OD-4     | Phase 8a.2 is persistence and domain only; owner routes need a separate authorized milestone.                                                                                                                                                                                                                  |
| Option B | The provenance links to the two append-only tables (the publication and the allergen history row) are enforced by a SECURITY INVOKER, fail-closed integrity trigger instead of composite foreign keys. No UPDATE privilege is given to `app_owner`; the D-035 / B-04 append-only privilege model is unchanged. |

**Why Option B (8a.2.1 stop report).** PostgreSQL checks a foreign key by locking the referenced
row `FOR KEY SHARE` as the referenced table's owner, which needs UPDATE privilege. `app_owner`
deliberately holds no UPDATE on append-only tables, so every insert was refused (reproduced in a
rolled-back probe). The relational provenance model of OD-2 is unchanged; only the mechanism of
those two links differs. The fact link (to `item_allergens`, which is not append-only) remains a
composite foreign key, and the history unique key that existed only as a foreign-key target is
not created.

**Implementation:** migration `0010_menu_publication.sql` (8a.2.1); see
[`architecture/phase-8a-publication-policy.md`](architecture/phase-8a-publication-policy.md) §9.
**The specification PDFs are not modified.**

## D-047

**Title:** Phase 8a.2.3 publishing transaction order (Option A amendment).
**Status:** approved (owner), 2026-11-30, after the 8a.2.3 stop report.
**Authority:** the 8a.2.3 authorization; G-409 and migration 0009; D-046 (OD-1, OD-3).

**Why an amendment was needed.** The 8a.2.3 directive listed the `menu.published` activity
insert as step 16, after the re-check. The established write convention (`MenuTx`, 0009, G-409)
makes the activity the first write, because its tenant foreign key key-share-locks the tenant
row. Every Phase 2 path that ends an owner's authority locks that row FOR UPDATE first. With the
activity written last, a suspension or revocation committing between the re-check and the commit
would go unnoticed. The runtime cannot lock the tenant row any other way: `FOR KEY SHARE` needs
UPDATE privilege, and the runtime holds only SELECT on `app.tenants`.

**Decision (Option A).** The order of the publishing transaction is:

1. READ COMMITTED.
2. The `menu.published` activity, the first write (entity `publication`, the pre-generated
   publication id).
3. The tenant's publication lock.
4. The tenant, membership and authorization re-check.
5. The coherent single-statement read.
6. Fingerprint derivation.
7. Stale refusal (409).
8. Blocked refusal (422).
9. Idempotent no-op (P-12).
10. Sequence allocation.
11. Provenance derivation.
12. Publication insert.
13. Provenance insert.
14. Completeness check.
15. Commit.

Every refusal, failure and the no-op roll the whole transaction back, so no activity,
publication or provenance row remains. No privilege was added.

**Implementation:** `publication-transaction.ts`, `MenuTx.beginWithLock` and `lockPublications`,
and `MenuService.publish`. See
[`architecture/phase-8a-publication-policy.md`](architecture/phase-8a-publication-policy.md) §11.
**The specification PDFs are not modified.**

## D-048

**Title:** Phase 8a.3: publication HTTP contract and public delivery.
**Status:** approved scope (owner master authorization for the remaining Phase 8a, 2026-11-30;
P-2, P-3, P-13 – P-15, D-044, G-401). The implementation choices below were **proposed**, for
owner review. **They were approved, with the `mediaRef` amendment, in [D-049](#d-049).** This
record is kept as originally written.
**Authority:** Doc 04 §15.2 ("public content delivery should use the latest successfully
published version"), Doc 05 Phase 8, D-044, D-045, D-046 (OD-4), D-047.

**Implemented (approved scope):**

- **Owner routes:**
  - `POST publication/validation`;
  - `POST publications` (201 created, 200 for the P-12 no-op, 409 stale, 422 blocked);
  - `GET publications` (read-only history; P-2).
  - Contract amendment: `menu-owner-api.md` §9.
- **Public menu: `GET /public/tenants/:slug/menu`.**
  - Returns the highest committed publication of an active tenant (P-10).
  - The same 404 for any failure (P-14).
  - Existing public rate limit and `no-store` (P-14, P-15).
  - The restricted runtime role, in one statement that re-checks the tenant is active.

**G-401 gate (implemented as approved, P-6).**

- The public menu is the snapshot WITHOUT allergen facts.
- The strict `publicMenuSchema` has no place for them, and the projection fails closed.
- Showing allergen facts to customers needs the G-401 legal decision and a new contract version.

**Implementation choices (proposed):**

- Validation is a `POST` with an empty `{}` body (the 8a.1 request contract).
- History pages hold 50 summaries, with `?before=<sequence>` and `nextBefore`, so the response
  stays bounded although all publications are kept (P-18).
- The public menu carries the snapshot's schema version, currency, source locale, menus and
  text states. It carries no sequence, fingerprint, publication time or id.
- No server-side locale fallback (G-415 unchanged): every carried locale is delivered as
  published.

**The specification PDFs are not modified.**

## D-049

**Title:** Post-Phase 8a review decisions: D-048 approved (with amendment), G-414 and G-412
accepted.
**Status:** approved (owner), 2026-11-30, in the post-8a review follow-up authorization.
**Authority:** D-045 – D-048; the post-8a review; Doc 04 §8, §14, §15.

| ID      | Decision                                                                                                                                                                                     | Implementation and evidence                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| ------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| D-048.1 | History pagination approved: 50 per page, `?before=<sequence>`, strict query validation, bounded and deterministic, history preserved                                                        | Unchanged code. Tests for cursor boundaries (`before` = 1, exact page, beyond the newest), determinism, empty results, malformed cursors, tenant isolation and authorization (`publication-followup.db.test.ts`, `publication-api.db.test.ts`)                                                                                                                                                                                                                                      |
| D-048.2 | Validation is `POST` with a strict `{}` body, with no side effects                                                                                                                           | Unchanged code. Tests for repeated validation, no writes, every non-`{}` body (array, `null`, string, extra keys) refused, and authorization                                                                                                                                                                                                                                                                                                                                        |
| D-048.3 | The public field allowlist is approved, **amended: `mediaRef` is excluded** until media infrastructure and its security contract are approved                                                | `publicMenuSchema` omits `mediaRef`; the projection no longer copies it. Public items carry exactly `texts` (with `state`, `name`, `shortDescription`, `description`, `altText`), `price`, `availability`, `flags` and `modifierGroups` (options: `texts`, `priceDeltaMinor`, `availability`). No ids, sequence, fingerprint, publication time, allergen facts, provenance, activity, owner data or media reference. Exact key sets tested; a mutant restoring `mediaRef` is caught |
| D-048.4 | Route statuses approved: 201 new, 200 no-op, 409 stale, 422 blocked, 400 malformed, 404 tenant or authorization refusal, 500 integrity failure; the public 404 is the same for every failure | Each status tested; the integrity 500 is now also tested over HTTP                                                                                                                                                                                                                                                                                                                                                                                                                  |
| G-414   | The bounded residual is formally **accepted** (not closed): no SECURITY DEFINER, provenance read grant, owner UPDATE or other excluded mechanism. Weekly detection audit                     | `docs/security/publication-provenance-audit.md`; canonical query `apps/api/audit/publication-provenance-audit.sql`, run by the tests                                                                                                                                                                                                                                                                                                                                                |
| G-412   | The limits (5,000 items, 4 MiB, 200 findings) and their interaction are **accepted** as a design trade-off, not a defect                                                                     | No change                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |

The specification PDFs are not modified.

## D-050

**Title:** Phase 5 Run 1 (Public customer experience foundation): authorization and
implementation record.
**Status:** authorization **approved** (owner), 2026-11-30. The implementation choices below are
**proposed**, for the owner's review at the Run 1 boundary. **Consolidated in [D-054](#d-054)
(2026-12-01): R1-C1 – R1-C6 approved through the owner's Run 2 specification, with the D-051
dispositions.** This record is kept as originally written.
**Authority:** the owner's "Master Execution Authorization — Phase 5 Run 1" message (2026-11-30)
and the two documents it attached (the Run 1 master prompt and the Run 1 engineering
specification). They supplement Documents 01 – 05 and never override them. Phase 5 follows
Phase 8a under the S-C amendment ([D-044](#d-044)).

**Authorized:** Run 1 only: the anonymous public restaurant route on the existing tenant slug,
integration of the Phase 8a public menu, the customer page shell, responsive structure,
accessibility foundation, public states and tests.

**Not authorized:** Run 2 (the full menu experience: item detail, category navigation, search,
filters, content language choice, recommendations), Run 3 (hardening), allergen or dietary
display while G-401 is open, preview, unpublish, rollback, deployment, provisioning, merge,
release and public rollout. No schema, privilege, RLS, rate-limit, cache, compression or timeout
change.

**Record:** [`architecture/phase-5-run-1-plan.md`](architecture/phase-5-run-1-plan.md).

| ID      | Item                                                                                                                                                                                                                                                                       | Status   |
| ------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- |
| R1-C1   | The Menu tab shows menus, categories, second-level categories and, per item, its name, price as published and an "unavailable" status. Descriptions, alt text, flags and modifier groups are not shown (Run 2), although the public contract carries them                  | proposed |
| R1-C2   | Tenant text is shown in the published **source locale** only, marked with its `lang`; interface strings follow the visitor's locale. No content fallback is introduced (G-415 unchanged)                                                                                   | proposed |
| R1-C3   | Draft-state texts are shown as published (P-5), without a label                                                                                                                                                                                                            | proposed |
| R1-C4   | States: not published (the Phase 3 "on its way" state); a publication without items (a new neutral state); any API failure, reply outside the strict contract or stored-data integrity failure (the generic error state inside the venue shell, HTTP 500, nothing partial) | proposed |
| R1-C5   | Prices are formatted from integer minor units with the contract's currency exponent, through an exact decimal string, in the interface locale                                                                                                                              | proposed |
| R1-C6   | A Menu page view makes two public API calls (tenant, then menu); both count against the visitor's unchanged `public-tenant` budget (G-419)                                                                                                                                 | proposed |
| F-R1-01 | Finding: the Phase 3 error page's "Try again" called the error boundary's `reset`, which re-renders the failed server payload without asking the server again. Fixed: it now uses the boundary's `retry` (refresh, then re-render). Tested in e2e; mutants caught          | fixed    |

The specification PDFs are not modified.

## D-051

**Title:** Phase 5 Run 2 (Complete customer menu experience): authorization, D-050 disposition and
implementation record.
**Status:** authorization **approved** (owner), 2026-11-30. The Run 2 choices below are
**proposed**, for the owner's review at the Run 2 boundary. **Reconciled in [D-054](#d-054)
(2026-12-01): no owner approval of R2-1 – R2-7 exists; they stay proposed, except the parts
superseded by approved D-052 DR-4, DR-5 and DR-6.** This record is kept as originally written.
**Authority:** the owner's "Master Execution Authorization — Phase 5 Run 2" message
(2026-11-30) and the two documents it attached (the Run 2 master prompt and detailed
specification). They supplement Documents 01 – 05 and never override them.

**Authorized:** Run 2 only: menu navigation, complete item content, price semantics including
option deltas, availability, the contract's non-allergen flags, informational modifier groups,
the contract-supported multilingual experience with transparent missing-translation behaviour,
supported branding, Home/Menu consistency (G-420), accessibility, responsive refinement and
tests.

**Not authorized:** Run 3, allergen or dietary display while G-401 is open, search, filters or
other discovery features, ordering, payment and other excluded features, and any API, contract,
schema, privilege, RLS, rate-limit, cache, compression or timeout change. Also not authorized:
deployment, provisioning, merge, release and rollout.

**Record:** [`architecture/phase-5-run-2-plan.md`](architecture/phase-5-run-2-plan.md).

**D-050 disposition.** The Run 2 specification treats the D-050 choices as approved and
recorded (§2). It authorizes these narrow amendments:

| D-050   | Disposition                                                                                                                                                                      |
| ------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| R1-C1   | **Superseded by Run 2 scope:** descriptions, flags and modifier groups are now rendered (R2-1). Alt text stays unrendered (no image; D-048.3)                                    |
| R1-C2   | **Amended** by R2-2 and R2-3: the content language follows the visitor's language where the menu contains it; otherwise, and per record, the source language is shown and stated |
| R1-C3   | **Kept:** draft texts are shown as published, without a label, translations included. Nothing claims they are verified                                                           |
| R1-C4   | **Kept**, extended by the Home states (R2-5)                                                                                                                                     |
| R1-C5   | **Kept**, extended to option deltas (R2-1)                                                                                                                                       |
| R1-C6   | **Kept.** Home now also makes two calls (R2-5); G-419 stays open                                                                                                                 |
| F-R1-01 | Fixed in Run 1; unchanged                                                                                                                                                        |

**Run 2 choices (proposed):**

| ID   | Item                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| ---- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| R2-1 | **Items** show name, short description (lead) and description (line breaks kept), the price as published, "unavailable", the flags as labels "Featured", "New" and "Seasonal" (no other claim), and modifier groups. A group shows its name, "Required" or "Optional" and the rule from `minSelect` and `maxSelect` ("Choose: 1", "Choose: 1–3", "Choose: up to 3"). Options show name, signed delta (none for 0) and "unavailable". Read-only: nothing is selectable |
| R2-2 | **Language:** one anonymous, session-only choice (the existing cookie, D-040 O-10). The menu offers only the languages it contains. The content language is the visitor's language if the menu contains it, else the source language                                                                                                                                                                                                                                  |
| R2-3 | **Missing translation:** a record without text in the content language is shown wholly from its source-language record, with its `lang`, never mixing fields between locales. The page states it (a notice, and "In English" or similar on such items). Nothing is translated or generated. This is the transparent source-language state of Run 2 spec §3.3; no contract fallback is defined, and G-415 stays open for media                                         |
| R2-4 | **Navigation:** in-page links to positional anchors. Menus are shown only when there are several, plus categories, and subcategories from 1024 px. A sticky side column from 1024 px; a wrapped list on smaller screens. The current section is marked by `aria-current="location"`, without smooth scrolling. Shown only with at least two sections                                                                                                                  |
| R2-5 | **Home (G-420):** published with items says the menu is available and links to it; not published keeps the Phase 3 intro; unknown (API failure, reply outside the contract, empty publication) shows a neutral sentence. Home renders no menu content                                                                                                                                                                                                                 |
| R2-6 | **Branding:** the public contract carries the display name only, and the theme is the single platform preset (D-040 O-3). Nothing else is invented (G-422)                                                                                                                                                                                                                                                                                                            |
| R2-7 | **Markup weight:** repeated menu elements use named component classes built from the same tokens (`globals.css`), to reduce the size of large menu pages (G-423)                                                                                                                                                                                                                                                                                                      |

The specification PDFs are not modified.

## D-052

**Title:** Customer UI redesign (dedicated frontend workstream): authorization and design record.
**Status:**

- **Approved (owner), 2026-11-30:** the authorization; the use of Inter as the platform
  typeface (owner instruction "Use inter rich fonts", given during the work).
- **Proposed**, for the owner's review: the design choices below.
- **Decided (owner), 2026-12-01, in [D-054](#d-054): DR-1 and DR-3 – DR-8 approved** (DR-5 as
  the item-detail form subject to Document 03; DR-8 as an interim public-product rule only). The
  table below is kept as originally written.

**Authority:**

- the owner's "Master Execution Authorization — Customer UI Redesign" message (2026-11-30) and
  the two documents it attached;
- the owner's visual reference given during the work.

They supplement Documents 01 – 05 and never override them. Phase 5 Run 3 is **not** started by
this work.

**Authorized:** a frontend-only redesign of the public customer experience (Home, Menu, Offers,
Info and public states). Monochrome UI; food photography only through an approved capability.

**Not authorized:**

- API, contract, schema, migration, RLS, privilege, security-policy, rate-limit, cache,
  compression, timeout or infrastructure changes;
- dependencies (other than as recorded below);
- media integration;
- allergen or dietary display (G-401);
- ordering or delivery concepts;
- merge, deployment and release.

**Record:** [`architecture/customer-ui-redesign.md`](architecture/customer-ui-redesign.md).

| ID   | Item                                                                                                                                                                                                                                                                                                         | Status               |
| ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------- |
| DR-1 | **"Noir" preset** replaces "Porcelain" (D-040 O-3 keeps one platform preset): strict monochrome tokens, contrast-tested; no hue in the interface                                                                                                                                                             | proposed             |
| DR-2 | **Inter 4.1**, self-hosted from the app's own origin through `next/font/local` (part of Next.js; no new package), subset to the platform's glyphs (110 KB), SIL OFL 1.1 shipped with it. It supersedes the Phase 3 "system fonts only, no web-font download" choice. Still no third-party font host (tested) | **approved** (owner) |
| DR-3 | **Header:** black bar with the venue name, the four tabs as words and a language menu (native disclosure, session-only form; Escape and outside click close it). The phone bottom tab bar is removed                                                                                                         | proposed             |
| DR-4 | **Home shows published-menu facts** (amends the proposed D-051 R2-5 "Home renders no menu content"): section index, counts, languages and the dishes the venue flagged as featured. All from the same strict fetch and allowlist as the Menu tab; nothing when the state is not "available"                  | proposed             |
| DR-5 | **Dish "Details" disclosure** (refines the proposed D-051 R2-1): a dish with a description or options opens a native `<details>` showing them. Options stay information only (no checkbox, selection or cart), and dishes without details have no control. Closed details are not laid out (G-423)           | proposed             |
| DR-6 | **Section chips** (amends the proposed D-051 R2-4): a sticky chip strip at every width. Categories are chips and a menu's name leads its group; subcategories are headings, and reading one marks its category. The first category is marked before scrolling                                                | proposed             |
| DR-7 | **State pages:** one typographic pattern, with real links to the venue's other tabs beside it from 1024 px. No illustrations                                                                                                                                                                                 | proposed             |
| DR-8 | **No imagery** until an approved media capability exists; no placeholders or fake food photographs (G-426)                                                                                                                                                                                                   | proposed             |

The specification PDFs are not modified.

## D-053

**Title:** Phase 5 Run 3 (final hardening and completion): authorization and record.
**Status:**

- **Approved (owner), 2026-11-30:** the Run 3 authorization, including:
  - the overall customer-facing redesign direction (monochrome, Inter, food-first, the
    redesigned navigation and layout);
  - investigation of G-423 with a measured, frontend-only fix if beneficial and safe;
  - G-426 as investigation and proposal only.
- **Proposed**, for the owner's review: the Run 3 choices below.

**Authority:** the owner's "Master Execution Authorization — Phase 5 Run 3" message (2026-11-30)
and the two documents it attached (master prompt and final hardening and completion
specification). They supplement Documents 01 – 05 and never override them.

**Not authorized:**

- a later phase;
- features (ordering, delivery, cart, payment, POS, reservations, accounts, loyalty,
  personalization, search or filters);
- allergen or dietary display (G-401);
- G-426 implementation;
- API, contract, schema, migration, RLS, privilege, security-policy, rate-limit, cache,
  compression, timeout, infrastructure or dependency changes;
- merge, deployment, release, provisioning and production rollout.

**Records:**

- [`architecture/phase-5-run-3-plan.md`](architecture/phase-5-run-3-plan.md) (scope, method,
  outcome);
- [`architecture/d-052-decision-review.md`](architecture/d-052-decision-review.md);
- [`architecture/g-426-media-proposal.md`](architecture/g-426-media-proposal.md);
- [`audit/phase-5-run-3-verification-report.md`](audit/phase-5-run-3-verification-report.md).

**Planning decisions OD-R3-1 – OD-R3-7** (Run 3 specification §2), as settled by this
authorization:

| ID      | Item                                | Outcome                                                                                                                                  |
| ------- | ----------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| OD-R3-1 | D-050 and D-051 choices             | **Not decided** by the authorization. D-050 R1-C1 – C6 and D-051 R2-1 – R2-7 stay `proposed`; the review's recommendations are unchanged |
| OD-R3-2 | Phase 5 scope versus Doc 05 (G-425) | **Not decided.** Run 3 claims only "Run 3 complete"; Phase 5 stays open                                                                  |
| OD-R3-3 | G-419 option                        | Settled by the authorization: investigation and documentation only; no budget, endpoint or rate-limit change                             |
| OD-R3-4 | G-423 thresholds                    | **Not decided.** The fix was authorized directly; the proposed thresholds are reported as observations only                              |
| OD-R3-5 | SEO (canonical link and others)     | **Not decided.** Nothing added; `noindex` everywhere, no sitemap, no structured data (tested)                                            |
| OD-R3-6 | Draft translations                  | Default kept: R1-C3 unchanged                                                                                                            |
| OD-R3-7 | Narrow-screen parent marking        | Already the behaviour of D-052 DR-6 (a subcategory marks its category); no change. Settled when DR-6 is decided                          |

**Run 3 choices (proposed):**

| ID   | Item                                                                                                                                                                                                                                                                                                                                                                                   |
| ---- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| R3-1 | **G-423 fix:** each menu category (`section.menu-section`) uses CSS `content-visibility: auto` with `contain-intrinsic-size: auto 40rem` and `overflow-clip-margin: 0.5rem`, so off-screen categories are not laid out or painted. Content stays in the DOM, the accessibility tree and find. Per-dish containment was measured and rejected: a section jump landed in the wrong place |
| R3-2 | **F-R3-1 fix:** the footer's venue name wraps anywhere, so a very long unbreakable name no longer makes the page scroll sideways at 320 px                                                                                                                                                                                                                                             |
| R3-3 | **Hardening tests and fixtures:** the Run 3 e2e suites (`hardening.spec.ts`, `menu-performance.spec.ts`), the contract-drift test, and two stored e2e fixtures (a 240-item menu and a menu near the content limits). Timings are observations written to a file, never asserted                                                                                                        |
| R3-4 | **Not implemented, recorded for decision:** the section-jump cost on very large menus comes from the Next.js router's `popstate` handling (about 0.5 s of script at 4× CPU), not from layout. Avoiding it needs a JavaScript change to how section links update history (option P7, G-423), which changes Back-button behaviour                                                        |
| R3-5 | **F-R3-2 fail-closed amounts:** a price or option difference the currency cannot have (D-407: HUF in whole forints, enforced by database triggers since 0008) is an integrity failure on the customer page, never a rounded display. The publishing path cannot produce one; only stored data changed outside it could                                                                 |

The specification PDFs are not modified.

## D-054

**Title:** Phase 5 governance consolidation and closure verification: D-052 owner decisions,
D-050/D-051 reconciliation, G-425 result.
**Status:** approved (owner), 2026-12-01, for the owner decisions recorded below. **Phase 5 is
not closed:** the Document 05 criteria are not met (G-425). The recommendations below are
**proposed**.
**Authority:** the owner's "Master Execution Authorization — Phase 5 Governance Consolidation
and Closure" message and its two attached documents (master prompt; detailed verification
specification). They supplement Documents 01 – 05 and never override them.

**Record:** [`audit/phase-5-closure-verification.md`](audit/phase-5-closure-verification.md).

**D-052 (owner decisions):**

| ID   | Decision                                                                                                                                                                     |
| ---- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| DR-1 | **approved:** the "Noir" monochrome preset                                                                                                                                   |
| DR-2 | **approved** (unchanged): Inter, self-hosted                                                                                                                                 |
| DR-3 | **approved:** black header, word tabs, language menu; no bottom bar                                                                                                          |
| DR-4 | **approved:** Home shows published-menu facts. It supersedes R2-5's clause "Home renders no menu content" only; R2-5's three Home states are unchanged (verified, record §2) |
| DR-5 | **approved as the item-detail form, subject to Document 03:** no image (G-426), no safety facts (G-401), options informational                                               |
| DR-6 | **approved:** sticky section chips. OD-R3-7 is satisfied by DR-6 (implemented; now tested, record §2)                                                                        |
| DR-7 | **approved:** typographic state pages                                                                                                                                        |
| DR-8 | **approved as an interim public-product rule only.** It authorizes no image implementation; G-426 stays proposal-only                                                        |

**D-050:**

- R1-C1 – R1-C6 are recorded as **approved**. The basis is the owner's Run 2 specification, quoted
  in D-051: "Review D-050 choices as approved/recorded" and "Record D-050 approved choices".
- The approval carries the D-051 dispositions: R1-C1 superseded; R1-C2 amended by R2-2 and R2-3,
  which stay proposed; R1-C3 – R1-C6 kept.
- This settles review finding GF-1.

**D-051:**

- No owner approval exists, so R2-1 – R2-7 stay **proposed**.
- Superseded parts:
  - R2-4's layout (DR-6);
  - R2-5's "no menu content" clause (DR-4);
  - R2-1's interaction form is governed by DR-5.
- OD-R3-1 is therefore settled for D-050 and open for D-051.

**G-425 / Document 05:** verified criterion by criterion (record §4).

- Failed or blocked:
  - search and filters (G-424);
  - Offers and Info content;
  - customer actions;
  - QR context;
  - item-detail image and safety facts;
  - manual accessibility (G-427);
  - approved performance thresholds (G-423).
- **Phase 5 stays open.**

**Proposed for the owner (not decided):**

| ID       | Item                                                                                                                                                                                                                                                                                                                                                                                                                 |
| -------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| OD-P5C-1 | **Phase 5 roadmap amendment** (Document 05 §11, §17). Recommended option A: re-scope Phase 5 to the customer experience on published menu data and move Offers content and QR context to Phase 7, Info content and contact actions to Phase 6, and external reservations to Phase 9; keep search, non-dietary filters and the manual accessibility pass as a final Phase 5 run. Options B and C are in the record §6 |
| OD-P5C-2 | **G-423 thresholds** (record §8): observation thresholds on the medium (≤ 300 dishes) and large menus, Pixel 7 profile, 4× CPU, median of five runs                                                                                                                                                                                                                                                                  |
| OD-P5C-3 | **SEO** (OD-R3-5; record §11): keep `noindex` everywhere until a production release decision. A canonical link only together with indexing; no sitemap; no structured data while G-401 is open                                                                                                                                                                                                                       |
| OD-P5C-4 | **Section jump** (P7; record §11): keep the current anchor behaviour. A switch to `replaceState` (P7a) changes Back-button semantics and needs a documented decision                                                                                                                                                                                                                                                 |

**Finding F-R3-6 (test-only fix):** Run 3's category containment (R3-1) makes `innerText` read
off-screen categories as empty. The e2e text readers now lift the containment before reading
(record §12), so positive and negative checks read the whole menu again. CSS and product are
unchanged.

The specification PDFs are not modified. No next phase is started.
