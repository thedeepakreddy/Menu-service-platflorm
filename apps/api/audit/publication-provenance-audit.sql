-- G-414 publication / provenance integrity audit (weekly; procedure:
-- docs/security/publication-provenance-audit.md). DETECTION ONLY: it does not prevent a holder of
-- the runtime database credential from inserting a publication without provenance.
--
-- Run as a database administrator role that can read every tenant's rows (RLS does not apply to
-- it), read only, ideally on a replica or inside a READ ONLY transaction.
-- Parameter $1: uuid[] of tenant ids to examine, or NULL for every tenant.
--
-- Result: one row per publication whose number of provenance rows differs from the number of
-- allergen facts its snapshot carries (including a publication with facts but no provenance, or
-- provenance rows for facts the snapshot does not carry). An empty result is a pass.
-- Row-level correctness (location, state, history link) is enforced at insert time by the
-- publishing transaction and the link trigger (D-046, D-047); this audit does not re-derive it.
WITH facts AS (
  SELECT p.tenant_id, p.id AS publication_id, p.sequence,
         (SELECT count(*) FROM jsonb_path_query(convert_from(p.snapshot, 'UTF8')::jsonb,
            'strict $.menus[*].categories[*].items[*].allergens[*]'))
       + (SELECT count(*) FROM jsonb_path_query(convert_from(p.snapshot, 'UTF8')::jsonb,
            'strict $.menus[*].categories[*].subcategories[*].items[*].allergens[*]')) AS facts
  FROM app.menu_publications p
  WHERE $1::uuid[] IS NULL OR p.tenant_id = ANY ($1::uuid[])
), rows AS (
  SELECT tenant_id, publication_id, count(*) AS provenance
  FROM app.menu_publication_allergen_provenance
  WHERE $1::uuid[] IS NULL OR tenant_id = ANY ($1::uuid[])
  GROUP BY tenant_id, publication_id
)
SELECT f.tenant_id, f.publication_id, f.sequence, f.facts::int AS facts,
       coalesce(r.provenance, 0)::int AS provenance
FROM facts f
LEFT JOIN rows r ON r.tenant_id = f.tenant_id AND r.publication_id = f.publication_id
WHERE f.facts <> coalesce(r.provenance, 0)
ORDER BY f.tenant_id, f.sequence
