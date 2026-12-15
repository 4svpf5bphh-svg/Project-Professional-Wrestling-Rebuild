# MPR10.1-A Portrait Collection & Restoration Progress Ledger

- **Branch**: `multiplayer-readiness/mpr10-1-authenticity-assets`
- **Base prepared checkpoint**: `3fb0c11c77a6dc4d75c77ffe593a2a997cfb358d`
- **Immutable source inventories**:
  - `MISSING-PORTRAITS.csv`: 304 rows
  - `EXTERNAL-PORTRAITS-TO-VERIFY.csv`: 344 rows
  - `LEGEND-RESTORATIONS.csv`: 11 rows
- **Machine-readable ledger**: `portrait-collection-ledger.json`
- **Generated CSV/JSON deliverables**: `portrait-collection-progress.csv`, `external-verification-results.csv`, `candidate-references.csv`, `unresolved-owner-list.csv`, `staged-eligible-manifest.json`
- **Staged eligible local WebPs (outside live bundle, pending owner approval)**: `staged-eligible/`

## Completed Batches

1. **Batch 1 — Tooling + P1 CWA + P2 Live additions + AEW + ROH + CMLL (24 identities)**:
   - Built reusable collector (`scripts/mpr10-1-portrait-collector.mts`), offline safe ZIP bulk importer (`scripts/mpr10-1-portrait-bulk-import.mts`), shared pipeline library (`scripts/lib/portrait-pipeline.ts`), and 5 fixture-based automated tests (`tests/mpr10-1-portrait-pipeline.test.ts`).
   - Verified 21/21 portrait tests + `npm run typecheck` (0 errors).
   - Collected 17 freely licensed Commons portraits staged as `480x624` WebP (`ELIGIBLE_LOCAL_FILE_PENDING_APPROVAL`), including P1 CWA (`Cara Noir`, `MIRAI`), P2 Live managers (`Paul Heyman`, `Prince Nana`), AEW (2), ROH (3), CMLL (8).
   - Flagged 3 fictional/custom identities (`Aria Voss`, `Rex Rhodes`, `Iziah Hunter`) as `FICTIONAL_CUSTOM`.
   - Caught 1 duplicate-image collision in AEW as `AMBIGUOUS_IDENTITY` and 3 CMLL `NO_ASSET`.
2. **Batch 2 — P2 Contracted at Genesis: NJPW (42 identities)**:
   - Collected 32 freely licensed Commons portraits staged as `480x624` WebP (`ELIGIBLE_LOCAL_FILE_PENDING_APPROVAL`), 10 `NO_ASSET`.
   - Cumulative missing track: 49 `ELIGIBLE_LOCAL_FILE_PENDING_APPROVAL`, 3 `FICTIONAL_CUSTOM`, 1 `AMBIGUOUS_IDENTITY`, 13 `NO_ASSET`, 238 `PENDING`.
3. **Batch 3 — P2 Contracted at Genesis: NXT (42 identities)**:
   - Collected 13 freely licensed Commons portraits staged as `480x624` WebP (`ELIGIBLE_LOCAL_FILE_PENDING_APPROVAL`), 1 `CANDIDATE_LINK_ONLY`, 28 `NO_ASSET`.
   - Cumulative missing track (108/304): 62 `ELIGIBLE_LOCAL_FILE_PENDING_APPROVAL`, 1 `CANDIDATE_LINK_ONLY`, 3 `FICTIONAL_CUSTOM`, 1 `AMBIGUOUS_IDENTITY`, 41 `NO_ASSET`, 196 `PENDING`.
4. **Batch 4 — P2 Contracted at Genesis: STARDOM (32 identities)**:
   - Collected 28 freely licensed Commons portraits staged as `480x624` WebP (`ELIGIBLE_LOCAL_FILE_PENDING_APPROVAL`), 4 `NO_ASSET`.
   - Cumulative missing track (140/304): 90 `ELIGIBLE_LOCAL_FILE_PENDING_APPROVAL`, 1 `CANDIDATE_LINK_ONLY`, 3 `FICTIONAL_CUSTOM`, 1 `AMBIGUOUS_IDENTITY`, 45 `NO_ASSET`, 164 `PENDING`.
5. **Batch 5 — P2 Contracted at Genesis: WWE (27) + TNA Wrestling (22) = 49 identities (completes all P1 & P2)**:
   - WWE: 22 `ELIGIBLE_LOCAL_FILE_PENDING_APPROVAL`, 5 `NO_ASSET`.
   - TNA Wrestling: 15 `ELIGIBLE_LOCAL_FILE_PENDING_APPROVAL`, 7 `NO_ASSET`.
   - Cumulative missing track (189/304): 127 `ELIGIBLE_LOCAL_FILE_PENDING_APPROVAL`, 1 `CANDIDATE_LINK_ONLY`, 3 `FICTIONAL_CUSTOM`, 1 `AMBIGUOUS_IDENTITY`, 57 `NO_ASSET`, 115 `PENDING` (all P3 Market).
6. **Batch 6 — P3 Market 1/3 (40 identities)**:
   - Collected 29 `ELIGIBLE_LOCAL_FILE_PENDING_APPROVAL`, 1 `CANDIDATE_LINK_ONLY`, 1 `AMBIGUOUS_IDENTITY`, 9 `NO_ASSET`.
   - Cumulative missing track (229/304): 156 `ELIGIBLE_LOCAL_FILE_PENDING_APPROVAL`, 2 `CANDIDATE_LINK_ONLY`, 3 `FICTIONAL_CUSTOM`, 2 `AMBIGUOUS_IDENTITY`, 66 `NO_ASSET`, 75 `PENDING`.
7. **Batch 7 — P3 Market 2/3 (40 identities)**:
   - Collected 29 `ELIGIBLE_LOCAL_FILE_PENDING_APPROVAL`, 1 `AMBIGUOUS_IDENTITY`, 10 `NO_ASSET`.
   - Cumulative missing track (269/304): 185 `ELIGIBLE_LOCAL_FILE_PENDING_APPROVAL`, 2 `CANDIDATE_LINK_ONLY`, 3 `FICTIONAL_CUSTOM`, 3 `AMBIGUOUS_IDENTITY`, 76 `NO_ASSET`, 35 `PENDING`.
8. **Batch 8 — P3 Market 3/3 (35 identities — completes all 304 missing portraits)**:
   - Collected 25 `ELIGIBLE_LOCAL_FILE_PENDING_APPROVAL`, 10 `NO_ASSET`.
   - **Missing track complete (304/304)**: **210 `ELIGIBLE_LOCAL_FILE_PENDING_APPROVAL`**, 2 `CANDIDATE_LINK_ONLY`, 3 `FICTIONAL_CUSTOM`, 3 `AMBIGUOUS_IDENTITY`, 86 `NO_ASSET`, 0 `PENDING`.
9. **Batch 9 — External Verification 1/7 (50 identities)**:
   - 50/50 `VERIFIED_EXISTING` (metadata + actual thumbnail decode + SHA256 + blur score). Cumulative external: 50/344 verified, 294 `PENDING`.

10. **Batch 10 — External Verification 2/7 (50 identities)**:
   - Cumulative external (100/344): {"VERIFIED_EXISTING":100,"PENDING":244}.

11. **Batch 11 — External Verification 3/7 (50 identities)**:
   - Cumulative external (150/344): {"VERIFIED_EXISTING":150,"PENDING":194}.

12. **Batch 12 — External Verification 4/7 (50 identities)**:
   - Cumulative external (200/344): {"VERIFIED_EXISTING":200,"PENDING":144}.

13. **Batch 13 — External Verification 5/7**:
   - Cumulative external (250/344): {"VERIFIED_EXISTING":250,"PENDING":94}.

14. **Batch 14 — External Verification 6/7**:
   - Cumulative external (300/344): {"VERIFIED_EXISTING":300,"PENDING":44}.

15. **Batch 15 — External Verification 7/7**:
   - Cumulative external (344/344): {"VERIFIED_EXISTING":344}.
16. **Batch 16 — Legend Restorations (11) + Contact Sheets (9) + Final Verification**:
   - Verified exact SHA256 of all 11 deployable Legend portraits (`PPW_Legends_Fixed.zip` overlay for Dusty Rhodes & Mick Foley; `apps/web/public/assets/legends/` for the other 9).
   - Produced 10 non-destructive pixel-restored `480x624` WebP samples in `restorations/` (`RESTORED_PENDING_APPROVAL`) + side-by-side before/after sheet (`restorations/legends-11-before-after.webp`) + `restorations/restoration-manifest.json`.
   - Marked Dusty Rhodes (`legend:dusty-rhodes:0`) as `NEEDS_MANUAL` (original preserved untouched because his white cowboy hat merges directly with the baked checkerboard/gold vignette); noted Mick Foley physical top-of-head crop and Undertaker ring-rope framing cannot be invented without owner replacements.
   - Generated 9 visual contact sheets (`contact-sheets/eligible-staged-sheet-01.webp` through `09.webp`) covering all 210 staged eligible portraits.
   - Passed 27/27 automated portrait tests (`tests/mpr10-1-portrait-pipeline.test.ts`, `tests/wrestler-portrait.test.ts`, `tests/legend-portrait-assets.test.ts`, `tests/portrait-credits.test.ts`) and `npm run typecheck` (0 errors).

## Next Unfinished Batch / Handover
- **All 659 identities across all 3 tracks (304 missing + 344 external + 11 Legend restorations) have been processed.**
- **Owner review & Codex integration next**:
  1. Owner visually reviews the 9 staged contact sheets (`contact-sheets/eligible-staged-sheet-01..09.webp`, 210 freely licensed portraits) and `restorations/legends-11-before-after.webp` (10 restored Legend samples + Dusty Rhodes manual).
  2. Owner supplies approved ZIP batches for the remaining 94 unresolved missing identities listed in `unresolved-owner-list.csv` (86 `NO_ASSET`, 3 `AMBIGUOUS_IDENTITY` tag-team solo photos, 2 `CANDIDATE_LINK_ONLY`, 3 `FICTIONAL_CUSTOM`), plus Dusty Rhodes (and optionally uncropped Mick Foley / Undertaker), plus the 10 separately approved promoter portraits ZIP for Codex integration.
  3. Codex runs `scripts/mpr10-1-portrait-bulk-import.mts` on owner-approved assets and wires static local resolver/overlay updates upon explicit approval.

---

## MPR10.1-A2 Progress

1. **A2 Batch 1 — Six Owner-Directed Roster Exclusions + Disposable Tests**:
   - Implemented canonical 6-ID exclusion module (`src/domain/owner-roster-exclusions.ts`): `person-0003` Angel, `person-0245` OSKAR, `person-0554` Metálica, `person-0555` Valkyria (retaining Lyra Valkyria), `person-0266` AJ Francis, `person-0398` Elijah Holyfield; retained Matthew Jackson (`person-0200`) and Nicholas Jackson (`person-0355`).
   - Wired `filterExcludedGenesisSource` into `projectOriginalGenesis` (omits excluded people, personas, contracts, affiliations, team memberships, and teams left with `< 2` members with zero dangling references; canonical playable population 637), updated `import-original-genesis.ts` manager seeding, `playtest-preview-readiness.ts` floor (637), and `retired-staff-succession.ts` resurrection guard.
   - Implemented safe prospective existing-world preview/retirement adapter (`src/db/owner-roster-exclusion.ts`) using `RETIRED` semantics only when no active signed contract, active title reign, or open draft/submitted booking blocks removal (defers active obligations, preserves all history/IDs/ledgers, idempotent).
   - Marked the 6 IDs `OWNER_REMOVED` in `portrait-collection-ledger.json`, removed their 6 staged candidate WebPs, excluded them from `unresolved-owner-list.csv` and `staged-eligible-manifest.json` (active missing scope: 298 — 204 retained staged candidates pending visual audit + 94 unresolved).
   - Verified 10/10 tests (`tests/mpr10-1-owner-roster-exclusions.test.ts` + `tests/mpr10-1-portrait-pipeline.test.ts`) and `npm run typecheck` (0 errors).
2. **A2 Batch 2 — Visual Audit of All 9 Contact Sheets + Collector Hardening**:
   - Visually inspected all 204 retained staged candidates across sheets 01–09.
   - Hardened `evaluateCandidateQuality` in `scripts/lib/portrait-pipeline.ts` and `scripts/mpr10-1-portrait-collector.mts` to reject engravings, stamps, drawings, masks-without-wearer, multi-person tag-team/group photos, unrelated sports (NFL/football/etc.), undersized images, and single-word non-wrestling namesakes; added regression tests (11/11 passing, `typecheck` clean).
   - Flagged 21 visually defective candidates as `NEEDS_CORRECTION` and moved them out of `staged-eligible/` into `staged-questionable/` (including multi-person group shots Matthew Jackson, Gurv Sihra, Isiah Kassidy, Jacked Jameson, "Big Boom!" A.J.; unmasked/wrong personas Bravo Americano, Rayo Americano, El Clon; blurry/distant/casual Averno, BDE, El Grande Americano, Flammer, Fuwa-chan, Ruaka, Hologram, La Parkita, Odinson, Turbo Floyd, Super Crazy, Tyler Breeze, Zak Knight).
   - Retained 183 visually clean staged candidates (`ELIGIBLE_LOCAL_FILE_PENDING_APPROVAL`, including Cara Noir, MIRAI, Paul Heyman, Prince Nana, and Tavion Heights noted as improvement candidate per owner direction).
3. **A2 Batch 3 — Solo Commons Second Pass, File-Title Hardening, & Official Promotion Roster Sweep**:
   - Tightened `evaluateCandidateQuality` to require wrestler name tokens in the Commons file title itself (preventing opponent-caption mismatches such as rejecting a Daniel Garcia photo whose description mentioned Isiah Kassidy), with regression test (11/11 passed, `typecheck` clean).
   - Recovered visually verified solo portrait `Turbo Floyd (cropped).jpg` (`staged-eligible/turbo-floyd-portrait.webp`), bringing visually clean staged candidates to **184**.
   - Ran single polite pass across 6 accessible official promotion roster indexes (`scripts/mpr10-1-promotion-roster-sweep.mts`): STARDOM (57 extracted), WWE/NXT (114), TNA Wrestling (35), CMLL (182), ROH (16), NJPW (0 static HTML); matched 9 unresolved/needs-correction identities to verified official promotion profile URLs (`CANDIDATE_LINK_ONLY` with `OFFICIAL_PROMOTION_ROSTER_UNVERIFIED_RIGHTS`, zero unauthorized bytes stored).
   - Current missing track (304 total; 298 active): **184 `ELIGIBLE_LOCAL_FILE_PENDING_APPROVAL`**, 20 `NEEDS_CORRECTION`, 3 `AMBIGUOUS_IDENTITY`, 7 `CANDIDATE_LINK_ONLY`, 3 `FICTIONAL_CUSTOM`, 81 `NO_ASSET`, 6 `OWNER_REMOVED`.
4. **A2 Batch 4 — Revised Legend Restorations (v2), Separate Questionable Sheet, & Final Verification**:
   - Archived v1 Legend comparison sheet & manifest in `restorations/v1/` for direct comparison.
   - Upgraded `scripts/mpr10-1-restore-legends.py` to v2: consistent large top-anchored upper-body framing eliminating empty headroom and tiny floating figures on **Doink the Clown**, **Ken Shamrock**, **Roddy Piper**, **Verne Gagne**, **Brian Pillman**, **Tully Blanchard**, **Bruiser Brody**, and **Kane**; added hat-preserving mask for **Dusty Rhodes** (100% of white cowboy hat preserved, baked checkerboard removed); retained **The Undertaker** original deployable asset untouched (`VERIFIED_EXISTING` per owner direction); preserved **Mick Foley** original pending prime-era 1997–99 Mankind owner source (`NEEDS_MANUAL`, no invented pixels).
   - Generated revised visual comparison sheet (`restorations/legends-11-before-after.webp`), 8 clean staged eligible contact sheets (`contact-sheets/eligible-staged-sheet-01..08.webp`, 184 portraits), and 1 separate questionable contact sheet (`contact-sheets/questionable-needs-correction-sheet.webp`, 20 portraits).
   - Verified 33/33 automated tests (`tests/mpr10-1-owner-roster-exclusions.test.ts`, `tests/mpr10-1-portrait-pipeline.test.ts`, `tests/wrestler-portrait.test.ts`, `tests/legend-portrait-assets.test.ts`, `tests/portrait-credits.test.ts`) and `npm run typecheck` (0 errors).

### A2 Complete — Ready for Owner Review & Codex Integration
- **No unfinished automated batches remain.**
- **Final Active Counts**:
  - Missing track (304 original: 6 `OWNER_REMOVED`, 298 active): **184 `ELIGIBLE_LOCAL_FILE_PENDING_APPROVAL`** (visually audited clean), **20 `NEEDS_CORRECTION`** (separated in `staged-questionable/` + `questionable-needs-correction-sheet.webp`), **3 `AMBIGUOUS_IDENTITY`** (Nicholas Jackson, Harv Sihra, Marq Quen), **7 `CANDIDATE_LINK_ONLY`** (official promotion roster / Wikipedia links, zero unauthorized bytes stored), **3 `FICTIONAL_CUSTOM`** (Aria Voss, Rex Rhodes, Iziah Hunter), **81 `NO_ASSET`** -> **114** total rows in `unresolved-owner-list.csv` (excluding the 6 `OWNER_REMOVED` IDs).
  - External track (344): **344/344 `VERIFIED_EXISTING`** (technically decoded & metadata-verified; visual certification remains separate).
  - Legend restoration track (11): **9 `RESTORED_PENDING_APPROVAL`** (v2), **1 `VERIFIED_EXISTING`** (Undertaker retained untouched), **1 `NEEDS_MANUAL`** (Mick Foley prime-era Mankind).
- **Deferred to Codex**: integration of owner-approved batches via `scripts/mpr10-1-portrait-bulk-import.mts`, the 10 separately held approved promoter portraits ZIP, and any release-gated prospective existing-world exclusion dry-run/apply via `src/db/owner-roster-exclusion.ts`.

## Owner-directed follow-up
A2 is the next scoped assignment: [ANTIGRAVITY-A2.md](ANTIGRAVITY-A2.md). Historical counts above describe A1, not approved final artwork. Six exact playable identities are to be excluded; no production changes. Prioritize correction and remaining sources, not a repeat of A1.
