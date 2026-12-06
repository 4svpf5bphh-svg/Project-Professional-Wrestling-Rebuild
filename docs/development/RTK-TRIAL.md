# Optional RTK exploration (2026-12-06)

RTK is optional, not a verification or release tool. Prefer narrow native searches (rg -l, rg -n with scoped paths) and existing scripts/ppw.mjs. Only use explicit RTK commands for verbose read-only exploration after an approved, verified local install. Never use RTK for writes, exact evidence, full source inspection, security review, test acceptance or release decisions. Do not enable hooks, automatic rewriting, proxies, global settings, paid services or extra permissions. If unavailable, continue natively; no install is required. No credentials should be available to the trial process. No automatic download or execution.

## Tested candidate
Browser Codex trial on 9fe6b9e4ccafdec4de4152cae4e8423e2b00ade2, as reported by the owner. RTK v1.3.0 OSS Linux x86-64 musl archive SHA-256 e24a74d05cc66fe7e4eaa31421198314bbb68ad434570141808c58ee2bf4035a. Release: https://github.com/rtk-ai/rtk/releases/tag/v1.3.0 ; checksums: https://github.com/rtk-ai/rtk/releases/download/v1.3.0/checksums.txt . Verify exact archive against publisher checksum and recorded digest before extracting; checksum is integrity evidence, not a security audit. No other platform/version is approved by this trial. Do not run remote install scripts. Full upstream audit remains outstanding.

## Evidence (owner-supplied trial, not independently reproduced)
One warmup and 15 alternating runs per variant. Raw -> RTK bytes / median ms:
- git status: 53 -> 35 / 272.85 -> 559.06
- git log -20: 6903 -> 2635 / 1.27 -> 4.01
- ls -la: 1682 -> 576 / 1.91 -> 4.92
- ls -1 src: 40 -> 40 / 1.84 -> 5.23
- rg -n 'World Lock' src: 7944 -> 7944 / 4.54 -> 7.92
- rg -n worldId src: 229901 -> 19622 / 5.68 -> 19.64

87.5% combined output reduction, dominated by broad search; not measured model tokens or quota. All six success cases and six error probes preserved exit status. Log dates/hashes/bodies abbreviated; listings omit metadata; broad search shows only 200 of 2234 matches before recall, and recalled text may be truncated. Use raw native command whenever completeness matters. Existing application tests were not run in trial; no application changes.

## Adoption
Try explicitly on verbose exploration only in a disposable, credential-free environment. No repeated setup if unavailable. Continue the active assignment and retain existing one-writer handover and mandatory gates. Record actual allowance delta only if available, along with model/effort, task scope, completed acceptance criteria and rework. Do not infer quota savings from bytes or repeat expensive work solely to generate a benchmark. Review after a normal assignment; remove the optional guidance if not useful.
