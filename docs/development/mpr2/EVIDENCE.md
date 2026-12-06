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

`npm run typecheck` and `npm run web:release` passed during integration. The 25 focused cases passed against a fresh disposable PostgreSQL schema through 0221, covering account ownership, certification, staff and video identity. A reused local template initially lacked required columns and tables. The new migrated database resolved that setup failure. Browser contrast fixes and signed matrix verification are in progress.
