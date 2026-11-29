// Mapping of database refusals to menu error kinds (M4.3; D-417; M4.2 error codes).
import { MENU_ERROR_CODES } from '@platform/contracts';
import { describe, expect, it } from 'vitest';

import { MenuDomainError, menuErrorKind, toMenuError } from './menu-errors.js';

describe('menuErrorKind', () => {
  it.each([
    [{ code: 'PTM01' }, 'currency_not_set'],
    [{ code: 'PTM02' }, 'currency_precision'],
    [{ code: 'PTM03' }, 'currency_locked'],
    // An inactive confirmer is an authorization failure: indistinguishable from not found.
    [{ code: 'PTM04' }, 'not_found'],
    [{ code: '23505', constraint: 'menus_position_unique' }, 'position_conflict'],
    [{ code: '23505', constraint: 'menu_items_position_unique' }, 'position_conflict'],
    [{ code: '23505', constraint: 'menu_settings_pkey' }, 'version_conflict'],
    [{ code: '23514', constraint: 'modifier_groups_selection' }, 'invalid_selection_rules'],
    [{ code: '23514', constraint: 'modifier_groups_required_min' }, 'invalid_selection_rules'],
    [{ code: '23514', constraint: 'menu_texts_name' }, 'invalid_request'],
    [{ code: '23503', constraint: 'menu_categories_parent_fk' }, 'category_depth_exceeded'],
    [{ code: '23503', constraint: 'menu_items_category_fk' }, 'not_found'],
    [{ code: '40P01' }, 'version_conflict'],
    [{ code: '40001' }, 'version_conflict'],
  ])('%o → %s', (error, kind) => {
    expect(menuErrorKind(error)).toBe(kind);
  });

  it.each([
    [{ code: 'PTM05' }], // currency change outside READ COMMITTED: a programming error
    [{ code: 'PTX01' }], // append-only refusal
    [{ code: 'PTX02' }], // direct history insert
    [{ code: '42501' }], // permission denied
    [new Error('boom')],
    ['text'],
    [null],
  ])('%o stays internal (not a domain refusal)', (error) => {
    expect(menuErrorKind(error)).toBeUndefined();
    expect(toMenuError(error)).toBe(error);
  });

  it('a domain error keeps its kind and carries its P-108 code', () => {
    const e = new MenuDomainError('limit_reached');
    expect(toMenuError(e)).toBe(e);
    expect(e.code).toBe(MENU_ERROR_CODES.limit_reached);
    expect(new MenuDomainError('active_children').code).toBe('UNPROCESSABLE_ENTITY');
    expect((toMenuError({ code: 'PTM02' }) as MenuDomainError).kind).toBe('currency_precision');
  });
});
