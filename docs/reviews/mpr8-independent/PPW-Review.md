# Project Professional Wrestling — Independent review

**12 December 2026 · Commercial viability, design and engineering**

Reviewed main at `2b41bcb83faa3a1a7d9d8c6b9f3f6c642d8f6a43`

**Overall score · 7.0/10**

> To display the screenshots in a Markdown reader, extract the evidence ZIP beside this file so that the PPW-Evidence folder is in the same directory. The PDF includes the screenshots directly.

![Ironclad Pro · First broadcast, 390 × 844](PPW-Evidence/screen/first.png)

*Ironclad Pro · First broadcast, 390 × 844*

## A compelling league for friends. Hold the paid launch.

I gave Rush a win because he asked me to end his cold streak. In a second save I earned more by filling just 13 minutes of a 90-minute TV slot than I did with a full card.

The best reason to return is another booker making decisions in the same world. First fix the lost production setting, the reward for short broadcasts and AI cards that ignore the advertised attraction. Clear commercial rights before distribution.

**BEST FIT    /    PRIVATE TWO-BOOKER LEAGUES**

**2 SAVES     /     11 WEEKS     /     75 SHOWS     /     69 TESTS PASSED**

---

## 2. Scorecard

**7.0 out of 10. I would join a private league after the fairness fixes. I would wait to buy a long solo career at a premium price.**

| CATEGORY | / 10 | WHY IT SCORES HERE |
| --- | --- | --- |
| Gameplay depth and enjoyment | 7.5 | Casting costs, dates and momentum pull against each other. Repeat bookings become clerical. |
| Wrestling industry authenticity | 6.5 | Territories, guarantees and protection ring true. Named TV nights and signature events often lose their identity. |
| Booking and storytelling | 8.5 | My spoken challenge survived into the report and the belt changed hands. Some story promises still live only in my head. |
| Personalities and backstage | 6.5 | A complaint changed my next winner. Slow trust changes and ID-derived traits make individuals harder to read. |
| AI and multiplayer | 7.5 | Private bids and settled challenges create real stakes. Rival cards use a narrow slice of the editor. |
| Finance and progression | 6.0 | Event accounts reconcile. Large starting reserves and weak immediate costs for thin programming blunt the risk. |
| Presentation and mobile use | 7.0 | Broadcast reveals have character. Deep scrolling, clipped choices and stale re-entry make weekly work slower. |
| Completeness and replayability | 7.0 | Broad creative and career tools. The available starts felt similar and the opponent pool repeated familiar formulas. |
| Reliability, database and cost | 7.0 | Solid local settlement and focused tests. A lost setting and hundreds of queries per advance need attention. |
| Competitive position | 6.5 | Shared mobile booking gives PPW a reason to exist beside TEW and EWR. Solo depth and speed are less persuasive. |

### How I scored it

Each category carries 10%. The total is 70 of 100. A 5 is functional with material compromises, 7 is worth playing for its intended audience and 9 would be a genre benchmark. Rights, willingness to pay and actual hosting margins are separate release decisions.

Read pages 3–6 for the method and first show, 7–13 for design and competition, 14–17 for mobile and engineering, and 18–20 for positioning and priorities. Source links open the reviewed revision for readers with repository access.

---

## 3. What I played and how I verified it

**I built the release locally and played two saves in separate signed-in manager sessions. One reviewer controlled both sides of the human contests.**

| SAVE | SETUP AND USE | COMPLETED |
| --- | --- | --- |
| A   /   Saturday Night | Fresh original-data export, seed 131225. 13 companies, 643 people, 478 contracts, 60 venues, 20 markets, 26 belts and 12 teams. I chose Ironclad Pro in week 1 and took over an AI-run Vanguard Alliance in week 4. | 5 weeks<br>4 player shows<br>46 AI shows |
| B   /   Crown and Atlas | Seed 8213. A prepared four-company market with 12 wrestlers each, two human owners, two AI firms and a 2,500-seat venue. Crown inherited a champion, feud, staff, TV, expiring deal and promise. | 6 weeks<br>13 player shows<br>12 AI shows |

### What counts as played

I used the touch interface to join, choose a promotion, plan and book Ironclad’s first two shows, create Crown’s TV challenge and title match, deal with talent and compete for contracts. I submitted the other human cards through the same authenticated card API to keep the comparisons consistent. I advanced only the disposable saves by hand. All 11 weeks produced settlement records.

### What the evidence means

“Played” refers to those decisions and their visible outcomes. “Measured” includes local database results and instrumented requests. “Code” identifies behavior read in the release. Judgments, recommendations and capacity scenarios are mine. No previous review supplied evidence or scores. In-game dollars are fictional.

### Limits on the conclusions

Save B has unusually strong talent, zero injury risk and incomplete recurring finance and contract-priority inputs. It isolates trade-offs. Save A supplies the stronger career evidence. Neither is a multi-year human career, a test of strangers coordinating deadlines or a trial running WWE. I used focused regressions once, without repeating historical simulation matrices.

### Isolation and provenance

I verified main at the cover hash and built a separate clone. I applied 238 migrations to an empty database with 177 resulting public tables. The original repository at 039a76481412df289704a5710d1622dc20f74fec supplied only fresh seed data. PostgreSQL 16.16 ran locally. The loopback host blocked external server fetches. Provider requests and usage rows were zero. Both hosts and the disposable database are gone. I made no gameplay changes, deployment, live World advances, production writes, cron activations or paid calls.

_Source references below are clickable. The companion archive contains raw views and tabular evidence._

**Source references**

- [`tests/fixtures/milestone8-local-host.ts lines 33-125`](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/blob/2b41bcb83faa3a1a7d9d8c6b9f3f6c642d8f6a43/tests/fixtures/milestone8-local-host.ts#L33-L125)
- [`tests/fixtures/milestone8-local-world.ts lines 35-146`](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/blob/2b41bcb83faa3a1a7d9d8c6b9f3f6c642d8f6a43/tests/fixtures/milestone8-local-world.ts#L35-L146)
- [`scripts/playtest-export-original.ts lines 1-37`](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/blob/2b41bcb83faa3a1a7d9d8c6b9f3f6c642d8f6a43/scripts/playtest-export-original.ts#L1-L37)
- [`src/db/import-original-genesis.ts lines 1-35`](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/blob/2b41bcb83faa3a1a7d9d8c6b9f3f6c642d8f6a43/src/db/import-original-genesis.ts#L1-L35)

---

## 4. The first good choice is the smaller room

**The opening asks a question a promoter would recognize. Can I afford to put the people the crowd wants into the building I want?**

![01   /   The first two of five claimable promotions. The other eight were unavailable in this start.](PPW-Evidence/screen/choices.png)

*01   /   The first two of five claimable promotions. The other eight were unavailable in this start.*

### The picker hides a useful difference

I picked Ironclad Pro, ranked 11th of 13, for Samoa Joe, Josh Alexander and Mayu Iwatani. All five starts offered $6 million, two titles and 18 wrestlers. Yet the opening data shows a weekly margin of +$3,485 here versus −$62,320 at Ironclad Combat, before events. Show that difference beside the roster so players can choose their level of risk.

### A name becomes a decision

Home sent me to Business, then a prominent button led to the planner. Alexander had 89 popularity and only 25 momentum, a main-event expectation and five dates at $9,841 each. Joe had six at $13,836 each. The dossier carried Alexander’s name into booking. I could see why to feature him and what I was giving up.

### The venue comparison worked

The 7,585-seat River District Arena forecast 1,138 buyers. Its $58,118 gate left a $63,368 shortfall before casting. The 12,016-seat Grand Arena projected a $123,503 loss. At Standard production the 2,366-seat Hall showed a $3,578 surplus. I took the Hall.

| HALL   /   LEAN PREVIEW | SEAT PRICE | EXPECTED | GATE LESS BASE COSTS |
| --- | --- | --- | --- |
| Accessible | $34 | 1,405 | −$384 |
| Standard | $51 | 1,081 | +$6,983 |
| Premium | $77 | 646 | +$1,266 |
| Prestige | $117 | 377 | −$4,100 |

I selected Standard tickets. These week 1 quotes exclude cast and assume Lean production. The save changed that setting, as shown on page 6. Seat prices are rounded for display.

_Played and measured   /   choices, business, dossier, venue, tickets, save-a-business.csv and ironclad-opening.csv_

**Source references**

- [`src/ui/show-planner.ts lines 653-676`](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/blob/2b41bcb83faa3a1a7d9d8c6b9f3f6c642d8f6a43/src/ui/show-planner.ts#L653-L676)
- [`src/domain/legacy-show-economics.ts lines 60-82`](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/blob/2b41bcb83faa3a1a7d9d8c6b9f3f6c642d8f6a43/src/domain/legacy-show-economics.ts#L60-L82)

---

## 5. What an extra match actually cost

**The projected event result fell by $24,354 when I turned one attractive bout into a full 44-minute broadcast. I would do it again.**

![02   /   Final projection before confirming Ironclad’s first show. Fees are included.](PPW-Evidence/screen/finalcast.png)

*02   /   Final projection before confirming Ironclad’s first show. Fees are included.*

### The first draft was profitable

With Josh Alexander beating Rush in an 18-minute technical main event, the editor projected 1,544 buyers and +$4,400. Appearance fees were $20,255. I wanted a women’s opener and a reason to care about Alexander before the bell.

### Why I accepted a loss

Adding Mayu Iwatani against Megan Bayne took fees to $44,651 and the projection to −$20,868 on 1,527 tickets. I put Bayne over clean, moved them first and gave Alexander an eight-minute promo. Reusing him cost no extra date fee. The final forecast improved to −$19,954. The demand formula averages up to six top draws. A deeper card can dilute that average.

### The result made sense

The opener got 3.5 stars and 75 crowd, the promo 66, and the main 3.5 and 80. The two matches ran 19 and 17 minutes. Gate $79,618 plus $2,878 merchandise less $100,779 costs gave −$18,283. The $3,485 recurring surplus softened the week to −$14,798. Cash closed at $5,985,202.

| IRONCLAD | PLAN / ACTUAL FANS | FEES | EVENT NET | CROWD |
| --- | --- | --- | --- | --- |
| W1   Standard | 1,527  /  1,559 | $44,651 | −$18,283 | 75.2 |
| W3   Standard | 1,506  /  1,600 | $58,891 | −$30,416 | 68.6 |
| W5   Premium | —  /  1,002 | $44,504 | −$21,467 | 79.4 |

Week 3’s guided card used Joe over Eddie Kingston and cost more for a cooler crowd. Week 5 reversed the opener’s result, with Iwatani beating Bayne. The price, cast and local conditions changed together. I did not isolate ticket elasticity. The week 5 forecast was not recorded.

_Measured   /   one, finalcast, guided, iron.txt and the three Ironclad rows in shows.csv_

**Source references**

- [`src/domain/legacy-show-economics.ts lines 66-82`](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/blob/2b41bcb83faa3a1a7d9d8c6b9f3f6c642d8f6a43/src/domain/legacy-show-economics.ts#L66-L82)
- [`src/db/show-economics.ts lines 214-249`](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/blob/2b41bcb83faa3a1a7d9d8c6b9f3f6c642d8f6a43/src/db/show-economics.ts#L214-L249)
- [`src/db/weekly-recurring-finances.ts lines 110-150`](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/blob/2b41bcb83faa3a1a7d9d8c6b9f3f6c642d8f6a43/src/db/weekly-recurring-finances.ts#L110-L150)
- [`src/db/weekly-finance-health.ts lines 3-32`](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/blob/2b41bcb83faa3a1a7d9d8c6b9f3f6c642d8f6a43/src/db/weekly-finance-health.ts#L3-L32)

---

## 6. Lean production reverted to Standard

**The same saved choice failed in weeks 1 and 3. The second time I checked the request, persisted draft and reopened planner at the same venue.**

![03   /   Before save. Lean and 945 break-even tickets.](PPW-Evidence/screen/lean.png)

*03   /   Before save. Lean and 945 break-even tickets.*

![04   /   After reopening. Standard and 1,068 tickets.](PPW-Evidence/screen/standard.png)

*04   /   After reopening. Standard and 1,068 tickets.*

### Reproduction

Plan a Saturday at River District Hall. Pick Standard tickets and Lean production. Save and reopen the week. The request included LEAN. The new draft stored null, which the editor reads as Standard.

### The size of the error

Base costs rose from $48,224 to $54,540. Projected attendance also rose from 1,100 to 1,158. The extra $2,962 of gate covered only part of the $6,316 higher cost.

### Net effect

Expected pre-cast surplus fell from $7,953 to $4,599. The forecast moved $3,354. I did not measure a final overcharge.

### Where the setting disappears

The planner submits productionLevel and uses it in the quote. The planShow handler reconstructs the command with ticketStrategy and eventType but omits productionLevel. The insert receives no value. The update path retains the old value when omitted. Both behaviors follow the code. AI commerce preparation took another path and saved Lean on 34 of 46 AI cards in this save.

### Fix before competitive play

Preserve the selected level through new and rescheduled cards. Check identical assumptions at preview, reload, confirmation and settlement for every level. Compare a human and an AI draft with the same inputs. If a level cannot be honored, disable it and explain why.

_Reproduced   /   lean.png, standard.png and raw_production in shows.csv_

**Source references**

- [`src/ui/show-planner.ts lines 137-158`](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/blob/2b41bcb83faa3a1a7d9d8c6b9f3f6c642d8f6a43/src/ui/show-planner.ts#L137-L158)
- [`src/web/card-rpc.ts lines 411-428`](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/blob/2b41bcb83faa3a1a7d9d8c6b9f3f6c642d8f6a43/src/web/card-rpc.ts#L411-L428)
- [`src/db/planner-workspace.ts lines 531-554`](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/blob/2b41bcb83faa3a1a7d9d8c6b9f3f6c642d8f6a43/src/db/planner-workspace.ts#L531-L554)
- [`src/db/show-card-editor.ts lines 142-152`](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/blob/2b41bcb83faa3a1a7d9d8c6b9f3f6c642d8f6a43/src/db/show-card-editor.ts#L142-L152)
- [`src/db/prepare-generated-show-commerce.ts lines 161-240`](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/blob/2b41bcb83faa3a1a7d9d8c6b9f3f6c642d8f6a43/src/db/prepare-generated-show-commerce.ts#L161-L240)
- [`src/ui/show-planner.ts lines 653-676`](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/blob/2b41bcb83faa3a1a7d9d8c6b9f3f6c642d8f6a43/src/ui/show-planner.ts#L653-L676)

---

## 7. The title change felt like my story

**Crown’s inherited champion and challenger gave me a reason to write TV around Sunday’s title match. PPW let me write both sides of the conversation.**

![05   /   Two spoken moments in the angle editor.](PPW-Evidence/screen/lines.png)

*05   /   Two spoken moments in the angle editor.*

![06   /   Both lines appeared in the finished broadcast.](PPW-Evidence/screen/crown1.png)

*06   /   Both lines appeared in the finished broadcast.*

### The build

I used paid appearances to put Will Ospreay and Samoa Joe on screen together. I linked their five-minute challenge to the existing feud. Ospreay demanded the belt. Joe gave him one shot.

### The rest of TV

Alex Shelley beat Chris Sabin, fulfilling an appearance promise due in week 3. Iyo Sky beat Mercedes Moné in a 4.25-star spectacle. Kurt Angle beat AJ Styles in a 3.75-star main event.

### The surprise

The challenge scored 78 crowd. I hit the 67-minute target exactly on paper. The finished show ran 64 content minutes and earned a Marginal verdict.

### On Sunday, I took the belt off Joe

I booked a 27-minute Epic, gave Ospreay the clean pin and added a one-minute handshake. The match drew 99.7 crowd, displayed as 100, and 4.75 stars. The report named the new Crown World Champion, the reign persisted and the programme stayed active. Heat moved from 66.67 after TV to 77.81 after the PPV, then cooled to 59.88 by week 7 without another chapter.

### Where authorship ends

The game remembered the words. I saw no enforced “back of the line” rule from that dialogue. Let me attach an optional, explicit last-chance condition to the bout. Show what the crowd and the two wrestlers would remember if I booked an immediate rematch.

_Played   /   lines.png, crown1.png, title.png, crown.txt, lottery.txt and programmes.csv_

**Source references**

- [`src/domain/programme-creative-intent.ts lines 1-25`](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/blob/2b41bcb83faa3a1a7d9d8c6b9f3f6c642d8f6a43/src/domain/programme-creative-intent.ts#L1-L25)
- [`src/domain/show-delivery.ts lines 22-44`](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/blob/2b41bcb83faa3a1a7d9d8c6b9f3f6c642d8f6a43/src/domain/show-delivery.ts#L22-L44)
- [`src/domain/booking-psychology.ts lines 83-94`](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/blob/2b41bcb83faa3a1a7d9d8c6b9f3f6c642d8f6a43/src/domain/booking-psychology.ts#L83-L94)
- [`src/db/meaningful-booking-sql.ts lines 3-40`](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/blob/2b41bcb83faa3a1a7d9d8c6b9f3f6c642d8f6a43/src/db/meaningful-booking-sql.ts#L3-L40)

---

## 8. The editor outperforms the announcer

**PPW understands the difference between a star making an opponent look good and a star simply winning. Its written reports sometimes undo that work.**

![07   /   Crown’s title match. The winner, reign change and handshake survive the reveal.](PPW-Evidence/screen/title.png)

*07   /   Crown’s title match. The winner, reign change and handshake survive the reveal.*

### What I would keep

The entrance video, skip option, sequential reveal, After the Bell highlights and public card made the result worth waiting for. The extra minute for a handshake was a small pleasure. I could end the feud respectfully instead of forcing another attack.

### What the code rewards

Tempo interacts with stamina, craft and time. A slow burn suffers if rushed. Car Crash multiplies injury rate by 1.16. Execution adjustments are bounded from −5 to +4 and crowd from −3 to +3. Medical trouble can suppress an after-bell beat. These are useful shades of direction, with limits on how far they can move the grade.

### What I could have booked

Code supports 6–30-person battle royals, tag and singles elimination tournaments, round robins, two blocks, cage rules, ladders and timed Iron Man matches. The psychology controls are narrower, chiefly singles and ordinary two-on-two tags. I did not play every format.

### Where the illusion broke

Iwatani landed Dragon Suplex, then “Megan Bayne took the deciding three-count.” Bayne won. That wording usually suggests she was pinned. Another line read “Josh Alexander takes the microphone drew a mixed response.” These are provider-free reports. The structured outcomes were correct. I did not assess optional paid prose.

### Editorial priority

Name the winner, the person pinned and the turning point in one reliable sentence. Tie the next line to a remembered incident or promise. Keep the full transcript available on demand.

_Played and code   /   first.png, title.png and the verbatim results in iron.txt and lottery.txt_

**Source references**

- [`src/domain/booking-psychology.ts lines 40-94`](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/blob/2b41bcb83faa3a1a7d9d8c6b9f3f6c642d8f6a43/src/domain/booking-psychology.ts#L40-L94)
- [`src/domain/show-result-colour.ts lines 91-119`](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/blob/2b41bcb83faa3a1a7d9d8c6b9f3f6c642d8f6a43/src/domain/show-result-colour.ts#L91-L119)
- [`src/domain/match-stipulations.ts lines 8-60`](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/blob/2b41bcb83faa3a1a7d9d8c6b9f3f6c642d8f6a43/src/domain/match-stipulations.ts#L8-L60)
- [`src/domain/match-sides.ts lines 74-90`](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/blob/2b41bcb83faa3a1a7d9d8c6b9f3f6c642d8f6a43/src/domain/match-sides.ts#L74-L90)
- [`src/domain/tournament-bracket.ts lines 5-16`](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/blob/2b41bcb83faa3a1a7d9d8c6b9f3f6c642d8f6a43/src/domain/tournament-bracket.ts#L5-L16)
- [`src/domain/show-delivery.ts lines 60-85`](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/blob/2b41bcb83faa3a1a7d9d8c6b9f3f6c642d8f6a43/src/domain/show-delivery.ts#L60-L85)

---

## 9. Rush made me change the next card

**The backstage system is at its best when a person asks for something specific and I have to decide whose spot they will take.**

![08   /   Rush asks for a match. The firm promise has a date. Listening keeps the decision open.](PPW-Evidence/screen/rush.png)

*08   /   Rush asks for a match. The firm promise has a date. Listening keeps the decision open.*

### Played   /   A request after a loss

After losing to Alexander, Rush complained in week 2. I chose to hear him out instead of promising an appearance by week 4. After the lock he replied, “All right. I don’t want this cold run to become the whole story.” I booked a dominant win over Colten Gunn in week 3. It got 3.25 stars and 65.3 crowd. I spent card time on morale even without a binding promise.

### Code   /   Some power is contractual

Consultation on a clean loss is advisory. Protected finishes can require consent for a clean defeat or a losing beatdown. Full approval covers the match. That gives my decision to offer Iwatani protection a future booking cost. I did not test a veto under her future deal.

### Code   /   Some personality is assigned

A hash of the person ID selects one of five types and a compatible pair of traits. The direct weekly trait reaction is clamped to ±0.3. Ambition, deal priorities, workload and history add context. The label alone tells me little about a particular performer.

### Professional respect moves slowly

I counted 21 relationship-change rows across Save A in five weeks. Two good shows can add 0.5 professional trust for opponents or 0.8 for teammates, with an eight-week improvement cooldown. Three poor shows in ten can strain an established pair under further conditions. The tests distinguish professional trust from personal affinity. The player needs to see whose opinion changed and why.

### Make memory visible

Show Rush’s last loss, my reply and the follow-up win together. Let a protected wrestler suggest an alternative finish or ask to get the win back. Use the same history in talks, match consent and next week’s briefing.

_Played and code   /   rush, reply, rushnext, shelley and cards.csv_

**Source references**

- [`src/domain/wrestler-personality.ts lines 3-41`](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/blob/2b41bcb83faa3a1a7d9d8c6b9f3f6c642d8f6a43/src/domain/wrestler-personality.ts#L3-L41)
- [`src/domain/working-relationship-evolution.ts lines 43-71`](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/blob/2b41bcb83faa3a1a7d9d8c6b9f3f6c642d8f6a43/src/domain/working-relationship-evolution.ts#L43-L71)
- [`src/domain/match-creative-consent.ts lines 47-92`](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/blob/2b41bcb83faa3a1a7d9d8c6b9f3f6c642d8f6a43/src/domain/match-creative-consent.ts#L47-L92)
- [`src/domain/living-character-motivation.ts lines 87-138`](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/blob/2b41bcb83faa3a1a7d9d8c6b9f3f6c642d8f6a43/src/domain/living-character-motivation.ts#L87-L138)

---

## 10. Two bids worth remembering

**A human rival took my prospect. An AI rival bid for my headliner. Both deals changed what I wanted to book next.**

| WRESTLER   /   BIDDER | TERMS OFFERED | INTERNAL SCORE | OUTCOME |
| --- | --- | --- | --- |
| Tanaka   /   Ironclad | 12 weeks exclusive, mid-card, $3,200/week + $5,000. Consultation. | 60.1 | Declined |
| Tanaka   /   Vanguard | 12 weeks exclusive, upper card, $5,500/week + $8,000. Consultation. | 67.0 | Accepted |
| Iwatani   /   Ironclad | 13 weeks exclusive, main event, $7,900/week. Protected finishes. | 74.6 | Accepted |
| Iwatani   /   ROH  (AI) | 26 weeks non-exclusive, $2,720/week + $9,132 for each of 11 possible dates. | 61.7 | Declined |

![09   /   A decision without the reason.](PPW-Evidence/screen/won.png)

*09   /   A decision without the reason.*

### Taking over an existing company

In week 4 my second manager took Vanguard after two AI shows. Home showed the last recap beside first-show advice. I wanted a handover listing promises and risks. Cash stood at $6,032,000. I committed $74,000 to Ryoya Tanaka against Ironclad’s $43,400. He signed for weeks 5–16. I immediately put him over EFFY. That Vanguard card cleared $20,325.

### Paying for a different future

I noticed an AI bid through the local database and deliberately tested a renewal. I checked rival terms after submitting. Iwatani’s old deal had three dates left. I offered $102,700 guaranteed from week 14. ROH’s offer starting week 6 overlapped the future exclusive period. The market enforced the conflict.

### The screen undersells the simulation

The internal scores above are database evidence. Role, schedule, loyalty, reach, money and rights all matter. The loser saw “You can discuss a different offer.” Show the exclusive window and next available date while keeping the rival’s bid private.

I controlled both bids. This tests adjudication and its consequences. Independent human bidding behavior remains untested.

_Measured   /   takeover, sent, lost, mayu, term, won, deals.csv and cards.csv_

**Source references**

- [`src/domain/contract-economics.ts lines 212-239`](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/blob/2b41bcb83faa3a1a7d9d8c6b9f3f6c642d8f6a43/src/domain/contract-economics.ts#L212-L239)
- [`src/db/manual-contract-offers.ts lines 236-300`](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/blob/2b41bcb83faa3a1a7d9d8c6b9f3f6c642d8f6a43/src/db/manual-contract-offers.ts#L236-L300)
- [`src/db/ai-market-bids.ts lines 33-100`](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/blob/2b41bcb83faa3a1a7d9d8c6b9f3f6c642d8f6a43/src/db/ai-market-bids.ts#L33-L100)
- [`src/ui/roster-market.ts lines 148-170`](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/blob/2b41bcb83faa3a1a7d9d8c6b9f3f6c642d8f6a43/src/ui/roster-market.ts#L148-L170)

---

## 11. Crown won the crowd. Atlas kept the cash.

**I sent and accepted a four-week challenge on average attendance. It counted all four regular shows per manager and required at least two each.**

![10   /   The challenge settled correctly at week 7. Compare the clipped selector text above it.](PPW-Evidence/screen/settled.png)

*10   /   The challenge settled correctly at week 7. Compare the clipped selector text above it.*

### The strategies

Crown ran three-match TV cards at Standard prices. Atlas ran a single 14-minute match, charged Standard for two weeks and then went to Prestige. Both had equal capacity and comparable TV deals on different days. Each of the eight TV ratings displayed 0.11.

### A split result

Crown averaged 2,500 against Atlas’s 1,882.75. Atlas banked $68,245 more event profit. It saved $7,000 per week on appearances. In week 5 it sold 1,261 expensive tickets for $155,355 against Crown’s $134,400 sellout. Even before the price change Atlas earned more.

### Why this matters

The scoring rule made the loser rational. A promoter pursuing cash had a reason to concede the attendance race. That is good competition. The troubling part is how little programme Atlas had to deliver to keep collecting. The next page examines the delayed cost.

| WEEK | CROWN FANS | CROWN NET | ATLAS FANS | ATLAS NET | ATLAS PRICE |
| --- | --- | --- | --- | --- | --- |
| 3 | 2,500 | $88,573 | 2,500 | $95,538 | Standard |
| 4 | 2,500 | $88,565 | 2,500 | $95,526 | Standard |
| 5 | 2,500 | $88,579 | 1,261 | $115,174 | Prestige |
| 6 | 2,500 | $88,660 | 1,270 | $116,384 | Prestige |
| Total | 10,000 | $354,377 | 7,531 | $422,622 | Mixed |

These are event contributions. Crown also ran a week 2 PPV outside the contest. By week 7 cash stood at $2,937,410 for Crown and $2,923,930 for Atlas. Neither human led the four-week event profit table. The two AI rivals made $489,593 and $472,736.

_Played and measured   /   challenge, accept, settled and shows.csv filtered to ring-duo, weeks 3–6_

**Source references**

- [`src/db/ratings-challenges.ts lines 121-148`](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/blob/2b41bcb83faa3a1a7d9d8c6b9f3f6c642d8f6a43/src/db/ratings-challenges.ts#L121-L148)
- [`src/domain/show-audience.ts lines 54-95`](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/blob/2b41bcb83faa3a1a7d9d8c6b9f3f6c642d8f6a43/src/domain/show-audience.ts#L54-L95)

---

## 12. Why a short show can be too good a deal

**A 13-minute broadcast embarrassed the network and delighted the accountant. PPW measures the problem better than it communicates the cost.**

| SAVE B   /   EVENT | MINUTES¹ | CROWD | SATISFACTION | GATE | NET |
| --- | --- | --- | --- | --- | --- |
| Crown TV   W1 | 64 / 67 | 78.6 | 87 | $134,400 | $85,048 |
| Atlas TV   W1 | 13 / 67 | 87.8 | 39 | $134,400 | $95,758 |
| Crown PPV   W2 | 28 / 38 | 99.9 | 81 | $134,400 | $87,209 |
| Atlas TV   W5 | 14 / 67 | 83.5 | 24 | $155,355 | $115,174 |

### There are penalties, and they arrive late

Atlas’s first show drew 4.75 stars, a Short verdict and a 1.35 demand penalty. Its local live strength fell from 70 to 63.8 by week 7 versus Crown’s 69.2. Both deals were still active. Code carries the loss into market drift, counts short shows as misses, removes bonus eligibility and flags warnings at three and five consecutive misses. It leaves this week’s committed sales intact.

### The television measure masks the problem

The audience model uses reach, tier, market conditions and average match quality. The TV formula has no separate airtime term. A single excellent match can preserve the average. Display rounding at local scale further compresses differences. The result is a weak immediate signal to a player comparing TV outcomes.

### PPV economics need a stronger reason to build

I deliberately sold The Lottery on one title match. Its 690 buys paid just $430 in distribution. The Local formula is 1.10 × buys ÷ (1 + buys ÷ 900). At the model’s 1,800-buy cap that is $660. By comparison the gate was $134,400. I was rewarded for a great match, but growing the paying broadcast audience barely moved the local business.

### Design response

Keep advance sales. Forecast the next gate, renewal risk and lost TV money beside current profit. Offer an explicitly short special with its own fee. For contracted slots, test a graduated make-good or fee reduction after repeated shortfalls. Preserve viable small shows and allow an occasional overrun.

This was a small, favorable fixture. Prices, talent mix and prior demand also varied. Six weeks of short cards establish a near-term incentive problem. Long-run dominance remains unproven.

**Source references**

- [`src/domain/show-delivery.ts lines 60-85`](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/blob/2b41bcb83faa3a1a7d9d8c6b9f3f6c642d8f6a43/src/domain/show-delivery.ts#L60-L85)
- [`src/domain/legacy-market-drift.ts lines 54-66`](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/blob/2b41bcb83faa3a1a7d9d8c6b9f3f6c642d8f6a43/src/domain/legacy-market-drift.ts#L54-L66)
- [`src/domain/broadcast-network-review.ts lines 37-51`](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/blob/2b41bcb83faa3a1a7d9d8c6b9f3f6c642d8f6a43/src/domain/broadcast-network-review.ts#L37-L51)
- [`src/domain/broadcast-network-review.ts lines 96-110`](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/blob/2b41bcb83faa3a1a7d9d8c6b9f3f6c642d8f6a43/src/domain/broadcast-network-review.ts#L96-L110)
- [`src/domain/show-audience.ts lines 54-95`](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/blob/2b41bcb83faa3a1a7d9d8c6b9f3f6c642d8f6a43/src/domain/show-audience.ts#L54-L95)
- [`src/domain/legacy-show-economics.ts lines 66-82`](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/blob/2b41bcb83faa3a1a7d9d8c6b9f3f6c642d8f6a43/src/domain/legacy-show-economics.ts#L66-L82)

---

## 13. A Royal Rumble with no Rumble

**The AI gave me a credible bidding opponent. As a wrestling fan, I wanted its biggest night to feel different from its weekly television.**

![11   /   Public results, week 5. The full nine-slot card is in rumblefull.png and rumble.txt.](PPW-Evidence/screen/rumble.png)

*11   /   Public results, week 5. The full nine-slot card is in rumblefull.png and rumble.txt.*

### The card I read

WWE sold 348,350 buys. Dawkins addressed Ford, then they beat the Creeds. Giulia beat Ripley in a 4.75-star match. Rhodes and Penta got 97 crowd. An interview led into Je’Von Evans beating Charlie Dempsey in a Mentor and Protégé finale. The main event drew 57. Every match ended by pinfall. There was no battle royal.

### The wider pattern

Across 46 AI cards, including five PPVs, I counted 178 singles and 31 tag matches. None carried a special stipulation. Of 59 angles, 30 were interviews, 12 promos, 11 confrontations, five challenges and one an attack. Monday Night Raw ran on Thursday, Sunday and Sunday. SmackDown ran Thursday and Sunday.

### Where the AI earns credit

It started 20 programmes, finished seven and left 13 active. Among 209 finishes were 119 clean pins, 34 submissions, 32 protected finishes and 24 flash pins. Its bids had consequences. It chose Premium or Prestige tickets 40 times and Lean production 34 times.

### Why the companies can still feel alike

Code distinguishes workrate, spectacle, star power and storytelling. Finances, roster mix, premium dates and recent form influence the plan. The builder favors Epic for major main events. A multi-way opener requires an enabled flag, a non-cautious plan, every third week and a suitable cast. Five weeks cannot establish annual variety.

### A better use of the existing editor

Give each named event a required attraction and a credible fallback. If the roster cannot fill it, change the billing. Honor recurring nights or publish a reason for a move. Compare anonymized rival cards in playtests to see whether fans can identify each company.

_Measured   /   Save A only, booking_origin = AI in shows.csv and cards.csv. See also programmes.csv._

**Source references**

- [`src/domain/ai-promotion-strategy.ts lines 23-69`](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/blob/2b41bcb83faa3a1a7d9d8c6b9f3f6c642d8f6a43/src/domain/ai-promotion-strategy.ts#L23-L69)
- [`src/domain/ai-world-card.ts lines 110-149`](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/blob/2b41bcb83faa3a1a7d9d8c6b9f3f6c642d8f6a43/src/domain/ai-world-card.ts#L110-L149)
- [`src/domain/ai-world-card.ts lines 778-839`](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/blob/2b41bcb83faa3a1a7d9d8c6b9f3f6c642d8f6a43/src/domain/ai-world-card.ts#L778-L839)
- [`src/domain/ai-programmes.ts lines 158-278`](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/blob/2b41bcb83faa3a1a7d9d8c6b9f3f6c642d8f6a43/src/domain/ai-programmes.ts#L158-L278)
- [`src/domain/match-sides.ts lines 74-83`](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/blob/2b41bcb83faa3a1a7d9d8c6b9f3f6c642d8f6a43/src/domain/match-sides.ts#L74-L83)
- [`src/ui/show-planner.ts lines 594-605`](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/blob/2b41bcb83faa3a1a7d9d8c6b9f3f6c642d8f6a43/src/ui/show-planner.ts#L594-L605)

---

## 14. It fits the screen. It asks for a lot of scrolling.

**The dark palette, gold action buttons and persistent navigation make a convincing mobile game. The longest tasks still feel like filling out forms.**

![12   /   375 × 667   ·   Small phone](PPW-Evidence/screen/debut375.png)

*12   /   375 × 667   ·   Small phone*

![13   /   390 × 844   ·   Standard](PPW-Evidence/screen/debut390.png)

*13   /   390 × 844   ·   Standard*

![14   /   430 × 932   ·   Large phone](PPW-Evidence/screen/debut430.png)

*14   /   430 × 932   ·   Large phone*

| DOCUMENT HEIGHT IN CSS PX | 375 × 667 | 390 × 844 | 430 × 932 |
| --- | --- | --- | --- |
| Ironclad home | 1,579 | 1,569 | 1,520 |
| Planner | 2,212 | 2,212 | 2,199 |
| Crown empty card | 1,564 | 1,524 | 1,527 |
| Published rival show | 3,344 | 3,190 | 3,265 |

**Measured.** Document width matched viewport width in all 87 retained views. At 390 px the roster took 3,862 px, the free-agent list 5,880 and a stale offer page 8,194. The inbox had 11 of 28 visible controls below 44 px in at least one dimension. This is a touch heuristic including offscreen elements, separate from a formal accessibility test.

**Observed.** Wednesday and Thursday split mid-word on page 6. The challenge selector showed “Atlas W” on page 11. Search in More helped. Keep the player’s place on return, put the primary task first, give selects full rows and collapse inactive market results while negotiating.

**Limit.** Playwright touch emulation in Chromium 156 at 1× CSS scale. No physical iPhone, Safari, keyboard, safe-area or cellular test. Remote Wikimedia portraits were blocked locally. Initials are fallback evidence only.

_Screens   /   viewports.csv, debut*, planner*, empty*, public*, more, stale, inbox and settled_

---

## 15. Where is the pressure to improve?

**Three loss-making events cost Ironclad $70,166. After five weeks the company was still within 1% of its opening cash. I felt the shortage of dates before the shortage of money.**

| SAVE A | OPENING CASH | EVENT NETS | CASH AFTER W5 | CASH CHANGE |
| --- | --- | --- | --- | --- |
| Ironclad Pro | $6,000,000 | −$70,166 | $5,947,575 | −$52,425 |
| WWE | $73,805,299 | +$325,144 | $69,542,238 | −$4,263,061 |
| NJPW | $36,506,399 | −$347,481 | $38,068,746 | +$1,562,347 |

### Where the cash comes from

Ironclad began with $51,631 weekly media income and $55,414 sponsor income against $36,370 payroll and $67,190 fixed overhead. The $3,485 surplus made a week off attractive. Business also reported no signed broadcaster. Distinguish the inherited income from a negotiable deal and show their respective renewal risks. WWE and NJPW illustrate why event results alone say little about solvency.

### There is a harder game underneath

In one fresh run of the supplied 13-week finance regression, an Independent starting at $450,000 ended at $684,342 under the baseline, $268,342 with larger wages, −$119,658 with oversized venues and $683,878 with weaker PPV sales. Those are controlled inputs, separate from the saves. Give players a low-reserve start that makes those trade-offs visible in month one.

### How progression works in code

Weekly health uses a four-week ledger window. Annual standing blends fan, business, talent and prestige evidence. Prestige moves 18% toward a better score and 4% toward a worse one. A healthy manager who achieves a board target with confidence of at least 64 can qualify for an eligible higher-tier vacancy early in year two. AI dormancy requires exhausted cash, 24 crisis weeks, 12 understaffed weeks and fewer than six wrestlers. This rule spares human offices.

### What could sustain a second save

A three-place dojo, recurring rivalries, changing careers, championship histories and shared shows provide long goals. I saw Cody Rhodes leave Crown after week 4 and payroll drop to $13,750. Crown had 15 of 47 achievements by week 7. I did not experience a graduation, joint show or annual career move. I would trade some reward screens for a season review showing who I made into a draw.

### Expose existing difficulty first

Using the same calculation, Vanguard opened at −$9,380 per week, Titan at −$31,593 and Crown Federation at −$46,412. Label the risks and the route to a better job. Then try a six-show rescue with a tight reserve, an unhappy champion and a TV renewal at stake.

_Measured, code and a focused test   /   business.png, week7.png, shows.csv, save-a-business.csv and results.log_

**Source references**

- [`src/db/weekly-finance-health.ts lines 3-32`](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/blob/2b41bcb83faa3a1a7d9d8c6b9f3f6c642d8f6a43/src/db/weekly-finance-health.ts#L3-L32)
- [`src/domain/annual-promotion-standing.ts lines 26-61`](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/blob/2b41bcb83faa3a1a7d9d8c6b9f3f6c642d8f6a43/src/domain/annual-promotion-standing.ts#L26-L61)
- [`src/db/living-world-promotions.ts lines 60-82`](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/blob/2b41bcb83faa3a1a7d9d8c6b9f3f6c642d8f6a43/src/db/living-world-promotions.ts#L60-L82)
- [`src/db/voluntary-career-moves.ts lines 8-29`](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/blob/2b41bcb83faa3a1a7d9d8c6b9f3f6c642d8f6a43/src/db/voluntary-career-moves.ts#L8-L29)
- [`src/db/developmental-dojo.ts lines 7-26`](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/blob/2b41bcb83faa3a1a7d9d8c6b9f3f6c642d8f6a43/src/db/developmental-dojo.ts#L7-L26)
- [`tests/show-economics-postgres.test.ts lines 244-365`](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/blob/2b41bcb83faa3a1a7d9d8c6b9f3f6c642d8f6a43/tests/show-economics-postgres.test.ts#L244-L365)

---

## 16. The lock held. Recovery needs work.

**The league protected Crown’s draft and respected a disputed week. Recovering from a rejected action should take one clear step.**

![15   /   Both managers signed off. I advanced the week manually.](PPW-Evidence/screen/darkOK.png)

*15   /   Both managers signed off. I advanced the week manually.*

### A useful refusal

With neither show booked, week 4 stayed open and manual advance returned HTTP 409. Both managers had to agree to each promotion taking the week off, four confirmations in all. I reached 2 of 2 ready and advanced. In Save B an Atlas request for Crown’s draft failed with HTTP 400.

### A less useful refusal

I kept the Tanaka form open while the second manager joined and bid. Ironclad hit the stale warning twice. Reloading and resubmitting the same terms worked. The handler re-renders after a stale response without refreshing the view. Preserve the draft, fetch current terms and show changes before confirmation.

I would keep consent explicit and let each manager review both requests together. I did not test automatic scheduling or perform a security audit.

### Distinguishing a fixture failure from a release failure

Two bids for free agent Cody Rhodes returned HTTP 400 and a support message. No deal was stored. The likely cause was missing contract priorities, required in code and absent for all 48 fixture people. All 645 in Save A had them and bids worked there. A separate rejection came from my invalid match intent. The corrected card succeeded.

### What passed

The web release build passed. I ran 69 selected tests across 22 files, with zero failures or skips. They covered retry and rollback, competition, contracts, finances, consent, AI logic and relationships. I saw four expected anonymous session refusals and two rate-limit responses during rapid profiling. No browser crashes or provider requests were recorded.

### Why integrity looked sound

World commands lock the World row and check prior request receipts before rejecting old revisions. That supports retries and protects the deadline. Measure contention with several real managers submitting just before lock. Zero overlapping queries on a single client here does not establish concurrent capacity.

_Measured   /   halted, darkOK, stale, offerfail, test-selection.txt and the two request CSVs_

**Source references**

- [`src/db/world-commands.ts lines 40-90`](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/blob/2b41bcb83faa3a1a7d9d8c6b9f3f6c642d8f6a43/src/db/world-commands.ts#L40-L90)
- [`src/ui/roster-market.ts lines 148-170`](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/blob/2b41bcb83faa3a1a7d9d8c6b9f3f6c642d8f6a43/src/ui/roster-market.ts#L148-L170)
- [`src/ui/world-home.ts lines 376-412`](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/blob/2b41bcb83faa3a1a7d9d8c6b9f3f6c642d8f6a43/src/ui/world-home.ts#L376-L412)
- [`src/db/shared-dark-week.ts lines 106-128`](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/blob/2b41bcb83faa3a1a7d9d8c6b9f3f6c642d8f6a43/src/db/shared-dark-week.ts#L106-L128)
- [`src/db/manual-contract-offers.ts lines 26-33`](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/blob/2b41bcb83faa3a1a7d9d8c6b9f3f6c642d8f6a43/src/db/manual-contract-offers.ts#L26-L33)
- [`src/domain/contract-economics.ts lines 46-50`](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/blob/2b41bcb83faa3a1a7d9d8c6b9f3f6c642d8f6a43/src/domain/contract-economics.ts#L46-L50)

---

## 17. The expensive operation is closing a week

**The 13-company save averaged 1,221 SQL calls and 3.16 seconds of handler time per advance. Both varied considerably with the calendar.**

| WEEK | STAGES | SQL CALLS | ROWS BACK | CHANGED¹ | SQL JSON¹ | TIME² |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | 5 | 1,554 | 7,019 | 2,020 | 1.93 MB | 3.67 s |
| 2 | 3 | 646 | 4,325 | 1,081 | 1.20 MB | 1.85 s |
| 3 | 5 | 1,440 | 7,430 | 1,879 | 2.02 MB | 3.95 s |
| 4 | 3 | 681 | 4,558 | 1,057 | 1.30 MB | 2.26 s |
| 5 | 6 | 1,786 | 8,475 | 2,173 | 2.28 MB | 4.06 s |

| SIGNED READ | CALLS | ROWS | HTTP BYTES | MEDIAN | OBSERVED RANGE |
| --- | --- | --- | --- | --- | --- |
| Session | 2 | 2 | 4,456 | 119 ms | 117–300 ms |
| Planner | 4 | 61 | 26,026 | 23 ms | 20–61 ms |
| Industry | 4 | 50 | 14,638 | 9 ms | 8–23 ms |
| Business | 4 | 37 | 22,187 | 53 ms | 51–89 ms |
| Contracts | 5 | 22 | 20,877 | 25 ms | 22–35 ms |
| Talent directory | 2 | 19 | 16,610 | 25 ms | 24–28 ms |
| Wrestler profile | 7 | 4 | 2,784 | 29 ms | 26–35 ms |

### Where I would profile first

The week 5 PostgreSQL window reported 1,808 calls and 547 ms total execution. The role query used about 97 ms and career movement 60 ms. Seven conflict checks returned 998 rows in 28 ms. Morale updated 623 rows in 22 ms. The session overview averaged about 13 ms of database execution across 38 calls in a separate sample. Trace planning, serialization and round trips before adding indexes.

### What the measurements leave out

The three sampled windows showed no shared-block reads or temporary writes, consistent with a warm cache. Statement counters include incidental work. The indexed finance test used just three statements and one returned row on 5,200 preloaded weeks. It tests one bounded rollover query path. It does not predict the entire World at that age.

_Measured   /   weekly-work, read-samples and postgres-windows CSVs. Node 24.22.3 and PostgreSQL 16.16._

**Source references**

- [`tests/fixtures/milestone8-local-host.ts lines 71-118`](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/blob/2b41bcb83faa3a1a7d9d8c6b9f3f6c642d8f6a43/tests/fixtures/milestone8-local-host.ts#L71-L118)
- [`src/web/ppw-host-api.ts lines 662-666`](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/blob/2b41bcb83faa3a1a7d9d8c6b9f3f6c642d8f6a43/src/web/ppw-host-api.ts#L662-L666)
- [`src/db/player-world-overview.ts lines 97-1049`](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/blob/2b41bcb83faa3a1a7d9d8c6b9f3f6c642d8f6a43/src/db/player-world-overview.ts#L97-L1049)
- [`src/db/living-world-career-settlement.ts lines 121-142`](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/blob/2b41bcb83faa3a1a7d9d8c6b9f3f6c642d8f6a43/src/db/living-world-career-settlement.ts#L121-L142)
- [`src/db/week-conflicts.ts lines 210-240`](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/blob/2b41bcb83faa3a1a7d9d8c6b9f3f6c642d8f6a43/src/db/week-conflicts.ts#L210-L240)
- [`src/db/living-world-morale.ts lines 116-126`](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/blob/2b41bcb83faa3a1a7d9d8c6b9f3f6c642d8f6a43/src/db/living-world-morale.ts#L116-L126)

---

## 18. What a league might cost to run

**The core game worked with no paid inference. The more immediate cost question is how many separate Worlds settle each day and how often managers reload rich screens.**

| 30-DAY SCENARIO | SQL CALLS | HANDLER TIME | SQL RESULT PROXY |
| --- | --- | --- | --- |
| 1 World, 1 advance a day | 36,642 | 94.8 seconds | 52.45 MB |
| 100 such Worlds | 3,664,200 | 2.63 hours | 5.25 GB |

### Reads, media and network distance

One set of the seven reads on page 17 used 28 SQL calls and 107,578 response bytes. Two managers doing that daily for 30 days add 1,680 calls and 6.45 MB before repeat visits, saves or polls. An extra 1 ms on every sequential SQL round trip would add up to about 1.22 seconds per typical advance. Keep compute near PostgreSQL, measure connection reuse and batch repeated checks where they share the same snapshot.

### Storage and assets

Weekly PostgreSQL log movement in three windows ranged from 2.11 to 2.69 MB. Database allocation grew by 0.57–2.15 MB in those windows. Early allocation is uneven, so I would measure retained bytes per season before setting a retention policy. The build was about 57 MiB. The entry JS and CSS total roughly 230 kB gzip, the card editor another 62 kB. Twelve broadcast intros account for 28.24 MB on disk. A page need not download them all.

### Provider budgets are separate

Code limits one Groq allowance to 40 requests and 160,000 tokens a day. The OpenAI preview allowance uses a £3 monthly reservation limit. Gemini settings permit $1–8 per month and up to 1,000 calls. There is separate incentive accounting. These policy values do not set an overall invoice ceiling. Keep verified, local match reports as the default and make any generated extras optional, cached and metered.

### What would establish a viable margin

Measure cost per active league-month from database compute and storage, backups, host duration and memory, delivery, support, content rights and any optional generation. Divide by paying leagues after fees and churn. No invoices, traffic mix, vendor plan or retention data were available.

**Commercial hypothesis.** Test one fixed season fee per private league with a free guest seat. The organizer can invite a rival without a second purchase. Compare actual renewals against the cost of supporting an active pair. Keep talent access and match outcomes independent of spending.

_Measured inputs, modeled totals   /   weekly-work.csv, postgres-windows.csv, read-samples.csv and build.log_

**Source references**

- [`src/db/groq-ai-director.ts lines 11-24`](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/blob/2b41bcb83faa3a1a7d9d8c6b9f3f6c642d8f6a43/src/db/groq-ai-director.ts#L11-L24)
- [`src/db/openai-editorial-preview.ts lines 15-33`](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/blob/2b41bcb83faa3a1a7d9d8c6b9f3f6c642d8f6a43/src/db/openai-editorial-preview.ts#L15-L33)
- [`src/db/openai-editorial-preview.ts lines 76-88`](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/blob/2b41bcb83faa3a1a7d9d8c6b9f3f6c642d8f6a43/src/db/openai-editorial-preview.ts#L76-L88)
- [`src/domain/gemini-editorial-policy.ts lines 11-23`](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/blob/2b41bcb83faa3a1a7d9d8c6b9f3f6c642d8f6a43/src/domain/gemini-editorial-policy.ts#L11-L23)
- [`src/db/openai-incentive-editorial.ts lines 53-69`](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/blob/2b41bcb83faa3a1a7d9d8c6b9f3f6c642d8f6a43/src/db/openai-incentive-editorial.ts#L53-L69)
- [`tests/weekly-finance-budget-postgres.test.ts lines 15-44`](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/blob/2b41bcb83faa3a1a7d9d8c6b9f3f6c642d8f6a43/tests/weekly-finance-budget-postgres.test.ts#L15-L44)

---

## 19. Who would choose PPW?

**The likeliest buyers are pairs of wrestling fans who already trade fantasy cards and would like their decisions to collide on a shared calendar.**

| PLAYER NEED | PPW AT THIS COMMIT | WHAT THE ALTERNATIVE DOES WELL |
| --- | --- | --- |
| A deep solo world | Multi-week stories, consent, markets, annual standing and job moves give a career structure. The starting screen hides meaningful budget differences and rivals repeat formulas. | TEW IX is the stronger choice for an enthusiast who wants a configurable universe, deep product and personnel management, and a large scenario and mod tradition. |
| A quick booking fix | Templates help, but planning, editing, saving and confirming compete with other tasks. The guided 12/16/22-minute card warned me about similar pacing and limited break room. | EWR 4.2 remains a demanding free benchmark for a compact roster, event, result and repeat loop. Its aging desktop interface has little of PPW’s match-night presentation. |
| Competition with a friend | Two accounts can work privately, bid for the same person and inspect published outcomes. Challenges compare certified shows. Shared shows exist in code. | A TEW multiplayer save or an EWR community challenge can provide rivalry. PPW’s clearest advantage is separate browser sessions and a shared deadline on a phone. |
| Owning a scenario | The game supports authored angles, outlines, tournaments and creating a prospect. I found no comparable end-user whole-world editor in this play path. | TEW’s editing options and the long history of custom EWR databases set a high expectation for choosing an era, altering rosters and restarting on different terms. |

### What feels unfinished and what I would cut

Give managers one weekly checklist for deadlines, promises and contract risks. Keep the private creative outline and add links to a future bout or stipulation. Collapse the reward catalogue until after the first result. Brick and Syble openly share the same decision rules. I chose Syble. Offer the voice as a preference in the weekly brief. I would pause additional currencies, cosmetics and AI writing until the weekly loop is easier to repeat.

### Commercial gate   /   Names and images

The Legends installer warns of unverified source-photo rights. The release verifier checks that the Bobby Heenan art is approved for a private hobby build, with photographer and licence unverified. Before public distribution, document clearance for names, likenesses, brands, photographs and media, or ship a rights-cleared fictional setting. Have counsel confirm the scope of rights.

_Positioning judgment and code   /   veteran, syble, more, skeleton, guided and the release asset checks_

**Source references**

- [`scripts/install-original-legends.mjs lines 79-84`](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/blob/2b41bcb83faa3a1a7d9d8c6b9f3f6c642d8f6a43/scripts/install-original-legends.mjs#L79-L84)
- [`scripts/verify-legend-release-bundle.mjs lines 79-88`](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/blob/2b41bcb83faa3a1a7d9d8c6b9f3f6c642d8f6a43/scripts/verify-legend-release-bundle.mjs#L79-L88)
- [`src/db/shared-supershow.ts lines 17-27`](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/blob/2b41bcb83faa3a1a7d9d8c6b9f3f6c642d8f6a43/src/db/shared-supershow.ts#L17-L27)
- [`src/db/kayfabe-points.ts lines 1-36`](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/blob/2b41bcb83faa3a1a7d9d8c6b9f3f6c642d8f6a43/src/db/kayfabe-points.ts#L1-L36)
- [`src/domain/kp-create-wrestler.ts lines 1-23`](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/blob/2b41bcb83faa3a1a7d9d8c6b9f3f6c642d8f6a43/src/domain/kp-create-wrestler.ts#L1-L23)
- [`src/domain/creative-outline.ts lines 1-18`](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/blob/2b41bcb83faa3a1a7d9d8c6b9f3f6c642d8f6a43/src/domain/creative-outline.ts#L1-L18)

---

## 20. What to fix before asking for money

**Clear the content rights first or use a fictional pack. Then prioritize trust in weekly decisions. These are design recommendations. No changes were implemented.**

| RANK   /   CHANGE | PLAYER IMPACT AND ACCEPTANCE CHECK | IMPACT | BUILD | RUN |
| --- | --- | --- | --- | --- |
| 01   Keep production choices | Verify every level on create, edit, reload and settlement. Require an explanation for any repricing. | High | Low | Low |
| 02   Recover stale actions | Refresh the relevant view, preserve the bid, highlight changed terms and confirm once. A retry must create exactly one offer. | High | Med | Low |
| 03   Price short delivery | Preview broadcaster and market consequences. In a matched short run, chronic underdelivery should lose renewal value while valid short specials remain viable. | High | Med | Low |
| 04   Honor event identity | Require the advertised attraction, reserve talent and respect named nights. Rebill an impossible card and explain why. | High | Med | Low |
| 05   Simplify each week | Put decisions and a return link in one inbox. Allow one review of both dark-week requests per manager. Preserve separate consent. Fix clipping at all three widths. | High | Med | Low |
| 06   Make results precise | Use the verified winner and loser in every finish. Show who changed their mind or gained trust. Hide duplicate recaps by default. | High | Low | Low |
| 07   Link creative promises | Add structured rematch clauses and alternatives to a veto. Surface prior commitments directly in the editor. | High | High | Med |
| 08   Offer distinct careers | Show weekly margins on the picker. Add a low-cash rescue and a title scene with different board pressures. | High | Med | Low |
| 09   Reduce repeated reads | Trace weekly stages, resolve repeated eligibility checks in batches and budget calls per active company. Recheck identical results and privacy. | Med | Med | Lower |
| 10   Defer extra services | Consolidate cosmetics and adviser preferences. Avoid a paid call on the critical path. Keep locally written results available in every mode. | Med | Low | Lower |

### My release decision

After the first six changes, try a private four-week pilot with 10 independent pairs and cleared content. Proposed gates are 8 pairs completing week one unaided, 6 still active in week four, no lost decisions, and a positive contribution at a price players actually accept. Test real mobile Safari and missed deadlines. If pairs stop booking, fix the reason before expanding the feature list.

_The pilot size and thresholds are proposed targets. Market demand remains unmeasured._
