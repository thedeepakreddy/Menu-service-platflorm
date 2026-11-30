import { Controller, Get, NotFoundException, Param } from '@nestjs/common';
import type { PublicMenu } from '@platform/contracts';

import { MenuService } from './menu.service.js';

/**
 * Public menu delivery (Phase 8a.3; P-13 – P-15; D-044; G-401): `GET /public/tenants/:slug/menu`.
 *
 * - The active (highest committed) publication of an active tenant, projected WITHOUT allergen
 *   facts while G-401 is open. Never the draft, never an older publication.
 * - Every failure (malformed, unknown, suspended, retired or never-published tenant) is the same
 *   404 NOT_FOUND envelope (P-14), as for `GET /public/tenants/:slug`.
 * - The existing public rate limit applies (group `public-tenant`, middleware); responses are
 *   `no-store` like every API response (P-15). No session, no internal id in the URL or body.
 */
@Controller('public/tenants')
export class PublicMenuController {
  constructor(private readonly menus: MenuService) {}

  @Get(':slug/menu')
  async get(@Param('slug') slug: string): Promise<PublicMenu> {
    const menu = await this.menus.publicMenu(slug);
    if (menu === undefined) throw new NotFoundException();
    return menu;
  }
}
