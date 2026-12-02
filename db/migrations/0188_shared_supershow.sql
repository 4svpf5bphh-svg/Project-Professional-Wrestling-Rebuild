CREATE TABLE IF NOT EXISTS ppw_shared_supershows (
 world_id text NOT NULL REFERENCES ppw_worlds(world_id) ON DELETE CASCADE,
 show_id text NOT NULL,
 promotion_a text NOT NULL,
 promotion_b text NOT NULL,
 manager_a text NOT NULL,
 manager_b text NOT NULL,
 year integer NOT NULL CHECK(year>0),
 week integer NOT NULL CHECK(week BETWEEN 1 AND 52),
 day integer NOT NULL CHECK(day BETWEEN 1 AND 7),
 venue_id text NOT NULL,
 name text NOT NULL CHECK(length(name) BETWEEN 3 AND 80),
 ticket_strategy text NOT NULL CHECK(ticket_strategy IN ('ACCESSIBLE','STANDARD','PREMIUM','PRESTIGE')),
 budget bigint NOT NULL CHECK(budget BETWEEN 1 AND 100000000),
 terms_version integer NOT NULL DEFAULT 1 CHECK(terms_version>0),
 approved_a boolean NOT NULL,
 approved_b boolean NOT NULL,
 running_order text[] NOT NULL DEFAULT '{}' CHECK(cardinality(running_order)<=8),
 card_version integer NOT NULL DEFAULT 1 CHECK(card_version>0),
 confirmed_a integer,
 confirmed_b integer,
 status text NOT NULL CHECK(status IN ('NEGOTIATING','SUBMITTED','CERTIFIED','CANCELLED')),
 cancellation_reason text,
 PRIMARY KEY(world_id,show_id),
 FOREIGN KEY(world_id,venue_id) REFERENCES ppw_venues(world_id,venue_id),
 FOREIGN KEY(world_id,promotion_a) REFERENCES ppw_promotions(world_id,promotion_id),
 FOREIGN KEY(world_id,promotion_b) REFERENCES ppw_promotions(world_id,promotion_id),
 CHECK(promotion_a<>promotion_b AND manager_a<>manager_b)
);
CREATE UNIQUE INDEX IF NOT EXISTS ppw_shared_supershow_annual
 ON ppw_shared_supershows(world_id,year) WHERE status<>'CANCELLED';
CREATE INDEX IF NOT EXISTS ppw_shared_supershow_calendar
 ON ppw_shared_supershows(world_id,year,week) WHERE status='NEGOTIATING';

CREATE TABLE IF NOT EXISTS ppw_shared_supershow_slots (
 world_id text NOT NULL,
 show_id text NOT NULL,
 slot_id text NOT NULL,
 side text NOT NULL CHECK(side IN ('A','B')),
 allocation smallint NOT NULL CHECK(allocation BETWEEN 1 AND 4),
 private_match jsonb NOT NULL,
 shared_match jsonb,
 partner_approved boolean NOT NULL DEFAULT false,
 PRIMARY KEY(world_id,show_id,slot_id),
 UNIQUE(world_id,show_id,side,allocation),
 FOREIGN KEY(world_id,show_id) REFERENCES ppw_shared_supershows(world_id,show_id) ON DELETE CASCADE
);

ALTER TABLE ppw_shared_supershows ADD COLUMN IF NOT EXISTS prestige numeric(5,2)
 NOT NULL DEFAULT 0 CHECK(prestige BETWEEN 0 AND 100);
CREATE INDEX IF NOT EXISTS ppw_shared_supershow_prestige
 ON ppw_shared_supershows(world_id,year DESC) WHERE status='CERTIFIED';

CREATE INDEX IF NOT EXISTS ppw_shared_supershow_partner_archive
 ON ppw_shared_supershows(world_id,promotion_b,year DESC,week DESC,show_id DESC)
 WHERE status='CERTIFIED';

-- A pending joint match has no canonical draft until the show is admitted.
CREATE TABLE IF NOT EXISTS ppw_shared_creative_consents (
 world_id text NOT NULL,
 show_id text NOT NULL,
 slot_id text NOT NULL,
 person_id text NOT NULL,
 contract_id text NOT NULL,
 signature text NOT NULL CHECK(signature ~ '^[0-9a-f]{64}$'),
 title_owner text NOT NULL,
 event_week integer NOT NULL CHECK(event_week>=0),
 score integer NOT NULL CHECK(score BETWEEN 0 AND 100),
 decision text NOT NULL CHECK(decision IN ('APPROVED','DECLINED')),
 decided_week_index integer NOT NULL CHECK(decided_week_index>=0),
 PRIMARY KEY(world_id,show_id,slot_id,person_id,contract_id,signature,title_owner,event_week),
 FOREIGN KEY(world_id,show_id) REFERENCES ppw_shared_supershows(world_id,show_id) ON DELETE CASCADE,
 FOREIGN KEY(world_id,person_id) REFERENCES ppw_people(world_id,person_id),
 FOREIGN KEY(world_id,contract_id) REFERENCES ppw_contracts(world_id,contract_id)
);
