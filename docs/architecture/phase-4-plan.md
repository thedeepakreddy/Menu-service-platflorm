# Phase 4 — Menu domain: reconciled plan and traceability

**Status:**

- M4.0 (read-only reconnaissance) is accepted.
- D-420 (governance and configuration step, `7a95dac`, CI #41) is accepted.
- The revised plan and decisions D-422 – D-430 are approved in principle, with the owner's
  amendments (owner, 2026-11-28).
- M4.1 (contracts) is accepted: `eb993f4`, CI #44 (owner, 2026-11-28).
- M4.2 (database schema, migration and tenant isolation, §10c) is accepted: `fa25238`, CI #45
  (owner, 2026-11-28).
- M4.3 (domain services and transactional operations, §10d) is accepted: `23ed521`, CI #46
  (owner, 2026-11-29).
- M4.4 (the owner API; §10e and [menu-owner-api.md](menu-owner-api.md)) is accepted: `584d00f`,
  CI #48, with the GET-body regression follow-up `f8e9c99`, CI #49.
- M4.5 (adversarial verification) is complete: `baec68a`, CI #50
  ([report](../audit/phase-4-m4.5-verification.md)).
- **Phase 4 is CLOSED** (M4.6, 2026-11-29; [closure report](../audit/phase-4-closure-report.md)).
  It is not production-ready: PP-01 – PP-11 remain open, and G-411 is an open owner decision.
- **Not authorized:**
  - Phase 8a, Phase 5 and every later phase, each needing separate owner authorization;
  - merge, deployment, release and provisioning.

**Authority:**

- the five specification PDFs (immutable);
- [D-043](../DECISIONS.md#d-043): Phase 4 decisions D-401 – D-430;
- [D-044](../DECISIONS.md#d-044): roadmap amendment S-C;
- the owner's Phase 4 Engineering Specification and Controlled Execution Prompt.

Engineering inference is labelled **INFERRED**. Everything else cites its source.

## 1. Scope

**In scope:**

- a tenant-scoped menu domain in the existing modular monolith;
- contracts and validation (M4.1);
- persistence with RLS (M4.2);
- operations with transactions, optimistic concurrency, archive and restore, reorder, allergen
  confirmation with history, and activity records (M4.3);
- a tenant-protected owner API (M4.4);
- adversarial tests (M4.5);
- the closure candidate (M4.6).

**Excluded:**

- any UI, any public or customer read path, and publishing (Phase 8a);
- QR, offers, analytics and AI;
- ordering, checkout, payments and POS;
- media storage or upload, staff roles, and the capability/entitlement system;
- OpenAPI generation (G-14), bulk operations, import, clone and duplicate;
- schedules and timezones;
- the OD-2 change (G-54), deployment and Data Science Studio.

## 2. Decisions (summary; the full record is [D-043](../DECISIONS.md#d-043))

| ID    | Decision                                                                                                                                                                                                                         | Primary source anchors                           |
| ----- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------ |
| D-401 | Menu domain plus a tenant-protected owner API; no UI                                                                                                                                                                             | Doc 05 §11 p.4, §13 p.5                          |
| D-402 | Draft domain separate from public delivery; full publishing lifecycle in Phase 8a; no partial publishing                                                                                                                         | Doc 03 §24 p.6; Doc 05 §7 p.3; Doc 04 §15 p.5    |
| D-403 | Multiple named menus per tenant                                                                                                                                                                                                  | Doc 03 §3 p.1 (menu as context)                  |
| D-404 | At most two category levels                                                                                                                                                                                                      | Doc 03 §7 p.2                                    |
| D-405 | Exactly one category per item                                                                                                                                                                                                    | Doc 04 §7.2 p.3                                  |
| D-406 | Dense integer ordering; transactional reorder; concurrency protection                                                                                                                                                            | Doc 04 §7.1 p.3; Doc 03 §7 p.2                   |
| D-407 | Integer minor units; ISO 4217; one currency per tenant; price presentation `fixed`, `from` or `price_on_request`; currency precision respected; no floats, conversion or tax engine                                              | Doc 04 §7.2 p.3; Doc 03 §8 p.2                   |
| D-408 | Item-specific modifier groups and options; selection constraints; price adjustments; option availability. No reusable groups and no dependency trees.                                                                            | Doc 04 §7.3 p.3; Doc 03 §8 p.2–3                 |
| D-409 | Manual availability only                                                                                                                                                                                                         | Doc 04 §7.2 p.3                                  |
| D-410 | EU 14 allergens (pending legal review). States `contains`, `may_contain`, `confirmed_absent`, `unknown`; missing means unknown. Explicit owner confirmation with provenance and append-only history. No AI. No other taxonomies. | Doc 04 §8 p.3; Doc 03 §9 p.3; Doc 01 §12 p.6     |
| D-411 | Flags `featured`, `new`, `seasonal`; no `popular`                                                                                                                                                                                | Doc 03 §7 p.2; Doc 04 §7.2 p.3                   |
| D-412 | Opaque media reference plus alt text; no storage, upload or URL fetching                                                                                                                                                         | Doc 05 §13 p.5; Doc 04 §11 p.4; SEQ-6            |
| D-413 | Structured en/hu localization records, states `untranslated`, `draft`, `reviewed`. AI output never becomes `reviewed` automatically. Prices and safety facts stay structured, not translated text.                               | Doc 01 §15 p.7; Doc 03 §15 p.4; Doc 04 §14 p.4–5 |
| D-414 | Reversible archive and restore; no hard deletion; retention is a gap                                                                                                                                                             | Doc 04 §7.1–7.2 p.3; Doc 01 §5 p.4               |
| D-415 | Optimistic concurrency; stale write → 409 `CONFLICT`                                                                                                                                                                             | Doc 04 §22 p.7, §20 p.6                          |
| D-416 | Append-only activity records: actor, action, entity reference, time, outcome; no unnecessary bodies; written in the same transaction                                                                                             | Doc 04 §18, §21 p.6                              |
| D-417 | Zod contracts and P-108 errors; no OpenAPI; G-14 stays open                                                                                                                                                                      | Doc 01 §8 p.5; Doc 04 §22 p.6                    |
| D-418 | Field limits as proposed in the M4.0 report; enforced in contracts and the database; invalid money rejected                                                                                                                      | — (§5)                                           |
| D-419 | Bulk operations, import, clone and duplicate excluded                                                                                                                                                                            | Doc 04 §7.1–7.2 p.3                              |
| D-420 | Governance and configuration step: Phase 3 closure, OD-1/OD-2 recorded, OD-1 enforced (done: `7a95dac`, D-042)                                                                                                                   | —                                                |
| D-421 | UUIDs stay internal; public identifiers are designed in Phase 5                                                                                                                                                                  | D-027                                            |
| D-422 | Roadmap amendment S-C (§3; [D-044](../DECISIONS.md#d-044))                                                                                                                                                                       | Doc 05 §11 p.4, §17 p.7                          |
| D-423 | Currency in tenant `menu_settings`, set by the owner through the API. Allowlist EUR and HUF. HUF in whole forints (multiples of 100 minor units).                                                                                | INFERRED; owner-approved                         |
| D-424 | Groups and options are archived, not deleted; negative price deltas allowed                                                                                                                                                      | D-414; INFERRED; owner-approved                  |
| D-425 | One translation state per (entity, locale); per-tenant `source_locale`; no record means untranslated; `reviewed` only by explicit owner action                                                                                   | INFERRED; owner-approved                         |
| D-426 | Confirmation is the review act; the confirmer must be an active member; an explicit `unknown` is allowed                                                                                                                         | INFERRED; owner-approved                         |
| D-427 | The activity table records successful changes, in the same transaction. Refused attempts appear in the existing request logs only.                                                                                               | INFERRED; owner-approved                         |
| D-428 | Field limits as reconciled in §5                                                                                                                                                                                                 | INFERRED; owner-approved                         |
| D-429 | No free-text tags in Phase 4; only the three flags and allergens                                                                                                                                                                 | Doc 04 §7.2 p.3; INFERRED                        |
| D-430 | Menu-module encapsulation rule, with a single composition-root exception (§6)                                                                                                                                                    | Doc 02 §3 p.2; INFERRED                          |

**Suspended and retired tenants** (owner, 2026-11-28):

- Only active tenants with a verified active owner membership may manage menu data.
- Suspended, retired, unknown and non-member cases get the established indistinguishable 404.

## 3. Roadmap amendment S-C (D-422, [D-044](../DECISIONS.md#d-044))

- **Order:** Phase 4 → **8a (publishing core)** → 5 → 6 → 7 → **8b (analytics)** → 9 → 10.
- **8a scope (planned, not authorized):**
  - draft → validation → publish an immutable version;
  - public delivery reads only the latest successfully published version;
  - a failed publish keeps the previous version (Doc 04 §15 p.5; Doc 05 §13 Phase 8).
- **8b scope:** privacy-preserving analytics, as in Doc 05 §13 Phase 8.
- **Gates:** 8a has its own gate and **needs separate owner authorization**. Phase 5 stays
  unauthorized.
- **What Phase 4 does about it:** it builds the draft domain only. Every record carries a
  `version`, and ordering is deterministic, so 8a can snapshot it later. Phase 4 has **no**
  publish operation and **no** public read path.
- **SEQ-3 is resolved** by this amendment ([`phase-mapping.md`](phase-mapping.md)).

## 4. Domain model (approved direction; built in M4.2 and M4.3)

| Record                        | Content                                                                                                                                                                                                  |
| ----------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `menu_settings`               | One per tenant. `currency` (EUR or HUF; cannot change once any priced item exists), `source_locale` (`en` or `hu`), `version`.                                                                           |
| `menus`                       | Named; `status` active or archived; dense `position` (none while archived; restore appends at the end); `version`.                                                                                       |
| `menu_categories`             | `menu_id`, optional `parent_id` (two levels at most, same menu); dense position per (menu, parent); status; version.                                                                                     |
| `menu_items`                  | `category_id`. `price_presentation`; `price_minor` is required for `fixed` and `from` and absent for `price_on_request`. `availability`; opaque `media_ref`; the three flags; position; status; version. |
| `modifier_groups`             | `item_id`; `required`, `min_select`, `max_select`; position; status (D-424); `version` (D-415: their update contracts take `expectedVersion`; added at M4.1).                                            |
| `modifier_options`            | `group_id`; `price_delta_minor` (may be negative, D-424); availability; position; status; `version` (D-415: their update contracts take `expectedVersion`; added at M4.1).                               |
| Text records (one per entity) | (entity, locale) with name, descriptions and alt text as relevant; `state` `draft` or `reviewed`; no record means `untranslated`.                                                                        |
| `item_allergens`              | (item, allergen code). `state`; confirmer as a foreign key to an active membership; confirmation time; version. No record means `unknown`.                                                               |
| `item_allergen_history`       | Append-only: previous state, new state, actor, time.                                                                                                                                                     |
| `menu_activity`               | Append-only: actor, action, entity type and reference, outcome, time.                                                                                                                                    |

Every table follows the established database conventions:

- `tenant_id` is set by the server;
- RLS is enabled and forced, with the canonical tenant policy plus a restrictive backstop;
- composite foreign keys `(tenant_id, id)` keep relationships inside one tenant;
- CHECK constraints enforce every rule that a single row can check;
- the runtime role gets no DELETE privilege.

**Payload granularity: a plan inconsistency, resolved and reported at the M4.1 gate.**

- The plan's operations section said an item edit "includes its modifier groups as one unit".
  Its endpoint list instead gives modifier groups and options their own endpoints.
- With the 32 KB JSON body limit (`create-app.ts`, D-039), a whole item with up to 10 groups of
  30 options could exceed one request.
- The contracts therefore follow the **endpoint list**:
  - an item payload carries item fields only;
  - a modifier group payload carries the group and at most 30 options;
  - each operation is its own transaction.
- The owner may override this before M4.2.

## 5. Field limits (D-418 / D-428, reconciled)

**Reconciliation rule.** The M4.0 report proposed names of at most 120 characters and
descriptions of at most 2,000, and D-418 approved them. The revised plan's table proposed 80 for
menu, category, group and option names. That would have **reduced** an approved limit, so **all
names use 1–120**. All other values are those of the approved revised plan.

| Field                                                              | Limit                                                                                                            |
| ------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------- |
| Every name (menu, category, item, modifier group, modifier option) | 1–120 characters after trimming; not blank; no control characters                                                |
| Short description                                                  | ≤ 500 characters; optional (owner-approved; corrected at the M4.1 review from 160)                               |
| Description                                                        | ≤ 2,000 characters; optional; line breaks allowed, other control characters not                                  |
| Alt text                                                           | ≤ 500 characters; required when a media reference is set (owner-approved; corrected at the M4.1 review from 250) |
| Media reference                                                    | Opaque token, 1–200 characters of `[A-Za-z0-9._:-]`; never a URL; never fetched                                  |
| Item price                                                         | Integer minor units 0 – 99,999,999 for `fixed` and `from`; none for `price_on_request`                           |
| Option price delta                                                 | Integer minor units −9,999,999 – 9,999,999                                                                       |
| Currency precision                                                 | The amount must be valid for the currency: whole forints for HUF (multiples of 100); EUR any integer             |
| Selection                                                          | `0 ≤ min_select ≤ max_select ≤ 30`; `required` ⇒ `min_select ≥ 1`                                                |
| Options per group                                                  | 1–30 per group payload                                                                                           |
| Expected version                                                   | Integer ≥ 1                                                                                                      |

Character counts are Unicode code points, the unit of PostgreSQL's `length()`. The M4.1
contracts count code points explicitly, so contract and database agree.

- **Correction (M4.1):** an earlier version of this section said this was "the same as the
  Phase 2 display-name rules". It is not. The Phase 2 Zod schemas use `.max()`, which counts
  UTF-16 code units, so those rules are stricter than the database for characters outside the
  Basic Multilingual Plane, such as emoji. Phase 2 is unchanged.
- The database enforces the same limits as CHECK constraints (M4.2).

## 6. Resource caps (approved for M4.3 and enforced; active records only)

These are per-tenant safeguards, not product quotas. The owner approved them for M4.3
(2026-11-28, Q2): **only active records count**; create and restore are checked
(`limit_reached`); archive frees capacity. They are enforced in the write transaction under the
parent's lock (§10d). Changing a value needs separate approval.

| Cap                      | Proposed | Justification                                                                                                              |
| ------------------------ | -------- | -------------------------------------------------------------------------------------------------------------------------- |
| Modifier groups per item | 10       | Bounds the customer's choice structure (Doc 03 §8) and the item read size. A larger value would still fit in one response. |
| Options per group        | 30       | A group payload with 30 options at the maximum lengths stays under the 32 KB request body limit.                           |
| Menus per tenant         | 20       | Bounds the "list menus" response and ordering work. Larger venues would rarely need more named menus; adjustable.          |
| Categories per menu      | 200      | Bounds one menu tree read and a reorder list (one 32 KB request carries about 200 ids and versions).                       |
| Items per category       | 300      | Bounds a category reorder list. The same request-size reasoning as above; a reorder of more siblings would need paging.    |

`max_select` stays at most 30 (plan §5), and at most the number of active options of an active
group (§10d).

## 7. D-430 module rule and composition-root exception

- **Rule** (dependency-cruiser, with its required fixtures; added in M4.4):
  - no file outside `apps/api/src/modules/menu/` may import anything from that module;
  - **single exception:** the composition root `apps/api/src/create-app.ts` may import
    `apps/api/src/modules/menu/index.ts`, and nothing else from the module, to register it.
  - This is the same way every module is wired today: `create-app.ts` imports `IdentityModule`,
    `TenancyModule` and `OperatorTenantsModule` through their `index.ts`.
- **Allowed:** tests inside the module.
- **Never allowed:** the tenancy module (including the public tenant controller), identity,
  operator-tenants, health, and any web or package code.
- **Direction:** the menu module may itself use `modules/identity` (`OwnerGuard`) and
  `modules/tenancy` through their `index.ts`, as the existing encapsulation rules require.

## 8. Immutability of the history and activity records: what is actually guaranteed

This corrects the revised plan's statement that history is "immutable even for the table owner".

- **Application roles** (`app_runtime`, `app_operator`, `app_definer`) can never `UPDATE`,
  `DELETE` or `TRUNCATE` history or activity rows:
  - they have no such privileges;
  - row-level policies allow INSERT and SELECT only;
  - triggers refuse UPDATE, DELETE and TRUNCATE.
- **The table owner** (`app_owner`, the migration identity) has its UPDATE, DELETE and TRUNCATE
  privileges revoked, and the triggers refuse those commands for it too. But PostgreSQL lets an
  owner re-grant itself privileges, or disable or drop triggers, with DDL. Those are migrations,
  run only by the verified migration identity and subject to review (D-035).
- **A PostgreSQL superuser** bypasses privileges, RLS and (through `session_replication_role` or
  DDL) triggers.

The guarantee is therefore **append-only for the application**, **not tamper-proof against the
database owner or an administrator**. Tamper evidence (hash chaining or shipping to an
append-only store) is not provided. That is gap G-406, like G-44 for the operator audit.

## 9. Traceability matrix (SRC-4xx)

Column meanings:

- **M4.1 (contracts):** what this milestone implements.
- **Later:** the milestone that completes the requirement.
- **Tests:** the M4.1 tests in `packages/contracts/src/menu.test.ts`.

| ID      | Requirement                                                               | Source                                       | Decision                  | M4.1 (contracts)                                                                  | Later              | Tests                                      |
| ------- | ------------------------------------------------------------------------- | -------------------------------------------- | ------------------------- | --------------------------------------------------------------------------------- | ------------------ | ------------------------------------------ |
| SRC-401 | Categories: create, edit, archive, reorder                                | Doc 04 §7.1 p.3; §23 p.7                     | D-403, 404, 406, 414      | Category create/update schemas; reorder schema                                    | M4.2–M4.4          | Category schemas; reorder                  |
| SRC-402 | Explicit validation; stable identifiers                                   | Doc 04 §7.1 p.3                              | D-418, 428                | Name/text rules; strict objects; uuid ids                                         | M4.2 (DB CHECKs)   | Limits; strict keys                        |
| SRC-403 | No accidental destructive deletion; archive or recovery                   | Doc 04 §7.1–7.2 p.3; Doc 01 §5 p.4           | D-414, 424                | Archive/restore schemas; no delete schema                                         | M4.3               | Lifecycle schemas                          |
| SRC-404 | Item model                                                                | Doc 04 §7.2 p.3; Doc 03 §4 p.1, §8 p.2       | D-405, 407, 409, 411, 412 | Item create/update schemas                                                        | M4.2–M4.4          | Item schemas                               |
| SRC-405 | Explicit price validation; nothing silently changed                       | Doc 04 §7.2 p.3                              | D-407, 423                | Integer minor units; currency precision; presentation rules; no coercion          | M4.2               | Money and precision                        |
| SRC-406 | Currency and format                                                       | Doc 03 §8 p.2                                | D-407, 423                | Currency table (EUR, HUF; ISO exponents; HUF whole units)                         | Formatting in 8a/5 | Currency table                             |
| SRC-407 | Modifier groups: required, min/max, price adjustments                     | Doc 04 §7.3 p.3; Doc 03 §8 p.2–3             | D-408, 424                | Group and option schemas; selection invariants                                    | M4.2–M4.3          | Selection invariants                       |
| SRC-408 | Manual availability; unavailable items and options marked honestly        | Doc 04 §7.2 p.3; Doc 03 §8 p.3               | D-409                     | Availability enum and update schema                                               | M4.3               | Availability                               |
| SRC-409 | Verified safety facts: owner-confirmed, provenance, history, no inference | Doc 04 §8 p.3; Doc 03 §9 p.3; Doc 01 §12 p.6 | D-410, 426                | EU 14 codes; four states; confirm schema (no provenance accepted from the client) | M4.2–M4.4          | Allergen codes and states; mass assignment |
| SRC-411 | Media references only                                                     | Doc 05 §13 p.5; Doc 04 §11 p.4               | D-412                     | Opaque reference format; alt text required with a reference                       | —                  | Media reference                            |
| SRC-412 | Deterministic owner-defined order                                         | Doc 04 §7.1 p.3; Doc 03 §7 p.2               | D-406                     | Reorder: unique ids with versions                                                 | M4.2–M4.3          | Reorder                                    |
| SRC-413 | Controlled merchandising flags                                            | Doc 03 §7 p.2                                | D-411, 429                | Three boolean flags; no tags                                                      | —                  | Flags                                      |
| SRC-414 | Structured localization records; review states                            | Doc 01 §15; Doc 03 §15; Doc 04 §14           | D-413, 425                | Locale enum; text schemas; states `draft` and `reviewed`                          | M4.2–M4.4          | Text schemas                               |
| SRC-415 | No public exposure before publishing                                      | Doc 03 §24 p.6; Doc 05 §7 p.3                | D-402, 422, 430           | No public or customer contract defined                                            | M4.4 (rule), 8a    | —                                          |
| SRC-416 | Tenant scoping and authorization for every resource                       | Doc 04 §21–22 p.6–7; Doc 01 §10              | D-401; suspended rule     | No tenant field in any payload (server-controlled)                                | M4.2–M4.5          | Mass assignment refused                    |
| SRC-417 | Concurrency and version checks; no silent overwrite                       | Doc 04 §22 p.7, §20 p.6                      | D-415                     | `expectedVersion` required on every mutation                                      | M4.3               | Version required                           |
| SRC-418 | Activity records for material changes                                     | Doc 04 §18, §21 p.6                          | D-416, 427                | Activity action enum                                                              | M4.2–M4.3          | Action enum                                |
| SRC-419 | Validated contracts, consistent errors                                    | Doc 04 §22 p.6; Doc 01 §8 p.5                | D-417                     | Menu error kinds mapped to P-108 codes (envelope unchanged)                       | M4.4               | Error mapping                              |
| SRC-420 | Module boundaries enforced in CI                                          | Doc 02 §3 p.2                                | D-430                     | Contracts import only `zod` (existing rule)                                       | M4.4 (rule)        | `pnpm arch`                                |
| SRC-421 | Transactional multi-step writes                                           | Doc 05 §9 p.3; Doc 04 §25                    | D-415, 416                | —                                                                                 | M4.3, M4.5         | —                                          |
| SRC-422 | Migration discipline                                                      | Doc 05 §8 p.3                                | —                         | —                                                                                 | M4.2               | —                                          |
| SRC-424 | No ordering, cart, payments or POS                                        | Doc 01 §7; Doc 03 §8; Doc 05 §7              | Exclusions                | No such fields in any schema                                                      | —                  | Strict schemas                             |

SRC-423 (exact schema open; Doc 04 §29, Doc 01 §22, G-15) is answered by D-043 and this plan, with the
concrete schema in M4.2 (§10c). SRC-410 (publish-time safety checks) and SRC-425 – SRC-428 (customer UI, owner UI, publishing,
later phases) are outside Phase 4. Publishing moves to 8a.

**M4.2 (database) coverage.** Migration `0008_menu_domain.sql`; tests in
`apps/api/src/infrastructure/database/menu-schema.db.test.ts` and `catalog.db.test.ts` (§10c).

| ID      | M4.2 database enforcement                                                                    | Tests (describe block)                                      |
| ------- | -------------------------------------------------------------------------------------------- | ----------------------------------------------------------- |
| SRC-401 | Category table; depth and same-menu key; sibling-position uniqueness                         | categories; ordering                                        |
| SRC-402 | §5 CHECK constraints; uuid keys                                                              | CHECK constraints                                           |
| SRC-403 | No DELETE or TRUNCATE grant; archive columns and their CHECKs                                | grants; ordering (archive)                                  |
| SRC-404 | Item table; one category; flags; availability; media reference format                        | CHECK constraints; categories (item move)                   |
| SRC-405 | Amount CHECKs; precision trigger                                                             | money                                                       |
| SRC-406 | Currency allowlist; HUF whole units; currency lock                                           | money                                                       |
| SRC-407 | Selection CHECKs; delta range                                                                | CHECK constraints                                           |
| SRC-408 | Availability CHECKs                                                                          | CHECK constraints                                           |
| SRC-409 | EU 14 codes, four states; active confirmer; server time; history by trigger only             | allergen facts; append-only                                 |
| SRC-411 | Media reference CHECK (never a URL)                                                          | CHECK constraints                                           |
| SRC-412 | Deferrable unique positions                                                                  | ordering                                                    |
| SRC-414 | Text tables; locale and state CHECKs                                                         | CHECK constraints                                           |
| SRC-416 | RLS forced, canonical policies, backstops, composite keys, no-context and cross-tenant cases | tenant context; composite foreign keys; catalog adversarial |
| SRC-418 | Activity table; action list; append-only                                                     | CHECK constraints; append-only                              |
| SRC-421 | Deferred constraints and rollback                                                            | ordering (rollback)                                         |
| SRC-422 | Plain-SQL migration, atomic, fresh-database verified                                         | migration 0008 on a fresh database                          |

**M4.3 (services) coverage.** Code in `apps/api/src/modules/menu/`, migration 0009; tests in
`menu.service.db.test.ts` (S), `menu-concurrency.db.test.ts` (C), `menu-errors.test.ts` (E).

| ID      | M4.3 implementation                                                          | Tests                                       |
| ------- | ---------------------------------------------------------------------------- | ------------------------------------------- |
| SRC-401 | Category create, text, archive, restore, reorder; depth; caps                | S categories; C races                       |
| SRC-403 | Archive and restore only; `active_children`; `archived_parent`               | S menus, categories, groups; C archive race |
| SRC-404 | Item create, update, move, availability, text, archive, restore              | S items                                     |
| SRC-405 | Price validity via the triggers; error mapping                               | S items, options; E                         |
| SRC-406 | Currency lock; precision; concurrency                                        | S settings; C currency races                |
| SRC-407 | Group and option operations; selection rules; `max_select` vs active options | S groups; C selection race                  |
| SRC-408 | Availability for items and options                                           | S items, options                            |
| SRC-409 | Confirmation with provenance; history by trigger; revocation race            | S allergens; C G-409                        |
| SRC-411 | Media with alt text on every text record (Q4)                                | S items                                     |
| SRC-412 | Dense positions; reorder with exact sibling set and versions                 | S menus, categories; C positions            |
| SRC-414 | Text saves per locale; states `draft`/`reviewed`                             | S menus, reads                              |
| SRC-416 | Tenant and membership re-check under the tenant lock; not-found everywhere   | S authorization; C G-409                    |
| SRC-417 | Optimistic concurrency on every mutation                                     | S (version conflicts)                       |
| SRC-418 | Activity first, in the same transaction; successful changes only             | S rollback and activity                     |
| SRC-419 | Domain errors mapped to P-108 codes (with the amendment)                     | E; contracts test                           |
| SRC-421 | One transaction per operation; rollback of multi-statement failures          | S rollback                                  |

**M4.4 (owner API) coverage.** Routes in [menu-owner-api.md](menu-owner-api.md); tests in
`menu-owner-api.db.test.ts` (A) and `tests/architecture/boundaries.test.ts` (D).

| ID      | M4.4 implementation                                                              | Tests                                  |
| ------- | -------------------------------------------------------------------------------- | -------------------------------------- |
| SRC-401 | Category create, texts, archive, restore, reorder (both levels)                  | A menus/categories; A reorders         |
| SRC-403 | Archive and restore routes; no delete route                                      | A omitted routes; A archive/restore    |
| SRC-404 | Item create, update, reassignment, texts, archive, restore                       | A items                                |
| SRC-405 | Price inputs via M4.1 schemas; precision and currency errors mapped              | A 400 and 422 cases                    |
| SRC-406 | Settings `PUT` create and update; currency lock                                  | A settings                             |
| SRC-407 | Group and option routes; selection rules                                         | A groups/options; A 422                |
| SRC-408 | Option availability; item availability recorded as G-411                         | A groups/options                       |
| SRC-409 | Allergen confirmation route; session confirmer; history by the database          | A spoofing; A tree read                |
| SRC-412 | Reorder routes, 204                                                              | A reorders; A 409                      |
| SRC-414 | Text routes per locale; both locales in reads, `untranslated` when missing       | A localization; A 400 locale cases     |
| SRC-415 | No public route; omitted routes absent; D-430 rule                               | A omitted routes; D                    |
| SRC-416 | OwnerGuard on every route; tenant only from the slug; lifecycle and cross-tenant | A authentication; A tenant; A spoofing |
| SRC-417 | `expectedVersion` passed through; 409                                            | A 409                                  |
| SRC-418 | Activity by the session account for API writes                                   | A activity                             |
| SRC-419 | Error envelope and status mapping                                                | A errors (400, 404, 409, 422, 500)     |
| SRC-420 | D-430 module rule in CI                                                          | D; `pnpm arch`                         |

## 10. Milestones

| Milestone | Scope                                                                                           | Status                                                                |
| --------- | ----------------------------------------------------------------------------------------------- | --------------------------------------------------------------------- |
| M4.0      | Reconnaissance and source reconciliation                                                        | accepted                                                              |
| D-420     | Governance and configuration (`7a95dac`, CI #41)                                                | accepted                                                              |
| Records   | Governance reconciliation (this document, D-043, D-044, phase mapping, gaps)                    | done in this step                                                     |
| M4.1      | Contracts: Zod schemas, validation, limits, currency definitions, allergen codes, error mapping | accepted (`eb993f4`, CI #44)                                          |
| M4.2      | Migration, RLS, grants, catalog                                                                 | accepted (`fa25238`, CI #45)                                          |
| M4.3      | Module operations                                                                               | accepted (`23ed521`, CI #46)                                          |
| M4.4      | Owner API, contract document, D-430 rule                                                        | accepted (`584d00f`, CI #48; follow-up `f8e9c99`, CI #49)             |
| M4.5      | Adversarial suite                                                                               | complete (`baec68a`, CI #50)                                          |
| M4.6      | Closure candidate                                                                               | Phase 4 CLOSED ([closure report](../audit/phase-4-closure-report.md)) |

## 10a. M4.1 log: contracts

**Changes:** `packages/contracts/src/menu.ts` and `menu.test.ts` (28 tests), with an export added
to `src/index.ts`.

**Contents:**

- the limits from §5, counted in code points;
- name, description, short description and alt text rules (no control characters; descriptions
  allow line feeds only);
- the opaque media reference (no `/`, so never a URL);
- money: integer minor units; `fixed` and `from` with an amount, `price_on_request` without;
  `isValidAmountForCurrency` and `priceSchemaFor`; EUR and HUF, with HUF in whole forints;
- the EU 14 allergen codes and four states;
- localized text inputs: `draft` or `reviewed` only; `untranslated` exists only in reads;
- strict request schemas for settings, menus, categories, items, availability, text, modifier
  groups and options, archive and restore, reorder, and allergen confirmation;
- the activity vocabulary, with outcome `succeeded` only;
- domain error kinds mapped to existing P-108 codes, with the envelope unchanged.

**Deliberately not included:**

- any publish, public or customer contract;
- delete;
- bulk operations;
- free-text tags;
- category re-parenting. Moving a category under another parent is not a source-stated
  operation, so categories are created with their parent; items may change category, per
  Doc 04 §7.2.

**Proof the tests guard the rules.** Four mutations were each caught, and each was reverted:

- the name limit reduced to 80;
- `/` allowed in media references;
- the HUF whole-unit rule removed;
- `.strict()` removed from allergen confirmation.

## 10b. M4.1 review (owner, 2026-11-28): corrections and confirmed decisions

**Mandatory corrections, applied:**

- **Short description and alt text: at most 500 characters each**, the values the owner states
  were approved.
  - The revised plan's table (B5) had proposed 160 and 250. Implementing those narrowed approved
    limits, so they are corrected and not narrowed again.
  - `MENU_LIMITS.shortDescriptionMax` and `altTextMax` are 500.
  - Boundary tests accept 500 and reject 501, on each field schema, in code points, and inside
    the item text payload.
  - Mutation checks: narrowing either limit (to 160, or to 499) makes the tests fail.

**Confirmed by the owner:**

- **Separate item and modifier-group operations** are approved. G-408 is resolved.
- **Category re-parenting is excluded from Phase 4.** A category's parent is set when it is
  created; moving it to another parent is deferred. Moving an item to another category remains
  supported.
- **Expected-version concurrency for modifier groups and options** is approved.
- **The character-counting correction** (§5) is accepted. Phase 2 behaviour is unchanged.

## 10c. M4.2 log: database schema, migration and tenant isolation

**Scope delivered** (owner authorization "M4.2 only", 2026-11-28): migration
`apps/api/migrations/0008_menu_domain.sql`, the runtime allowlist in
`apps/api/src/infrastructure/database/role-policy.ts`, the catalog rules in `catalog.db.test.ts`,
and the schema tests in `menu-schema.db.test.ts`. No module code, API, UI or publishing.

**Tables (14):**

- `menu_settings`, `menus`, `menu_categories`, `menu_items`, `modifier_groups`, `modifier_options`;
- the text tables `menu_texts`, `category_texts`, `item_texts`, `modifier_group_texts`,
  `modifier_option_texts`;
- `item_allergens`, `item_allergen_history`, `menu_activity`.

**Isolation (unchanged model, D-028, D-035):**

- Every table has RLS enabled and forced, the canonical tenant policy for `app_runtime`, and the
  restrictive backstop `<table>_tenant_guard` for `app_runtime` and `app_operator`.
- History and activity have separate SELECT and INSERT policies only: no UPDATE or DELETE
  policy exists.
- The tenant context comes only from `withTenant()`; the tests use it for every write.
- `app_owner` has no row policy, so it reads and writes no menu rows. `app_operator` and
  `app_definer` have no privilege on any menu table.
- No SECURITY DEFINER function. The six trigger functions are SECURITY INVOKER, run under the
  caller's RLS, are owned by `app_owner`, have a pinned `search_path`, and nobody may EXECUTE
  them directly.

**Keys:** every primary key is `(tenant_id, id)` (or the natural key with `tenant_id`), and every
foreign key includes `tenant_id`:

- a child can never reference another tenant's parent, because foreign-key checks bypass RLS
  and the composite key is what stops it;
- a duplicate-key error cannot reveal that an identifier exists in another tenant;
- allergen confirmers and activity actors reference `app.memberships (tenant_id, account_id)`.

**Grants:**

- The runtime has SELECT and INSERT, and UPDATE only on the columns an operation may change.
- Immutable for the runtime: `tenant_id`, `id`, parent references (no re-parenting or menu move;
  an item may still change category), locale keys, creation times and the confirmation time.
- No DELETE or TRUNCATE anywhere (D-414).
- On history and activity: SELECT, plus INSERT without the time and identifier columns.
- `role-policy.ts` lists exactly these 40 table privileges; the startup check refuses any
  difference.

**Rules enforced by the database:**

| Rule                                                                                                    | Mechanism                                                                               |
| ------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| §5 limits (names, descriptions, alt text, media reference, prices, deltas, selection, versions)         | CHECK constraints, in code points (`length()`)                                          |
| Price present iff `fixed`/`from`; position iff active; archive time iff archived                        | CHECK constraints                                                                       |
| Locales `en`/`hu`; text states `draft`/`reviewed` (no row = untranslated)                               | CHECK constraints                                                                       |
| EU 14 codes and the four allergen states; the activity action list; outcome `succeeded`                 | CHECK constraints                                                                       |
| Two category levels, parent in the same menu (D-404)                                                    | Composite foreign key on `(tenant, menu, parent, true)` → `(tenant, menu, id, is_root)` |
| Unique sibling positions (D-406)                                                                        | Deferrable unique constraints, checked at commit so a reorder can permute               |
| Currency precision, HUF in whole forints, for item prices and option deltas (D-407, D-423)              | Trigger `menu_amount_precision` (SQLSTATE `PTM02`; `PTM01` when no currency is set)     |
| Currency locked once any price exists, archived records included (D-423)                                | Trigger `menu_currency_lock` (`PTM03`)                                                  |
| The confirmer is an active member; the confirmation time is server time (D-426)                         | Trigger `item_allergen_confirm` (`PTM04`)                                               |
| Every confirmation writes one history row; history cannot be written directly                           | Triggers `item_allergen_record_history` and `item_allergen_history_guard` (`PTX02`)     |
| History and activity refuse UPDATE, DELETE and TRUNCATE, for every role the triggers bind               | Trigger `menu_record_immutable` (`PTX01`), on top of missing privileges and policies    |
| Nobody, not even the owner, may TRUNCATE menu data (TRUNCATE ignores RLS); the owner has no history DML | Privileges revoked from `app_owner`                                                     |

**Rules left to the service (M4.3)**, because they need request context or are proposals:

- alt text when a media reference is set (it is per locale, in another row);
- `max_select` not above the active option count;
- no new children under archived parents;
- dense positions (no gaps);
- the tenant's active status (the owner guard);
- the resource caps of §6 (not approved).

**Implementation choices for owner review.** None changes an approved decision; each is the
narrowest reading the plan allowed.

1. **Currency lock scope:** "once any priced item exists" is read as any item with an amount
   **or any option with a non-zero price delta**, archived or not.
   - Otherwise a currency change could leave option deltas invalid for the new currency.
2. **Precision also applies to option deltas.** D-407 requires currency precision for all money.
3. **History is written by the database.** A trigger writes one history row per confirmation,
   and a direct INSERT is refused.
   - This guarantees that history exists for every change without a SECURITY DEFINER function.
   - M4.3 therefore does not write history itself.
4. **Server time for confirmations:** a trigger always sets `confirmed_at`, and activity times
   default to the server time. The runtime cannot set either.
5. **Position convention for every ordered entity:** positions are integers ≥ 0, and an
   archived record has no position. The plan stated this for menus only; categories, items,
   groups and options follow the same rule.
6. **Error codes for M4.3 mapping:** `PTM01` currency not set, `PTM02` precision, `PTM03`
   currency locked, `PTM04` confirmer not active, `PTX02` direct history insert.
   - Constraint names identify CHECK, foreign-key and unique violations.
7. **Activity entity types:** `menu_settings`, `menu`, `category`, `item`, `modifier_group`,
   `modifier_option`.
   - A reorder record references the parent scope: the tenant's settings for menus, otherwise
     the parent record.
   - An allergen confirmation references the item; its detail is in the history.
8. **Catalog rule extension:** an INSERT-only runtime policy must have no USING clause and the
   canonical WITH CHECK.
   - Previously any runtime policy needed the canonical USING clause, which an INSERT policy
     cannot have. This adds a rule and loosens none.

**Verified in tests** (`menu-schema.db.test.ts`, 119 tests; catalog, 6 new adversarial tests):

- **Fresh database:** global setup provisions and migrates a new database; all 14 tables have
  RLS forced. A late failure inside 0008 leaves no menu table or function and no `applied`
  record, and the real 0008 then applies cleanly.
- **Without a tenant context:**
  - every table returns zero rows, although rows exist;
  - INSERT is refused by RLS;
  - UPDATE changes nothing.
- **In another tenant's context:**
  - only that tenant's rows are visible;
  - an UPDATE by identifier changes nothing;
  - a row stamped with another tenant's id is refused.
- **Cross-tenant references:** ten foreign-key cases are refused (category, subcategory, item,
  group, option, texts, allergen, confirmer, actor).
- **Constraints:** each §5 limit at its boundary, accepted and refused (for example 120/121 code
  points with emoji, 500/501, 2,000/2,001); presentation and amount rules; selection rules;
  locales, states, codes and actions.
- **Ordering and rollback:**
  - a permutation inside one transaction succeeds;
  - a duplicate position fails at commit and rolls back the whole transaction, activity record
    included;
  - an application error rolls everything back.
- **Grants:**
  - DELETE and TRUNCATE are refused for the runtime on all 14 tables;
  - the immutable columns are not updatable;
  - the owner cannot TRUNCATE any menu table;
  - the restricted runtime role passes the startup role check.
- **Append-only:** UPDATE, DELETE and TRUNCATE are refused for the runtime, the owner, the
  definer (via SET ROLE) and the operator.
  - A superuser is refused by the triggers.
  - **Limitation shown by a test:** a superuser with `session_replication_role = replica`
    bypasses the triggers. The test runs inside a rolled-back transaction (G-406).
- **Mutation checks** (each change made temporarily, the tests run, then reverted):

  | Change                                    | Failing tests                                               |
  | ----------------------------------------- | ----------------------------------------------------------- |
  | Precision trigger removed                 | 10                                                          |
  | History guard disabled                    | 1                                                           |
  | `tenant_id` made updatable                | 1                                                           |
  | Depth key replaced by a plain foreign key | 2                                                           |
  | Confirmer status check removed            | 1                                                           |
  | Owner keeps DELETE on history             | 10                                                          |
  | Permissive policy widened to `true`       | 8 (the backstop still isolated, and the catalog flagged it) |
  | Name limit raised to 200                  | 1                                                           |

**Residuals (recorded in GAPS):**

- G-406 (append-only, not tamper-proof) stays open, now with the test above as evidence.
- G-409: two races the database does not close.
  - A confirmer's membership revoked concurrently with a confirmation. The runtime cannot lock
    memberships, so the owner guard and session revocation remain the controls.
  - A currency change under REPEATABLE READ or SERIALIZABLE racing a new price. `withTenant()`
    uses READ COMMITTED, where `FOR SHARE` serialises the two.
- G-410: the service-level rules listed above, which M4.3 must implement and test.

## 10d. M4.3 log: domain services and transactional operations

**Authority:** the owner's M4.3 authorization and final decisions (2026-11-28):

- **Q1:** refuse to archive a parent that still has active children (`active_children`); no
  cascade.
- **Q2:** caps count active records only.
- **Q3:** migration 0009.
- **Q4:** alt text on every text record when media is attached.
- **Contract amendment:** `limit_reached` and `active_children`.
- **Approved defaults:** listed below.

**Delivered:** `apps/api/src/modules/menu/` and migration `0009_menu_concurrency.sql`.

- **Files:**
  - `menu.service.ts`: the operations and reads;
  - `menu-transaction.ts`: the transaction sequence and locking convention;
  - `menu-errors.ts`: error kinds and the database mapping;
  - `menu-caps.ts`;
  - `menu.module.ts` and `index.ts`.
- **Not delivered (M4.4):** no controller, and the module is not registered in the application.

**Operations.** Each is one `withTenant()` transaction as the restricted runtime role, and each
validates its input with the M4.1 contract.

| Area     | Operations                                                                                              |
| -------- | ------------------------------------------------------------------------------------------------------- |
| Settings | create; update (currency, source locale)                                                                |
| Menus    | create; save text; archive; restore; reorder                                                            |
| Category | create (top level or under a top-level category); save text; archive; restore; reorder                  |
| Items    | create; update (category move, price, media, flags); availability; save text; archive; restore; reorder |
| Groups   | create with options; update selection rules; save text; archive; restore; reorder                       |
| Options  | create; update (delta, availability); save text; archive; restore; reorder                              |
| Allergen | confirm (first or repeated; `expectedVersion: null` for a first confirmation)                           |
| Reads    | settings; menu list; menu tree (texts, items, allergens, groups, options)                               |

**Transaction sequence** (`MenuTx`, the only implementation):

1. READ COMMITTED is required; any other level is refused.
2. The activity records are inserted first.
3. Tenant status and membership status are re-checked; otherwise `not_found`.
4. Parent rows are locked top-down.
5. The operation runs.

A failure anywhere rolls everything back, activity records included.

**Locking convention:**

- **Order:** tenant row (key share, from the activity foreign key) → the tenant's menu list (a
  transaction advisory lock) → menu → top-level category → second-level category → item → group
  → option.
- Two records of the same kind are locked in id order; an item move locks the top-level category
  first.
- Every sibling-scope change is made under its parent's lock: create, archive (with gap
  compaction), restore, reorder, cap checks and child checks.
- **Advisory key:** `hashtextextended('app.menus:list:' || tenant_id, 0)`. A collision only makes
  one tenant wait for another; it grants nothing.

**G-409: revocation and tenant status (resolved, with a stated dependency):**

- **Mechanism:** migration 0009 adds `menu_activity_tenant_fk`. Because the activity insert comes
  first, every menu write holds a `FOR KEY SHARE` lock on the tenant row until it commits.
- **Why it covers revocation:** every Phase 2 path that ends an owner's authority over an active
  tenant locks that row `FOR UPDATE` first (suspension, retirement, owner revocation, ownership
  transfer), and that conflicts with the key-share lock.
  - Account deactivation and identity unlinking are refused while the account owns an active
    tenant.
- **Ordering:** a status change in progress makes the menu write wait. The write then re-reads,
  with a fresh snapshot, and refuses. A status change that starts later waits for the write to
  commit.
- **No deadlock:** the actor key is deferred to commit, so the membership is locked after the
  tenant, the same order as the operator paths.
- **Tests (real operator functions as `app_operator`):**
  - a confirmation in flight blocks a suspension, and also an ownership transfer; the
    confirmation commits first;
  - a suspension in flight, and also a transfer, blocks a confirmation, which is then refused
    with nothing written;
  - `FOR UPDATE NOWAIT` on the tenant row fails while a menu write is open;
  - the actor key fails at commit, not at the statement.
- **Regression guard:** a static test requires every function that updates tenant or
  membership status to lock the tenant row first. A second test requires the account-level
  changes to refuse an account that owns an active tenant.
- **Limitation:** an owner session revoked (logout) while a request is already running is not
  covered, the same as every existing owner route. The guarantee also depends on the Phase 2
  locking order, which the static test guards.

**G-409: currency change and price writes (resolved):**

- **READ COMMITTED (the level `withTenant()` uses):** the M4.2 triggers serialise the two writes.
  - A currency change in flight makes a price write wait; the write is then refused
    (`currency_precision`).
  - An item price, or a non-zero option delta, in flight makes a currency change wait; it is
    then refused (`currency_locked`).
- **Other levels:** 0009 makes the lock trigger refuse a currency change outside READ COMMITTED
  (`PTM05`). This closes the snapshot race reproduced in M4.3, where HUF ended up with an amount
  of 1999.
- Tests run real overlapping transactions at READ COMMITTED, REPEATABLE READ and SERIALIZABLE.

**G-410 rules (resolved, in the service under the locks above):**

| Rule                                     | Enforcement                                                                                                                                                              |
| ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Alt text with media (Q4)                 | Every text record needs alt text to attach media; a text save or clear without it is refused while media is attached; removing media lifts the rule; restore revalidates |
| `max_select` ≤ active options            | Group create, update and restore; option archive (for an active group)                                                                                                   |
| No active child under an archived parent | Archive refused with `active_children` (Q1); create, restore and move into an archived parent refused with `archived_parent`; both under the parent's lock               |
| Dense positions                          | 0 … n−1: create and restore append, archive and move close the gap, reorder must name exactly the active siblings at their versions                                      |
| Tenant active, member active             | Re-checked in every transaction after the tenant lock                                                                                                                    |
| Caps (§6, Q2)                            | Create and restore; active records only; under the parent lock or the menu-list lock                                                                                     |
| Money, allergen provenance               | M4.2 triggers (precision, lock, active confirmer, server time, history). The service never writes history.                                                               |

**Approved defaults, as implemented:**

- A text save takes the owning record's `expectedVersion` and increments both that record's and
  the text's version.
- Every change increments a record's version, including position changes from compaction.
- Creating a modifier group records one activity entry for the group and one for each option.
- Reorder activity references the parent scope (the tenant's settings for menus).

**Interpretations for owner review** (not among the approved defaults):

1. **Archived records stay editable** (texts, prices, selection rules, availability). Only
   restore changes their status, and they cannot receive new children.
   - The approved archive and restore procedure for a required group needs this: its selection
     rules are lowered while it is active, or raised while it is archived.
2. **Allergen facts may be confirmed on an archived item**, so safety facts can be kept current
   before a restore. Allergen facts have no status and are not children under Q1.
3. **Malformed path identifiers are `not_found`, not `invalid_request`,** so a malformed id and
   an unknown id are indistinguishable.

**Error mapping** (`menu-errors.ts`; unit-tested):

| Database error                               | Domain kind                        |
| -------------------------------------------- | ---------------------------------- |
| `PTM01`                                      | `currency_not_set`                 |
| `PTM02`                                      | `currency_precision`               |
| `PTM03`                                      | `currency_locked`                  |
| `PTM04`                                      | `not_found`                        |
| Position unique violation                    | `position_conflict`                |
| Other unique violation                       | `version_conflict`                 |
| Selection CHECK                              | `invalid_selection_rules`          |
| Other CHECK                                  | `invalid_request`                  |
| Depth foreign key                            | `category_depth_exceeded`          |
| Other foreign key                            | `not_found`                        |
| Deadlock or serialization failure            | `version_conflict`                 |
| `PTM05`, `PTX01`, `PTX02`, permission denied | stay internal (programming errors) |

**Evidence (this session):**

- `menu.service.db.test.ts` (41 tests): authorization (unknown, non-member, revoked, suspended,
  retired, malformed), cross-tenant, missing tenant context, isolation level, settings, menus,
  categories, items, groups and options, allergens, rollback and activity, reads.
- `menu-concurrency.db.test.ts` (16 tests): G-409 races, caps, positions, parent/child and
  selection rules under concurrent writers. Six consecutive runs: all green.
- `menu-errors.test.ts`: 22 unit tests.
- **0009:** fresh-database and atomic-failure tests (`menu-schema.db.test.ts`, +2); a catalog
  rule and an adversarial test for both keys.

**Mutation checks** (each made temporarily, the tests run, then reverted):

| Change                                        | Failing tests |
| --------------------------------------------- | ------------- |
| 0009 tenant foreign key removed               | 14            |
| 0009 isolation guard removed                  | 1             |
| Re-check after the tenant lock removed        | 2             |
| Activity insert no longer first               | 10            |
| Menu cap removed                              | 2             |
| Category `active_children` check removed      | 2             |
| Alt-text check on text save removed           | 1             |
| `max_select` check on option archive removed  | 3             |
| Parent lock on item create replaced by a read | 2             |
| Reorder exact-set check removed               | 2             |
| Menu-list advisory lock removed               | 1             |

## 10e. M4.4 log: owner API

**Authority:** the owner's M4.4 authorization (2026-11-29). It fixes:

- the route set;
- settings `PUT` for both create (201) and update (200);
- responses as serialized M4.3 views, with `packages/contracts` unchanged;
- both locales in every read, with missing ones `untranslated`;
- the explicit route omissions.

**Delivered:**

- **Contract:** [menu-owner-api.md](menu-owner-api.md), the canonical route table (33 routes),
  bodies, responses, status codes, errors, locales and omissions.
- **Controller:** `apps/api/src/modules/menu/menu-owner.controller.ts`. A thin boundary over
  MenuService:
  - the account comes from the owner session, the tenant from the `:slug` path;
  - no database access, domain rule or transaction;
  - menu errors are turned into the existing envelope through the global filter.
- **Registration:** `MenuModule` declares the controller, and `create-app.ts` imports it. That
  is the composition-root exception of D-430.
- **D-430 rule:** `menu-module-composition-root-only` (dependency-cruiser) with its fixture tree.
  - **Reported:** another module (value, type-only and dynamic imports), the bootstrap entry,
    and a test helper outside the module.
  - **Not reported:** `create-app.ts`, the module's own test, and the similarly named
    `menuboard` module.
  - Which menu file `create-app.ts` may import (`index.ts` only) stays enforced by
    `api-module-entry-only`.

**Reconciliation of the authorized route list with M4.3** (recorded as deviations for review):

1. **Added:** `PUT menus/:id/texts/:locale`, because the authorization requires menu texts
   through the existing text-route structure.
2. **`GET menus/:id/categories`** returns exactly the menu tree's `categories`. There is no
   alternate read model.
3. **`PATCH categories/:id`** is not implemented: the authorization allows it only for existing
   M4.3 category update capabilities, and there are none.
4. **Menu reorder and item availability:** M4.3 implements them, but they are not in the
   authorized route set. They are **not exposed**, and are recorded for decision as G-411.
   Option availability is exposed through `PATCH modifier-options/:id`, as in its contract.
5. **Allergen route:** `PUT items/:id/allergens/:code`, from the revised plan. It returns 200
   `{ version }` for both first and later confirmations, because it is a `PUT` upsert and the
   service returns a version only.
6. **Group creation** returns the service's `{ id, version, options }`, where `options` are the
   new option ids.
7. **`GET menu/settings` before creation is 404.**

**Verified in tests** (`menu-owner-api.db.test.ts`, 93 tests; the real application over HTTP,
real owner sessions, PostgreSQL as the restricted runtime role):

- **Every route** is registered and refuses, with 401, a request without a session, without the
  BFF credential, with a forged session or with an operator session.
- **Omitted routes** do not exist (404), and the controller source has no database access.
- **Not found, with nothing written:** an unknown or malformed slug, a non-member, a revoked
  membership, a suspended or retired tenant, and another tenant's ids on the attacker's own
  slug, across reads and writes.
- **Spoofing:**
  - a tenant id in a body is refused (400), and in a query string refused (400);
  - tenant headers are ignored: the menu is created in the session's own tenant;
  - account fields (`accountId`, `actor`, `confirmedBy`, …) are refused (400);
  - the confirmer and the activity actor are the session's account.
- **Settings create and update discrimination;** the currency lock (422).
- **End to end through the API:** the full tree in both locales, with `untranslated` and no
  fabricated text. Archive and restore return 200 with versions; reorders, including the
  second-level `parentId` case, return 204 with no body. Also item update and reassignment,
  group and option operations, texts and activity.
- **400 cases:** 26 malformed bodies, locales, queries and values.
- **404:** malformed ids.
- **409:** version and position conflicts.
- **422:** `active_children`, `archived_parent`, `limit_reached`, `currency_precision`,
  `currency_not_set`, `alt_text_required`, selection rules.
- **500:** a real permission failure gives the generic envelope with no detail, and the write
  rolls back.
- **Rate limit:** the existing owner limit gives 429 on menu routes.
- **D-430:** the fixture tests (3), and a real-tree probe (a tenancy file importing the menu
  module) failed `pnpm arch`; the probe was then removed.

**Mutation checks** (each made temporarily, the API tests run, then reverted):

| Change                                        | Failing tests                                                        |
| --------------------------------------------- | -------------------------------------------------------------------- |
| `OwnerGuard` removed                          | 92                                                                   |
| Path-locale check removed                     | 1                                                                    |
| Query-string check removed                    | 1                                                                    |
| Settings `PUT` always creates                 | 2                                                                    |
| Missing locales not filled as `untranslated`  | 1                                                                    |
| 409 mapping removed                           | 2                                                                    |
| Reorder returns 200 with a body               | 1                                                                    |
| Account read from the body before the session | **0 at M4.4; 1 after the follow-up test (see the correction below)** |

**Correction (M4.4 verification review, owner-authorized follow-up).** The account-from-body
mutant was reported here as "equivalent". **That was wrong.**

- **What was right:** every route that takes a body validates it with a strict M4.1 schema
  before use, so on PUT, POST and PATCH a body carrying an account field is refused with 400.
  Tests for that refusal (four field names) were added at M4.4.
- **What was wrong:** the five GET routes do not validate a body. HTTP allows a body on a GET,
  and the API's JSON body parser parses it.
  - Under the mutant, a GET carrying the victim's account id on the victim's slug ran as the
    victim. It returned the victim's menu: a cross-tenant read.
  - The 93 M4.4 tests never sent a GET body, because `fetch` cannot, so the mutant survived.
  - The mutation therefore revealed a **missing regression test**, not an equivalence.
- **The shipped code is not affected.** `actor()` takes the account only from the verified
  session principal set by `OwnerGuard`. No GET handler takes a body. The controller passes
  `req.body` only to the service, which validates it.
- **The follow-up test:** "a GET body naming the victim account cannot make the request run as
  that account" (`menu-owner-api.db.test.ts`, now 94 tests). It uses `node:http` to send GET
  requests with a JSON body naming the victim's account and tenant, with the attacker's valid
  owner session. It requires:
  - 404, with no victim data, on the victim's slug (menu list, menu tree, categories, settings);
  - only the attacker's own empty list on the attacker's own slug;
  - no write for either tenant;
  - the victim's own session still able to read its menu, so the setup is meaningful.
- **Result:** run against the exact mutation, the test **failed**, the mutant returning
  200 with the victim's menu, while the other 93 passed. The original controller was then
  restored (SHA-256 matched) and all 94 tests passed. The mutant is now **detected**.
- M4.5 has not started.

**Not done (out of scope):** M4.5 (the adversarial milestone) and M4.6 (closure). No public
route, publishing, UI or other excluded feature.

## 11. Consistency verification (Step 2, before any code)

| Check                                      | Result                                                                                                                                                             |
| ------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Decisions consistent with each other       | Two conflicts were found and resolved, both reported at the M4.1 gate: name limits reconciled upward (§5), and payload granularity follows the endpoint list (§4). |
| Roadmap and phase mapping consistent       | `phase-mapping.md` shows 4 → 8a → 5 …, with 8b in place of the former Phase 8 analytics; SEQ-3 resolved; STATUS rows match.                                        |
| Phase 4 exclusions intact                  | No UI, public read path, publishing, analytics, AI, ordering or payments appear in any Phase 4 decision or contract.                                               |
| Phase 8a separately gated, not authorized  | Recorded in D-044, STATUS and this document.                                                                                                                       |
| Phase 5 unauthorized                       | Recorded in D-044 and STATUS.                                                                                                                                      |
| Security and isolation requirements intact | Server-controlled tenant, RLS with backstops, composite foreign keys, no DELETE grant, strict contracts, indistinguishable 404, adversarial suite (M4.5).          |
| Immutability claims accurate               | Corrected in §8.                                                                                                                                                   |
| Specification PDFs                         | Unchanged.                                                                                                                                                         |
