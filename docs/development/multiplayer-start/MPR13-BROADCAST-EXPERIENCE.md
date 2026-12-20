# MPR13 · Broadcast Experience

## Source and release boundaries

- Released baseline `096dc14dcc8a281bb733bbee7d537a627756bfa2` (MPR12.1, PR #212, Vercel `dpl_8Wwmsn5ZaFv7FGKFrDCJgCqdDJPK`). Production already has migrations 0001–0263.
- Approved visual reference `cfcc723adabc01464eaffe1937d78ef28db217f1` (Vercel `dpl_7rkJw8wDjH4uzTHLcoyGx8g2fFPs`). The lab ref `326d50eae02b836d6ecf2461a1aea1e3bcd880a1` changes four documentation files only. Recover the benchmark with a detached worktree at the approved revision. Run `python -m http.server 4173 --bind 127.0.0.1 --directory preview/public` from its `experiments/arena-pulse-visual-lab` directory. [V3 report and static benchmark](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/tree/cfcc723adabc01464eaffe1937d78ef28db217f1/experiments/arena-pulse-visual-lab)
- Integration branch `multiplayer-start/mpr13-broadcast-experience`. All remote heads and tags fetched. Claude's release branch was `77e18e6a06b1a513f3dba37fda35c41a4ef58a58` at audit. The MPR13 branch descends only from the released game.
- The one owner preview belongs on the standalone lab project as a Preview deployment. The original approved V3 alias remains the benchmark. Release is a separate owner action. Production, migration application, live World controls, cron, purchases and KP are outside the integration assignment.

## Baseline source audit

The V3 report used `6530b8d6`. Checked the linked files against the released MPR12.1 tree. The Results host is at [card-browser.ts](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/blob/096dc14dcc8a281bb733bbee7d537a627756bfa2/src/web/card-browser.ts#L667). The certified view and companion source anchors are [show-results-view.ts](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/blob/096dc14dcc8a281bb733bbee7d537a627756bfa2/src/db/show-results-view.ts#L35), [arena-broadcast.ts](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/blob/096dc14dcc8a281bb733bbee7d537a627756bfa2/src/ui/arena-broadcast.ts#L8), [arena-moments.ts](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/blob/096dc14dcc8a281bb733bbee7d537a627756bfa2/src/ui/arena-moments.ts#L7) and [show-results.ts](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/blob/096dc14dcc8a281bb733bbee7d537a627756bfa2/src/ui/show-results.ts#L504). Opening precedence starts at line 297 and completed content at line 735.

The report's related sources remain in place at the baseline in `src/db/arena-snapshot.ts`, `src/ui/cinematic-player.ts`, `src/ui/ringside-progress.ts`, `src/db/public-completed-show.ts`, `src/ui/post-show-scorecard.ts`, `src/domain/post-show-handoff.ts`, `src/domain/show-crowd-flow.ts`, `src/domain/post-show-staff-observations.ts`, `src/ui/contract-desk.ts`, `src/db/world-news.ts` (committed signing projection around line 94), `src/ui/achievements-desk.ts`, `src/db/kayfabe-points.ts`, `src/ui/industry-world-hub.ts` (Wire around line 1170), `src/ui/business-desk.ts` (challenge binder at line 1818), `src/ui/ratings-challenge.ts`, `src/ui/world-home.ts` (published post-show gate at line 1123) and `src/db/world-updating.ts`. Only Home changed among these report targets. MPR12.1 also changed booking and Staff Office, added MPR12.1's standing approach, preserved one +50 KP Booker's Challenge bonus and made delegated tag/triple-threat lineups possible.

## Presentation inventory

| Catalogue | Released identities |
| --- | --- |
| TV packages (nine purchasable) | Prime Time Combat, Saturday Night Territory, Midnight Frequency, Prizefight, Renegade TV, The Grand Stage, BookerVision 2002, Strong Style Network, Lucha Fiesta |
| Other opening films (three) | Arena Pulse standard TV, Premium Live standard PPV, Vegas Lights PPV poster |
| Event poster skins (18) | Thunder Strike, High Noon, Neon Nights, Spotlight Showdown, Empire, Inferno, Retro Broadcast, Vegas Lights, Eclipse, Riot Signal, Steelworks, Frozen Crown, Laser Grid, Crown Theatre, Tidal Force, Blood Moon, Circuit Breaker, Aftershock |
| Legacy Results Skins (four) | Territory TV, Fight Night, Underground Zine, Retro Booker ’02 |
| Other presentation | Live event without a TV contract, promotion branding, owner custom PPV poster with Fit or Crop |

The twelve film IDs span the nine TV packages and three other identities. Cosmetics come through the released controller- and tenure-checked projection. Poster skins reuse the share-card palette, with the approved V3 Vegas Lights palette for the Director. Award and announcement assets are existing game art. The Anton display font is the exact licensed 15,220-byte lab WOFF2 and ships with its 4,390-byte OFL. No new artwork storage.

## Integration checklist

- [x] Fetch, audit active branches and verify the approved benchmark. Keep the results host, signed port, stored receipts, opening film switches and separate public report.
- [x] Present both existing arena shots with recorded venue, production, House Style and branding. Carry PPV cold open and the explicit main-event walkout forward.
- [x] Present certified card-order introductions, participants, results, crowd bands, title changes and Final Bell. Keep historical plain cards and stable show and slot IDs.
- [x] Apply the V3 arrangement to completed analysis. Keep saved Ringside editorial, Right Hand voices and second opinion, Head-to-Head, staff and crew, and the existing private action handlers.
- [x] Bind announcements to settled offers, observed achievement transitions, the latest published confirmed Wire lead, eligible incoming challenges, certified title wins and published upward stature milestones.
- [ ] Finish exact-candidate Chromium, production-layout comparison, disposable PostgreSQL budget and privacy verification, and both hosted Verify rebuild jobs.
- [ ] Verify the one isolated owner preview on the standalone project. Physical iPhone approval follows the owner's pass.

## Announcement boundaries

The tabs' session storage stores scoped event keys and an earned-trophy comparison set. First Trophy Room visit establishes the baseline quietly because the certified trophy read has no unlock timestamp. The first opening of a later certified view can announce a transition. If storage is unavailable the in-memory fallback avoids repeats within the loaded document. Exact-once persistence across sessions or devices is outside this release. No news, notification or film acknowledgement is written by dismissal. An interaction during the originating read or import cancels the announcement. A human manager has no authorised public portrait in the current challenge payload, so use the real promotion identity and existing artwork when available. The signed challenge and its response flow remain the source of truth.

## Checkpoint verification

The 24-case disposable PostgreSQL run passed, including certified and public results, controller access, Head-to-Head, challenges, KP, Wire, and saved Ringside. A matched baseline and integrated mobile run each measured 15 SQL queries, 86 result rows and 47,019 encoded SQL bytes across all six screens. The three-query, 20,500-byte Home-plus-roster budget passed in both runs. Certified promise settlement used four queries and 530 encoded bytes on both revisions. Manager identification uses the existing results people read. The preview harness lives in `tests/fixtures/mpr13-preview` and mounts actual integrated components with the approved example receipt. It has no database, provider or signed-game transport.

The first hosted ref `9ede89162518581c960e1a8447df64dfd5a28951` exposed a preview fixture enum mismatch. The correction uses the released `crop` value. Hosted WebKit also exposed a non-interactive Night in Numbers heading. The V3 score grid now sits inside the original disclosure control, preserving the existing certified delivery and finance interactions. The mobile pass corrects photo aspect ratios discovered in the 320px comparison, fits results-only surfaces to the V3 680px envelope, and waits for both real arena canvases in captures. The preview fixture remains isolated. [First hosted Verify rebuild](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/actions/runs/50636310560)

Chromium signed two-controller delivery passed on `f4d21544`, including certified programme shortfall and the existing Business handoff. The local fixture ran all 35 presentation choices at 390px with both custom poster fits and five reduced-motion announcement examples. The visual comparison found the production arena canvas face was no longer registered after the CSS replacement. Restored its existing italic Barlow face for the venue boards and apron without changing the approved Anton screen type.

Vercel preview `dpl_EktzcC7BBKvAnhnj8soGB3k9cbHS` stopped at root validation. The upload did not include the lab project's configured `experiments/arena-pulse-visual-lab/preview` directory. The failed attempt created the one authorised Vercel deployment record. Local fixture verification continued while the owner decides between a private Cloud HTTP preview and another authorised Vercel attempt.
