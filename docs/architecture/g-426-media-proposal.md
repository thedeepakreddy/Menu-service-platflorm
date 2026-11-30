# G-426 — public food imagery: architecture and risk proposal

Status: **proposal only (Phase 5 Run 3, checkpoint H).** The owner's Run 3 authorization says
"G-426: investigation and proposal only". Nothing here is implemented, and no image storage,
upload, delivery, API, contract, schema, privilege, RLS, CSP, infrastructure or dependency change
was made. The sample design canvas with openly licensed photographs, shown to the owner during
the redesign, was a separate preview artifact. It is not product content and is not in the
repository.

Related: G-426, G-12 (media storage and quotas, Doc 04 §11, §29), G-16 and G-422 (branding),
G-401 (allergen and dietary), G-423 (page weight), G-09 and G-22 (infrastructure and
thresholds); decisions D-412 (opaque `mediaRef`), D-048.3 (`mediaRef` excluded from the public
contract), D-043 Q4 (alt text required with media), D-040 O-6 (no shared caching of pages),
D-052 DR-8.

## 1. Current state (verified in the Run 3 tree)

| Element                  | State                                                                                                                                                      |
| ------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Owner data               | `mediaRef`: an opaque token (`^[A-Za-z0-9._:-]{1,200}$`, "never a URL, never fetched", D-412). Alt text is required per locale when media is attached (Q4) |
| Snapshot                 | Carries `mediaRef` and `altText` (internal)                                                                                                                |
| Public contract          | Has `altText` and **no** `mediaRef` (D-048.3). The web shows neither (contract-drift test, Run 3)                                                          |
| Storage, upload, workers | None exist                                                                                                                                                 |
| CSP                      | `img-src 'self' data: blob:` (`apps/web/src/security-headers.ts`)                                                                                          |
| Pages                    | `Cache-Control: private, no-store`, `noindex` (D-040 O-6, O-7)                                                                                             |

So a real food photograph cannot reach a customer without:

- a storage and processing service;
- a public delivery channel;
- a contract amendment;
- a CSP change.

Each of these is an owner decision.

## 2. Requirements (from the specifications and the owner's redesign brief)

- **Authenticity:** images represent the venue's actual items or venue content. Usage rights are
  confirmed by the owner (redesign spec §4, §12; Doc 03 §7, §8).
- **Safety:**
  - no allergen or dietary claim may be made or inferred from a photo (Doc 03 §8; G-401);
  - no automated image analysis that produces such claims (Doc 01 §22 AI policy, G-13).
- **Performance:**
  - lazy loading and responsive assets (Doc 03 §17);
  - no layout shift;
  - large menus stay usable (G-423).
- **Accessibility:** meaningful alt text in the record's language. Decorative images are marked
  decorative.
- **Isolation:** strict tenant isolation for owners, workers and the public. Public visitors
  learn nothing about other tenants or about unpublished content.

## 3. Threat model

| #   | Threat                                                                                | Impact                                     | Controls (proposed)                                                                                                                                                                                                    |
| --- | ------------------------------------------------------------------------------------- | ------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| T1  | Malicious file: polyglot, script in SVG, exploit for an image decoder                 | XSS, worker compromise                     | Raster only (JPEG, PNG, WebP; **no SVG**, no HEIC until reviewed). Magic-byte check; decode and **re-encode** every image in a sandboxed worker with no network; serve only re-encoded derivatives, never the original |
| T2  | Decompression bomb or huge dimensions                                                 | Worker memory or CPU exhaustion            | Byte limit at upload (signed length), pixel limit before full decode (e.g. ≤ 40 MP), time and memory limits per job, a per-tenant queue                                                                                |
| T3  | Metadata leak (EXIF GPS, camera owner, timestamps)                                    | Privacy (staff or home location)           | Strip all metadata on re-encode; keep only orientation applied to pixels and a fixed colour profile                                                                                                                    |
| T4  | Malware distribution through the platform                                             | Reputation, legal                          | Scan originals in quarantine (scanner choice is a dependency decision); originals are never public                                                                                                                     |
| T5  | Cross-tenant access (owner reads or attaches another tenant's asset)                  | Isolation breach                           | `media_assets` table with tenant-scoped keys, RLS + FORCE + RESTRICTIVE backstop; `mediaRef` resolved only inside `withTenant()`; storage keys derived server-side and never from client input                         |
| T6  | Enumeration of public images (guessing URLs, learning tenant ids, unpublished images) | Leak of unpublished or other tenants' data | Public URLs carry a random 128-bit identifier, not the tenant, slug, record id or `mediaRef`. Only derivatives bound to the **active** publication are published; unpublished assets are never in a public location    |
| T7  | Takedown lag (removed or rights-disputed image still served from caches)              | Legal, owner trust                         | Publication-scoped public objects; removal on republish or takedown; CDN purge; bounded cache lifetime (see §6.4)                                                                                                      |
| T8  | Unlawful or abusive content (non-food, illegal imagery, phishing screenshots)         | Legal duties, harm                         | Owner attestation; a reporting and takedown procedure; operator quarantine. Moderation tooling and legal duties are owner and legal decisions                                                                          |
| T9  | Copyright infringement                                                                | Legal                                      | Rights attestation per upload (who, when; audit); takedown; never fetch images from URLs supplied by owners (no "import from link")                                                                                    |
| T10 | Cost abuse (mass uploads, hotlinking, bandwidth)                                      | Cost DoS                                   | Quotas (G-12); upload rate limits; CDN with bandwidth alerts; images served with `Cross-Origin-Resource-Policy: same-site` only if hotlinking is to be blocked (a decision)                                            |
| T11 | SSRF (server fetching remote images)                                                  | Internal network access                    | No server-side fetch of owner-supplied URLs at all                                                                                                                                                                     |
| T12 | Visitor privacy at image requests                                                     | Tracking                                   | First-party or contracted CDN only; no cookies on the image origin; `Referrer-Policy` already restricts referrers; no third-party image services                                                                       |
| T13 | Inferred dietary claims (a photo "looks vegan")                                       | G-401 breach                               | No image analysis or tagging; no dietary text generated from images; the review checklist for owners says images make no claims                                                                                        |
| T14 | Layout shift and page weight                                                          | Accessibility, performance (G-423)         | Width and height known from processing and sent in the contract; `loading="lazy"`, `decoding="async"`, responsive `srcset`; category containment (Run 3) already defers off-screen sections                            |

## 4. Proposed architecture (target)

### 4.1 Upload (owner side; Phase 6 owner workspace)

1. The owner API creates an **upload intent**: tenant from the session, an expected type and
   size, and a rights attestation. It returns a short-lived, size-bounded, single-object
   presigned PUT to a **quarantine** bucket, under a server-generated key.
2. The browser uploads directly; the API never proxies large bodies (the 32 KB body limit stays).
3. A **processing worker** (background job using `infrastructure/tenancy/tenant-boundaries.ts`):
   1. scans the original;
   2. validates the magic bytes, dimensions and pixel count;
   3. decodes in a sandbox and re-encodes to fixed derivatives (for example 320, 640 and 1280 px
      wide, WebP or AVIF plus a JPEG fallback);
   4. strips metadata and computes a SHA-256.
4. The result is written to a **private assets** bucket, and the `media_assets` row moves
   `quarantined → ready` (or `rejected`, with a reason code).
5. Originals are deleted after processing, or kept privately for a bounded time (a decision).

`media_assets` (tenant-owned; RLS + FORCE + RESTRICTIVE backstop; tenant in every key):

- `tenant_id`, `id`;
- `status` (`quarantined`, `ready`, `rejected`, `retired`);
- `sha256`, `width`, `height`, `bytes`;
- `rights_attested_by`, `rights_attested_at`;
- `created_at`, `retired_at`.

Grants follow `role-policy.ts`, and status changes are audited. `mediaRef` stays the opaque
token of D-412, mapped to `media_assets` inside the tenant.

### 4.2 Publishing binding

- Publication validation adds the blockers:
  - **media not ready**;
  - **media not in this tenant**;
  - **alt text missing** for any published locale (Q4 already requires it).
- On publish, the worker copies the ready derivatives of each referenced asset to the **public
  location** under a new random public id per (publication, asset). The snapshot keeps
  `mediaRef` (internal). A separate, append-only `publication_media` mapping holds the public
  ids. It is never readable by the runtime role beyond what the public projection needs.
- **Republish** creates new public ids for new or changed assets and schedules the previous
  publication's public objects for removal (see §6.4). Draft media are never public.

### 4.3 Public contract (amends D-048; a new schema version)

A per-item public image, strictly allowlisted:

```text
image: null | {
  src: { w320: url, w640: url, w1280: url },   // same-origin path or the approved image origin
  width: int, height: int,                     // intrinsic size of the largest derivative
  alt: string                                  // in the record's chosen locale (one-record rule)
}
```

- No `mediaRef`, asset id, hash, tenant id or storage key.
- The URLs come from an allowlisted origin and a fixed path shape, and the web parser rejects
  anything else (fail closed, like today).
- The Run 3 contract-drift test forces an explicit web disposition for the new fields.
- `altText` keeps its locale rule: shown from the same text record as the name (D-051).

### 4.4 Delivery

| Option                                                                                    | For                                                          | Against                                                                       |
| ----------------------------------------------------------------------------------------- | ------------------------------------------------------------ | ----------------------------------------------------------------------------- |
| **D1. Dedicated image origin behind a CDN** (public bucket of publication-scoped objects) | Scales; immutable URLs; no load on the web or API tiers      | New infrastructure (G-09); CSP `img-src` gains one exact origin; purge needed |
| D2. Image route on the web origin (`/media/<public id>/<w>`) that streams from storage    | CSP unchanged (`'self'`); can refuse retired ids immediately | Web tier carries the bytes; needs caching that respects O-6 for pages         |
| D3. Signed, expiring URLs per page view                                                   | Instant revocation                                           | Defeats caching; every view re-signs; page HTML changes each time             |

**Recommendation:** D1 for production. Images are immutable and publication-scoped, and they get
long cache lifetimes. Pages stay `private, no-store` (O-6 is about pages, which stay uncached).
D2 is the fallback if no CDN is approved before launch.

### 4.5 Customer rendering (web)

- `<img>` with `width` and `height`, `srcset` and `sizes`, `loading="lazy"` (the first featured
  image eager), `decoding="async"`, and alt text in the record's `lang`.
- Placement, all already designed for:
  - dish rows: a square thumbnail on the right;
  - Home featured cards: 4:3;
  - Home hero: an optional venue image, which needs its own venue-media decision (G-422).
- No image means no slot and no placeholder (DR-8 stays for items without media).
- G-401: no badge, overlay or caption derived from an image.

## 5. Tenant isolation summary

| Layer            | Rule                                                                                                                            |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| Owner API        | Tenant from the session and `:slug` (as today); asset ids resolved only inside `withTenant()`                                   |
| Database         | `media_assets`, `publication_media`: tenant in every key and foreign key; RLS + FORCE + RESTRICTIVE; catalog-test grant entries |
| Workers          | Tenant boundary helper; one job, one tenant; no cross-tenant batch                                                              |
| Storage          | Server-generated keys; quarantine and private buckets not public; worker credentials scoped per bucket and operation            |
| Public           | Random public ids; no tenant information in URLs; only active-publication objects exist publicly                                |
| Tests (required) | Cross-tenant attach refused; enumeration of sequential ids impossible; retired tenant's images gone; RLS catalog                |

## 6. Lifecycle

1. **Upload →** quarantine (hours at most) → `ready` or `rejected`.
2. **Attach** to an item (draft) → no public effect.
3. **Publish →** public derivatives are created for the new publication.
4. **Republish or detach →** the previous publication's public objects that are no longer
   referenced are removed after a short grace period (for clients still loading the old page),
   then purged from the CDN.
5. **Takedown (rights or legal):** an operator action removes the public objects immediately,
   purges the CDN, marks the asset `retired`, and leaves an audit record. Publishing with that
   asset is then blocked.
6. **Tenant suspended or retired:** public objects are removed (suspension may restore on
   reactivation, a decision); private objects are kept per the retention policy, then deleted.
7. **Orphans:** a daily job deletes quarantine leftovers and unreferenced assets past retention,
   with counts logged (no personal data in logs, D-020).

### 6.4 Cache lifetime and takedown

Immutable public objects with `Cache-Control: public, max-age=<T>`.

- **T** trades CDN efficiency against how long a browser may keep a removed image. Proposed:
  1 day at the CDN, with purge on removal, and 1 hour in browsers.
- Takedown then completes within the browser lifetime.

The values are an owner decision.

## 7. Operations and cost (order of magnitude; no provider chosen, G-09)

- **Storage:** about 3 derivatives × ~80 KB per image. 300 images per tenant is ~72 MB, and
  1,000 tenants ~72 GB. Originals are deleted after processing.
- **Egress:**
  - dominated by visitors;
  - a menu view loads only the visible thumbnails (lazy), e.g. 10 × 25 KB ≈ 250 KB;
  - 100,000 menu views per month ≈ 25 GB.
- **Processing:** CPU seconds per image; scanning per file. A queue with per-tenant fairness.
- **Monitoring:**
  - rejected-upload rates;
  - processing failures;
  - CDN errors and bandwidth alerts;
  - purge failures;
  - quota use.
- **Runbooks:** takedown, failed purge, scanner outage (uploads stay quarantined; nothing is
  published unscanned).

## 8. Dependencies and infrastructure (each needs its own decision; D-005 for packages)

| Need                 | Candidates (not chosen)                                                 |
| -------------------- | ----------------------------------------------------------------------- |
| Object storage       | S3-compatible storage in the chosen cloud (G-09)                        |
| Image processing     | libvips through `sharp`, in an isolated worker image                    |
| Malware scanning     | ClamAV in the worker, or the storage provider's scanning                |
| Background jobs      | The platform's job runner (none exists yet); tenant boundaries required |
| CDN and image origin | The cloud provider's CDN, or a contracted CDN; DNS; TLS                 |
| CSP                  | `img-src` gains the image origin (D1), or nothing (D2)                  |

## 9. Phased rollout (each phase separately authorized)

| Phase | Scope                                                                                           | Exit evidence                                                                       |
| ----- | ----------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| M0    | Owner decisions in §11; legal review of rights, takedown and moderation duties                  | Recorded decisions                                                                  |
| M1    | Storage, upload intent, processing and `media_assets` (private only; owner preview)             | Validation fuzzing, polyglot and bomb tests, EXIF removed, RLS and catalog tests    |
| M2    | Publish binding, the public contract version, web rendering, behind an operator flag per tenant | Contract tests (strict, fail closed), e2e with images, CLS < 0.1, axe, G-401 review |
| M3    | CDN, CSP, monitoring, purge                                                                     | Purge and takedown drill; header and CSP tests; load test of image delivery         |
| M4    | Retention and orphan automation; quotas                                                         | Retention tests; quota tests                                                        |

## 10. Alternatives considered

| Alternative                             | Why not (or when)                                                                                                          |
| --------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| Owner pastes an external image URL      | SSRF if fetched, tracking and privacy if hot-linked, CSP must allow arbitrary origins, no validation or takedown. Rejected |
| Platform stock photo library            | Not the venue's actual dishes; contradicts the redesign brief's authenticity rule. Rejected for dishes                     |
| Next.js image optimizer on the web tier | CPU on the web tier; still needs storage and a contract; possible inside D2                                                |
| Signed per-view URLs                    | Revocation is instant, but caching and page determinism are lost (D3)                                                      |
| **No images (status quo, DR-8)**        | Safe and fast; the brief's food-first intent is met by typography only. Acceptable until M0 – M3 are approved              |

## 11. Owner decisions requested (none taken in Run 3)

1. Whether to pursue public food imagery for MVP, and in which phase (likely Phase 6 for upload,
   with publishing and delivery after it).
2. Delivery option (D1, D2 or D3) and the image origin (CSP).
3. Contract amendment to D-048: the per-item `image` shape in §4.3 and a new schema version.
4. Accepted file types, size and pixel limits, derivatives, and whether originals are kept.
5. Malware scanning approach and the processing library (dependency decisions).
6. Cache lifetimes and takedown targets (§6.4).
7. Rights attestation wording, the takedown procedure and moderation duties (legal review).
8. Quotas (G-12), retention periods, and behaviour on suspension.
9. Venue images (Home hero, logo) as a separate branding decision (G-422).

## 12. Test plan for an approved implementation

- **Upload:** type and magic-byte mismatch; polyglots; SVG refused; oversize and over-pixel
  refused; truncated and corrupt files; EXIF GPS removed (byte-level check); re-encode only.
- **Isolation:** another tenant's asset cannot be attached or published; public URLs reveal no
  tenant data; no sequential or derivable ids; catalog and RLS tests for the new tables.
- **Publishing:** a draft image is never public; republish removes old objects after the grace
  period; takedown removes immediately and blocks publishing.
- **Contract:** strict schema at every level; a foreign origin or path shape fails closed; the
  contract-drift test is updated with explicit dispositions.
- **Web:** no CLS (sizes known); lazy loading below the fold; alt text in the record's language;
  axe; no image means no slot; G-423 measurements repeated with images.
- **Security headers:** CSP `img-src` exactly as decided; no cookies on the image origin.
- **G-401:** no image-derived text, badge or filter anywhere.
