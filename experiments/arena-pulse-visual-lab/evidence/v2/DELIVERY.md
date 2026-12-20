# Broadcast & Motion V2 delivery · 20 December 2026

[Standalone lab](https://ppw-arena-pulse-lab.vercel.app/) · [Deployed commit](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/commit/902af2bebc13d0eb512cd0d73dc205bfb53c7bbe) · [Assessment](../../V2-REPORT.md) · [Build](../../BUILD.md)

| Check | Result |
|---|---|
| Branch | experiments/arena-pulse-visual-lab |
| Existing Vercel project | ppw-arena-pulse-lab · prj_fU5PRxJ6ih3HQCZ101qKDvnJNBbV |
| Deployment and alias lookup | dpl_Ex9ZrVGZDoUznt38vbjVMsFz1gKM · READY · ppw-arena-pulse-lab.vercel.app |
| Git source reported by Vercel | 902af2bebc13d0eb512cd0d73dc205bfb53c7bbe |
| Git tree of preview | 7ed7153ddb586c59a7af7a3765436897a85fd1bd |
| Git tree of preview/public | ce72a267ed74e2bd94a7d96d0122f41f2cc7cfda |

The first request for 4980a2ee exceeded the connector's 256-character buildCommand limit and stopped before deployment. The next commit replaces the repeated checks with an equivalent 238-character loop. Its clean Git archive passed the command and all 178 asset hashes. The public tree is identical to 4980a2ee. That candidate also passed clean archived installation with the local npm cache, pure release validators, media regeneration, thumbnail rebuild, hashes and safety tests. Rebuilding dependencies elsewhere uses normal npm ci. No previous workspace files are required to serve the site.

Vercel's authorised fetch returned HTTP 200 for /, /broadcast.js, /broadcast.css, /receipt.js, /media/lab/roster.json and /archive.html through the existing alias. All six response bodies matched the deployed Git commit exactly. Anonymous access and physical devices were not independently checked. Browser walkthroughs ran locally under the same static content security policy. No access settings changed. The normal alias target applies to the isolated lab alone.

The handover following deployment changes only documentation. To verify equivalence from the repository root run these checks.

```sh
git diff --exit-code 902af2bebc13d0eb512cd0d73dc205bfb53c7bbe HEAD -- experiments/arena-pulse-visual-lab/preview
git rev-parse HEAD
git ls-remote origin refs/heads/experiments/arena-pulse-visual-lab
```

Previous V1 standalone deployment dpl_HVmBa77LTmSRgvmFmc91hHd44afP and branch checkpoint 185a6b95af73d47b39ed917655a955c9c61452b7 remain recorded. The current preview includes archive.html. No main merge, gameplay change, live database use, World Lock activity, new paid service or production game deployment.
