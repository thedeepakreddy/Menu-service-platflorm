// Public surface of the menu module (Phase 4). Other modules may import only from a module's
// index.ts (enforced by tests/architecture). Only the composition root, create-app.ts, may
// import it (D-430, M4.4).
export { MenuModule } from './menu.module.js';
export { MenuService } from './menu.service.js';
export type {
  MenuActor,
  MenuSettingsView,
  MenuSummary,
  MenuTree,
  Versioned,
} from './menu.service.js';
export { MenuDomainError, menuErrorKind } from './menu-errors.js';
export { MENU_CAPS } from './menu-caps.js';
