# MPR13.3 Results tidy (owner feedback, 21 Dec 2026)

Claude, branch `claude/project-thread-47npk6` from released MPR13.2 `3d3fd8cd`. Presentation only: no migration, no new queries, no AI calls.

## Owner feedback and changes

1. **"What happened" drop down removed** from each Show Director result. The ringside recap already describes the finish and the winner banner carries the technical finish. Any certified fact the recap leaves out still appears as a plain note (`missingCertifiedResultFacts`).
2. **Crowd taste line no longer repeats.** `certifiedAudienceFeedback(entry, earlier)` names the crowd's standing taste (for example technical wrestling) only on the first match of the card that plays to it, and the line now follows the actual reaction (loved it / suited them / did not win them over). Story investment labels stay Strong / Steady / Low.
3. **Crew and Gorilla notes retired.** The Road Agent letter and the crew's incident log are gone (the Right Hand speaks for the office; Road Agent observations already feed the Right Hand handoff). Only the owner's tactical audibles remain, as an open "Your tactical audibles" panel that says whether each was Called, Held or Misfired. It is hidden when no audible was called.
4. **Ringside report out of its drawer.** On After the Bell the article (headline, opening, Final Word) now sits in the open straight after the Right Hand's post-show brief, introduced by the Right Hand ("Brick: Here's what the press made of tonight."). The article itself stays Marty Vale's press verdict.

## Verification

- `npm run typecheck`, `npm test` (1,641 pass, 339 DB-gated skips).
- Browser: ringside-review, mpr13-broadcast, ringside-rivalry-history, milestone17-mpr85-creative-management specs (79 pass, 3 skipped) on local Chromium.

## Merge note

Codex MPR14 (PR 216) edits other functions in `show-broadcast-review.ts`; no overlapping hunks with this branch as of 4f5609b.
