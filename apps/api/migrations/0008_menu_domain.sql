-- 0008 — Menu domain: schema, tenant isolation, grants (Phase 4, M4.2; D-043: D-401 – D-430;
-- plan docs/architecture/phase-4-plan.md §4, §5, §8).
--
-- Runs as the migration role `app_owner`. Same model as every earlier table (D-028, D-035):
--   * every table: ROW LEVEL SECURITY enabled AND forced; app_owner gets no row policy, so it
--     reads and writes no menu rows; app_definer and app_operator get no privilege at all;
--   * every table carries `tenant_id`, the canonical tenant policy for app_runtime, and the
--     RESTRICTIVE backstop `<table>_tenant_guard` for app_runtime and app_operator;
--   * tenant context comes only from withTenant() (transaction-local `app.tenant_id`); without
--     it app.current_tenant_id() is NULL, so every policy is false and every write is refused;
--   * primary keys and every foreign key include `tenant_id`, so a parent/child reference can
--     never cross tenants (foreign-key checks bypass RLS; the composite key is what stops it),
--     and a duplicate-key error can never reveal another tenant's identifier;
--   * the runtime gets SELECT and INSERT, UPDATE only on the columns an operation may change,
--     and no DELETE or TRUNCATE anywhere (D-414: archive, never delete);
--   * history and activity are append-only for every application role (§8; G-406);
--   * no SECURITY DEFINER function. The trigger functions below run as the caller, under its
--     RLS, and are executable by nobody directly (no PUBLIC EXECUTE since 0005).
--
-- Rules that span rows and that the database enforces here:
--   * category depth ≤ 2 and parent in the same menu (D-404): declarative composite foreign key;
--   * sibling positions unique per scope (D-406): deferrable unique constraints, so a reorder
--     can permute positions inside one transaction. Density (no gaps) is the service's (M4.3);
--   * money precision for the tenant currency and the currency lock (D-407, D-423): triggers;
--   * the allergen confirmer is an active member, confirmation time is server time, and every
--     confirmation writes one history row (D-410, D-426): triggers.
-- Rules left to the service (M4.3), because they need request context or are proposals:
-- alt text required when a media reference is set (per locale text row), max_select not above
-- the active option count, archived-parent checks, tenant active status (the owner guard), and
-- the resource caps of plan §6 (not approved).

-- ---------------------------------------------------------------------------------------------
-- Settings: one per tenant (D-423, D-425).
-- ---------------------------------------------------------------------------------------------
CREATE TABLE app.menu_settings (
  tenant_id     uuid        NOT NULL PRIMARY KEY REFERENCES app.tenants (id),
  currency      text        NOT NULL CHECK (currency IN ('EUR', 'HUF')),
  source_locale text        NOT NULL CHECK (source_locale IN ('en', 'hu')),
  version       integer     NOT NULL DEFAULT 1 CHECK (version >= 1),
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now()
);

-- ---------------------------------------------------------------------------------------------
-- Menus (D-403, D-406, D-414). Active rows have a position; archived rows have none.
-- ---------------------------------------------------------------------------------------------
CREATE TABLE app.menus (
  tenant_id   uuid        NOT NULL REFERENCES app.tenants (id),
  id          uuid        NOT NULL DEFAULT gen_random_uuid(),
  status      text        NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'archived')),
  position    integer     CHECK (position >= 0),
  version     integer     NOT NULL DEFAULT 1 CHECK (version >= 1),
  archived_at timestamptz,
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id, id),
  CONSTRAINT menus_position_iff_active CHECK ((status = 'active') = (position IS NOT NULL)),
  CONSTRAINT menus_archived_at_iff_archived
    CHECK ((status = 'archived') = (archived_at IS NOT NULL)),
  CONSTRAINT menus_position_unique UNIQUE (tenant_id, position) DEFERRABLE INITIALLY DEFERRED
);

-- ---------------------------------------------------------------------------------------------
-- Categories (D-404, D-406, D-414). Two levels at most, the parent in the same menu:
--   * `is_root` is true for a top-level category;
--   * `parent_is_root` is true whenever a parent is set (NULL otherwise, so the key is skipped);
--   * the foreign key (tenant, menu, parent, true) → (tenant, menu, id, is_root) therefore only
--     accepts a parent that is a top-level category of the same menu of the same tenant. A
--     category with children can never become a child: its referenced key would disappear.
-- `sibling_key` names the sibling scope (the parent, or the nil UUID for top-level categories,
-- which gen_random_uuid never produces) so positions are unique per (menu, parent).
-- ---------------------------------------------------------------------------------------------
CREATE TABLE app.menu_categories (
  tenant_id      uuid        NOT NULL,
  id             uuid        NOT NULL DEFAULT gen_random_uuid(),
  menu_id        uuid        NOT NULL,
  parent_id      uuid,
  is_root        boolean     NOT NULL GENERATED ALWAYS AS (parent_id IS NULL) STORED,
  parent_is_root boolean     GENERATED ALWAYS AS (CASE WHEN parent_id IS NOT NULL THEN true END) STORED,
  sibling_key    uuid        NOT NULL GENERATED ALWAYS AS
                   (coalesce(parent_id, '00000000-0000-0000-0000-000000000000'::uuid)) STORED,
  status         text        NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'archived')),
  position       integer     CHECK (position >= 0),
  version        integer     NOT NULL DEFAULT 1 CHECK (version >= 1),
  archived_at    timestamptz,
  created_at     timestamptz NOT NULL DEFAULT now(),
  updated_at     timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id, id),
  CONSTRAINT menu_categories_not_own_parent CHECK (parent_id <> id),
  CONSTRAINT menu_categories_nil_reserved
    CHECK (id <> '00000000-0000-0000-0000-000000000000'::uuid),
  CONSTRAINT menu_categories_position_iff_active
    CHECK ((status = 'active') = (position IS NOT NULL)),
  CONSTRAINT menu_categories_archived_at_iff_archived
    CHECK ((status = 'archived') = (archived_at IS NOT NULL)),
  CONSTRAINT menu_categories_menu_fk FOREIGN KEY (tenant_id, menu_id)
    REFERENCES app.menus (tenant_id, id),
  CONSTRAINT menu_categories_level_key UNIQUE (tenant_id, menu_id, id, is_root),
  CONSTRAINT menu_categories_parent_fk FOREIGN KEY (tenant_id, menu_id, parent_id, parent_is_root)
    REFERENCES app.menu_categories (tenant_id, menu_id, id, is_root),
  CONSTRAINT menu_categories_position_unique UNIQUE (tenant_id, menu_id, sibling_key, position)
    DEFERRABLE INITIALLY DEFERRED
);

-- ---------------------------------------------------------------------------------------------
-- Items (D-405, D-407, D-409, D-411, D-412, D-414, D-429). Exactly one category.
-- ---------------------------------------------------------------------------------------------
CREATE TABLE app.menu_items (
  tenant_id          uuid        NOT NULL,
  id                 uuid        NOT NULL DEFAULT gen_random_uuid(),
  category_id        uuid        NOT NULL,
  price_presentation text        NOT NULL
                                 CHECK (price_presentation IN ('fixed', 'from', 'price_on_request')),
  price_minor        bigint      CHECK (price_minor BETWEEN 0 AND 99999999),
  availability       text        NOT NULL DEFAULT 'available'
                                 CHECK (availability IN ('available', 'unavailable')),
  media_ref          text        CHECK (media_ref ~ '^[A-Za-z0-9._:-]{1,200}$'),
  is_featured        boolean     NOT NULL DEFAULT false,
  is_new             boolean     NOT NULL DEFAULT false,
  is_seasonal        boolean     NOT NULL DEFAULT false,
  status             text        NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'archived')),
  position           integer     CHECK (position >= 0),
  version            integer     NOT NULL DEFAULT 1 CHECK (version >= 1),
  archived_at        timestamptz,
  created_at         timestamptz NOT NULL DEFAULT now(),
  updated_at         timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id, id),
  -- `fixed` and `from` need an amount; `price_on_request` has none.
  CONSTRAINT menu_items_price_iff_priced
    CHECK ((price_presentation = 'price_on_request') = (price_minor IS NULL)),
  CONSTRAINT menu_items_position_iff_active CHECK ((status = 'active') = (position IS NOT NULL)),
  CONSTRAINT menu_items_archived_at_iff_archived
    CHECK ((status = 'archived') = (archived_at IS NOT NULL)),
  CONSTRAINT menu_items_category_fk FOREIGN KEY (tenant_id, category_id)
    REFERENCES app.menu_categories (tenant_id, id),
  CONSTRAINT menu_items_position_unique UNIQUE (tenant_id, category_id, position)
    DEFERRABLE INITIALLY DEFERRED
);

-- ---------------------------------------------------------------------------------------------
-- Modifier groups and options (D-408, D-424). Item-specific; archived, never deleted.
-- ---------------------------------------------------------------------------------------------
CREATE TABLE app.modifier_groups (
  tenant_id   uuid        NOT NULL,
  id          uuid        NOT NULL DEFAULT gen_random_uuid(),
  item_id     uuid        NOT NULL,
  required    boolean     NOT NULL,
  min_select  integer     NOT NULL,
  max_select  integer     NOT NULL,
  status      text        NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'archived')),
  position    integer     CHECK (position >= 0),
  version     integer     NOT NULL DEFAULT 1 CHECK (version >= 1),
  archived_at timestamptz,
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id, id),
  -- 0 ≤ min ≤ max ≤ 30; required ⇒ min ≥ 1 (plan §5).
  CONSTRAINT modifier_groups_selection
    CHECK (min_select >= 0 AND min_select <= max_select AND max_select <= 30),
  CONSTRAINT modifier_groups_required_min CHECK (NOT required OR min_select >= 1),
  CONSTRAINT modifier_groups_position_iff_active
    CHECK ((status = 'active') = (position IS NOT NULL)),
  CONSTRAINT modifier_groups_archived_at_iff_archived
    CHECK ((status = 'archived') = (archived_at IS NOT NULL)),
  CONSTRAINT modifier_groups_item_fk FOREIGN KEY (tenant_id, item_id)
    REFERENCES app.menu_items (tenant_id, id),
  CONSTRAINT modifier_groups_position_unique UNIQUE (tenant_id, item_id, position)
    DEFERRABLE INITIALLY DEFERRED
);

CREATE TABLE app.modifier_options (
  tenant_id         uuid        NOT NULL,
  id                uuid        NOT NULL DEFAULT gen_random_uuid(),
  group_id          uuid        NOT NULL,
  price_delta_minor bigint      NOT NULL DEFAULT 0
                                CHECK (price_delta_minor BETWEEN -9999999 AND 9999999),
  availability      text        NOT NULL DEFAULT 'available'
                                CHECK (availability IN ('available', 'unavailable')),
  status            text        NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'archived')),
  position          integer     CHECK (position >= 0),
  version           integer     NOT NULL DEFAULT 1 CHECK (version >= 1),
  archived_at       timestamptz,
  created_at        timestamptz NOT NULL DEFAULT now(),
  updated_at        timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id, id),
  CONSTRAINT modifier_options_position_iff_active
    CHECK ((status = 'active') = (position IS NOT NULL)),
  CONSTRAINT modifier_options_archived_at_iff_archived
    CHECK ((status = 'archived') = (archived_at IS NOT NULL)),
  CONSTRAINT modifier_options_group_fk FOREIGN KEY (tenant_id, group_id)
    REFERENCES app.modifier_groups (tenant_id, id),
  CONSTRAINT modifier_options_position_unique UNIQUE (tenant_id, group_id, position)
    DEFERRABLE INITIALLY DEFERRED
);

-- ---------------------------------------------------------------------------------------------
-- Localized text records (D-413, D-425): one row per (entity, locale); no row = untranslated.
-- Limits (plan §5, D-428) in Unicode code points, the unit of length(), as in the contracts:
--   * names 1–120, no control character (Cc: U+0001–U+001F, U+007F–U+009F; text cannot hold
--     U+0000), no leading or trailing whitespace (so never blank);
--   * short description and alt text ≤ 500, description ≤ 2,000 (line feeds allowed), same
--     rules, optional.
-- ---------------------------------------------------------------------------------------------
CREATE TABLE app.menu_texts (
  tenant_id  uuid        NOT NULL,
  menu_id    uuid        NOT NULL,
  locale     text        NOT NULL CHECK (locale IN ('en', 'hu')),
  state      text        NOT NULL CHECK (state IN ('draft', 'reviewed')),
  name       text        NOT NULL,
  version    integer     NOT NULL DEFAULT 1 CHECK (version >= 1),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id, menu_id, locale),
  CONSTRAINT menu_texts_name CHECK (length(name) BETWEEN 1 AND 120
    AND name !~ '[\x01-\x1f\x7f-\x9f]' AND name !~ '^[[:space:]]|[[:space:]]$'),
  CONSTRAINT menu_texts_menu_fk FOREIGN KEY (tenant_id, menu_id)
    REFERENCES app.menus (tenant_id, id)
);

CREATE TABLE app.category_texts (
  tenant_id   uuid        NOT NULL,
  category_id uuid        NOT NULL,
  locale      text        NOT NULL CHECK (locale IN ('en', 'hu')),
  state       text        NOT NULL CHECK (state IN ('draft', 'reviewed')),
  name        text        NOT NULL,
  version     integer     NOT NULL DEFAULT 1 CHECK (version >= 1),
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id, category_id, locale),
  CONSTRAINT category_texts_name CHECK (length(name) BETWEEN 1 AND 120
    AND name !~ '[\x01-\x1f\x7f-\x9f]' AND name !~ '^[[:space:]]|[[:space:]]$'),
  CONSTRAINT category_texts_category_fk FOREIGN KEY (tenant_id, category_id)
    REFERENCES app.menu_categories (tenant_id, id)
);

CREATE TABLE app.item_texts (
  tenant_id         uuid        NOT NULL,
  item_id           uuid        NOT NULL,
  locale            text        NOT NULL CHECK (locale IN ('en', 'hu')),
  state             text        NOT NULL CHECK (state IN ('draft', 'reviewed')),
  name              text        NOT NULL,
  short_description text,
  description       text,
  alt_text          text,
  version           integer     NOT NULL DEFAULT 1 CHECK (version >= 1),
  created_at        timestamptz NOT NULL DEFAULT now(),
  updated_at        timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id, item_id, locale),
  CONSTRAINT item_texts_name CHECK (length(name) BETWEEN 1 AND 120
    AND name !~ '[\x01-\x1f\x7f-\x9f]' AND name !~ '^[[:space:]]|[[:space:]]$'),
  CONSTRAINT item_texts_short_description CHECK (short_description IS NULL OR (
    length(short_description) BETWEEN 1 AND 500
    AND short_description !~ '[\x01-\x1f\x7f-\x9f]'
    AND short_description !~ '^[[:space:]]|[[:space:]]$')),
  CONSTRAINT item_texts_description CHECK (description IS NULL OR (
    length(description) BETWEEN 1 AND 2000
    AND description !~ '[\x01-\x09\x0b-\x1f\x7f-\x9f]'
    AND description !~ '^[[:space:]]|[[:space:]]$')),
  CONSTRAINT item_texts_alt_text CHECK (alt_text IS NULL OR (
    length(alt_text) BETWEEN 1 AND 500
    AND alt_text !~ '[\x01-\x1f\x7f-\x9f]'
    AND alt_text !~ '^[[:space:]]|[[:space:]]$')),
  CONSTRAINT item_texts_item_fk FOREIGN KEY (tenant_id, item_id)
    REFERENCES app.menu_items (tenant_id, id)
);

CREATE TABLE app.modifier_group_texts (
  tenant_id  uuid        NOT NULL,
  group_id   uuid        NOT NULL,
  locale     text        NOT NULL CHECK (locale IN ('en', 'hu')),
  state      text        NOT NULL CHECK (state IN ('draft', 'reviewed')),
  name       text        NOT NULL,
  version    integer     NOT NULL DEFAULT 1 CHECK (version >= 1),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id, group_id, locale),
  CONSTRAINT modifier_group_texts_name CHECK (length(name) BETWEEN 1 AND 120
    AND name !~ '[\x01-\x1f\x7f-\x9f]' AND name !~ '^[[:space:]]|[[:space:]]$'),
  CONSTRAINT modifier_group_texts_group_fk FOREIGN KEY (tenant_id, group_id)
    REFERENCES app.modifier_groups (tenant_id, id)
);

CREATE TABLE app.modifier_option_texts (
  tenant_id  uuid        NOT NULL,
  option_id  uuid        NOT NULL,
  locale     text        NOT NULL CHECK (locale IN ('en', 'hu')),
  state      text        NOT NULL CHECK (state IN ('draft', 'reviewed')),
  name       text        NOT NULL,
  version    integer     NOT NULL DEFAULT 1 CHECK (version >= 1),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id, option_id, locale),
  CONSTRAINT modifier_option_texts_name CHECK (length(name) BETWEEN 1 AND 120
    AND name !~ '[\x01-\x1f\x7f-\x9f]' AND name !~ '^[[:space:]]|[[:space:]]$'),
  CONSTRAINT modifier_option_texts_option_fk FOREIGN KEY (tenant_id, option_id)
    REFERENCES app.modifier_options (tenant_id, id)
);

-- ---------------------------------------------------------------------------------------------
-- Allergen facts (D-410, D-426). No row = unknown. The confirmer is a membership of the same
-- tenant (composite key); the trigger below also requires it to be active and sets the time.
-- ---------------------------------------------------------------------------------------------
CREATE TABLE app.item_allergens (
  tenant_id    uuid        NOT NULL,
  item_id      uuid        NOT NULL,
  allergen     text        NOT NULL CHECK (allergen IN (
                 'cereals_containing_gluten', 'crustaceans', 'eggs', 'fish', 'peanuts',
                 'soybeans', 'milk', 'nuts', 'celery', 'mustard', 'sesame_seeds',
                 'sulphur_dioxide_and_sulphites', 'lupin', 'molluscs')),
  state        text        NOT NULL
                           CHECK (state IN ('contains', 'may_contain', 'confirmed_absent', 'unknown')),
  confirmed_by uuid        NOT NULL,
  confirmed_at timestamptz NOT NULL DEFAULT now(),
  version      integer     NOT NULL DEFAULT 1 CHECK (version >= 1),
  PRIMARY KEY (tenant_id, item_id, allergen),
  CONSTRAINT item_allergens_item_fk FOREIGN KEY (tenant_id, item_id)
    REFERENCES app.menu_items (tenant_id, id),
  CONSTRAINT item_allergens_confirmer_fk FOREIGN KEY (tenant_id, confirmed_by)
    REFERENCES app.memberships (tenant_id, account_id)
);

-- Append-only history of every confirmation (§8). Written only by the trigger on
-- item_allergens, never directly (see item_allergen_history_guard).
CREATE TABLE app.item_allergen_history (
  tenant_id      uuid        NOT NULL,
  id             bigint      GENERATED ALWAYS AS IDENTITY,
  item_id        uuid        NOT NULL,
  allergen       text        NOT NULL,
  previous_state text        CHECK (previous_state IN
                               ('contains', 'may_contain', 'confirmed_absent', 'unknown')),
  new_state      text        NOT NULL
                             CHECK (new_state IN ('contains', 'may_contain', 'confirmed_absent', 'unknown')),
  confirmed_by   uuid        NOT NULL,
  confirmed_at   timestamptz NOT NULL,
  recorded_at    timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id, id),
  CONSTRAINT item_allergen_history_fact_fk FOREIGN KEY (tenant_id, item_id, allergen)
    REFERENCES app.item_allergens (tenant_id, item_id, allergen),
  CONSTRAINT item_allergen_history_confirmer_fk FOREIGN KEY (tenant_id, confirmed_by)
    REFERENCES app.memberships (tenant_id, account_id)
);
CREATE INDEX item_allergen_history_fact_idx
  ON app.item_allergen_history (tenant_id, item_id, allergen, id);

-- Append-only activity records (D-416, D-427): successful changes only, written in the same
-- transaction; actor, action, entity type and reference, outcome, time. No bodies.
CREATE TABLE app.menu_activity (
  tenant_id        uuid        NOT NULL,
  id               bigint      GENERATED ALWAYS AS IDENTITY,
  at               timestamptz NOT NULL DEFAULT now(),
  actor_account_id uuid        NOT NULL,
  action           text        NOT NULL CHECK (action IN (
    'settings.created', 'settings.updated',
    'menu.created', 'menu.text_saved', 'menu.archived', 'menu.restored', 'menus.reordered',
    'category.created', 'category.text_saved', 'category.archived', 'category.restored',
    'categories.reordered',
    'item.created', 'item.updated', 'item.text_saved', 'item.availability_set', 'item.archived',
    'item.restored', 'items.reordered',
    'modifier_group.created', 'modifier_group.updated', 'modifier_group.text_saved',
    'modifier_group.archived', 'modifier_group.restored', 'modifier_groups.reordered',
    'modifier_option.created', 'modifier_option.updated', 'modifier_option.text_saved',
    'modifier_option.archived', 'modifier_option.restored', 'modifier_options.reordered',
    'allergen.confirmed')),
  entity_type      text        NOT NULL CHECK (entity_type IN (
    'menu_settings', 'menu', 'category', 'item', 'modifier_group', 'modifier_option')),
  entity_id        uuid        NOT NULL,
  outcome          text        NOT NULL DEFAULT 'succeeded' CHECK (outcome = 'succeeded'),
  PRIMARY KEY (tenant_id, id),
  CONSTRAINT menu_activity_actor_fk FOREIGN KEY (tenant_id, actor_account_id)
    REFERENCES app.memberships (tenant_id, account_id)
);
CREATE INDEX menu_activity_at_idx ON app.menu_activity (tenant_id, at, id);

-- ---------------------------------------------------------------------------------------------
-- Row-level security: enabled and forced; canonical tenant policy; restrictive backstop.
-- ---------------------------------------------------------------------------------------------
DO $$
DECLARE
  t text;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'menu_settings', 'menus', 'menu_categories', 'menu_items', 'modifier_groups',
    'modifier_options', 'menu_texts', 'category_texts', 'item_texts', 'modifier_group_texts',
    'modifier_option_texts', 'item_allergens', 'item_allergen_history', 'menu_activity']
  LOOP
    EXECUTE format('ALTER TABLE app.%I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE app.%I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format(
      'CREATE POLICY %I ON app.%I AS RESTRICTIVE FOR ALL TO app_runtime, app_operator '
      'USING (tenant_id = (SELECT app.current_tenant_id())) '
      'WITH CHECK (tenant_id = (SELECT app.current_tenant_id()))', t || '_tenant_guard', t);
    IF t IN ('item_allergen_history', 'menu_activity') THEN
      -- Append-only: policies for reading and adding rows only; no UPDATE or DELETE policy.
      EXECUTE format(
        'CREATE POLICY %I ON app.%I FOR SELECT TO app_runtime '
        'USING (tenant_id = (SELECT app.current_tenant_id()))', t || '_tenant_read', t);
      EXECUTE format(
        'CREATE POLICY %I ON app.%I FOR INSERT TO app_runtime '
        'WITH CHECK (tenant_id = (SELECT app.current_tenant_id()))', t || '_tenant_append', t);
    ELSE
      EXECUTE format(
        'CREATE POLICY %I ON app.%I FOR ALL TO app_runtime '
        'USING (tenant_id = (SELECT app.current_tenant_id())) '
        'WITH CHECK (tenant_id = (SELECT app.current_tenant_id()))', t || '_tenant_isolation', t);
    END IF;
    -- TRUNCATE ignores RLS: nobody may truncate menu data, not even the table owner (D-414).
    EXECUTE format('REVOKE TRUNCATE ON app.%I FROM app_owner', t);
  END LOOP;
END $$;

-- ---------------------------------------------------------------------------------------------
-- Grants. SELECT and INSERT; UPDATE only on changeable columns (identity, tenant, parent and
-- creation columns are immutable for the runtime); no DELETE or TRUNCATE. Mirrored exactly in
-- role-policy.ts (the startup check refuses any difference).
-- ---------------------------------------------------------------------------------------------
GRANT SELECT, INSERT ON app.menu_settings, app.menus, app.menu_categories, app.menu_items,
  app.modifier_groups, app.modifier_options, app.menu_texts, app.category_texts, app.item_texts,
  app.modifier_group_texts, app.modifier_option_texts, app.item_allergens TO app_runtime;

GRANT UPDATE (currency, source_locale, version, updated_at) ON app.menu_settings TO app_runtime;
GRANT UPDATE (status, position, version, archived_at, updated_at) ON app.menus TO app_runtime;
-- No re-parenting and no move to another menu (M4.1 review).
GRANT UPDATE (status, position, version, archived_at, updated_at)
  ON app.menu_categories TO app_runtime;
-- An item may move to another category (M4.1 review).
GRANT UPDATE (category_id, price_presentation, price_minor, availability, media_ref, is_featured,
              is_new, is_seasonal, status, position, version, archived_at, updated_at)
  ON app.menu_items TO app_runtime;
GRANT UPDATE (required, min_select, max_select, status, position, version, archived_at, updated_at)
  ON app.modifier_groups TO app_runtime;
GRANT UPDATE (price_delta_minor, availability, status, position, version, archived_at, updated_at)
  ON app.modifier_options TO app_runtime;
GRANT UPDATE (state, name, version, updated_at)
  ON app.menu_texts, app.category_texts, app.modifier_group_texts, app.modifier_option_texts
  TO app_runtime;
GRANT UPDATE (state, name, short_description, description, alt_text, version, updated_at)
  ON app.item_texts TO app_runtime;
-- The confirmation time is always set by the trigger, never by the caller.
GRANT UPDATE (state, confirmed_by, version) ON app.item_allergens TO app_runtime;

-- Append-only records: read and add. The record time and identifier are never caller-supplied.
GRANT SELECT ON app.item_allergen_history, app.menu_activity TO app_runtime;
GRANT INSERT (tenant_id, item_id, allergen, previous_state, new_state, confirmed_by, confirmed_at)
  ON app.item_allergen_history TO app_runtime;
GRANT INSERT (tenant_id, actor_account_id, action, entity_type, entity_id, outcome)
  ON app.menu_activity TO app_runtime;

-- The owner keeps no way to rewrite history with DML (§8). DDL remains possible for the owner
-- and a superuser bypasses everything: append-only for the application, not tamper-proof (G-406).
REVOKE UPDATE, DELETE ON app.item_allergen_history, app.menu_activity FROM app_owner;

-- ---------------------------------------------------------------------------------------------
-- Trigger functions. SECURITY INVOKER (the default), owned by app_owner, executable by nobody
-- directly; search_path pinned and every object schema-qualified.
-- ---------------------------------------------------------------------------------------------

-- Money precision for the tenant currency (D-407, D-423): HUF in whole forints. TG_ARGV[0] names
-- the amount column. A price (any item amount, any non-zero option delta) needs the currency to
-- be set. FOR SHARE serialises against a concurrent currency change (menu_currency_lock).
CREATE FUNCTION app.menu_amount_precision() RETURNS trigger
  LANGUAGE plpgsql SET search_path = pg_catalog, pg_temp
  AS $$
DECLARE
  amount bigint := (to_jsonb(NEW) ->> TG_ARGV[0])::bigint;
  step   bigint;
BEGIN
  IF amount IS NULL OR (TG_TABLE_NAME = 'modifier_options' AND amount = 0) THEN
    RETURN NEW;
  END IF;
  SELECT CASE s.currency WHEN 'HUF' THEN 100 WHEN 'EUR' THEN 1 END INTO step
    FROM app.menu_settings s WHERE s.tenant_id = NEW.tenant_id FOR SHARE;
  IF step IS NULL THEN
    RAISE EXCEPTION 'the menu currency is not set' USING ERRCODE = 'PTM01';
  END IF;
  IF amount % step <> 0 THEN
    RAISE EXCEPTION 'the amount does not respect the currency precision' USING ERRCODE = 'PTM02';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER menu_items_amount_precision
  BEFORE INSERT OR UPDATE OF price_minor ON app.menu_items
  FOR EACH ROW EXECUTE FUNCTION app.menu_amount_precision('price_minor');
CREATE TRIGGER modifier_options_amount_precision
  BEFORE INSERT OR UPDATE OF price_delta_minor ON app.modifier_options
  FOR EACH ROW EXECUTE FUNCTION app.menu_amount_precision('price_delta_minor');

-- The currency cannot change once any price exists (D-423), archived records included.
CREATE FUNCTION app.menu_currency_lock() RETURNS trigger
  LANGUAGE plpgsql SET search_path = pg_catalog, pg_temp
  AS $$
BEGIN
  IF NEW.currency IS DISTINCT FROM OLD.currency AND (
       EXISTS (SELECT 1 FROM app.menu_items i
               WHERE i.tenant_id = OLD.tenant_id AND i.price_minor IS NOT NULL)
       OR EXISTS (SELECT 1 FROM app.modifier_options o
                  WHERE o.tenant_id = OLD.tenant_id AND o.price_delta_minor <> 0)) THEN
    RAISE EXCEPTION 'the menu currency cannot change once prices exist' USING ERRCODE = 'PTM03';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER menu_settings_currency_lock
  BEFORE UPDATE OF currency ON app.menu_settings
  FOR EACH ROW EXECUTE FUNCTION app.menu_currency_lock();

-- An allergen fact is confirmed by an active member of the tenant (D-426), at server time.
CREATE FUNCTION app.item_allergen_confirm() RETURNS trigger
  LANGUAGE plpgsql SET search_path = pg_catalog, pg_temp
  AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM app.memberships m
                 WHERE m.tenant_id = NEW.tenant_id AND m.account_id = NEW.confirmed_by
                   AND m.status = 'active') THEN
    RAISE EXCEPTION 'the confirmer is not an active member' USING ERRCODE = 'PTM04';
  END IF;
  NEW.confirmed_at := now();
  RETURN NEW;
END $$;
CREATE TRIGGER item_allergens_confirm
  BEFORE INSERT OR UPDATE ON app.item_allergens
  FOR EACH ROW EXECUTE FUNCTION app.item_allergen_confirm();

-- Every confirmation (first or repeated) adds one history row in the same transaction.
CREATE FUNCTION app.item_allergen_record_history() RETURNS trigger
  LANGUAGE plpgsql SET search_path = pg_catalog, pg_temp
  AS $$
BEGIN
  INSERT INTO app.item_allergen_history
    (tenant_id, item_id, allergen, previous_state, new_state, confirmed_by, confirmed_at)
  VALUES (NEW.tenant_id, NEW.item_id, NEW.allergen,
          CASE WHEN TG_OP = 'UPDATE' THEN OLD.state END, NEW.state, NEW.confirmed_by,
          NEW.confirmed_at);
  RETURN NULL;
END $$;
CREATE TRIGGER item_allergens_record_history
  AFTER INSERT OR UPDATE ON app.item_allergens
  FOR EACH ROW EXECUTE FUNCTION app.item_allergen_record_history();

-- History rows come only from that trigger (trigger depth 2), never from a direct INSERT, so a
-- caller cannot add a confirmation that did not happen.
CREATE FUNCTION app.item_allergen_history_guard() RETURNS trigger
  LANGUAGE plpgsql SET search_path = pg_catalog, pg_temp
  AS $$
BEGIN
  IF pg_trigger_depth() < 2 THEN
    RAISE EXCEPTION 'allergen history is written only by a confirmation' USING ERRCODE = 'PTX02';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER item_allergen_history_guard
  BEFORE INSERT ON app.item_allergen_history
  FOR EACH ROW EXECUTE FUNCTION app.item_allergen_history_guard();

-- Append-only (§8): UPDATE, DELETE and TRUNCATE are refused for every role the triggers bind,
-- on top of the missing privileges and policies.
CREATE FUNCTION app.menu_record_immutable() RETURNS trigger
  LANGUAGE plpgsql SET search_path = pg_catalog, pg_temp
  AS $$
BEGIN
  RAISE EXCEPTION '% records are append-only', TG_TABLE_NAME USING ERRCODE = 'PTX01';
END $$;
CREATE TRIGGER item_allergen_history_no_update_delete
  BEFORE UPDATE OR DELETE ON app.item_allergen_history
  FOR EACH ROW EXECUTE FUNCTION app.menu_record_immutable();
CREATE TRIGGER item_allergen_history_no_truncate
  BEFORE TRUNCATE ON app.item_allergen_history
  FOR EACH STATEMENT EXECUTE FUNCTION app.menu_record_immutable();
CREATE TRIGGER menu_activity_no_update_delete
  BEFORE UPDATE OR DELETE ON app.menu_activity
  FOR EACH ROW EXECUTE FUNCTION app.menu_record_immutable();
CREATE TRIGGER menu_activity_no_truncate
  BEFORE TRUNCATE ON app.menu_activity
  FOR EACH STATEMENT EXECUTE FUNCTION app.menu_record_immutable();

REVOKE ALL ON FUNCTION app.menu_amount_precision() FROM PUBLIC;
REVOKE ALL ON FUNCTION app.menu_currency_lock() FROM PUBLIC;
REVOKE ALL ON FUNCTION app.item_allergen_confirm() FROM PUBLIC;
REVOKE ALL ON FUNCTION app.item_allergen_record_history() FROM PUBLIC;
REVOKE ALL ON FUNCTION app.item_allergen_history_guard() FROM PUBLIC;
REVOKE ALL ON FUNCTION app.menu_record_immutable() FROM PUBLIC;
