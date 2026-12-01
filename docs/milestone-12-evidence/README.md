# Milestone 12 verification

The released comparison is V22.2 at `818ad018fb571a5459226fadbb6667ec369d2f8f`. The milestone branch began at `8e6e2a568b43419173bea826b93b9ef325fa478f`. [Checkpoint ledger](../development/DEVELOPMENT-LOG.md)

## Certified gameplay

| Case | Observed outcome | Reproduction |
| --- | --- | --- |
| Loaded singles finish history | The original scoring path rejected a null winner. The corrected history-aware signed show certified three draws. The current champion retained without a defence, the vacant title stayed vacant, and a decisive programme finale stayed pending. An authorized injury stop ended a timed draw early without awarding a win. | [Scoring](../../tests/legacy-match-scoring-postgres.test.ts) and [two-manager browser](../../tests/browser/milestone8-multiplayer.spec.ts) |
| Weekly career accounting | A four-star singles appearance took both wrestlers from 50.00 to 50.21 experience on the original query and from 50.00 to 50.13 with the correction. Mixed legacy and normalized records credit each wrestler once per bout. Both bouts count when they wrestle twice. | [Career settlement](../../tests/singles-career-settlement-postgres.test.ts) |
| Official evidence and gossip | The old title headline generated no follow-up. The new identity-based edition advanced one case across a certified title transfer. Replay preserved one chapter and one follow-up. Angles and breakout stories follow people across ring-name changes while remaining labelled speculation. | [World News](../../tests/world-news-postgres.test.ts) and [story variants](../../tests/world-news.test.ts) |
| Exclusive offers | Two managers tendered for the same broadcaster, sponsor and referee while both offers remained private. The award was unique and used the certified audience and staff terms. Concurrent retry and reversed inputs produced the same outcomes. Owners received private results. | [PostgreSQL](../../tests/sealed-markets-postgres.test.ts) and [signed browser](../../tests/browser/milestone12-recovery.spec.ts) |
| Dark week and manual resumption | The signed World refused an unfinished week. After both approvals, two human companies took dark weeks and the AI certified a show using final contract dates. The locked capacity fixture required both managers, preserved the authored card and charged only the show that ran. The recovery boundary refused changes after clearance. | [Signed browser](../../tests/browser/milestone12-recovery.spec.ts) and [capacity recovery](../../tests/world-arbitration-journey-postgres.test.ts) |

The signed host uses loopback PostgreSQL and asserts zero AI-provider requests. Commercial and staff awards begin the following week. Staff offers check four weeks of committed salary across pending offers. Partner fit uses the existing certified audience model, and agreements retain their signed TV night. Legacy gossip cases expire naturally and previous newspaper editions remain published.

## Presentation and workload

The baseline signed Backstage screen had 13 primary filter buttons and a 1px border on both the search wrapper and search field at 320 and 390 pixels. The new screen has four primary views. World Mail and People remain reachable. The booking picker keeps its contextual filters in a disclosure. Discard requires the Card actions disclosure and confirmation.

Two existing Home images are served separately, with identical bytes checked by the browser regression. The strict 643-person workload still fits 15 SQL statements across Home, roster, market, Business, Staff and Industry. The combined six-view result was 44,091 serialized bytes.

| Signed Chromium capture | Evidence |
| --- | --- |
| Backstage at 320 × 568 | [V22.2](backstage-v22.2-320.png) · [Milestone 12](backstage-m12-320.png) |
| Ratings War at 320 × 568 | [V22.2](ratings-war-v22.2-320.png) · [Milestone 12](ratings-war-m12-320.png) |
| World sorting at 390 × 844 | [Milestone 12](world-sort-m12-390.png) |

The same signed fixture verified Back and scroll restoration, World Mail, People and the World tab at 320, 390 and 430 pixels. All captures use an isolated fictional promotion.
