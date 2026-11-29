/**
 * The exact effective privileges each API pool role must hold (decision D-035). The startup
 * check (`assertSafeRuntimeRole`) refuses to start when the connected role holds anything more
 * — or anything less — than this. A migration that grants a new privilege must update this list
 * in the same change; the database tests compare it with the migrated schema.
 */
export type PoolRole = 'runtime' | 'operator';

export const EXPECTED_PRIVILEGES: Record<PoolRole, readonly string[]> = {
  runtime: [
    'table:app.tenants:SELECT',
    'table:app.memberships:SELECT',
    // Menu domain (migration 0008, M4.2): read, add and change; never DELETE (D-414).
    'table:app.menu_settings:SELECT',
    'table:app.menu_settings:INSERT',
    'table:app.menu_settings:UPDATE',
    'table:app.menus:SELECT',
    'table:app.menus:INSERT',
    'table:app.menus:UPDATE',
    'table:app.menu_categories:SELECT',
    'table:app.menu_categories:INSERT',
    'table:app.menu_categories:UPDATE',
    'table:app.menu_items:SELECT',
    'table:app.menu_items:INSERT',
    'table:app.menu_items:UPDATE',
    'table:app.modifier_groups:SELECT',
    'table:app.modifier_groups:INSERT',
    'table:app.modifier_groups:UPDATE',
    'table:app.modifier_options:SELECT',
    'table:app.modifier_options:INSERT',
    'table:app.modifier_options:UPDATE',
    'table:app.menu_texts:SELECT',
    'table:app.menu_texts:INSERT',
    'table:app.menu_texts:UPDATE',
    'table:app.category_texts:SELECT',
    'table:app.category_texts:INSERT',
    'table:app.category_texts:UPDATE',
    'table:app.item_texts:SELECT',
    'table:app.item_texts:INSERT',
    'table:app.item_texts:UPDATE',
    'table:app.modifier_group_texts:SELECT',
    'table:app.modifier_group_texts:INSERT',
    'table:app.modifier_group_texts:UPDATE',
    'table:app.modifier_option_texts:SELECT',
    'table:app.modifier_option_texts:INSERT',
    'table:app.modifier_option_texts:UPDATE',
    'table:app.item_allergens:SELECT',
    'table:app.item_allergens:INSERT',
    'table:app.item_allergens:UPDATE',
    // Append-only records (plan §8): read and add only.
    'table:app.item_allergen_history:SELECT',
    'table:app.item_allergen_history:INSERT',
    'table:app.menu_activity:SELECT',
    'table:app.menu_activity:INSERT',
    // Publication persistence (migration 0010, 8a.2.1): publications read and add only;
    // provenance add only, never read back (OD-2, G-414).
    'table:app.menu_publications:SELECT',
    'table:app.menu_publications:INSERT',
    'table:app.menu_publication_allergen_provenance:INSERT',
    'function:app.current_tenant_id:EXECUTE',
    'function:app.resolve_active_tenant:EXECUTE',
    'function:app.session_create:EXECUTE',
    'function:app.session_validate:EXECUTE',
    'function:app.session_revoke:EXECUTE',
  ],
  operator: [
    'function:app.current_tenant_id:EXECUTE',
    'function:app.operator_provision_tenant:EXECUTE',
    'function:app.operator_set_tenant_status:EXECUTE',
    'function:app.operator_get_tenant:EXECUTE',
    'function:app.operator_get_account:EXECUTE',
    'function:app.operator_set_account_status:EXECUTE',
    'function:app.operator_revoke_owner_membership:EXECUTE',
    'function:app.operator_transfer_ownership:EXECUTE',
    'function:app.operator_unlink_account_identity:EXECUTE',
    'function:app.operator_link_account_identity:EXECUTE',
    'function:app.operator_operation_outcome:EXECUTE',
  ],
};
