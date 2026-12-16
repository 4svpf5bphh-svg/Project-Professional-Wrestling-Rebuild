# PPW MPR11 — Independent Scorecard & Methodology

**Source Commit Reviewed:** `392384c8ea92b853f0f0a303596dadc52faccbf1` (`artwork/mpr11-final-roster-and-portraits`)

---

## Scoring Methodology

Scores reflect **delivered player experience**, not mere feature existence in code. A mechanic that exists in the database but is hard to discover, tedious to operate on a 390 px screen, or produces flat fallback text is penalized accordingly.

Per review instructions, the **weighted overall score** gives the greatest weight to the five pillars that determine whether two friends will keep playing PPW for months:
- **Core Enjoyment & Retention Pillars (50% total weight):** Overall fun (14%), Booking freedom (12%), Competitive multiplayer (10%), Living world immersion (7%), Long-term replayability (7%).
- **Core Execution Pillars (35% total weight):** Match & show results (6%), Mobile usability (6%), Visual presentation (5%), First-time player experience (5%), Business management (5%), Wrestling authenticity (4%), AI opponents (4%).
- **Supporting Pillars (15% total weight):** Wrestler personalities (3%), Right Hand assistants (3%), Media & entertainment (3%), Technical reliability (3%), Overall completeness (3%).

**Confidence Scale:**
- **High:** Directly observed across live two-manager playtest (Prep 1–2 + Weeks 1–6 into Week 7) and verified in code + rendered screenshots.
- **Medium:** Observed in live playtest across 6 competitive weeks plus code inspection, but long-horizon behaviour (12–52 weeks) or specific sub-flows (e.g., live paid AI editorial vs deterministic fallback) were evaluated via existing fixtures/evidence rather than live paid API calls.
- **Low / Flagged:** Cannot be independently verified under read-only offline/emulated constraints (explicitly flagged below).

---

## Category Scorecard (Out of 10)

| # | Category | Score | Weight | Weighted | Confidence | Key Rationale |
| :-: | --- | :-: | :-: | :-: | :-: | --- |
| 1 | **Overall fun** | **7.8** | 14% | 1.09 | High | Genuinely addictive weekly loop: booking, secret bidding, spoiler-free Ringside reveals, and living-world fallout create real excitement. Held back slightly by onboarding friction and dry fallback copy. |
| 2 | **First-time player experience** | **6.1** | 5% | 0.31 | High | Crisp visual polish, but 6 sequential setup gates, opaque `"64+ confidence"` jargon, missing Prep Staff CTA, blind Favour picks, `"NO SHOW SCHEDULED"` misnomer, and broken Talent Market default sort hurt the first 20 minutes. |
| 3 | **Wrestling authenticity** | **7.4** | 4% | 0.30 | High | Deep grasp of booking psychology, stipulations, creative control, dates-based contracts, and TV slot expectations. Docked for hash-derived alignments (`HEEL` + `Fan Favourite` Mayu Iwatani; 11-heel starting skew) and Vince McMahon listed as WWE/NXT owner in 2026. |
| 4 | **Booking freedom** | **8.0** | 12% | 0.96 | High | 9 match formats, 16 stipulations, 17 segment types, match psychology, interference, managers, programmes, titles, turns, gimmick consent, and clean 3-step mobile UI. Docked for blocking interference on Ladder/TLC/Tables/FCA/No-Contest matches and limiting psychology to Singles/Tag/3-Way. |
| 5 | **Match and show results** | **7.7** | 6% | 0.46 | Medium* | Spoiler-free segment-by-segment reveal, portraits, quarter-star ratings, angle thermometers, and confirmed fallout are terrific. Fallback prose is repetitive and terse; live AI provider samples (`mpr5b-playground-samples.test.ts`) are much stronger (*live provider not called). |
| 6 | **Wrestler personalities** | **6.8** | 3% | 0.20 | Medium | Rich backstage systems (drives, creative consent, promises, curveballs, 40+ named voice profiles), but core mechanical personalities/traits are FNV-1a hashed from `personId` rather than authored to match real wrestlers, and non-named wrestlers feel generic in fallback mode. |
| 7 | **Living world immersion** | **8.1** | 7% | 0.57 | High | GrappleGrid TV scolding short episodes, Adam Cole organically chasing a lost title, NJPW breaking up a tag team on-air, career ageing/retirements, and 13 active promotions make the world genuinely breathe between shows. |
| 8 | **AI opponents** | **7.6** | 4% | 0.30 | Medium | All 11 AI promotions certified credible weekly cards across Weeks 1–6 (WWE 81.7 avg crowd, AEW 80.6, STARDOM 74.7, ROH 80.7, NJPW 73.6) with distinct identities (`WORKRATE`/`SPECTACLE`/`STAR_POWER`/`STORYTELLING`). Minor soft spots: CMLL's 2–3 match cards, NXT's thin 10-woman division & 61.2 crowd avg. |
| 9 | **Competitive multiplayer** | **8.2** | 10% | 0.82 | High | Standout design: sealed head-to-head broadcaster/staff/talent auctions, Week 7 losing-founder TV recovery preventing death spirals, Ratings War, and bilateral Talent Sharing / Invited Invasions / Shared Supershows. Needs stronger human-rival prominence on World Hub. |
| 10 | **Business management** | **8.1** | 5% | 0.41 | High | Contract Desk cost transparency (`Maximum remaining contract costs` vs `Cash after maximum costs`), Business Office KPI grid, satirical broadcasters with delivery mandates, venue sizing, and dates-based budgets make commercial decisions genuinely consequential and clear. |
| 11 | **Right Hand assistants** | **6.4** | 3% | 0.19 | Medium* | Brick & Syble have stellar portraits, bios, and onboarding parity, plus real week-to-week continuity memory (Syble tracking Kaito Kiyomiya's expiring deal). However, fallback weekly briefings repeat verbatim week after week and flatten their personalities (*live AI editorial not called). |
| 12 | **Media and entertainment** | **6.9** | 3% | 0.21 | Medium* | PPW Wire Match/Angle of the Week and Promoter Statements are fun and grounded; Hot Tag has 59 hilarious wrestling-fan handles. Docked for 20,000+ px scroll length by Week 6, repetitive Dirt Sheet commentator templates, and minor grammar bugs (`"a attack"`). |
| 13 | **Mobile usability** | **7.4** | 6% | 0.44 | Medium* | 0 px horizontal overflow across all 51 screens at 320/390/430 px, thumb-friendly bottom pill nav, and excellent 3-step Booking sheet. Docked for 20k+ px Media scroll, undersized `27–32 px` touch targets on Media/Championships/Calendar, and Backstage dropping the global top bar (*emulated Chrome only; physical iPhone Safari unverified). |
| 14 | **Visual presentation** | **8.4** | 5% | 0.42 | High | Genuinely looks like a finished indie/commercial mobile game. Arena Pulse typography, Management Hub line-art cards, bespoke Contract Desk & belt art, and crisp Wrestler Dossiers shine. Minor polish: white-background portrait cutouts on dark cards (e.g., Kairi Sane) and identical gold button styling on `"MAKE IT YOURS"`. |
| 15 | **Long-term replayability** | **7.6** | 7% | 0.53 | Low–Med* | Strong multi-year scaffolding (130-card Legends Vault, Hall of Fame, Annual Awards, ageing/retirement/alumni staff succession, Developmental Dojo, 5-seat late join, annual PPV planners). Projected beyond Week 7; 12–52 week human fatigue is estimated rather than playtested live. |
| 16 | **Technical reliability** | **8.7** | 3% | 0.26 | High | Zero uncaught JS errors, zero broken visible images, zero layout overflows, strict CSRF/session/403 non-operator enforcement, clean migration replay, and rock-solid transactional World Lock publication across 8 simulated weeks. |
| 17 | **Overall completeness** | **8.2** | 3% | 0.25 | High | Astonishing breadth of complete, wired-up playable features (not scaffolding) for a friends-only private beta. |
| — | **WEIGHTED OVERALL SCORE** | **7.5 / 10** | **100%** | **7.55** | **Medium–High** | **Ready for private beta immediately after 6 focused P1 UX/copy fixes.** |

---

## Low-Confidence / Explicitly Flagged Categories

The following dimensions could **not** be fully verified in an offline, read-only, emulated Linux review environment and should be validated by the owner during Week 1 of private beta:
1. **Live AI Editorial Quality (impacts Results, Right Hand, Media, Backstage):** Per scope rules, zero paid AI API calls were made. Fallback copy was observed live; live AI quality was assessed only from checked-in prompt/validator code and owner playground samples in `tests/mpr5b-playground-samples.test.ts`.
2. **Physical iPhone Safari / PWA Standalone Shell (impacts Mobile Usability):** Verified via headless Chromium mobile emulation (`320×844`, `390×844`, `430×844` with `isMobile: true, hasTouch: true`). Real iOS Safari safe-area insets, dynamic address bar resizing, keyboard-over-modal scrolling, and `.mp4` broadcast intro autoplay behaviour on physical iPhones were not directly tested.
3. **12-Week to 1-Year Human Retention & Late-Game Pacing (impacts Long-Term Replayability):** Live playtest covered 2 Preparation weeks + 6 Competitive weeks (into Week 7). Retention projections for Weeks 12 and 52 are reasoned design projections informed by code inspection, not measured player telemetry.
4. **38 Private Owner Portraits:** Intentionally absent from the public checkout (supplied via the separate private importer) and therefore not visually inspected on-screen here (their absence was NOT treated as a defect).
