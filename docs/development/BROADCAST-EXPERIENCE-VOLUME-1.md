# Broadcast Experience Volume 1

Approved 2026-12-05 in Issue #169. Development branch `presentation/broadcast-experience-volume-1` starts at released main `880a8bdb68096966eaa00f931ce8c2068e2047e5`, the PR #168 merge. [Issue #169](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/issues/169)

## B1 Broadcast introductions

- [ ] Verify all 12 original SHA-256 hashes against the supplied archive manifest before import. Preserve the masters outside the bundle and retain the owner screenshots and integration notes for review. The attached ZIP exceeds the workspace transfer limit of 32 MiB and an alternate transfer is pending.
- [ ] Produce portrait 9:16 fast-start H.264/AAC mobile copies. Record measured quality, source and output hashes, duration and sizes. Verify the versioned collection in the source and production build.
- [x] Resolve standard and nine existing TV packages from the owner results projection. Use the actual named PPV series poster for Vegas Lights and the Premium Live film for standard or the other 17 posters. Preserve the real edition name, current poster art and private assignment boundaries. Where selection history is unavailable, use the standard presentation.
- [ ] Add skin-specific local promotion and event titles in the final approximately three seconds. Check short, long and multiline names.
- [x] Play at the start of deliberate progressive viewing, with scoped once-only state, independent TV/PPV preferences, muted inline video, keyboard and skip/sound controls, reduced-motion and error paths. Preserve the quick path, public reports and milestone cinematics.
- [x] Show the selected dedicated or fallback film in existing KP previews. Preserve purchases, entitlements, prices, default Results Skin and gameplay.

## B2 Arena Pulse corrections

- [x] Legends search uses the shared search field and icon with current filters.
- [x] Backstage Back uses shared controls, and REPLY is centered and readable.
- [x] Industry promotion search and Reach sorting use Arena Pulse controls, with the original sort options.
- [x] Industry era art occupies the full available inner width at its native ratio above the existing copy.
- [ ] Compare the signed [captures](broadcast-volume-1/EVIDENCE.md) with the supplied screenshots. The audit also applied the shared search treatment to My Collection and Industry career search.

## B3 Acceptance and handover

- [ ] Capture signed 320/390/430 px results and affected surfaces. Verify both managers, all 12 mappings, purchased/unauthorized/fallback paths, long names, muted playback, skip/failure/revisit, settings, milestone films and progressive versus quick results.
- [ ] Verify on-demand transfer, actual cold/warm media bytes, ordinary-route requests, and a matched owner result Neon read budget. Preserve existing write and provider budgets.
- [ ] Run focused tests, typecheck, approved-media release build and signed browser journeys. Run the integrated and authentic Genesis gates once on the complete candidate. Physical iPhone remains an owner check.
- [ ] Update CURRENT, this checklist and DEVELOPMENT-LOG at each pushed checkpoint. Verify the remote head and record the exact final candidate in the draft PR.


## Resume after media transfer

The source archive has yet to reach the Cloud workspace. The checkout contains the implementation and tests through the signed UI and results checkpoint. [Test evidence and captures](broadcast-volume-1/EVIDENCE.md)

1. Read the owner's INTEGRATION.md, manifest and three screenshots. Verify each SHA-256 against the attachment's manifest before using any video. Retain those masters outside the checkout and production bundle.
2. Encode the originals as fast-start, 9:16 H.264/AAC mobile copies. Compare the encodes against the masters at the same resolution and record SSIM, visual review, duration and bytes. Confirm the approved title area against the actual footage.
3. Place the twelve output MP4s in `apps/web/public/cinematics/broadcast-v1/intro-<id>.mp4` using the slugs in `src/domain/broadcast-intros.ts`. Write `broadcast-intros-volume-1.json` at the repo root with `version: 1` and an `assets` object keyed by intro ID. Each entry records `sourceSha256`, `sha256`, `bytes`, `width`, `height`, `durationSeconds` and `ssim`. `npm run web:release` verifies the source and emitted files.
4. Capture playback of all approved media and compare the owner screenshots. Measure cold and warm transfers with actual HTTP media responses and check the remaining B3 paths. Run the existing integrated and authentic Genesis gates once the complete candidate is pushed.
