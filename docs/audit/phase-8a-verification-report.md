# Phase 8a — verification report (8a.2.4 checkpoint and 8a.3)

Prepared under the owner's master authorization for the remaining Phase 8a (2026-11-30). This is
an **internal** verification by the same AI system that implemented the code. It is **not** the
independent review required by PP-10, and it is not a production-readiness claim.

## 1. Baseline

- Branch `claude/phase-1-audit-closure-x347eo`, starting at `7d1ee18` (8a.2.3, CI #56 success).
  Local equals remote; the worktree was clean.
- History since 8a.2.1: `54002b1` (8a.2.1), `fb06351` (8a.2.2), `7d1ee18` (8a.2.3).
- The five specification PDFs pass `sha256sum -c` against `docs/README.md`.

## 2. 8a.2.4 — independent adversarial verification of 8a.2

Evidence: `apps/api/src/modules/menu/publication-verification.db.test.ts`, plus the 8a.2.1 –
8a.2.3 suites re-run. Everything runs against real PostgreSQL 16, with the production pool's
10 s statement timeout.

| Area                                     | Verified                                                                                                                                                                                                                   | Evidence                                                                              |
| ---------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| Activity first, tenant key share (G-409) | A suspension or revocation holding the tenant row first wins (publish refused, nothing written); a publish holding it first wins (the status change waits for its commit)                                                  | `publication-transaction.db.test.ts`; verification file (revocation, both directions) |
| Publication lock                         | Serializes one tenant only; is taken before the read; a draft change committed while waiting makes the request stale                                                                                                       | transaction tests; mutants V2 and T1 – T2 caught                                      |
| Re-check after both locks                | The not-found refusals for an unknown, suspended or retired tenant and a revoked member                                                                                                                                    | mutants V1 and T15 caught                                                             |
| Deadlock                                 | 4 s of concurrent publishes, validations and menu writes on two tenants (about 180 publications each): no error other than the expected stale or version refusals; sequences gapless; exactly one activity per publication | verification file                                                                     |
| Stale, blocked, idempotency, OD-3 order  | Including a stale request whose state returned to the active one, concurrent identical publishes, and refusal rollback                                                                                                     | transaction tests; mutants T4 – T8, T14                                               |
| Snapshot integrity                       | Stored bytes equal the canonical serialization; SHA-256 re-checked by the database; strict v1 schema; no internal id; earlier publications byte-identical after later ones; append-only for every role (G-406 limits)      | 8a.2.1 schema tests; transaction tests                                                |
| Atomic failure                           | Injected failures at the activity, publication and provenance inserts, at commit, and in the coherent read: no partial state, no sequence consumed                                                                         | transaction tests                                                                     |
| Provenance (G-414)                       | Inconsistent fact and history pairs and silently dropped rows are refused; an audit query finds no inconsistency in any publication made through the supported path                                                        | transaction tests; verification file                                                  |

**Full size, against the 10 s statement timeout.** Three runs, local PostgreSQL 16:

| Case                                                     | Snapshot        | Validate         | Publish                     |
| -------------------------------------------------------- | --------------- | ---------------- | --------------------------- |
| 5,000 items, both locales                                | 2,479,034 bytes | 237 – 323 ms     | 203 – 228 ms                |
| 2,250 items × 14 facts (31,500 provenance rows)          | 4,060,891 bytes | 693 – 902 ms     | 1,732 – 1,857 ms            |
| Worst case, 5,000 items × 14 facts (over 4 MiB, blocked) | 9,024,034 bytes | 1,369 – 1,568 ms | refused in 1,374 – 1,665 ms |

- A publish holds the tenant key share (which delays a concurrent status change) for under
  2 s in the worst measured case.
- The limits were not changed. CI hardware may be slower, and the timings are not asserted
  beyond the statement timeout.

### Findings

| ID   | Severity | Finding                                                                                                                                                                                                                                                                                                                                                  | Disposition                                                                                                                                                                                                                                                                                                                                                                  |
| ---- | -------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| V-01 | Low      | G-414 residual. Completeness is enforced on the supported path only. A holder of the runtime database credential can insert a publication row without provenance: the runtime cannot read provenance (OD-2), SECURITY DEFINER is excluded, and a foreign key into an append-only table would need owner UPDATE (D-046). Reproduced in a LIMITATION test. | Not fixable within the approved architecture. Mitigated by detection: an administrator audit query (verification test file) lists every publication whose number of provenance rows differs from the number of allergen facts in its snapshot (one JSON-path pass per publication), and it is proven to detect the injected case. G-414 stays open with this exact residual. |
| V-02 | Info     | The equivalent actor mutant (8a.2.3) remains: with one active member per tenant, "any member" equals the actor.                                                                                                                                                                                                                                          | Recorded (G-416), for when staff roles exist.                                                                                                                                                                                                                                                                                                                                |
| V-03 | Info     | Full-size performance is within the timeout with wide margin.                                                                                                                                                                                                                                                                                            | No action.                                                                                                                                                                                                                                                                                                                                                                   |

No critical, high or medium finding. **Gate passed.**

## 3. 8a.3 — owner publication routes and public delivery

Decision D-048; contract `menu-owner-api.md` §9; evidence `publication-api.db.test.ts` (HTTP,
through the real application) and `publication-public.test.ts`.

- **Owner routes:**
  - session and BFF required;
  - another tenant is 404;
  - validation takes `{}` only;
  - publish gives 201 or 200 (P-12), 409 stale, 422 blocked, 400 malformed or extra fields;
  - history is newest first, paged by 50 with `before`, with no snapshot, actor or provenance.
- **Public menu:**
  - served as published, never the draft, only the latest publication;
  - no allergen facts, no UUID, sequence or fingerprint;
  - `no-store`, and the existing public rate limit (429 on the fourth request at limit 3);
  - one 404 for unknown, malformed, never-published, suspended and retired tenants;
  - each tenant gets only its own publication;
  - a tenant suspended between slug resolution and the read is refused by the in-statement
    re-check.
- **G-401 gate:**
  - the projection is an allowlist of public item fields;
  - the strict public schema has no allergen field;
  - unknown stored data fails closed.

## 4. Mutation testing (this execution)

| Set                                                                                | Caught  | Notes                                                                                                            |
| ---------------------------------------------------------------------------------- | ------- | ---------------------------------------------------------------------------------------------------------------- |
| Independent lock mutants (V1 re-check before the publication lock, V2 global lock) | 2 / 2   | —                                                                                                                |
| 8a.3 routes, projection and public read (10, then the allowlist variant)           | 11 / 11 | The "no in-statement active re-check" mutant first survived; the race-window test added in 8a.2.4 now catches it |
| Earlier 8a.2 sets (unchanged code): schema 29/30, reader 26/28, transaction 16/17  | —       | Equivalents as recorded in STATUS                                                                                |

Mutation testing is targeted, not exhaustive.

## 5. Limitations

- Same-system verification (not PP-10).
- Local timings only.
- Concurrency is shown by bounded randomized runs and deterministic lock-holding tests, not by
  model checking.
- G-406 (superuser bypass) applies to every append-only table.

## 6. CI record

- **CI #57** (`2128589`) failed on one test: the G-414 LIMITATION test timed out at 30 s on the
  CI runner. It passed locally.
- **Cause:** a test-only defect. The first version of the audit query compared provenance and
  snapshot facts row by row, which is close to quadratic with the 31,500-fact publication in
  scope (about 16 s locally, more on CI).
- **Fix:** the query was replaced by the count-based form above (about 0.4 s). No product code
  changed.
- **Result:** CI #58 (run 46332980954) passed on the follow-up commit `d604a32`. That result is
  recorded in the Phase 8a completion report delivered to the owner, not in STATUS: a commit
  cannot record its own CI run. (Corrected in the post-8a review; this line previously said the
  result was recorded in STATUS.)

## 7. Post-8a review follow-up (owner authorization; D-049)

| Item                         | Result                                                                                                                                                                         | Evidence                                                                                           |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------- |
| D-048.3 `mediaRef` exclusion | The public schema and projection omit it. Exact public key sets tested; a mutant restoring it is caught                                                                        | `publication-public.test.ts`, `publication-followup.db.test.ts`, contract tests                    |
| D-048.1, .2, .4              | Unchanged code; new evidence: cursor boundaries, determinism, isolation, repeated validation with no writes, malformed bodies, HTTP 500 on an integrity failure                | `publication-followup.db.test.ts`                                                                  |
| G-416                        | Revoked previous owner before and after the active owner: the publication and activity actors equal the session account. **T17 caught** (it failed in the "revoked-last" case) | `publication-transaction.db.test.ts`                                                               |
| R-1 (G-417)                  | `withReadRetry` around the public read. A terminated in-flight read succeeds on the retry; the test fails without the fix; a permission error is not retried into success      | `publication-followup.db.test.ts`                                                                  |
| G-414                        | Accepted residual. Weekly audit procedure; the canonical query file is run by the tests, scoped and all-tenant                                                                 | `docs/security/publication-provenance-audit.md`, `apps/api/audit/publication-provenance-audit.sql` |

**R-2 (G-418) measurements.** Local, in one process (API and test client), three runs.
Measurement only; nothing was changed.

| Case                                    | Snapshot    | Public response | Parse, validate and project (p50 / p95) | HTTP end to end (p50 / p95) | 10 concurrent |
| --------------------------------------- | ----------- | --------------- | --------------------------------------- | --------------------------- | ------------- |
| Representative: 150 items, 7 facts each | 204,724 B   | 105,874 B       | 2 – 3 / 11 – 16 ms                      | 8 – 12 / 44 – 54 ms         | 58 – 88 ms    |
| Maximum: 2,000 items, long texts        | 4,095,710 B | 4,033,710 B     | 14 – 18 / 27 – 34 ms                    | 71 – 79 / 87 – 103 ms       | 622 – 681 ms  |

- **Memory:** the process RSS rose by 51 – 85 MB during the 10 concurrent maximum responses.
- **Compression figure:** gzip gives 31,580 B for the maximum, but the synthetic text is a single
  repeated character, so it is unrealistic. Real menus compress far less.

**Implications:**

- One process serves about 15 maximum responses per second, about 60 MB/s.
- At the public limit of 120 per minute per client, one client can draw about 8 MB/s.
- `no-store` (P-15) rules out shared caching.

**Recommendations, not implemented, each needing a decision:**

1. HTTP response compression for this route.
2. A lower route-specific public rate limit.
3. Measuring real menus' sizes before choosing.
4. Settling PP-04 (edge rate limiting) and PP-06 (timeouts) before production.

G-418 stays open.

**CI #59** (`2ebfe04`) failed on one test.

- **Cause:** a real defect in the audit query. In `strict` JSON-path mode, the all-tenant form
  raised an error on a stored snapshot without a `menus` key (the schema tests' synthetic rows).
  A credential-level insertion of an unexpected shape would likewise have made the audit fail
  instead of reporting it.
- **Fix:** lax paths, and `pg_input_is_valid` so a non-JSON snapshot is reported (`facts`
  NULL). A test covers the non-JSON case.
- The failure was reproduced locally by running the schema tests first, as CI does.
