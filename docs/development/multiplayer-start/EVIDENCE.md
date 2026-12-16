# MPR11 integrated beta · verification and handover

## Final roster and portraits · owner-directed MPR11 integration

Resume `artwork/mpr11-final-roster-and-portraits`, branched from the verified
artwork tip `5c293c1262b1ca110834789292bf7d1fbe074993`. The owner ZIP
supersedes the earlier 94-person retention and sourcing instructions. Apply
[the private import procedure](PRIVATE-PORTRAIT-IMPORT.md) in the owner workspace.
The public branch contains the reusable importer and the approved fresh Genesis
decisions. Release, deployment and any real World reset require separate owner
authorisation.

### Authentic Genesis · seed 20261019

All 70 supplied IDs matched the factory by stable ID and name. The six older
exclusions are included in the total of 76. The fresh pool contains 567
wrestlers (386 men and 181 women), plus the two existing manager-only seeds.
The 94-person audit slate splits into 70 exclusions and 24 retained wrestlers.
The 24 have four existing public overlays and 20 new private overlays.
The complete 18-photo batch covers 16 other roster people and two Legends.

The table counts unique wrestlers with opening booking rights per promotion,
including limited dates and explicit parent affiliations. A shared wrestler
can appear in multiple rows. For any selected founding pair, each selected
independent opens at 16 (10 men, six women). The other rows apply in ordinary
Genesis and to the unselected promotions in each of the ten checked pairs.

| Promotion | Men | Women | Total |
| --- | ---: | ---: | ---: |
| WWE | 92 | 43 | 135 |
| AEW | 45 | 19 | 64 |
| NJPW | 50 | 0 | 50 |
| NXT | 27 | 10 | 37 |
| TNA Wrestling | 20 | 15 | 35 |
| CMLL | 17 | 9 | 26 |
| ROH | 17 | 9 | 26 |
| STARDOM | 0 | 42 | 42 |
| Northstar Pro | 12 | 6 | 18 |
| Crown Pro | 12 | 5 | 17 |
| Revolution Championship Wrestling | 12 | 5 | 17 |
| Northstar Championship Wrestling | 12 | 6 | 18 |
| Apex Alliance | 12 | 6 | 18 |

The imported World had 440 contracts, 355 affiliations, 567 personas, 12 tag
teams with 24 memberships, 13 standings and 26 inaugural vacancies. The fresh
source carries no faction membership or staff-succession rows. The ordinary
staff succession regression passed. All remaining original IDs and unchosen
contract terms matched the source after the exact exclusions. The two parent
companies' rights passed the affiliate booking and date-consumption test.

### CMLL contracts

The owner confirmed a starting roster of 26 after verifying that all 21
incumbent deals survive the exclusion slate. The five new contracts are
`LIMITED_NON_EXCLUSIVE`, Weeks 1–13 inclusive, with five appearances each.
All five were active and had no signed rights or conflicts with the founding
allocation, two developmental prospects or the Right Hand menus.

| Wrestler | Role | Weekly guarantee | Per appearance |
| --- | --- | ---: | ---: |
| Dark Silueta | Lower Card | $1,756 | $5,894 |
| Atlantis Jr. | Mid Card | $1,613 | $5,416 |
| India Sioux | Mid Card | $2,134 | $6,638 |
| Flip Gordon | Mid Card | $1,779 | $5,972 |
| Titán | Upper Card | $1,581 | $5,306 |

India Sioux clears the acceptance threshold at the existing competitive market
rate. Titán clears it at Upper Card using the standard market rate. Week-one
cash is $5,631,706 with zero debt. The five agreements add $8,863 weekly wages
and up to $146,130 in date fees, with zero signing bonuses, for a $261,349
maximum. All existing and added contracts plus 13 weeks of fixed overhead
total $2,690,077 in the conservative cash check, leaving $2,941,629 before
any revenue. The check does not require forecast event income. Ordinary
competitive recruitment continues to use the established bidder limits.

### Local verification

- All ten founding pairs derived from the authentic pinned export and passed
  full Genesis projection. The PostgreSQL founding journey passed through the
  fifth seat, including tenure protection, protected AI rights and competing
  bids. PostgreSQL also passed ordinary Genesis, contract settlement,
  affiliate booking, championship creation and retired-staff succession.
- The ordinary fresh World published all five opening weeks in disposable
  PostgreSQL. All 13 promotions certified each week. Across 48 shows there
  were 203 matches. NXT booked 4–5 matches on each scheduled card, CMLL
  3/2/3, TNA 4–5, NJPW 5–6 and STARDOM five. CMLL used a new India Sioux
  date and closed Week 5 with $5,433,140 and zero debt. Its Week 3 card was
  two matches. The opening run measures short-term viability.
- The original owner ZIP passed dry run, apply and identical repeat. All
  source hashes and 235 private-bundle overlay hashes passed, with all 197
  public overlays and 95 original Legend assets retained. Chromium verified
  all 38 images through the dossier renderer at 320, 390, 430 and 1024 px.
  The check covered image decode, layout bounds, credit links and stable-ID
  resolution, including both Legend overrides. The smallest supplied crop
  is 141 × 188. The build preserves the input resolution limit.
- Focused local suites, TypeScript and the public and private release builds
  passed. Exact-tip hosted checks are tracked on the integration branch.


## Earlier founding integration evidence

Single writer on `multiplayer-start/founding-roster-audit`, continuing from `458b310e00d2a348e4c25873373aa3aa14a58db2`. The [checkpoint rebuild](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/actions/runs/49640462944) passed both jobs after the 0248 repair. That push did not trigger authentic Genesis. The earlier syntax failure belongs to its parent.

## How to resume

Use the remote branch tip. Read AGENTS, CURRENT and the [assignment](INTEGRATION-ASSIGNMENT.md). No other writer should start without owner direction. Resolve the exact candidate and the two gate results from GitHub before repeating any work.

```sh
git ls-remote origin refs/heads/multiplayer-start/founding-roster-audit
git log -1 --format=%H -- db/migrations/0249_founding_preparation.sql
```

On the [branch runs](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/actions?query=branch%3Amultiplayer-start%2Ffounding-roster-audit), match the full commit SHA. Require **Verify rebuild** and **Verify authentic original-main Genesis**. The latter runs the 52-week matched ordinary World, two independent founding databases and the signed capture journey. Read its annual finance and calendar summary and the MPR11 step. Signed captures are under `mpr11` in the partnership artifact. If interrupted, resume at the first failed step. A green local run alone does not certify either hosted gate.

## What to play

Use a newly migrated, disposable loopback database. Reuse the reviewed genuine original-main factory export from `039a76481412df289704a5710d1622dc20f74fec`, seed 20261019. The server pins the parsed source SHA-256 to `3da0f52c7cd126858230025cccf4a2aae3fc9d71a20ef063733413f438d95d43`. A changed factory requires review. No import endpoint exists. The existing isolated import requires the world and host confirmations in `npm run playtest:genesis -- --help`. Only the new mode additionally requires `--founders promotion-009,promotion-010` (or another eligible pair) and `PPW_FOUNDING_IMPORT_AUTHORIZED=CREATE_FRESH_FOUNDING_WORLD`. Ordinary import omits both. Never point these checks at the live World.

1. Have two managers join and claim the two founding companies. Use Arena Pulse, Brick or Syble, titles and the regular series. Each founder can choose one of four separate free agents. The first controlling tenure owns the choice. The market rate is due once on signing and per appearance, with a 20% weekly guarantee starting in competitive Week 1. Only ordinary recruitment can extend the relationship.
2. Both can submit a sealed offer for the same partner. One window spans both preparation weeks. Each company may bid once per category. The operator advances twice in the test Control Room. Each step charges the founders' actual payroll, active staff and fixed overhead once. Other companies' clocks stay still. The second step settles bids before competitive Week 1. Only awarded contracts pay, starting in Week 1.
3. Book the guest on the first three fortnightly regular shows. Ready does not advance the World. Use the operator test control to play six competitive weeks. The two contracts expire at the end of Week 6, including any unused dates. The owner can later open up to five seats through managed invitations. Later claims retain AI history and terms and receive no fresh grant.
4. On an eligible signed wrestler's dossier, the active controller may add or remove a private image. The World, company and tenure are bound at write and read. Approved imagery stays protected. Still JPEG, PNG or WebP only, up to 2 MiB, 96–4096 px per edge and 8 MP. Re-encoded WebP is bounded to 240 × 312 and 48 KiB with 16 slots per company. No public URL or external storage.

## Local results · 15 December 2026

- Node 24, disposable PostgreSQL, typecheck, web build and diff whitespace check passed. Focused roster, finance, commercial, invitation, rights, portrait, command and resolution suite passed 81/81. Additional import, CLI and contract suite passed 20/20 including overlapping checks. No skips in those runs.
- All ten founder pairs retained 637 wrestlers with six approved exclusions and both existing prospect selections. Reused the original roster allocator, 16-person composition and commercial references. The opt-in CLI rejected missing approval and accepted 011/013 on a fresh database with 13 promotions, 469 contracts and 26 titles. Ordinary import kept 473 contracts.
- Applied 0249 to a populated 0248 ordinary World and reapplied it. All 2,634 pre-existing rows across 15 populated tables matched on their original columns before, after and after replay. Sorted table fingerprint digest was `a0d4910f686071790c1a4932d2002ac9af428ab992dad4e68343c414b61b4602`. Preparation is nullable. No backfill or mutation of prior contracts, memberships or history is needed.
- `tests/mpr11-founding-postgres.test.ts` passed on genuine Genesis. Covered invalid and duplicate imports, only two initial claims, tenure rotation, hidden competing bids, replayed signing and payroll, no early results, eight broadcast and seven sponsor options, contract dates, duplicate redemption and two managers racing for the last seat. Exactly five active controls, no late grants and preserved takeover contracts.
- `tests/browser/milestone17-mpr11-founding.spec.ts` passed in signed Chromium at 390 × 844 and 320 × 844. Two sessions used the UI through preparation and competed for one exclusive partner. The non-operator received 403. A private upload decoded at 240 px. A rival, a different World and the removed image URL each returned 404. Signed planner and booking requests plus operator advances reached Week 7. Both ready left each show week unchanged until advance. Six completed human shows in weeks 1, 3 and 5 consumed exactly three dates each. The winning Week 1 media payment matched the $81,325 agreement. Zero provider requests.
- [Home at 320](evidence/preparation-320.png) · [Home at 390](evidence/preparation-390.png) · [Broadcasters at 320](evidence/broadcast-320.png) · [Broadcasters at 390](evidence/broadcast-390.png). Browser emulation only. Physical iPhone review remains with the owner.

To rerun just the new checks, set `PPW_MPR11_GENESIS` and `PPW_FOUNDER_SOURCE` to the same offline JSON file. Give each command a separate empty migrated loopback `PPW_M8_DATABASE_URL` with a `ppw_m8_` database name.

```sh
node --import tsx --test tests/founding-genesis-preview.test.mjs tests/mpr11-founding-postgres.test.ts
PPW_M8_REDUCED_MOTION=1 node scripts/ppw.mjs playtest milestone17-mpr11-founding.spec.ts
```

See [calibration](../living-world/CALIBRATION.md) for measured database work. The remaining 94 proposals and unapproved art are held for the owner. No live reset, invitation activation on live data, deployment, main merge, World Lock cron or paid service is authorised by this milestone.
