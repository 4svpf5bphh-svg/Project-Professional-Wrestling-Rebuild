# MPR10 Portrait Audit Manifest & Retrieval Guide

## Files in this directory
- `portrait-inventory.csv` — Complete deduplicated CSV of all **786** canonical identities (643 active/market Genesis wrestlers + 143 Legend Vault identities), including stable ID, division, promotion/status, aliases, resolved path, disk dimensions/bytes, audit status, priority, reason, and exact proposed replacement filename.
- `PRIORITY-REPLACEMENTS.md` — Actionable prioritized list for owner replacement supply:
  - **P1A**: 6 local Legend portraits with severe crop (head cropped off) or baked PNG checkerboard backgrounds.
  - **P1B**: 139 major-promotion active wrestlers missing portraits (initials fallback).
  - **P2A**: 12 local Legend portraits with unmasked white boxes or secondary crop flaws.
  - **P2B**: 42 smaller/regional active wrestlers missing portraits.
  - **P3**: 118 free-agent / unassigned market talent missing portraits (in CSV).
- `contact-sheets/legends-local-sheet-01.jpg` through `legends-local-sheet-04.jpg` — Readable 6x6 visual contact sheets covering **143/143** local Legend portraits (`480x624` WebP).

## Coverage & Visual Assessment Disclosure
- **Local Legend portraits (`apps/web/public/assets/legends/*-portrait.webp`)**: 143/143 machine-checked (dimensions, file integrity) AND 143/143 visually inspected via the four contact sheets above.
- **Remote Wikimedia Commons active/market portraits (`src/ui/wrestler-portrait.ts`)**: 344/643 catalogued with credited Wikimedia filenames and licences. Because this remote Antigravity environment does not permit outbound HTTP requests to `commons.wikimedia.org`, remote Commons thumbnails were **not** visually inspected in this session. Verify remote availability and licence metadata via the existing GitHub Actions workflow `.github/workflows/portrait-audit.yml` (`npm run portraits:audit` / `scripts/audit-portraits.ts`) and inspect Commons crops during owner review.
- **Asset rights & workflow**: No images were scraped, generated, or substituted. Good existing portraits are preserved untouched. Supply owner-approved replacements using the exact proposed filenames listed in `PRIORITY-REPLACEMENTS.md`.
