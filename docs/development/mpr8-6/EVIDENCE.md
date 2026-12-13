# MPR8.6 Player Experience Finalisation

## Checkpoint and review baseline

The commissioned branch started at `cbfdbb0864da9c10a339018904f46dd48ac8179f`, with application code from released MPR8.5 `bd74ab4a8e510a6c5b8066980a660df8db9e76ed`. Reviewed [the independent MPR8.4 report and diary at their pinned commit](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/tree/89a49a6e73460b24e47f22784ef27f5d549dce50/docs/reviews/mpr84-independent-player-experience). The review branch was read without merging it.

| Finding | Released MPR8.5 comparison | Candidate status |
| --- | --- | --- |
| A · Starter TV | Six-show input reproduces both pay cuts. MPR8.5 already caps the sampled network targets at 0.08 and 0.07. | Existing regional rights anchor replacement quotes. Verified preview-to-ledger reconciliation. |
| B · Frequent booking | Unread deep link expands filters. The guide compares only the latest show ID, and editing duration can replace the next tap target or overwrite the edit from a stale control. Angle review always opens. New matches inherit the last format. | Implemented. Clear-angle fast path and optional review coexist with required warning review. Signed comparison and final mobile checks underway. |
| C · Navigation and wrestling | Flat index duplicates departments. The format parser treats stipulated singles as tag. Draft/in-ring displays discard exact team billing and first Home briefing lacks a planning suggestion. | Implemented department-first navigation, existing team names, correct rules labels and grounded first-show guidance. Verify event-time names and mobile layout in the integrated check. |
| D · Press | Exact-once statements and publication already worked. Raw demand hints exposed dominated choices. | Choice between audience promotion and credit that can lift a certified performer's morale. Verified both effects and exact-once receipt behavior on disposable PostgreSQL. |
| E · PPV build | MPR8.5 already implements delegated creative authority, a certified four-chapter rivalry and PPV finale, solo management and revocation. Its full 12-week regression passed locally. | Added protection for a hot, owner-authored PPV matchup and a short TV beat when cast and airtime permit. Dedicated preview-to-certification regression underway. |
| MPR9 | Scheduled off-week approvals, stale shared revisions and broader multi-manager readiness belong to #192. | Deferred as commissioned. |

## Commercial replay

The review seed `20261213` from original main `039a76481412df289704a5710d1622dc20f74fec` supplies River City Wrestling's original Titan Pro rights at $79,014 weekly (25 reach) and Coastal Strike Pro's Ironclad Federation rights at $53,024 (38 reach). On the same six-show input with five certified TV episodes averaging 0.09, CircuitOne moves from $29,635 to $90,076 and PulseStream from $27,555 to $83,755. CircuitOne offers four reach points for 26 weeks on Wednesday. PulseStream offers two for 13 weeks on Sunday. Terms use the existing regional offer premiums over the inherited weekly package where market valuation is lower. The existing forecast/sign/settle paths agree. A disposable fortnightly ledger recorded $79,014 before signing and $83,755 in the week after signing, including an unchanged $48,571 sponsor line. The new terms replace the former rights and remain subject to the existing delivery reviews, scheduling obligations and expiry rules. The higher rating target, longer commitment and Wednesday schedule make CircuitOne a different decision from PulseStream even though both pay more.

The matched 52-week authentic all-AI World passed on both builds with all 13 promotions active, healthy and debt-free. Both closed Year 1 with $234,894,568 aggregate cash and the same standing distribution (1 Global, 2 National, 3 Rising and 7 Independent). The AI choices on this seed do not exercise the newly attractive player offer. The targeted settlement above deliberately signs it.

| Promotion | Annual media | Annual sponsor | Gate and PPV | Event costs | Year-end cash |
| --- | ---: | ---: | ---: | ---: | ---: |
| Titan Pro | $4,108,728 | $2,525,692 | $5,409,345 | $3,794,481 | $8,660,027 |
| Ironclad Federation | $2,757,248 | $2,140,398 | $3,009,835 | $2,804,613 | $3,946,930 |
| CMLL | $2,683,928 | $1,371,500 | $4,192,302 | $2,855,533 | $2,731,759 |
| ROH | $3,383,172 | $1,386,476 | $3,895,931 | $2,076,945 | $6,504,000 |
| WWE | $38,330,923 | $35,681,363 | $20,842,885 | $19,775,282 | $64,328,005 |

These annual figures are identical between the compared runs. Event costs exclude recurring overhead, wages and staff. For example, Ironclad Federation's overhead and guarantees total $7,252,609, compared with Titan Pro's $5,717,309. Normal first-week World certification used 1,514 SQL statements, 7,088 returned rows and 486 write statements on both builds. Encoded result rows were 1,969,845 → 1,971,168 bytes. These are disposable PostgreSQL workload measurements.

## Handover

Run focused tests on the pushed tip, then exact-head Verify rebuild and authentic Genesis. Finish signed mobile before/after measurements, including duration tap, guide reveal through Home and Tape Library, and D and E state changes. A wider browser run identified callers and tests still relying on direct links in the old flat drawer or mandatory empty angle review. Update those journeys while preserving their underlying gameplay assertions. Verify migration 0244 twice on populated disposable rows and record the comparison. No live access or provider calls were used.
