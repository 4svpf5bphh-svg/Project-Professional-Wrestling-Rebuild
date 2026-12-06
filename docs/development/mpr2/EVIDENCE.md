# MPR2 presentation evidence

## Approved design intake

Imported on 2026-12-06 from the four owner-supplied originals. The existing importer checked the pinned ZIP SHA-256 values in the [assignment](../MPR2-PRESENTATION.md#approved-transfer-archives-owner-supplies-in-codex-chat), manifest approval flags, safe paths, exact counts and each file hash. Running `python3 scripts/import-mpr2-designs.py` against the extracted directory independently passed.

| Category | Approved skins | Design files | Exact paths, file digests and approval metadata |
| --- | ---: | ---: | --- |
| Results | 4 | 16 | [Manifest](../../design/mpr2-approved/results/manifest.json) |
| TV | 9 | 27 | [Manifest](../../design/mpr2-approved/tv/manifest.json) |
| PPV | 18 | 54 | [Manifest](../../design/mpr2-approved/ppv/manifest.json) |
| Office | 9 | 27 | [Manifest](../../design/mpr2-approved/office/manifest.json) |

The extracted design files can be verified directly from the branch checkout. The importer also preserves three metadata files for each category. Game UI and runtime media are outside this checkpoint.

## Catalogue and integration

The reference-only checkpoint was verified at remote `d9fb3dc20d0cacc113650bdb8b45d5dffabc8edc`. All 40 manifest style IDs map directly to the existing SKU prefixes below. The Results edition header, TV frame, PPV poster and Staff Office presentation are used by their live surfaces and the respective Kayfabe Desk previews.

| Category | SKU from manifest style ID | One-time KP | Default |
| --- | --- | ---: | --- |
| Results | `RESULTS_<style>` | 1,000 | Arena Pulse report |
| TV | `BROADCAST_<style>` | 1,500 | Arena Pulse event card and intro |
| PPV | `POSTER_<style>` | 1,250 | Standard event artwork |
| Office | `STAFF_OFFICE_<style>` | 1,250 | Arena Pulse Staff Office |

The nine TV event-card background JPEGs in `apps/web/public/assets/mpr2-tv/` are byte-for-byte extracts of the embedded background in each approved TV preview, 461,986 bytes in total. Each opens only with the selected TV card. The 12 approved video files passed the existing release verifier (28,242,847 bytes). PPV effects remain in the existing animation renderer, and custom posters retain their existing priority. The office reuses actual roster attributes and financial projections. No source HTML or screenshot is loaded at runtime.

`npm run typecheck` and `npm run web:release` passed during integration. The 25 focused cases passed against a fresh disposable PostgreSQL schema through 0221, covering account ownership, certification, staff and video identity. A reused local template initially lacked required columns and tables. The new migrated database resolved that setup failure. See the signed verification results below.

## Signed verification

`milestone17-mpr2.spec.ts` passed in Chromium against migrated disposable PostgreSQL. The two signed managers exercised all 40 equipped skins and the four defaults. The evidence comprises 153 captures, including each skin at 320, 390 and 430 CSS pixels, every Office meeting at 390 pixels, and the Results crowd graph. The Office run measured at least 4.5:1 for each palette’s employee names and agenda status on the meeting cards. The capture review exposed the previous light-on-light text in the paper palettes. The shared staff stylesheet now uses the active Office text and surface colours for those labels, disclosure indicators, dossiers and recommendations. The live Results combinations used a short event name and a long PPV edition name. All nine TV backdrops decoded from the release bundle, and the cards retained live show and promotion names.

- [Ringside reports and crowd flow](captures/ringside-390.webp)
- [TV packages](captures/tv-390.webp)
- [PPV posters](captures/ppv-390.webp)
- [Staff Office meetings](captures/office-390.webp)

The signed fixture exercised all five Office sections for every theme with zero extra card API requests from tab changes. The same completed TV card held to five SQL statements per read and zero write rows across the default and themed views. The fixture accounted for all 40 entitlements at their existing prices. Clearing and reapplying an owned Results skin cost zero KP. The second manager retained independent Arena Pulse choices. The host recorded zero external provider calls. The release diff contains no changes to domain, database, migration or API code. The released MPR1 season and operating evidence remains the simulation calibration baseline.

The focused Chromium checks passed for the corrected Results contrasts, renamed PPV isolation, offscreen and reduced-motion poster behaviour, all PPV shop previews and TV label contrast. Both existing signed custom-poster scenarios passed in separate workers, including confirmed Week 46 edition attachment and cross-manager denial. The release build verified all 12 intros. Typecheck and standalone reference verification passed.

WebKit installation returned HTTP 403 for the Playwright download endpoints. Chromium screenshots use mobile viewports. Physical iPhone standalone and Safari review remains pending. The coordinated exact-head workflow is tracked on [draft PR #174](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/pull/174/checks), which publishes the full capture set under the Premium Edition evidence artifact.


## Owner visual correction

The prior review head `258526199069af2456b624107b666d385feb76e6` passed 240 integrated steps. The owner requested greater fidelity to the approved artwork and layouts. The PPV asset checkpoint uses the 18 approved `svg.storm-art` source layers from `docs/design/mpr2-approved/ppv/ppv/` as local SVG images under `apps/web/public/assets/mpr2-ppv/` (59,501 bytes total). HTML parsing restores SVG element and attribute case before XML serialization. Each layer has its own document, so local gradients and patterns remain independent across cards. The existing viewport-observed signature animations remain separate from the approved static artwork.

The correction checkpoints were `36c6b3c8b476c3d219ddd2f1c4e816ed68263b97` for the PPV SVG artwork and `82e765a527f31149fdc4a52bfc1d669e34e2eec0` for Office, Results and TV. The final candidate also uses the full-size poster title for the signed Ringside opening, restores the approved Empire and Thunder Strike title rules, and updates the older browser assertions to the approved Results edition copy.

All 18 PPV, nine Office and nine TV prototypes and approved opening or meeting screenshots were compared. All four Results skins were reviewed against their approved opening, match and summary screenshots. The [side-by-side gallery](fidelity/README.md) pairs them with the signed game. Its Results sheets use a true five-segment Ascension report and show the main event, official audience, crowd flow and management brief. The signed fixture uses actual state from a disposable World. Wrestler initials appear when the external portrait source is unavailable.

Typecheck, the approved-media release build, the 37 focused Chromium checks and both separately run signed custom-poster cases passed locally. The two-manager catalogue case captured 176 screenshots across 320, 390 and 430 CSS pixels. It verified all 40 entitlements at their existing prices, successful local artwork decoding, scoped equip and re-equip, no extra workspace request for Office tabs, five SQL statements and zero changed rows on repeated signed Results reads, and zero external provider calls. The hosted integrated gate and its complete artifact are tracked on [draft PR #174](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/pull/174/checks).
