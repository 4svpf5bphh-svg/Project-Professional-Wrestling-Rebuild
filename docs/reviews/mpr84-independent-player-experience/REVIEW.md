# Independent PPW Player Experience Review — MPR8.4 (December 2026)

- **Reviewed Release**: MPR8.4 (`970ca223326e5b273551b40736a90595753c86b4`, PR #197)
- **Review Branch**: `reviews/mpr84-independent-player-experience` (commissioned at `dde713732a5d8fbc5ee03e94859ea3dfe837a63d`)
- **Playtest World**: Fresh authentic original-main Genesis (`039a76481412df289704a5710d1622dc20f74fec`), World `world-20261213`, seed `20261213` — 13 promotions (8 locked real-world + 5 claimable fictional), 643 wrestlers, 60 venues, 20 markets, 478 contracts, 26 championships.
- **Supporting Artefacts**:
  - Compact 10-week diary & full-game coverage matrix: [SESSION-DIARY.md](SESSION-DIARY.md)
  - Sanitized live-session API/SQL telemetry: [evidence/session-telemetry.json](evidence/session-telemetry.json)
  - 21 curated mobile screenshots (`390px`, `320px`, `430px`): [evidence/](evidence/)

> **Methodology & Epistemic Hygiene**: I played **10 consecutive in-game weeks** across **two signed human managers** in the same disposable 13-promotion World on mobile touch Chromium (`390×844`, plus `320×568` and `430×932` checks; ~28–32 min estimated active play / 54 min wall-clock; 336 clicks on Manager 1, 96 on Manager 2) **before** inspecting source code. Throughout this review, I distinguish **Observed Gameplay**, **Code-Verified Root Causes**, and **Opinion / Hypotheses**. External/paid AI providers were blocked (`providerRequests: 0`); all observed prose is deterministic fallback and does not predict live LLM editorial quality. A separate Codex track (MPR8.4.1) is handling live AI results fixes and was not fetched, merged, or modified. Mobile findings come from Chromium touch emulation, not physical iPhone hardware.

---

## 1. Executive Verdict

### Would I play another 12 weeks?
**Yes — enthusiastically for the booking-to-PPV core loop, with real reservations about weekly chores and commercial progression.**

At its heart, PPW MPR8.4 already delivers the elusive magic that makes wrestling management sims addictive: looking at a flawed roster with real constraints (Samoa Joe's `41` Stamina, limited 3–10 date indie contracts, vacant titles, a home territory that loves technical wrestling), patiently building a rivalry across six weeks, stepping up from a 2,097-seat hall to an 8,288-seat arena for a PPV, and watching a **Steel Cage World Championship main event** erupt into a **94/100 crowd surge**, **4,594 live attendance**, **2,750 PPV buys**, and a **+$8,886 net profit**. That payoff genuinely made me want to book Season 1's second quarter immediately.

What drags the experience down is **friction wrapped around that great core**: 32 destinations in the `More` hub, 8-click dark-week approval rituals every single fortnightly off-week in two-player play, an 11-button filter wall burying Backstage messages, strictly dominated `+1% / −1%` Media Scrum choices, a `−$50k/week` pay-cut trap on the very first unlocked TV deals, and repetitive deterministic adviser/Hot Tag copy. PPW does **not** need more systems before private beta — it needs **sharpening, pruning, and bug-fixing of what is already there**.

### Top 5 Things That Make PPW Fun
1. **PPV build-and-payoff actually works**: Ticket demand, PPV buys, merch, crowd flow (`77 → 85 → 75 → 94`), and title stakes visibly responded to 6 weeks of patient booking (Observed: Week 7 PPV jumped from 3,322 empty forecast to 4,594 certified attendance and 2,750 buys; [16-ppv-ringside-report-390.png](evidence/16-ppv-ringside-report-390.png)).
2. **Real, legible promoter economics on every show**: Choosing `River Territory Hall` (2,097 sellout) over `River Territory Arena` (8,288 seats) flipped Week 1 from a projected loss into `+$68,747` pre-talent; doubling up Samoa Joe across promo + main event saved a second `$14,295` fee; River City Wrestling finished Week 10 at `$6,122,109` while high-burn Coastal Strike Pro sank to `$5,539,490` — a `$582k` divergence in 10 weeks.
3. **Wrestler constraints create authentic wrestling decisions**: Limited contract dates (3–10 left), Stamina (`41` on Samoa Joe), In-Ring vs Presentation splits (`96` Presentation on Joe; `89` In-Ring on Mayu Iwatani & Alex Shelley), `Technical Renaissance` era feedback, and **Booker's Notebook** chemistry notes ([14-bookers-notebook-390.png](evidence/14-bookers-notebook-390.png)) reward booking like a wrestling promoter rather than sorting a spreadsheet.
4. **Backstage texting & contract drama generate organic stories**: Skye Blue texting after her Week 1 loss, Mayu Iwatani citing her exact `$715` merch sales in renewal talks, and a genuine sealed two-manager bidding war for free-agent Austin Gunn (reuniting **The Gunns**) felt vividly alive ([11-skye-blue-chat-390.png](evidence/11-skye-blue-chat-390.png), [12-talent-market-offer-390.png](evidence/12-talent-market-offer-390.png)).
5. **Fast-path booking & visual craft**: `Build a weekly card` + `Quick singles` cut a full 3-match TV show down to **16 clicks (~25 sec)**, and the visual presentation (portraits, belts, Brick/Syble art, Ratings War cards, clean `320px/390px/430px` responsiveness with `0px` overflow) feels genuinely cohesive ([03-right-hand-modal-390.png](evidence/03-right-hand-modal-390.png), [06-samoa-joe-dossier-390.png](evidence/06-samoa-joe-dossier-390.png), [19-ratings-war-390.png](evidence/19-ratings-war-390.png)).

### Top 5 Frustrations
1. **Two-manager off-week dark-week bureaucracy (Observed)**: Starting Independent promotions run fortnightly (`W1, W3, W5, W7...`), so half the season is scheduled off-weeks. Yet every off-week (`W2, W4, W6`), `Shared World readiness` flags both promotions `"Card needs attention"` and requires **4 separate modal confirmations (8 clicks across both managers)** just to advance past a calendar off-week.
2. **Unlocked TV network deals are a `−$50k/week` trap (Observed)**: Working 10 weeks (6 certified shows) to unlock `CircuitOne` (`$29,635/wk`) and `PulseStream` (`$27,555/wk`) only to see `"$49,379 less each week"` / `"$51,459 less each week"` against `$79,014/wk` inherited unsigned media income turns a major milestone into a trap ([18-commercials-unlocked-390.png](evidence/18-commercials-unlocked-390.png)).
3. **Multiplayer stale-revision friction & dead-end on Programmes (Observed + Code-verified)**: Any save by Manager 2 increments global `world.revision`, forcing double-saves in Booking Room and **completely trapping** `Start rivalry` in `programme-desk.ts` (`"A rivalry has changed..."`) until the player leaves and reloads the page.
4. **Meaningless / friction-heavy UI wrappers (Observed + Code-verified)**: Backstage opens with 11 `Message filters` expanded over 85% of the screen ([10-backstage-filter-wall-390.png](evidence/10-backstage-filter-wall-390.png)); Meet the Press literally labels buttons `+1% demand` vs `−1% demand` with no trade-off ([17-ppv-media-scrum-390.png](evidence/17-ppv-media-scrum-390.png)); `"Your first show · Read your results"` stays stuck on Home in Week 10 ([20-home-320.png](evidence/20-home-320.png)); Angle Editor forces an extra empty Step 4 review screen; numeric `Duration` blur swallows the next button tap.
5. **Deterministic copy repetition & rough presentation edges (Observed + Code-verified)**: Brick repeated `"Pick the next stake the crowd can see..."` verbatim in Weeks 2, 3, 7, and 8 (and said `"No current priorities"` on Day 1); Hot Tag printed the exact same Hardcam Helen / `@FourPointNineStars` comment back-to-back for both PPV title wins; Steel Cage 1v1 main event was labeled **`STEEL CAGE · SINGLES TAG MATCH`**; formed tag team **The Gunns** displayed as `Austin Gunn & Colten Gunn` in Booking Room and Road Agent notes (`"Austin Gunn vs Colten Gunn vs Lio Rush vs Zak Knight"`).

### Memorable Session Anecdotes (Concrete Observed Facts)
- **The Austin Gunn Bidding War & Reunion of The Gunns**: In Week 2, free agent **Austin Gunn** texted RCW while his brother **Colten Gunn** was already on my roster. I sent a sealed 26-week/20-date offer while Manager 2 (**Coastal Strike Pro**) sent a competing sealed 12-week/9-date offer (with zero leak of my bid). Because independent contracts are non-exclusive, Austin Gunn signed with **both** promotions — winning RCW's inaugural Tag Team Championship alongside Colten Gunn on Sunday of Week 7 (`★3.75`) just 48 hours after wrestling Steve Maclin for Coastal Strike Pro on Friday! That felt like true real-world indie wrestling.
- **Overriding the AI Head Booker to Save My PPV Main Event**: In Week 5, I tested `Delegate` (`Let AI book this show`). The AI Head Booker generated a solid undercard (`Max Caster vs Alex Shelley`, `Mayu Iwatani vs Thekla`), **but booked `Samoa Joe def. Bobby Lashley` clean in 18 minutes on free TV two weeks before my PPV** ([15-ai-head-booker-draft-390.png](evidence/15-ai-head-booker-draft-390.png)). Because the draft stayed editable, I overrode Slot 3 into a 13-minute **Double Disqualification**. Result: Mayu vs Thekla hit `★4.25`, the Double DQ brawl popped `79/100` crowd, and two weeks later the Steel Cage payoff at **River City Wrestling Premium** hit **`94/100` crowd surge** and **`+$8,886` profit** ([16-ppv-ringside-report-390.png](evidence/16-ppv-ringside-report-390.png)).
- **Two Promotions, Two Completely Different Seasons**: Running **River City Wrestling** (River Territory, 75 wrestling interest, 111 spending power, `+$15,561/wk` margin) vs **Coastal Strike Pro** (Coastal District, 25 interest, 56 spending power, `−$47,690/wk` burn) produced totally different decisions. Even using `Lean` production in a 1,233-seat hall, CSP lost `$460,510` in 7 weeks (and Syble immediately pivoted to financial warnings), while RCW grew cash to `$6,122,109` — yet CSP beat RCW in TV ratings every single week (`0.11–0.12` vs `0.07–0.09`), creating genuine head-to-head tension.

### Initial Impression (Weeks 1–2) vs Later Career (Weeks 7–10)
- **Weeks 1–2**: Visually impressive, exciting roster discovery, slightly intimidating breadth (32 `More` destinations), clunky Day-1 moments (3 onboarding screens, Brick having "no priorities", generic starting names `Titan Pro / Titan Wrestling / Titan Combat / Ironclad Pro / Ironclad Federation` rescued by immediate rebranding).
- **Weeks 7–10**: The game **gets noticeably better** once chemistry notes fill Booker's Notebook, contract dates start running dry (`Mayu Iwatani`, `Thekla`, `Max Caster` hitting 0 dates in W10), PPVs pay off long feuds, and Ratings War trends become a personal obsession — *except* where repetitive off-week approvals, stuck onboarding chrome, repeated Brick lines, and the Commercials pay-cut trap break immersion.

### Keep · Simplify/Remove · Improve · Defer
| Keep | Simplify / Remove | Improve | Defer |
| --- | --- | --- | --- |
| Booking Room live box-office & talent-fee forecast | Collapse 11 Backstage `Message filters` by default; trim redundant `More` list duplication | Auto-advance scheduled calendar off-weeks without 4× dark-week modals | New match types, extra stipulations, or deeper psychology sliders |
| `Build a weekly card` & `Quick singles` fast paths | Remove Step 4 empty Review screen on Angles when staff have 0 warnings | Fix Commercials starter-network economics so first TV deal isn't a `−$50k/wk` pay cut | Expanded press conferences / media mini-games |
| Booker's Notebook chemistry discovery & limited-date indie contracts | Remove `+1% / −1%` spoilers from Meet the Press (or replace with real trade-offs / hide until redesigned) | Fix Programmes stale-revision dead-end, `SINGLES TAG MATCH` bug, stuck First Show banner, duration blur tap-swallow | MPR9 friend-invite flows & cross-world social features |
| Backstage texting, sealed offers, non-exclusive multi-company talent, Legends Vault | Merge redundant `Identity` → `Join World` onboarding step into one button | Teach AI Head Booker to protect active PPV-bound rivalries & include 1 feud angle on TV | Cosmetic economy expansion (rebalance KP earn rate first) |

---

## 2. Category Scores (0–10)

> *Note: Scores reflect one reviewer's hands-on judgment across a 10-week disposable playtest, not player research. AI/Narrative Experience is reported as a separate diagnostic per assignment; live provider output was not authorised (`N/A`), so the weighted composite uses the full 100% non-AI weights transparently without reweighting distortion.*

| Category | Weight | Score | Confidence | Rationale (Observed vs Code) |
| --- | ---: | ---: | --- | --- |
| **Fun / Weekly Loop** | 25% | **7.5 / 10** | High | Genuine "one more week" pull from feud build, live show economics, and PPV payoff (`94/100` Steel Cage). Held back by fortnightly off-week approval chores and angle/blur booking friction. |
| **Meaningful Agency** | 15% | **8.0 / 10** | High | Venue sizing, ticket elasticity, stamina/dates management, contract timing, and PPV pacing all produced clear, proportionate consequences. Docked for trivial `+1% / −1%` Media Scrum and `−$50k/wk` TV deal trap. |
| **Emergent Storytelling & Immersion** | 15% | **7.0 / 10** | High | Strong structural storytelling (The Gunns reunion, Skye Blue's momentum promise, Mayu's `$715` merch leverage, 13-promotion living world). Docked for deterministic prose repetition (Brick, Hot Tag duplicates), tag-name omission, and `SINGLES TAG MATCH` label bug. |
| **Progression & Replayability** | 10% | **7.0 / 10** | Medium | Contrasting promotions played genuinely differently (`+$122k` vs `−$460k`); Board Goals, Standing tiers, Making Stars, and 130-legend Vault offer great medium-term hooks. Docked for `−$50k/wk` first TV deals and slow `100 KP` cosmetic pacing. |
| **Challenge & Fairness** | 10% | **7.5 / 10** | High | Fair, readable economics and real mid-season roster attrition (3 stars hitting 0 dates in W10). No arbitrary punishment observed. Docked slightly because `$6M` starting cash cushions even heavy losses for ~1 year. |
| **Wrestling Authenticity** | 5% | **8.5 / 10** | High | Signature moves (`Sliced Bread`, `Muscle Buster`, `Code Red`), 15 stipulations, 10 wrestling finishes, stamina/style/era alignment (`Technical Renaissance`), non-exclusive indie sharing, and Road Agent/Gorilla touchstones feel made by a real fan. |
| **Interface, Accessibility & Onboarding** | 10% | **6.5 / 10** | High | Gorgeous visual hierarchy and `0px` overflow at `320/390/430px`. Docked for 32-destination sprawl, Backstage 11-filter wall, stuck Week-10 onboarding banner, redundant Join screen, duration blur tap-loss, and bare-name Programme pickers. |
| **Multiplayer Experience** | 5% | **6.5 / 10** | Medium-High | Sealed bidding, strict private boundaries, spoiler-free Ratings War, and Promoter Relations (talent sharing/supershows) are genuinely compelling. Docked sharply for 8-click off-week dark-week bureaucracy, global `world.revision` collisions, and stale top-bar week state on `p2`. |
| **Technical Reliability & Efficiency** | 5% | **8.5 / 10** | High | Zero crashes, zero overlapping SQL queries, `0` provider leaks, median `4 SQL / 58 ms` on `/api/card`, clean `ppw verify quick` pass. Docked for `951 kB` raw CSS / `816 kB` raw JS chunk, Programmes `STALE` dead-end, and `p2` stale week header. |
| **Weighted Overall Score** | **100%** | **7.4 / 10** | **High** | Strong, genuinely fun core wrestling management game held back from an 8.5+ beta by fixable UX friction, off-week multiplayer chores, and a handful of glaring polish bugs. |

### Separate Diagnostic: AI & Narrative Experience
- **AI Head Booker (Deterministic Booking Assistant)**: **6.5 / 10 (High confidence — Observed + Code-verified)** — As a *single-show editable draft* and *vacation/autopilot safety net*, it is fast, respects promises/creative control/cash limits, and removes chores; however, it drafts 0 angles, ignores tag divisions on TV, repeats recent matchups (`Thekla vs Zelina`), and gave away my PPV main event clean on free TV two weeks before PPV ([src/db/head-booker.ts](../../../src/db/head-booker.ts#L192-L228)).
- **Live Provider Editorial / Voice (Groq / Gemini / OpenAI)**: **N/A (Not Tested — Prohibited)** — External calls were blocked (`providerRequests: 0`). Deterministic fallback text was factual and hallucination-free, but terse and repetitive by Week 4 (Brick's repeated briefing/post-show reviews, duplicate Hot Tag title comments, awkward `"The desk's theory: Our theory is..."` Dirt Sheet phrasing, singular verbs on plural tag teams). *Note: MPR8.4.1 live AI results hotfix is separate and outside this review.*

---

## 3. Deep-Dive Gameplay & Design Analysis

### 3.1 Core Loop, Chores vs Depth, and Wrestling Sim Comparisons
Compared to classic PC wrestling sims (**EWR**, **TEW**, **Pro Wrestling Sim**):
- **Where PPW beats classic desktop sims on mobile**: Classic TEW/PWS often bury players in 20-field match forms, micromanaged road-agent notes, and spreadsheet fatigue. PPW's **`Build a weekly card`** (16 clicks for a full show) paired with **real-time box office + talent fee forecasts** is a huge mobile breakthrough — you feel like a promoter immediately without studying formulas.
- **Where classic sims have a transferable lesson PPW should borrow**:
  - **EWR's snappy frictionless flow**: In EWR, adding an angle never forces a separate "Step 4 Review" confirmation screen when nothing is wrong, and off-weeks pass cleanly without bureaucracy. PPW's Angle Editor Step 4 review and 8-click dark-week consents violate that snappy rhythm.
  - **TEW's storyline/feud awareness**: In TEW, the game warns you if you burn a fresh PPV matchup on free TV or forget an active storyline; PPW's Booking Room has `Continue a programme` (great!), *but* never clears those prompts once the programme is already on tonight's card, and AI Head Booker actively gives away PPV blowoffs on TV.
  - **TEW/PWS roster & tag identity**: When you formally create **The Gunns**, the whole game — Booking Room, Match Editor, Ringside headlines, Road Agent notes — should call them **The Gunns**, not `Austin Gunn & Colten Gunn` or `"Austin Gunn vs Colten Gunn vs Lio Rush vs Zak Knight"`.

### 3.2 AI Head Booker: Does Delegation Remove Chores or Fun?
- **Single-Show Draft (`Delegate` → `Let AI book this show`)**: **Removes chores while preserving fun — when edited.** Drafting Week 5's undercard in 1 click and overriding the main event into a Double DQ felt *empowering*, like having a real booking committee whose rough draft you rewrite with a red pen.
- **Ongoing Delegation (Weeks 8–9)**: **Removes chores AND removes creative ownership.** It worked reliably as autopilot (auto-booked Week 9 to a `74/100` crowd, stepped up to Arena, grew TV rating to `0.09`, bypassed off-week approval friction), which is valuable if a multiplayer friend is away for a week — *not* as the primary way to play.
- **Key fix needed**: Make AI Head Booker aware of upcoming PPV dates within 3 weeks (never burn a high-heat active programme match clean on free TV right before a PPV — book a promo/tag/proxy bout instead!), and allow 1 story angle on TV drafts.

### 3.3 Economics & Commercial Progression
- **Show-level economics are excellent**: Venue size, ticket pricing elasticity, production tiers, merchandise, and once-per-show appearance fees created real promoter dilemmas every week.
- **Two glaring economic issues observed**:
  1. **Starter TV deal pay-cut trap** (Observed Week 10, [18-commercials-unlocked-390.png](evidence/18-commercials-unlocked-390.png)): Inherited unsigned media income (`$79,014/wk` for RCW) is **2.7× higher** than the first unlocked network offers (`CircuitOne` `$29,635/wk`, `PulseStream` `$27,555/wk`). Signing a network deal you spent 10 weeks unlocking inflicts a `−$49,379/wk` to `−$51,459/wk` penalty plus a strict `0.15` rating mandate. Either inherited unsigned media income should taper/expire cleanly after an opening grace period, or starter networks should pay competitively above baseline so signing your first TV contract feels like a triumph, not self-sabotage.
  2. **Cash cushion vs burn visibility**: Starting all 5 Independent promotions with an identical `$6,000,000` cash pile means even Coastal Strike Pro's severe `−$65k/wk` average bleed takes ~90 weeks to hit zero, muting short-term existential tension (Opinion/Hypothesis — warrants testing with real players).

### 3.4 Interface, Navigation & Small-Screen Polish
- **Strengths**: Visual identity is cohesive and distinctive; `320px`, `390px`, and `430px` all rendered with **`0px` horizontal overflow** ([20-home-320.png](evidence/20-home-320.png), [21-home-430.png](evidence/21-home-430.png)); Wrestler Dossiers and Match Editor Step 2 are genuinely pleasant on a phone.
- **Friction points observed**:
  - **32 destinations in `More`** ([07-management-hub-390.png](evidence/07-management-hub-390.png)): The sheet renders 7 Department cards *and* dumps all 32 links below them, creating navigation sprawl. Home also duplicates Backstage and Business links in stacked sections.
  - **Backstage 11-filter wall** ([10-backstage-filter-wall-390.png](evidence/10-backstage-filter-wall-390.png)): `Message filters` opens expanded on `#/backstage/unread`, hiding the inbox below the fold.
  - **Inconsistent World sub-nav**: `Promoter Relations` appears on `Industry` and `Ratings War`, but disappears when you switch to `Media` (`Official News` / `Dirt Sheets`).
  - **Programme picker vs Match picker**: Match Editor's wrestler picker shows Face/Heel, Overness, In-Ring, Fatigue, and Dates Left; Programme creation's picker shows bare names only.
  - **Stuck onboarding banner**: `first-show-guide.ts` kept `"Your first show · Read your results"` pinned at the top of Home in Week 10 after 6 completed shows.

---

## 4. Prioritised Recommendations

### Must-Do Before Private Beta (Maximum 5)

| # | Item | Type | Player Benefit | Scope | Confidence | Risk | Neon/AI Cost |
| --- | --- | --- | --- | --- | --- | --- | --- |
| **1** | **Eliminate manual dark-week approvals on scheduled calendar off-weeks & fix multiplayer `STALE` revision dead-ends** | Defect / UX Essential | **Very High** — Removes 8 clicks/off-week between friends and stops `programme-desk.ts` from trapping concurrent players on `Start rivalry`. Scope optimistic locking per-promotion for private writes where safe, and auto-reload revision on `STALE`. | Medium | High (Observed + Code) | Low | Neutral / slightly lower (fewer failed retries) |
| **2** | **Fix the starter TV network pay-cut trap (`CircuitOne` / `PulseStream` paying `−$50k/wk` vs inherited media)** | Economic Defect | **Very High** — Ensures unlocking your first TV deal at 6 shows is an exciting progression milestone instead of a trap players must decline. | Small–Medium | High (Observed) | Medium (re-check 52-week balance) | Zero |
| **3** | **Fix high-visibility booking & mobile UX defects**: collapse Backstage's 11 `Message filters` by default; auto-complete `first-show-guide.ts` when any show result is viewed; fix `Duration` blur swallowing the next tap; reset `+ Add match` to `Singles · 1v1` and skip empty Angle Step 4 Review when staff have 0 warnings. | Defects | **High** — Eliminates the most frequent weekly mobile annoyances in every session. | Small | High (Observed + Code) | Low | Zero |
| **4** | **Fix immersion-breaking presentation bugs**: `formatTitle()` producing `STEEL CAGE · SINGLES TAG MATCH` (`src/domain/show-broadcast-review.ts:87`), formed tag team names (`The Gunns`) dropped in Match Editor/Ringside/Road Agent, `0 certified [premium] events` wording in PPV Planner, Day-1 Brick `"No current priorities"` empty state, and plural verb agreement (`captures`/`wins`) on tag teams. | Defects | **High** — Preserves wrestling immersion during the highest-emotion moments (PPV title wins & Day-1 onboarding). | Small | High (Observed + Code) | Low | Zero |
| **5** | **Fix Meet the Press (`premium-press-screen.ts`) strictly dominated `+1% / −1%` answers** | Design Defect | **Medium–High** — Either replace raw `+1% / −1%` spoilers with genuine wrestling trade-offs (e.g., *Put over champion* = +Morale/Prestige vs *Tease rematch* = +Feud Heat vs *Talk business* = +Market Demand) — reusing existing morale/heat/demand levers — or hide the effect spoilers and diversify consequences so the post-PPV scrum feels like a real choice. | Small | High (Observed + Code) | Low | Zero |

### Worthwhile Later Improvements (Maximum 5)

| # | Item | Type | Player Benefit | Scope | Confidence | Risk | Neon/AI Cost |
| --- | --- | --- | --- | --- | --- | --- | --- |
| **1** | **Make AI Head Booker PPV-aware & angle-capable**: Avoid burning active high-heat rivalry matches clean on TV within 3 weeks of a confirmed PPV, and allow 1 feud promo/angle on TV drafts. *(Real decision: trust AI draft vs override; reuses `head-booker.ts` + `annual-premium-plan`; cheaper alternative: warn badge in Booking Room when AI picks a PPV-bound pair.)* | Improvement | **High** — Turns single-show AI draft from a useful rough scaffold into a genuinely smart booking partner. | Medium | High (Observed + Code) | Low | Zero |
| **2** | **Give the 5 claimable starting promotions distinct names & starting identities**: Replace repetitive `Titan ___ / Ironclad ___` names and identical `$6M` / 18-wrestler / 2-belt templates with distinct company identities (e.g., a gritty workrate indie with `$2.5M` cash, a flashy star-driven upstart, a women's-focused challenger). *(Real decision: meaningful Day-1 campaign choice; reuses Genesis projection; cheaper alternative: diversify names + starting cash/roster profiles in original-main export.)* | Improvement | **Medium–High** — Dramatically boosts Day-1 excitement and replayability. | Medium | Medium (Observed + Opinion) | Medium | Zero |
| **3** | **Deduplicate deterministic briefing & Hot Tag copy + clean up social handles**: Expand Brick/Syble deterministic pool so they don't repeat identical lines 4 weeks in a row, prevent duplicate Hot Tag templates on double-title shows, and drop ugly hash suffixes (`@SamoaJoe17v8`) from display handles. | Polish | **Medium–High** — Keeps Weeks 4–20 feeling fresh even when live AI providers are off or rate-limited. | Small | High (Observed) | Low | Zero |
| **4** | **Consolidate navigation sprawl & align pickers**: Trim duplicated links in `More` (keep 7 department cards + search; move raw 32-link dump behind an accordion), restore `Promoter Relations` consistently across all World tabs, and reuse Match Editor's rich wrestler picker inside Programmes. | UX Improvement | **Medium** — Reduces cognitive load for new mobile players. | Small–Medium | High (Observed) | Low | Zero |
| **5** | **Rebalance early KP earn cadence & reward celebration**: Add a clear KP toast/summary on claiming show rewards and review `100 KP` vs `1,000–1,500 KP` cosmetic prices so active players unlock their first skin/poster within their first ~6–8 weeks rather than ~40 weeks. | Progression Polish | **Medium** — Makes Presentation Studio rewarding during a player's first season without touching gameplay balance. | Small | Medium (Observed + Opinion) | Low | Zero |

### What NOT to Build
- **Do NOT add more match sliders, extra booking steps, or more `More` hub departments**: 6 psychology sliders and 32 destinations are already near the ceiling for a phone screen.
- **Do NOT add daily login streaks, loot boxes, paid KP boosts, or forced daily engagement**: PPW's earned-in-the-ring Legends Vault and cosmetic-only Presentation Studio are a huge moral and competitive strength — keep them pure.
- **Do NOT add auto-advance on both managers ready**: Preserving explicit World Lock / operator control avoids accidental lockouts in asynchronous multiplayer.
- **Do NOT expand Dirt Sheets or Media Scrum into lengthy multi-paragraph AI walls**: Short, punchy, *consequential* moments beat long walls of fluff text every time.

---

## 5. Engineering Appendix (Targeted Local Evidence)

### 5.1 Live 10-Week Session Telemetry (`evidence/session-telemetry.json`)
Measured directly via `startMilestone8Host` against disposable PostgreSQL 16.16 (`ppw_m8_review`, migrations `0001–0241`, 13 promotions, 643 wrestlers, 2 signed managers across Weeks 1–10):
- **External / paid provider requests**: **`0`** (strictly blocked and verified).
- **Overlapping `pg.Client` SQL queries**: **`0`**.
- **Total API calls**: `346` across 10 weeks and 2 browsers (`2.62 MB` total API response bytes; `12,584` SQL statements total, of which the majority occurred inside the 9 full 13-promotion World advancements).
- **Key interactive endpoint medians**:
  - `/api/card` (multiplexed desk/booking endpoint, 252 calls, `0` errors): **median `57.8 ms`**, **median `4` SQL statements**, `8` rows, `4.4 KB` SQL / `4.4 KB` API.
  - `/api/session` (16 calls; 5 expected pre-auth `401`s): **median `2` SQL statements**, `1` row, `1.0 KB` SQL / `447 B` API.
  - `/api/playtest-week` (43 staged calls across 9 week advances): **median `803.6 ms`**, median `166` SQL statements/stage (max `1,383` SQL on the full 13-promotion resolution stage).
  - `/api/results-commentary` (5 calls, `0` errors): **median `37.2 ms`**, `1` SQL statement, `24 B` API.
- **Background polling check (Code-verified)**: Only two `setInterval` timers exist in frontend code: a local 1-second UI countdown (`src/ui/world-home.ts:197`, zero network calls) and an operator-only 5-second Admin diagnostics refresh (`src/ui/admin-centre.ts:176`). Zero recurring player-screen Neon polls.

### 5.2 Build, Verification & Bundle Footprint
- `node scripts/ppw.mjs verify quick` passed on `dde713732a5d8fbc5ee03e94859ea3dfe837a63d`:
  - `npm run typecheck`: **exit 0** (46s)
  - `npm run web:build`: **exit 0** (11s)
  - `node scripts/verify-legend-release-bundle.mjs`: **exit 0** (0s)
- **Built bundle observation**: Initial transfer is healthy (`initialJs: 59.7 KB gzip`, `total: 237.7 KB gzip`), **however** `dist/web/assets/index-*.css` is **`951.3 kB` raw (`178.0 kB` gzip)** and `dist/web/assets/card-browser-*.js` is **`816.0 kB` raw (`265.2 kB` gzip)** (Vite emitted a `>500 kB` chunk warning). Worth code-splitting `card-browser` and pruning unused/legacy CSS before wider mobile rollout.

### 5.3 Code-Verified Root Causes of Observed Defects
- **Programmes `STALE` dead-end**: [src/ui/programme-desk.ts](../../../src/ui/programme-desk.ts#L98-L110) throws on `status === "STALE"` without calling `await port.load()`, leaving `view.worldRevision` stale forever until page navigation.
- **`STEEL CAGE · SINGLES TAG MATCH`**: [src/domain/show-broadcast-review.ts](../../../src/domain/show-broadcast-review.ts#L82-L88) checks exact `format === "SINGLES"` and falls through to `format.toLowerCase() + " tag match"` when stipulation text precedes `"SINGLES"`.
- **Stuck First Show Guide**: [apps/web/src/first-show-guide.ts](../../../apps/web/src/first-show-guide.ts#L11-L19) always returns `"Read your results"` whenever any completed show exists unless manually dismissed; viewing results via Admin or Tape Library never marks `progress.done = true`.
- **Backstage filter wall**: [src/ui/persona-desk.ts](../../../src/ui/persona-desk.ts#L1121-L1133) opens the 11-filter `<details>` panel expanded when entering `#/backstage/unread`.
- **PPV Planner `"0 certified events"`**: [src/ui/show-planner.ts](../../../src/ui/show-planner.ts#L695) interpolates `recentPremiumEvents` into `"certified events in the preceding six weeks"` without stating `"premium"`.
- **Meet the Press dominated hints**: [src/ui/premium-press-screen.ts](../../../src/ui/premium-press-screen.ts#L79-L85) renders explicit `"+1% demand"` / `"−1% demand"` hints beneath choices with no offsetting trade-offs.

### 5.4 Data Safety, Privacy & Prior Review Comparison
- **Privacy (Observed)**: Manager 2 could never see Manager 1's unconfirmed/confirmed cards, sealed Austin Gunn contract bid, Backstage messages, or unrevealed Week 1 Ratings War numbers.
- **Archived prior review (`docs/reviews/mpr8-independent/PPW-Review.md` at `89b0d103b8ca1a5c4f851a057726e859bb0512d5`)**: Not present in this shallow review checkout; omitted rather than guessed or inherited.

---

## 6. Release Readiness Opinion (Not Release Authorisation)
PPW MPR8.4 is **already genuinely fun and technically rock-solid** on its core booking-to-PPV loop, and is close to private beta readiness. My recommendation is **Conditional Ready for Private Beta after addressing the 5 Must-Do items above** (plus Codex's separate MPR8.4.1 live AI results fix) — specifically fixing two-manager off-week dark-week approvals, the `programme-desk.ts` stale-revision dead-end, the starter TV deal pay-cut trap, and the small cluster of high-visibility mobile/presentation bugs (`STEEL CAGE · SINGLES TAG MATCH`, Backstage filter wall, stuck First Show banner, duration blur tap-swallow, Meet the Press hints). All five are surgical, low-risk fixes with huge player-experience leverage.
