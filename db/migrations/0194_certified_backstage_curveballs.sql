-- Optional company decisions with certified show evidence and finite deadlines.
CREATE TABLE IF NOT EXISTS ppw_backstage_curveballs (
 world_id text NOT NULL,
 promotion_id text NOT NULL,
 curveball_id text NOT NULL,
 kind text NOT NULL CHECK (kind IN ('CHANT','MENTOR','SPONSOR_OFFER','SPONSOR_CONFLICT','AVAILABILITY','TENSION')),
 opened_week_index integer NOT NULL CHECK (opened_week_index>0),
 due_week_index integer NOT NULL CHECK (due_week_index=opened_week_index+1),
 source_show_id text NOT NULL,
 person_id text,
 partner_id text,
 commercial_deal_id text,
 status text NOT NULL CHECK (status IN ('PENDING','COMMITTED','DECLINED','DELIVERED','MISSED','EXPIRED')),
 responded_week_index integer CHECK (responded_week_index BETWEEN opened_week_index AND due_week_index),
 delivery_show_id text,
 PRIMARY KEY (world_id,promotion_id,curveball_id),
 UNIQUE (world_id,promotion_id,opened_week_index),
 FOREIGN KEY (world_id,promotion_id) REFERENCES ppw_promotions(world_id,promotion_id),
 FOREIGN KEY (world_id,source_show_id) REFERENCES ppw_completed_shows(world_id,show_id),
 FOREIGN KEY (world_id,delivery_show_id) REFERENCES ppw_completed_shows(world_id,show_id),
 FOREIGN KEY (world_id,person_id) REFERENCES ppw_people(world_id,person_id),
 FOREIGN KEY (world_id,partner_id) REFERENCES ppw_people(world_id,person_id),
 CHECK ((status='DELIVERED')=(delivery_show_id IS NOT NULL)),
 CHECK ((status NOT IN ('PENDING','EXPIRED'))=(responded_week_index IS NOT NULL)),
 CHECK ((kind IN ('MENTOR','TENSION'))=(partner_id IS NOT NULL)),
 CHECK ((kind IN ('SPONSOR_OFFER','SPONSOR_CONFLICT'))=(commercial_deal_id IS NOT NULL)),
 CHECK ((kind NOT IN ('SPONSOR_OFFER','SPONSOR_CONFLICT'))=(person_id IS NOT NULL)),
 CHECK (partner_id IS NULL OR person_id<>partner_id)
);
CREATE INDEX IF NOT EXISTS ppw_curveballs_due ON ppw_backstage_curveballs(world_id,due_week_index)
 WHERE status IN ('PENDING','COMMITTED');
