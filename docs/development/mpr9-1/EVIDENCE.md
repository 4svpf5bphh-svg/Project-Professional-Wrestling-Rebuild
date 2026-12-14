# MPR9.1 verification and handover

## Competitive decisions and public results

Work starts at commissioned `ec9e75ba239ac1424eff01084293d154e48eb2e3` on the MPR9.1 branch. The pinned review remains at `23de17805b39aa527b0b24f6863b0f6ca93456dc`. The following results use loopback PostgreSQL 16 with migrations 0001–0245 and synthetic data.

- **M5** Human contract resolution derives the deterministic draw from the World seed, wrestler, bidding promotion and decision week. Existing exclusively signed talent and server-generated AI bid contexts keep their established draws. The close sealed-round fixture uses seed 10 to exercise the same final-round path under the new draw, in both submission orders. The manual-offer decision checks the resolved score against the server context, including short- and long-term trust.
- **M6** The public rival projection requires a published World edition and an eligible viewer. The fixture checks the same completed result through human, AI and successor custody, the Industry broadcast link, and denial without publication. The result projection still uses three SQL statements.
- **L1** The displayed count incorporates show day and venue. In resolving weeks Home distinguishes saved recovery votes from confirmed readiness and explains that the operator will check current conflict evidence before executing them. The full execution fingerprint still applies.

`node --import tsx --test tests/{public-completed-show,manual-contract-offers,contract-final-round,premium-only-week,board-seasons}-postgres.test.ts` passed 17 cases with zero skips. The lifecycle and partnership implementation, integrated browser and migration evidence, and the exact-candidate hosted runs remain pending at this checkpoint.
