# Phase 4 — Menu domain: reconciled plan and traceability

**Status:**

- M4.0 (read-only reconnaissance) is accepted.
- D-420 (governance and configuration step, `7a95dac`, CI #41) is accepted.
- The revised plan and decisions D-422 – D-430 are approved in principle, with the owner's
  amendments (owner, 2026-11-28).
- **Authorized:** this governance reconciliation, then **M4.1 only**.
- **Not authorized:**
  - M4.2 onward, each of which needs the owner's review of the previous milestone;
  - Phase 8a and Phase 5;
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

## 6. Resource caps (proposed; justified; **not enforced before M4.3 approval**)

These are per-tenant safeguards, not product quotas. M4.1 introduces none of them: the contracts
bound only the size of a single request. Each cap is enforced only if the owner confirms it at
the M4.3 gate.

| Cap                      | Proposed | Justification                                                                                                              |
| ------------------------ | -------- | -------------------------------------------------------------------------------------------------------------------------- |
| Modifier groups per item | 10       | Bounds the customer's choice structure (Doc 03 §8) and the item read size. A larger value would still fit in one response. |
| Options per group        | 30       | A group payload with 30 options at the maximum lengths stays under the 32 KB request body limit.                           |
| Menus per tenant         | 20       | Bounds the "list menus" response and ordering work. Larger venues would rarely need more named menus; adjustable.          |
| Categories per menu      | 200      | Bounds one menu tree read and a reorder list (one 32 KB request carries about 200 ids and versions).                       |
| Items per category       | 300      | Bounds a category reorder list. The same request-size reasoning as above; a reorder of more siblings would need paging.    |

If the owner prefers no caps, the reorder and read operations need pagination, which would be a
plan change at M4.3.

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
concrete schema in M4.2. SRC-410 (publish-time safety checks) and SRC-425 – SRC-428 (customer UI, owner UI, publishing,
later phases) are outside Phase 4. Publishing moves to 8a.

## 10. Milestones

| Milestone | Scope                                                                                           | Status                                         |
| --------- | ----------------------------------------------------------------------------------------------- | ---------------------------------------------- |
| M4.0      | Reconnaissance and source reconciliation                                                        | accepted                                       |
| D-420     | Governance and configuration (`7a95dac`, CI #41)                                                | accepted                                       |
| Records   | Governance reconciliation (this document, D-043, D-044, phase mapping, gaps)                    | done in this step                              |
| M4.1      | Contracts: Zod schemas, validation, limits, currency definitions, allergen codes, error mapping | implemented; awaiting owner review (M4.1 gate) |
| M4.2      | Migration, RLS, grants, catalog                                                                 | not authorized (owner review)                  |
| M4.3      | Module operations                                                                               | not authorized                                 |
| M4.4      | Owner API, contract document, D-430 rule                                                        | not authorized                                 |
| M4.5      | Adversarial suite                                                                               | not authorized                                 |
| M4.6      | Closure candidate                                                                               | not authorized                                 |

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
