# MPR12 · Pre-beta batch 2 (phase 3 remainder and phase 4 top three)

Owner direction, 19 December 2026 (after the MPR11.9 release at 15:04): finish the remaining phase 3 items, then build the three top phase 4 ideas in order, all stacked on `claude/project-thread-69ve8n` (PR 211) for one owner-approved release before the fresh beta World. Branch restarted from released `main` `1cb0135f`. Standing rules as [MPR11.9 phase 3](MPR11-9-BETA-PHASE-3.md): no main merge, deployment or production migration without explicit owner authorisation; no finance changes; Control Room unchanged.

## Release note

Adds migration **0262** (additive: `ppw_kp_week_grants.challenge_bonus integer NOT NULL DEFAULT 0`, CHECK 0–100). Existing grants keep 0; old code ignores the column. Apply to production after a Neon backup branch and before merging PR 211. Code rollback target after release: Vercel `dpl_7k7UBzKoSGMh256zp66QHqyvUoZo` (MPR11.9, `main` `1cb0135f`).

## Checklist

| # | Item | Status |
| --- | --- | --- |
| 3.1 | PPV night presentation | Done (3935c5c7): a player PPV opens cold on its main event ("Tonight · A vs B") and the main event gets its own walkout before the bill; the Wire's PPV story names the main event rating and PPV buys. Browser: ringside-review; unit + Postgres: world-news |
| 3.2c | Head Booker tone for one card | Done (8bdf120a): Build to the PPV, Workrate night or Protect the champion, applied to one delegated card on top of the adviser's style; the booking note says which. Unit: booker-note; Postgres: ai-programme-world; signed browser: milestone17-mpr84-head |
| 3.5c | Second opinion | Done (5d969085): when Brick and Syble would start in different places this week, the brief shows the other adviser's first call. Unit: right-hand-priorities; browser: playtest-shell-journey |
| 3.6b | Locker-room ripple | Done (2eed162b): a broken backstage promise also costs up to two close friends on the roster 1 trust and 1 morale; next week's brief names them. Postgres: backstage, right-hand-follow-up |
| 3.7c–d | Talent raids, media plays at a rival | Already in the game, no new code: outside approaches to a rival's wrestler in the last four weeks of their deal, the incumbent's right to respond (Contracts and Home), contested recruitment records, and Promoter Relations media plays and TV gambits aimed at rivals |
| 4.1 | Head-to-Head Night | Done (c046b70b): when both humans' weekly shows aired on the same broadcast day, Results → After the Bell compares them card by card (running crowd lines), counts lead changes and says who won the night (TV rating when both aired on TV, otherwise crowd). Public facts only; hidden until the rival's edition is published; one correlated column, no extra query. Unit + Postgres: head-to-head; browser: ringside-review |
| 4.2 | The Booker's Challenge | Done (95409854, migration 0262): one optional goal per World week, the same for every manager, judged from that week's certified results (six goals rotating). Met = +50 KP on that week's show reward when claimed. Home shows this week's goal; KP Wallet shows whether you and your rival met last week's; Trophy Room adds Challenge Accepted (1), Rises To The Occasion (5), The Booker's Booker (15). Unit + Postgres: bookers-challenge, kayfabe-points; browser: kayfabe-points |
| 4.3 | Shareable show card | Done: Results → After the Bell → "Share show card" draws a poster PNG on the device (card in running order, certified stars, crowd, TV rating or PPV buys; owned PPV poster skin colours) and opens the share sheet, or saves the file where sharing files isn't supported. No upload, no server call. Unit: share-show-card; browser: ringside-review |

## Progress log

- 19 Dec: branch restarted from `main` `1cb0135f` after the MPR11.9 release; draft PR 211 opened.
- 19 Dec: 3.1, 3.2c, 3.5c, 3.6b, 4.1, 4.2, 4.3 committed with targeted unit, Postgres and Chromium tests.
- 19 Dec 18:03 UTC: released with owner approval (backup `br-rough-flower-zal2c1dg`, migration 0262 applied, PR #211 merged as `6530b8d6`, Vercel `dpl_EACb8ih1wK43tCr42z363kFToL9Y` READY). Owner feedback on 20 Dec continues in [MPR12.1](MPR12-1-RIGHT-HAND-BOOKING.md).
