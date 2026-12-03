# Current PPW development state — The Promoter's Cut

Updated 2026-12-03. Active assignment is PC3, The Wrestling Wars, on `promoters-cut/03-industry`. [Phase brief and checklist](promoters-cut/03-industry.md) · [Masterplan](PROMOTERS-CUT.md).

## Released baseline

Phase 2 [PR #161](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/pull/161) was squash-merged as `e5aeb191395ff16830b7eceff20a33c586c2f108`. Its tree matches candidate `9e556ddacc577f54d89aa107da0f65ae079784bc`. GitHub reported the [Vercel deployment](https://vercel.com/joshuaneilrobinson-8765/project-professional-wrestling-rebuild/HgEUFbF2VWrG7mMRfX62vRYZRWjx) complete before PC3 branched. [Phase 2 evidence](../promoters-cut-02-evidence/README.md).

## Latest checkpoint

3A uses one capped, zero-sum TV audience shift per broadcast and preserves previous ratings on replay. Four prospective networks offer Wednesday, Friday and early Sunday terms alongside the existing Saturday broadcasters. The private Commercials desk projects rival signed slots, consecutive audience gains and earned renewal pricing from the existing mandate. The owner can keep or replace a deal at its normal expiry. No new migration or SQL round trip for 3A.

Typecheck and the approved-media build passed. Thirteen settlement and fixed-day checks and 35 commercial, mandate, privacy and Business-query checks passed against disposable PostgreSQL 16. The signed two-manager offer journey passed, with actual [320, 390, 430 and 1280 px captures](../promoters-cut-03-evidence/screens/) and zero provider requests. The separate inherited signed two-lock industry scenario passed. PostgreSQL emitted an existing concurrent-client deprecation warning in the network fixture.

## Next unfinished action

3B begins with the prospective effective date in `contract-economics.ts` and the sealed response window in `manual-contract-offers.ts`. Continue with the Contract Desk projection and reversed-order, expiry and rights verification. The extended signed Wednesday/Friday season, 3B–3E, matched workloads and seasons, and the integrated release-candidate gate remain open. Human–AI partnership eligibility requires a separate review.
