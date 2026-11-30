import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  Get,
  HttpCode,
  HttpException,
  NotFoundException,
  Param,
  Patch,
  Post,
  Put,
  Req,
  Res,
  UnprocessableEntityException,
  UseGuards,
} from '@nestjs/common';
import {
  menuLocaleSchema,
  publicationHistoryQuerySchema,
  recordIdSchema,
  validatePublicationRequestSchema,
} from '@platform/contracts';
import type { ErrorCode, MenuLocale } from '@platform/contracts';
import type { Request, Response } from 'express';

import { OwnerGuard } from '../identity/index.js';
import { MenuDomainError } from './menu-errors.js';
import { PublicationRefusedError } from './publication-transaction.js';
import { MenuService } from './menu.service.js';
import type {
  CategoryView,
  ItemTextRecord,
  ItemView,
  MenuActor,
  MenuSummary,
  MenuTree,
  ModifierGroupView,
  ModifierOptionView,
  TextRecord,
} from './menu.service.js';

/**
 * Owner menu API (Phase 4, M4.4; contract: docs/architecture/menu-owner-api.md). A thin HTTP
 * boundary over MenuService (M4.3):
 *
 * - every route requires a live owner session through the BFF (OwnerGuard, D-034);
 * - the account comes only from that session, the tenant only from the `:slug` path parameter;
 *   MenuService resolves the tenant and re-checks tenant status and membership inside each
 *   transaction (withTenant, restricted runtime role). No tenant or account id is ever read from
 *   a body, header or query, and the M4.1 schemas reject unknown body fields;
 * - bodies are validated by MenuService with the M4.1 contracts; this layer checks only HTTP
 *   shape: no query string (except `parentId` on the category reorder), and a text route's path
 *   locale must be supported and equal to the body's;
 * - menu errors map to the existing envelope through the global filter (409, 422, 404, 400);
 *   anything else propagates unchanged and is a 500 there.
 *
 * No database access here, no domain rule, no transaction.
 */

const STATUS_BY_CODE: Partial<Record<ErrorCode, () => HttpException>> = {
  BAD_REQUEST: () => new BadRequestException(),
  NOT_FOUND: () => new NotFoundException(),
  CONFLICT: () => new ConflictException(),
  UNPROCESSABLE_ENTITY: () => new UnprocessableEntityException(),
};

/** Runs one service call, turning a menu refusal into its HTTP status (global envelope). */
async function call<T>(operation: () => Promise<T>): Promise<T> {
  try {
    return await operation();
  } catch (error) {
    // Menu refusals and the two publication refusals (409 stale, 422 blocked; 8a.3).
    if (error instanceof MenuDomainError || error instanceof PublicationRefusedError) {
      const make = STATUS_BY_CODE[error.code];
      if (make !== undefined) throw make();
    }
    throw error;
  }
}

function actor(req: Request, slug: string): MenuActor {
  const principal = req.principal;
  // OwnerGuard has run; anything else is not an owner session.
  if (principal?.kind !== 'owner') throw new NotFoundException();
  return { accountId: principal.accountId, tenantSlug: slug };
}

/** No route accepts a query string, except `parentId` on the category reorder. */
function noQuery(req: Request): void {
  if (Object.keys(req.query).length > 0) throw new BadRequestException();
}

/** The path locale must be supported and equal to the body's text locale (never normalized). */
function textBody(locale: string, body: unknown): unknown {
  const parsed = menuLocaleSchema.safeParse(locale);
  if (!parsed.success) throw new BadRequestException();
  const bodyLocale =
    typeof body === 'object' && body !== null
      ? ((body as { text?: { locale?: unknown } }).text?.locale ?? null)
      : null;
  if (bodyLocale !== parsed.data) throw new BadRequestException();
  return body;
}

// ---------------------------------------------------------------------------------------------
// Read serialization: the M4.3 views, with every text-bearing record listing both locales.
// ---------------------------------------------------------------------------------------------

const LOCALES: readonly MenuLocale[] = ['en', 'hu'];

type LocaleText<R> = R | { locale: MenuLocale; state: 'untranslated' };

/** Both locales, in order; a missing record is `untranslated`, with no text (D-413, D-425). */
function bothLocales<R extends { locale: MenuLocale }>(texts: readonly R[]): LocaleText<R>[] {
  return LOCALES.map(
    (locale) => texts.find((t) => t.locale === locale) ?? { locale, state: 'untranslated' },
  );
}

const option = (o: ModifierOptionView) => ({ ...o, texts: bothLocales<TextRecord>(o.texts) });
const group = (g: ModifierGroupView) => ({
  ...g,
  texts: bothLocales<TextRecord>(g.texts),
  options: g.options.map(option),
});
const item = (i: ItemView) => ({
  ...i,
  texts: bothLocales<ItemTextRecord>(i.texts),
  modifierGroups: i.modifierGroups.map(group),
});
const category = (c: CategoryView) => ({
  ...c,
  texts: bothLocales<TextRecord>(c.texts),
  items: c.items.map(item),
});
const summary = (m: MenuSummary) => ({ ...m, texts: bothLocales<TextRecord>(m.texts) });
const tree = (m: MenuTree) => ({
  ...m,
  texts: bothLocales<TextRecord>(m.texts),
  categories: m.categories.map(category),
});

@Controller('owner/tenants/:slug')
// Rate limiting (group `owner`, /owner/*) runs before this, as middleware (D-031, D-037).
@UseGuards(OwnerGuard)
export class MenuOwnerController {
  constructor(private readonly menus: MenuService) {}

  // --- Settings ----------------------------------------------------------------------------

  @Get('menu/settings')
  async getSettings(@Param('slug') slug: string, @Req() req: Request) {
    noQuery(req);
    const settings = await call(() => this.menus.getSettings(actor(req, slug)));
    if (settings === undefined) throw new NotFoundException();
    return settings;
  }

  /**
   * Create (no `expectedVersion`, 201) or update (with it, 200). The two M4.1 schemas are strict
   * and disjoint, so a body is never interpreted as the other operation.
   */
  @Put('menu/settings')
  async putSettings(
    @Param('slug') slug: string,
    @Body() body: unknown,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    noQuery(req);
    const update = typeof body === 'object' && body !== null && 'expectedVersion' in body;
    if (update) return call(() => this.menus.updateSettings(actor(req, slug), body));
    const created = await call(() => this.menus.createSettings(actor(req, slug), body));
    res.status(201);
    return created;
  }

  // --- Menus -------------------------------------------------------------------------------

  @Get('menus')
  async listMenus(@Param('slug') slug: string, @Req() req: Request) {
    noQuery(req);
    return (await call(() => this.menus.listMenus(actor(req, slug)))).map(summary);
  }

  @Get('menus/:id')
  async getMenu(@Param('slug') slug: string, @Param('id') id: string, @Req() req: Request) {
    noQuery(req);
    return tree(await call(() => this.menus.getMenuTree(actor(req, slug), id)));
  }

  @Post('menus')
  createMenu(@Param('slug') slug: string, @Body() body: unknown, @Req() req: Request) {
    noQuery(req);
    return call(() => this.menus.createMenu(actor(req, slug), body));
  }

  @Put('menus/:id/texts/:locale')
  saveMenuText(
    @Param('slug') slug: string,
    @Param('id') id: string,
    @Param('locale') locale: string,
    @Body() body: unknown,
    @Req() req: Request,
  ) {
    noQuery(req);
    const text = textBody(locale, body);
    return call(() => this.menus.saveMenuText(actor(req, slug), id, text));
  }

  @Post('menus/:id/archive')
  @HttpCode(200)
  archiveMenu(
    @Param('slug') slug: string,
    @Param('id') id: string,
    @Body() body: unknown,
    @Req() req: Request,
  ) {
    noQuery(req);
    return call(() => this.menus.archiveMenu(actor(req, slug), id, body));
  }

  @Post('menus/:id/restore')
  @HttpCode(200)
  restoreMenu(
    @Param('slug') slug: string,
    @Param('id') id: string,
    @Body() body: unknown,
    @Req() req: Request,
  ) {
    noQuery(req);
    return call(() => this.menus.restoreMenu(actor(req, slug), id, body));
  }

  // --- Categories --------------------------------------------------------------------------

  @Post('menus/:id/categories')
  createCategory(
    @Param('slug') slug: string,
    @Param('id') id: string,
    @Body() body: unknown,
    @Req() req: Request,
  ) {
    noQuery(req);
    return call(() => this.menus.createCategory(actor(req, slug), id, body));
  }

  /** The categories of one menu: the menu tree's `categories`, as served by GET menus/:id. */
  @Get('menus/:id/categories')
  async listCategories(@Param('slug') slug: string, @Param('id') id: string, @Req() req: Request) {
    noQuery(req);
    return tree(await call(() => this.menus.getMenuTree(actor(req, slug), id))).categories;
  }

  /** Top-level categories; with `?parentId=`, the second-level categories under that parent. */
  @Put('menus/:id/categories/order')
  @HttpCode(204)
  async reorderCategories(
    @Param('slug') slug: string,
    @Param('id') id: string,
    @Body() body: unknown,
    @Req() req: Request,
  ): Promise<void> {
    const { parentId, ...rest } = req.query;
    if (Object.keys(rest).length > 0) throw new BadRequestException();
    let parent: string | null = null;
    if (parentId !== undefined) {
      const parsed = recordIdSchema.safeParse(parentId);
      if (!parsed.success) throw new BadRequestException();
      parent = parsed.data;
    }
    await call(() => this.menus.reorderCategories(actor(req, slug), id, parent, body));
  }

  @Put('categories/:id/texts/:locale')
  saveCategoryText(
    @Param('slug') slug: string,
    @Param('id') id: string,
    @Param('locale') locale: string,
    @Body() body: unknown,
    @Req() req: Request,
  ) {
    noQuery(req);
    const text = textBody(locale, body);
    return call(() => this.menus.saveCategoryText(actor(req, slug), id, text));
  }

  @Post('categories/:id/archive')
  @HttpCode(200)
  archiveCategory(
    @Param('slug') slug: string,
    @Param('id') id: string,
    @Body() body: unknown,
    @Req() req: Request,
  ) {
    noQuery(req);
    return call(() => this.menus.archiveCategory(actor(req, slug), id, body));
  }

  @Post('categories/:id/restore')
  @HttpCode(200)
  restoreCategory(
    @Param('slug') slug: string,
    @Param('id') id: string,
    @Body() body: unknown,
    @Req() req: Request,
  ) {
    noQuery(req);
    return call(() => this.menus.restoreCategory(actor(req, slug), id, body));
  }

  // --- Items -------------------------------------------------------------------------------

  @Post('categories/:id/items')
  createItem(
    @Param('slug') slug: string,
    @Param('id') id: string,
    @Body() body: unknown,
    @Req() req: Request,
  ) {
    noQuery(req);
    return call(() => this.menus.createItem(actor(req, slug), id, body));
  }

  @Put('categories/:id/items/order')
  @HttpCode(204)
  async reorderItems(
    @Param('slug') slug: string,
    @Param('id') id: string,
    @Body() body: unknown,
    @Req() req: Request,
  ): Promise<void> {
    noQuery(req);
    await call(() => this.menus.reorderItems(actor(req, slug), id, body));
  }

  /** Item fields and category reassignment (M4.3 updateItem). */
  @Patch('items/:id')
  updateItem(
    @Param('slug') slug: string,
    @Param('id') id: string,
    @Body() body: unknown,
    @Req() req: Request,
  ) {
    noQuery(req);
    return call(() => this.menus.updateItem(actor(req, slug), id, body));
  }

  @Put('items/:id/texts/:locale')
  saveItemText(
    @Param('slug') slug: string,
    @Param('id') id: string,
    @Param('locale') locale: string,
    @Body() body: unknown,
    @Req() req: Request,
  ) {
    noQuery(req);
    const text = textBody(locale, body);
    return call(() => this.menus.saveItemText(actor(req, slug), id, text));
  }

  @Post('items/:id/archive')
  @HttpCode(200)
  archiveItem(
    @Param('slug') slug: string,
    @Param('id') id: string,
    @Body() body: unknown,
    @Req() req: Request,
  ) {
    noQuery(req);
    return call(() => this.menus.archiveItem(actor(req, slug), id, body));
  }

  @Post('items/:id/restore')
  @HttpCode(200)
  restoreItem(
    @Param('slug') slug: string,
    @Param('id') id: string,
    @Body() body: unknown,
    @Req() req: Request,
  ) {
    noQuery(req);
    return call(() => this.menus.restoreItem(actor(req, slug), id, body));
  }

  /** Confirms one allergen fact (D-410, D-426); the confirmer is the session's account. */
  @Put('items/:id/allergens/:code')
  confirmAllergen(
    @Param('slug') slug: string,
    @Param('id') id: string,
    @Param('code') code: string,
    @Body() body: unknown,
    @Req() req: Request,
  ) {
    noQuery(req);
    // An allergen code outside the EU 14 is a malformed request (400), validated by the service.
    return call(() => this.menus.confirmAllergen(actor(req, slug), id, code, body));
  }

  // --- Modifier groups ---------------------------------------------------------------------

  @Post('items/:id/modifier-groups')
  createModifierGroup(
    @Param('slug') slug: string,
    @Param('id') id: string,
    @Body() body: unknown,
    @Req() req: Request,
  ) {
    noQuery(req);
    return call(() => this.menus.createModifierGroup(actor(req, slug), id, body));
  }

  @Put('items/:id/modifier-groups/order')
  @HttpCode(204)
  async reorderModifierGroups(
    @Param('slug') slug: string,
    @Param('id') id: string,
    @Body() body: unknown,
    @Req() req: Request,
  ): Promise<void> {
    noQuery(req);
    await call(() => this.menus.reorderModifierGroups(actor(req, slug), id, body));
  }

  @Patch('modifier-groups/:id')
  updateModifierGroup(
    @Param('slug') slug: string,
    @Param('id') id: string,
    @Body() body: unknown,
    @Req() req: Request,
  ) {
    noQuery(req);
    return call(() => this.menus.updateModifierGroup(actor(req, slug), id, body));
  }

  @Put('modifier-groups/:id/texts/:locale')
  saveModifierGroupText(
    @Param('slug') slug: string,
    @Param('id') id: string,
    @Param('locale') locale: string,
    @Body() body: unknown,
    @Req() req: Request,
  ) {
    noQuery(req);
    const text = textBody(locale, body);
    return call(() => this.menus.saveModifierGroupText(actor(req, slug), id, text));
  }

  @Post('modifier-groups/:id/archive')
  @HttpCode(200)
  archiveModifierGroup(
    @Param('slug') slug: string,
    @Param('id') id: string,
    @Body() body: unknown,
    @Req() req: Request,
  ) {
    noQuery(req);
    return call(() => this.menus.archiveModifierGroup(actor(req, slug), id, body));
  }

  @Post('modifier-groups/:id/restore')
  @HttpCode(200)
  restoreModifierGroup(
    @Param('slug') slug: string,
    @Param('id') id: string,
    @Body() body: unknown,
    @Req() req: Request,
  ) {
    noQuery(req);
    return call(() => this.menus.restoreModifierGroup(actor(req, slug), id, body));
  }

  // --- Modifier options --------------------------------------------------------------------

  @Post('modifier-groups/:id/options')
  createModifierOption(
    @Param('slug') slug: string,
    @Param('id') id: string,
    @Body() body: unknown,
    @Req() req: Request,
  ) {
    noQuery(req);
    return call(() => this.menus.createModifierOption(actor(req, slug), id, body));
  }

  @Put('modifier-groups/:id/options/order')
  @HttpCode(204)
  async reorderModifierOptions(
    @Param('slug') slug: string,
    @Param('id') id: string,
    @Body() body: unknown,
    @Req() req: Request,
  ): Promise<void> {
    noQuery(req);
    await call(() => this.menus.reorderModifierOptions(actor(req, slug), id, body));
  }

  @Patch('modifier-options/:id')
  updateModifierOption(
    @Param('slug') slug: string,
    @Param('id') id: string,
    @Body() body: unknown,
    @Req() req: Request,
  ) {
    noQuery(req);
    return call(() => this.menus.updateModifierOption(actor(req, slug), id, body));
  }

  @Put('modifier-options/:id/texts/:locale')
  saveModifierOptionText(
    @Param('slug') slug: string,
    @Param('id') id: string,
    @Param('locale') locale: string,
    @Body() body: unknown,
    @Req() req: Request,
  ) {
    noQuery(req);
    const text = textBody(locale, body);
    return call(() => this.menus.saveModifierOptionText(actor(req, slug), id, text));
  }

  @Post('modifier-options/:id/archive')
  @HttpCode(200)
  archiveModifierOption(
    @Param('slug') slug: string,
    @Param('id') id: string,
    @Body() body: unknown,
    @Req() req: Request,
  ) {
    noQuery(req);
    return call(() => this.menus.archiveModifierOption(actor(req, slug), id, body));
  }

  @Post('modifier-options/:id/restore')
  @HttpCode(200)
  restoreModifierOption(
    @Param('slug') slug: string,
    @Param('id') id: string,
    @Body() body: unknown,
    @Req() req: Request,
  ) {
    noQuery(req);
    return call(() => this.menus.restoreModifierOption(actor(req, slug), id, body));
  }

  // --- Publication (Phase 8a.3; P-2, P-3, P-11, P-12; D-048) ---------------------------------

  /** Validates the current state for publication. No side effect; the body must be `{}`. */
  @Post('publication/validation')
  @HttpCode(200)
  validatePublication(@Param('slug') slug: string, @Body() body: unknown, @Req() req: Request) {
    noQuery(req);
    if (!validatePublicationRequestSchema.safeParse(body).success) throw new BadRequestException();
    return call(() => this.menus.validatePublication(actor(req, slug)));
  }

  /**
   * Publishes the validated state: 201 with the new publication, 200 when it is already the
   * active publication (P-12); 409 stale fingerprint, 422 blocked (OD-3 order).
   */
  @Post('publications')
  async publish(
    @Param('slug') slug: string,
    @Body() body: unknown,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    noQuery(req);
    const result = await call(() => this.menus.publish(actor(req, slug), body));
    res.status(result.created ? 201 : 200);
    return result;
  }

  /** Read-only history, newest first; `?before=<sequence>` for the next page. */
  @Get('publications')
  async history(@Param('slug') slug: string, @Req() req: Request) {
    const query = publicationHistoryQuerySchema.safeParse(req.query);
    if (!query.success) throw new BadRequestException();
    const before = query.data.before === undefined ? undefined : Number(query.data.before);
    return call(() => this.menus.publicationHistory(actor(req, slug), before));
  }
}
