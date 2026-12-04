# D1 gameplay and player-experience verification

## D01 weekly Staff Meeting

The signed two-manager fixture uses an active contract discussion, employed specialists and vacant departments. The meeting groups the private conversation and evidence, preserves the matching next actions and keeps financial guidance in the agenda. The second manager sees their own workspace and is denied reads and consultation for the first manager.

- Staff Meeting with the open contract case at [320 px](staff-meeting-320.webp), [390 px](staff-meeting-390.webp), [430 px](staff-meeting-430.webp) and [1280 px](staff-meeting-1280.webp). Inspected rendered Chromium captures using 47 px top and 34 px bottom insets on mobile. The signed test verifies all five tabs fit with controls at least 44 px high and no horizontal overflow. The captures show the compact masthead, selected tab, role attribution and navigation dock.
- `npm run typecheck` and the release build with approved Legends/championship media checks passed. After the signed 320 px check exposed clipped labels, moved the Staff Office grid into the shared cascade and reran the signed test on a fresh Vite build.
- `tsx --test tests/staff-meeting-brief.test.ts tests/staff-meeting-voice.test.ts tests/staff-consultation.test.ts tests/staff-context-advice.test.ts` passed all 26.
- `tsx --test tests/staff-workspace-postgres.test.ts tests/staff-office-postgres.test.ts tests/gorilla-position-postgres.test.ts tests/backstage-staff-disagreement-postgres.test.ts` passed all five on disposable schema 0217. Existing payroll, exact buyout, delegation, privacy and query-budget assertions passed.
- Focused Chromium across Staff Office, themes, meeting voices, Gorilla, Backstage story and commitment recovery passed all 16 after updating the tab-count assertion from three to five. The consultation test verifies pending, unavailable, explicit retry, ready notes in the relevant brief, and reuse on tab return without another request.
- `playwright test --config playwright.milestone8.config.ts milestone17-iphone-refinement.spec.ts --grep 'signed Staff Meeting'` passed. The signed journey confirmed one Office read, no reading side effects when expanding or changing panes, one optional consultation request, and denied cross-promotion reads. Provider calls were disabled. No D01 migration. Next migration 0218. Exact integrated CI and owner device review remain pending.

## D06 locked Legend privacy

- Signed locked entry after crossing the hidden threshold at [320 px](legends-locked-320.webp), [390 px](legends-locked-390.webp), [430 px](legends-locked-430.webp) and [1280 px](legends-locked-1280.webp). Inspected each rendered capture for the shrouded name, static clue, layout and absence of progress or arrival metadata. The narrow capture is scrolled to the locked card.
- Typecheck, Vite build, nine domain and six disposable PostgreSQL checks passed. Both managers received identical locked data across threshold crossing. The verified debut still joins the signed talent market and reveals independently to each manager. Existing AI opportunity and sealed recruitment assertions passed.
- Signed Chromium before/after the hidden threshold passed with identical API payload, then certified debut and acknowledged reveal. The fixture captured four widths without horizontal overflow and sent zero provider requests.
- All 129 unlocked catalogue paths and eight recorded tier cases passed. The first video run lacked Playwright's expected ffmpeg executable. The recorded rerun used the system ffmpeg. The catalogue search preserves pagination, one read, the correct clue and no locked DOM identifier. Nine other Vault, login or Achievements cases passed during the subsequent focus run.
- No migration. Next migration 0218. One fewer SQL read per Vault open. No change to spending, disclosure cadence or entitlement rules. Exact integrated CI awaits the final D1 candidate.
