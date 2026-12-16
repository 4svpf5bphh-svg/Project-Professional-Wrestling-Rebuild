# PPW — Full Independent Player Experience Review (MPR11 Private Multiplayer Beta Candidate)

| Field | Detail |
| --- | --- |
| **Repository** | `4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild` |
| **Branch** | `artwork/mpr11-final-roster-and-portraits` |
| **Exact Commit Reviewed** | `392384c8ea92b853f0f0a303596dadc52faccbf1` |
| **Evidence Provenance Legend** | **[Playtest]** Observed live during our authenticated two-manager 8-week playthrough · **[Code]** Established via source inspection · **[Unverified]** Outside read-only offline/emulated scope |

---

## 1. The New Player Experience

**Verdict:** Visually inviting and evocative on Screen 1, but bogged down by **six sequential onboarding gates**, opaque endgame jargon on the Promotion Picker, missing Preparation links for Staff, blind Favour guest picks, and a broken Talent Market default sort. A friend handed minimal instructions would likely message you 2–3 times during their first 20 minutes.

- **Login & Initial Presentation [Playtest]:** The Login screen ([`01-login-390.png`](screenshots/01-login-390.png)) nails the first impression: crisp dark-navy/gold Arena Pulse aesthetic, confident typography (*"YOUR PROMOTION. YOUR LEGACY. ENTER THE LOCKER ROOM."*), clean inputs, and zero clutter. One small ambiguity: the three secondary mode buttons underneath (`Use player ID`, `Use sign-in key`, `I have an invitation`) look visually identical, giving no active-state highlight to `Use player ID`, so an invited friend may hesitate over whether to type their credentials or tap `I have an invitation`.
- **Invitation & Joining Flow [Playtest]:** After signing in, the player hits **four more full-screen gates** before seeing their office:
  1. `YOUR IDENTITY` → enter manager name → gold `"Enter the wrestling world"`.
  2. `PPW / WORLD INVITATION` → repeats the exact same `"ENTER THE LOCKER ROOM"` headline you just saw on Login, with a smaller teal `"Join World"` button.
  3. `CHOOSE YOUR PROMOTION` ([`02-promotion-picker-390.png`](screenshots/02-promotion-picker-390.png)) → displays the two founding independents (`Northstar Pro` and `Crown Pro`).
  4. `MAKE IT YOURS` → rename or keep your promotion name, displaying two identical primary-gold buttons (`Save promotion name` and `Keep Northstar Pro`) stacked directly atop one another.
  5. Then on Home, a **sixth** setup prompt (`Choose your Right Hand`) before Calling in a Favour unlocks.
- **Choosing & Establishing a Promotion [Playtest + Code]:** The Promotion Picker cards usefully show starting cash (`~$5.95M`), home territory, 16 signed wrestlers, featured stars (`Samoa Joe, Adam Cole, Mayu Iwatani` vs `Sareee, Tetsuya Naito, Steve Maclin`), and championships. However:
  - The intro paragraph (`apps/web/src/main.ts:1494`) reads: *"Compare this week's guarantees before event costs and appearance fees. Meet a board target with 64+ confidence to compete for a higher-tier offer early next season. Both companies must be healthy."* To a brand-new player who hasn't even seen the game yet, `"64+ confidence"` and `"higher-tier offer early next season"` are completely opaque jargon.
  - Both cards headline **`Weekly margin · -$133,172`** / **`-$135,821`** in bold gold without explaining that TV and sponsor deals negotiated during Preparation will offset most of that burn.
- **Understanding Preparation Weeks, World Lock & What to Do Next [Playtest + Code]:**
  - Once on Preparation Week 1 Home ([`04-prep-home-brick-390.png`](screenshots/04-prep-home-brick-390.png)), the game clearly directs you to **Meet broadcasters & sponsors** and **Calling in a Favour**, and explains *"Regular shows start in Weeks 1, 3 and 5. Unused dates expire after Week 6."*
  - **Major omission:** **Staff Office / Staff Market is completely absent from Preparation Home** (`src/ui/world-home.ts:294-352`). Sealed staff bidding is active during Preparation (with Week 1 start dates and $0 prep payroll), yet a new player has no prompt or link to discover it unless they hunt through `More → Backstage → Staff Office`.
  - **Blind Favour selection:** Calling in a Favour presents 4 attractive real-world guests (e.g., Buddy Matthews, Naomichi Marufuji, Kairi Sane, Nyla Rose) with portrait, division, and dollar price — **but zero wrestler stats, alignment, style, or pre-signing dossier button** (`Open guest dossier` only unlocks *after* you spend your sole Favour).
  - **Misleading Week 1 Hero:** Once Competitive Week 1 opens, Home displays **`NO SHOW SCHEDULED`** in giant white capitals ([`08-week1-home-brick-390.png`](screenshots/08-week1-home-brick-390.png)) even though your fortnightly TV debut IS required that week — it simply hasn't had a venue picked yet!
- **Time to First Enjoyable Decision [Playtest]:** Once past the 6 setup gates (~2–3 minutes), the Right Hand choice (Brick vs Syble), Calling in a Favour, and comparing the 8 witty satirical broadcasters (`GrappleGrid TV`, `BufferVision`, `Channel 404`, `SlamCast`, etc.) deliver genuinely fun, meaningful decisions within 5 minutes.

---

## 2. Actual Playtest (Two Divergent Human Managers Across 8 Weeks)

**Observed live [Playtest]:** We played **Northstar Pro (Manager A, Brick)** and **Crown Pro (Manager B, Syble)** simultaneously across Preparation Weeks 1–2 and Competitive Weeks 1–6 (into Week 7), executing two distinct philosophies without bypassing gameplay rules (full data in [`PLAYTEST-EVIDENCE.md`](PLAYTEST-EVIDENCE.md)).

- **Preparation Auction Drama:** Both managers submitted sealed bids for the exact same broadcaster (**GrappleGrid TV**, `$81,325/wk`, Saturday 19:00) plus distinct sponsors (`SPONSOR_LOCAL` vs `SPONSOR_GEAR`). Manager A also submitted a sealed Staff Market bid (`ROAD_AGENT`, `$960/wk`). At the end of Prep Week 2, sealed bids resolved cleanly with zero leaks:
  - **Northstar Pro won GrappleGrid TV**, `SPONSOR_LOCAL` (`$46,781/wk`), and its `ROAD_AGENT` (started Week 1 with zero prep salary charged).
  - **Crown Pro lost the TV auction** (starting off-air!) and won `SPONSOR_GEAR` (`$47,214/wk`) plus signed Favour guest **Kaito Kiyomiya**.
- **Did Both Approaches Feel Meaningfully Different and Viable?**
  - **Yes — immediately and tangibly.**
  - **Northstar Pro (Commercial / TV / Aggressive):** Operated near recurring cashflow break-even on off-weeks (`-$5,999/wk`), grew media reach `33 → 35`, aired certified TV ratings (`0.11 → 0.07 → 0.07`), expanded to a bigger venue in Week 3 with `PREMIUM` ticket pricing, crowned inaugural World Champion **Aaron Solo**, defended via **Matt Vandagriff** interference in Week 3, and finished Week 6 with **`$5,330,707`** cash and **`65.0`** average crowd. Crucially, under-booking a 90-minute TV slot (`~49 min` cards) triggered a genuine **GrappleGrid TV formal warning** in Backstage after Show 3!
  - **Crown Pro (Cost-Conscious / Live Events / Wrestling-Focused):** Stayed in its home venue with `STANDARD` tickets and `TECHNICAL`/`EPIC` match intents, felt real economic pressure from missing TV (`-$90,019/wk` off-week burn, finishing Week 6 at **`$5,168,777`** — `$161,930` behind Northstar Pro), averaged **`64.4`** crowd, saw Kaito Kiyomiya's unused guest dates expire cleanly at Week 6, **and unlocked alternative regional broadcaster offers (`BufferVision` at `$74,064/wk · 13 weeks`, etc.) in Week 7** ([`19-loser-tv-recovery-w7-390.png`](screenshots/19-loser-tv-recovery-w7-390.png))!
- **World Lock Integrity:** On all six competitive weeks, marking both human managers Ready never auto-advanced the World; only the operator advance published the week.

---

## 3. Booking and Creative Freedom

**Verdict:** One of PPW's greatest triumphs — genuinely deep, wrestling-literate, and surprisingly ergonomic on a 390 px screen ([`09-booking-room-390.png`](screenshots/09-booking-room-390.png), [`10-match-builder-390.png`](screenshots/10-match-builder-390.png)), with a few specific stipulation/psychology restrictions that veteran wrestling fans will eventually bump into.

### What Works Brilliantly [Playtest + Code]
- **Booking Room UX:** Clear `Show airtime` progress bar (`0 / 90 min`, `programme expectation 67 min`), utility strip (`Skeletons`, `Plan`, `Delegate`, `Notebook`), `+ Add match`, `+ Add angle`, `Build a weekly card` starter, and `Quick singles`.
- **3-Step Mobile Match Builder:** `1 Participants → 2 Creative → 3 Psychology` inside a focused bottom sheet keeps a complex booking form genuinely thumb-friendly.
- **Format & Stipulation Breadth (`src/ui/card-editor-model.ts`, `src/domain/match-stipulations.ts`):**
  - **9 Formats:** Singles, Triple Threat, Fatal Four-Way, Tag 2v2, Trios 3v3, 4v4, 5v5, Multi-Team, and Battle Royal (6–30 entrants), plus Elimination rules.
  - **16 Stipulations:** Standard, Faction War, Hardcore/No DQ, Steel Cage, Ladder, Tables, TLC, Last Man Standing, Submission, Iron Man (30–60 min), Two out of Three Falls, Falls Count Anywhere, I Quit, First Blood, Backstage Brawl, and Casket Match — each with real win methods, physical injury multipliers (`1.0x` to `1.48x` for TLC), and skill-based execution fit (`stipulationExecutionFit`) rather than a cheap flat rating bonus.
- **Match Psychology (`src/domain/booking-psychology.ts`):** 4 tempos (`Balanced`, `Sprint`, `Slow-Burn`, `Car Crash`), 8 directives (`Dominant showcase`, `Fight from underneath`, `Technical showcase`, `Passing the torch`, `Decisive put-over`, `Protect the loser`, `Protect both sides`, `Heat-seeking dirty finish`), and 4 after-bell beats (`Handshake`, `Beatdown`, `Title staredown`, `Mystery tease`).
- **Angles & Storytelling (`src/domain/segment-booking.ts`):** **17 distinct segment kinds** (`PROMO`, `INTERVIEW`, `CONFRONTATION`, `CHALLENGE`, `CELEBRATION`, `ATTACK`, `INTERRUPTION`, `RESCUE`, `POST_MATCH_ASSAULT`, `TURN`, `CONTRACT_SIGNING`, `INTERFERENCE`, `DEBUT`, `VIDEO_PACKAGE` with 5 purposes, `STABLE_INVITATION`, `STABLE_EXIT`, `STABLE_RECONCILIATION`) plus **Programmes**, **Story Blueprints**, **Championships**, **Tournaments**, **Tag Teams**, **Stables**, **Managers**, and **Gorilla Position** standing policies.
- **Wrestler Creative Control & Gimmick Consent (`src/domain/match-creative-consent.ts`, `src/domain/portable-persona-consent.ts`):** Authentic negotiation! Wrestlers with `PROTECTED_FINISHES` or `FULL_APPROVAL` push back against clean defeats or post-match beatdowns, offer realistic finish compromises (`PROTECTED_FINISH` / `FLASH_PIN`), and resist losing iconic personal personas — making politics feel authentic rather than arbitrary.
- **AI Head Booker (`src/db/head-booker.ts`):** Smartly protects player-authored active programmes and titles, honours Backstage promises, respects budgets/venues, and handles delegated cards cleanly.

### Frustrating Gaps & Booking Scenarios Currently Unsupported [Code]
1. **No Outside Interference in Most Gimmick Matches:** `src/ui/card-editor-model.ts:154` strips `interference` whenever `stipulation` is anything other than `STANDARD` or `HARDCORE`. You **cannot** book a run-in tipping over a ladder in a **Ladder / TLC** match, costing someone a **Tables**, **Falls Count Anywhere**, **Last Man Standing**, **Backstage Brawl**, **I Quit**, or **Casket** match!
2. **No Interference Causing a No-Contest / Double DQ:** `src/simulation/legacy/match-interference.ts:72` throws `"A no-winner finish cannot include outside interference"`, blocking one of pro wrestling's most iconic weekly TV endings (a heel faction storms the ring and destroys both wrestlers to force a No Contest / Double DQ).
3. **Psychology Locked Out of 4-Ways, Trios, & Elimination Matches:** `src/domain/booking-psychology.ts:49-53` restricts tempo/directives/after-bell beats to Singles, 2v2 Tag, and Triple Threats (with no after-bell beat even on Triple Threats). You can't book a post-match beatdown or staredown after a Fatal 4-Way title match or a 6-man tag.
4. **Detailed Match Style Sliders Limited to Singles Only:** `src/ui/card-editor-model.ts:130-131` blocks detailed style profiles on Tag and Multi-Person bouts.
5. **Repetitive Admin Risk:** Booking 4–6 matches every two weeks is brisk and enjoyable; once a promotion scales to weekly TV + monthly PPVs after Month 3, the `Skeletons` and `Build a weekly card` helpers will become vital to prevent menu fatigue.

---

## 4. Results and Emotional Payoff

**Verdict:** Presentation and suspense design are **outstanding**; fallback prose quality is **significantly weaker** than live AI editorial samples and needs de-duplication so the emotional climax matches the visuals.

- **Suspense & Anti-Spoiler Architecture [Playtest]:** Truly best-in-class!
  - **The Tape Library** lists your completed shows (`Northstar Showcase · 3 matches · 1 angle · Read ringside report ↗`) with **zero spoilers** — no rating, no crowd number, no winners leaked beforehand.
  - Opening the show displays a broadcast poster card with **`0 of 4 segments revealed`** and a bold gold **`Reveal next segment`** button ([`11-ringside-spoiler-free-reveal-390.png`](screenshots/11-ringside-spoiler-free-reveal-390.png)). Tapping through your card in running order creates genuine tension.
- **Visual & Feedback Richness [Playtest]:** Each revealed card ([`12-ringside-revealed-main-event-390.png`](screenshots/12-ringside-revealed-main-event-390.png)) shows category badge, `crowd response / 100`, `MAIN EVENT` tag, exact **quarter-star rating** (`★ 3.25 / 5` with partial-fill star icons), match minutes, head-to-head wrestler portraits with a gold **`WINNER`** ribbon, angle heat thermometer (`Warming Up · 3.50 / 5`), story investment indicator, `After the Bell` recap, and `CONFIRMED FALLOUT`.
- **Creative Instruction Fidelity [Playtest]:** Our Week 3 Main Event booked **Matt Vandagriff** to interfere (`SUCCESS`, aiding Side A) in **Aaron Solo**'s World Championship defence. Every detail survived intact into the certified result and rendered prominently on-screen (`Matt Vandagriff tipped the finish... Matt Vandagriff carried out the booked run-in`). Nothing disappeared.
- **Fallback Writing vs. Live AI Provider Evidence [Playtest + Code]:**
  - **Live AI Editorial Samples (`tests/mpr5b-playground-samples.test.ts` — NOT executed live here):** Genuinely entertaining, wrestling-fluent prose (e.g., Omega vs MJF: *"Then Omega hit the One Winged Angel—and MJF kicked out at two. That was the extraordinary wrinkle: MJF survived the cover, not the match."*). The fact-validation guardrails (`ringside-editorial.ts`) are impressively strict without killing voice.
  - **Deterministic Fallback Output (observed live in playtest):** Noticeably dry and repetitive. Match 2 (`Dani Luna vs Emi Sakura`) was a single 8-word sentence (`"Dani Luna pinned Emi Sakura for the three-count."`), the opening confrontation was 4 words (`"Aaron Solo confronts Adam Cole."`), and the Main Event repeated Matt Vandagriff's interference **three separate times** and Aaron Solo's title retention **three separate times** inside the same card.
- **Understanding Why a Segment Succeeded or Failed [Playtest]:** You get crowd response, quarter-star rating, angle thermometer, story investment (`Low` / `Steady`), pacing cues (*"The change of pace gave this part of the card room to land"*), and Brick/Syble post-show notes (*"One angle got them much louder than the show as a whole"*). It communicates direction cleanly without exposing raw spreadsheet math, though a 1-line hint when a match underperforms due to low heat or fatigue would sharpen learning for new players.

---

## 5. Wrestler Personalities and the Living World

**Verdict:** The living-world systems surrounding wrestlers (drives, Backstage inbox, broadcaster scoldings, curveballs, promises, careers, retirements, mentorship, and 40+ authored named voices) are genuinely impressive — **but** the underlying deterministic ID-hashing of alignments and mechanical traits undercuts real-world wrestling authenticity.

- **What Makes Wrestlers Feel Alive [Playtest + Code]:**
  - **Organic Reactive Drives:** After Adam Cole lost the inaugural Northstar Pro World Championship in Week 1, his dossier (`17-wrestler-dossier-adam-cole-390.png`) organically displayed **`CURRENT DRIVE: Chase championship gold — They want another opportunity at Northstar Pro World Championship. You have not replied yet.`**
  - **Backstage Correspondence & Promises (`src/db/backstage-*.ts`):** Wrestlers message you in an iPhone-native chat inbox (`Ace Austin`, `Emi Sakura`), react to broken vs kept booking promises (`privateConversationCallback`), pitch tag teams and rivalries, complain about losing runs or sitting off cards, and respond to contract expiries.
  - **Curveballs (`src/db/backstage-curveballs.ts`):** Certified match evidence triggers `CHANT`, `MENTOR`, `SPONSOR_OFFER`, `SPONSOR_CONFLICT`, `MEDIA_APPEARANCE`, `AVAILABILITY` (injuries), `TAG_BREAKOUT`, `HEEL_BUZZ`, `MIC_BREAKOUT`, `VETERAN_OFFER`, `TRAVEL`, and `WELLNESS` incidents with real fines/suspensions/negotiations on a 6-week cooldown.
  - **40+ Authored Named Voices (`src/domain/wrestler-editorial-voice.ts`):** Major stars like CM Punk, MJF, Toni Storm (*"Darling, that was a moment worth having"*), William Regal, Gunther, Samoa Joe, R-Truth, Zack Sabre Jr., Eddie Kingston, and Tetsuya Naito have genuinely distinct hand-written voice directions and lines.
  - **Living Careers (`src/db/living-world-career-settlement.ts`):** Biological ageing, skill growth via Developmental Dojo/Career Projects, career stage transitions (`PROSPECT` → `PRIME` → `VETERAN` → `SPECIAL_ATTRACTION`), probabilistic retirements, and retired-wrestler alumni staff succession all run cleanly in-world.
- **Where Authenticity Cracks [Playtest + Code]:**
  - **Hash-Derived Mechanical Personalities (`src/domain/wrestler-personality.ts:3-31`):** All 567 wrestlers get their core mechanical personality (`LEADER`, `POLITICIAN`, `LOYALIST`, `VOLATILE`, `CRAFT_PURIST`) and trait pair (`COMPANY_SOLDIER`, `HOTHEAD`, `MERCENARY`, etc.) from an **FNV-1a hash of `personId`**, not their real-world persona! (Named editorial voices in `wrestler-editorial-voice.ts` override *speech tone*, but contract/morale/refusal mechanics still read the hash!)
  - **Hash-Derived Initial Alignments (`src/domain/original-alignment.ts:10-22`):** Because fresh Genesis ships `default_alignment = null` and falls back to `42% FACE / 42% HEEL / 16% TWEENER` by `personId` hash, **Mayu Iwatani** opened on Northstar Pro tagged **`HEEL`** directly above **`Fan Favourite · High Flyer`**, and Northstar Pro's 16-wrestler starting roster opened heavily lopsided with **11 Heels, 3 Tweeners, and only 2–3 Babyfaces** ([`06-starting-roster-northstar-390.png`](screenshots/06-starting-roster-northstar-390.png)).

---

## 6. Brick and Syble (The Right Hand)

*(Note: The review prompt spells her "Sybil"; the application consistently names her **"Syble"**.)*

**Verdict:** Great character concept, gorgeous portraits, and solid structural continuity — **let down in fallback mode by verbatim week-after-week repetition and muted personality.**

- **Presentation & First Impression [Playtest]:** The Right Hand picker ([`03-right-hand-picker-390.png`](screenshots/03-right-hand-picker-390.png)) is a highlight of the entire app. **Brick** (48, *The Traditionalist*, `"Sort it out, boss."`) and **Syble** (45, *The Strategist*, `"Give people a reason to care, darling."`) feel immediately charismatic, distinct, and fair (*"Same expertise. Different personalities."*).
- **Contextual Continuity [Playtest]:** Syble's weekly history cleanly tracked Crown Pro's expiring Kaito Kiyomiya guest deal across Weeks 5–6 with a continuity line (*"The renewal from last week's briefing is still open. Keep the next card flexible while you review it."*). Contract Desk leads (`rightHandContractLead`) also preserve their voices (`"Slow down, boss"` vs `"Pause before signing, darling"`).
- **Where Fallback Advice Falls Short [Playtest + Code]:**
  - In Weeks 5, 6, and 7, **Brick** delivered the exact same finance sentence three weeks straight: *"Keep enough back to run the next show. Check recurring wages and event costs before taking on another bill."*
  - In Weeks 5, 6, and 7, **Syble** delivered the exact same finance sentence three weeks straight: *"Separate one-off event costs from weekly commitments before adjusting the spending plan. Protect the choices you need for the next card."*
  - Neither fallback weekly briefing uses their trademark tone (`boss` / `darling`, old-school grit vs sharp boardroom wit); both sound like polite corporate finance tooltips.
  - **Onboarding gap:** Neither Brick nor Syble warns you during Preparation Weeks 1–2 to check Staff Office or explains why your Week 1 hero says `"NO SHOW SCHEDULED"` before planning a venue.
  - **Live AI caveat [Unverified]:** With `editorialOptIn: true` and live AI providers active, briefings are rewritten dynamically; our playtest only observed deterministic fallback output.

---

## 7. Competitive Multiplayer

**Verdict:** PPW's **single biggest differentiator** over every rival wrestling management game. This genuinely feels like two friends competing (and occasionally collaborating) inside one living wrestling world — not two isolated single-player saves.

- **Starting Fairness [Playtest]:** Northstar Pro (`$5,957,193`, 16 wrestlers, Samoa Joe / Adam Cole / Mayu Iwatani) and Crown Pro (`$5,955,183`, 16 wrestlers, Sareee / Tetsuya Naito / Steve Maclin) opened virtually neck-and-neck, with disjoint 4-person Favour menus and identical access to the 8 broadcasters and 7 sponsors.
- **Direct Competitive Friction [Playtest + Code]:**
  - Head-to-head sealed bidding for exclusive broadcasters, sponsors, staff, and free agents creates real Week-1 mind games (confirmed live: Northstar Pro beat Crown Pro for GrappleGrid TV while sealed bids remained strictly hidden until settlement).
  - **No Death Spiral for the Broadcaster Loser [Playtest]:** Crown Pro paid a painful short-term price (`-$90k/wk` off-weeks vs `-$6k/wk` for Northstar Pro, falling `$162k` behind by Week 7), **but** after completing 3 live shows, Crown Pro unlocked regional TV re-entry offers (`BufferVision`, etc.) at Week 7 ([`19-loser-tv-recovery-w7-390.png`](screenshots/19-loser-tv-recovery-w7-390.png)). That balance of real sting + fair comeback path is *excellent* competitive design.
  - **Ratings War [Playtest]:** Clean head-to-head comparison and TV trend graph ([`18-ratings-war-w7-390.png`](screenshots/18-ratings-war-w7-390.png)).
- **Cooperation & Escalation (`Promoter Relations` — [`16-promoter-relations-390.png`](screenshots/16-promoter-relations-390.png)) [Playtest + Code]:**
  - **Talent Sharing (`src/db/talent-sharing.ts`):** Reciprocal exchanges, multi-week developmental excursions, and **1-night Invited Invasions** on a rival's named TV show!
  - **Shared Supershow (`src/db/shared-supershow.ts`):** True bilateral co-promoted PPVs where both friends negotiate venue, budget, ticket pricing, split card slots, cross-defend championships, and jointly confirm.
  - **Strategic Media Plays (`src/ui/promoter-relations.ts`):** Publicly plant buzz, issue challenges, cite a rival's PPV results, or trigger TV gambits (with demand/rating payoffs if delivered and penalties if missed).
- **Late-Joining Managers (Seats 3–5) & Inactivity [Code]:** Cleanly engineered (`src/db/invited-access.ts`, `src/db/week-continuity.ts`): seats 3–5 inherit existing AI histories/contracts without fresh grants; suspended/inactive players cannot stall the World Lock; non-operators get HTTP 403 on operator controls.
- **One High-Impact UX Miss [Playtest]:** On World Hub (`/#/industry`), `"YOUR COMPETITIVE LANDSCAPE"` compared `Northstar Pro` against AI `Northstar Championship Wrestling` (reach 37) rather than highlighting Manager A's real human friend (`Crown Pro`, reach 33). Put the human rival front and centre!
- **Exploit / Dominant-Strategy Check [Code + Playtest]:** No obvious game-breaking exploits observed in Weeks 1–6; exclusive broadcaster slots, bounded appearance dates, creative control, and sealed auctions prevent runaway snowballing.

---

## 8. AI Promotions and Rival Owners

**Verdict:** Credible, lively, and well-differentiated across all 11 AI promotions, with two minor roster/cadence soft spots worth monitoring (CMLL card length and NXT women's depth).

- **Verified 6-Week Performance [Playtest]:** All 11 AI promotions certified every scheduled week with healthy cash reserves:
  - **WWE** (`GLOBAL`, 7 shows, 41 matches, `81.7` avg crowd, `$100.5M` cash) and **AEW** (`NATIONAL`, 6 shows, 35 matches, `80.6` avg crowd, `$39.5M`) behaved like true industry juggernauts delivering 4.5–4.75★ bouts (`Ilja Dragunov`, `Mercedes Moné`, `"Hangman" Adam Page`).
  - **NJPW** (`NATIONAL`, 7 shows, 38 matches, `73.6` avg crowd) delivered Wrestle Kingdom (`Zack Sabre Jr. vs El Desperado 4.75★`) and organic tag-team drama (`Mikey Nicholls` turning on `Shane Haste`).
  - **STARDOM** (`RISING`, 4 shows, 20 matches, `74.7` avg crowd) built and paid off `Momo Watanabe vs Syuri` (`4.75★` finale at *Supreme Fight*).
  - **TNA Wrestling** (`72.8` avg crowd) and **ROH** (`80.7` avg crowd) ran steady, believable slates.
  - **AI Independents** (`Revolution Championship Wrestling` `78.3`, `Northstar Championship Wrestling` `76.0`, `Apex Alliance` `78.4`) provided stiff upper-independent competition.
- **Strategic Identities (`src/domain/ai-promotion-strategy.ts`) [Code]:** Promotions dynamically derive `WORKRATE`, `SPECTACLE`, `STAR_POWER`, or `STORYTELLING` identities and quarterly focuses (`BUILD_STARS`, `PAY_OFF_RIVALRIES`, `SHOWCASE_HEADLINERS`) from attributes, roster composition, and financial health.
- **Final MPR11 76 Exclusions & CMLL Impact [Playtest + Code]:**
  - Our exact audit of the 76 excluded IDs confirmed: **0 tag teams broken**; 33 excluded free agents (including 13 luchadoras), 21 WWE-contracted (mostly NXT prospects), 10 NJPW Young Lions, 5 TNA, 5 STARDOM, 1 Crown Pro, 1 RCW.
  - **CMLL:** The 5 pre-signed backfill contracts (`Dark Silueta`, `Atlantis Jr.`, `India Sioux`, `Flip Gordon`, `Titán`) successfully kept CMLL healthy at 26 wrestlers (`$5.40M` cash, `75.0` avg crowd), though it still booked lean 2–3 match cards (8 matches across 3 shows).
  - **NXT:** Drops to 37 total via parent affiliation (27 men / **10 women**) and posted the lowest crowd average of all 13 promotions (`61.2`) in Weeks 1–6 — playable, but thin in its women's division if injuries strike.
- **Rival Owner Identities (`src/domain/universe-content-mapping.ts`) [Playtest + Code]:** Public promoter statements (e.g., `Vince McMahon` responding to `Delirious` on TNA's *Genesis*) add great flavour. Note honestly that listing **Vince McMahon** as both WWE and NXT promoter/owner in 2026 may pull some modern wrestling fans out of immersion (whereas Tony Khan for AEW/ROH, Naoki Sugabayashi for NJPW, and Salvador Lutteroth Lomelí for CMLL feel current).

---

## 9. Media, News and Immersion

**Verdict:** Great visual identity, genuine wrestling-industry feel on **PPW Wire**, and hilarious **Hot Tag** fan handles — held back by excessive page length (`20k+ px`), repetitive fallback Dirt Sheets, and small touch links.

- **PPW Wire (Official News) [`14-ppw-wire-390.png`](screenshots/14-ppw-wire-390.png) [Playtest]:** Genuinely fun to open after every World Lock! **Match of the Week** (`4.75 ★`) and **Angle of the Week** (`85/100`) hero cards with one-tap `Read rival results`, story-payoff reports, organic turn coverage, and Public Promoter Statements make the industry feel huge and interconnected.
- **Dirt Sheets [`15-dirt-sheets-390.png`](screenshots/15-dirt-sheets-390.png) [Playtest]:** Punchy pink/black masthead and clear `Unconfirmed gossip` framing differentiate it cleanly from PPW Wire. However, in fallback mode:
  - Repeated the exact same rumour headline template back-to-back (*"Would Cedric Alexander make a good guest commentator?"* in W4 → *"Would Bobby Lashley make a good guest commentator?"* in W5).
  - Awkward prefix redundancy (`"The desk's theory: Our theory is that..."`) and grammar error (`"shared a attack scene"`).
- **Hot Tag (`src/domain/hot-tag-news.ts`) [Code + Playtest]:** 59 witty wrestling-twitter personas (`@WorkratePolice`, `@RatingsWarGoblin`, `@FourPointNineStars`, `@MeltzerMaths`, `@BookerTears`, `@TablesLaddersTea`, `@NoContextSuplex`) reacting contextually to titles, turns, ratings, and press scrums — plus live AI samples in `tests/mpr5b-playground-samples.test.ts` show genuinely laugh-out-loud fan banter.
- **Meet the Press (`src/domain/premium-media-scrum.ts`), Annual Awards, Hall of Fame, Almanac [Code]:** Solidly built (3 contextual post-PPV journalist questions with real demand/praise consequences; complete Record Book, Hall of Fame, World Moments, and 130-card Legends Vault). Not triggered live during our 6-week non-PPV playthrough **[Unverified live]**.
- **Usability Drag [Playtest]:** Because previous weeks stack continuously, `/#/news` hit **`20,668 px`** (390 px) / **`25,711 px`** (320 px) by Week 6 — players won't enjoy scrolling 25 screens deep.

---

## 10. Business and Management Gameplay

**Verdict:** Surprisingly clear, consequential, and enjoyable — avoiding spreadsheet bloat while making every financial decision feel real.

- **Financial Clarity [Playtest]:**
  - **Contract Desk** (`16-contract-desk` capture) is a standout piece of UI: clearly separating **`Weekly guaranteed payroll ($23,381)`**, **`Guaranteed wages to expiry ($383,591)`**, **`Optional appearance fees if all dates used ($759,804)`**, and **`Cash after maximum costs ($4,813,798 left)`**.
  - **Business Office** displays a crisp 2×2 operating grid (`Cash in the bank`, `Last settled week`, `Recurring margin`, `Roster and staff / week`) and 6 cleanly grouped desks (`Finances`, `Activity`, `Event Accounts`, `Commercials`, `Territories`, `Company Standing`).
- **Broadcasters & Sponsors [Playtest]:** All 8 opening broadcasters and 7 sponsors have distinct satirical personalities (`BufferVision`, `Channel 404`, `GrappleGrid TV`, `VibeFlix`, `SlamCast`), clear weekly fees, contract lengths (13 vs 26 weeks), fixed broadcast slots, rating targets, distribution reach bonuses, and 13-week delivery mandates. And as proved live when **GrappleGrid TV** chewed out Northstar Pro for short shows, mandates actually have teeth.
- **Dates-Based Contracts & Venue Sizing [Playtest]:** Starting contracts carry limited dates (`4–13 dates left`), forcing meaningful rotation and renewal planning early rather than blindly spamming your top 2 stars every week. Venues and 4 ticket strategies (`ACCESSIBLE`, `STANDARD`, `PREMIUM`, `PRESTIGE`) tie cleanly into gate vs attendance pressure.
- **Staff, Training & Development [Playtest + Code]:** Staff Market sealed bidding worked cleanly during Prep (`ROAD_AGENT` hired at `$960/wk`, started Week 1 with $0 prep burn), Staff Office clearly communicates `Independent tier · specialist staff optional`, and Developmental Dojo / Career Projects give cost-conscious managers genuine long-term player-development tools.

---

## 11. iPhone UX and Visual Presentation

**Verdict:** One of the best-looking and most layout-disciplined mobile web games in its genre (**0 px horizontal overflow across all 51 audited screens at 320 / 390 / 430 px**), with a handful of concrete polish issues caught by live inspection.

### Standout Visual Wins [Playtest]
- **Management Hub (`07-management-hub-390.png`):** Search bar, Quick Access strip, and 2×3 department cards with custom geometric line-art feel like a flagship native iOS app.
- **Wrestler Dossiers (`17-wrestler-dossier-390.png`):** Hero portrait banner, subtle `(i)` attribution badge, quick `Book / Backstage / Contract` bar, circular `Overness` gauge, and `Current Drive` card look fantastic.
- **Championships & Contract Desk:** Custom gold championship belt art and bespoke dark-desk contract hero imagery elevate the entire Arena Pulse aesthetic.
- **320 px Responsiveness (`20-staff-office-320.png`):** Zero horizontal overflow even on legacy iPhone SE width (`320 px`); Staff Office actually reflows `$5,634,973 CASH AVAILABLE` onto a clean full-width row at 320 px.

### Specific UI / UX Defects Found [Playtest]
1. **Media Scroll Wall (`/#/news`):** `20,668 px` at 390 px (`25,711 px` at 320 px) by Week 6.
2. **Undersized Touch Targets (< 36 px):** `Read results` (`83×27 px`) and `In reply to` (`32 px` high) on Media; `Filters & scope totals` (`28 px` high) and champion name buttons (`27 px` high) on Championships; `Edit recurring schedule` (`32 px` high) on Calendar; `×` dismiss (`30×44 px`) on Home; `← Back` (`28×44 px`) on World Hub.
3. **Inconsistent Global Header on Backstage:** Backstage drops the persistent `PPW | Promotion | Bell | Account` top bar seen across almost every other screen.
4. **Staff Office 3-Card Row Tightness at 390 px:** `$5,957,193` sits within a couple pixels of the right border at 390 px (wrapping earlier would match the cleaner 320 px layout).
5. **Button Hierarchy on `"MAKE IT YOURS"` & Commercials:** `"Save promotion name"` and `"Keep Northstar Pro"` share identical primary-gold styling; `"Join World"` uses a low-emphasis teal button instead of gold.
6. **White-Background Portrait Contrast:** A few bright-white portrait cutouts (e.g., Kairi Sane on [`04-prep-home-brick-390.png`](screenshots/04-prep-home-brick-390.png)) pop harshly against dark navy cards (cosmetic note only; not reopening portrait sourcing).
7. **Unverified Physical iOS Ergonomics [Unverified]:** Safari address-bar shifts, safe-area insets, and native `.mp4` intro playback were not tested on physical iPhone hardware.

---

## 12. Retention and the Fun Factor

*(Weeks 1–7 grounded in live playtest; Weeks 12 and 52 are explicit design projections, not fabricated player telemetry.)*

- **Most Enjoyable Part:** Opening **Ringside Show Results** after World Lock and tapping **"Reveal next segment"** one match at a time — paired with reading **PPW Wire** and texting your friend about who won the broadcaster bid or what WWE/AEW/NJPW just booked.
- **Least Enjoyable Part:** The 6-screen onboarding gauntlet + landing on a Talent Market filled with 11 unavailable NXT wrestlers on Page 1.
- **What Would Become Tedious First:** Scrolling through ever-growing Media editions if uncollapsed, and reading repetitive fallback Brick/Syble finance blurbs or terse 1-sentence match recaps if live AI editorial isn't running.
- **What Makes You Excited for Next World Lock:** Waiting to see if your sealed contract/broadcaster bid beat your friend's, finding out whether your main-event title change or run-in popped a `4.0+ ★` rating, seeing if **GrappleGrid TV** forgives your ratings dip, and watching your friend's show results drop simultaneously.
- **What Would Make You Stop Playing:** Missing a key mechanic early (like Staff or TV mandates) due to unclear Prep guidance, or hitting a wall of dry robotic text if live AI editorial were off.
- **What Makes You Tell Another Wrestling Fan:** *"Mate, we can run competing indie promotions on our iPhones in a live world with WWE, AEW, NJPW, and STARDOM — we secretly bid against each other for TV deals, we can do Forbidden Door talent loans and co-promoted Supershows, and when I under-booked my TV show the network actually texted me backstage to tear me a new one."*

### Projected Retention Curve (Explicitly Projected Beyond Week 7)
- **First Session (Observed + Projected):** **Medium–High right now → Very High after P1 fixes.** Once past the 6 setup gates, the Favour choice, satirical TV networks, and Week 1 card booking hook you fast. Fixing Talent Market sort + `"NO SHOW SCHEDULED"` prevents early drop-off.
- **4 In-Game Weeks (Observed through Week 6):** **High.** Inaugural champions are crowned, Backstage drives and broadcaster pressure kick in, sealed bids create real bragging rights, and fortnightly pacing keeps admin light (~15–20 min per show week).
- **12 In-Game Weeks (Projected):** **High (with active friend + live AI editorial).** First contract renewals, 13-week TV mandates coming due, first major PPV + Meet the Press scrum, and first bilateral Talent Exchange / Supershow hit peak drama right around Weeks 8–13.
- **1 In-Game Year (Projected):** **Medium–High.** Annual Awards, Hall of Fame, 130-card Legends Vault discoveries, career ageing/retirements, Developmental Dojo prospects maturing, and seats 3–5 joining give genuine multi-season legs — provided weekly TV booking doesn't become repetitive admin once both friends expand to weekly schedules (which `Skeletons` and `Delegate` help mitigate).

---

## 13. Competitive Position

*(Comparisons reflect established genre design patterns; competitor titles were not run side-by-side during this session.)*

| Game | Where PPW Wins | Where the Competitor Still Leads |
| --- | --- | --- |
| **Total Extreme Wrestling (TEW)** | **100× more accessible on mobile**, vastly superior visual polish, true asynchronous multiplayer without passing save files, spoiler-free broadcast reveals, modern UX. | Unmatched ultra-granular booking sandbox (road-agent notes for every spot, arbitrary interference in any stipulation, massive modding ecosystems). |
| **Wrestling GM** | **Far deeper simulation & business realism** (real TV mandates, dates-based contracts, creative control, 12 active AI rivals in a living world, true head-to-head multiplayer). | Faster ultra-casual arcade pickup with lighter onboarding and zero World Lock wait. |
| **Journey of Wrestling (JoW)** | **Superior mobile presentation, deeper business/commercial stakes, authentic real-world ecosystem feel, and persistent multi-human shared world.** | Snappier sandbox feud/gimmick-match creativity without stipulation/interference restrictions; rich community scenario library. |
| **WWE 2K MyGM** | **True management sim depth** (567 wrestlers, 13 promotions, real contracts, storeys/programmes, media ecosystem, phone-first asynchronous play over months). | 3D playable/watchable matches and instant local couch-coop pacing. |

**PPW's Niche:** PPW occupies an **unclaimed sweet spot** — a genuinely deep, living-world wrestling management sim built from day one for **iPhone + asynchronous multiplayer with friends**.

---

## 14. Scoring Summary

See **[`SCORECARD.md`](SCORECARD.md)** for the full 17-category breakdown, weights, rationale, and low-confidence flags.

- **Overall Weighted Score:** **`7.5 / 10`** (strong core fun `7.8`, competitive multiplayer `8.2`, booking freedom `8.0`, visual presentation `8.4`, technical reliability `8.7`; dragged down primarily by first-time player experience `6.1`, Right Hand fallback repetition `6.4`, and fallback media/personality polish `6.8–6.9`).

---

## 15. Prioritised Findings Summary

See **[`PRIORITISED-FINDINGS.md`](PRIORITISED-FINDINGS.md)** for complete reproduction steps, source files, and implementation guidance:
- **P0 (Critical Blockers):** **0**.
- **P1 (Must-Fix Before Player 2):** **6 targeted, low-complexity UX/copy fixes** (Talent Market default sort; Onboarding & Prep Home Staff/Favour clarity; `"NO SHOW SCHEDULED"` misnomer; Media 20k px scroll & touch targets; Fallback repetition/grammar in Right Hand, Dirt Sheets & Results; Human-rival spotlight / Northstar naming clarity).
- **P2 (MPR12):** Interference in gimmick/no-contest matches & psychology on 4-Ways/Trios; flagship alignment/personality pass; Backstage top-bar consistency; Staff Office 390 px card wrap; CMLL/NXT depth monitoring.
- **P3 (Future):** Direct human-to-human headline callouts; reusable weekly card templates; physical iPhone Safari pass; optional 2026 WWE/NXT promoter identity review.

---

## 16. Final Verdict

**Recommendation: B. Launch after specific essential corrections.**

Ship the 6 surgical P1 fixes (~2–4 days of clean, low-risk UI/copy work, touching zero core finance or simulation rules), verify live AI editorial is active for the private beta, and then invite your friend in. The game underneath is already genuinely fun, fair, stable, visually impressive, and uniquely rewarding to play on a phone with a wrestling-obsessed mate.
