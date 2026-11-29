import { MENU_ERROR_CODES } from '@platform/contracts';
import type { ErrorCode, MenuErrorKind } from '@platform/contracts';

/**
 * A refused menu operation (D-417). `kind` is for the server (logs and tests); clients see only
 * `code`, an existing P-108 code, through the unchanged error envelope (M4.4).
 */
export class MenuDomainError extends Error {
  override name = 'MenuDomainError';
  readonly code: ErrorCode;

  constructor(readonly kind: MenuErrorKind) {
    super(kind);
    this.code = MENU_ERROR_CODES[kind];
  }
}

type PgError = { code?: unknown; constraint?: unknown };

/** Constraints whose violation means the selection rules are invalid (plan §5). */
const SELECTION_CONSTRAINTS = new Set([
  'modifier_groups_selection',
  'modifier_groups_required_min',
]);

/**
 * Maps a database refusal to its domain error kind, or undefined when it is not an expected
 * refusal (then the original error propagates and the request fails as an internal error).
 *
 * - `PTM01` – `PTM03` come from the 0008 money triggers; `PTM04` (confirmer not an active member)
 *   is an authorization failure and is reported as not found, like every other one.
 * - `PTM05` (a currency change outside READ COMMITTED), `PTX01` and `PTX02` (append-only
 *   records) can only follow a programming error, so they stay internal.
 * - Unique violations: a position clash at commit (a concurrent sibling change), or a concurrent
 *   creation of the same settings or text record.
 * - Foreign-key violations: the referenced record disappeared from this tenant's view, or a
 *   depth violation that the service checks first.
 * - Deadlock or serialization failure: a concurrent change; the caller may retry.
 */
export function menuErrorKind(error: unknown): MenuErrorKind | undefined {
  if (error instanceof MenuDomainError) return error.kind;
  if (typeof error !== 'object' || error === null) return undefined;
  const { code, constraint } = error as PgError;
  const name = typeof constraint === 'string' ? constraint : '';
  switch (code) {
    case 'PTM01':
      return 'currency_not_set';
    case 'PTM02':
      return 'currency_precision';
    case 'PTM03':
      return 'currency_locked';
    case 'PTM04':
      return 'not_found';
    case '23505':
      return name.endsWith('_position_unique') ? 'position_conflict' : 'version_conflict';
    case '23514':
      return SELECTION_CONSTRAINTS.has(name) ? 'invalid_selection_rules' : 'invalid_request';
    case '23503':
      return name === 'menu_categories_parent_fk' ? 'category_depth_exceeded' : 'not_found';
    case '40P01':
    case '40001':
      return 'version_conflict';
    default:
      return undefined;
  }
}

/** Rethrows a database refusal as its domain error; anything else unchanged. */
export function toMenuError(error: unknown): unknown {
  if (error instanceof MenuDomainError) return error;
  const kind = menuErrorKind(error);
  return kind === undefined ? error : new MenuDomainError(kind);
}
