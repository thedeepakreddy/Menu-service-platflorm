import { Module } from '@nestjs/common';

import { TenancyModule } from '../tenancy/index.js';
import { MenuOwnerController } from './menu-owner.controller.js';
import { MenuService } from './menu.service.js';

/**
 * Menu domain (Phase 4): the M4.3 service and the M4.4 owner API. Registered only by the
 * composition root, create-app.ts (D-430). Requires the global DatabaseModule and IdentityModule.
 */
@Module({
  imports: [TenancyModule],
  controllers: [MenuOwnerController],
  providers: [MenuService],
  exports: [MenuService],
})
export class MenuModule {}
