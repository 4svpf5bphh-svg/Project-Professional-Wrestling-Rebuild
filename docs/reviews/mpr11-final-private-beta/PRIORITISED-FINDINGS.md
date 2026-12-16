# PPW MPR11 — Prioritised Findings (P0–P3)

**Source Commit Reviewed:** `392384c8ea92b853f0f0a303596dadc52faccbf1` (`artwork/mpr11-final-roster-and-portraits`)

Findings are strictly calibrated to **real player impact** during a private friends-only beta. Severity has not been inflated to justify unnecessary work.

---

## P0 — Critical Blockers

**None observed.**

Across our 8-week two-manager live playtest (Prep Weeks 1–2 + Competitive Weeks 1–6 into Week 7) and 51 audited mobile screens (320 / 390 / 430 px):
- Zero crashes or uncaught JS page errors.
- Zero lost booking drafts, stuck World Locks, or failed advancement cycles.
- Zero multiplayer privacy leaks or broken access controls (non-operator advancement blocked; sealed bids concealed until settlement; private dossiers/portraits scoped).
- Zero horizontal overflow defects across 320 px, 390 px, and 430 px.
- Zero broken visible images.

---

## P1 — Important Pre-Beta Corrections (Fix Before Inviting Player 2)

### P1-1. Talent Market Default Sort (`Interest: strongest`) Puts 11 Unavailable Exclusive Wrestlers Above Approachable Free Agents

- **What actually happens:** Opening Talent Market (`/#/market`) defaults to filter `All` and sort `Interest: strongest`. In SQL (`src/db/wrestler-directory.ts:82,278-287`), `interest.score` is computed purely from promotion tier minus wrestler recognition/popularity, without penalising or excluding wrestlers who are currently `EXCLUSIVE ELSEWHERE`. As a result, the first 11+ cards shown to a brand-new Independent manager are unavailable NXT/WWE prospects (Mason Rook, Je'Von Evans, Tavion Heights, Zaria, Jaida Parker, Saquon Shugars, Brad Baylor, Lucien Price, Kendal Grey, Tank Ledger, Myles Borne) all stamped **`Interest · unavailable`** with no **`Make offer`** button — burying actual open free agents (Donovan Dijak, Dralistico, Kazuyuki Fujita, etc.) far down the scroll.
- **Reproduction steps:**
  1. Sign in as a fresh founding promotion (`Northstar Pro`).
  2. Navigate to `Roster` → `Talent Market` (or `/#/market`).
  3. Observe Page 1 without changing filters.
- **Why it matters to the player:** Recruiting free agents is one of the first exciting things a new manager tries in Preparation Week 1. Seeing an entire screen of unavailable wrestlers with no offer button makes the market look broken or closed until the player hunts for the `Free agents` / `Can approach` filter pill.
- **Supporting evidence:** Live playtest screenshot [`screenshots/05-talent-market-default-sort-390.png`](screenshots/05-talent-market-default-sort-390.png); verified in SQL.
- **Relevant source files:** [`src/db/wrestler-directory.ts`](../../../src/db/wrestler-directory.ts) (lines 82, 278–287), [`src/ui/roster-market.ts`](../../../src/ui/roster-market.ts) (line 697).
- **Recommended correction:** Either (a) set Talent Market's default availability filter to `APPROACHABLE` (`Can approach`) on initial load, or (b) include an availability tier (`contracts.exclusive_to IS NULL OR NOT contracts.signing_week_exclusive OR contracts.expiring_exclusive DESC`) ahead of `interest.score DESC` in `sortSql.INTEREST`. Option (b) plus defaulting to `Can approach` makes Page 1 immediately actionable without hiding anyone if the user taps `All`.
- **Estimated implementation complexity:** **Low** (~30–60 minutes + 1 unit/SQL sort assertion).

---

### P1-2. Onboarding Friction & Preparation Discoverability Gaps (6 Gates, Opaque Jargon, Missing Staff Link, Blind Favour Picks)

- **What actually happens:** A new player faces four cumulative onboarding/Prep friction points:
  1. **Six sequential gates before playing:** Sign in (`ENTER THE LOCKER ROOM`) → Manager Name (`YOUR IDENTITY` → `"Enter the wrestling world"`) → Join World (`ENTER THE LOCKER ROOM` *again* → secondary-styled `"Join World"`) → Choose Promotion → Rename Promotion (`"MAKE IT YOURS"` with two identical primary-gold buttons stacked vertically) → Home (`"Choose your Right Hand"`).
  2. **Endgame jargon on Promotion Picker:** Directly above the two founding companies sits the text: *"Meet a board target with 64+ confidence to compete for a higher-tier offer early next season. Both companies must be healthy."* (`apps/web/src/main.ts:1494`).
  3. **Zero mention of Staff recruitment on Preparation Home:** `src/ui/world-home.ts` (lines 294–352) links to `Meet broadcasters & sponsors`, `Roster`, `Calling in a Favour`, `Championships`, and `Calendar`, but omits **Staff Office / Staff Market** completely — even though sealed staff bids are an active MPR11 Preparation feature with Week 1 start dates and zero prep payroll.
  4. **Blind Calling in a Favour selection:** Each of the 4 Favour guest cards shows only name, division, and dollar cost (`$7,605 to sign · $1,521 per week · $7,605 per appearance`) with no Overness/Popularity/In-Ring summary and no button to preview their Dossier *before* signing (`Open guest dossier` only appears *after* committing your one and only Favour!).
- **Reproduction steps:**
  1. Complete a fresh invited sign-in as Manager A on a fresh founding World.
  2. Proceed step-by-step to Preparation Week 1 Home and select Brick or Syble.
  3. Inspect the Promotion Picker copy, the `"MAKE IT YOURS"` buttons, the Preparation Home sections, and the 4 Favour guest rows.
- **Why it matters to the player:** A friend who receives minimal instructions will feel confused before making their first fun decision, will almost certainly miss hiring a Head Booker / Road Agent during Prep, and will have to guess blindly among 4 special-attraction guests unless they already know all 4 wrestlers by heart.
- **Supporting evidence:** Screenshots [`screenshots/02-promotion-picker-390.png`](screenshots/02-promotion-picker-390.png), [`screenshots/04-prep-home-brick-390.png`](screenshots/04-prep-home-brick-390.png), plus code inspection.
- **Relevant source files:** [`apps/web/src/main.ts`](../../../apps/web/src/main.ts) (line 1494 and onboarding step transitions), [`src/ui/world-home.ts`](../../../src/ui/world-home.ts) (lines 294–352).
- **Recommended correction:**
  - Replace the `"64+ confidence"` sentence on the Promotion Picker with plain new-player framing (e.g., *"Compare your starting cash, roster, and weekly commitments. You will negotiate TV, sponsor, and staff deals during the two preparation weeks before Week 1."*).
  - Style `"Keep [Promotion Name]"` as a secondary button below `"Save promotion name"` on `"MAKE IT YOURS"`, and fold `"Join World"` automatically after `"Enter the wrestling world"` (or restyle it as primary gold with distinct copy rather than repeating `"ENTER THE LOCKER ROOM"`).
  - Add a **Staff Office** button to Preparation Home's `Before the bell` or hero action strip (with pending staff-bid count if available in existing overview data).
  - Add a compact `"View dossier"` link (or display `Pop / Ring / Style` badges) on each Favour guest card before signing.
- **Estimated implementation complexity:** **Low–Medium** (~0.5–1 day; pure UI copy/layout using existing routes and data).

---

### P1-3. Competitive Home Hero Says `"NO SHOW SCHEDULED"` on Required TV/Live Show Weeks

- **What actually happens:** When Competitive Week 1 (or Week 7) opens and the player's fortnightly regular show is *required* that week — even with a signed **GrappleGrid TV Saturday 19:00** slot — the Home hero banner displays giant bold white text: **`NO SHOW SCHEDULED`** above the `"Plan a show"` button (`src/ui/world-home.ts:359`).
- **Reproduction steps:**
  1. Advance past Preparation Week 2 into Competitive Week 1 (or advance to Week 7 before planning Week 7's show).
  2. Open Home (`/#/home`).
  3. Observe the main hero banner headline.
- **Why it matters to the player:** A brand-new player seeing **`NO SHOW SCHEDULED`** in giant uppercase letters on Week 1 naturally assumes they have a bye week and risks missing World Lock or failing their TV contract's delivery mandate.
- **Supporting evidence:** Screenshots [`screenshots/08-week1-home-brick-390.png`](screenshots/08-week1-home-brick-390.png) and live Week 7 Home capture.
- **Relevant source files:** [`src/ui/world-home.ts`](../../../src/ui/world-home.ts) (lines 353–365).
- **Recommended correction:** Distinguish between a true off-week (`No show scheduled this week`) and an unplanned required show week (e.g., show the due series name or **`SHOW DUE THIS WEEK`** / **`PLAN YOUR WEEK 1 SHOW`** when `world.week` has an unplanned required show or active broadcast obligation).
- **Estimated implementation complexity:** **Low** (~1–2 hours).

---

### P1-4. Media Page (`/#/news`) Balloons to 20,668–25,711 px Scroll Length by Week 6 With Undersized Touch Targets

- **What actually happens:** Opening PPW Wire or Dirt Sheets (`/#/news`) renders the current week plus stacked previous-week stories and long `"Elsewhere this week"` lists continuously down the page. By Week 6, the page reached **`20,668 px`** at 390 px and **`25,711 px`** at 320 px (~25–30 full phone screens). Additionally, interactive `Read results` links inside news cards measure **`83 × 27 px`**, and Championship filter/champion-name controls measure **`27–28 px`** tall — well below Apple's 44 pt iOS touch-target guideline.
- **Reproduction steps:**
  1. Play through Weeks 1–6.
  2. Open `World` → `Media` (`/#/news`) at 390 px or 320 px and measure `document.documentElement.scrollHeight` and link bounding boxes.
- **Why it matters to the player:** By Month 2 of a real beta, scrolling through Media on an iPhone becomes punishing, discouraging players from opening one of PPW's best immersion features every week, and tiny 27 px links cause frequent mis-taps with a thumb.
- **Supporting evidence:** Automated mobile metrics across 51 screens (`PLAYTEST-EVIDENCE.md` Section 4) and [`screenshots/14-ppw-wire-390.png`](screenshots/14-ppw-wire-390.png), [`screenshots/15-dirt-sheets-390.png`](screenshots/15-dirt-sheets-390.png).
- **Relevant source files:** [`src/ui/industry-world-hub.ts`](../../../src/ui/industry-world-hub.ts) / news renderer, [`src/ui/championship-desk.ts`](../../../src/ui/championship-desk.ts), [`src/ui/world-calendar.ts`](../../../src/ui/world-calendar.ts).
- **Recommended correction:** Default the Media view to show only the selected week (`Week 6 ▾` dropdown already exists!) with `"Previous weeks"` collapsed inside a `<details>` drawer or capped to 1 prior week by default; increase `min-height: 44px` (or vertical tap padding) on `Read results`, `In reply to`, Championship filter/champion rows, and `Edit recurring schedule`.
- **Estimated implementation complexity:** **Low–Medium** (~3–4 hours).

---

### P1-5. Repetitive Fallback Copy & Grammar Defects in Right Hand Briefings, Dirt Sheets, and Results Fallout

- **What actually happens:** When deterministic fallback copy renders (either when AI editorial is unavailable, unconfigured, or rejected by fact validation):
  1. **Brick & Syble repeat word-for-word identical weekly finance advice** 3+ weeks in a row (Brick Weeks 5, 6, 7: *"Keep enough back to run the next show. Check recurring wages and event costs before taking on another bill."* — identical every week, and stripped of the `"boss"` / `"darling"` colour shown in `rightHandContractLead`).
  2. **Dirt Sheets recycle the exact same rumour template back-to-back** (Week 4: *"Would Cedric Alexander make a good guest commentator?"*; Week 5: *"Would Bobby Lashley make a good guest commentator?"*) with redundant phrasing (**`"The desk's theory: Our theory is that..."`**) and a grammar error (**`"shared a attack scene"`** instead of `"an attack scene"`).
  3. **Results match cards repeat identical interference and title retention sentences across 3 stacked blocks** (`Matt Vandagriff tipped the finish` → `Matt Vandagriff successfully interfered during the match` → `Matt Vandagriff carried out the booked run-in`), while ordinary non-main-event matches collapse to a single terse line (`"Dani Luna pinned Emi Sakura for the three-count."`).
- **Reproduction steps:**
  1. Run Weeks 1–6 without live AI editorial keys.
  2. Open Brick/Syble `Past briefings`, `Media → Dirt Sheets` (Weeks 4–5), and `Results` (Week 3 Main Event with interference).
- **Why it matters to the player:** Even if live AI editorial is enabled for the beta, any week where a provider times out or fact-validation falls back exposes robotic, repetitive prose that undercuts the premium illusion PPW's visuals work so hard to build.
- **Supporting evidence:** Live playtest text captures (`PLAYTEST-EVIDENCE.md`) and [`screenshots/12-ringside-revealed-main-event-390.png`](screenshots/12-ringside-revealed-main-event-390.png), [`screenshots/15-dirt-sheets-390.png`](screenshots/15-dirt-sheets-390.png).
- **Relevant source files:** [`src/domain/right-hand.ts`](../../../src/domain/right-hand.ts) (lines 41–164), [`src/domain/wrestling-rumour-cases.ts`](../../../src/domain/wrestling-rumour-cases.ts), [`src/ui/show-results.ts`](../../../src/ui/show-results.ts).
- **Recommended correction:** Fix `"a attack"` article selection (`a`/`an`), remove `"Our theory is that"` prefix duplication inside `"The desk's theory:"`, rotate 4–5 genuinely in-character Brick (`boss`, wrestling-promoter punch) and Syble (`darling`, commercial sharpness) fallback lines by `weekIndex` on `FINANCE`/`CONTRACT`/`RESULTS`, and collapse duplicate interference/title lines in fallback Results cards so each fact appears cleanly once.
- **Estimated implementation complexity:** **Low–Medium** (~0.5 day; pure string/template polish, zero DB or AI budget impact).

---

### P1-6. Confusing Near-Duplicate Promotion Name (`Northstar Pro` vs AI `Northstar Championship Wrestling`) & Human Rival Buried on World Hub

- **What actually happens:** Two of the five claimable independent promotions share almost identical names: **`Northstar Pro`** (`promotion-009`) and **`Northstar Championship Wrestling`** (`promotion-012`). In our playtest, when Manager A claimed `Northstar Pro`, the World Hub's `"Closest in media reach"` head-to-head card paired **`Northstar Pro VS Northstar Championship Wrestling`** instead of highlighting Manager A's real human friend (**`Crown Pro`**)!
- **Reproduction steps:**
  1. Import Founding Genesis with `promotion-009` (`Northstar Pro`) and `promotion-010` (`Crown Pro`).
  2. Open `World` (`/#/industry`) as Manager A.
  3. Observe the top Competitive Landscape head-to-head widget.
- **Why it matters to the player:** In a two-friend private beta, the single biggest emotional hook is tracking how you're doing against **your friend**. Seeing an AI promotion that shares half your own company name in the primary VS slot instead of your actual human rival dilutes the multiplayer rivalry immediately.
- **Supporting evidence:** Live playtest screenshot of World Hub (`Northstar Pro VS Northstar Championship Wrestling`, reach 35 vs 37).
- **Relevant source files:** [`src/ui/industry-world-hub.ts`](../../../src/ui/industry-world-hub.ts), [`src/db/industry-world-hub.ts`](../../../src/db/industry-world-hub.ts) (competitive landscape selection), and fresh-Genesis promotion identity metadata.
- **Recommended correction:** In World Hub's `"YOUR COMPETITIVE LANDSCAPE"` card, prioritise an **active human rival promotion** first (with a `"Human Rival"` pill) before falling back to nearest AI media reach; optionally differentiate `Northstar Championship Wrestling`'s default display name if owner-approved (or encourage founders to rename their promotion during setup).
- **Estimated implementation complexity:** **Low** (~2–3 hours for World Hub human-rival priority).

---

## P2 — Improvements Suitable for MPR12 (Post-Beta Feedback)

1. **Expand Interference & Match Psychology to Classic Wrestling Stipulations:** Currently `src/ui/card-editor-model.ts:154` strips `interference` from every stipulation except `STANDARD` and `HARDCORE` (blocking iconic run-ins in Ladder, TLC, Tables, Falls Count Anywhere, Last Man Standing, Casket, and I Quit matches), `src/simulation/legacy/match-interference.ts:72` blocks interference on no-winner finishes (preventing a run-in causing a Double DQ / No Contest), and `src/domain/booking-psychology.ts:49-53` blocks Match Psychology on Fatal 4-Ways, Trios, Elimination matches, and after-bell beats on Triple Threats. Opening these up in MPR12 will meaningfully expand creative storytelling.
2. **Audit Flagship Wrestler Alignments & Personalities:** Because initial alignments (`originalDefaultWrestlerAlignment`) and mechanical personality archetypes (`wrestlerPersonality`) are FNV-1a hashed from `personId`, real-world icons can spawn with jarring mismatches (e.g., **Mayu Iwatani** tagged `HEEL` right above `Fan Favourite`, and Northstar Pro opening with 11 heels vs 3 babyfaces). An authored alignment/personality pass for recognizable stars — or a balanced Face/Heel allocation check for founding rosters — will substantially boost wrestling authenticity.
3. **Top-Bar Consistency on Backstage:** Backstage (`/#/backstage`) omits the global top navigation header (`PPW | Promotion | Bell | Account`) that appears on Business, Staff, Media, Calendar, and Results. Restoring consistent header framing will make Backstage feel seamlessly integrated.
4. **Staff Office KPI Card Density at 390 px:** On Staff Office at 390 px, the 3-column stat row (`0/9 DEPARTMENTS`, `$0 WEEKLY PAYROLL`, `$5,957,193 CASH AVAILABLE`) pushes `$5,957,193` right against the card edge (ironically, 320 px wraps Cash Available onto a full-width second row and looks much cleaner!). Wrapping that grid at ≤ 400 px improves readability.
5. **Revisit CMLL Card Depth & NXT Women's Depth After MPR11 Exclusions:** CMLL's 5 backfill contracts stabilized it at 26 wrestlers (healthy finances, 75.0 avg crowd), yet it still averaged 2.67 matches/show (8 matches across 3 shows). NXT dropped to 10 women (27 men) after the 21 WWE-contracted exclusions and averaged `61.2` crowd (lowest of all 13 promotions). Monitor across beta weeks 1–26 and consider light AI booking/depth tuning if NXT consistently lags.
6. **Verify Live AI Editorial Hit-Rate & Latency Under Real Beta Load:** Confirm that Sol/Hydrogen/Terra fact-validation acceptance rates stay high in live play so players consistently receive rich prose (like the `mpr5b-playground-samples.test.ts` Omega vs MJF recap) rather than falling back to terse deterministic strings.

---

## P3 — Future Opportunities (Longer-Term Ambitions)

1. **In-Game Rival Trash-Talk / Direct Promoter DM Feed:** Right now two friends will message each other on WhatsApp/iMessage (which is great!), and Promoter Relations already handles formal Talent Sharing, Supershows, and Media Plays — adding a lightweight in-world "Headline Quote / Callout" directed specifically at another human promotion would amplify weekly banter directly inside PPW Wire.
2. **Quick-Copy / Card Templates & Recurring Storyline Presets:** Once players pass Week 12+, booking 4–6 matches every show can start feeling administrative. Extending `Skeletons` with reusable "Weekly TV Template" presets (e.g., *Opening Promo → Women's Showcase → Tag Bout → Midcard Grudge → Main Event*) with one-tap "Continue Active Programmes" auto-suggestions would cut repetitive tapping in half while keeping full creative authority.
3. **Physical iPhone Safari / PWA Polish Pass:** Test notch/Dynamic Island safe areas, iOS virtual keyboard scroll-into-view inside the 3-step Match Builder bottom sheet, and offline-cached Results reading once the owner and Player 2 play on real iPhones.
4. **Rival Promoter Identity Option (Modern 2026 Default):** Consider whether WWE/NXT's on-air promoter identity (`Vince McMahon` in `universe-content-mapping.ts`) should remain as an owner-directed stylistic choice or be updated to reflect the 2026 landscape (Triple H / Shawn Michaels) for broader immersion.
