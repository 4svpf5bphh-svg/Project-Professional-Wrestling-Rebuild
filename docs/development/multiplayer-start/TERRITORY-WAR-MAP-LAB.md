# PPW: Territory War interactive map (visual lab assignment)

Owner commissioned 21 December 2026. Implementer: Codex. Reviewer: Claude. This is an **exploratory visual lab assignment**. Nothing here ships to the game.

## 0. Ground rules (read first)

- **Repository:** `4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild`
- **Work only on:** `experiments/arena-pulse-visual-lab`. Its tip when this was written is `326d50eae02b836d6ecf2461a1aea1e3bcd880a1`. Fetch it, confirm the tip and record the SHA you start from. One writer at a time.
- **Deploy only to:** the existing standalone Vercel project `ppw-arena-pulse-lab` (`prj_fU5PRxJ6ih3HQCZ101qKDvnJNBbV`), address https://ppw-arena-pulse-lab.vercel.app. Deploy by exact branch SHA with `experiments/arena-pulse-visual-lab/preview` as the root. Keep Git auto-deployment off.
- **Deployments are limited.** Test locally and make **one** deployment at the end. A second is allowed only to fix a fault found on the deployed page.
- **Work autonomously from M0 to M5.** Do not stop for approval between milestones. Interrupt the owner only for a genuine blocker, such as missing access.
- **Commit and push after every milestone.** Update the handover (section 10) in the same commit, so another Codex account can continue from it alone.
- Reuse the lab's existing Blender, Three.js, build and test setup. Read `GRAPHICS-LAB-STATUS.md`, then `BUILD.md`, `ENVIRONMENT.md`, `ASSESSMENT.md` and `V3-REPORT.md` in `experiments/arena-pulse-visual-lab/`.

**Not authorised:** writing to `main` or any other branch, merging, production deployment, Neon access, live World changes, World Lock, cron, purchases or KP, paid services, new accounts, runtime AI calls, or changes to the game's screens. Released game source is read-only reference.

## 1. What we want to find out

PPW has two human promoters in one shared World. The game already tracks how well known each promotion is in 20 territories, but it shows this as a list inside Business. The idea is a **Territory War**: a season in which the two promoters fight over those territories, and weeks without TV become **road weeks**, when each promoter sends a wrestler to one territory.

The lab must answer three questions:

1. Can the map look good enough that a promoter wants to open it every week?
2. Is choosing a territory and sending a wrestler quick, clear and enjoyable on an iPhone?
3. Which map technique gives the best result for its download size and its cost to maintain?

It should feel like the campaign board in a wrestling promoter's office: weighty, lit, physical and slightly theatrical. It should not look like a finance dashboard, a military strategy game or a stock 3D globe.

## 2. The world on the map

The territories are fictional and the game stores **no geography** for them. You are designing it. Keep every ID and name exactly.

| ID | Name | Home of |
|---|---|---|
| market-001 | North District | WWE |
| market-002 | South Circuit | AEW |
| market-003 | East Territory | NJPW |
| market-004 | West Region | NXT |
| market-005 | Central Market | TNA Wrestling |
| market-006 | Upper Territory | CMLL |
| market-007 | Lower Circuit | ROH |
| market-008 | Grand Circuit | STARDOM |
| market-009 | River Market | **Northstar Pro (human)** |
| market-010 | Crown Territory | **Crown Pro (human)** |
| market-011 | Iron Territory | Revolution Championship Wrestling |
| market-012 | Coastal Territory | Northstar Championship Wrestling |
| market-013 | Metro District | Apex Alliance |
| market-014 | Highland District | none |
| market-015 | Capital District | none |
| market-016 | Lakes Territory | none |
| market-017 | Valley Territory | none |
| market-018 | Midland District | none |
| market-019 | Frontier Territory | none |
| market-020 | Harbour Market | none |

- Let the names lead the land: a river through River Market, coast at Coastal and Harbour, high ground at Highland, water in Lakes, a dense city at Metro. North, South, East, West and Central should sit where their names say.
- Do not copy a real country, continent, coastline or flag.
- River Market and Crown Territory should start a fair distance apart, with contested ground between them.
- Real company names are existing game data. Do not make or copy logos for real companies. In the lab, show an AI promotion's home as a plain text note in the territory detail only. The war is between the two humans.
- The human promotion names, colours and emblems are **data, not artwork**. A founder can rename a promotion (the live promotion-009 already has a different name), so never bake either name into a render.

### Sample data

Use this local fixture, written as `Northstar v Crown` awareness out of 100. It is a sample, not a live feed.

`001 6v11, 002 5v9, 003 10v11, 004 6v14, 005 10v16, 006 9v7, 007 4v8, 008 9v11, 009 43v17, 010 5v47, 011 10v12, 012 7v13, 013 9v8, 014 8v11, 015 6v17, 016 6v10, 017 6v14, 018 9v11, 019 8v10, 020 9v15`

Each promotion's territory record also holds live strength and loyalty from 0 to 100. Each territory has audience potential, wrestling interest and spending. Detail panels may use sample values for these if they are labelled as samples.

**Crown starts ahead in 17 of 20.** The season must therefore show and score **ground gained since the season began**, not raw awareness. Show both clearly: who is better known, and who has gained ground this season.

## 3. Draft rules for the demo

These rules exist so the map has something to show. They are not approved game mechanics. Keep them in one small pure module with a fixed seed, and separate from drawing code.

- A season is 12 weeks. TV runs in weeks 1, 3, 5, 7, 9 and 11. Weeks 2, 4, 6, 8, 10 and 12 are road weeks.
- **On a road week** each promoter secretly picks one territory and one available wrestler. Neither side sees the other's choice until both are locked and the week resolves.
- The trip gains ground in that territory. A suitable wrestler gains slightly more. Any bonus must be explained in words before the player confirms, never as a formula.
- If both pick the same territory, that is a **clash**. Its gain counts double, and the wrestler with the better night takes it.
- The same promoter visiting the same territory on consecutive road weeks gains less.
- A TV show also gains a little ground in the territory where it is held.
- A territory is **held** by whoever has gained more ground there this season. It is **contested** when the gap is small, and **neutral** when nobody has gained.
- Whoever holds more territories after week 12 wins. A tie is a draw. The winner's flag stays on the map into the next season.
- Injured, suspended, exiled or already-travelling wrestlers cannot be picked. Say why in plain words.
- The trip has **no money, tickets or profit** attached. The owner has ruled out finance changes.
- A trip must never look like a certified televised result. It has no star rating and changes no title.

## 4. The player's journey

Build one complete loop with local fixtures:

1. **Open the map.** The whole territory is visible at once. Within three seconds the player can tell who is ahead, what is contested, which week it is and whether an action is due.
2. **Look around.** Tap a territory to select it. It lifts or lights, and a bottom sheet gives its name, the state of play, the season's gains, recent visits and one line of character.
3. **Send someone.** On a road week the sheet offers "Send a wrestler". Show a short list of suitable people with portrait, name and one reason to send them, plus "See everyone".
4. **Confirm.** Show the wrestler, the destination and what will happen. After locking, a marker travels to the territory. The rival's status is only "Decided" or "Still deciding".
5. **Resolve.** The week plays out as a short sequence: both trips are revealed, a clash gets its own moment, the ground changes hands and a one-paragraph story follows. It can always be skipped.
6. **Season view.** Step back through the weeks and watch the map change. Show the final result and the winner's flag.

Provide a demo control, clearly separate from the player interface, to jump between: fresh season, TV week, road week to decide, waiting for the rival, a clash, week 10 on a knife-edge, season won, season lost, season drawn, and nobody available to send. Include a "view as" switch for Northstar and Crown to prove that a hidden choice stays hidden.

Sample stories must be fixed text written for the lab. Do not call an AI. Use British English and the game's voice, with no developer terms, formulas or decimals.

## 5. Map technique: compare before you commit

Build the same six or so territories in both approaches, then finish the better one.

**A. Rendered board (recommended starting point).** Model the board in Blender and render it as a still, using the lab's Cycles setup. Export a territory ID mask from the **same camera**, and use it for touch areas and for colouring at runtime. The render stays neutral, and the browser paints control, glow, flags and routes on top. One set of art then covers every possible state. Never render one image per state.

**B. Real-time board.** Export a light glTF from the same Blender scene, with baked lighting, and show it in Three.js with a small camera tilt and raised territories.

Judge both at 390 px on: first impression, readability, touch accuracy, download size, start time, smoothness and effort to change. Record the result with side-by-side screenshots. Choose B only if it is clearly better to **use**, not simply because it is 3D. If B wins, A remains the fallback for reduced motion, no WebGL and slow devices.

Art direction:

- Compose for a **portrait phone** first and make a separate desktop framing if needed. Do not shrink a landscape map onto a phone.
- Raised, tactile land with believable materials and one clear light. Show terrain with restraint so labels still read.
- Borders must be crisp and all 20 territories must be easy to tell apart.
- Labels are live text, never part of the render.
- Reuse the lab's lettering and the game's Arena Pulse identity for surrounding controls. The map can have its own materials.
- Commit the editable `.blend`, scripts, packed textures and a source and licence record. Use only cleared assets or your own work. If outside downloads are blocked, build the materials procedurally and carry on.

## 6. iPhone behaviour

- Works at 320, 390 and 430 px wide, plus 844 px landscape and 1366 px desktop.
- Every territory can be selected with a thumb. Give small ones a touch area of at least 44 by 44 px, or a clear way to zoom or choose from a list.
- Pinch and drag must not trap the page or fight the browser's back gesture. A visible Reset view button returns to the full map.
- Selected, contested and held states must not rely on colour alone. Test common forms of colour blindness.
- Offer a **List view** with the same information and every action. It must work with a keyboard and a screen reader.
- Reduced motion keeps every fact and removes the travel and camera movement.
- The selection survives rotation, and Back closes an open sheet before it leaves the map.

## 7. Budgets

These are targets. Report real numbers, and explain any miss.

| Item | Target |
|---|---|
| First view of the map at 390 px, all files | up to 1.5 MB |
| Added script and style, compressed, for approach A | up to 60 KB |
| Time to a usable map on a simulated fast 4G phone | under 2.5 seconds |
| Animation on the test machine | 60 frames per second, no long stalls |
| Work while the map is idle or hidden | none |
| Server, database, AI or third-party calls | none |

Load the map's larger files only when the map opens. Do not load approach B's code when approach A is being shown.

## 8. Milestones

- **M0. Baseline.** Confirm the branch, the lab build and the existing tests. Record the starting SHA. Sketch the geography and check that all 20 IDs and names are present.
- **M1. Two techniques.** Build the small A and B comparison, measure both and choose.
- **M2. The full board.** Finish all 20 territories, both framings, labels, states, touch areas and List view.
- **M3. The road week.** Build choosing, sending, hiding, the clash and the weekly reveal with the draft rules.
- **M4. The season.** Add week-by-week replay, all demo states, the finish and the winner's flag.
- **M5. Prove and deliver.** Run the checks, write the report, update the handover, make the one deployment and verify the served files match the commit.

Add the map as a clear new entry on the lab's front page, at `/#territory`. Every earlier lab page must keep working.

## 9. Checks

- The rules give the same result from the same seed. Cover a clash, a tie, a repeat visit, an unavailable wrestler, no available wrestler and the week 12 finish.
- All 20 territories can be selected by touch, by keyboard and in List view. Each mask colour maps to exactly one ID.
- The rival's hidden choice is not in the page text, the accessibility tree or the visible state before the reveal. Record how the real game should also keep it off the network, because a local demo cannot prove that.
- Renaming both promotions, using long names and changing both colours never breaks the map.
- No script errors, outside requests or sideways scrolling at the listed sizes.
- Run Chromium locally, and WebKit where it is available. Say plainly if WebKit or a physical iPhone was not tested. Never claim either from emulation.
- Do not weaken or remove an existing lab check to get a pass.

## 10. Handover and delivery

Keep `experiments/arena-pulse-visual-lab/TERRITORY-HANDOVER.md` current with the branch tip, finished milestones and commits, work in progress, the exact next step, test results and open questions. Link it from `GRAPHICS-LAB-STATUS.md`.

Finish with `experiments/arena-pulse-visual-lab/TERRITORY-REPORT.md`, covering:

- The link, the deployed SHA and the deployment ID
- The A and B comparison, the choice and why
- Screenshots of the full map, a selected territory, sending a wrestler, a clash and the season finish at 390 px
- Real sizes, load times and test results
- What feels good, what does not and which draft rules caused confusion
- An honest recommendation: build it, change it or drop it
- What production would need, as an outline only: stored choices and seasons, privacy between the two promoters, World Lock timing, wrestler availability, existing territory records, and estimated database and hosting cost

Tell the owner in a few plain sentences what to tap first on the iPhone. Production integration needs a separate brief and separate approval.
