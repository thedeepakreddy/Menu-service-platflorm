/**
 * Per-tenant resource caps (plan §6), approved by the owner for M4.3 (2026-11-28). Only ACTIVE
 * records count: archiving frees capacity, and create and restore are checked. Enforced inside
 * the write transaction, under the parent's lock (see menu-transaction.ts), so concurrent
 * writers cannot exceed them. Changing a value needs separate owner approval.
 */
export const MENU_CAPS = {
  menusPerTenant: 20,
  categoriesPerMenu: 200,
  itemsPerCategory: 300,
  groupsPerItem: 10,
  optionsPerGroup: 30,
} as const;
