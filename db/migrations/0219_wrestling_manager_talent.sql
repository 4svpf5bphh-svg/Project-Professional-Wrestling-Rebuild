-- Dedicated on-screen talent remains in the portable person and contract
-- model. Existing wrestlers and all existing contracts retain their scope.
ALTER TABLE ppw_people
 ADD COLUMN IF NOT EXISTS manager_only boolean NOT NULL DEFAULT false,
 ADD COLUMN IF NOT EXISTS wrestling_manager_skill smallint CHECK(wrestling_manager_skill BETWEEN 0 AND 100);

DO $$ BEGIN
 IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname='ppw_manager_only_capability'
  AND conrelid='ppw_people'::regclass) THEN
  ALTER TABLE ppw_people ADD CONSTRAINT ppw_manager_only_capability
   CHECK (NOT manager_only OR (wrestling_manager_skill IS NOT NULL AND booking_division IS NULL));
 END IF;
END $$;

-- The two contemporary examples use fictional in-game ratings, no new staff
-- roles or starting contracts. Protect their original IDs if a World
-- already has either identity under its canonical name.
CREATE OR REPLACE FUNCTION ppw_seed_wrestling_managers(target_world text) RETURNS void LANGUAGE sql AS $$
 WITH examples(person_id,name,skill,presentation,popularity,recognition) AS (
  VALUES ('ppw-manager-paul-heyman','Paul Heyman',91,91,68,78),
         ('ppw-manager-prince-nana','Prince Nana',79,81,54,60)
 ), matched AS MATERIALIZED (
  SELECT e.person_id AS seed_id,e.skill,old.person_id
  FROM examples e JOIN ppw_people old ON old.world_id=target_world
   AND (old.person_id=e.person_id OR lower(btrim(old.name))=lower(e.name))
 ), retained AS (
  UPDATE ppw_people old SET wrestling_manager_skill=m.skill
  FROM matched m WHERE old.world_id=target_world AND old.person_id=m.person_id
   AND old.wrestling_manager_skill IS NULL
 )
 INSERT INTO ppw_people(world_id,person_id,name,manager_only,wrestling_manager_skill,status,
  career_stage,in_ring_quality,match_craft,presentation,popularity,recognition,momentum,
  morale,stamina,safety,fatigue,wear,weekly_service_capacity,default_alignment,contract_priorities)
 SELECT target_world,e.person_id,e.name,true,e.skill,'ACTIVE','VETERAN',0,e.skill,e.presentation,
  e.popularity,e.recognition,55,60,75,65,0,0,2,'HEEL',
  '{"money":55,"role":62,"exposure":60,"prestige":52,"schedule":55,"loyalty":55}'::jsonb
 FROM examples e WHERE NOT EXISTS (SELECT 1 FROM matched m WHERE m.seed_id=e.person_id)
 ON CONFLICT(world_id,person_id) DO NOTHING
$$;

SELECT ppw_seed_wrestling_managers(w.world_id)
 FROM ppw_worlds w
 WHERE w.talent_population_target=643 AND EXISTS (
  SELECT 1 FROM ppw_ledger_events e WHERE e.world_id=w.world_id AND e.event_type='WORLD_GENESIS_IMPORTED'
   AND e.payload @> '{"wrestlers":643,"promotions":13}'::jsonb
 );
