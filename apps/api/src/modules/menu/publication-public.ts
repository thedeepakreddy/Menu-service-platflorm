import { publicMenuSchema, publicationSnapshotSchema } from '@platform/contracts';
import type { PublicMenu, PublicationSnapshot } from '@platform/contracts';

/**
 * Phase 8a.3 — the public projection of a publication (P-13; G-401 gate; D-048).
 *
 * The stored snapshot keeps allergen facts (P-6). Customer-facing allergen display is not
 * allowed while G-401 is open, so the public menu is the snapshot WITHOUT them (and without the
 * internal media reference, D-048.3): every item's
 * `allergens` is left out (an explicit allowlist of public fields), and the result is validated
 * against the strict public schema,
 * which has no place for allergen facts. Anything unexpected throws (fail closed: the route
 * answers 500, never a partial or unfiltered menu).
 */
export function toPublicMenu(snapshot: PublicationSnapshot): PublicMenu {
  // An allowlist, not a denylist: only these item fields are public, so a future snapshot field
  // (or the allergen facts) can never reach the public menu by default.
  const item = (
    i: PublicationSnapshot['menus'][number]['categories'][number]['items'][number],
  ) => ({
    texts: i.texts,
    price: i.price,
    availability: i.availability,
    flags: i.flags,
    modifierGroups: i.modifierGroups,
  });
  const projected = {
    schemaVersion: snapshot.schemaVersion,
    currency: snapshot.currency,
    sourceLocale: snapshot.sourceLocale,
    menus: snapshot.menus.map((m) => ({
      texts: m.texts,
      categories: m.categories.map((c) => ({
        texts: c.texts,
        items: c.items.map(item),
        subcategories: c.subcategories.map((s) => ({ texts: s.texts, items: s.items.map(item) })),
      })),
    })),
  };
  return publicMenuSchema.parse(projected);
}

/** Parses stored snapshot bytes (strict v1 schema) and projects them; throws on anything else. */
export function publicMenuFromBytes(bytes: Buffer): PublicMenu {
  const parsed: unknown = JSON.parse(bytes.toString('utf8'));
  return toPublicMenu(publicationSnapshotSchema.parse(parsed));
}
