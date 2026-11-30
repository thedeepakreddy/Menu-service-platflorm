# Phase 5 Run 3 — master execution authorization prompt (draft for the owner)

Status: **draft prepared for the owner; not an authorization.** It takes effect only when the
owner issues it, with the decisions in §2 completed. Until then, Run 3 must not start.

---

## MASTER EXECUTION AUTHORIZATION — PHASE 5 RUN 3: HARDENING & COMPLETION

You are authorized to execute Phase 5 Run 3 of the Menu Service Platform, under:

- the [Run 3 specification](phase-5-run-3-specification.md);
- the [test, security and acceptance matrix](phase-5-run-3-test-matrix.md);
- the [D-051 decision review](d-051-decision-review.md);
- Documents 01 – 05, the approved decisions and the repository instructions (`CLAUDE.md`).

The governing documents take precedence. Stop and report on any conflict.

### 1. Baseline

- Verify the branch `claude/phase-1-audit-closure-x347eo`, HEAD, origin, worktree and CI.
  Expected baseline: the commit that contains these planning documents (or a later one the
  owner names). Verify it; do not assume it.
- Verify the five PDF hashes. Confirm G-401 is open.

### 2. Owner decisions for this run (complete before issuing)

| ID      | Decision                                                                                            | Owner's choice                  |
| ------- | --------------------------------------------------------------------------------------------------- | ------------------------------- |
| OD-R3-1 | D-051 R2-1 – R2-7 and the D-050 disposition (GF-1)                                                  | approve / amend / reject (each) |
| OD-R3-2 | Phase 5 scope: (a) amend the roadmap so Run 3 closes Phase 5, or (b) Phase 5 stays open after Run 3 | (a) / (b)                       |
| OD-R3-3 | G-419: no change in Run 3 (recommended) / option B (amends R2-5)                                    |                                 |
| OD-R3-4 | G-423: observation thresholds (specification §5.3); P1 `content-visibility` authorized yes / no     |                                 |
| OD-R3-5 | SEO: canonical link yes / no; keep `noindex` (recommended); no sitemap; no structured data          |                                 |
| OD-R3-6 | Draft translations: keep R1-C3 (recommended) / label / withhold                                     |                                 |
| OD-R3-7 | Narrow-screen navigation parent marking yes / no                                                    |                                 |

If a row is left blank, its recommended default from the specification §2 applies, and the
completion report says so.

### 3. Scope

Execute the specification §3 (A – G) and the matrix §A – §F as decided above:

- regression and integration;
- customer-experience and WCAG 2.2 AA hardening;
- G-423 measurement (and P1 if authorized);
- G-419 measurement and call-count tests;
- SEO items as decided;
- the adversarial review;
- governance and evidence.

### 4. Strict exclusions

- **G-401 is absolute:** no allergen or dietary display, claims, inference, filtering,
  translation or generation.
- **No new feature:** no ordering, checkout, payment, POS, accounts, personalization, memory,
  delivery tracking, reservations, analytics, search, filters, recommendations, AI, Offers or
  Info content, or QR flows.
- **No platform change** unless §2 explicitly authorizes it: no API contract or endpoint,
  schema, migration, RLS, privilege, security policy, rate limit, request budget, cache,
  compression or timeout change; no new dependency or browser engine.
- **Specification PDFs and tests:** no change to the five PDFs; no weakened, skipped or
  removed test.
- **No release:** no merge, deployment, provisioning, release or production-readiness claim.
  No Phase 5 completion claim unless OD-R3-2 (a).

### 5. Engineering checkpoints (one controlled batch)

1. **Baseline and decisions:** verify; record the §2 decisions in `DECISIONS.md` (D-052) and
   the missing index rows (GF-2).
2. **Regression and integration:** matrix §A, including the contract-drift test and the
   call-count tests.
3. **Experience and accessibility:**
   - matrix §B (automated);
   - the fixes the findings require (web layer only);
   - OD-R3-7 if approved.
4. **Performance:** matrix §C. Add the medium fixture; measure at 1× and 4× CPU; P1 only if
   authorized, with before/after evidence.
5. **Budget and SEO:** matrix §D and §E as decided.
6. **Adversarial:** matrix §F, then mutation testing of the listed targets.
7. **Manual:** screen-reader pass, keyboard walk, screenshot checklist; fix findings within
   scope.
8. **Full verification:** all gates locally, a diff review against the exclusions, and the PDF
   hashes.
9. **Governance:** STATUS, GAPS, DECISIONS, the run plan outcome and a verification report in
   `docs/audit/`.
10. **Commit and CI:** logical commits; push to the branch; exact-SHA CI; the completion
    report; stop.

**Dependencies:** 1 → (2, 3, 4, 5 in any order) → 6 → 7 → 8 → 9 → 10. Checkpoint 4's P1 must
land before 6 so that its mutants run.

### 6. Required gates

- `pnpm format:check`
- `pnpm lint` (zero warnings)
- `pnpm typecheck`
- `pnpm test`
- `pnpm arch`
- `pnpm build`
- `pnpm test:db`
- `pnpm test:e2e`
- CI on the exact final SHA

### 7. Commits

- A web commit (fixes and any authorized changes, with unit tests).
- A tests-and-fixtures commit (DB and e2e, seed).
- A docs commit (decisions, STATUS, GAPS, run plan, verification report).

Each commit message ends with "Built by Deepak, assisted by Claude." and contains no session
link. Push only to the authorized branch; never force-push.

### 8. Stop conditions

- A conflict between this prompt and a governing document or decision.
- Any need to touch G-401, the public contract, schema, privileges, RLS, security policy,
  rate limits, cache, compression, timeouts or dependencies beyond §2.
- A mandatory gate that cannot pass without weakening a test.
- A finding that needs a product decision.
- Reaching the Run 3 boundary. Run 3 ends there; nothing beyond it is started.

### 9. Completion report

1. **Baseline and result:** initial and final SHA, worktree, push, CI URL, run and exact SHA.
2. **Decisions:** the §2 decisions as applied (or defaults), and the D-051 final status.
3. **Scope delivered:** matrix rows done, conditional rows and why.
4. **Security:** adversarial results, the field boundary and confirmation that G-401 was
   untouched.
5. **Accessibility:** automated results, the manual screen-reader and keyboard notes, viewports
   and zoom; no certification claimed.
6. **Performance:** G-423 tables against thresholds, hardware stated; P1 before/after if done.
7. **G-419:** call counts, the shared-address measurement and the recommendation status.
8. **Tests:** totals per gate; mutation results with equivalents explained.
9. **Changes:** files, commits, and the dependency, API, schema, migration and PDF status.
10. **Gaps:** closed with evidence, opened, unchanged (G-401, G-412, G-414, G-418, PP-01 –
    PP-11).
11. **Phase 5 status:** per OD-R3-2.
12. **Confirmation:** no prohibited feature, no merge, deployment or release, and no
    production-readiness claim.

---

_End of draft. Issued by the owner when §2 is completed._
