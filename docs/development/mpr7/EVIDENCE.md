# MPR7 acceptance evidence

PR #189 · branch `multiplayer-readiness/mpr7-art-business`. Git fetch and the PR head agreed at the commission checkpoint `802cabe7ea8274d9f373a794a57a12dbaff7c79c`. Released runtime `3c98a7c4b2e4d868f30e9e8724ab7c782bb413ab`.

## Business Office layout for owner approval

The proposal uses the existing Business route and links into the current desks. 320, 390, 430 and 1280px Chromium renders fit the viewport, and the campaign disclosure opened at each width. Business figures are illustrative.

- [Standalone HTML](business-office-review.html)
- [390px overview](business-office-390.webp)
- [390px campaign disclosure](business-office-campaign-390.webp)
- [1280px overview](business-office-1280.webp)

## Baseline

Use the [recovered year-one results](../MPR7-ADVISORY-INVESTIGATION.md) for seed 7241 and the same eight-company fixture for the bounded Y2 W13 rollover extension. The reporter captures opening state and every 13 settled weeks. It observes existing certified receipts, contract IDs and terms, venue capacity and gate yield. PostgreSQL 16 migrations 0001–0230 were applied to an empty loopback database. The previously cloned onboarding schema was stale and was set aside. One early reporter query used an invalid deal column and stopped at opening state. Both attempts stopped before Week 1.

```sh
PPW_BALANCE_MPR7=1 PPW_BALANCE_FOUNDATIONS=tiers PPW_BALANCE_SEED=7241 PPW_BALANCE_WEEKS=65 \
  node scripts/ppw.mjs verify three-years
```

Set `PPW_NEON_TEST_URL` to the migrated disposable loopback database. The runner blocks and counts attempted provider fetches. Final run results and contract conclusions are pending.
