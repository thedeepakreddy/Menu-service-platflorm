# Phase 8a — package for an independent review (PP-10)

Prepared by the implementing AI system for an **independent** human or third-party reviewer.
Nothing in this package is an independent review, and it does not close PP-10 (G-49). Every claim
below is to be checked against the code at the commit named here, not taken from this text.

## 1. What to review

| Item                   | Value                                                                                                                                                                                    |
| ---------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Repository             | `thedeepakreddy/Menu-service-platflorm`, branch `claude/phase-1-audit-closure-x347eo`                                                                                                    |
| Phase 8a code baseline | `d604a327de651bf569541d4739a292a663c203af`; CI #58 (run 46332980954) success on that SHA                                                                                                 |
| Later commits          | documentation only (this package and a report correction)                                                                                                                                |
| Scope                  | Phase 8a publishing core: contracts and policy (8a.1), schema (8a.2.1), coherent reader (8a.2.2), publishing transaction (8a.2.3), owner publication routes and public menu (8a.3)       |
| Out of scope           | Phase 5 customer UI, analytics (8b), preview, unpublish, rollback, QR, staff roles, media, deployment                                                                                    |
| Governing records      | D-044 – D-048 (`docs/DECISIONS.md`); `docs/architecture/phase-8a-publication-policy.md` §1 – §13; `docs/architecture/menu-owner-api.md` §9; `docs/audit/phase-8a-verification-report.md` |

## 2. Architecture in one page

- **Lifecycle:**
  1. the draft (Phase 4 tables);
  2. validation (8a.1 policy over one coherent read);
  3. publish (an immutable snapshot);
  4. public delivery of the highest committed publication. There is no pointer table (P-10).
- **Code:** `apps/api/src/modules/menu/`, files `publication-*.ts`, `menu-transaction.ts`,
  `menu.service.ts` (`validatePublication`, `publish`, `publicationHistory`, `publicMenu`),
  `menu-owner.controller.ts` and `public-menu.controller.ts`. Contracts are in
  `packages/contracts/src/publication.ts`.
- **Database:** migration `0010_menu_publication.sql`.
  - `app.menu_publications`:
    - append-only;
    - the snapshot as `bytea`, stored uncompressed;
    - database CHECKs on size (≤ 4,194,304 bytes), items (≤ 5,000), byte count and
      `fingerprint = sha256(snapshot)`.
  - `app.menu_publication_allergen_provenance`:
    - append-only;
    - the runtime may INSERT and never SELECT;
    - the links to the publication and to the history row are enforced by a SECURITY INVOKER
      trigger, because foreign keys into append-only tables are impossible under D-035 (D-046).
- **Publishing transaction** (D-047), in `withTenant()` at READ COMMITTED:
  1. the `menu.published` activity is the first write; its tenant foreign key key-share-locks
     the tenant row (G-409);
  2. a per-tenant advisory publication lock;
  3. the tenant and membership re-check;
  4. the single-statement coherent read;
  5. the policy;
  6. stale (409), then blocked (422), then the no-op (P-12);
  7. a gapless `max + 1` sequence;
  8. provenance derivation, which fails closed;
  9. the publication insert, then the provenance insert and an inserted-count check;
  10. commit.
- **Public menu:** `GET /public/tenants/:slug/menu`.
  - The slug is resolved with `resolve_active_tenant`. Then one statement reads the latest
    publication, only while the tenant is active.
  - The snapshot is parsed with the strict v1 schema and projected by an allowlist without
    allergen facts (G-401).
  - The same 404 for every failure, the `public-tenant` rate limit, and `no-store`.

## 3. Threat model (what the design claims to prevent)

| Threat                                                                                    | Claimed control                                                                                                                     | Where to check                                                                                     |
| ----------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| Cross-tenant read or write of publications or provenance                                  | Forced RLS, a RESTRICTIVE tenant guard, composite tenant keys, `withTenant()` only, the runtime role's exact grants (startup check) | 0010; `role-policy.ts`; `publication-schema.db.test.ts`                                            |
| Publishing after an owner's authority ends (suspension, retirement, revocation, transfer) | Activity-first tenant key share, plus the re-check after the locks; Phase 2 paths lock the tenant FOR UPDATE first                  | `menu-transaction.ts`; `publication-transaction.db.test.ts`; `publication-verification.db.test.ts` |
| Publishing a state the owner did not validate                                             | Fingerprint comparison after the lock and the coherent read                                                                         | `publication-transaction.ts`                                                                       |
| Partial or duplicated publication                                                         | One transaction; gapless sequence under the lock; unique sequence; idempotent no-op                                                 | transaction tests (injected failures)                                                              |
| Incoherent snapshot under concurrent edits                                                | Single-statement read (one MVCC snapshot)                                                                                           | `publication-reader.ts`; reader tests (statement count, concurrency)                               |
| Tampering with history                                                                    | Append-only grants and triggers; SHA-256 CHECK                                                                                      | 0010; schema tests. **Limit:** a superuser can bypass the triggers (G-406)                         |
| Customer exposure of allergen facts before legal review                                   | Allowlist projection; a strict public schema without allergen fields; fail closed                                                   | `publication-public.ts`; `publicMenuSchema`                                                        |
| Public enumeration of tenants                                                             | One 404 for every failure; rate limit                                                                                               | `public-menu.controller.ts`; API tests                                                             |
| Draft or history leakage to the public                                                    | The public read selects only the highest-sequence publication                                                                       | `menu.service.ts publicMenu`                                                                       |

## 4. Evidence available

- **Tests** (gates on the final 8a tree): unit 710; `test:db` 585; e2e 216; architecture
  check 0 violations.
- **Race tests:**
  - suspension and revocation in both directions;
  - a lock held while the draft changes;
  - concurrent identical publishes;
  - a 4 s mixed workload with no deadlock.
- **Mutation testing** (targeted, not exhaustive):

  | Set           | Caught | Note                                              |
  | ------------- | ------ | ------------------------------------------------- |
  | Schema        | 29/30  | 1 equivalent                                      |
  | Reader        | 26/28  | 2 equivalent under RLS                            |
  | Transaction   | 16/17  | 1 equivalent under the single-owner model (G-416) |
  | 8a.2.4 / 8a.3 | 13/13  | —                                                 |

- **Full size:**
  - 5,000 items publish in about 0.2 s;
  - a 4.06 MB snapshot with 31,500 provenance rows publishes in about 1.9 s;
  - the worst case is refused in about 1.7 s, against the 10 s statement timeout.
  - These are local timings only.

## 5. Known residuals (not closed)

- **G-414 (Low):** a holder of the runtime database credential can insert a publication without
  provenance. Mitigation: a count-based audit query (`publication-verification.db.test.ts`).
- **G-406:** the append-only guarantees do not hold against a superuser or the owner's DDL.
- **G-416:** no test covers a tenant with several membership rows for the publication actor.
- **G-401:** the legal review of allergen display is pending; the public menu omits allergens.
- **Others:** G-402, G-404, G-411, G-412 and G-415 are as listed in `docs/GAPS.md`.

## 6. Questions for the reviewer

1. Is the G-409 argument sound? Can a status change that ends an owner's authority commit
   between the re-check and the publication commit without the publish noticing?
2. Under READ COMMITTED, does the single-statement reader always observe one snapshot,
   including its correlated subqueries? Is any part of the publication state read by a second
   statement?
3. Can the provenance link trigger be bypassed by the runtime role? Is the fail-closed claim
   correct when privileges are missing?
4. Is the G-414 residual correctly bounded? Is there a design within the stated constraints (no
   SECURITY DEFINER, no provenance SELECT, no owner UPDATE) that closes it?
5. Can the public projection ever emit allergen facts, internal ids or draft content?
6. Are the public 404s indistinguishable in status, body and timing?
7. Are there deadlock cycles among publishing, menu writes and the Phase 2 lifecycle functions?
8. Is the 4 MiB public response, served `no-store` at 120 requests per minute per client, an
   acceptable resource risk before PP-04 and PP-06?

## 7. Reviewer competencies

- PostgreSQL concurrency (MVCC, READ COMMITTED, row and advisory locks, foreign-key locking),
  RLS and privilege models.
- Multi-tenant SaaS authorization and threat modelling.
- TypeScript / NestJS API review.
- Familiarity with EU Regulation 1169/2011 allergen information, for G-401 context only. The
  legal decision itself needs a qualified legal reviewer.

## 8. Addendum: post-8a review follow-up (D-049)

Changes made after the baseline in §1. They are to be reviewed with it.

- **Public menu:** the item field `mediaRef` was removed (D-048.3 amendment). The public read is
  retried once after a lost connection (R-1).
- **Tests:** actor attribution with several memberships (G-416, closed); D-048 evidence; R-2
  measurements.
- **G-414:** formally accepted residual with a weekly audit
  (`docs/security/publication-provenance-audit.md`). Question 4 above is still open for the
  reviewer.
- **Commits** are listed in STATUS. CI evidence for the follow-up is in the follow-up
  completion report.

This addendum, like the package, is not an independent review. PP-10 stays open.
