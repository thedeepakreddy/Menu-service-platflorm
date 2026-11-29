import { Module } from '@nestjs/common';

import { TenancyModule } from '../tenancy/index.js';
import { MenuService } from './menu.service.js';

/**
 * Menu domain (Phase 4). M4.3 provides the service only: no controller, and the module is not
 * yet imported by the application (the owner API and its registration are M4.4, D-430).
 */
@Module({
  imports: [TenancyModule],
  providers: [MenuService],
  exports: [MenuService],
})
export class MenuModule {}
