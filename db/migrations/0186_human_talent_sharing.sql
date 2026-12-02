CREATE TABLE IF NOT EXISTS ppw_talent_pacts (
 world_id text NOT NULL REFERENCES ppw_worlds(world_id) ON DELETE CASCADE,
 pact_id text NOT NULL,
 version integer NOT NULL CHECK(version>0),
 promotion_a text NOT NULL,
 promotion_b text NOT NULL,
 manager_a text NOT NULL,
 manager_b text NOT NULL,
 approved_a boolean NOT NULL DEFAULT false,
 approved_b boolean NOT NULL DEFAULT false,
 cancellation_by text CHECK(cancellation_by IN ('A','B','BOTH')),
 status text NOT NULL CHECK(status IN ('PROPOSED','AGREED','ACTIVE','REPLACED','CANCELLED','EXPIRED','INVALID')),
 decision_week integer NOT NULL CHECK(decision_week>=0),
 starts_week integer NOT NULL CHECK(starts_week>decision_week),
 ends_week integer NOT NULL CHECK(ends_week BETWEEN starts_week AND starts_week+7),
 PRIMARY KEY(world_id,pact_id,version),
 CHECK(promotion_a<>promotion_b AND manager_a<>manager_b),
 FOREIGN KEY(world_id,promotion_a) REFERENCES ppw_promotions(world_id,promotion_id),
 FOREIGN KEY(world_id,promotion_b) REFERENCES ppw_promotions(world_id,promotion_id)
);

CREATE UNIQUE INDEX IF NOT EXISTS ppw_one_current_talent_pact
 ON ppw_talent_pacts(world_id) WHERE status IN ('PROPOSED','AGREED','ACTIVE');

CREATE TABLE IF NOT EXISTS ppw_talent_pact_terms (
 world_id text NOT NULL,
 pact_id text NOT NULL,
 version integer NOT NULL,
 lender text NOT NULL,
 borrower text NOT NULL,
 person_id text NOT NULL,
 contract_id text NOT NULL,
 appearance_limit smallint NOT NULL CHECK(appearance_limit BETWEEN 1 AND 4),
 appearance_fee bigint NOT NULL CHECK(appearance_fee>=0),
 loan_fee bigint NOT NULL CHECK(loan_fee BETWEEN 0 AND 1000000),
 used smallint NOT NULL DEFAULT 0 CHECK(used BETWEEN 0 AND appearance_limit),
 PRIMARY KEY(world_id,pact_id,version,lender),
 UNIQUE(world_id,pact_id,version,person_id),
 FOREIGN KEY(world_id,pact_id,version) REFERENCES ppw_talent_pacts(world_id,pact_id,version) ON DELETE CASCADE,
 FOREIGN KEY(world_id,contract_id) REFERENCES ppw_contracts(world_id,contract_id),
 CHECK(lender<>borrower)
);

CREATE TABLE IF NOT EXISTS ppw_talent_pact_appearances (
 world_id text NOT NULL,
 show_id text NOT NULL,
 pact_id text NOT NULL,
 version integer NOT NULL,
 lender text NOT NULL,
 PRIMARY KEY(world_id,show_id,lender),
 FOREIGN KEY(world_id,pact_id,version,lender) REFERENCES ppw_talent_pact_terms(world_id,pact_id,version,lender) ON DELETE CASCADE,
 FOREIGN KEY(world_id,show_id) REFERENCES ppw_booking_drafts(world_id,draft_id) ON DELETE CASCADE
);
