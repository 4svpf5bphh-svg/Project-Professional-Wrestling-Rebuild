# MPR11.2 premium Right Hand favour

Source original-main `039a76481412df289704a5710d1622dc20f74fec`, seed 20261019. The export digest matched the factory whitelist. The founding projection retained 567 of 643 wrestlers. The options are all active, independently verified as main-event wrestlers in the retained game data and each has one exclusive AEW contract covering Weeks 1–10. None is in the five founder cores or the developmental grants. The guest booking permission names that exact AEW contract. The selected founders keep their existing grants, ratings and commercial terms.

## Verified menus and finances

Athena is an ROH Women's World champion with an AEW contract in this fixture. Mercedes Moné is a WWE and IWGP women's world champion. The other six options are current or former AEW world champions in their divisions. Menu A averages 91.875 draw and Menu B averages 92.625, using the mean of recognition and popularity. Their average maximum commitments are $15,996 and $16,247.

The founder pays 20% of the canonical market appearance quote on signing and 40% for each played date, rounded to dollars. Weekly guarantee is $0. The maximum is three dates plus signing, or roughly 47% of three normal appearance fees alone. The same three-date structure for six weeks costs exactly the same, since no weekly guarantee accrues. The maximum takes at most 0.31% of post-preparation founder cash before deals.

| Menu | Wrestler | Division | Home | Recognition / popularity | Normal per date | Guest per date | Signing | Maximum |
| --- | --- | --- | --- | --- | ---: | ---: | ---: | ---: |
| A | Jon Moxley | Men | AEW | 94 / 97 | $11,933 | $4,773 | $2,387 | $16,706 |
| A | Kenny Omega | Men | AEW | 93 / 90 | $11,356 | $4,542 | $2,271 | $15,897 |
| A | Toni Storm | Women | AEW | 97 / 94 | $12,180 | $4,872 | $2,436 | $17,052 |
| A | Athena | Women | AEW | 84 / 86 | $10,234 | $4,094 | $2,047 | $14,329 |
| B | Swerve Strickland | Men | AEW | 98 / 93 | $11,887 | $4,755 | $2,377 | $16,642 |
| B | "Hangman" Adam Page | Men | AEW | 95 / 92 | $11,529 | $4,612 | $2,306 | $16,142 |
| B | Mercedes Moné | Women | AEW | 91 / 96 | $11,690 | $4,676 | $2,338 | $16,366 |
| B | Hikaru Shida | Women | AEW | 88 / 88 | $11,313 | $4,525 | $2,263 | $15,838 |

| Menu A founder | Menu B founder | A after preparation | B after preparation |
| --- | --- | ---: | ---: |
| Northstar Pro | Crown Pro | $5,690,849 | $5,683,541 |
| Northstar Pro | Revolution Championship Wrestling | $5,690,849 | $5,695,815 |
| Northstar Pro | Northstar Championship Wrestling | $5,690,849 | $5,701,492 |
| Northstar Pro | Apex Alliance | $5,690,849 | $5,687,906 |
| Crown Pro | Revolution Championship Wrestling | $5,683,746 | $5,695,815 |
| Crown Pro | Northstar Championship Wrestling | $5,683,746 | $5,701,492 |
| Crown Pro | Apex Alliance | $5,683,746 | $5,687,906 |
| Revolution Championship Wrestling | Northstar Championship Wrestling | $5,696,020 | $5,701,492 |
| Revolution Championship Wrestling | Apex Alliance | $5,695,815 | $5,688,111 |
| Northstar Championship Wrestling | Apex Alliance | $5,701,492 | $5,688,111 |

Menu A goes to the earlier stable promotion ID and Menu B to the other founder. Reversing the input IDs does not change the allocation. The table lists post-preparation cash before an optional favour and before staff or commercial bids.

## Booking

Existing confirmed dates have priority. An appearance for a founder must leave one free travel day between an appearance for another promotion. A conflicting draft can be edited without spending any dates. The player confirms the guest card to reserve its dates. AI preparation respects protected dates through the existing booked-show calendar and can use the guest's home contract on feasible days. Only played shows consume an appearance. The guest agreement expires at Week 10 rollover without an extension right.

The disposable Northstar Pro and Crown Pro signed run certified three appearances each in Weeks 1, 5 and 9. Northstar booked Jon Moxley on day 6 each time. Crown booked Swerve Strickland on days 7, 7 and 2. AEW also booked Moxley in Weeks 6, 8, 9 and 10 and Swerve in Weeks 1, 2, 3, 5 and 7. Their exclusive home contracts were still signed in Week 11. Both guest agreements expired at Week 10 rollover with all six guest dates settled. The signed show ledgers posted one fee receipt each. Northstar's three cards each charged $10,468, including Moxley's $4,773. Crown's charged $11,050 each, including Swerve's $4,755.

The observed external itinerary, including affiliates and one clear travel day, left days 5, 6 and 7 open for **each of the eight guests** in regular Weeks 1, 3, 5, 7 and 9. In the last week on that list, day 2 was also feasible for Swerve and was the actual television date. This replay used one authentic World and two signings. The ten pairs share the guest pools and cadence. Future creative, injuries, TV nights and conflicting confirmed dates can change which dates are usable.

The local test suite also covers home-first and guest-first conflicts, adjacent dates across Week 10/11, three reservations and release of a reservation, unspent expiry, a six-week save, a home creative protection on the guest deal, duplicate requests, stale quotes, medical status, a skipped favour and visibility for three later seats.

## Signed request workload

Opening requests from the same founder journey on disposable PostgreSQL. SQL statements include transaction and session checks. Result bytes are the harness estimate, not billed Neon transfer.

| Request | SQL statements | SQL rows | SQL result bytes | HTTP response bytes |
| --- | ---: | ---: | ---: | ---: |
| Sign premium guest | 12 | 9 | 1,744–1,751 | 339 |
| Refresh private preparation Home | 3 | 3 | 3,864–3,881 | 3,207–3,223 |
| Baseline sign guest | 12 | 8 | 2,168 | 341 |
| Baseline refresh private preparation Home | 3 | 3 | 3,448 | 2,788 |

The sign request reads the selected offer as one row. Home joins the four menu entries in its existing projection and carries the additional quote details. The signed journey used zero paid provider requests. [Baseline measurements](../living-world/CALIBRATION.md#2026-12-15--mpr11-signed-preparation-on-genuine-seed-20261019)

The active branch starts at `055b30c2ddad4ef9fa61c60423d50cf69788002e`. The prior MPR11.1 checkpoint `591dadc61376c07a69d6d3e314bcb5de498b2e71` has its recorded hosted gates. Use the current branch's exact commit to locate both hosted gates and the signed captures. [Rebuild runs](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/actions/workflows/verify.yml?query=branch%3Amultiplayer-start%2Fmpr11-2-premium-favour) · [Authentic Genesis runs](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/actions/workflows/verify-original-genesis.yml?query=branch%3Amultiplayer-start%2Fmpr11-2-premium-favour)
