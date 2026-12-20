# MPR12.1 · Right Hand booking fixes

Owner feedback, 20 December 2026, after playing the MPR12 release (live 19 Dec 18:03):

> The ai head booker option is still called that when in booking room rather than your right hand. They also book the usual tag, single and single card. I can't see any option to tell the head booker to take an approach. I can't see the booker challenge anywhere either.

Stacked on `claude/project-thread-69ve8n` from released `main` `6530b8d6` for one owner-approved release. Standing rules as [MPR12](MPR12-PRE-BETA-BATCH-2.md): no main merge, deployment or production migration without explicit owner authorisation; finances and Control Room unchanged; AI promotions' booking unchanged.

## Release note

Adds migration **0263** (additive: `ppw_promotion_controls.ai_head_booker_tone text NULL`, CHECK in `BUILD_TO_PPV`, `WORKRATE`, `PROTECT_CHAMPION`). NULL keeps the Right Hand's own style, as before; old code ignores the column. Apply to production after a Neon backup branch and before merging. Code rollback target after release: Vercel `dpl_EACb8ih1wK43tCr42z363kFToL9Y` (MPR12, `main` `6530b8d6`).

## Findings on the live code

- The booking room's toolbar button read "Delegate" and opened a panel titled "AI Head Booker"; the approach (tone) choice existed but only inside that panel. Staff Office's toggle was still "AI Head Booker" and had no approach for World Lock cards.
- The Head Booker only booked a triple threat to break a repeated pairing or on a PPV spectacle. A Local-tier cast limit of 8 meant four singles or tag plus two singles. Live week 3 player cards confirmed the pattern.
- The Booker's Challenge was on Home below "Needs attention", and nowhere in the booking room.

## Checklist

| # | Item | Status |
| --- | --- | --- |
| 1 | Right Hand naming | Done: booking room button "Ask Brick" / "Ask Syble" ("Ask your Right Hand" when none chosen); panel "Brick books this show"; "Let Brick book this show"; success line and Staff Office toggles use the Right Hand's name. Signed browser: milestone17-mpr84-head, milestone17-mpr81-visual |
| 2 | Approach in plain sight | Done: labelled "Approach" group in the booking panel ("Brick's own style" + three approaches). Staff Office adds "Approach at World Lock" (stored in 0263) used for cards booked at World Lock; a one-card choice in the booking room still wins for that preview. Postgres: ai-programme-world (store, validate, clear); signed browser: milestone17-mpr84-head |
| 3 | Less samey cards | Done: the player's Head Booker (`variety`, never set for AI promotions) rotates card shape by week: one week in three a tag match made from two plain undercard singles bouts, another a triple threat (adds a third worker when the cast has room, otherwise reuses one from another plain undercard bout). Never exceeds the existing cast, fee or runtime limits; title, programme and payoff bouts untouched. Postgres: ai-programme-world asserts both TAG and three-way bouts appear |
| 4 | Booker's Challenge visible | Done: shown at the top of the booking room for any editable show, and moved above "Needs attention" on Home. Signed browser: milestone17-mpr84-head |

## Progress log

- 20 Dec: branch reset to `main` `6530b8d6`; items 1–4 implemented with targeted unit, Postgres and signed Chromium tests.
- **Released 20 Dec 2026 13:42 UTC (MPR12.1).** Owner approved at 13:40. Neon backup branch `ppw-pre-mpr12-1-release-2026-12-20` (`br-misty-bar-za3ry0ro`, no compute); migration 0263 applied to production; PR #212 merged to `main` as `096dc14d`; Vercel production `dpl_8Wwmsn5ZaFv7FGKFrDCJgCqdDJPK` READY (index 200, `/api/card` 401 JSON, no error logs). Code rollback: `dpl_EACb8ih1wK43tCr42z363kFToL9Y` (MPR12); 0263 is additive and tolerated by the old code. Next: Codex MPR13 Broadcast Experience on `multiplayer-start/mpr13-broadcast-experience` from `096dc14d`.
