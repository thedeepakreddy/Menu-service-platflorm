# Phase 8a — publication contracts and validation policy (8a.1)

Status: **implemented in 8a.1, awaiting owner review.** Decisions: [D-045](../DECISIONS.md#d-045)
(owner decisions P-1 – P-18 from the 8a.0 preflight). Roadmap: [D-044](../DECISIONS.md#d-044).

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
| P-8        | Levels `blocker`, `warning`, `info`; 14 fixed codes with fixed levels (§3)                                                                                                                       |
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

| Code                         | Level   | Raised when                                                                                           |
| ---------------------------- | ------- | ----------------------------------------------------------------------------------------------------- |
| `tenant_not_active`          | blocker | the tenant is not active                                                                              |
| `settings_missing`           | blocker | no menu settings; then no snapshot, `fingerprint` and `serializedBytes` are null                      |
| `no_active_menu`             | blocker | no active menu                                                                                        |
| `source_text_missing`        | blocker | an included record has no text in the source locale (`locale` = the source locale)                    |
| `media_alt_text_missing`     | blocker | an item with a media reference has a text record without alt text (per present locale)                |
| `selection_unsatisfiable`    | blocker | a group has fewer active options than `minSelect`, or `maxSelect < minSelect`                         |
| `publication_too_large`      | blocker | over a P-16 limit; `detail` gives the measure, limit and actual value                                 |
| `translation_missing`        | warning | an included record has no text in a non-source locale (`locale` = the missing one)                    |
| `text_not_reviewed`          | warning | a text record is a draft                                                                              |
| `allergen_facts_unconfirmed` | warning | an item has an EU 14 allergen with no fact or with `unknown`                                          |
| `empty_category`             | warning | a second-level category without items; a top category without items whose subcategories are all empty |
| `item_unavailable`           | warning | an included item is unavailable (it is published as unavailable)                                      |
| `content_unchanged`          | warning | the fingerprint equals the active publication's (publishing would be the P-12 no-op)                  |
| `archived_excluded`          | info    | archived records, or records under an archived parent, were left out; `count` is how many             |

Group availability is not checked: availability is operational and published as it is.

**Bounds.** At most `maxFindings` = 200 findings are returned. `totals` always counts all of them
and `truncated` says whether the list was cut. Every finding has a fixed shape with no free text,
so a response stays well under 64 KiB (tested). The value 200 is an implementation constant
awaiting owner review (D-045).

## 4. Size limits and measurement (P-16)

- **Items:** active items in active categories of active menus, both levels. `5,000` passes;
  `5,001` is a blocker with `detail { measure: 'active_items', limit: 5000, actual: 5001 }`.
- **Bytes:** the exact UTF-8 length (`Buffer.byteLength`) of the canonical serialization that is
  fingerprinted and would be stored. `4,194,304` passes; `4,194,305` is a blocker with
  `measure: 'serialized_bytes'`. Characters are not counted: `é` is 2 bytes, `€` 3, `😀` 4 (2 UTF-16
  units), and JSON escaping counts (`"` serializes as 2 bytes). All of these are tested at the
  boundary.
- Both limits are checked independently; both findings appear when both are exceeded.

**Observed interaction (for owner review, G-412).** Measured on test fixtures, a minimal item
serializes to about 420 bytes and an item with all 14 allergen facts recorded to about 1,730
bytes. A fully confirmed menu therefore reaches the byte limit at about 2,400 items, before the
item limit. An item at the maximum text lengths in both locales is about 6.7 KB, which is about
620 items. The limits are applied exactly as approved; the interaction is recorded, not changed.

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
  - the confirmer account is not included.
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
