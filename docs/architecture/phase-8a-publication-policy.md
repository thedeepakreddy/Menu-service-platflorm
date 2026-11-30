# Phase 8a — publication contracts and validation policy (8a.1)

Status: **implemented in 8a.1 (`f78c085`, CI #52), amended by the G-413 review (§8), awaiting
owner review.** Decisions: [D-045](../DECISIONS.md#d-045) (owner decisions P-1 – P-18 from the
8a.0 preflight, and the G-413 review decisions). Roadmap: [D-044](../DECISIONS.md#d-044).

8a.1 delivers contracts and a pure validation policy only. Nothing here persists, publishes or
serves anything:

- no migration, table, constraint or database access;
- no publishing transaction and no active-sequence logic;
- no route and no public resolver.

Those are 8a.2 and later, each behind its own authorization.

## 1. Code

| Part                                                                 | Path                                                                                                 |
| -------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| Contracts (limits, levels, codes, requests, responses, snapshot v1)  | `packages/contracts/src/publication.ts`                                                              |
| Activity vocabulary amendment (`menu.published`, P-17)               | `packages/contracts/src/menu.ts`                                                                     |
| Validation policy, canonical serialization, fingerprint, measurement | `apps/api/src/modules/menu/publication-policy.ts`                                                    |
| Tests                                                                | `packages/contracts/src/publication.test.ts`; `apps/api/src/modules/menu/publication-policy.test.ts` |
| Provenance evidence (G-413.2; reads the existing schema only)        | `apps/api/src/modules/menu/publication-provenance.db.test.ts`                                        |

The policy lives inside the menu module (D-430). It reads only the M4.3 read views
(`MenuTree`, `MenuSettingsView`) and does not bypass the menu domain. It is not exported from
the module's `index.ts`: nothing outside the module needs it before 8a.2.

## 2. Decision traceability

| Decision   | Where it is implemented in 8a.1                                                                                                                                                                  |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| P-1        | One snapshot holds every active menu of the tenant (`PublicationInput.menus`, `publicationSnapshotSchema.menus`)                                                                                 |
| P-2        | Contracts for validate, publish and read-only history (`publicationSummarySchema`). No preview, unpublish or rollback contract; the vocabulary rejects `menu.unpublished` and `menu.rolled_back` |
| P-3        | Separate request contracts: `validatePublicationRequestSchema` and `publishRequestSchema`; separate refusal kinds `PUBLICATION_ERROR_KINDS`                                                      |
| P-4        | `source_text_missing` blocks; `translation_missing` warns                                                                                                                                        |
| P-5        | Draft text publishes; its `state` is copied into the snapshot; `text_not_reviewed` warns                                                                                                         |
| P-6        | Recorded allergen facts are copied exactly; no fact is added or inferred. Display stays gated by G-401 (§6)                                                                                      |
| P-7        | No tenant safety policy; `allergen_facts_unconfirmed` is a warning and certifies nothing                                                                                                         |
| P-8        | Levels `blocker`, `warning`, `info`; 15 fixed codes with fixed levels (§3; `empty_menu` added by G-413.5)                                                                                        |
| P-9        | Snapshot schema version 1; SHA-256 fingerprint over the canonical bytes. Actor and timestamp belong to the stored row (8a.2)                                                                     |
| P-10       | Contract only: `publicationSummarySchema.sequence`. The active-sequence rule is implemented in 8a.2                                                                                              |
| P-11       | `publishRequestSchema` carries the validated fingerprint; `fingerprint_stale` (409). Locking and isolation are 8a.2                                                                              |
| P-12       | `content_unchanged` warning; `publishResultSchema.created`. The idempotent write is 8a.2                                                                                                         |
| P-13       | The snapshot has no record id, tenant id, account id, version, position or confirmer (schema and tests)                                                                                          |
| P-14, P-15 | Public delivery, 8a.5 or later. Nothing in 8a.1                                                                                                                                                  |
| P-16       | 5,000 active items and 4,194,304 serialized bytes, both blockers (§4)                                                                                                                            |
| P-17       | `menu.published` added to `MENU_ACTIVITY_ACTIONS`. `MenuTx` cannot record it yet (its type excludes it); the CHECK migration is 8a.2                                                             |
| P-18       | Nothing deletes; G-402 stays open                                                                                                                                                                |
| G-411      | Deferred: no reorder or item-availability route is added                                                                                                                                         |

## 3. Findings

Order: level (blocker, warning, info), then the code order below, then traversal order (owner
order of menus, categories, items, groups, options; texts by locale). The same input always
produces the same list.

| Code                         | Level   | Raised when                                                                                                      |
| ---------------------------- | ------- | ---------------------------------------------------------------------------------------------------------------- |
| `tenant_not_active`          | blocker | the tenant is not active                                                                                         |
| `settings_missing`           | blocker | no menu settings; then no snapshot, `fingerprint` and `serializedBytes` are null                                 |
| `no_active_menu`             | blocker | no active menu                                                                                                   |
| `source_text_missing`        | blocker | an included record has no text in the source locale (`locale` = the source locale)                               |
| `media_alt_text_missing`     | blocker | an item with a media reference has a text record without alt text, in each locale the snapshot carries (G-413.4) |
| `selection_unsatisfiable`    | blocker | structural: an active group has fewer active options than `minSelect`, or `maxSelect < minSelect` (G-413.3)      |
| `publication_too_large`      | blocker | over a P-16 limit; `detail` gives the measure, limit and actual value                                            |
| `translation_missing`        | warning | an included record has no text in a non-source locale (`locale` = the missing one)                               |
| `text_not_reviewed`          | warning | a text record is a draft                                                                                         |
| `allergen_facts_unconfirmed` | warning | an item has an EU 14 allergen with no fact or with `unknown`                                                     |
| `empty_menu`                 | warning | an active menu that would publish no item (no category, or only empty ones; G-413.5)                             |
| `empty_category`             | warning | a second-level category without items; a top category without items whose subcategories are all empty            |
| `item_unavailable`           | warning | an included item is unavailable (it is published as unavailable)                                                 |
| `content_unchanged`          | warning | the fingerprint equals the active publication's (publishing would be the P-12 no-op)                             |
| `archived_excluded`          | info    | archived records, or records under an archived parent, were left out; `count` is how many                        |

Group availability is not checked: availability is operational and published as it is.

**Bounds (G-413.1).**

- Every finding is evaluated first; then the first `maxFindings` = 200 in the order above are
  returned in `findings` (the displayed subset).
- `totals` counts every finding by level.
- `truncated` is true exactly when the totals exceed 200.
- `publishable` follows `totals.blocker`, so an undisplayed blocker still refuses publication.
- Because blockers sort first, a blocker is always displayed when one exists. A blocker can be
  left undisplayed only when more than 200 blockers precede it.
- The response contract refines this: it rejects any response whose displayed counts per level
  differ from a prefix of the totals, whose `truncated` or `publishable` disagree with the totals,
  whose order or levels are wrong, or whose fingerprint and size are not both present or both
  absent.
- Every finding has a fixed shape with no free text, so a response stays well under 64 KiB
  (tested). The value 200 is approved by the owner (G-413.1).

## 4. Size limits and measurement (P-16)

- **Items:** active items in active categories of active menus, both levels. `5,000` passes;
  `5,001` is a blocker with `detail { measure: 'active_items', limit: 5000, actual: 5001 }`.
- **Bytes:** the exact UTF-8 length (`Buffer.byteLength`) of the canonical serialization that is
  fingerprinted and would be stored. `4,194,304` passes; `4,194,305` is a blocker with
  `measure: 'serialized_bytes'`. Characters are not counted: `é` is 2 bytes, `€` 3, `😀` 4 (2 UTF-16
  units), and JSON escaping counts (`"` serializes as 2 bytes). All of these are tested at the
  boundary.
- Both limits are checked independently; both findings appear when both are exceeded.

**Observed interaction (G-412).** Measured on test fixtures, a minimal item serializes to about
420 bytes and an item with all 14 allergen facts recorded to about 1,730 bytes. A fully
confirmed menu therefore reaches the byte limit at about 2,400 items, before the item limit. An
item at the maximum text lengths in both locales is about 6.7 KB, which is about 620 items. The
owner confirmed both limits as final for 8a.1 (G-413 review directive): they are enforced
independently, and neither the limits nor the snapshot representation, serialization or
fingerprint are changed to accommodate the interaction. No compression is applied.

## 5. Snapshot and fingerprint (P-9, P-13)

- **Shape** (`publicationSnapshotSchema`, strict at every level):
  `schemaVersion`, `currency`, `sourceLocale`, `menus[] → categories[] → (items[], subcategories[] → items[])`,
  items with `texts`, `price`, `availability`, `mediaRef`, `flags`, `allergens`, `modifierGroups[] → options[]`.
- **Included records:** active records in owner order. Archived subtrees are left out.
- **Texts:**
  - every text keeps its `locale` and `state` (`draft` or `reviewed`);
  - an untranslated locale is simply absent, and no text is copied between locales;
  - texts are sorted by locale.
- **Allergens:**
  - each recorded fact is kept as `{ allergen, state, confirmedAt }`, in the EU 14 code order;
  - a missing fact stays missing;
  - the confirmer account is not included (P-13; provenance is in the audit trail, §8.2).
- **Canonical serialization:**
  - `JSON.stringify` with object keys sorted at every depth;
  - arrays keep their order;
  - no whitespace;
  - only safe integers are allowed (anything else throws).
- **Fingerprint:** SHA-256 of those UTF-8 bytes, as lowercase hex. It does not depend on record
  ids, versions or input array order, and changes with any published content (tested).

## 6. G-401 legal gate

8a.1 adds no customer-facing path. Allergen facts are preserved in the snapshot design so a later
display decision does not require republishing old content. Showing them to customers stays
gated by G-401 (legal review of the taxonomy and wording) and must be decided before public
delivery (8a.5) or Phase 5. Validation warnings about unconfirmed facts are informational for the
owner and are not a safety certification (P-7).

## 7. Handed to 8a.2 (not done here)

- A migration that adds `menu.published` to the `menu_activity` action CHECK. Until then
  `ActivityEntry` excludes it, so no code can record it.
- Publication tables:
  - append-only;
  - forced RLS with the tenant policy and a RESTRICTIVE backstop;
  - a unique per-tenant sequence;
  - the stored canonical bytes, fingerprint, schema version, actor and timestamp.
- The publishing transaction (P-11):
  - READ COMMITTED;
  - activity first (tenant lock);
  - a per-tenant publication lock;
  - one coherent read of the state;
  - re-validation;
  - a stale-fingerprint refusal;
  - the P-12 no-op.
- Mapping the publication refusal kinds into the API error path.

## 8. G-413 review amendments (owner directive, 2026-11-29)

### 8.1 Finding cap (G-413.1): verified and tightened

The 8a.1 implementation already evaluated every finding before truncation, counted totals over
the complete list and computed `publishable` from the blocker total. The amendment keeps that
behaviour and adds the response-contract refinement described in §3 (Bounds), so a response that
misrepresents truncation cannot validate.

Tests cover:

- 251 blockers, the last one undisplayed, with publication still refused;
- a single blocker after 400 warnings in traversal order, which is still displayed first;
- exactly 200 findings (not truncated) and 201 (truncated);
- the same displayed subset for any input order;
- rejection of every inconsistent response.

### 8.2 Allergen confirmation provenance (G-413.2): evidence and remaining gap

The snapshot does not carry the confirmer, and that is unchanged. What the existing audit trail
establishes, inspected in migration 0008 and the M4.3 service, and shown by
`publication-provenance.db.test.ts`:

| Question                         | Evidence in the existing implementation                                                                                                                                                                                                                 | Established?               |
| -------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------- |
| Tenant of the fact               | `item_allergens` and `item_allergen_history` carry `tenant_id`, with composite tenant keys and forced RLS                                                                                                                                               | yes                        |
| Which item and allergen          | `(tenant_id, item_id, allergen)` is the fact key; history rows reference it                                                                                                                                                                             | yes                        |
| The confirmation event           | One `item_allergen_history` row per confirmation, with `previous_state` and `new_state`. It is written only by the trigger and is append-only (UPDATE, DELETE and TRUNCATE are refused; G-406 limits apply)                                             | yes                        |
| The actor                        | `confirmed_by`, an active member at confirmation time (trigger PTM04). The composite key to the membership is kept after revocation (tested); no role may delete memberships                                                                            | yes                        |
| The time                         | `confirmed_at`, set by the trigger to the transaction time, in microseconds                                                                                                                                                                             | yes                        |
| Activity record                  | `menu_activity` `allergen.confirmed` names actor, item and time, but **not the allergen**. It correlates with history by tenant, item and transaction time only; there is no key                                                                        | partly (correlation only)  |
| Snapshot fact → its confirmation | The snapshot has no item id (P-13) and keeps `confirmedAt` only to the millisecond. The fact can be matched to the latest history row only if the item is already known from outside the snapshot, and only by state and time truncated to milliseconds | **no** (by snapshot alone) |

The remaining limitation is recorded as **G-414**. Reliable snapshot-to-provenance linkage needs
the item identity of each published fact, together with an exact history reference or exact
time, stored server-side with the publication and never in the public snapshot. That is
persistence work, a prerequisite for 8a.2 design, and is not implemented here.

### 8.3 Structural selection (G-413.3): verified and documented

`selection_unsatisfiable` compares the configured rules of an active group with its active
options. It does not consider option or item availability. It asserts nothing about stock,
inventory, orderability or operational readiness. The code name is kept (P-8 stable codes); the
contract and this document now state that it is structural.

The domain already enforces `min_select ≤ max_select` (CHECK) and `max_select ≤ active options`
(G-410). The blocker is therefore a defensive check that valid domain writes cannot reach. Tests
show that unavailable options and items do not affect it.

### 8.4 Alt text and locales (G-413.4): verified, no change

No contract defines a fallback for menu content:

- D-040 O-2 (`en` default and fallback) governs the platform interface locale of Phase 3;
- the owner API returns `untranslated` with no fabricated text and no fallback (M4.4 test);
- public delivery (P-13 – P-15, 8a.5 or later) is not yet specified.

The validator therefore applies the blocker in each locale whose text record the snapshot
carries. An untranslated locale is not assumed to show the image: it is a `translation_missing`
warning. When public delivery defines a fallback, the alt-text rule for fallback locales must be
re-evaluated (G-415). Tests cover:

- present locales with and without alt text;
- an untranslated locale;
- a non-`en` source locale;
- an item without an image.

### 8.5 Empty menu (G-413.5): implemented

The new code `empty_menu` (warning) is raised for an active menu that would publish no item.
Empty categories keep `empty_category`. Neither blocks. Archived menus are left out and counted
in `archived_excluded`, not reported as empty. Order is deterministic: `empty_menu` precedes
`empty_category`, then owner order.

## 9. Publication persistence schema (8a.2.1, migration 0010)

Decisions: [D-046](../DECISIONS.md#d-046) (OD-1 – OD-4, Option B). Schema only. There is no
reader, no publishing transaction, no sequence allocation and no route. Nothing writes these
tables yet except the schema tests.

**`app.menu_publications`**: one immutable, tenant-wide publication.

| Column             | Rule                                                                                                       |
| ------------------ | ---------------------------------------------------------------------------------------------------------- |
| `tenant_id`, `id`  | primary key `(tenant_id, id)`; `id` is generated by the application and is the activity `entity_id` (OD-1) |
| `sequence`         | `>= 1`; `UNIQUE (tenant_id, sequence)`. The highest committed sequence is active (P-10); no pointer table  |
| `fingerprint`      | `^[0-9a-f]{64}$` and `= encode(sha256(snapshot), 'hex')`: the database re-checks it on the stored bytes    |
| `schema_version`   | `= 1` (snapshot schema v1)                                                                                 |
| `snapshot`         | `bytea`, the exact canonical UTF-8 bytes; `STORAGE EXTERNAL` (out of line, never compressed)               |
| `serialized_bytes` | `= octet_length(snapshot)`, between 1 and 4,194,304 (P-16, G-412)                                          |
| `active_items`     | between 0 and 5,000 (P-16)                                                                                 |
| `actor_account_id` | composite key to the tenant's membership, deferred (0009 lock order)                                       |
| `published_at`     | server time (`now()`); the runtime cannot supply it                                                        |

The immediate tenant key key-share-locks the tenant row, as the activity key does.

**`app.menu_publication_allergen_provenance`** (G-414, OD-2): one row per published allergen fact.

- Snapshot location: `menu_index`, `category_index`, `subcategory_index` (null for a top-level
  category's own items) and `item_index`, all `>= 0`, plus `allergen`. The location is unique
  per publication (`NULLS NOT DISTINCT`), and so is the fact `(item_id, allergen)`: it is the
  primary key.
- Fact link: a composite foreign key to `item_allergens (tenant_id, item_id, allergen)`.
- **Links to append-only tables (Option B):** the BEFORE INSERT trigger
  `menu_publication_allergen_provenance_links` runs a SECURITY INVOKER function with no grants.
  It requires:
  - the exact publication `(tenant_id, publication_id)` (PTP01);
  - the exact history row `(tenant_id, history_id, item_id, allergen, new_state = state)` (PTP02).
- **Fail closed:**
  - a missing row raises;
  - a mismatch raises;
  - a missing privilege raises (tested by revoking the runtime's history SELECT).
  - Under the runtime, RLS hides other tenants' rows, so a cross-tenant reference is not found.
  - The trigger also checks a superuser's inserts.
- **Why not a foreign key:** a foreign-key check locks the referenced row `FOR KEY SHARE` as its
  owner, which needs UPDATE privilege. `app_owner` does not hold UPDATE on append-only tables
  (D-035, B-04). Referenced rows can never be updated or deleted, so the trigger needs no lock.
- **What is read, not copied:** the confirmer and the microsecond confirmation time come from
  the referenced history row.
- **Not proven by the schema:** completeness (exactly one correct row for every fact in the
  snapshot). That is the publishing transaction's duty in 8a.2.3.

**Security.**

- Both tables have RLS enabled and forced, the RESTRICTIVE `_tenant_guard` and an `_tenant_append`
  INSERT policy. Publications also have a `_tenant_read` SELECT policy; provenance has none.
- Runtime grants:
  - publications: SELECT, and INSERT on every column except `published_at`;
  - provenance: INSERT only.
  - Both are mirrored in `role-policy.ts`; the startup check refuses any difference (tested both
    ways).
- Nobody else holds privileges: the operator and definer have none, and `app_owner` has no
  UPDATE, DELETE or TRUNCATE.
- Append-only triggers (`app.menu_record_immutable()`) refuse UPDATE, DELETE and TRUNCATE for
  every role, a superuser included. G-406 still applies: a superuser can bypass every trigger with
  `session_replication_role = replica` (shown in a rolled-back test). The same bypass disables
  foreign-key checks too.
- Catalog test: both tables are in `APPEND_ONLY_TABLES` and `MENU_TABLES`; the link trigger is in
  `REQUIRED_TRIGGERS`; its function is in the reviewed `FUNCTION_GRANTEES` list with no grantee.

**Activity.**

- The action CHECK adds `menu.published`; the database list equals `MENU_ACTIVITY_ACTIONS`
  exactly (tested).
- The entity-type CHECK adds `publication`.
- Existing records stay valid (tested across the migration).
- `MenuTx` still excludes `menu.published` (8a.2.3).

## 10. Coherent reader and validation service (8a.2.2)

Read only: no lock, no write, no route, no publishing transaction (8a.2.3).

**Reader: `apps/api/src/modules/menu/publication-reader.ts`.**

- **One statement** (`PUBLICATION_STATE_QUERY`): a single `SELECT json_build_object(...)` returning
  - the tenant status and the menu settings;
  - every menu (active and archived) with its categories, items, modifier groups, options, all
    text records and allergen facts;
  - for each fact, its latest `item_allergen_history` row, at microsecond precision;
  - the fingerprint of the highest committed publication.
- **Why one statement:** under READ COMMITTED it sees one snapshot (P-11). A test counts the
  statements with a Kysely plugin (exactly 1). A concurrency test shows that a writer which
  changes two tables in one transaction is never seen half-applied.
- **No row multiplication:** each level is a correlated subquery aggregated with `json_agg`.
- **Order:** the Phase 4 order (active by position, archived by creation, id), texts by locale,
  facts by allergen.
- **Isolation:** runs as the runtime role in the caller's `withTenant()` transaction. Forced RLS
  applies, and every nested lookup also joins on `tenant_id`, because ids are unique per tenant
  only (tested with an item id reused in another tenant). No SECURITY DEFINER, no new privilege,
  and it does not touch provenance (which the runtime cannot read).
- **Validation of the database output:** a strict schema validates the JSON, so an unexpected
  shape fails closed. Times are converted to milliseconds by truncation, exactly as the pg driver
  does for the Phase 4 views.
- **Equivalence:** on settled data the reader's trees, settings and texts equal the M4.3 views
  exactly (deep equality), and so do the validation, serialized bytes and fingerprint.

**Validation service: `MenuService.validatePublication(actor)`** and
`evaluatePublicationState(actor)`.

- Same authorization as every menu read: READ COMMITTED, then the tenant and membership re-check.
  Then the reader statement, then the unchanged 8a.1 `evaluatePublication`.
- Returns the strict validation contract, deterministically. It writes nothing (tested: no
  activity, publication or provenance row).
- An unknown, suspended or non-member actor, or a revoked member, is refused as not found.

**Policy addition (additive, no rule change).** `evaluatePublication` now also returns
`allergenFacts`: the snapshot location of every published fact, from the same traversal that
builds the snapshot. It is server-side only.

**Provenance derivation (G-414): `publication-provenance.ts`.**

- Pure. From one evaluation and the reader's fact sources of the same read, it derives one
  provenance row per published fact, in snapshot order.
- **Fails closed:** it returns problems and no rows when any of these occur:
  - no snapshot;
  - a missing source;
  - a missing history row;
  - a latest history row whose state, confirmer or microsecond time differs from the fact;
  - a location whose snapshot entry differs;
  - a duplicate fact;
  - a row count different from the snapshot's fact count.
- It inserts nothing: inserting the rows, and enforcing completeness in the publishing
  transaction, is 8a.2.3.

**Module structure.** The view types moved, unchanged, from `menu.service.ts` to `menu-views.ts`
(re-exported by the service), so the policy and the reader do not import the service. The
architecture rule rejects even type-only import cycles.

## 11. Atomic publishing transaction (8a.2.3)

Decisions: [D-047](../DECISIONS.md#d-047) (order, Option A), D-046 (OD-1, OD-3). There is no route
(OD-4) and no public delivery. `MenuService.publish(actor, { fingerprint })` runs one
`withTenant()` transaction.

| Step | What                                                                                                                        | Where                         |
| ---- | --------------------------------------------------------------------------------------------------------------------------- | ----------------------------- |
| 1    | READ COMMITTED is required                                                                                                  | `MenuTx.beginWithLock`        |
| 2    | `menu.published` activity first (entity `publication`, the pre-generated publication id). Tenant row key-share lock (G-409) | `beginWithLock`               |
| 3    | Publication lock: `pg_advisory_xact_lock(hashtextextended('app.menu_publications:' ‖ tenant, 0))`, held to the end          | `MenuTx.lockPublications`     |
| 4    | Tenant and membership re-check with a fresh snapshot; refused as not found                                                  | `MenuTx.authorize`            |
| 5    | Coherent single-statement read (8a.2.2)                                                                                     | `readPublicationState`        |
| 6    | The unchanged 8a.1 policy: fingerprint and findings                                                                         | `evaluatePublication`         |
| 7    | Requested ≠ current fingerprint → `fingerprint_stale` (409)                                                                 | `publishLocked`               |
| 8    | Any blocker → `publication_blocked` (422)                                                                                   | `publishLocked`               |
| 9    | Current = active publication → no-op: return the active publication (`created: false`); the transaction rolls back          | `PublicationUnchanged`        |
| 10   | Sequence = max + 1 under the lock (gapless: an aborted transaction commits nothing)                                         | `publishLocked`               |
| 11   | Provenance derivation; any problem → integrity error, rollback                                                              | `derivePublicationProvenance` |
| 12   | Insert the publication. The stored bytes are the canonical serialization; the database re-checks size, items and SHA-256    | `publishLocked`               |
| 13   | Insert all provenance rows in one statement (the link trigger checks each one)                                              | `publishLocked`               |
| 14   | Completeness: inserted count = derived count = the snapshot's fact count                                                    | `publishLocked`               |
| 15   | Commit (deferred actor keys checked)                                                                                        | `withTenant`                  |

**Locks and deadlocks.**

- Order: tenant row (key share), then the publication lock.
- Menu writers take the tenant key share and menu row locks, never the publication lock.
  Publishing takes no menu row lock. Phase 2 status changes take the tenant row FOR UPDATE.
- These orders cannot form a cycle.
- Tested:
  - two publishers of one tenant serialize;
  - another tenant is not blocked;
  - a draft change committed while a publish waits for the lock makes it stale (the read comes
    after the lock);
  - a suspension holding the tenant row first wins (publish refused);
  - a publish holding it first wins (the suspension waits for its commit);
  - menu writes are not blocked by publishing.

**Refusals and failures.**

- Refusals are `PublicationRefusedError` with the contract kinds `fingerprint_stale` and
  `publication_blocked`.
- Integrity failures (provenance, write counts) are `PublicationIntegrityError`, an internal
  error.
- Tested with injected failures at each write: the activity, the publication, the provenance,
  commit, and the coherent read. In every case no activity, publication or provenance row
  remains, and the next publish still gets sequence 1.

**Completeness (G-414).**

- On the supported path, a publication commits only with exactly one provenance row per
  published fact.
- That covers: derivation fail-closed; inserted row count; link trigger; one transaction. It is
  tested with an inconsistent fact and history pair (refused) and a silently dropped row
  (refused).
- The database itself cannot require the rows: the runtime may not read provenance (OD-2) and
  SECURITY DEFINER is not used. So a client holding the runtime credential could still insert a
  publication row by hand without provenance. That residual stays in G-414.

**Contract addition.** The `PublishResult` type, inferred from `publishResultSchema`.

## 12. Independent verification of 8a.2 (8a.2.4)

The report is [`audit/phase-8a-verification-report.md`](../audit/phase-8a-verification-report.md).

- **Findings:** none critical, high or medium.
- **Low:** the G-414 residual. It is now detectable with an audit query, and the limitation is
  demonstrated by a test.
- **Full-size timings:** far within the 10 s statement timeout, as below.

| Case                                            | Snapshot | Validate    | Publish                          |
| ----------------------------------------------- | -------- | ----------- | -------------------------------- |
| 5,000 items                                     | 2.48 MB  | about 0.3 s | about 0.2 s                      |
| 2,250 items × 14 facts (31,500 provenance rows) | 4.06 MB  | about 0.9 s | about 1.9 s                      |
| Worst case, 5,000 items × 14 facts              | 9.0 MB   | about 1.6 s | refused (blocked) in about 1.7 s |

## 13. Owner routes and public delivery (8a.3)

Decision: [D-048](../DECISIONS.md#d-048). Routes: `menu-owner-api.md` §9.

**Public menu: `MenuService.publicMenu`.**

- Steps:
  1. the slug is resolved with `resolve_active_tenant` (unknown, suspended and retired give no
     tenant);
  2. `withTenant()` as the runtime role runs one statement: the highest-sequence publication,
     only while the tenant is still active (this closes the window after resolution; tested);
  3. the stored bytes are parsed with the strict v1 snapshot schema;
  4. the result is projected without allergen facts (`publication-public.ts`) and validated
     against `publicMenuSchema`.
- The draft and older publications are never read. Any unexpected data is a 500, never an
  unfiltered menu.

## 14. Post-8a review follow-up (D-049)

- **D-048 approved,** with the amendment that the public menu excludes `mediaRef`. Public item
  fields are exactly `texts`, `price`, `availability`, `flags` and `modifierGroups`.
- **R-1:** the public publication read is wrapped in `withReadRetry`, like the public tenant
  resolution (tested with a terminated in-flight backend).
- **G-414:** accepted residual with a weekly detection audit
  (`docs/security/publication-provenance-audit.md`).
- **G-412:** accepted design trade-off.
- **G-416:** closed by tests.
- **R-2 (G-418):** measured only; no change.
