# MPR5B — Living Intelligence verification evidence

Released MPR5: c875d43d83bc03f2e8f21b869aebe8d73613c51b (tested candidate 82124a21f7395db318e6f962e494b5172f85a6e6).
Measured candidate: 9181debad60c9893773fe3a57e744a5704674b54.
Baseline run: https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/actions/runs/47688910001
Candidate run: https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/actions/runs/47703177858
Genesis run: https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/actions/runs/47703177780

## Actual matched disposable PostgreSQL measurements from existing test fixtures

| Workload | Queries baseline → candidate | Rows | SQL result bytes | HTTP body bytes | Changed rows |
|---|---:|---:|---:|---:|---:|
| Signed Results read | 5 → 5 | 9 → 9 | 3922 → 3922 | 3501 → 3501 | 0 → 0 |
| 600-person Backstage inbox | 5 → 5 | 101 → 101 | 20288 → 20288 | not measured | read-only |
| Contract Desk | 5 → 5 | 122 → 122 | 75520 → 75520 | not measured | read-only |
| 643-person six-view mobile session | 15 → 15 | 86 → 86 | 45270 → 45270 | not measured | read-only |
| Private creative advice mail | 1 → 1 | 2 → 2 | 3295 → 3545 | not measured | read-only |

Existing real PostgreSQL meter's encoded result sizes (not actual Neon wire transfer); no live DB access. Populated creative advice overhead 250 bytes total. Wall-clock timings on distinct shared runners not comparable. Additional populated certified story and cached report measurements added in following checkpoint; actual outputs pending.

## Gate evidence
- Unit 1468 passed; 283 skipped (PostgreSQL-gated); zero failed. WebKit 11 steps passed. Integrated 236 successful steps including signed browser journeys; 286/287 disposable PostgreSQL tests passed. One failure was foreign-key cleanup of a newly created historical portable persona. Fixture cleanup corrected; no assertion removed.
- Genesis 23 steps passed on candidate 9181deb.
- New exact-head run required. Previous run stopped before final 52-week gate.
- Gemini API key not installed. No activation, real provider comparison, billing verification or paid requests. Provider tests use mocked responses. Actual iPhone acceptance owner-side.
- No deployment, provider/cron activation or production migrations 0222/0223 without separate release authorisation.
