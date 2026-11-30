# Publication / provenance integrity audit (G-414 accepted residual)

Status: **procedure approved by the owner (D-049, 2026-11-30)**. It is a **detection and
operational mitigation**. It does **not** prevent anyone holding the runtime database credential
from inserting a publication row without provenance, and it does not make provenance complete at
the database level. The residual is accepted, not closed (G-414).

## 1. What is checked

- **Expected relationship (D-046, D-047):** every publication in `app.menu_publications` has
  exactly one row in `app.menu_publication_allergen_provenance` for each allergen fact its
  snapshot carries. These rows are written in the same transaction by `MenuService.publish`.
- **Query:** `apps/api/audit/publication-provenance-audit.sql`. This is the canonical file; the
  database tests run exactly this file (`publication-verification.db.test.ts`).
- **What it reports:** every publication whose number of provenance rows differs from its
  snapshot's number of allergen facts. That covers a publication with facts but no provenance
  (the G-414 residual), missing rows, and extra rows.
- **Scope:** all tenants (`$1 = NULL`), or a list of tenant ids for a targeted check. It
  examines every stored publication, since publications are kept indefinitely (P-18).

## 2. How to run

- **Frequency:** weekly, and also after any incident involving database credentials.
- **Who:** a database administrator. The query must see every tenant's rows, and RLS does not
  apply to that role. The runtime and operator roles cannot run it.
- **How:** read only. Use `BEGIN READ ONLY; … ; ROLLBACK;`, or a replica.
  - Example: `psql "$ADMIN_URL" -v ON_ERROR_STOP=1 -c 'BEGIN READ ONLY' -f apps/api/audit/publication-provenance-audit.sql`.
  - Bind `$1` as `NULL` (for psql, replace `$1::uuid[]` with `NULL::uuid[]` in a copy).
- **Pass:** the query returns no rows.
- **Requirement:** PostgreSQL 16 or later (the query uses `pg_input_is_valid`).
- **A stored snapshot that is not JSON** is returned as a finding, with `facts` NULL.
- **If the query fails with an error,** treat that as a finding. For example, stored bytes that
  are not valid UTF-8 make `convert_from` raise. Locate the publication by running the query per tenant (`$1` = a single tenant id); the
  tenant whose run fails holds it. Escalate (section 4).

## 3. Record

For every run, record:

- date and time (UTC), operator, database or replica, and the commit of the query file;
- the number of publications examined (`SELECT count(*) FROM app.menu_publications`) and the
  result: pass, or the rows returned;
- for each finding: tenant id, publication id, sequence, the facts and provenance counts, and
  the ticket reference.

The audit record is operational evidence. It is kept with the operator audit records (see PP-05).

## 4. Escalation and investigation

1. **Treat any row as a security incident** until explained. Do not modify, update or delete
   anything: the tables are append-only, and no role may UPDATE, DELETE or TRUNCATE them
   (G-406 limits apply).
2. **Gather evidence:**
   - the publication's `published_at` and `actor_account_id`;
   - the `menu.published` activity with `entity_id` equal to the publication id (OD-1), which
     will be absent if the row was inserted outside the publishing transaction;
   - database logs for the time;
   - who held the runtime credential (PP-11).
3. **Contain:**
   - rotate the runtime credential (PP-11);
   - review access to the secret store;
   - if the publication is the tenant's active one, decide with the owner whether to publish a
     correct new version through the supported path. A new, higher sequence becomes active
     (P-10). Nothing is deleted, since unpublish and rollback are excluded (P-2).
4. **Remediate:** the root cause, such as credential exposure. The incorrect record stays, as
   append-only evidence.

## 5. Limitations

- **Not prevention.** A credential holder can insert such a row; the audit only finds it later.
- **Undetected window:** up to one week between runs. During that window an unsupported
  publication could be the tenant's active public menu. The public menu never shows allergen
  facts anyway (G-401), so the impact of a missing provenance link on customers is limited to
  data integrity and audit quality, not to what customers see.
- **Counts only.** Row-level correctness (location, state, history link) is enforced at insert
  time by the publishing transaction and the link trigger, and is not re-derived here. A
  crafted insertion that adds the right number of wrong provenance rows would also need to pass
  the link trigger (real history rows of the same tenant), and is not detected by counts alone.
- **Superuser and DDL:** a superuser or the table owner's DDL can bypass everything, including
  this audit's assumptions (G-406).
