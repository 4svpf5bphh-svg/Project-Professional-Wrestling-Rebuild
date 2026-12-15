# MPR10.1 release candidate evidence

## Checkpoints

| Remote commit | Evidence |
| --- | --- |
| `d8a1a95cebde27b71ede4a43e37984211741861c` | Prepared checkpoint. Verify rebuild [49541170133](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/actions/runs/49541170133) passed. |
| `a8a247189fba5d072286ab8e72bfdabc7a627337` | Genesis-only roster boundary. Authentic hosted PostgreSQL and two-manager browser workflow [49551810661](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/actions/runs/49551810661) passed. |
| `0d05f7816655a6cc8862e2901dfea440eecb4131` | Approved alternate-universe promoter identities, shared voices, portraits and films. Authentic hosted workflow [49552717581](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/actions/runs/49552717581) passed. |

The integrated checkpoint includes the 13 authenticated Genesis calendars, annual PPV capacity and scheduling, selected Right Hand guidance, annual comparison instrumentation and the separate exact-ID art approval workflow. Final matched annual, signed mobile and hosted results are recorded against the candidate that actually ran them.

## Prospective saved-World calendar review

`PPW_PLAYTEST_DB_URL=<loopback PPW disposable URL> npx tsx scripts/mpr10-1-calendar-preview.ts <world-id>` prints the exact upcoming-season names and dates, existing television names and protected-company reasons with a read-only transaction. It preserves the current season and holds human-controlled companies, non-AI companies, custom series or companies with next-year plans or booked cards. CWA retains owner control over Ascension, Armageddon, Showdown, Extreme Warfare and The Lottery. Existing saved Worlds continue to use their existing series and editions. Any release adoption of the prospective mapping is a separate operator decision. Stable ID and exact approved alias determine the proposed content. Original Northstar Pro and Crown Pro retain their fictional promoter names, with no new portrait substitution. Original RCW, NCW and Apex Alliance keep their identities and use the Mercer, Sterling and Kane personas.

STARDOM uses 5STAR Grand Prix Final. Annual dates are simulated. WWE's Fastlane and Clash were added to or normalized in the named slate and events were spaced to preserve the three-week rule. The authentic founder seasons are independent of subsequent deterministic World Lock adjustments. No new television income, paid provider call or polling path was added.

## Approved media

Verified ZIP SHA-256 `c2d92993b0c829a9ad46d27d2cc3353967468627cc5109ceac5adadca3ab3858`. Both included manifests are copied unmodified. All ten WebPs decode at 480 × 640. Only Five-Star and Legend films were replaced. Both decode as 540 × 960 H.264/AAC, fast-start, 8.042 seconds. The original master hashes listed in the manifests are provenance metadata because those master files were outside the ZIP. The 12 runtime media files total 3,778,273 bytes. Source and built verification check the exact files. The owner approved the promoter imagery for the private hobby game. Wider use requires a separate rights review.

## Wrestler and Legend approval

[Screened review and exact hashes](portraits/SCREENED-APPROVAL.json). 184 staged wrestler and manager portraits await individual approval. The eight recommended v2 Legend candidates are Doink, Pillman, Kane, Shamrock, Piper, Brody, Blanchard and Gagne. Dusty's current restoration is held for its rough edges around the hat. Foley retains the original while a suitable prime-era source is pending. Undertaker retains the original. 114 missing or questionable identities remain unresolved and 344 external portrait checks are technical only. No staged wrestler or Legend images are active.

For a batch, record owner approval for the exact stable ID and SHA-256 in a copy of the reviewed manifest. Run `npx tsx scripts/mpr10-1-portrait-bulk-import.mts --screened-approval=<copy.json>` for the default dry run. With approval, repeat with `--apply`. The importer verifies approved file bytes, dimensions, attribution and Legend source bytes, refuses replacements of existing approved overlays, and publishes the stable-ID registry atomically. An isolated batch commit can be reverted independently. Original images and collectible cards are retained. The existing ZIP importer remains available for staging separately supplied images. Release verification includes approved overlay hashes.

No production operation, deployment, World reset or cron activation is part of this candidate.
