import { publicMenuSchema } from '@platform/contracts';
import { describe, expect, it } from 'vitest';

/**
 * Contract drift guard (Phase 5 Run 3, test matrix A.3 and F.10; D-048, D-049, G-401).
 *
 * The web view (`customer/menu-view.ts`) is an explicit allowlist of what a customer page shows.
 * This test pins every field of the strict public menu contract to a recorded disposition. If a
 * field is added to `publicMenuSchema` (or removed, or moved), this test fails until the web
 * allowlist decides on it here, so no new contract field can reach a customer page unreviewed.
 *
 * Subcategories carry exactly the category shape, so their paths are compared folded onto it.
 */
const DISPOSITION: Record<string, string> = {
  'schemaVersion:literal': 'checked by the contract; not shown',
  'currency:enum': 'shown: formats every price and difference',
  'sourceLocale:enum': 'used: the fallback language of every record (D-051)',
  'menus[].texts[].locale:enum': 'used: picks the one text record; becomes `lang`',
  'menus[].texts[].state:enum': 'not shown: review state stays internal (R1-C3, OD-R3-6)',
  'menus[].texts[].name:string': 'shown: menu heading',
  'menus[].categories[].texts[].locale:enum': 'used: picks the one text record; becomes `lang`',
  'menus[].categories[].texts[].state:enum': 'not shown: review state stays internal',
  'menus[].categories[].texts[].name:string': 'shown: section heading and chip',
  'menus[].categories[].items[].texts[].locale:enum': 'used: one text record; `lang`',
  'menus[].categories[].items[].texts[].state:enum': 'not shown: review state stays internal',
  'menus[].categories[].items[].texts[].name:string': 'shown: dish name',
  'menus[].categories[].items[].texts[].shortDescription:string': 'shown: dish lead',
  'menus[].categories[].items[].texts[].description:string': 'shown: inside "Details"',
  'menus[].categories[].items[].texts[].altText:string': 'not shown: no image (D-048.3, G-426)',
  'menus[].categories[].items[].price.presentation:enum': 'shown: fixed, "from", on request',
  'menus[].categories[].items[].price.amountMinor:number': 'shown: exact price',
  'menus[].categories[].items[].availability:enum': 'shown: "Currently unavailable"',
  'menus[].categories[].items[].flags.featured:boolean': 'shown: tag; Home "Featured"',
  'menus[].categories[].items[].flags.new:boolean': 'shown: tag',
  'menus[].categories[].items[].flags.seasonal:boolean': 'shown: tag',
  'menus[].categories[].items[].modifierGroups[].texts[].locale:enum': 'used: one text record',
  'menus[].categories[].items[].modifierGroups[].texts[].state:enum': 'not shown: internal',
  'menus[].categories[].items[].modifierGroups[].texts[].name:string': 'shown: group name',
  'menus[].categories[].items[].modifierGroups[].required:boolean': 'shown: required/optional',
  'menus[].categories[].items[].modifierGroups[].minSelect:number': 'shown: selection rule',
  'menus[].categories[].items[].modifierGroups[].maxSelect:number': 'shown: selection rule',
  'menus[].categories[].items[].modifierGroups[].options[].texts[].locale:enum': 'used: one text',
  'menus[].categories[].items[].modifierGroups[].options[].texts[].state:enum': 'not shown',
  'menus[].categories[].items[].modifierGroups[].options[].texts[].name:string': 'shown: option',
  'menus[].categories[].items[].modifierGroups[].options[].priceDeltaMinor:number':
    'shown: signed difference',
  'menus[].categories[].items[].modifierGroups[].options[].availability:enum':
    'shown: "unavailable"',
};

/** Fields that must never be in the public contract at all (G-401, D-048.3, Doc 03 §18). */
const FORBIDDEN = /allergen|mediaRef|dietary|tenantId|accountId|\bid\b|sequence|fingerprint/i;

type SchemaNode = {
  shape?: Record<string, SchemaNode>;
  element?: SchemaNode;
  unwrap?: () => SchemaNode;
  def?: { type?: string };
};

/** Every leaf of a Zod schema as `path:type`, through objects, arrays and nullable values. */
function leaves(node: SchemaNode, path = ''): string[] {
  if (node.shape !== undefined) {
    return Object.entries(node.shape).flatMap(([key, child]) =>
      leaves(child, path === '' ? key : `${path}.${key}`),
    );
  }
  const type = node.def?.type;
  if (type === 'array' && node.element !== undefined) return leaves(node.element, `${path}[]`);
  if ((type === 'nullable' || type === 'optional') && node.unwrap !== undefined) {
    return leaves(node.unwrap(), path);
  }
  return [`${path}:${String(type)}`];
}

describe('public menu contract drift (A.3, F.10)', () => {
  const all = leaves(publicMenuSchema);

  it('walks the real schema (the guard is not vacuous)', () => {
    expect(all.length).toBeGreaterThan(50);
    expect(all).toContain('menus[].categories[].items[].price.amountMinor:number');
  });

  it('every contract field has a recorded web disposition, and nothing else exists', () => {
    const folded = [...new Set(all.map((p) => p.replace('.subcategories[]', '')))].sort();
    expect(folded).toEqual(Object.keys(DISPOSITION).sort());
  });

  it('subcategories carry exactly the category shape, minus nesting', () => {
    const category = all
      .filter((p) => p.startsWith('menus[].categories[].') && !p.includes('.subcategories[]'))
      .map((p) => p.replace('menus[].categories[].', ''));
    const sub = all
      .filter((p) => p.startsWith('menus[].categories[].subcategories[].'))
      .map((p) => p.replace('menus[].categories[].subcategories[].', ''));
    expect(sub.sort()).toEqual(category.sort());
  });

  it('no allergen, media, identity, sequence or fingerprint field is in the contract', () => {
    for (const path of all) expect(path).not.toMatch(FORBIDDEN);
  });
});
