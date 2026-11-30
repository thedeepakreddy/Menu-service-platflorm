# Menu owner API (Phase 4, M4.4)

The canonical HTTP contract of the owner menu API. It is a thin boundary over the M4.3 menu
domain (`apps/api/src/modules/menu/menu.service.ts`). Domain rules, transactions, locking and
tenant isolation are implemented there and in the database, not here.

**Authority:**

- the owner's M4.4 authorization (2026-11-29), which fixes the route set, settings `PUT`, the
  response decision and the locale representation;
- [D-043](../DECISIONS.md#d-043) and [phase-4-plan.md](phase-4-plan.md) §10e;
- the M4.1 request contracts in `packages/contracts/src/menu.ts`, unchanged. No response schema
  is added to `packages/contracts`.

**Implementation:** `apps/api/src/modules/menu/menu-owner.controller.ts`.

**Tests:** `apps/api/src/modules/menu/menu-owner-api.db.test.ts`, which runs the real application
over HTTP with real owner sessions and PostgreSQL as the restricted runtime role.

## 1. Authentication, tenant and account

| Concern       | Rule                                                                                                                                                                                                                                                                        |
| ------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Session       | Every route requires `OwnerGuard`: `Authorization: Session <token>` for a live **owner** session, plus the BFF credential header (D-034). Without either, or with an operator or forged session: **401** `UNAUTHORIZED`.                                                    |
| Account       | Only the verified session's account. No body, query, header or other field can supply or override it. The strict M4.1 schemas reject unknown body fields such as `accountId` or `confirmedBy`.                                                                              |
| Tenant        | Only the `:slug` path parameter. MenuService resolves it (`app.resolve_active_tenant`). Inside every transaction (`withTenant`, restricted runtime role) it re-checks, after the tenant-row lock, that the tenant is active and the account an active member (M4.3, G-409). |
| Not permitted | An unknown or malformed slug, a non-member, a revoked membership, a suspended or retired tenant, and another tenant's record identifiers all get the same **404** `NOT_FOUND`, and nothing is written.                                                                      |
| Spoofing      | A tenant id in a body is refused (**400**, strict schemas). In a query string it is refused (**400**; no route takes a query parameter except `parentId`, §3). In a header it is ignored: tenancy never reads headers.                                                      |
| Rate limit    | The existing owner group (`/owner/*`, 120 requests per minute per instance, D-031/D-037) applies unchanged. It runs before authentication, as middleware.                                                                                                                   |

## 2. Conventions

- **Base path:** `/owner/tenants/:slug/`. JSON request and response bodies; the existing 32 KB
  body limit applies (D-039).
- **Identifiers:** `:id` is a record UUID. A malformed one is **404**, the same as an unknown one,
  so a malformed id reveals nothing.
- **Versions:** every mutation takes `expectedVersion`, the current version of the record it
  changes (D-415).
  - A text save takes the **owning record's** version and increments it, as well as the text
    record's own version (M4.3 approved default).
  - A stale version gives **409**.
- **Bodies:** validated by MenuService with the M4.1 schema named in §3. Unknown fields, wrong
  types and out-of-range values give **400**.
- **Query strings:** refused (**400**) on every route except the category reorder (`parentId`
  only).
- **Text routes** (`…/texts/:locale`): `:locale` must be `en` or `hu` exactly, and equal to the
  body's `text.locale`. Otherwise **400**; a locale is never normalized.

## 3. Routes

All 33 routes. "Op" is the MenuService method called.

| #   | Method  | Route                                    | Body (M4.1 schema)                                                                 | Success                                                | Op                                  |
| --- | ------- | ---------------------------------------- | ---------------------------------------------------------------------------------- | ------------------------------------------------------ | ----------------------------------- |
| 1   | `GET`   | `menu/settings`                          | —                                                                                  | 200 settings; 404 if not created yet                   | `getSettings`                       |
| 2   | `PUT`   | `menu/settings`                          | `createMenuSettingsRequestSchema` **or** `updateMenuSettingsRequestSchema` (§4)    | 201 `{ version }` (create); 200 `{ version }` (update) | `createSettings` / `updateSettings` |
| 3   | `GET`   | `menus`                                  | —                                                                                  | 200 menu list (§5)                                     | `listMenus`                         |
| 4   | `POST`  | `menus`                                  | `createMenuRequestSchema`                                                          | 201 `{ id, version }`                                  | `createMenu`                        |
| 5   | `GET`   | `menus/:id`                              | —                                                                                  | 200 menu tree (§5)                                     | `getMenuTree`                       |
| 6   | `PUT`   | `menus/:id/texts/:locale`                | `saveNameTextRequestSchema`                                                        | 200 `{ id, version }`                                  | `saveMenuText`                      |
| 7   | `POST`  | `menus/:id/archive`                      | `lifecycleRequestSchema`                                                           | 200 `{ id, version }`                                  | `archiveMenu`                       |
| 8   | `POST`  | `menus/:id/restore`                      | `lifecycleRequestSchema`                                                           | 200 `{ id, version }`                                  | `restoreMenu`                       |
| 9   | `POST`  | `menus/:id/categories`                   | `createCategoryRequestSchema` (`parentId` for a second-level category)             | 201 `{ id, version }`                                  | `createCategory`                    |
| 10  | `GET`   | `menus/:id/categories`                   | —                                                                                  | 200 the menu tree's `categories` (§5)                  | `getMenuTree`                       |
| 11  | `PUT`   | `menus/:id/categories/order[?parentId=]` | `reorderRequestSchema`                                                             | 204                                                    | `reorderCategories`                 |
| 12  | `PUT`   | `categories/:id/texts/:locale`           | `saveNameTextRequestSchema`                                                        | 200 `{ id, version }`                                  | `saveCategoryText`                  |
| 13  | `POST`  | `categories/:id/archive`                 | `lifecycleRequestSchema`                                                           | 200 `{ id, version }`                                  | `archiveCategory`                   |
| 14  | `POST`  | `categories/:id/restore`                 | `lifecycleRequestSchema`                                                           | 200 `{ id, version }`                                  | `restoreCategory`                   |
| 15  | `POST`  | `categories/:id/items`                   | `createItemRequestSchema`                                                          | 201 `{ id, version }`                                  | `createItem`                        |
| 16  | `PUT`   | `categories/:id/items/order`             | `reorderRequestSchema`                                                             | 204                                                    | `reorderItems`                      |
| 17  | `PATCH` | `items/:id`                              | `updateItemRequestSchema` (fields, price, media, flags, `categoryId` reassignment) | 200 `{ id, version }`                                  | `updateItem`                        |
| 18  | `PUT`   | `items/:id/texts/:locale`                | `saveItemTextRequestSchema`                                                        | 200 `{ id, version }`                                  | `saveItemText`                      |
| 19  | `POST`  | `items/:id/archive`                      | `lifecycleRequestSchema`                                                           | 200 `{ id, version }`                                  | `archiveItem`                       |
| 20  | `POST`  | `items/:id/restore`                      | `lifecycleRequestSchema`                                                           | 200 `{ id, version }`                                  | `restoreItem`                       |
| 21  | `PUT`   | `items/:id/allergens/:code`              | `confirmAllergenRequestSchema` (§6)                                                | 200 `{ version }`                                      | `confirmAllergen`                   |
| 22  | `POST`  | `items/:id/modifier-groups`              | `createModifierGroupRequestSchema` (group and 1–30 options)                        | 201 `{ id, version, options }`                         | `createModifierGroup`               |
| 23  | `PUT`   | `items/:id/modifier-groups/order`        | `reorderRequestSchema`                                                             | 204                                                    | `reorderModifierGroups`             |
| 24  | `PATCH` | `modifier-groups/:id`                    | `updateModifierGroupRequestSchema`                                                 | 200 `{ id, version }`                                  | `updateModifierGroup`               |
| 25  | `PUT`   | `modifier-groups/:id/texts/:locale`      | `saveNameTextRequestSchema`                                                        | 200 `{ id, version }`                                  | `saveModifierGroupText`             |
| 26  | `POST`  | `modifier-groups/:id/archive`            | `lifecycleRequestSchema`                                                           | 200 `{ id, version }`                                  | `archiveModifierGroup`              |
| 27  | `POST`  | `modifier-groups/:id/restore`            | `lifecycleRequestSchema`                                                           | 200 `{ id, version }`                                  | `restoreModifierGroup`              |
| 28  | `POST`  | `modifier-groups/:id/options`            | `createModifierOptionRequestSchema`                                                | 201 `{ id, version }`                                  | `createModifierOption`              |
| 29  | `PUT`   | `modifier-groups/:id/options/order`      | `reorderRequestSchema`                                                             | 204                                                    | `reorderModifierOptions`            |
| 30  | `PATCH` | `modifier-options/:id`                   | `updateModifierOptionRequestSchema` (delta, availability)                          | 200 `{ id, version }`                                  | `updateModifierOption`              |
| 31  | `PUT`   | `modifier-options/:id/texts/:locale`     | `saveNameTextRequestSchema`                                                        | 200 `{ id, version }`                                  | `saveModifierOptionText`            |
| 32  | `POST`  | `modifier-options/:id/archive`           | `lifecycleRequestSchema`                                                           | 200 `{ id, version }`                                  | `archiveModifierOption`             |
| 33  | `POST`  | `modifier-options/:id/restore`           | `lifecycleRequestSchema`                                                           | 200 `{ id, version }`                                  | `restoreModifierOption`             |

**Category reorder (11):** without `parentId`, the top-level categories of the menu; with
`?parentId=<uuid>`, the second-level categories under that top-level category, which must
belong to the menu. `parentId` must be a UUID (otherwise **400**) and is the only query parameter
accepted. It never selects a tenant.

**Reorders (11, 16, 23, 29):** the body lists exactly the active siblings, each with its current
version, in the new order. Success is **204 with no body**. A list that is not the exact set gives
**409** (`position_conflict`); a stale version also gives **409**.

**Group creation (22):** the response is the actual service return: `{ id, version, options }`,
where `options` lists the new option ids in request order. Each new option is at version 1.

**Write responses:** `{ id, version }` or `{ version }` are exactly what the M4.3 operation
returns; nothing is derived or fabricated.

## 4. Settings: one `PUT` for create and update

| Body                                                | Operation        | Success                  |
| --------------------------------------------------- | ---------------- | ------------------------ |
| `{ currency, sourceLocale }` (no `expectedVersion`) | `createSettings` | **201** `{ version: 1 }` |
| `{ expectedVersion, currency?, sourceLocale? }`     | `updateSettings` | **200** `{ version }`    |

- **Dispatch:** the presence of the `expectedVersion` key selects the update; the full M4.1
  schema is then applied. The two schemas are strict and disjoint, so a body is never
  interpreted as the other operation.
  - `{ expectedVersion, currency, sourceLocale, extra }` → **400**.
  - `{ expectedVersion }` alone ("nothing to change") → **400**.
  - `{ currency }` alone → **400**.
- **Create when settings exist:** **409**. A create body never updates.
- **Currency lock:** changing the currency once any price exists is **422** (database trigger,
  `PTM03`).
- **`GET` before creation:** **404**.

## 5. Read responses (serialized M4.3 views)

**Common fields of every lifecycle record:**

| Field      | Type                                         | Notes                                                |
| ---------- | -------------------------------------------- | ---------------------------------------------------- |
| `id`       | string (UUID)                                | Record id, never the tenant id                       |
| `status`   | `"active"` \| `"archived"`                   |                                                      |
| `position` | integer ≥ 0 \| `null`                        | 0 … n−1 among active siblings; `null` while archived |
| `version`  | integer ≥ 1                                  | For `expectedVersion`                                |
| `texts`    | array of exactly two entries, `en` then `hu` | See §5.1                                             |

**Ordering:** active records by position, then archived records by creation time.

**Records by type:**

| Record              | Additional fields                                                                                                                                                                                                                                                                                                                        |
| ------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Settings (route 1)  | `currency` (`"EUR"` \| `"HUF"`), `sourceLocale` (`"en"` \| `"hu"`), `version`                                                                                                                                                                                                                                                            |
| Menu list entry (3) | common fields                                                                                                                                                                                                                                                                                                                            |
| Menu tree (5)       | common fields, `categories`: array of categories                                                                                                                                                                                                                                                                                         |
| Category            | common fields, `parentId` (UUID \| `null` for a top-level category), `items`: array of items                                                                                                                                                                                                                                             |
| Item                | common fields, `categoryId`, `pricePresentation` (`"fixed"` \| `"from"` \| `"price_on_request"`), `priceMinor` (integer minor units \| `null` for `price_on_request`), `availability` (`"available"` \| `"unavailable"`), `mediaRef` (string \| `null`), `flags` `{ featured, new, seasonal }` (booleans), `allergens`, `modifierGroups` |
| Allergen fact       | `allergen` (EU 14 code), `state` (`"contains"` \| `"may_contain"` \| `"confirmed_absent"` \| `"unknown"`), `confirmedBy` (the confirming account's UUID: provenance), `confirmedAt` (ISO 8601), `version`. Ordered by code. **No fact for a code means unknown** (D-410); no row is invented.                                            |
| Modifier group      | common fields, `required`, `minSelect`, `maxSelect`, `options`                                                                                                                                                                                                                                                                           |
| Modifier option     | common fields, `priceDeltaMinor` (integer minor units, may be negative), `availability`                                                                                                                                                                                                                                                  |

- `GET menus/:id/categories` returns exactly the `categories` array of `GET menus/:id`.
- No response contains a tenant id, internal settings, timestamps of creation or update, or
  database columns other than these.

### 5.1 Localization (D-413, D-425; owner decision for M4.4)

Every text-bearing record (menu, category, item, modifier group, modifier option) lists **both**
supported locales, `en` then `hu`:

- **An existing text record** is serialized as stored:
  - `{ locale, state, name, version }`, where `state` is `"draft"` or `"reviewed"`;
  - items also carry `shortDescription`, `description` and `altText`, each a string or `null`.
- **A locale without a text record** is `{ "locale": "hu", "state": "untranslated" }`:
  - no name or other text field, and no version;
  - the other locale's text is never copied, and nothing is generated or translated;
  - this is the only place `untranslated` appears (M4.1: it "exists only in reads").
- **Structured data is never text:** prices, availability, flags, allergen facts and selection
  rules are structured fields.

## 6. Allergen confirmation (route 21)

`PUT /owner/tenants/:slug/items/:id/allergens/:code`, as reconciled with the revised plan
(`items/:id/allergens/:code PUT`), the M4.1 `confirmAllergenRequestSchema` and M4.3
`confirmAllergen`.

| Element     | Contract                                                                                                                                                                                                              |
| ----------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `:code`     | One of the EU 14 codes (`cereals_containing_gluten`, …, `molluscs`). Any other value is **400**.                                                                                                                      |
| Body        | `{ state, expectedVersion }`. `state` is one of the four states; `expectedVersion` is `null` for the first confirmation of this code, otherwise the fact's current version. Strict: no confirmer or time is accepted. |
| Response    | **200** `{ version }`: 1 after a first confirmation, then incremented.                                                                                                                                                |
| Conflict    | **409** when a fact already exists for `null`, or the version is stale.                                                                                                                                               |
| Provenance  | The confirmer is the session's account. The database sets the confirmation time and writes one history row per confirmation (M4.2 triggers). The API never writes history.                                            |
| Not offered | No history read, no AI inference, no taxonomy other than the EU 14. This is not legal certification (G-401).                                                                                                          |

## 7. Errors

The existing envelope `{ "error": { "code", "message", "requestId" } }`, with the `x-request-id`
header and a generic message, produced by the global `AllExceptionsFilter`. A menu refusal is
turned into its HTTP status in the controller; everything else propagates unchanged.

| Status | Code                   | When                                                                                                                                                                                                                                      |
| ------ | ---------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 400    | `BAD_REQUEST`          | `invalid_request`: schema, unknown field, bad value, unknown allergen code, bad or mismatched locale, any query string (except `parentId`), malformed `parentId`                                                                          |
| 401    | `UNAUTHORIZED`         | No or invalid owner session, missing BFF credential (OwnerGuard)                                                                                                                                                                          |
| 404    | `NOT_FOUND`            | `not_found`: unknown, malformed or other-tenant record id; unknown or malformed slug; non-member, revoked, suspended or retired; `PTM04` (inactive confirmer); routes that do not exist                                                   |
| 409    | `CONFLICT`             | `version_conflict`, `position_conflict`; settings already created; deadlock or serialization failure                                                                                                                                      |
| 422    | `UNPROCESSABLE_ENTITY` | `limit_reached`, `active_children`, `archived_parent`, `category_depth_exceeded`, `invalid_selection_rules`, `alt_text_required`, `currency_precision` (`PTM02`), `currency_not_set` (`PTM01`), `currency_locked` (`PTM03`)               |
| 429    | `TOO_MANY_REQUESTS`    | The owner rate limit                                                                                                                                                                                                                      |
| 500    | `INTERNAL_ERROR`       | Any unexpected failure, including `PTM05`, `PTX01`, `PTX02` and permission denied. These follow programming or configuration errors; none can be produced through these routes by design. Logged server-side with the database code only. |

The 422 kinds are distinguished only in server logs and tests; clients see the code. No SQL,
constraint name, value or stack trace is ever returned.

## 8. Deliberately not offered

| Not offered                                                         | Reason                                                                                                                                                          |
| ------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `PATCH menus/:id`                                                   | No editable menu properties beyond texts (owner M4.4 §5)                                                                                                        |
| `PATCH categories/:id`                                              | The authorization allows it only for existing M4.3 category update capabilities. There are none: no re-parenting (excluded), texts have their own route.        |
| `GET items/:id`                                                     | Items are read through the menu tree (owner M4.4 §5)                                                                                                            |
| `GET items/:id/allergens/history`                                   | No history read in M4.3; excluded (owner M4.4 §5)                                                                                                               |
| Menu reorder (`menusOrder`, M4.3 `reorderMenus`)                    | Not in the authorized route set; recorded for the owner's decision (G-411)                                                                                      |
| Item availability (M4.3 `setItemAvailability`)                      | Not in the authorized route set; `PATCH items/:id` takes `updateItemRequestSchema` only (strict, no `availability`). Recorded for the owner's decision (G-411). |
| Delete of any record; customer routes; preview, unpublish, rollback | Excluded (D-414, D-402, D-422; P-2). Publishing routes are offered since Phase 8a.3 (§9)                                                                        |

## 9. Publication routes (Phase 8a.3 amendment; D-048)

Added under the Phase 8a master authorization (P-2, P-3; OD-4 kept them out of 8a.2). Same
conventions as §1 – §2: OwnerGuard, the account only from the session, the tenant only from
`:slug`, and no query string except `before` on the history route.

| #   | Method | Path                     | Body                                      | Success                                                         | Service               |
| --- | ------ | ------------------------ | ----------------------------------------- | --------------------------------------------------------------- | --------------------- |
| 34  | `POST` | `publication/validation` | `{}` (`validatePublicationRequestSchema`) | 200 `publicationValidationSchema`                               | `validatePublication` |
| 35  | `POST` | `publications`           | `publishRequestSchema`                    | 201 new publication, 200 already active (`publishResultSchema`) | `publish`             |
| 36  | `GET`  | `publications`           | none; optional `?before=<sequence>`       | 200 `publicationHistorySchema` (newest first, pages of 50)      | `publicationHistory`  |

- **Publish refusals:** 409 `CONFLICT` for a stale fingerprint, 422 `UNPROCESSABLE_ENTITY` for a
  blocked state (OD-3 order), 400 for a malformed body, and 404 for an unknown tenant or a
  non-member.
- **Integrity failures:** a provenance or write-count failure is a 500, and nothing is written.

**Public route** (not an owner route; listed for completeness): `GET /public/tenants/:slug/menu`.

- **Response:** 200 `publicMenuSchema`, the active publication without allergen facts (G-401) and without the media reference (D-049, D-048.3).
- **Refusals:** the same 404 for a malformed, unknown, suspended, retired or never-published
  tenant (P-14).
- **Limits and caching:** the `public-tenant` rate-limit group applies, and the response is
  `no-store` (P-15).
