-- 0010 — Publication persistence schema (Phase 8a.2.1; D-045 P-9 – P-18; owner decisions OD-1,
-- OD-2 of the 8a.2.0 preflight, recorded in D-046; G-414).
--
-- Additive and forward-only (D-024). No earlier migration is rewritten. Schema only: no function
-- is executable by an application role, no SECURITY DEFINER, no sequence allocation, no active
-- pointer (P-10: the highest committed sequence is active; allocation is the 8a.2.3 transaction).
--
-- 1. Activity vocabulary (P-17, OD-1). The action CHECK gains 'menu.published' and the entity
--    type CHECK gains 'publication'. The activity record keeps its own identity (tenant_id, id);
--    its entity_id is the publication's id. Both CHECKs are supersets, so every existing record
--    stays valid (the replacement validates them in this transaction).
-- 2. (Reserved: the 8a.2.0 design added a history unique key as a foreign-key target. Option B
--    (owner, D-046) removed those foreign keys, so the key is not created.)
-- 3. app.menu_publications: one immutable tenant-wide publication (P-1, P-9). The snapshot is the
--    exact canonical UTF-8 bytes (bytea, stored uncompressed). The database itself checks the
--    size and item limits (P-16, G-412), the byte count and that the fingerprint is the SHA-256 of
--    the stored bytes.
-- 4. app.menu_publication_allergen_provenance (G-414, OD-2): one row per published allergen fact,
--    linking the snapshot location to the fact and to the history row it was published from.
--    The fact link is a composite foreign key. The links to the two append-only tables (the
--    publication and the history row) are checked by an integrity trigger instead (Option B,
--    D-046): a foreign-key check locks the referenced row FOR KEY SHARE as the table owner,
--    which needs UPDATE privilege that app_owner deliberately does not hold on append-only
--    tables (D-035, B-04). The trigger is SECURITY INVOKER and fails closed: it requires the exact
--    publication and the exact history row (tenant, id, item, allergen, state). Referenced rows
--    can never be updated or deleted, so no lock is needed. Completeness (one row for every fact
--    in the snapshot) is the publishing transaction's duty (8a.2.3); no constraint can prove it.
-- 5. RLS enabled and forced, the RESTRICTIVE tenant guard and append-only policies, as in 0008.
--    (The integrity trigger is part of 4.)
-- 6. Grants: publications SELECT and INSERT (columns); provenance INSERT only, so the runtime can
--    never read provenance back. No UPDATE, DELETE or TRUNCATE for anyone; triggers refuse
--    UPDATE, DELETE and TRUNCATE even for a superuser (G-406 limits apply unchanged).

-- ---------------------------------------------------------------------------------------------
-- 1. Activity vocabulary
-- ---------------------------------------------------------------------------------------------
ALTER TABLE app.menu_activity
  DROP CONSTRAINT menu_activity_action_check,
  ADD CONSTRAINT menu_activity_action_check CHECK (action IN (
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
    'allergen.confirmed',
    'menu.published')),
  DROP CONSTRAINT menu_activity_entity_type_check,
  ADD CONSTRAINT menu_activity_entity_type_check CHECK (entity_type IN (
    'menu_settings', 'menu', 'category', 'item', 'modifier_group', 'modifier_option',
    'publication'));

-- ---------------------------------------------------------------------------------------------
-- 3. Publications
-- ---------------------------------------------------------------------------------------------
CREATE TABLE app.menu_publications (
  tenant_id        uuid        NOT NULL,
  id               uuid        NOT NULL,
  sequence         integer     NOT NULL CHECK (sequence >= 1),
  fingerprint      text        NOT NULL CHECK (fingerprint ~ '^[0-9a-f]{64}$'),
  schema_version   integer     NOT NULL CHECK (schema_version = 1),
  snapshot         bytea       NOT NULL,
  serialized_bytes integer     NOT NULL CHECK (serialized_bytes BETWEEN 1 AND 4194304),
  active_items     integer     NOT NULL CHECK (active_items BETWEEN 0 AND 5000),
  actor_account_id uuid        NOT NULL,
  published_at     timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id, id),
  CONSTRAINT menu_publications_sequence_unique UNIQUE (tenant_id, sequence),
  CONSTRAINT menu_publications_byte_count CHECK (octet_length(snapshot) = serialized_bytes),
  CONSTRAINT menu_publications_fingerprint_integrity
    CHECK (fingerprint = encode(sha256(snapshot), 'hex')),
  -- Immediate, like the activity key: a publication insert key-share-locks the tenant row.
  CONSTRAINT menu_publications_tenant_fk FOREIGN KEY (tenant_id) REFERENCES app.tenants (id),
  -- Deferred, like the activity actor key, to keep the 0009 lock order (tenant, then membership).
  CONSTRAINT menu_publications_actor_fk FOREIGN KEY (tenant_id, actor_account_id)
    REFERENCES app.memberships (tenant_id, account_id) DEFERRABLE INITIALLY DEFERRED
);
-- Out of line and uncompressed: stored bytes are exactly the measured, fingerprinted bytes.
ALTER TABLE app.menu_publications ALTER COLUMN snapshot SET STORAGE EXTERNAL;

-- ---------------------------------------------------------------------------------------------
-- 4. Allergen provenance (G-414)
-- ---------------------------------------------------------------------------------------------
CREATE TABLE app.menu_publication_allergen_provenance (
  tenant_id         uuid    NOT NULL,
  publication_id    uuid    NOT NULL,
  -- Location in the snapshot: menus[menu_index].categories[category_index], then
  -- .subcategories[subcategory_index] when not null, then .items[item_index], fact `allergen`.
  menu_index        integer NOT NULL CHECK (menu_index >= 0),
  category_index    integer NOT NULL CHECK (category_index >= 0),
  subcategory_index integer          CHECK (subcategory_index >= 0),
  item_index        integer NOT NULL CHECK (item_index >= 0),
  item_id           uuid    NOT NULL,
  allergen          text    NOT NULL,
  history_id        bigint  NOT NULL,
  state             text    NOT NULL,
  PRIMARY KEY (tenant_id, publication_id, item_id, allergen),
  CONSTRAINT menu_publication_allergen_provenance_location_unique
    UNIQUE NULLS NOT DISTINCT
    (tenant_id, publication_id, menu_index, category_index, subcategory_index, item_index,
     allergen),
  CONSTRAINT menu_publication_allergen_provenance_fact_fk
    FOREIGN KEY (tenant_id, item_id, allergen)
    REFERENCES app.item_allergens (tenant_id, item_id, allergen)
  -- Publication and history links: the integrity trigger below. The history row's confirmer and
  -- microsecond time are read from that row, never copied here.
);
CREATE INDEX menu_publication_allergen_provenance_history_idx
  ON app.menu_publication_allergen_provenance (tenant_id, history_id);

-- Integrity trigger for the links to append-only tables (Option B). SECURITY INVOKER: it reads
-- as the inserting role, so under the runtime it sees only the current tenant's rows (forced RLS)
-- and a reference to another tenant is simply not found. Any failure raises, so no row is
-- inserted (fail closed): not found, a mismatch, or an error such as a missing privilege.
CREATE FUNCTION app.menu_publication_provenance_links() RETURNS trigger
  LANGUAGE plpgsql SET search_path = pg_catalog, pg_temp
  AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM app.menu_publications p
                 WHERE p.tenant_id = NEW.tenant_id AND p.id = NEW.publication_id) THEN
    RAISE EXCEPTION 'provenance refers to no publication of this tenant'
      USING ERRCODE = 'PTP01';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM app.item_allergen_history h
                 WHERE h.tenant_id = NEW.tenant_id AND h.id = NEW.history_id
                   AND h.item_id = NEW.item_id AND h.allergen = NEW.allergen
                   AND h.new_state = NEW.state) THEN
    RAISE EXCEPTION 'provenance refers to no matching allergen history row of this tenant'
      USING ERRCODE = 'PTP02';
  END IF;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION app.menu_publication_provenance_links() FROM PUBLIC;
CREATE TRIGGER menu_publication_allergen_provenance_links
  BEFORE INSERT ON app.menu_publication_allergen_provenance
  FOR EACH ROW EXECUTE FUNCTION app.menu_publication_provenance_links();

-- ---------------------------------------------------------------------------------------------
-- 5. Row-level security: enabled and forced; restrictive guard; append-only policies
-- ---------------------------------------------------------------------------------------------
DO $$
DECLARE
  t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['menu_publications', 'menu_publication_allergen_provenance'] LOOP
    EXECUTE format('ALTER TABLE app.%I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE app.%I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format(
      'CREATE POLICY %I ON app.%I AS RESTRICTIVE FOR ALL TO app_runtime, app_operator '
      'USING (tenant_id = (SELECT app.current_tenant_id())) '
      'WITH CHECK (tenant_id = (SELECT app.current_tenant_id()))', t || '_tenant_guard', t);
    EXECUTE format(
      'CREATE POLICY %I ON app.%I FOR INSERT TO app_runtime '
      'WITH CHECK (tenant_id = (SELECT app.current_tenant_id()))', t || '_tenant_append', t);
    -- TRUNCATE ignores RLS: nobody may truncate publication data, not even the owner (D-414).
    EXECUTE format('REVOKE TRUNCATE ON app.%I FROM app_owner', t);
  END LOOP;
END $$;
-- Publications are readable in their tenant; provenance has no read policy (OD-2).
CREATE POLICY menu_publications_tenant_read ON app.menu_publications FOR SELECT TO app_runtime
  USING (tenant_id = (SELECT app.current_tenant_id()));

-- ---------------------------------------------------------------------------------------------
-- 6. Grants (mirrored exactly in role-policy.ts) and append-only enforcement
-- ---------------------------------------------------------------------------------------------
-- The publication time is always the server's (like the activity time).
GRANT SELECT ON app.menu_publications TO app_runtime;
GRANT INSERT (tenant_id, id, sequence, fingerprint, schema_version, snapshot, serialized_bytes,
              active_items, actor_account_id)
  ON app.menu_publications TO app_runtime;
-- Provenance: INSERT only (OD-2). No SELECT: the runtime can write provenance, never read it.
GRANT INSERT (tenant_id, publication_id, menu_index, category_index, subcategory_index,
              item_index, item_id, allergen, history_id, state)
  ON app.menu_publication_allergen_provenance TO app_runtime;

REVOKE UPDATE, DELETE ON app.menu_publications, app.menu_publication_allergen_provenance
  FROM app_owner;

CREATE TRIGGER menu_publications_no_update_delete
  BEFORE UPDATE OR DELETE ON app.menu_publications
  FOR EACH ROW EXECUTE FUNCTION app.menu_record_immutable();
CREATE TRIGGER menu_publications_no_truncate
  BEFORE TRUNCATE ON app.menu_publications
  FOR EACH STATEMENT EXECUTE FUNCTION app.menu_record_immutable();
CREATE TRIGGER menu_publication_allergen_provenance_no_update_delete
  BEFORE UPDATE OR DELETE ON app.menu_publication_allergen_provenance
  FOR EACH ROW EXECUTE FUNCTION app.menu_record_immutable();
CREATE TRIGGER menu_publication_allergen_provenance_no_truncate
  BEFORE TRUNCATE ON app.menu_publication_allergen_provenance
  FOR EACH STATEMENT EXECUTE FUNCTION app.menu_record_immutable();
