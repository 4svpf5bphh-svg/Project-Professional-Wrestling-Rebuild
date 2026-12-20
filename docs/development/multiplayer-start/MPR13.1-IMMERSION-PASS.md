# MPR13.1 Immersion pass

Approved by the owner on 20 Dec 2026 after the immersion audit. This pass changes wording and presentation only. It adds no migration, changes no simulation results and makes no new AI calls.

## What changed
- **Player-facing vocabulary.** "Certified", "verified" and "recorded" are removed from screens, labels and advice. Where a word was needed, it became "aired", "show", "the results" or similar. Server code and data names are unchanged.
- **Naming.** Players now see **Rivalry** everywhere. Previously the same thing was called Programme, Storyline and Story. "Head Booker" leftovers now say Right Hand. Internal ids, routes and CSS classes keep `programme`.
- **Post-show brief.** Brick and Syble give the advice in their own voices, with 2–3 variants per card and no decimals, signals or "points of crowd response".
- **Hot Tag wrestler posts.** Each situation now has 6–12 lines, naming the opponent, the title or the show. Lines rotate by week per wrestler, so a regular winner can't repeat a post within the pool length; this is covered by a test. Signature catchphrases appear one week in three.
- **Hot Tag crowd reactions.** Situations that had one fixed line now have 3–5 variants: title change, injury, DQ, foreign object, run-in, hot and stale rivalries, turns, debuts and angles.
- **Wire.**
  - Headlines describe the match in words instead of "wins a 4.75-star bout". The star figure stays in the article body.
  - Story-desk headlines no longer print blueprint labels such as "opens The underdog", and verbs now agree with plural names.
  - The editorial prompts keep ratings out of headlines and out of nearly all fan posts, and ban decimal and spreadsheet jokes.
- **Ringside.**
  - The finish check now recognises "won by a sudden flash pin", so the result is no longer printed twice.
  - Prompts tell the writer to describe only what happened, never to explain what was absent, and never to write "via a finish".
- **Backstage requests.** The curveball terms are written in plain language, with the target kept in brackets (for example "62+ response"). Excused commitments say "They understand" instead of "No trust penalty".
- **Crowd Flow labels.** These are display only. HOT! now starts at 72 (was 70), and MASSIVE POP! and NUCLEAR HEAT! start at 90 (were 85). MEGA POP! stays at 97.

## Not changed
- Mechanics, scores, rewards, database and AI budgets.
- Admin and control-room copy.
