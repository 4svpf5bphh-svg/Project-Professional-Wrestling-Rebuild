# MPR2 — Presentation rebuild (Issue #173)
Baseline ea3ba4fc96ee02d4dc94e3600e40a3e6d186d03f, released MPR1. Owner approved all 40 designs. One writer; do not start MPR3–6.

## A — Import and inventory
- [x] Verify SHA-256 manifests in all four PPW-MPR2-approved-{results,tv,ppv,office}-40.zip archives (4/9/18/9 designs, 124 design files). Record archive hashes, exact asset paths and approval versions. Preserve source references in a durable repo-accessible location for account switches, without publishing prototype fixtures to the game bundle. No replacement artwork; no copying illustrative data or prototype state into live UI.
- [x] Map each approved design to exact existing SKU/style, price, ownership and shop preview; preserve independently equipped categories, free re-equip/default, existing custom poster uploads. Arena Pulse defaults are unchanged. Confirm the existing 12 videos remain intact.
## B — Complete integrated visual implementation
- [x] Replace legacy global/overlapping cosmetic rules with scoped theme tokens and shared existing components. Results: Territory TV, Fight Night, Underground Zine V2, Retro Booker '02 V2. Match/angle/report/financial/crowd flow/management/fallout/controls and all data readable; fix dark-on-dark and light-on-light text, legacy purple borders, graph labels and button states. Keep certified disclosure rules.
- [x] TV: all nine existing premium packages, use approved event card references; retain original intro videos. Approved title stills guide MPR4 dynamic video work; no baked-in sample names, no static replacement videos. PPV: all eighteen event skins, exact approved poster identities and real edition/promotion names, preserve custom posters and existing signature motion, offscreen pause and reduced motion. Vegas Lights dedicated video retained; its dynamic title and default title refinements belong to MPR4.
- [x] Staff Office: all nine themes, same five live tabs (Staff Meeting, My Staff, Staff Market, Gorilla Position, Delegation), working agenda, contracts, controls and actual attributes. Compact financial metrics and graphs based only on actual attributes, no fabricated stats. Preserve existing effects and accessibility. Scope to office and shop preview; prevent spill into results or other routes.
- [x] Use same live rendering for KP shop preview where feasible. No extra charges, schema changes, gameplay effects, routine DB queries/provider calls or paid upgrades. Preserve newly released MPR1 rating, injury, runtime and commercial rules.
## C — Acceptance
- [x] Inventory and test all 40 plus defaults, actual signed app screenshots at 320/390/430px with short/long names, text contrast, wrapping, no clipping/overflow, selected/disabled/focus states, reduced motion, animation lifecycle, custom poster, all tabs, both managers, route changes/back/reload, purchase/equip/clear/re-equip and isolation across categories. Verify representative cross-category combinations, no full Cartesian explosion. Chromium and WebKit where available; physical iPhone owner review explicitly pending if unavailable. Compare against supplied HTML/PNG; do not declare screenshots alone sufficient.
- [x] Targeted domain/UI and PostgreSQL tests for ownership, privacy and unchanged routine SQL, plus typecheck and release build. Reuse MPR1 season evidence. Record results, skips and screenshots.
- [x] Push tested checkpoints and update CURRENT, DEVELOPMENT-LOG, active checklist and asset evidence throughout. One writer, clean handoff and verify remote head. Draft PR for owner review. No production access, merge, deployment, reset, cron or automatic advance.

The signed Chromium matrix and targeted checks passed. WebKit was unavailable because its download domains were blocked, and physical iPhone review is pending. The coordinated exact-head verification outcome is published on [draft PR #174](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/pull/174/checks). [Verification and captures](mpr2/EVIDENCE.md#signed-verification)

## Boundaries
MPR3 match editor, MPR4 intro typography/animation and reveal changes, MPR5 rival/news/notification changes, MPR6 fresh World are retained in ROAD-TO-MULTIPLAYER.md and await separate direction. Do not silently omit those items or implement them in this assignment.

## Approved transfer archives (owner supplies in Codex chat)
The original ZIPs were imported and are represented by the checked-in references and manifests. See [asset evidence](mpr2/EVIDENCE.md). Whole-archive SHA-256:
- PPW-MPR2-approved-results-40.zip: bec42a98d38d0c74a424ae8cdc883c29b829b119fbcefd76dedf317d2a51651e
- PPW-MPR2-approved-tv-40.zip: a5a0c032fc2488b410442a11d18e32d041a2aaa18125f57930a2603f2bf2feaf
- PPW-MPR2-approved-ppv-40.zip: e40eeed1aea11adcd5c0b3d21790ecdd2472c665c87884de64aede71c0d80dec
- PPW-MPR2-approved-office-40.zip: cf40795387d4b0ed61e4fb253053f36a3b959d3c19198d236242852e0c92e1d6


## Verify committed references

Run `python3 scripts/import-mpr2-designs.py` from the branch checkout. The verified import checkpoint `d9fb3dc20d0cacc113650bdb8b45d5dffabc8edc` made these files available without attachments.


## Owner review correction

- [x] Compare all 18 PPV prototypes and restore the approved artwork, decorative layers and framing across the shared poster renderer.
- [x] Compare all nine Staff Office, four Results and nine TV approved references. Correct the Office mastheads and agenda cards, Results opening, match and summary, and the TV title and edition footer.
- [x] Publish [side-by-side approved and signed screenshots](mpr2/fidelity/README.md) for all 40 designs.

The exact-head hosted verification and final result are recorded on [draft PR #174](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/pull/174/checks).
