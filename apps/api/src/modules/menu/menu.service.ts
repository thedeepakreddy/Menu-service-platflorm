import { randomUUID } from 'node:crypto';

import { Inject, Injectable } from '@nestjs/common';
import {
  allergenCodeSchema,
  confirmAllergenRequestSchema,
  createCategoryRequestSchema,
  createItemRequestSchema,
  createMenuRequestSchema,
  createMenuSettingsRequestSchema,
  createModifierGroupRequestSchema,
  createModifierOptionRequestSchema,
  lifecycleRequestSchema,
  PUBLICATION_HISTORY_PAGE,
  publishRequestSchema,
  recordIdSchema,
  reorderRequestSchema,
  saveItemTextRequestSchema,
  saveNameTextRequestSchema,
  setAvailabilityRequestSchema,
  updateItemRequestSchema,
  updateMenuSettingsRequestSchema,
  updateModifierGroupRequestSchema,
  updateModifierOptionRequestSchema,
} from '@platform/contracts';
import type {
  AllergenCode,
  AllergenState,
  Availability,
  CurrencyCode,
  ItemText,
  MenuLocale,
  NameText,
  PricePresentation,
  PublicMenu,
  PublicationHistory,
  PublishResult,
} from '@platform/contracts';
import { sql } from 'kysely';
import type { z } from 'zod';

import { withReadRetry, withTenant } from '../../infrastructure/database/database.js';
import type { Db } from '../../infrastructure/database/database.js';
import { DATABASE } from '../../infrastructure/database/database.module.js';
import { TenancyService } from '../tenancy/index.js';
import { MENU_CAPS } from './menu-caps.js';
import { MenuDomainError, toMenuError } from './menu-errors.js';
import { MenuTx, TABLES } from './menu-transaction.js';
import type { ActivityEntry, LifecycleRow, Scope } from './menu-transaction.js';
import { evaluatePublication } from './publication-policy.js';
import type { PublicationEvaluation } from './publication-policy.js';
import { readPublicationState } from './publication-reader.js';
import type { PublicationState } from './publication-reader.js';
import { publicMenuFromBytes } from './publication-public.js';
import { PublicationUnchanged, publishLocked } from './publication-transaction.js';

/**
 * Who acts: the account from a verified owner session (never from a request body) and the
 * tenant named by the URL slug. Access comes only from an active membership of an active tenant,
 * re-checked inside every transaction (D-027; suspended and retired tenants: plan §2).
 */
export type MenuActor = { readonly accountId: string; readonly tenantSlug: string };

export type Versioned = { id: string; version: number };

type CategoryRow = LifecycleRow & { menu_id: string; parent_id: string | null };
type ItemRow = LifecycleRow & {
  category_id: string;
  media_ref: string | null;
  price_presentation: PricePresentation;
  price_minor: string | null;
  is_featured: boolean;
  is_new: boolean;
  is_seasonal: boolean;
};
type GroupRow = LifecycleRow & {
  item_id: string;
  required: boolean;
  min_select: number;
  max_select: number;
};
type OptionRow = LifecycleRow & { group_id: string };

import type {
  ItemView,
  Lifecycle,
  MenuSettingsView,
  MenuSummary,
  MenuTree,
  ModifierGroupView,
  TextRecord,
} from './menu-views.js';
export type {
  AllergenFact,
  CategoryView,
  ItemTextRecord,
  ItemView,
  MenuSettingsView,
  MenuSummary,
  MenuTree,
  ModifierGroupView,
  ModifierOptionView,
  TextRecord,
} from './menu-views.js';

const ALT_TEXT_MESSAGE = 'alt text is required with a media reference';

function parse<S extends z.ZodType>(schema: S, input: unknown): z.infer<S> {
  const result = schema.safeParse(input);
  if (!result.success) throw new MenuDomainError('invalid_request');
  return result.data;
}

/** Path identifiers: a malformed one is simply not found (nothing is revealed). */
function id(value: unknown): string {
  const result = recordIdSchema.safeParse(value);
  if (!result.success) throw new MenuDomainError('not_found');
  return result.data;
}

const categoriesScope = (c: { menu_id: string; parent_id: string | null }): Scope => ({
  kind: 'categories',
  menuId: c.menu_id,
  parentId: c.parent_id,
});

/** Big integers arrive from pg as strings; amounts here are within the safe-integer range. */
const num = (value: string | number | null): number | null =>
  value === null ? null : Number(value);

/**
 * The menu domain's operations (Phase 4, M4.3; D-401 – D-430; plan §4 – §6, §10d). Each public
 * method is one transaction through `withTenant()` as the restricted runtime role; see
 * `menu-transaction.ts` for the shared sequence and locking convention. No owner API here (M4.4).
 */
@Injectable()
export class MenuService {
  constructor(
    @Inject(DATABASE) private readonly db: Db,
    @Inject(TenancyService) private readonly tenancy: TenancyService,
  ) {}

  // ---------------------------------------------------------------------------------------------
  // Transaction plumbing
  // ---------------------------------------------------------------------------------------------

  private async tenantOf(actor: MenuActor) {
    if (!recordIdSchema.safeParse(actor.accountId).success) throw new MenuDomainError('not_found');
    const tenant = await this.tenancy.resolveActiveTenant(actor.tenantSlug);
    if (tenant === undefined) throw new MenuDomainError('not_found');
    return tenant;
  }

  /** One write: activity first (tenant lock), re-authorize, then `fn`; all or nothing. */
  private async write<T>(
    actor: MenuActor,
    activities: (tenantId: string) => ActivityEntry[],
    fn: (tx: MenuTx) => Promise<T>,
  ): Promise<T> {
    const tenant = await this.tenantOf(actor);
    try {
      return await withTenant(this.db, tenant.id, async (trx) => {
        const tx = new MenuTx(trx, actor.accountId);
        await tx.begin(activities(tenant.id));
        return fn(tx);
      });
    } catch (error) {
      throw toMenuError(error);
    }
  }

  private async read<T>(actor: MenuActor, fn: (tx: MenuTx) => Promise<T>): Promise<T> {
    const tenant = await this.tenantOf(actor);
    try {
      return await withTenant(this.db, tenant.id, async (trx) => {
        const tx = new MenuTx(trx, actor.accountId);
        await tx.requireReadCommitted();
        await tx.authorize();
        return fn(tx);
      });
    } catch (error) {
      throw toMenuError(error);
    }
  }

  private static one(action: ActivityEntry['action'], entityType: ActivityEntry['entityType']) {
    return (entityId: string) => () => [{ action, entityType, entityId }];
  }

  // ---------------------------------------------------------------------------------------------
  // Settings (D-423, D-425)
  // ---------------------------------------------------------------------------------------------

  async createSettings(actor: MenuActor, input: unknown): Promise<{ version: number }> {
    const body = parse(createMenuSettingsRequestSchema, input);
    return this.write(
      actor,
      (t) => [{ action: 'settings.created', entityType: 'menu_settings', entityId: t }],
      async (tx) => {
        await tx.rows(sql`
          INSERT INTO app.menu_settings (tenant_id, currency, source_locale)
          VALUES ((SELECT app.current_tenant_id()), ${body.currency}, ${body.sourceLocale})
        `);
        return { version: 1 };
      },
    );
  }

  /** The currency lock (D-423) and its concurrency are enforced by the 0008/0009 trigger. */
  async updateSettings(actor: MenuActor, input: unknown): Promise<{ version: number }> {
    const body = parse(updateMenuSettingsRequestSchema, input);
    return this.write(
      actor,
      (t) => [{ action: 'settings.updated', entityType: 'menu_settings', entityId: t }],
      async (tx) => {
        const current = await tx.one(sql<{ version: number }>`
          SELECT version FROM app.menu_settings FOR UPDATE
        `);
        if (current === undefined) throw new MenuDomainError('not_found');
        MenuTx.checkVersion(current, body.expectedVersion);
        await tx.rows(sql`
          UPDATE app.menu_settings
          SET currency = coalesce(${body.currency ?? null}, currency),
              source_locale = coalesce(${body.sourceLocale ?? null}, source_locale),
              version = version + 1, updated_at = now()
        `);
        return { version: current.version + 1 };
      },
    );
  }

  // ---------------------------------------------------------------------------------------------
  // Text records (D-413, D-425): one per (record, locale); the owning record's version guards it.
  // ---------------------------------------------------------------------------------------------

  private static async saveNameText(
    tx: MenuTx,
    table:
      | 'app.menu_texts'
      | 'app.category_texts'
      | 'app.modifier_group_texts'
      | 'app.modifier_option_texts',
    key: 'menu_id' | 'category_id' | 'group_id' | 'option_id',
    ownerId: string,
    text: NameText,
  ): Promise<void> {
    await tx.rows(sql`
      INSERT INTO ${sql.table(table)} AS x (tenant_id, ${sql.ref(key)}, locale, state, name)
      VALUES ((SELECT app.current_tenant_id()), ${ownerId}::uuid, ${text.locale}, ${text.state},
              ${text.name})
      ON CONFLICT (tenant_id, ${sql.ref(key)}, locale) DO UPDATE
      SET state = EXCLUDED.state, name = EXCLUDED.name, version = x.version + 1,
          updated_at = now()
    `);
  }

  private static async saveItemText(tx: MenuTx, itemId: string, text: ItemText): Promise<void> {
    await tx.rows(sql`
      INSERT INTO app.item_texts AS x
        (tenant_id, item_id, locale, state, name, short_description, description, alt_text)
      VALUES ((SELECT app.current_tenant_id()), ${itemId}::uuid, ${text.locale}, ${text.state},
              ${text.name}, ${text.shortDescription ?? null}, ${text.description ?? null},
              ${text.altText ?? null})
      ON CONFLICT (tenant_id, item_id, locale) DO UPDATE
      SET state = EXCLUDED.state, name = EXCLUDED.name,
          short_description = EXCLUDED.short_description, description = EXCLUDED.description,
          alt_text = EXCLUDED.alt_text, version = x.version + 1, updated_at = now()
    `);
  }

  /** G-410 / owner Q4: with a media reference, every text record of the item has alt text. */
  private static async assertAltTextComplete(tx: MenuTx, itemId: string): Promise<void> {
    const missing = await tx.one(sql<{ n: number }>`
      SELECT count(*)::int AS n FROM app.item_texts
      WHERE item_id = ${itemId}::uuid AND alt_text IS NULL
    `);
    if ((missing?.n ?? 0) > 0) throw new MenuDomainError('alt_text_required');
  }

  // ---------------------------------------------------------------------------------------------
  // Menus (D-403, D-406, D-414); scope: the tenant's menu list (advisory lock)
  // ---------------------------------------------------------------------------------------------

  async createMenu(actor: MenuActor, input: unknown): Promise<Versioned> {
    const body = parse(createMenuRequestSchema, input);
    const menuId = randomUUID();
    return this.write(actor, MenuService.one('menu.created', 'menu')(menuId), async (tx) => {
      await tx.lockMenuList();
      const scope: Scope = { kind: 'menus' };
      if ((await tx.countActive(scope)) >= MENU_CAPS.menusPerTenant) {
        throw new MenuDomainError('limit_reached');
      }
      await tx.rows(sql`
        INSERT INTO app.menus (tenant_id, id, position)
        VALUES ((SELECT app.current_tenant_id()), ${menuId}::uuid, ${await tx.nextPosition(scope)})
      `);
      await MenuService.saveNameText(tx, 'app.menu_texts', 'menu_id', menuId, body.text);
      return { id: menuId, version: 1 };
    });
  }

  async saveMenuText(actor: MenuActor, menu: unknown, input: unknown): Promise<Versioned> {
    const menuId = id(menu);
    const body = parse(saveNameTextRequestSchema, input);
    return this.write(actor, MenuService.one('menu.text_saved', 'menu')(menuId), async (tx) => {
      const row = await tx.lockOrNotFound<LifecycleRow>(TABLES.menus, menuId);
      MenuTx.checkVersion(row, body.expectedVersion);
      await MenuService.saveNameText(tx, 'app.menu_texts', 'menu_id', menuId, body.text);
      return { id: menuId, version: await tx.bump(TABLES.menus, menuId) };
    });
  }

  async archiveMenu(actor: MenuActor, menu: unknown, input: unknown): Promise<Versioned> {
    const menuId = id(menu);
    const body = parse(lifecycleRequestSchema, input);
    return this.write(actor, MenuService.one('menu.archived', 'menu')(menuId), async (tx) => {
      await tx.lockMenuList();
      const row = await tx.lockOrNotFound<LifecycleRow>(TABLES.menus, menuId);
      MenuTx.checkVersion(row, body.expectedVersion);
      if ((await tx.countActiveCategoriesInMenu(menuId)) > 0) {
        throw new MenuDomainError('active_children');
      }
      return {
        id: menuId,
        version: await tx.archive({ kind: 'menus' }, row, body.expectedVersion),
      };
    });
  }

  async restoreMenu(actor: MenuActor, menu: unknown, input: unknown): Promise<Versioned> {
    const menuId = id(menu);
    const body = parse(lifecycleRequestSchema, input);
    return this.write(actor, MenuService.one('menu.restored', 'menu')(menuId), async (tx) => {
      await tx.lockMenuList();
      const row = await tx.lockOrNotFound<LifecycleRow>(TABLES.menus, menuId);
      MenuTx.checkVersion(row, body.expectedVersion);
      if (
        row.status === 'archived' &&
        (await tx.countActive({ kind: 'menus' })) >= MENU_CAPS.menusPerTenant
      ) {
        throw new MenuDomainError('limit_reached');
      }
      return {
        id: menuId,
        version: await tx.restore({ kind: 'menus' }, row, body.expectedVersion),
      };
    });
  }

  async reorderMenus(actor: MenuActor, input: unknown): Promise<void> {
    const body = parse(reorderRequestSchema, input);
    await this.write(
      actor,
      (t) => [{ action: 'menus.reordered', entityType: 'menu_settings', entityId: t }],
      async (tx) => {
        await tx.lockMenuList();
        await tx.reorder({ kind: 'menus' }, body.order);
      },
    );
  }

  // ---------------------------------------------------------------------------------------------
  // Categories (D-404, D-406, D-414); locks: menu → top-level category → second-level category
  // ---------------------------------------------------------------------------------------------

  async createCategory(actor: MenuActor, menu: unknown, input: unknown): Promise<Versioned> {
    const menuId = id(menu);
    const body = parse(createCategoryRequestSchema, input);
    const categoryId = randomUUID();
    return this.write(
      actor,
      MenuService.one('category.created', 'category')(categoryId),
      async (tx) => {
        const parentMenu = await tx.lockOrNotFound<LifecycleRow>(TABLES.menus, menuId);
        if (parentMenu.status !== 'active') throw new MenuDomainError('archived_parent');
        const parentId = body.parentId ?? null;
        if (parentId !== null) {
          const parent = await tx.lockOrNotFound<CategoryRow>(TABLES.categories, parentId);
          if (parent.menu_id !== menuId) throw new MenuDomainError('not_found');
          if (parent.parent_id !== null) throw new MenuDomainError('category_depth_exceeded');
          if (parent.status !== 'active') throw new MenuDomainError('archived_parent');
        }
        if ((await tx.countActiveCategoriesInMenu(menuId)) >= MENU_CAPS.categoriesPerMenu) {
          throw new MenuDomainError('limit_reached');
        }
        const position = await tx.nextPosition({ kind: 'categories', menuId, parentId });
        await tx.rows(sql`
          INSERT INTO app.menu_categories (tenant_id, id, menu_id, parent_id, position)
          VALUES ((SELECT app.current_tenant_id()), ${categoryId}::uuid, ${menuId}::uuid,
                  ${parentId}::uuid, ${position})
        `);
        await MenuService.saveNameText(
          tx,
          'app.category_texts',
          'category_id',
          categoryId,
          body.text,
        );
        return { id: categoryId, version: 1 };
      },
    );
  }

  async saveCategoryText(actor: MenuActor, category: unknown, input: unknown): Promise<Versioned> {
    const categoryId = id(category);
    const body = parse(saveNameTextRequestSchema, input);
    return this.write(
      actor,
      MenuService.one('category.text_saved', 'category')(categoryId),
      async (tx) => {
        const row = await tx.lockOrNotFound<CategoryRow>(TABLES.categories, categoryId);
        MenuTx.checkVersion(row, body.expectedVersion);
        await MenuService.saveNameText(
          tx,
          'app.category_texts',
          'category_id',
          categoryId,
          body.text,
        );
        return { id: categoryId, version: await tx.bump(TABLES.categories, categoryId) };
      },
    );
  }

  /** Locks a category's ancestors top-down (its sibling scope's parent), then the category. */
  private static async lockCategoryWithParents(tx: MenuTx, categoryId: string) {
    const peek = await tx.peekOrNotFound<CategoryRow>(TABLES.categories, categoryId);
    const menu = await tx.lockOrNotFound<LifecycleRow>(TABLES.menus, peek.menu_id);
    const parent =
      peek.parent_id === null
        ? undefined
        : await tx.lockOrNotFound<CategoryRow>(TABLES.categories, peek.parent_id);
    const row = await tx.lockOrNotFound<CategoryRow>(TABLES.categories, categoryId);
    return { menu, parent, row };
  }

  async archiveCategory(actor: MenuActor, category: unknown, input: unknown): Promise<Versioned> {
    const categoryId = id(category);
    const body = parse(lifecycleRequestSchema, input);
    return this.write(
      actor,
      MenuService.one('category.archived', 'category')(categoryId),
      async (tx) => {
        const { row } = await MenuService.lockCategoryWithParents(tx, categoryId);
        MenuTx.checkVersion(row, body.expectedVersion);
        const children = await tx.one(sql<{ n: number }>`
          SELECT ((SELECT count(*) FROM app.menu_categories
                  WHERE parent_id = ${categoryId}::uuid AND status = 'active')
               + (SELECT count(*) FROM app.menu_items
                  WHERE category_id = ${categoryId}::uuid AND status = 'active'))::int AS n
        `);
        if ((children?.n ?? 0) > 0) throw new MenuDomainError('active_children');
        return {
          id: categoryId,
          version: await tx.archive(categoriesScope(row), row, body.expectedVersion),
        };
      },
    );
  }

  async restoreCategory(actor: MenuActor, category: unknown, input: unknown): Promise<Versioned> {
    const categoryId = id(category);
    const body = parse(lifecycleRequestSchema, input);
    return this.write(
      actor,
      MenuService.one('category.restored', 'category')(categoryId),
      async (tx) => {
        const { menu, parent, row } = await MenuService.lockCategoryWithParents(tx, categoryId);
        MenuTx.checkVersion(row, body.expectedVersion);
        if (row.status === 'archived') {
          if (menu.status !== 'active' || (parent !== undefined && parent.status !== 'active')) {
            throw new MenuDomainError('archived_parent');
          }
          if ((await tx.countActiveCategoriesInMenu(row.menu_id)) >= MENU_CAPS.categoriesPerMenu) {
            throw new MenuDomainError('limit_reached');
          }
        }
        return {
          id: categoryId,
          version: await tx.restore(categoriesScope(row), row, body.expectedVersion),
        };
      },
    );
  }

  /** Reorders the top-level categories of a menu (`parent` null) or a category's children. */
  async reorderCategories(
    actor: MenuActor,
    menu: unknown,
    parent: unknown,
    input: unknown,
  ): Promise<void> {
    const menuId = id(menu);
    const parentId = parent === null ? null : id(parent);
    const body = parse(reorderRequestSchema, input);
    await this.write(
      actor,
      () => [
        parentId === null
          ? { action: 'categories.reordered', entityType: 'menu', entityId: menuId }
          : { action: 'categories.reordered', entityType: 'category', entityId: parentId },
      ],
      async (tx) => {
        await tx.lockOrNotFound<LifecycleRow>(TABLES.menus, menuId);
        if (parentId !== null) {
          const p = await tx.lockOrNotFound<CategoryRow>(TABLES.categories, parentId);
          if (p.menu_id !== menuId) throw new MenuDomainError('not_found');
        }
        await tx.reorder({ kind: 'categories', menuId, parentId }, body.order);
      },
    );
  }

  // ---------------------------------------------------------------------------------------------
  // Items (D-405, D-407, D-409, D-411, D-412); locks: category (or both, sorted) → item
  // ---------------------------------------------------------------------------------------------

  async createItem(actor: MenuActor, category: unknown, input: unknown): Promise<Versioned> {
    const categoryId = id(category);
    const parsed = createItemRequestSchema.safeParse(input);
    if (!parsed.success) {
      const altOnly = parsed.error.issues.every((i) => i.message === ALT_TEXT_MESSAGE);
      throw new MenuDomainError(altOnly ? 'alt_text_required' : 'invalid_request');
    }
    const body = parsed.data;
    const itemId = randomUUID();
    return this.write(actor, MenuService.one('item.created', 'item')(itemId), async (tx) => {
      const parent = await tx.lockOrNotFound<CategoryRow>(TABLES.categories, categoryId);
      if (parent.status !== 'active') throw new MenuDomainError('archived_parent');
      const scope: Scope = { kind: 'items', categoryId };
      if ((await tx.countActive(scope)) >= MENU_CAPS.itemsPerCategory) {
        throw new MenuDomainError('limit_reached');
      }
      const amount = body.price.presentation === 'price_on_request' ? null : body.price.amountMinor;
      await tx.rows(sql`
        INSERT INTO app.menu_items (tenant_id, id, category_id, price_presentation, price_minor,
                                    availability, media_ref, is_featured, is_new, is_seasonal,
                                    position)
        VALUES ((SELECT app.current_tenant_id()), ${itemId}::uuid, ${categoryId}::uuid,
                ${body.price.presentation}, ${amount}, ${body.availability},
                ${body.mediaRef ?? null}, ${body.flags?.featured ?? false},
                ${body.flags?.new ?? false}, ${body.flags?.seasonal ?? false},
                ${await tx.nextPosition(scope)})
      `);
      await MenuService.saveItemText(tx, itemId, body.text);
      return { id: itemId, version: 1 };
    });
  }

  /**
   * Item fields (G-408). A category change moves an active item to the end of the target
   * category, which must be active and below its cap, and closes the gap it leaves. Setting a
   * media reference needs alt text on every text record of the item (owner Q4).
   */
  async updateItem(actor: MenuActor, item: unknown, input: unknown): Promise<Versioned> {
    const itemId = id(item);
    const body = parse(updateItemRequestSchema, input);
    return this.write(actor, MenuService.one('item.updated', 'item')(itemId), async (tx) => {
      const peek = await tx.peekOrNotFound<ItemRow>(TABLES.items, itemId);
      const targetId = body.categoryId ?? peek.category_id;
      const move = targetId !== peek.category_id;
      let target: CategoryRow | undefined;
      if (move) {
        // Both categories, top-level first, then by id (the global lock order).
        const info = await tx.rows(sql<{ id: string; root: boolean }>`
          SELECT id, parent_id IS NULL AS root FROM app.menu_categories
          WHERE id = ANY (${[peek.category_id, targetId]}::uuid[])
        `);
        if (info.length !== 2) throw new MenuDomainError('not_found');
        info.sort((a, b) => Number(b.root) - Number(a.root) || (a.id < b.id ? -1 : 1));
        for (const c of info) {
          const locked = await tx.lockOrNotFound<CategoryRow>(TABLES.categories, c.id);
          if (c.id === targetId) target = locked;
        }
      }
      const row = await tx.lockOrNotFound<ItemRow>(TABLES.items, itemId);
      MenuTx.checkVersion(row, body.expectedVersion);
      if (row.category_id !== peek.category_id) throw new MenuDomainError('version_conflict');

      const mediaRef = body.mediaRef === undefined ? row.media_ref : body.mediaRef;
      if (mediaRef !== null && body.mediaRef !== undefined) {
        await MenuService.assertAltTextComplete(tx, itemId);
      }
      let position = row.position;
      if (move && target !== undefined && row.status === 'active') {
        if (target.status !== 'active') throw new MenuDomainError('archived_parent');
        const scope: Scope = { kind: 'items', categoryId: targetId };
        if ((await tx.countActive(scope)) >= MENU_CAPS.itemsPerCategory) {
          throw new MenuDomainError('limit_reached');
        }
        position = await tx.nextPosition(scope);
      }
      const presentation = body.price?.presentation ?? row.price_presentation;
      const amount =
        body.price === undefined
          ? num(row.price_minor)
          : body.price.presentation === 'price_on_request'
            ? null
            : body.price.amountMinor;
      const flags = body.flags ?? {
        featured: row.is_featured,
        new: row.is_new,
        seasonal: row.is_seasonal,
      };
      await tx.rows(sql`
        UPDATE app.menu_items SET
          category_id = ${targetId}::uuid, position = ${position},
          price_presentation = ${presentation}, price_minor = ${amount}::bigint,
          media_ref = ${mediaRef}, is_featured = ${flags.featured}, is_new = ${flags.new},
          is_seasonal = ${flags.seasonal}, version = version + 1, updated_at = now()
        WHERE id = ${itemId}::uuid
      `);
      if (move && row.status === 'active' && row.position !== null) {
        await tx.rows(sql`
          UPDATE app.menu_items SET position = position - 1, version = version + 1,
                                    updated_at = now()
          WHERE category_id = ${peek.category_id}::uuid AND status = 'active'
            AND position > ${row.position}
        `);
      }
      return { id: itemId, version: row.version + 1 };
    });
  }

  async setItemAvailability(actor: MenuActor, item: unknown, input: unknown): Promise<Versioned> {
    const itemId = id(item);
    const body = parse(setAvailabilityRequestSchema, input);
    return this.write(
      actor,
      MenuService.one('item.availability_set', 'item')(itemId),
      async (tx) => {
        const row = await tx.lockOrNotFound<ItemRow>(TABLES.items, itemId);
        MenuTx.checkVersion(row, body.expectedVersion);
        await tx.rows(sql`
          UPDATE app.menu_items SET availability = ${body.availability},
                                    version = version + 1, updated_at = now()
          WHERE id = ${itemId}::uuid
        `);
        return { id: itemId, version: row.version + 1 };
      },
    );
  }

  async saveItemText(actor: MenuActor, item: unknown, input: unknown): Promise<Versioned> {
    const itemId = id(item);
    const body = parse(saveItemTextRequestSchema, input);
    return this.write(actor, MenuService.one('item.text_saved', 'item')(itemId), async (tx) => {
      const row = await tx.lockOrNotFound<ItemRow>(TABLES.items, itemId);
      MenuTx.checkVersion(row, body.expectedVersion);
      // Owner Q4: while media is attached, no text record may lack alt text (saving a text
      // without it, or clearing it, is refused).
      if (row.media_ref !== null && body.text.altText === undefined) {
        throw new MenuDomainError('alt_text_required');
      }
      await MenuService.saveItemText(tx, itemId, body.text);
      return { id: itemId, version: await tx.bump(TABLES.items, itemId) };
    });
  }

  private static async lockItemWithCategory(tx: MenuTx, itemId: string) {
    const peek = await tx.peekOrNotFound<ItemRow>(TABLES.items, itemId);
    const category = await tx.lockOrNotFound<CategoryRow>(TABLES.categories, peek.category_id);
    const row = await tx.lockOrNotFound<ItemRow>(TABLES.items, itemId);
    if (row.category_id !== category.id) throw new MenuDomainError('version_conflict');
    return { category, row };
  }

  async archiveItem(actor: MenuActor, item: unknown, input: unknown): Promise<Versioned> {
    const itemId = id(item);
    const body = parse(lifecycleRequestSchema, input);
    return this.write(actor, MenuService.one('item.archived', 'item')(itemId), async (tx) => {
      const { row } = await MenuService.lockItemWithCategory(tx, itemId);
      MenuTx.checkVersion(row, body.expectedVersion);
      if ((await tx.countActive({ kind: 'groups', itemId })) > 0) {
        throw new MenuDomainError('active_children');
      }
      const scope: Scope = { kind: 'items', categoryId: row.category_id };
      return { id: itemId, version: await tx.archive(scope, row, body.expectedVersion) };
    });
  }

  async restoreItem(actor: MenuActor, item: unknown, input: unknown): Promise<Versioned> {
    const itemId = id(item);
    const body = parse(lifecycleRequestSchema, input);
    return this.write(actor, MenuService.one('item.restored', 'item')(itemId), async (tx) => {
      const { category, row } = await MenuService.lockItemWithCategory(tx, itemId);
      MenuTx.checkVersion(row, body.expectedVersion);
      const scope: Scope = { kind: 'items', categoryId: row.category_id };
      if (row.status === 'archived') {
        if (category.status !== 'active') throw new MenuDomainError('archived_parent');
        if ((await tx.countActive(scope)) >= MENU_CAPS.itemsPerCategory) {
          throw new MenuDomainError('limit_reached');
        }
        // Owner Q4: restore revalidates the media and alt-text rule.
        if (row.media_ref !== null) await MenuService.assertAltTextComplete(tx, itemId);
      }
      return { id: itemId, version: await tx.restore(scope, row, body.expectedVersion) };
    });
  }

  async reorderItems(actor: MenuActor, category: unknown, input: unknown): Promise<void> {
    const categoryId = id(category);
    const body = parse(reorderRequestSchema, input);
    await this.write(
      actor,
      MenuService.one('items.reordered', 'category')(categoryId),
      async (tx) => {
        await tx.lockOrNotFound<CategoryRow>(TABLES.categories, categoryId);
        await tx.reorder({ kind: 'items', categoryId }, body.order);
      },
    );
  }

  // ---------------------------------------------------------------------------------------------
  // Modifier groups and options (D-408, D-424); locks: item → group → option
  // ---------------------------------------------------------------------------------------------

  /** A group with its first options, in one transaction (G-408); one activity record each. */
  async createModifierGroup(
    actor: MenuActor,
    item: unknown,
    input: unknown,
  ): Promise<Versioned & { options: string[] }> {
    const itemId = id(item);
    const parsed = createModifierGroupRequestSchema.safeParse(input);
    if (!parsed.success) {
      // Selection rules are reported as such; any other shape problem is a bad request.
      const selection = parsed.error.issues.every(
        (i) => i.code === 'custom' && /select|options/.test(i.message),
      );
      throw new MenuDomainError(selection ? 'invalid_selection_rules' : 'invalid_request');
    }
    const body = parsed.data;
    const groupId = randomUUID();
    const optionIds = body.options.map(() => randomUUID());
    return this.write(
      actor,
      () => [
        { action: 'modifier_group.created', entityType: 'modifier_group', entityId: groupId },
        ...optionIds.map((o) => ({
          action: 'modifier_option.created' as const,
          entityType: 'modifier_option' as const,
          entityId: o,
        })),
      ],
      async (tx) => {
        const parent = await tx.lockOrNotFound<ItemRow>(TABLES.items, itemId);
        if (parent.status !== 'active') throw new MenuDomainError('archived_parent');
        const scope: Scope = { kind: 'groups', itemId };
        if ((await tx.countActive(scope)) >= MENU_CAPS.groupsPerItem) {
          throw new MenuDomainError('limit_reached');
        }
        await tx.rows(sql`
          INSERT INTO app.modifier_groups (tenant_id, id, item_id, required, min_select,
                                           max_select, position)
          VALUES ((SELECT app.current_tenant_id()), ${groupId}::uuid, ${itemId}::uuid,
                  ${body.required}, ${body.minSelect}, ${body.maxSelect},
                  ${await tx.nextPosition(scope)})
        `);
        await MenuService.saveNameText(
          tx,
          'app.modifier_group_texts',
          'group_id',
          groupId,
          body.text,
        );
        for (const [index, option] of body.options.entries()) {
          const optionId = optionIds[index] as string;
          await tx.rows(sql`
            INSERT INTO app.modifier_options (tenant_id, id, group_id, price_delta_minor,
                                              availability, position)
            VALUES ((SELECT app.current_tenant_id()), ${optionId}::uuid, ${groupId}::uuid,
                    ${option.priceDeltaMinor}, ${option.availability}, ${index})
          `);
          await MenuService.saveNameText(
            tx,
            'app.modifier_option_texts',
            'option_id',
            optionId,
            option.text,
          );
        }
        return { id: groupId, version: 1, options: optionIds };
      },
    );
  }

  /** Selection rules (plan §5) and, for an active group, max_select ≤ its active options. */
  async updateModifierGroup(actor: MenuActor, group: unknown, input: unknown): Promise<Versioned> {
    const groupId = id(group);
    const parsed = updateModifierGroupRequestSchema.safeParse(input);
    if (!parsed.success) {
      const selection = parsed.error.issues.every(
        (i) => i.code === 'custom' && /select/.test(i.message),
      );
      throw new MenuDomainError(selection ? 'invalid_selection_rules' : 'invalid_request');
    }
    const body = parsed.data;
    return this.write(
      actor,
      MenuService.one('modifier_group.updated', 'modifier_group')(groupId),
      async (tx) => {
        const row = await tx.lockOrNotFound<GroupRow>(TABLES.groups, groupId);
        MenuTx.checkVersion(row, body.expectedVersion);
        const required = body.required ?? row.required;
        const min = body.minSelect ?? row.min_select;
        const max = body.maxSelect ?? row.max_select;
        if (min > max || (required && min < 1)) {
          throw new MenuDomainError('invalid_selection_rules');
        }
        if (row.status === 'active' && max > (await tx.countActive({ kind: 'options', groupId }))) {
          throw new MenuDomainError('invalid_selection_rules');
        }
        await tx.rows(sql`
          UPDATE app.modifier_groups SET required = ${required}, min_select = ${min},
                 max_select = ${max}, version = version + 1, updated_at = now()
          WHERE id = ${groupId}::uuid
        `);
        return { id: groupId, version: row.version + 1 };
      },
    );
  }

  async saveModifierGroupText(
    actor: MenuActor,
    group: unknown,
    input: unknown,
  ): Promise<Versioned> {
    const groupId = id(group);
    const body = parse(saveNameTextRequestSchema, input);
    return this.write(
      actor,
      MenuService.one('modifier_group.text_saved', 'modifier_group')(groupId),
      async (tx) => {
        const row = await tx.lockOrNotFound<GroupRow>(TABLES.groups, groupId);
        MenuTx.checkVersion(row, body.expectedVersion);
        await MenuService.saveNameText(
          tx,
          'app.modifier_group_texts',
          'group_id',
          groupId,
          body.text,
        );
        return { id: groupId, version: await tx.bump(TABLES.groups, groupId) };
      },
    );
  }

  private static async lockGroupWithItem(tx: MenuTx, groupId: string) {
    const peek = await tx.peekOrNotFound<GroupRow>(TABLES.groups, groupId);
    const item = await tx.lockOrNotFound<ItemRow>(TABLES.items, peek.item_id);
    const row = await tx.lockOrNotFound<GroupRow>(TABLES.groups, groupId);
    return { item, row };
  }

  async archiveModifierGroup(actor: MenuActor, group: unknown, input: unknown): Promise<Versioned> {
    const groupId = id(group);
    const body = parse(lifecycleRequestSchema, input);
    return this.write(
      actor,
      MenuService.one('modifier_group.archived', 'modifier_group')(groupId),
      async (tx) => {
        const { row } = await MenuService.lockGroupWithItem(tx, groupId);
        MenuTx.checkVersion(row, body.expectedVersion);
        if ((await tx.countActive({ kind: 'options', groupId })) > 0) {
          throw new MenuDomainError('active_children');
        }
        const scope: Scope = { kind: 'groups', itemId: row.item_id };
        return { id: groupId, version: await tx.archive(scope, row, body.expectedVersion) };
      },
    );
  }

  async restoreModifierGroup(actor: MenuActor, group: unknown, input: unknown): Promise<Versioned> {
    const groupId = id(group);
    const body = parse(lifecycleRequestSchema, input);
    return this.write(
      actor,
      MenuService.one('modifier_group.restored', 'modifier_group')(groupId),
      async (tx) => {
        const { item, row } = await MenuService.lockGroupWithItem(tx, groupId);
        MenuTx.checkVersion(row, body.expectedVersion);
        const scope: Scope = { kind: 'groups', itemId: row.item_id };
        if (row.status === 'archived') {
          if (item.status !== 'active') throw new MenuDomainError('archived_parent');
          if ((await tx.countActive(scope)) >= MENU_CAPS.groupsPerItem) {
            throw new MenuDomainError('limit_reached');
          }
          if (row.max_select > (await tx.countActive({ kind: 'options', groupId }))) {
            throw new MenuDomainError('invalid_selection_rules');
          }
        }
        return { id: groupId, version: await tx.restore(scope, row, body.expectedVersion) };
      },
    );
  }

  async reorderModifierGroups(actor: MenuActor, item: unknown, input: unknown): Promise<void> {
    const itemId = id(item);
    const body = parse(reorderRequestSchema, input);
    await this.write(
      actor,
      MenuService.one('modifier_groups.reordered', 'item')(itemId),
      async (tx) => {
        await tx.lockOrNotFound<ItemRow>(TABLES.items, itemId);
        await tx.reorder({ kind: 'groups', itemId }, body.order);
      },
    );
  }

  async createModifierOption(actor: MenuActor, group: unknown, input: unknown): Promise<Versioned> {
    const groupId = id(group);
    const body = parse(createModifierOptionRequestSchema, input);
    const optionId = randomUUID();
    return this.write(
      actor,
      MenuService.one('modifier_option.created', 'modifier_option')(optionId),
      async (tx) => {
        const parent = await tx.lockOrNotFound<GroupRow>(TABLES.groups, groupId);
        if (parent.status !== 'active') throw new MenuDomainError('archived_parent');
        const scope: Scope = { kind: 'options', groupId };
        if ((await tx.countActive(scope)) >= MENU_CAPS.optionsPerGroup) {
          throw new MenuDomainError('limit_reached');
        }
        await tx.rows(sql`
          INSERT INTO app.modifier_options (tenant_id, id, group_id, price_delta_minor,
                                            availability, position)
          VALUES ((SELECT app.current_tenant_id()), ${optionId}::uuid, ${groupId}::uuid,
                  ${body.priceDeltaMinor}, ${body.availability}, ${await tx.nextPosition(scope)})
        `);
        await MenuService.saveNameText(
          tx,
          'app.modifier_option_texts',
          'option_id',
          optionId,
          body.text,
        );
        return { id: optionId, version: 1 };
      },
    );
  }

  async updateModifierOption(
    actor: MenuActor,
    option: unknown,
    input: unknown,
  ): Promise<Versioned> {
    const optionId = id(option);
    const body = parse(updateModifierOptionRequestSchema, input);
    return this.write(
      actor,
      MenuService.one('modifier_option.updated', 'modifier_option')(optionId),
      async (tx) => {
        const row = await tx.lockOrNotFound<
          OptionRow & { price_delta_minor: string; availability: Availability }
        >(TABLES.options, optionId);
        MenuTx.checkVersion(row, body.expectedVersion);
        await tx.rows(sql`
          UPDATE app.modifier_options
          SET price_delta_minor = ${body.priceDeltaMinor ?? Number(row.price_delta_minor)},
              availability = ${body.availability ?? row.availability},
              version = version + 1, updated_at = now()
          WHERE id = ${optionId}::uuid
        `);
        return { id: optionId, version: row.version + 1 };
      },
    );
  }

  async saveModifierOptionText(
    actor: MenuActor,
    option: unknown,
    input: unknown,
  ): Promise<Versioned> {
    const optionId = id(option);
    const body = parse(saveNameTextRequestSchema, input);
    return this.write(
      actor,
      MenuService.one('modifier_option.text_saved', 'modifier_option')(optionId),
      async (tx) => {
        const row = await tx.lockOrNotFound<OptionRow>(TABLES.options, optionId);
        MenuTx.checkVersion(row, body.expectedVersion);
        await MenuService.saveNameText(
          tx,
          'app.modifier_option_texts',
          'option_id',
          optionId,
          body.text,
        );
        return { id: optionId, version: await tx.bump(TABLES.options, optionId) };
      },
    );
  }

  private static async lockOptionWithGroup(tx: MenuTx, optionId: string) {
    const peek = await tx.peekOrNotFound<OptionRow>(TABLES.options, optionId);
    const group = await tx.lockOrNotFound<GroupRow>(TABLES.groups, peek.group_id);
    const row = await tx.lockOrNotFound<OptionRow>(TABLES.options, optionId);
    return { group, row };
  }

  /** max_select must stay within the active options of an active group (G-410). */
  async archiveModifierOption(
    actor: MenuActor,
    option: unknown,
    input: unknown,
  ): Promise<Versioned> {
    const optionId = id(option);
    const body = parse(lifecycleRequestSchema, input);
    return this.write(
      actor,
      MenuService.one('modifier_option.archived', 'modifier_option')(optionId),
      async (tx) => {
        const { group, row } = await MenuService.lockOptionWithGroup(tx, optionId);
        MenuTx.checkVersion(row, body.expectedVersion);
        const scope: Scope = { kind: 'options', groupId: row.group_id };
        if (
          row.status === 'active' &&
          group.status === 'active' &&
          (await tx.countActive(scope)) - 1 < group.max_select
        ) {
          throw new MenuDomainError('invalid_selection_rules');
        }
        return { id: optionId, version: await tx.archive(scope, row, body.expectedVersion) };
      },
    );
  }

  async restoreModifierOption(
    actor: MenuActor,
    option: unknown,
    input: unknown,
  ): Promise<Versioned> {
    const optionId = id(option);
    const body = parse(lifecycleRequestSchema, input);
    return this.write(
      actor,
      MenuService.one('modifier_option.restored', 'modifier_option')(optionId),
      async (tx) => {
        const { group, row } = await MenuService.lockOptionWithGroup(tx, optionId);
        MenuTx.checkVersion(row, body.expectedVersion);
        const scope: Scope = { kind: 'options', groupId: row.group_id };
        if (row.status === 'archived') {
          if (group.status !== 'active') throw new MenuDomainError('archived_parent');
          if ((await tx.countActive(scope)) >= MENU_CAPS.optionsPerGroup) {
            throw new MenuDomainError('limit_reached');
          }
        }
        return { id: optionId, version: await tx.restore(scope, row, body.expectedVersion) };
      },
    );
  }

  async reorderModifierOptions(actor: MenuActor, group: unknown, input: unknown): Promise<void> {
    const groupId = id(group);
    const body = parse(reorderRequestSchema, input);
    await this.write(
      actor,
      MenuService.one('modifier_options.reordered', 'modifier_group')(groupId),
      async (tx) => {
        await tx.lockOrNotFound<GroupRow>(TABLES.groups, groupId);
        await tx.reorder({ kind: 'options', groupId }, body.order);
      },
    );
  }

  // ---------------------------------------------------------------------------------------------
  // Allergens (D-410, D-426): the confirmer is the session's account; the database sets the time
  // and writes the history row (0008 triggers). The service never writes history itself.
  // ---------------------------------------------------------------------------------------------

  async confirmAllergen(
    actor: MenuActor,
    item: unknown,
    allergen: unknown,
    input: unknown,
  ): Promise<{ version: number }> {
    const itemId = id(item);
    const code = parse(allergenCodeSchema, allergen);
    const body = parse(confirmAllergenRequestSchema, input);
    return this.write(actor, MenuService.one('allergen.confirmed', 'item')(itemId), async (tx) => {
      await tx.lockOrNotFound<ItemRow>(TABLES.items, itemId);
      const fact = await tx.one(sql<{ version: number }>`
          SELECT version FROM app.item_allergens
          WHERE item_id = ${itemId}::uuid AND allergen = ${code} FOR UPDATE
        `);
      if (body.expectedVersion === null) {
        if (fact !== undefined) throw new MenuDomainError('version_conflict');
        await tx.rows(sql`
            INSERT INTO app.item_allergens (tenant_id, item_id, allergen, state, confirmed_by)
            VALUES ((SELECT app.current_tenant_id()), ${itemId}::uuid, ${code}, ${body.state},
                    ${tx.accountId}::uuid)
          `);
        return { version: 1 };
      }
      if (fact === undefined) throw new MenuDomainError('version_conflict');
      MenuTx.checkVersion(fact, body.expectedVersion);
      await tx.rows(sql`
          UPDATE app.item_allergens SET state = ${body.state}, confirmed_by = ${tx.accountId}::uuid,
                                        version = version + 1
          WHERE item_id = ${itemId}::uuid AND allergen = ${code}
        `);
      return { version: fact.version + 1 };
    });
  }

  // ---------------------------------------------------------------------------------------------
  // Reads (tenant-scoped, for the owner API of M4.4; no public read path, D-402)
  // ---------------------------------------------------------------------------------------------

  // ---------------------------------------------------------------------------------------------
  // Publication validation (Phase 8a.2.2; P-3, P-8, P-11). Read only: no lock, no write, no route.
  // ---------------------------------------------------------------------------------------------

  /**
   * Validates the tenant's current state for publication: the coherent single-statement read
   * (`publication-reader.ts`) evaluated by the 8a.1 policy. Same authorization as every menu
   * read (active member of an active tenant, re-checked in the transaction).
   */
  async validatePublication(actor: MenuActor): Promise<PublicationEvaluation['validation']> {
    return (await this.evaluatePublicationState(actor)).evaluation.validation;
  }

  /** The coherent state and its evaluation, for validation and (8a.2.3) publishing. */
  async evaluatePublicationState(
    actor: MenuActor,
  ): Promise<{ state: PublicationState; evaluation: PublicationEvaluation }> {
    return this.read(actor, async (tx) => {
      const state = await readPublicationState(tx.trx);
      return { state, evaluation: evaluatePublication(state.input) };
    });
  }

  /**
   * Publishes the tenant's current state (8a.2.3): one atomic transaction, see
   * `publication-transaction.ts` for the order. `input` is the publish request contract (the
   * fingerprint the owner validated); nothing else is taken from the caller. Refusals:
   * `fingerprint_stale`, `publication_blocked` (PublicationRefusedError); an unknown or
   * unauthorized actor is not found. Publishing the active state creates nothing (P-12).
   */
  async publish(actor: MenuActor, input: unknown): Promise<PublishResult> {
    const { fingerprint } = parse(publishRequestSchema, input);
    const tenant = await this.tenantOf(actor);
    const publicationId = randomUUID();
    try {
      const created = await withTenant(this.db, tenant.id, async (trx) => {
        const tx = new MenuTx(trx, actor.accountId);
        await tx.beginWithLock(
          [{ action: 'menu.published', entityType: 'publication', entityId: publicationId }],
          () => tx.lockPublications(),
        );
        return publishLocked(tx, publicationId, fingerprint);
      });
      return { ...created, created: true };
    } catch (error) {
      if (error instanceof PublicationUnchanged) return { ...error.active, created: false };
      throw toMenuError(error);
    }
  }

  /**
   * Read-only publication history (P-2; 8a.3, D-048): newest first, one page of at most
   * PUBLICATION_HISTORY_PAGE summaries, optionally before a sequence. No snapshot bytes, actor
   * or provenance; same authorization as every menu read.
   */
  async publicationHistory(actor: MenuActor, before?: number): Promise<PublicationHistory> {
    return this.read(actor, async (tx) => {
      const rows = await tx.rows(sql<{
        sequence: number;
        fingerprint: string;
        schema_version: number;
        published_at: Date;
        active_items: number;
        serialized_bytes: number;
      }>`
        SELECT sequence, fingerprint, schema_version, published_at, active_items, serialized_bytes
        FROM app.menu_publications
        WHERE ${before === undefined ? sql`true` : sql`sequence < ${before}`}
        ORDER BY sequence DESC LIMIT ${PUBLICATION_HISTORY_PAGE + 1}
      `);
      const page = rows.slice(0, PUBLICATION_HISTORY_PAGE);
      return {
        publications: page.map((r) => ({
          sequence: r.sequence,
          fingerprint: r.fingerprint,
          schemaVersion: r.schema_version,
          publishedAt: r.published_at.toISOString(),
          activeItems: r.active_items,
          serializedBytes: r.serialized_bytes,
        })),
        nextBefore: rows.length > PUBLICATION_HISTORY_PAGE ? (page.at(-1)?.sequence ?? null) : null,
      };
    });
  }

  /**
   * Public delivery (P-13 – P-15; 8a.3): the active publication of an active tenant, projected
   * without allergen facts (G-401). Undefined for an unknown, malformed, suspended, retired or
   * never-published tenant alike (one 404). No actor; the restricted runtime role reads only
   * `app.menu_publications` of that tenant, in one statement that also re-checks the tenant is
   * active. The draft is never read.
   */
  async publicMenu(slug: string): Promise<PublicMenu | undefined> {
    const tenant = await this.tenancy.resolveActiveTenant(slug);
    if (tenant === undefined) return undefined;
    // An idempotent read: retried once if a pooled connection was just lost (audit B-01), like
    // the public tenant resolution (post-8a review R-1).
    const row = await withReadRetry(() =>
      withTenant(
        this.db,
        tenant.id,
        async (trx) =>
          (
            await sql<{ snapshot: Buffer }>`
          SELECT p.snapshot FROM app.menu_publications p
          WHERE EXISTS (SELECT 1 FROM app.tenants t
                        WHERE t.id = (SELECT app.current_tenant_id()) AND t.status = 'active')
          ORDER BY p.sequence DESC LIMIT 1
        `.execute(trx)
          ).rows[0],
      ),
    );
    return row === undefined ? undefined : publicMenuFromBytes(row.snapshot);
  }

  async getSettings(actor: MenuActor): Promise<MenuSettingsView | undefined> {
    return this.read(actor, async (tx) => {
      const row = await tx.one(sql<{
        currency: CurrencyCode;
        source_locale: MenuLocale;
        version: number;
      }>`
        SELECT currency, source_locale, version FROM app.menu_settings
      `);
      return row === undefined
        ? undefined
        : { currency: row.currency, sourceLocale: row.source_locale, version: row.version };
    });
  }

  async listMenus(actor: MenuActor): Promise<MenuSummary[]> {
    return this.read(actor, async (tx) => {
      const menus = await tx.rows(sql<Lifecycle>`
        SELECT id, status, position, version FROM app.menus ${ORDER}
      `);
      const texts = await textsBy(
        tx,
        sql`SELECT menu_id AS owner, locale, state, name, version
                                          FROM app.menu_texts`,
      );
      return menus.map((m) => ({ ...pick(m), texts: texts.get(m.id) ?? [] }));
    });
  }

  async getMenuTree(actor: MenuActor, menu: unknown): Promise<MenuTree> {
    const menuId = id(menu);
    return this.read(actor, async (tx) => {
      const m = await tx.one(sql<Lifecycle>`
        SELECT id, status, position, version FROM app.menus WHERE id = ${menuId}::uuid
      `);
      if (m === undefined) throw new MenuDomainError('not_found');
      const categories = await tx.rows(sql<Lifecycle & { parent_id: string | null }>`
        SELECT id, parent_id, status, position, version FROM app.menu_categories
        WHERE menu_id = ${menuId}::uuid ${ORDER}
      `);
      const categoryIds = categories.map((c) => c.id);
      const items = await tx.rows(sql<
        Lifecycle & {
          category_id: string;
          price_presentation: PricePresentation;
          price_minor: string | null;
          availability: Availability;
          media_ref: string | null;
          is_featured: boolean;
          is_new: boolean;
          is_seasonal: boolean;
        }
      >`
        SELECT id, category_id, status, position, version, price_presentation, price_minor,
               availability, media_ref, is_featured, is_new, is_seasonal
        FROM app.menu_items WHERE category_id = ANY (${categoryIds}::uuid[]) ${ORDER}
      `);
      const itemIds = items.map((i) => i.id);
      const groups = await tx.rows(sql<
        Lifecycle & { item_id: string; required: boolean; min_select: number; max_select: number }
      >`
        SELECT id, item_id, status, position, version, required, min_select, max_select
        FROM app.modifier_groups WHERE item_id = ANY (${itemIds}::uuid[]) ${ORDER}
      `);
      const groupIds = groups.map((g) => g.id);
      const options = await tx.rows(sql<
        Lifecycle & { group_id: string; price_delta_minor: string; availability: Availability }
      >`
        SELECT id, group_id, status, position, version, price_delta_minor, availability
        FROM app.modifier_options WHERE group_id = ANY (${groupIds}::uuid[]) ${ORDER}
      `);
      const menuTexts = await textsBy(
        tx,
        sql`SELECT menu_id AS owner, locale, state, name, version
        FROM app.menu_texts WHERE menu_id = ${menuId}::uuid`,
      );
      const categoryTexts = await textsBy(
        tx,
        sql`SELECT category_id AS owner, locale, state, name,
        version FROM app.category_texts WHERE category_id = ANY (${categoryIds}::uuid[])`,
      );
      const groupTexts = await textsBy(
        tx,
        sql`SELECT group_id AS owner, locale, state, name,
        version FROM app.modifier_group_texts WHERE group_id = ANY (${groupIds}::uuid[])`,
      );
      const optionTexts = await textsBy(
        tx,
        sql`SELECT option_id AS owner, locale, state, name,
        version FROM app.modifier_option_texts
        WHERE option_id = ANY (${options.map((o) => o.id)}::uuid[])`,
      );
      const itemTexts = groupBy(
        await tx.rows(sql<{
          owner: string;
          locale: MenuLocale;
          state: 'draft' | 'reviewed';
          name: string;
          version: number;
          short_description: string | null;
          description: string | null;
          alt_text: string | null;
        }>`
          SELECT item_id AS owner, locale, state, name, version, short_description, description,
                 alt_text
          FROM app.item_texts WHERE item_id = ANY (${itemIds}::uuid[]) ORDER BY locale
        `),
        (t) => ({
          locale: t.locale,
          state: t.state,
          name: t.name,
          version: t.version,
          shortDescription: t.short_description,
          description: t.description,
          altText: t.alt_text,
        }),
      );
      const allergens = groupBy(
        await tx.rows(sql<{
          owner: string;
          allergen: AllergenCode;
          state: AllergenState;
          confirmed_by: string;
          confirmed_at: Date;
          version: number;
        }>`
          SELECT item_id AS owner, allergen, state, confirmed_by, confirmed_at, version
          FROM app.item_allergens WHERE item_id = ANY (${itemIds}::uuid[]) ORDER BY allergen
        `),
        (a) => ({
          allergen: a.allergen,
          state: a.state,
          confirmedBy: a.confirmed_by,
          confirmedAt: a.confirmed_at,
          version: a.version,
        }),
      );
      const groupViews = groupBy(
        groups.map((g) => ({ ...g, owner: g.item_id })),
        (g): ModifierGroupView => ({
          ...pick(g),
          required: g.required,
          minSelect: g.min_select,
          maxSelect: g.max_select,
          texts: groupTexts.get(g.id) ?? [],
          options: options
            .filter((o) => o.group_id === g.id)
            .map((o) => ({
              ...pick(o),
              priceDeltaMinor: Number(o.price_delta_minor),
              availability: o.availability,
              texts: optionTexts.get(o.id) ?? [],
            })),
        }),
      );
      const itemViews = groupBy(
        items.map((i) => ({ ...i, owner: i.category_id })),
        (i): ItemView => ({
          ...pick(i),
          categoryId: i.category_id,
          pricePresentation: i.price_presentation,
          priceMinor: num(i.price_minor),
          availability: i.availability,
          mediaRef: i.media_ref,
          flags: { featured: i.is_featured, new: i.is_new, seasonal: i.is_seasonal },
          texts: itemTexts.get(i.id) ?? [],
          allergens: allergens.get(i.id) ?? [],
          modifierGroups: groupViews.get(i.id) ?? [],
        }),
      );
      return {
        ...pick(m),
        texts: menuTexts.get(menuId) ?? [],
        categories: categories.map((c) => ({
          ...pick(c),
          parentId: c.parent_id,
          texts: categoryTexts.get(c.id) ?? [],
          items: itemViews.get(c.id) ?? [],
        })),
      };
    });
  }
}

/** Active records by position, then archived ones by creation (deterministic, plan §3). */
const ORDER = sql`ORDER BY status = 'archived', position, created_at, id`;

const pick = (r: Lifecycle): Lifecycle => ({
  id: r.id,
  status: r.status,
  position: r.position,
  version: r.version,
});

function groupBy<R extends { owner: string }, V>(rows: R[], map: (r: R) => V): Map<string, V[]> {
  const out = new Map<string, V[]>();
  for (const row of rows) {
    const list = out.get(row.owner) ?? [];
    list.push(map(row));
    out.set(row.owner, list);
  }
  return out;
}

async function textsBy(
  tx: MenuTx,
  query: ReturnType<typeof sql>,
): Promise<Map<string, TextRecord[]>> {
  const rows = await tx.rows(
    sql<TextRecord & { owner: string }>`SELECT * FROM (${query}) AS t ORDER BY locale`,
  );
  return groupBy(rows, (t) => ({
    locale: t.locale,
    state: t.state,
    name: t.name,
    version: t.version,
  }));
}
