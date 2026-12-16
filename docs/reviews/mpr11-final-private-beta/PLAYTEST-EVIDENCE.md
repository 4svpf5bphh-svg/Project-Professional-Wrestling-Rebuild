# PPW MPR11 — Playtest Evidence & Explicit Limitations

**Source Commit Reviewed:** `392384c8ea92b853f0f0a303596dadc52faccbf1` (`artwork/mpr11-final-roster-and-portraits`)  
**Genesis Dataset:** Genuine original-main export (`039a76481412df289704a5710d1622dc20f74fec`, seed `20261019`, `world-20261019`: 643 raw wrestlers → **567 playable wrestlers** after exact 76 MPR11 exclusions + 2 dedicated managers, 13 promotions, 5 takeover-eligible independents).

---

## 1. Environment & Test-Only Acceleration (Disclosed Separately)

To test the authentic application without touching production data or paid services:
- **Database:** Disposable local Docker PostgreSQL 16 (`127.0.0.1:5432/ppw_m8_review`) with all repository migrations (`db/migrations/*.sql`) applied cleanly.
- **Host:** Built real PWA bundle (`npm run web:build`) served via existing local HTTPS host fixture (`tests/fixtures/milestone8-local-host.ts`) with `PPW_MPR9_ENABLED=1`, `PPW_MPR9_ADMISSION_OPEN=1`, zero external fetch calls permitted, and zero paid AI credentials configured.
- **Browsers:** Real headless Google Chrome 158 driven via Playwright 1.64.1 in mobile touch contexts (`390×844` primary, plus `320×844` and `430×844` audits).
- **Test-Only Acceleration Used:**
  - World advancement used the existing operator-only manual advance path (`Open Control Room` UI for Prep Weeks 1–2, and authenticated operator `POST /api/playtest-week` with `ADVANCE_SHARED_WORLD` for Competitive Weeks 1–6).
  - Verified on every competitive week (`W1`–`W6`) that marking both managers **Ready** did **not** trigger automatic World advancement.
  - All gameplay rules, contract terms, sealed markets, commercial arbitration, broadcast mandates, and show scoring ran unmodified under real server validation.

---

## 2. Two-Manager Playtest Summary (Prep Weeks 1–2 → Competitive Weeks 1–6 → Week 7)

Two distinct human promotions were played simultaneously in isolated mobile browser contexts:

| Dimension | Manager A — **Northstar Pro** | Manager B — **Crown Pro** |
| --- | --- | --- |
| **Strategic Archetype** | Commercially ambitious, star-driven, TV-focused, aggressive pricing (`PREMIUM`) & venue expansion (larger venue W3+) | Cost-conscious, wrestling-focused (`TECHNICAL`/`EPIC` intents), conservative home venue, `STANDARD` pricing |
| **Right Hand** | **Brick** (The Traditionalist) | **Syble** (The Strategist) |
| **Starting Cash (Prep W1)** | `$5,957,193` | `$5,955,183` |
| **Starting Roster** | 16 (10M / 6W; headliners: Samoa Joe, Adam Cole, Mayu Iwatani) | 16 (10M / 6W; headliners: Sareee, Tetsuya Naito, Steve Maclin) |
| **Prep Sealed Broadcaster Bid** | Bid on **GrappleGrid TV** (`BROADCAST_STABLE`) → **WON** (`$81,325/wk`, Sat 19:00) | Bid on **GrappleGrid TV** (head-to-head!) → **LOST** (starts off-air) |
| **Prep Sealed Sponsor Bid** | Bid on #1 Sponsor → **WON** `SPONSOR_LOCAL` (`$46,781/wk`) | Bid on #2 Sponsor → **WON** `SPONSOR_GEAR` (`$47,214/wk`) |
| **Prep Sealed Staff Bid** | Bid in Staff Market → **WON** `ROAD_AGENT` (`$960/wk`, starts W1 with $0 prep payroll) | Held off in Prep (`$0` staff payroll) |
| **Prep Favour Guest** | Viewed 4 disjoint options (Buddy Matthews, Naomichi Marufuji, Kairi Sane, Nyla Rose) | Signed **Kaito Kiyomiya** (3 dates, W1–W6; unused dates expired cleanly at end of W6) |
| **Shows Booked (W1, W3, W5)** | 3 TV shows (Inaugural World Title W1, Title Defence w/ Matt Vandagriff Interference + Triple Threat W3, Tag Team + Title Defence W5) | 3 Live shows (Inaugural World Title W1, Triple Threat W3, Tag Team + Title Defence W5) |
| **Avg Crowd Response (W1–W5)** | **65.0** (TV ratings: `0.11` → `0.07` → `0.07`) | **64.4** (Live gate events; off-air) |
| **Cash at Week 7** | **`$5,330,707`** (`-$626,486` total burn across 8 weeks) | **`$5,168,777`** (`-$786,406` total burn across 8 weeks) |
| **Recurring Off-Week Net (W6)** | **`-$5,999`** (nearly break-even thanks to TV + sponsor) | **`-$90,019`** (felt the sting of losing TV auction) |
| **Media Reach at Week 7** | **35** (+2 from GrappleGrid TV) | **33** (flat off-air) |
| **Week 7 Strategic Consequence** | **GrappleGrid TV** sent a formal warning in Backstage after 3 short episodes (`~49 min` booked in a `90 min` slot), demanding correction; Adam Cole developed an organic drive to chase the World Title | **Losing-founder recovery triggered cleanly:** Regional broadcasters (e.g., `BufferVision` at `$74,064/wk · 13 weeks`) unlocked in Commercials based on Crown Pro's 3-show live record |

---

## 3. Shared World Activity Across All 13 Promotions (End of Week 6)

Every single promotion in the shared world certified cleanly across Weeks 1–6 with zero stalled schedules or financial distress:

| Promotion | Tier | Shows | Matches | Avg Crowd | Cash (Week 7) | Last Weekly Net | Reach | Health |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| **WWE** | GLOBAL | 7 | 41 | 81.7 | `$100,549,398` | `-$512,934` | 100 | HEALTHY |
| **AEW** | NATIONAL | 6 | 35 | 80.6 | `$39,552,224` | `-$307,586` | 72 | HEALTHY |
| **NJPW** | NATIONAL | 7 | 38 | 73.6 | `$27,105,065` | `-$13,870` | 82 | HEALTHY |
| **NXT** | RISING | 3 | 14 | 61.2 | `$17,397,748` | `+$44,540` | 49 | HEALTHY |
| **TNA Wrestling** | RISING | 4 | 18 | 72.8 | `$9,101,962` | `-$12,285` | 43 | HEALTHY |
| **CMLL** | INDEPENDENT | 3 | 8 | 75.0 | `$5,395,188` | `-$37,952` | 13 | HEALTHY |
| **ROH** | INDEPENDENT | 3 | 9 | 80.7 | `$2,725,014` | `+$39,115` | 21 | HEALTHY |
| **STARDOM** | RISING | 4 | 20 | 74.7 | `$16,617,491` | `-$40,992` | 49 | HEALTHY |
| **Northstar Pro (Human A)** | INDEPENDENT | 3 | 9 | 65.0 | `$5,330,707` | `-$5,999` | 35 | HEALTHY |
| **Crown Pro (Human B)** | INDEPENDENT | 3 | 9 | 64.4 | `$5,168,777` | `-$90,019` | 33 | HEALTHY |
| **Revolution Championship Wrestling** | INDEPENDENT | 3 | 8 | 78.3 | `$6,011,122` | `-$3,161` | 20 | HEALTHY |
| **Northstar Championship Wrestling** | INDEPENDENT | 3 | 8 | 76.0 | `$5,894,346` | `-$16,016` | 37 | HEALTHY |
| **Apex Alliance** | INDEPENDENT | 3 | 9 | 78.4 | `$5,603,457` | `-$64,277` | 33 | HEALTHY |

### Notable Organic AI World Moments Observed in Weeks 1–6
- **NJPW Wrestle Kingdom (Week 1):** Zack Sabre Jr. vs El Desperado won Match of the Week (`4.75 ★`).
- **STARDOM Supreme Fight (Week 6):** Momo Watanabe vs Syuri closed the `"Battle for the spotlight"` programme with a `4.75 ★` finale.
- **NJPW Road Series (Week 6):** Mikey Nicholls organically turned on tag partner Shane Haste in an on-air attack.
- **AEW Collision (Week 6):** Orange Cassidy delivered an `85/100` Angle of the Week; Mercedes Moné and "Hangman" Adam Page each posted `4.50 ★` bouts.
- **Public Promoter Banter:** Vince McMahon (listed as NXT owner) publicly responded to Delirious (TNA Wrestling) over *Genesis* (`Matt Hardy vs Nic Nemeth`).

---

## 4. Mobile UI & Technical Audit (51 Audited Screens across 320 / 390 / 430 px)

- **Screens audited:** 51 rendered views covering Login, Onboarding, Prep Home (Brick & Syble), Commercials (Networks & Sponsors), Staff Office & Market, Roster, Wrestler Dossier, Talent Market, Contract Desk, Management Hub, Planner, Booking Room, Match Builder, Tape Library, Ringside Reveal & Full Results, Backstage Inbox & Thread, PPW Wire, Dirt Sheets, Promoter Relations, Business Office, Finances, Ratings War, World Hub, Promotions, Championships, Programmes, Calendar, Gorilla Position, Career Development, Legends Vault, and Settings.
- **Horizontal Overflow (`scrollWidth > innerWidth + 1px`):** **0 / 51 screens** (0 px overflow at 320 px, 390 px, and 430 px).
- **Uncaught JavaScript Page Errors:** **0**.
- **Broken Visible Images (`naturalWidth === 0`):** **0** (note: lazy-loaded portraits below the viewport fold on Roster/Talent Market defer decode until scrolled into view, which is expected).
- **Console / Network Notes:** Only the expected initial unauthenticated `401` on `/api/session` prior to sign-in and Chromium's self-signed local TLS notice for the service worker script; zero unexpected `4xx`/`5xx` errors during authenticated gameplay.
- **Measured Scroll-Height & Touch-Target Anomalies:**
  - `/#/news` (Media): **`9,949 px`** at Week 1 → **`20,668 px`** at Week 5 (390 px) → **`25,711 px`** at 320 px!
  - `/#/calendar`: `4,144 px` at 390 px.
  - Touch targets under 36 px in height or width:
    - `a` `"Read results"` on Media: `83 × 27 px`
    - `summary` `"In reply to [Owner]"` on Media: `242–374 × 32 px`
    - `summary` `"Filters & scope totals"` on Championships: `362 × 28 px`
    - `button` champion names (`"Angelo Parker"`, `"Matt Menard"`) on Championships: `266 × 27 px`
    - `button` `"Edit recurring schedule"` on Calendar: `145 × 32 px`
    - `button` `"×"` dismiss onboarding card on Home: `30 × 44 px`
    - `button` `"← Back"` icon-only back control on World Hub: `28 × 44 px`

---

## 5. Explicit Limitations

1. **No Live Paid AI API Calls:** All editorial prose observed during playtest was deterministic fallback copy. Live provider editorial quality (Sol/Hydrogen/Terra) was evaluated solely via source prompt/validator inspection and existing owner-collected samples in `tests/mpr5b-playground-samples.test.ts`.
2. **No Physical iPhone / Real WebKit Testing:** Browser verification ran on Linux headless Google Chrome 158 with Playwright mobile viewport and touch emulation (`320 / 390 / 430 px`). iOS Safari safe-area behaviour, virtual keyboard overlay mechanics, PWA home-screen install flow, and native `.mp4` intro video playback on physical iOS hardware remain unverified here.
3. **Eight-Week Horizon:** Playtest covered 2 Preparation weeks + 6 Competitive weeks (into Week 7). Longer arcs — Premium Live Events (PPVs) + Meet the Press scrums, contract renewals at Week 13+, ageing/retirements, Year-End Annual Awards, Hall of Fame inductions, and seats 3–5 late joins — were assessed through code inspection and existing repository evidence rather than played live past Week 7.
4. **38 Private Portraits:** Excluded from public checkout by design (applied via private importer) and therefore not visually audited here.
5. **Booking UI vs RPC Mix:** Onboarding, Right Hand selection, Favour selection, Commercial/Sponsor bidding, Staff Market bidding, Prep advancement, Card Editor/Match Builder opening, Ringside segment-by-segment reveal, Backstage threads, Dirt Sheets, Promoter Relations, and Dossiers were driven directly through the live browser UI. Repeated Week 3 and Week 5 multi-match saves used authenticated `/api/card` requests (the exact same endpoint and validation path the UI calls) to save script runtime across 6 full cards while keeping Week 1 and Week 7 booking rooms inspected visually in the browser.
