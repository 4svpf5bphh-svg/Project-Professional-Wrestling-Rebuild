# MPR14 handover — rivalry system

Living handover for [MPR14 — Top-tier rivalry system](MPR14-RIVALRY-SYSTEM.md). Update this file in the same commit as every piece of work, so the assignment can move between Codex accounts at any commit.

## Status

- Branch `multiplayer-start/mpr14-rivalry-system`
- Base `3d3fd8cd559cd993351b5639573e7effdd94b832`, the merge of PR #215 to `main`
- Draft [PR #216](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/pull/216) targets `main`. The published branch tip is the head SHA on the draft PR and can be verified with `git ls-remote origin refs/heads/multiplayer-start/mpr14-rivalry-system`.
- M0 and M1 are complete. M2 act data, the Rivalry Desk progress strip and both Booking Room starters are implemented and verified.

## Next step

Add order-aware Blueprint rewards in `src/db/programme-resolution-history.ts`. Use the existing certified activity and reward table, gate Payoff credit on a prior Build beat, and project the awarded beat into the existing completed-show results read. Test both award sizes, early payoff and repeat booking.

## Done

| Item | Commit | Notes |
|---|---|---|
| M0 touchpoint audit | `ba02927cc2c34520b685dce02a514c41d3c92352` | Traced the current catalogue on the PR #215 merge before changing any values. |
| M0 angle catalogue coverage | `f153e4cfa9e720b1ad236b30b3f5a2ff22dd5d30` | The canonical tuple supplies both `SegmentKind` and runtime membership. Scene labels are exhaustive. Tests cover all 17 kinds and their Booking Room scene options through payload validation, crowd scoring and player copy. |
| M0 stipulation and payoff coverage | `be4081c4832e9db1f0867a75ed2f6dac726152d4` | All 16 stipulations exercise the Booking Room and server payload checks, round-trip reload, scoring and results copy. Fixtures cover each offered finish in singles and both Faction War team sizes. All seven payoff types exercise eligible slots and certification, including rejection of interrupted scenes, declined reconciliation, draws, disqualifications and injury stoppages where applicable. |
| M0 blueprint handoffs | `fca51e0a10749af0f4cd8ceadbe24f1dbfb74e26` | All 48 beats across the 16 blueprints use the shared Booking Room handoff and exercise the actual editor and server payload checks. The authenticated PostgreSQL regression saves and reopens each beat on a linked show card. |
| M0 match intent coverage | `6b9c5ff470c9ccc9956818f69fe4460c2f029f29` | All eight intents exercise the Booking Room model, payload checks, scoring and results copy across all nine editor formats. The authenticated PostgreSQL fixture saves, scores and resolves an eight-match card and reads each intent from the completed results. |
| M0 public reaction coverage | `1847b7c47e736baa9d4cb70a5bb4c5870ab51969` | Checked Ringside commentary, the show Reaction Wire, Hot Tag fan and wrestler posts, and World News. The public fixtures cover all 17 angle kinds and delivery outcomes, scene options, all 16 stipulations and offered finishes, all 72 intent and format combinations, all seven payoff types and all 48 blueprint beats. |
| M0 AI booking coverage | `a11bfd285effc0b86b99f765bbe9f22852e67b29` | Checks the actual AI starter, planner, generated slot payloads, delegated validation and payoff eligibility. Autonomous cards now run canonical slot checks at the batch-write boundary. Creative tag payoffs respect reserved PPV pairings and appearance budgets. |
| M0 exhaustive catalogue maps | `59938119fe913ce25179d70bd913628a6eb064c4` | Default angle locations, additional angle payoff choices and Ringside stipulation guidance now cover their entire source union. Faction War commentary explicitly follows the certified faction eliminations. |
| M0 catalogue certification | `2300fbfb88cfa85001089b8a1d4afd74a21b6408` | Signed Booking Room save, reopen and canonical resolution verify all 17 angle kinds in one card. The fixture checks the cage bout, the source-match link, the title vacancy and the owned faction's membership changes. |
| M1 shared heat | `870f61245a96a0e73898d4073b4da029fec9270c` | Cold ends at 40, Hot starts at 58 and Must-see starts at 72. The earned payoff heat threshold remains 53. Existing booking and character thresholds with distinct purposes have names in the same table. |
| M1 blueprint player copy | `d44968aa9cb76883c02d7fc1abc4237b7eea9673` | All 48 existing beats use booker-facing pitches in the Rivalry Desk and Booking Room. Broadcast labels cover all 16 blueprints. Existing ids and the internal creative guardrails are preserved. |
| M1 rivalry desk briefing | `4f5609b54eb2e4e8de21162d147430fb032baae6` | The rivalry desk shows heat reasons, payoff readiness and a fan pulse from certified activity. The workspace and settlement share the earned-build query. The rules sheet explains the same behaviour. |
| M1 human rivalry coverage | `51bae9b16f7c7641828570b32362617b4048a480` | Human rivalry chapters share the existing six official places with AI stories. Coverage uses certified match, angle and finale facts, plus prior crowd evidence for cooling. Human creative intent is excluded. |
| M1 segment reactions and commentary | `MPR14 M1: ground angle reactions and commentary in certified chapters` | Wire and Hot Tag share 30 rivalry lines across five reaction contexts. Ringside cites the latest certified chapter from earlier weeks through the existing completed-show query. |
| M2 act catalogue and Booking Room starters | `MPR14 M2.1: add acts and match beats to blueprints` | All 16 blueprints retain their original three IDs and add a Build bout and a Payoff beat. The starter prefills an eligible signed pairing and leaves incomplete casts editable. The Rivalry Desk reads planned matches and certified history through its existing workspace query. |
| M2 Rivalry Desk act strip | `MPR14 M2.2: show blueprint progress by act` | Setup, Build, Twist and Payoff display certified and booked state. Book it opens the exact editor draft. Booked beats reopen their original show. The strip includes suggested weeks and eligible payoff labels. |

## In progress

M2 continues with order-aware credit and story-match intent. Certified payoff progress requires the matching resolved finale. The order-aware award and the Build prerequisite are the next settlement checkpoint.

### AI booking and human-only options

The autonomous World booker and the delegated Head Booker share the match and programme planners. The Head Booker can start a programme only with owner delegation enabled. The emergency staff fallback keeps to a single standard singles match because its job is to keep the date playable.

| Catalogue area | AI booking today | Human-only choices and why |
|---|---|---|
| Angles | Promo, interview, confrontation, challenge, celebration, attack, interruption and video package. Managed promos and incident coverage can supply an additional existing speaker or interview. | Rescue needs an authored attacker, rescuer and victim. A post-match assault needs an earlier booked bout featuring the victim and an authored aftermath. Turns require a chosen alignment. Contract signings, interference and debuts need an authored agreement, intervention or first-appearance decision. Faction invitations, exits and reconciliations need the owned faction and, where applicable, a scripted decision. |
| Angles and video direction | Programme scenes use a scripted delivery and a canonical location. AI rivalry packages use Feud Recap. A saved solo video opening can use Wrestler Hype. | The remaining scene variants, specific locations, intensity, filmed aftermath, dialogue, special moments and authored refusal or interruption stay with the booker. Debut Hype, Return Hype and Event Promo require an explicit presentation decision. The booker also supplies the exact title promise or voluntary vacancy for the corresponding promo or interview. |
| Match intents and formats | AI selects Competitive, Showcase, Technical, High Risk, Story, Protective and Epic. It books singles, 2-on-2 tags and triple threats. The scheduled ladder, Rumble and Chamber-replacement attractions can supply a four-way or a battle royal. | Dominant is an explicit choice to present a one-sided contest. Trios, four-on-four, five-on-five and multi-team bookings need manager-selected sides and have no autonomous card allocator. The benchmark's format fixtures do not grant the live booker those formats. |
| Match stipulations and finishes | Standard rules. Hardcore applies when the entered title already has that heritage rule. A scheduled ladder attraction can use prize retrieval. Earned singles payoffs can use Submission or Two out of Three Falls based on the established strategy and available cast. The delegated booker can hold a reserved feud with a standard time-limit draw on TV when only the two rivals are available. | Faction War, Steel Cage, Tables, TLC, Last Man Standing, Iron Man, Falls Count Anywhere, I Quit, First Blood, Backstage Brawl and Casket remain explicit creative and rules choices. The planner uses pins, submissions, protected finishes and the exact winning methods for its selected stipulations and attractions. Other authored endings and their optional interference, props or referee directions stay with the booker. |
| Programme payoffs | Final Chapter, Decisive Match, Championship Showdown, Betrayal and Final Confrontation. A decisive match can carry one of the AI's eligible signature stipulations. | Final Stipulation Match is a separately promised win condition chosen by the booker. Reconciliation requires an authored, accepted faction reconciliation. |
| Blueprints | The AI can start Underdog, Title Chase, Jealousy, Betrayal, Uneasy Alliance, Mentor, Faction Civil War, Respect and Generations. The gate checks their actual programme scenes and alternate match, catch-up and closure paths. | Redemption, Losing Streak, Slow-Burn Villain, Corrupted Champion, Descent, Vendetta and Power Struggle are manager-started stories. Their profiles need an authored history, character change or escalation the starter does not establish. The AI plans its own supported beats for the nine seeded blueprints. The published beats that do not match those exact scenes remain available in the Booking Room. |

The exact scene overlaps checked are the opening beats for Underdog, Title Chase, Jealousy, Betrayal, Mentor, Respect and Generations, Uneasy Alliance's expression of doubt, Faction Civil War's assertion of authority, Mentor's challenge, and Title Chase's challenge and anticipation package. The other published beats remain editable manager choices even when the AI can use the same angle kind in a different context.

### M0 touchpoint audit

Trace new values through the shared rules and the consumers below. Paths in each row are relative to the directory shown. Backward-compatible readers and intentionally partial mappings need explicit coverage along with the signed write path.

| Layer | Files and integration points |
|---|---|
| Types and catalogue | `src/simulation/legacy/show-segments.ts` owns kind, video purpose and authored validation. `src/domain/` owns `segment-booking.ts`, `angle-scene.ts`, `angle-sequence.ts`, `segment-creative-beats.ts`, `special-moments.ts`, `match-stipulations.ts`, `bookable-match.ts`, `booking-psychology.ts`, `programme-finales.ts`, `story-blueprints.ts`, and `programme-creative-intent.ts`. |
| Booking Room and deep links | `src/ui/` contains `card-segment-model.ts`, `card-editor-model.ts`, `card-editor.ts`, `card-booking-readiness.ts`, `card-running-order.ts`, `angle-story-goals.ts`, `angle-sequence-editor.ts`, `segment-creative-options.ts`, `programme-booking-starter.ts`, `story-blueprint-starter.ts`, `programme-desk.ts`, and `shared-supershow.ts`. `src/web/` carries the selection across `card-browser.ts`, `card-rpc.ts`, `host-navigation.ts`, and `workspace-focus.ts`. |
| Save and validation | `src/db/show-card-editor.ts` routes `cardWriter` through `buildBookedSegmentPayload` and resolves the contracts and card context. Check `canonical-segment-evaluation.ts`, `resolve-canonical-show.ts`, `programme-workspace.ts`, `programme-creative-consent.ts`, and `show-programme-sql.ts` under `src/db/`. |
| Scoring and progression | `src/simulation/legacy/` contains `show-segments.ts`, `segment-crowd.ts`, `show-programmes.ts`, `show-pacing.ts`, and `match-scoring.ts`. `src/simulation/` contains `tag-match-simulation.ts` and `multi-individual-match.ts`. `src/db/` contains `legacy-match-scoring.ts`, `programme-resolution-history.ts`, and `programme-week-signals.ts`. Check `src/domain/` files `programme-signals.ts`, `programme-match-links.ts`, `programme-match-winners.ts`, `programme-beat-signature.ts`, `programme-blueprint-progress.ts`, and `programme-story-spine.ts`. |
| Consequences and payoff | `src/domain/` contains `segment-consequences.ts`, `segment-creative-beats.ts`, `post-match-links.ts`, `stable-story-followthrough.ts`, `programme-finales.ts`, `programme-lifecycle.ts`, and `programme-story-follow-up.ts`. `src/db/` has `segment-stable-settlement.ts`, `segment-alignment-settlement.ts`, `segment-programme-settlement.ts`, `faction-development.ts`, `stable-workspace.ts`, `backstage-story-follow-up.ts`, and `standing-programme-review.ts`. Check contract, title and medical eligibility at the signed write and certification stages. |
| Results and replay | `src/domain/` contains `segment-results.ts`, `show-broadcast-review.ts`, `show-match-story.ts`, `show-finish-replay.ts`, and `verified-programme-broadcast.ts`. `src/db/` contains `completed-show-results.ts`, `public-completed-show.ts`, and `show-results-view.ts`. Check `src/ui/programme-chapter-summary.ts` and the `src/simulation/assemble-archived-show-resolution.ts` reader for old slots. |
| Commentary and public reactions | `src/domain/` contains `ringside-editorial.ts`, `ringside-narrative-director.ts`, `postshow-voice-batch.ts`, `hot-tag-wrestler-voice.ts`, `hot-tag-news.ts`, `hot-tag-editorial.ts`, `pop-social.ts`, and `show-reaction-wire.ts`. `src/db/` contains `ringside-commentary.ts`, `ringside-continuity.ts`, `world-news.ts`, and `ai-programme-news.ts`. Verify published facts independently of private card state. |
| Advice | `src/domain/` contains `programme-angle-recommendations.ts`, `programme-blueprint-advice.ts`, `booking-choice-advice.ts`, and `staff-context-advice.ts`. `src/db/right-hand.ts` and `src/ui/programme-staff-advice.ts` carry private advice. |
| AI and staff booking | `src/domain/` includes `ai-programmes.ts`, `ai-world-card.ts`, `booking-skeleton.ts`, and `wrestling-ai-benchmark.ts`. `src/db/` includes `ai-programmes.ts`, `ai-programme-news.ts`, `head-booker.ts`, `generate-staff-fallback-cards.ts`, and `world-lock.ts`. Trace both the chosen beat and the final slot produced at lock. |
| Persistence | `db/migrations/0124_programme_finales.sql` defines the initial payoff checks and `0152_any_angle_programme_finale.sql` replaces them. `0153_programme_creative_intent.sql` validates the JSON shape. `0247_private_control_tenure.sql` governs private intent and retains historical blueprint IDs where appropriate. Recheck `src/domain/programme-creative-intent.ts`, `src/db/programme-workspace.ts`, `src/db/programme-resolution-history.ts`, and the archive reader for changes to saved values. |
| Existing checks to extend | `tests/` includes `phase22-angle-catalogue.test.ts`, `angle-scene-options.test.ts`, `card-segment-model.test.ts`, `card-booking-readiness.test.ts`, `canonical-segment-evaluation.test.ts`, `show-card-editor-postgres.test.ts`, `programme-finales-postgres.test.ts`, `programme-creative-intent-postgres.test.ts`, `ai-programme-world-postgres.test.ts`, and `world-news-postgres.test.ts`. Under `tests/browser/` see `specialist-angle.spec.ts`, `programme-blueprint-beats.spec.ts`, and `phase47-programme-card-handoff.spec.ts`. |

The gate needs valid inputs for each option. A rescue needs two performers and one target. A post-match assault needs an earlier bout featuring the target. Faction angles need a promotion-owned faction and explicit answers where required. A turn needs a chosen alignment and a title vacancy needs a title. Video package purpose and scene purpose are separate fields. Stipulations need a compatible format and finish, and payoff kinds need an eligible slot and programme context.

The scene labels, valid kinds, preferred and default locations, booking roles, angle-to-payoff eligibility, match intents, intent review copy and Ringside stipulation guidance are exhaustive. Standard rules use the existing match-format guidance. Unknown historical labels retain their safe fallback. The catalogue asserts readable public copy and exact internal IDs in saved payloads.

Both Blueprint entry points share `startBlueprintBeatBooking`. It prefills an angle or match from the show-date cast. A match can use an eligible singles pairing when the whole sides cannot fill a recognised format. Unavailable wrestlers are left for manual casting. Match beats use the existing presentation intent, with a separate story intent still to come.

## Migrations added

(none)

## Test results

| Date | Head | Typecheck | Unit | Postgres | Browser | Notes |
|---|---|---|---|---|---|---|
| 2026-12-21 | `3d3fd8cd` | Passed | 98 passed | Pending | Pending | Existing targeted catalogue, Booking Room, scoring, finale, blueprint and AI tests. |
| 2026-12-21 | `f153e4cf` | Passed | 116 passed | Pending | Pending | Includes 18 new catalogue tests. Hosted verification is tracked on PR #216. |
| 2026-12-21 | `be4081c4` | Passed | 169 passed | 10 passed | Pending | Added 23 catalogue tests. Ran the existing card editor, archived scoring, large-team resolution and finale regressions against fresh local PostgreSQL 16 with migrations through 0263. |
| 2026-12-21 | `fca51e0a` | Passed | 145 passed | 8 passed | 4 Chromium passed | Includes all 48 beats in the unit catalogue and the authenticated PostgreSQL save and reload. Browser journeys cover both entry points at 320/390 px, a rescue, and a faction invitation. The staged web build and approved artwork bundle checks passed. |
| 2026-12-21 | Match intent checkpoint | Passed | 195 passed | 9 passed | 1 Chromium passed | Covers 72 intent and format combinations in the catalogue, all eight intents in an authenticated save-to-results PostgreSQL fixture, and all eight guided choices at 390 px. The staged web build and approved artwork bundle checks passed. |
| 2026-12-21 | Public reaction checkpoint | Passed | 301 passed | 15 passed | 10 Chromium passed across two runs | PostgreSQL covered World News, post-show voice, Ringside history and cache, and certification through World resolution. The web build passed. The iPhone World News journey timed out at 30 seconds and passed in 40.7 seconds on a focused rerun with a 90-second limit. |
| 2026-12-21 | `a11bfd28` | Passed | 206 passed | 11 passed | Server-side work item | The 13-week autonomous audit certified 110 shows and 561 matches with zero provider calls. The delegated career fixture passed the exact-head rerun after timing out initially. |
| 2026-12-21 | `59938119` | Passed at M0 gate | 209 passed | Verified at M0 gate | Verified at M0 gate | Ringside guidance, default angle locations and all planned angle payoffs exercise the exhaustive mappings. |
| 2026-12-21 | Signed catalogue checkpoint | Passed | 209 targeted tests at the map checkpoint | 2 passed | 4 Chromium passed | One authenticated save-to-results card covers every angle kind. The finale regression, staged web build and both Booking Room widths passed. |
| 2026-12-21 | `870f6124` | Passed | 168 passed | 3 passed | M1 browser run pending | Boundaries checked alongside audience scoring, advice, angles, signed card certification and the finale gate. |
| 2026-12-21 | `d44968aa` | Passed | 144 passed | No DB change | 2 Chromium passed with the briefing checkpoint | Tests cover blueprint ids, angle casts, intent and public copy. The browser fixture now checks the actual prefilled cast. |
| 2026-12-21 | `4f5609b5` | Passed at M1 gate | 138 passed | 4 passed | 3 Chromium passed across this and the blueprint checkpoint | Workspace, finale settlement and signed catalogue verification passed with the shared earned-build rule. |
| 2026-12-21 | `51bae9b1` | Passed at M1 gate | 157 passed | 8 passed | Public copy and publisher tests | Published human and AI stories coexist in the same issue. Private plans stay out of the human article, and existing News query counts passed. |
| 2026-12-21 | M1 segment reactions and commentary | Passed | 190 passed | 3 passed | 2 Chromium at 320 and 390 px | Every context supplies six distinct lines to Wire and Hot Tag. Ringside keeps its five-read completed-show budget and excludes future and current-week chapters. |

| 2026-12-21 | M2 act catalogue | Passed | 172 passed | 4 passed | 4 Chromium passed at 320 and 390 px | The signed PostgreSQL card saves and reopens all 80 beats, including 27 match beats. The workspace still uses seven reads in the budget fixture. The staged build and original Legends bundle check passed. |
| 2026-12-21 | M2 act strip | Passed | 172 at act catalogue checkpoint | 4 at act catalogue checkpoint | 12 Chromium passed at 320 and 390 px | A Build bout was prefilled, completed and saved from both the Rivalry Desk and the in-editor Blueprint picker. The web build passed. |

## Open questions for the owner or Claude

(none)

## Decisions taken during implementation

Faction War failed when reopening a valid 3-on-3 elimination booking. The editor now uses the same large-team stipulation format when selecting and restoring stipulations. The regression test covers both 3-on-3 and 4-on-4 elimination cards.

Blueprints prefill the roles required by the scene from the available show-date cast. A singles rivalry rescue supplies its attacker and victim and leaves the third wrestler for the booker. Faction beats leave the owned faction and any acceptance or rejection for the booker. Unlinked ideas and missing agreements retain manual casting. No extra read is needed to prefill the draft.

The editor, booking validators and scoring adapters share the runtime match intent tuple. Historical singles bookings with a null intent now use Competitive, as they already did in the editor and the other scoring paths. Completed-match review copy falls back to the Competitive wording for retired or unknown intents. Known intents keep their own copy and scoring styles.

Ringside and the show Reaction Wire acknowledge refused and interrupted scenes. Ringside leaves planned dialogue and actions out of those reports and uses the canonical location and visibility of completed scenes. Hot Tag credits rescues to the rescuer, invitations to the wrestler who issued them, and championship claims to the certified holder. World News and weekly Hot Tag keep their existing publication thresholds. Every delivered angle is eligible for the weekly award. Only selected angles and certified return previews get their own confirmed article. The coverage checks that refusals and interruptions never enter those angle publications and that speculative cast comes from the broadcast. The local match dispatch also preserves cage submissions, battle royal eliminations and finishes without a winner.
