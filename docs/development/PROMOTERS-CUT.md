# PPW — The Promoter's Cut
Historical completed cycle, 2026-12-02 to 2026-12-03. PC0–PC5 released; active successor is [The Living World](LIVING-WORLD.md). Preserve accepted mechanics; new queue and testing policy take precedence. The M12–17 masterplan remains the record of accepted mechanics and release gates; this is the next authoritative queue. Read CURRENT.md first. No feature from a later phase is an instruction to begin it now.

## Product and boundaries
PPW is a premium iPhone-first promotion management game: meaningful booking, organic wrestling stories, a living industry, persistent history and economical operation. The currently supported configuration remains one private World, two human managers and AI promotions. The owner wants the option of future commercial expansion: simulation, identities and rules must be content-independent; future original fictional universe and user imports, solo or more managers and multiple isolated Worlds should not require rewriting the game. This is a compatibility direction, not authorisation to implement commercial licensing, public multiplayer, billing, matchmaking, importer, extra live Worlds or change the current manager cap. Reuse existing stable IDs, World-scoped commands, canonical settlement, policies, public/private projections and rights; do not hardcode two identities or real-world brands in new mechanics. Bilateral pacts can remain bilateral even in a future larger World. Where current rules explicitly require two humans retain them and isolate that eligibility rule. Test generic identities, three or more eligible competitors in pure fixtures where meaningful, and cross-World rejection; do not claim support for an untested mode.

## Sequence (one active phase and writer)
| Phase | Deliverable | Brief | State |
|---|---|---|---|
| PC0 | Final Edition: reliability, polish and M17 release readiness | [PC0](promoters-cut/00-reliability.md) | Released (PR #159) |
| PC1 | The Art of Booking: psychology, production, audience and story payoffs | [PC1](promoters-cut/01-booking.md) | Released (PR #160) |
| PC2 | Behind the Curtain: personalities, curveballs, character and factions | [PC2](promoters-cut/02-backstage.md) | Released (PR #161) |
| PC3 | The Wrestling Wars: broadcast, contracts, counter-programming, diplomacy | [PC3](promoters-cut/03-industry.md) | Released (PR #162) |
| PC4 | Building a Dynasty: titles, traditions, development and season stakes | [PC4](promoters-cut/04-dynasty.md) | Released (PR #163) |
| PC5 | Wrestling Immortalised: results, history, editorial and mobile polish | [PC5](promoters-cut/05-legacy.md) | Released (PR #164, 3e2f4b83) |

PC0 stays on milestone-17/premium-edition. PC1–5 each start on one named promoters-cut/0N-* branch from the verified accepted/released parent. Owner/ChatGPT acceptance and separate release authority at each boundary. If a release is deliberately deferred, record its accepted parent and cumulative migrations; never silently branch from stale main. No automatic deployments, production mutations or cron. No speculative architecture or scope creep. Do not require another independent review after every phase; ChatGPT reviews each complete candidate, optional final independent playtest only at owner decision.

## Coverage ledger
Creative report numbered ideas are tracked below; the report's three priority deep dives and three designer additions are in scope. Reuse already-delivered mechanics rather than reimplementing. Numerical suggestions are hypotheses, not fixed acceptance values; test alternatives, propose calibrated values and document chosen trade-offs. Distinguish implemented, verified, accepted, released.
| Report item | Phase |
|---|---|
| A Expanded six Gorilla audibles | PC1 |
| B Interim championships | PC4 |
| C Overlapping broadcaster slots | PC3 (verdict/quantisation bug PC0) |
| 1 Personalities, cliques, promises, working relationships | PC2 (threshold/copy PC0) |
| 2 Story heat, blueprint and finale payoffs | PC1 |
| 3 Contract War Room | PC3 |
| 4 Match psychology directives/post-match beats | PC1 |
| 5 Rich picker/pacing ribbon | PC0 baseline picker/footer, PC1 contextual prediction |
| 6 Championship heritage/defence clocks | PC4 |
| 7 Counter-programming and public hype | PC3 |
| 8 Excursion loans, shared show politics, invasion arcs | PC3 |
| 9 Deterministic curveballs | PC2 |
| 10 Gimmick Lab | PC2 |
| 11 Annual tournaments, earned title contracts | PC4 |
| 12 Board confidence, mandates, optional career climb | PC4 |
| 13 Ringside show-flow, stars, backstage pulse | PC5 (tactical log PC1) |
| 14 Rivalry Ledger/Almanac | PC5 |
| 15 Contextual editorial and promise links | PC0 basic copy, PC2 promise links, PC5 rich history |
| 16 Navigation, native-feeling polish, deferred bundles | PC0 defects, PC5 measured remaining work |
| 17 Overness/workrate/gimmick draw balance | PC1 |
| 18 PPV and tier economics | PC1 calibration; PC3 commercial offers; PC4 unification/mandates |
| 19 House style/pacing/alignment | PC1 |
| 20 AI programmes/rotation and generational turnover | PC3 competition, PC4 ageing/regens |
| 21 Stipulation fatigue/risk | PC1 |
| 22 Factions/civil wars | PC2 |
| 23 Developmental dojo | PC4 |
| 24 Industry era waves | PC4 |
| 25 Editorial special editions | PC5, retain weekly Terra and capped Groq |
| Designer additions: evolving wrestler ambitions, promotion philosophy, organic career milestones | PC2/PC1/PC5 respectively |

## Cross-phase guardrails and acceptance
- Original M12–17 integrity, contracts, event histories, approved Arena Pulse cosmetics, purchased assets, private booking, scripted winners/finishes (including draws) and medical exception remain binding. Retain deterministic, idempotent World Lock; feature events are based on certified evidence, not free rerolls. No artificial title changes, forced booking outcomes, hidden private information or guaranteed positive modifier stacking. A player can ignore optional complexity and still play a satisfying show.
- Game values should be readable at point of decision, with plausible risks and clear consequences. Avoid duplicating already settled benefits: track one certified receipt per eligible event, bound repeated action, cooldowns and caps; compare cumulative stacked effects. Human and AI use compatible rules, not unequal hidden advantages.
- New gameplay state additive, indexed, bounded; migration fresh/repeat/populated rehearsal with history checksums and rollback. Do not backfill new rewards into completed results or silently rewrite existing broadcast/contract terms. No live database edits in Codex. Scope keys to World, promotion, actor and actual authoritative membership, not static management mode or display names.
- Initial JS/CSS M17 measured 204,860 gzip bytes (220 KB stretch, not forced). Keep ordinary reads <=10 indexed statements / <=100 KB serialized DB bytes; full-card documented ceiling 14. No idle polling, N+1, unbounded historical scans or speculative caches. Measure matched 2/8/13-company queries/rows/bytes/API/physical writes/latency plus cold/warm and deferred transfer. Batch weekly processing and index bounded histories. Projections about low DB/AI costs must be verified; local PostgreSQL is not actual Neon billing. Real target <5 GB monthly, preferred <2.5 GB, 14-day read-only observation separately authorised.
- No new paid AI calls, Groq allowance increase or provider retries without separate owner approval. Preserve weekly Terra results and existing Groq news policy, including graceful offline fallback. Do not adopt the creative report's £3/month assertion or remove weekly Terra; owner previously discussed ~£6/month indicative results spend, not authority to change config. Verify effective policy without exposing secrets, report discrepancy for owner.
- For each phase build complete vertical slices, use focused red/green tests and exact final full gate (typecheck/build/media, domain/toolkit, Chromium, PostgreSQL, signed manager journeys, authentic 643/13 Genesis, 52-week certification, matched 13/52/156-week seeds for simulation/economic changes). Run 156-week authentic and stock scenarios where affected; record distribution, failure modes, worst cases, any skipped coverage. Compare same seed/cast/finishes; test adverse, retries, reversed submission, multi-World privacy. Avoid changing tolerances to green. Actual screenshots at 320/390/430 + desktop, contrast and dock, keyboard, reduced motion, purchased skins. Physical iPhone/Safari not proven by Chromium. No false test or billing claims.
- Owner/ChatGPT decides final numerical calibration, material game-design choices and release. Codex proposes supported thresholds, implements complete candidate and pushes checkpoints, not independent redesign. See CODEX-START.md and WORKFLOW.md. Update CURRENT, phase checklist and DEVELOPMENT-LOG after every coherent slice. Never wait until allowance exhaustion.


## Owner-approved artwork workflow — 2026-12-03
Arena Pulse premium presentation remains a hard acceptance gate. Consider static thematic hero/background art on every major surface where it adds atmosphere without competing with data. The owner and ChatGPT create and approve all new imagery in chat before integration. **Codex must not generate, commission, source, redraw or invent substitute artwork.** Codex may optimise approved files (including WebP conversion), use existing approved assets, integrate responsive crops, overlays and placement, and verify the actual implementation. Preserve original visual identity, approved assets and purchased skins. Work on gameplay and polished data-driven layouts independently of pending artwork; record awaiting-art items rather than blocking the phase or presenting placeholders as final art. Priorities: Contract Desk contract/paper/pen desk composition; interim championship/unification, tournament trophies, boardroom and developmental thematic backgrounds; relevant rotating news images beyond the frequently repeated new champion image. Category-match and rotate approved news images deterministically without new routine database requests. Static local assets, measured transfer, deferred loading where appropriate, accessible contrast, compact spacing, meaningful icons, legible typography, no walls of text or baked-in dynamic text. Coordinate an explicit approved-assets handoff with owner/ChatGPT before integration; no Phase 5 scope creep.
