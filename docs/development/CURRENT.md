# Current PPW development state — The Promoter's Cut

Updated 2026-12-03. Active assignment is PC3, The Wrestling Wars, on `promoters-cut/03-industry`. [Phase brief and checklist](promoters-cut/03-industry.md) · [Masterplan](PROMOTERS-CUT.md).

## Released baseline

Phase 2 [PR #161](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/pull/161) was squash-merged as `e5aeb191395ff16830b7eceff20a33c586c2f108`. Its tree matches candidate `9e556ddacc577f54d89aa107da0f65ae079784bc`. GitHub reported the [Vercel deployment](https://vercel.com/joshuaneilrobinson-8765/project-professional-wrestling-rebuild/HgEUFbF2VWrG7mMRfX62vRYZRWjx) complete before PC3 branched. [Phase 2 evidence](../promoters-cut-02-evidence/README.md).

## Latest checkpoint

3A's weekly settlement allocates one capped, zero-sum shift per broadcast across its slot. The PostgreSQL replay preserves pre-PC3 settled TV receipts and separates PPVs and other time slots. Typecheck and 13 targeted cases passed on disposable PostgreSQL 16, including the existing signed-day and cadence paths. The network test emits a pg concurrent-client deprecation warning. No PC3 schema change so far.

## Next unfinished action

Extend the prospective offer choices in `src/domain/commercial-offers.ts` and connect the signed offer and public slot presentation through `commercial-deals.ts`, `business-workspace.ts` and `business-desk.ts`. 3A network confidence and signed verification, 3B–3E, matched workloads and seasons, screenshots and integrated verification remain open. Human–AI partnership eligibility remains subject to separate owner review. No production authority is in scope.
