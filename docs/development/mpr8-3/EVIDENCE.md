# MPR8.3 development evidence

Commission 0d91d6c0 on 24d8ee51. Preserve the paired MPR8.2 quarter in [prior evidence](../mpr8-2/EVIDENCE.md). Local PostgreSQL 16, migrations through 0239, Node 24.22.3. Only fixtures, no provider spend. Resolve the latest commit with git ls-remote origin refs/heads/multiplayer-readiness/mpr8-3-living-careers. Use the matching CI runs on that revision for final acceptance.

## Issue 194

The W45 article had eight unchanged fields, one cleaned and two replaced. The raw draft is unknown. Reproduction uses synthetic six-slot fixtures in the production Sol generator, mocked chat completions, allowance SQL and live diagnostic tracker. Week/card labels already had a scrubber. A remaining numeric score rejected the entire single paragraph. Preview card origins alone also obscured partial fallback.

> Week 45, Card 6: Omega made patience look like a dare. MJF won over the crowd by refusing to hurry. Crowd score: 84/100.

Before, AAAAAAAAAAAAAAI (14/0/1 unchanged/edited/replaced), starting “Kenny Omega vs MJF had 27 minutes to build towards the finish.” After, AAAAAAAAAAAAAAi (14/1/0).

> Omega made patience look like a dare. MJF won over the crowd by refusing to hurry.

Unlabelled copy 15/0/0. A separate private plans sentence ends in p. Numeric star judgments stay out of published prose like other numeric scores, without equating them with private plans. Wrong winner MJF beat Omega ends in F (14/0/1). Same input before and after used one mock call, 10,489 request bytes, four mock allowance statements. No retry, storage or route change. Added checks for invented signings, appearances and attributed match speech. Keep conservative replacement for unrecoverable contradictions.

Run node_modules/.bin/tsx --test tests/{living-editorial,mpr5b-creative-refinement,terra-editorial-recovery,ringside*,live-editorial-diagnostics}.test.ts with PPW_NEON_TEST_URL set to disposable loopback. 173 passed, zero skipped. npm run typecheck passed.
