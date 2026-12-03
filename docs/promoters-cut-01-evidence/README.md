# The Art of Booking — Phase 1 acceptance evidence

The comparison baseline is released `95cb1876623cab17959ea3c542302b8f1c7a23bd`. Phase 1 is on [draft PR #160](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/pull/160). See the [phase checklist](../development/promoters-cut/01-booking.md) for proposed gameplay constants and [CURRENT](../development/CURRENT.md) for the active handover. The candidate has used only disposable loopback PostgreSQL, signed local fixtures and hosted isolated regression jobs.

## Economic and seasonal comparison

Both versions certified 156 consecutive weeks on the eight-promotion stock seed 8213 and the original 643-person, 13-promotion export at seed 20261019. The latter used original main `039a76481412df289704a5710d1622dc20f74fec`. Each comparison used independent databases, matching World IDs and seed. Gross buys and net distribution are for the 13-week window ending at the stated week. Cash is the total balance at the checkpoint. Every sampled economy receipt reconciled gate plus net PPV distribution less cost to the dollar.

| Fixture | Certified week | Premium shows | PPV buys | PPV distribution | Combined cash | Distressed promotions |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Stock | 13 | 11 → 11 | 1,413,370 → 1,370,770 | $1,232,680 → $1,202,641 | $31,832,144 → $31,827,716 | 1 → 1 |
| Stock | 52 | 16 → 16 | 2,726,490 → 2,695,310 | $2,289,490 → $2,272,819 | $54,453,692 → $55,167,405 | 0 → 0 |
| Stock | 156 | 21 → 22 | 7,722,060 → 9,113,010 | $6,366,826 → $7,431,637 | $119,744,365 → $125,802,886 | 0 → 0 |
| Authentic | 13 | 16 → 16 | 1,219,830 → 1,342,300 | $1,089,351 → $1,151,424 | $242,137,432 → $242,235,216 | 0 → 0 |
| Authentic | 52 | 22 → 22 | 2,083,580 → 2,167,970 | $1,907,225 → $1,928,732 | $253,400,230 → $255,787,103 | 0 → 0 |
| Authentic | 156 | 22 → 22 | 2,385,550 → 2,584,630 | $2,104,520 → $2,212,066 | $459,401,511 → $475,777,427 | 3 → 3 |

The worst end-of-year-three cash balances were $11,608,387 → $10,710,021 in stock and −$1,333,044 → −$1,320,585 in authentic. The authentic fixture retains real economic downside. At the same market and tier, moving a cold card to a much more expensive venue produced a loss, and repeat premium events sold fewer buys than the fresh matched card. The new calculations change the marginal outcomes that later AI and commercial decisions respond to, so long-run figures include those downstream choices. The tests never add cash to offset weak bookings.

## Workload

Released and candidate runs used the same toolkit, company count, World ID, fixture seed, booked card and measured operations. Result bytes encode PostgreSQL client rows as JSON. Physical rows come from local PostgreSQL counters. Recorded wall time includes server requests on the shared environment. Other regression work made the wall-time samples noisy. Use these as local observations.

| Promotions | Publication requests | SQL statements | Result rows | Rows changed by SQL command tags | Encoded DB bytes | API bytes | Elapsed ms |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 2 | 4 → 4 | 576 → 579 | 641 → 644 | 223 → 224 | 116,211 → 116,584 | 940 → 940 | 9,790 → 8,091 |
| 8 | 4 → 4 | 982 → 997 | 2,656 → 2,671 | 812 → 819 | 568,240 → 570,061 | 996 → 996 | 14,105 → 10,938 |
| 13 | 5 → 5 | 1,366 → 1,391 | 4,482 → 4,507 | 1,296 → 1,308 | 961,057 → 964,085 | 1,176 → 1,176 | 12,137 → 21,957 |

The ordinary card read retained six statements, one result row and 1,039 encoded SQL bytes at all three sizes. Settled Business remained at four statements and grew by 104 bytes for the certified philosophy. The optional picker observations are one indexed, World/promotion-scoped batch over the current page, capped at 36 shows and eight recent records per candidate. Physical inserts for 2/8/13 were 132 → 133, 455 → 462 and 722 → 734. Updates were 123 → 128, 508 → 508 and 822 → 822. No deletes were measured. All workloads used offline providers. The main new publication work is one aggregate on the contracted cast of each completed show. PPV cadence and specialty history use bounded date ranges and existing show/slot keys.

The matched browser workload at `2bae8b3c` observed 205,222 → 205,473 encoded initial JavaScript and CSS bytes. Warm reload transferred zero JS/CSS in each pair. First access to the title desk transferred 259,685 → 260,995 encoded JS/CSS bytes. All six 65-second idle windows recorded zero requests. Cold Home render was 3,388 → 4,506 ms at two companies, 4,533 → 4,255 ms at eight and 4,696 → 3,151 ms at thirteen. Warm Home render was 3,263 → 1,987 ms, 1,956 → 2,028 ms and 1,205 → 1,223 ms. Subsequent UI work was in the deferred booking editor. This is one measured pair at each size.

## Migration and recovery

Replayed the released hosted migration sequence, then 0191 and 0192 twice with `ON_ERROR_STOP`. The populated 0191 rehearsal preserved the World, 36 contracts, 20 shows, 46 matches and match-report facts, 13 Gorilla logs and two legacy approvals, through repeated application and restoration of the old instruction constraint. The 0192 rehearsal preserved the checked hashes for one World, three promotions, 36 contracts, 20 shows, 46 matches and match evidence rows, 13 Gorilla logs and 143 ledger events through two applications and schema rollback before Phase 1 writes.

The prior Gorilla constraint can be restored only while all saved instructions use legacy values. Once the six-call instruction set or Phase 1 receipts are in use, retain the expanded schema and use a forward fix or a compatibility build. Do not drop completed evidence or blueprint receipts. House style transition and philosophy begin from the current World and certified cards. No historical benefit is backfilled.

## Acceptance scope

The signed journey covers two managers, the ordinary save-and-ready entry point, a televised confrontation with its certified PPV conclusion, timed aftermath, six preauthorised audibles, a stale/replay-aware clipboard, style transition, pairing history and title lineage. Chromium emulates phones at 320, 390 and 430 px and desktop at 1280 px. Screenshots use fixture accounts. Physical iPhone Safari, installed PWA behaviour and billed Neon traffic require separate evidence.

| Signed fixture screen | Capture |
| --- | --- |
| Gorilla Position | [320 px tactical sheet](screens/booking-audibles-320.png) |
| Business | [390 px house style](screens/house-style-390.png) |
| Running order | [430 px pacing outlook](screens/pacing-outlook-430.png) |
| Ringside | [1280 px certified match](screens/certified-match-1280.png) |
| Booking Room | [320 px full match psychology editor](screens/advanced-psychology-320.png) |
