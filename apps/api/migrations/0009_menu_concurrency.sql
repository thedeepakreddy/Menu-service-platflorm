-- 0009 — Menu concurrency guarantees (Phase 4, M4.3; G-409; owner approval "Q3", 2026-11-28).
--
-- Additive and narrow. 0008 is not rewritten; RLS, grants and the runtime role are unchanged; no
-- SECURITY DEFINER function.
--
-- 1. Tenant-row lock for every menu write (membership revocation / tenant status race).
--    Every menu mutation inserts its activity record first. The new foreign key
--    menu_activity → tenants makes that insert take a FOR KEY SHARE lock on the tenant row
--    (foreign-key checks lock the referenced row), held until the transaction ends. Every
--    Phase 2 path that ends an owner's authority over an active tenant (suspension, retirement,
--    owner revocation, ownership transfer) first locks that tenant row FOR UPDATE, which
--    conflicts with FOR KEY SHARE. Hence, under READ COMMITTED:
--      * a status change already in progress makes the menu write wait; the service then
--        re-reads tenant and membership status with a fresh snapshot and refuses;
--      * a status change that starts later waits until the menu write has committed.
--    Account deactivation and identity unlinking are refused while the account owns an active
--    tenant, so they cannot race an authorized menu write. This depends on the Phase 2 functions
--    keeping that locking order; a database test checks their bodies.
-- 2. The actor foreign key becomes DEFERRABLE INITIALLY DEFERRED, so the first statement takes
--    only the tenant lock and the membership row is key-share locked at commit, after the
--    tenant. The operator paths lock tenant then membership; the same order means no deadlock.
-- 3. A currency change is refused unless the transaction is READ COMMITTED. Under REPEATABLE
--    READ or SERIALIZABLE the lock trigger's check would run on the transaction snapshot and
--    could miss a price committed meanwhile (reproduced in M4.3: HUF with an amount of 1999).

ALTER TABLE app.menu_activity
  ADD CONSTRAINT menu_activity_tenant_fk FOREIGN KEY (tenant_id) REFERENCES app.tenants (id);

ALTER TABLE app.menu_activity DROP CONSTRAINT menu_activity_actor_fk;
ALTER TABLE app.menu_activity
  ADD CONSTRAINT menu_activity_actor_fk FOREIGN KEY (tenant_id, actor_account_id)
    REFERENCES app.memberships (tenant_id, account_id) DEFERRABLE INITIALLY DEFERRED;

-- Same function as 0008 plus the isolation guard. CREATE OR REPLACE keeps its owner (app_owner)
-- and its privileges (no EXECUTE for anyone).
CREATE OR REPLACE FUNCTION app.menu_currency_lock() RETURNS trigger
  LANGUAGE plpgsql SET search_path = pg_catalog, pg_temp
  AS $$
BEGIN
  IF NEW.currency IS DISTINCT FROM OLD.currency THEN
    IF current_setting('transaction_isolation') <> 'read committed' THEN
      RAISE EXCEPTION 'a currency change requires READ COMMITTED' USING ERRCODE = 'PTM05';
    END IF;
    IF EXISTS (SELECT 1 FROM app.menu_items i
               WHERE i.tenant_id = OLD.tenant_id AND i.price_minor IS NOT NULL)
       OR EXISTS (SELECT 1 FROM app.modifier_options o
                  WHERE o.tenant_id = OLD.tenant_id AND o.price_delta_minor <> 0) THEN
      RAISE EXCEPTION 'the menu currency cannot change once prices exist' USING ERRCODE = 'PTM03';
    END IF;
  END IF;
  RETURN NEW;
END $$;
