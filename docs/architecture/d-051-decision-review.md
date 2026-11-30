# D-051 decision review — owner approval required

Prepared 2026-11-30 under the owner's "Master Authorization — Phase 5 Run 3 Planning & D-051
Review". This is a **review for the owner**. It approves nothing. The status of every item
below stays exactly as recorded in [`DECISIONS.md`](../DECISIONS.md#d-051) until the owner
decides. Legal remarks identify questions for a qualified reviewer; they are not legal advice.

## 1. Basis

| Item                  | Verified state                                                                                                                                                              |
| --------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Commit                | `4eab250274f3393ba4938554dbd34862b8127120` on `claude/phase-1-audit-closure-x347eo`; local = origin; worktree clean                                                         |
| CI                    | CI #62, run 46430894740, `success` on exactly that SHA (verified through the GitHub API in this session)                                                                    |
| Record                | D-051 in `docs/DECISIONS.md`; implementation and evidence in `docs/architecture/phase-5-run-2-plan.md` and `STATUS.md`                                                      |
| Status of R2-1 – R2-7 | **proposed** ("for the owner's review at the Run 2 boundary")                                                                                                               |
| Evidence status       | Test totals and mutation results are as recorded at Run 2 and covered by CI #62. Performance figures in §3 (R2-7) were **re-measured in this session** (local, one machine) |

## 2. Governance findings to settle first

| ID   | Finding                                                                                                                                                                                                                                                                                                                                                           | Needed                                                                                               |
| ---- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| GF-1 | **D-050 status is ambiguous.** D-050's table still marks R1-C1 – R1-C6 as `proposed`. D-051 says the Run 2 specification "treats the D-050 choices as approved and recorded (§2)" and records a disposition for each. That is an interpretation of the Run 2 specification's wording ("Review D-050 choices as approved/recorded"), not a recorded owner approval | The owner confirms D-050 R1-C1 – R1-C6 as approved (with the D-051 disposition) or states otherwise  |
| GF-2 | **The decision index is incomplete.** The index table at the top of `DECISIONS.md` ends at D-044; D-045 – D-051 have full records but no index row                                                                                                                                                                                                                | Add the rows (documentation only); planned for Run 3 (governance step)                               |
| GF-3 | **R2-3's wording is slightly narrower than the implementation.** When the menu has no text at all in the visitor's language, the page shows one notice ("This menu isn't available in English…") and no per-item mark, because the whole menu is in the source language. R2-3 mentions "a notice, and 'In English' or similar on such items"                      | Owner awareness; the behaviour is tested (`menu-view.test.ts`). Wording can be clarified on approval |

## 3. Decisions

Each subsection quotes the decision exactly as recorded, then reviews it.

### R2-1 — Item content

**Exact wording:**

> **Items** show name, short description (lead) and description (line breaks kept), the price as published, "unavailable", the flags as labels "Featured", "New" and "Seasonal" (no other claim), and modifier groups. A group shows its name, "Required" or "Optional" and the rule from `minSelect` and `maxSelect` ("Choose: 1", "Choose: 1–3", "Choose: up to 3"). Options show name, signed delta (none for 0) and "unavailable". Read-only: nothing is selectable

**Status:** proposed.

**Review:**

| Aspect             | Review                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| What it changes    | Supersedes R1-C1 (names, prices, availability only). Renders every non-allergen item field of the approved public contract (D-048 as amended by D-049) except alt text                                                                                                                                                                                                                                                                                                                                                    |
| Security / tenancy | None new. Fields come only from the strict `publicMenuSchema`; the web view model is an allowlist (`menu-view.ts`). Rendering is text-only (React escaping; hostile-text tests). No new endpoint, field or identifier                                                                                                                                                                                                                                                                                                     |
| Legal              | (a) **G-401 untouched:** no allergen or dietary data exists in the contract. (b) **Price indication:** "from" and "price on request" are shown as published. Whether national price-display rules for restaurants (for example, Hungarian consumer-protection rules on displayed prices) permit "price on request" or "from" prices on a public menu is a question for a legal reviewer. (c) **"Featured", "New", "Seasonal"** are owner-set marketing labels (Doc 03 §7, D-411); the platform makes no claim beyond them |
| Performance        | More content per item. A 2,000-item menu with options is heavy (R2-7, G-423). For representative menus, the measured cost is small (§3, R2-7)                                                                                                                                                                                                                                                                                                                                                                             |
| Dependencies       | D-048/D-049 contract; D-411 flags; P-5 (drafts publish); Doc 03 §7 – §8. Doc 03 §8 describes an item **detail** view (modal, sheet or page); R2-1 shows the details inline because the Run 2 specification required non-interactive items. See the Phase 5 scope finding (Run 3 specification §2)                                                                                                                                                                                                                         |
| Recommendation     | **Approve.** Note the legal question in (b) for the G-401-style legal review queue, as a separate item (it does not block approval of the display mechanism)                                                                                                                                                                                                                                                                                                                                                              |
| Owner approval     | **Required** (proposed decision)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |

### R2-2 — Language choice

**Exact wording:**

> **Language:** one anonymous, session-only choice (the existing cookie, D-040 O-10). The menu offers only the languages it contains. The content language is the visitor's language if the menu contains it, else the source language

**Status:** proposed.

**Review:**

| Aspect             | Review                                                                                                                                                                                                                                                                                                                |
| ------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| What it changes    | Amends R1-C2 (source locale only). Adds a "Menu language" control that reuses the Phase 3 switch                                                                                                                                                                                                                      |
| Security / tenancy | The choice is a platform-wide cookie (`__Host-`, session-only) through the existing POST endpoint with its CSRF origin check (Phase 3, D-041). It never selects a tenant or publication. Unsupported `Accept-Language` or query values are ignored and never echoed (e2e). No profile, no identifier (Doc 03 §2, §19) |
| Legal              | Anonymous, session-only, no tracking: consistent with Doc 03 §19 data minimization. The cookie is strictly functional; whether it needs a consent notice under the ePrivacy rules is a question for the privacy review (as for Phase 3, which introduced it)                                                          |
| Performance        | A switch is one POST and a redirect, then the normal page (two API calls; G-419). No client state                                                                                                                                                                                                                     |
| Dependencies       | D-040 O-2, O-10; `SUPPORTED_LOCALES` equals `MENU_LOCALES` (`en`, `hu`). A third menu locale would need the interface catalogue to support it first                                                                                                                                                                   |
| Recommendation     | **Approve**                                                                                                                                                                                                                                                                                                           |
| Owner approval     | **Required**                                                                                                                                                                                                                                                                                                          |

### R2-3 — Missing translation

**Exact wording:**

> **Missing translation:** a record without text in the content language is shown wholly from its source-language record, with its `lang`, never mixing fields between locales. The page states it (a notice, and "In English" or similar on such items). Nothing is translated or generated. This is the transparent source-language state of Run 2 spec §3.3; no contract fallback is defined, and G-415 stays open for media

**Status:** proposed.

**Review:**

| Aspect             | Review                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| ------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| What it changes    | Defines the customer-facing behaviour for untranslated records. It is **not** a contract fallback: the API still delivers every locale as published (G-415)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| Security / tenancy | None. Nothing is fetched or generated; a record without its source text fails closed (integrity error)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| Legal              | (a) **Draft translations:** R1-C3 shows draft text unlabelled, translations included. Doc 03 §15 asks to "avoid presenting unreviewed safety, policy or price content as verified translation". The platform makes no verification claim, and prices and safety content are not text here, but descriptions in a draft translation could still mislead. Recommend the owner decide whether draft translations should be labelled or withheld (it is a publishing-policy question, P-5). (b) **Language requirements:** whether a venue may show source-language text to visitors in another language, where local law requires consumer information in that language, is for a legal reviewer |
| Performance        | Negligible (one pass over the snapshot)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| Dependencies       | G-415 (open), Doc 03 §15, P-5, R1-C3; GF-3 wording                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| Recommendation     | **Approve the mechanism**, with the wording clarified per GF-3. **Separately decide** the draft-translation question (a); until then R1-C3 applies                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| Owner approval     | **Required**, plus a decision on (a)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |

### R2-4 — Section navigation

**Exact wording:**

> **Navigation:** in-page links to positional anchors. Menus are shown only when there are several, plus categories, and subcategories from 1024 px. A sticky side column from 1024 px; a wrapped list on smaller screens. The current section is marked by `aria-current="location"`, without smooth scrolling. Shown only with at least two sections

**Status:** proposed.

**Review:**

| Aspect             | Review                                                                                                                                                                                                                                                                                                                                                                     |
| ------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| What it changes    | Adds the only client-side component of the menu (`menu-contents.tsx`)                                                                                                                                                                                                                                                                                                      |
| Security / tenancy | Anchors are positional (`menu-1-category-2`): no public identifiers (G-404). The client component receives only ids and names already on the page. It makes no request                                                                                                                                                                                                     |
| Legal              | Accessibility obligations (WCAG 2.2 AA as the project's target; the European Accessibility Act may apply depending on the operator). Keyboard and focus behaviour is tested; no certification is claimed                                                                                                                                                                   |
| Performance        | One passive scroll handler, at most once per frame. Measured in this session on the 2,000-item page: 20 scroll steps took about 310 – 330 ms at both 1× and 4× CPU (frame-bound), so the handler is not the bottleneck. A section-link click took 18 – 39 ms at 1× and **550 – 620 ms at 4× CPU**, dominated by layout of the 44,000-node page (G-423), not by the handler |
| Dependencies       | G-404 (public identifiers); G-423                                                                                                                                                                                                                                                                                                                                          |
| Recommendation     | **Approve.** Note a known limitation for Run 3: on narrow screens, where subcategory links are hidden, reading a subcategory marks no visible link (the parent category is not marked)                                                                                                                                                                                     |
| Owner approval     | **Required**                                                                                                                                                                                                                                                                                                                                                               |

### R2-5 — Home states (G-420)

**Exact wording:**

> **Home (G-420):** published with items says the menu is available and links to it; not published keeps the Phase 3 intro; unknown (API failure, reply outside the contract, empty publication) shows a neutral sentence. Home renders no menu content

**Status:** proposed.

**Review:**

| Aspect             | Review                                                                                                                                                                                                                                                                                                                                        |
| ------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| What it changes    | Home now fetches the menu state: **two public API calls per Home view instead of one**                                                                                                                                                                                                                                                        |
| Security / tenancy | The same canonical-slug, strict-contract fetch as the Menu tab. Home renders no menu content, so a failure only changes one sentence. Tenant states are unchanged (one 404 for unknown, suspended and retired)                                                                                                                                |
| Legal              | None identified                                                                                                                                                                                                                                                                                                                               |
| Performance        | **Halves the Home page budget per visitor address: 60 Home views per minute instead of 120.** Pinned by an e2e test; the D-037 test was moved to a one-call page with its property unchanged (recorded in the Run 2 plan §8). Visitors behind one shared address (venue Wi-Fi, carrier NAT) share that budget (G-419; Run 3 specification §6) |
| Dependencies       | G-419, G-54 (a throttled visitor sees HTTP 500), PP-04 (edge rate limiting)                                                                                                                                                                                                                                                                   |
| Recommendation     | **Approve, conditionally:** together with a decision on the G-419 options in the Run 3 specification §6. If the owner prefers the budget to Home's state-awareness, the alternative is option B there (a state-independent Home, one call), which would amend R2-5                                                                            |
| Owner approval     | **Required**                                                                                                                                                                                                                                                                                                                                  |

### R2-6 — Branding

**Exact wording:**

> **Branding:** the public contract carries the display name only, and the theme is the single platform preset (D-040 O-3). Nothing else is invented (G-422)

**Status:** proposed.

**Review:**

| Aspect             | Review                                                                            |
| ------------------ | --------------------------------------------------------------------------------- |
| What it changes    | Nothing in code; it records that no branding beyond the display name is available |
| Security / tenancy | Prevents exposure of `mediaRef` (D-048.3) and invented content                    |
| Legal              | None (no third-party imagery or trademarks introduced)                            |
| Performance        | None                                                                              |
| Dependencies       | G-16 (tenant theme schema, Phase 6), G-422, media infrastructure (not approved)   |
| Recommendation     | **Approve** as a statement of the current boundary                                |
| Owner approval     | **Required** (low risk)                                                           |

### R2-7 — Markup weight

**Exact wording:**

> **Markup weight:** repeated menu elements use named component classes built from the same tokens (`globals.css`), to reduce the size of large menu pages (G-423)

**Status:** proposed.

**Review:**

| Aspect             | Review                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| What it changes    | A styling technique: the visual result is unchanged; the design tokens are the same                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| Security / tenancy | None                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| Legal              | None                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| Performance        | Recorded at Run 2: the 2,000-item page from 6.94 MB to 5.37 MB of HTML. **Re-measured in this session** (local, one machine, three runs each). Server render of the view, without the React payload: 15 items 5.8 – 6.6 ms, 240 items 40 – 50 ms, 2,000 items 322 – 469 ms (1.74 MB markup). The delivered 2,000-item page: DOM content loaded 1.37 – 1.48 s at 1× CPU and **3.4 – 3.9 s at 4× CPU** (a constrained-phone proxy); about 44,000 DOM nodes; layout 0.98 – 1.22 s at 4× CPU; **transferred about 118 KB**. Finding: the web server already compresses responses (the Next.js default, `compress` not configured), and the synthetic large menu is highly repetitive, so real menus will compress less |
| Dependencies       | G-423; G-418 (API response, server-to-server, uncompressed)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| Recommendation     | **Approve.** Correct G-423's wording on compression in Run 3 (the page is compressed in transit by the web server; its decompressed size and DOM cost are the issue)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| Owner approval     | **Required** (low risk)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |

## 4. Summary for the owner

| ID   | Recommended disposition                                               | Separate decision needed                                 |
| ---- | --------------------------------------------------------------------- | -------------------------------------------------------- |
| R2-1 | Approve                                                               | Legal question on "from" / "price on request" (queue it) |
| R2-2 | Approve                                                               | —                                                        |
| R2-3 | Approve the mechanism; clarify wording (GF-3)                         | Draft translations: label, withhold or keep (R1-C3)      |
| R2-4 | Approve                                                               | —                                                        |
| R2-5 | Approve, conditionally on the G-419 decision (Run 3 specification §6) | G-419 option                                             |
| R2-6 | Approve                                                               | —                                                        |
| R2-7 | Approve                                                               | —                                                        |
| GF-1 | Confirm the D-050 disposition                                         | —                                                        |

Until the owner decides, R2-1 – R2-7 stay **proposed**, and the Run 2 implementation stays as
committed.
