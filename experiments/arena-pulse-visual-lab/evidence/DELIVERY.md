# Standalone delivery · 20 December 2026

[Open the graphics lab](https://ppw-arena-pulse-lab.vercel.app/) · [Committed candidate](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/commit/8dcc5a369969473b3da00f62e3c5e8f9e5302ec6) · [Build and verify](../BUILD.md)

| Item | Verified value |
|---|---|
| Branch | `experiments/arena-pulse-visual-lab` |
| Vercel project | `ppw-arena-pulse-lab` · `prj_fU5PRxJ6ih3HQCZ101qKDvnJNBbV` |
| Deployment | `dpl_HVmBa77LTmSRgvmFmc91hHd44afP` · READY |
| Vercel Git source | `8dcc5a369969473b3da00f62e3c5e8f9e5302ec6` |
| Git tree of experiments/arena-pulse-visual-lab/preview | `86877772a1e082a792ebc258df86cdc242b6d3fb` |

The alias lookup for ppw-arena-pulse-lab.vercel.app returned this deployment. The Vercel connector fetched /, /lab.js, /lab.css, /samples.json and /meridian.html through that alias. All five returned HTTP 200 and matched the committed text exactly. The module URL in lab.js includes version 44a608a8f8963cf0. These checks used authorised Vercel access. Anonymous access was not independently tested. Access settings were left intact. Only the existing standalone lab received a deployment. Later handover edits are documentation only.

## Verification before deployment

- Passed Chromium touch walkthrough at 390 × 844, including the three eight-cue packages, intro playback, portrait coverage across layouts, 3D interaction, rooms, award history, motion and access to Meridian. [Review captures](screens/) and [browser runner](../check.mjs).
- Passed fallback checks at 320, 430 and 1366 px with WebGL disabled. [Measurements](MEASURED.md) cover the menu and A–J. No physical iPhone or sustained thermal measurements were available.
- Checked original studio hashes, three original intro films, 24 source portraits and [164 delivery entries](assets.sha256). Extracted the lab from the committed Git tree to an empty directory, verified every entry, ran npm ci offline using a populated package cache, ran sh build.sh and verified all 164 again. A new environment can use ordinary npm ci. The committed site can also be served immediately without npm.
- No game, database, World Lock, production deployment or player data changes. No new paid service. The connector provided no usable billed usage or traffic totals. See [cost scenarios and recommendations](../ASSESSMENT.md).

To check a later documentation checkpoint from the repository root, run the following. The first command should return no differences for this handover. Compare the last two SHAs before resuming work.

```sh
git diff --exit-code 8dcc5a369969473b3da00f62e3c5e8f9e5302ec6 HEAD -- experiments/arena-pulse-visual-lab/preview
git rev-parse HEAD
git ls-remote origin refs/heads/experiments/arena-pulse-visual-lab
```
