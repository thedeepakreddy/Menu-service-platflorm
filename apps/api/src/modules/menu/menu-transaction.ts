import type { MENU_ACTIVITY_ACTIONS } from '@platform/contracts';
import { sql } from 'kysely';
import type { RawBuilder } from 'kysely';

import type { TenantTransaction } from '../../infrastructure/database/database.js';
import { MenuDomainError } from './menu-errors.js';

/**
 * One menu write transaction (M4.3). Every operation runs inside `withTenant()` and follows the
 * same sequence and locking convention; this class is the only place it is implemented.
 *
 * 1. **Isolation.** READ COMMITTED is required (the default of `withTenant()`): each statement
 *    takes a fresh snapshot, which the re-check in step 3 and the money triggers rely on. Any
 *    other level is refused (G-409; the currency trigger refuses it too, migration 0009).
 * 2. **Activity first.** The operation's activity records are inserted before anything else.
 *    Their foreign key to `app.tenants` key-share-locks the tenant row until commit (0009). Every
 *    Phase 2 path that ends an owner's authority over an active tenant locks that row FOR UPDATE
 *    first, so such a change either finishes before this point or waits for this transaction.
 *    If the operation fails, the transaction rolls back and no activity remains (D-427).
 * 3. **Authorization re-check**, after the lock, with a fresh snapshot: the tenant must be active
 *    and the actor an active member, or the operation is refused as not found (indistinguishable
 *    from an unknown tenant).
 * 4. **Row locks, top-down.** Parents are locked FOR UPDATE before children, in this order:
 *    the tenant's menu list (a transaction advisory lock, since it has no parent row) → menu →
 *    top-level category → second-level category → item → modifier group → modifier option. Two
 *    records of the same kind are locked in id order. A sibling scope (create, archive, restore,
 *    reorder, caps, child checks) is always protected by its parent's lock, so concurrent writers
 *    in one scope are serialised and cannot break positions, caps or the parent/child rules.
 */
export type ActivityEntry = {
  /** `menu.published` (P-17) is accepted by the database since 0010 and written only by publish. */
  action: (typeof MENU_ACTIVITY_ACTIONS)[number];
  entityType: EntityType;
  entityId: string;
};

export type EntityType =
  | 'menu_settings'
  | 'menu'
  | 'category'
  | 'item'
  | 'modifier_group'
  | 'modifier_option'
  // OD-1 (D-046): the entity of `menu.published`; its id is the publication's id.
  | 'publication';

/** A set of siblings sharing one ordering (D-406). */
export type Scope =
  | { kind: 'menus' }
  | { kind: 'categories'; menuId: string; parentId: string | null }
  | { kind: 'items'; categoryId: string }
  | { kind: 'groups'; itemId: string }
  | { kind: 'options'; groupId: string };

export const TABLES = {
  menus: 'app.menus',
  categories: 'app.menu_categories',
  items: 'app.menu_items',
  groups: 'app.modifier_groups',
  options: 'app.modifier_options',
} as const;
export type LifecycleTable = (typeof TABLES)[keyof typeof TABLES];

export type LifecycleRow = {
  id: string;
  status: 'active' | 'archived';
  position: number | null;
  version: number;
};

/**
 * The advisory-lock key of a tenant's menu list: a 64-bit hash of a fixed prefix and the tenant
 * id. Only menu-list operations of that tenant take it. A hash collision with another tenant's
 * key can only make one wait for the other; it never grants access to anything.
 */
export const MENU_LIST_LOCK_PREFIX = 'app.menus:list:';
/** The advisory-lock prefix of a tenant's publishing (8a.2.3). */
export const PUBLICATION_LOCK_PREFIX = 'app.menu_publications:';

const tbl = (name: LifecycleTable) => sql.table(name);

function scopeWhere(scope: Scope): RawBuilder<unknown> {
  switch (scope.kind) {
    case 'menus':
      return sql`true`;
    case 'categories':
      return sql`menu_id = ${scope.menuId}::uuid
                 AND parent_id IS NOT DISTINCT FROM ${scope.parentId}::uuid`;
    case 'items':
      return sql`category_id = ${scope.categoryId}::uuid`;
    case 'groups':
      return sql`item_id = ${scope.itemId}::uuid`;
    case 'options':
      return sql`group_id = ${scope.groupId}::uuid`;
  }
}

export function scopeTable(scope: Scope): LifecycleTable {
  return TABLES[scope.kind];
}

export class MenuTx {
  constructor(
    readonly trx: TenantTransaction,
    readonly accountId: string,
  ) {}

  async rows<R>(query: RawBuilder<R>): Promise<R[]> {
    return (await query.execute(this.trx)).rows;
  }

  async one<R>(query: RawBuilder<R>): Promise<R | undefined> {
    return (await this.rows(query))[0];
  }

  /** Steps 1 – 3 for a write. */
  async begin(activities: readonly ActivityEntry[]): Promise<void> {
    await this.beginWithLock(activities, () => Promise.resolve());
  }

  /**
   * Steps 1 – 3 with one more lock between the tenant lock and the re-check (publishing,
   * 8a.2.3): READ COMMITTED, activity first (tenant row key-share lock, G-409), then `lock`,
   * then the authorization re-check with a fresh snapshot. The re-check therefore sees every
   * status change that committed before either lock was granted.
   */
  async beginWithLock(
    activities: readonly ActivityEntry[],
    lock: () => Promise<void>,
  ): Promise<void> {
    await this.requireReadCommitted();
    await this.rows(sql`
      INSERT INTO app.menu_activity (tenant_id, actor_account_id, action, entity_type, entity_id)
      SELECT (SELECT app.current_tenant_id()), ${this.accountId}::uuid, a.action, a.entity_type,
             a.entity_id
      FROM unnest(${activities.map((a) => a.action)}::text[],
                  ${activities.map((a) => a.entityType)}::text[],
                  ${activities.map((a) => a.entityId)}::uuid[]) AS a(action, entity_type, entity_id)
    `);
    await lock();
    await this.authorize();
  }

  /**
   * Serialises the tenant's publishing (P-11): a transaction advisory lock on a hash of a fixed
   * prefix and the tenant id, held until the transaction ends. Only publish takes it; a hash
   * collision with another tenant's key can only make one wait for the other.
   */
  async lockPublications(): Promise<void> {
    await this.rows(sql`
      SELECT pg_advisory_xact_lock(
        hashtextextended(${PUBLICATION_LOCK_PREFIX} || (SELECT app.current_tenant_id())::text, 0))
    `);
  }

  /** Step 3 alone, for reads (which take no lock and write nothing). */
  async authorize(): Promise<void> {
    const row = await this.one(sql<{ tenant: string | null; member: string | null }>`
      SELECT (SELECT t.status FROM app.tenants t
              WHERE t.id = (SELECT app.current_tenant_id())) AS tenant,
             (SELECT m.status FROM app.memberships m
              WHERE m.tenant_id = (SELECT app.current_tenant_id())
                AND m.account_id = ${this.accountId}::uuid) AS member
    `);
    if (row?.tenant !== 'active' || row.member !== 'active') throw new MenuDomainError('not_found');
  }

  async requireReadCommitted(): Promise<void> {
    const row = await this.one(
      sql<{ level: string }>`SELECT current_setting('transaction_isolation') AS level`,
    );
    if (row?.level !== 'read committed') {
      throw new Error('menu operations require READ COMMITTED isolation');
    }
  }

  /** Serialises the tenant's menu-list operations (create, archive, restore, reorder of menus). */
  async lockMenuList(): Promise<void> {
    await this.rows(sql`
      SELECT pg_advisory_xact_lock(
        hashtextextended(${MENU_LIST_LOCK_PREFIX} || (SELECT app.current_tenant_id())::text, 0))
    `);
  }

  /** Locks one record of this tenant FOR UPDATE; undefined when it does not exist here. */
  async lock<R>(table: LifecycleTable, id: string): Promise<R | undefined> {
    return this.one(sql<R>`SELECT * FROM ${tbl(table)} WHERE id = ${id}::uuid FOR UPDATE`);
  }

  async lockOrNotFound<R>(table: LifecycleTable, id: string): Promise<R> {
    const row = await this.lock<R>(table, id);
    if (row === undefined) throw new MenuDomainError('not_found');
    return row;
  }

  /** Reads one record without locking (to learn its parent before locking top-down). */
  async peekOrNotFound<R>(table: LifecycleTable, id: string): Promise<R> {
    const row = await this.one(sql<R>`SELECT * FROM ${tbl(table)} WHERE id = ${id}::uuid`);
    if (row === undefined) throw new MenuDomainError('not_found');
    return row;
  }

  async countActive(scope: Scope): Promise<number> {
    const row = await this.one(sql<{ n: number }>`
      SELECT count(*)::int AS n FROM ${tbl(scopeTable(scope))}
      WHERE ${scopeWhere(scope)} AND status = 'active'
    `);
    return row?.n ?? 0;
  }

  /** Active categories of a menu, both levels (the per-menu cap and the menu's children). */
  async countActiveCategoriesInMenu(menuId: string): Promise<number> {
    const row = await this.one(sql<{ n: number }>`
      SELECT count(*)::int AS n FROM app.menu_categories
      WHERE menu_id = ${menuId}::uuid AND status = 'active'
    `);
    return row?.n ?? 0;
  }

  /** The next position at the end of a scope: positions are 0 … n−1, so it is n. */
  nextPosition(scope: Scope): Promise<number> {
    return this.countActive(scope);
  }

  /** Optimistic concurrency (D-415): the caller's version must be the current one. */
  static checkVersion(row: { version: number }, expected: number): void {
    if (row.version !== expected) throw new MenuDomainError('version_conflict');
  }

  /** Archive (D-414): leaves the order, closes the gap; versions of moved siblings increase. */
  async archive(scope: Scope, row: LifecycleRow, expectedVersion: number): Promise<number> {
    MenuTx.checkVersion(row, expectedVersion);
    if (row.status !== 'active' || row.position === null) {
      throw new MenuDomainError('version_conflict');
    }
    const table = tbl(scopeTable(scope));
    await this.rows(sql`
      UPDATE ${table} SET status = 'archived', position = NULL, archived_at = now(),
                          version = version + 1, updated_at = now()
      WHERE id = ${row.id}::uuid
    `);
    await this.rows(sql`
      UPDATE ${table} SET position = position - 1, version = version + 1, updated_at = now()
      WHERE ${scopeWhere(scope)} AND status = 'active' AND position > ${row.position}
    `);
    return row.version + 1;
  }

  /** Restore (D-414): appended at the end of its scope. Caps and parents are checked by callers. */
  async restore(scope: Scope, row: LifecycleRow, expectedVersion: number): Promise<number> {
    MenuTx.checkVersion(row, expectedVersion);
    if (row.status !== 'archived') throw new MenuDomainError('version_conflict');
    const position = await this.nextPosition(scope);
    await this.rows(sql`
      UPDATE ${tbl(scopeTable(scope))}
      SET status = 'active', position = ${position}, archived_at = NULL, version = version + 1,
          updated_at = now()
      WHERE id = ${row.id}::uuid
    `);
    return row.version + 1;
  }

  /**
   * Reorder (D-406): the list must name exactly the active siblings, each at its current version.
   * The siblings are locked in id order; positions become 0 … n−1 in one statement (the unique
   * constraints are checked at commit).
   */
  async reorder(
    scope: Scope,
    order: readonly { id: string; expectedVersion: number }[],
  ): Promise<void> {
    const table = tbl(scopeTable(scope));
    const siblings = await this.rows(sql<{ id: string; version: number }>`
      SELECT id, version FROM ${table}
      WHERE ${scopeWhere(scope)} AND status = 'active' ORDER BY id FOR UPDATE
    `);
    const current = new Map(siblings.map((s) => [s.id, s.version]));
    if (siblings.length !== order.length || !order.every((e) => current.has(e.id))) {
      throw new MenuDomainError('position_conflict');
    }
    for (const entry of order) {
      if (current.get(entry.id) !== entry.expectedVersion) {
        throw new MenuDomainError('version_conflict');
      }
    }
    await this.rows(sql`
      UPDATE ${table} AS t SET position = o.ord - 1, version = t.version + 1, updated_at = now()
      FROM unnest(${order.map((e) => e.id)}::uuid[]) WITH ORDINALITY AS o(id, ord)
      WHERE t.id = o.id
    `);
  }

  /** Increments a record's version (a text save changes its owning record, D-415). */
  async bump(table: LifecycleTable, id: string): Promise<number> {
    const row = await this.one(sql<{ version: number }>`
      UPDATE ${tbl(table)} SET version = version + 1, updated_at = now()
      WHERE id = ${id}::uuid RETURNING version
    `);
    if (row === undefined) throw new MenuDomainError('not_found');
    return row.version;
  }
}
