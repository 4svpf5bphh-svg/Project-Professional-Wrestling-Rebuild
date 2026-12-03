import type {TournamentFormat,TournamentSize} from "../domain/tournament-bracket.js";

export interface TournamentBookerWrestler{
 personId:string;name:string;contractId:string;appearanceFee:number;creativeControl:string;
}
export interface BookableTournamentFixture {
 tournamentId:string;tournamentName:string;boutNo:number;entrantsCount:TournamentSize;
 championshipId:string|null;championshipContest?:"INTERIM"|null;format?:TournamentFormat;round?:number|null;
 personA:TournamentBookerWrestler;personB:TournamentBookerWrestler;
 teams?:{teamId:string;name:string;members:TournamentBookerWrestler[]}[];
}

/** Same editor SELECT and scope as regular bookings. Only the current
 * block round is offered, and all members must have usable signed dates. */
export const bookableTournamentFixturesSql=`
 SELECT coalesce(jsonb_agg(f.card ORDER BY f.bout_no),'[]'::jsonb)
 FROM (
  SELECT b.bout_no,jsonb_build_object(
   'tournamentId',t.tournament_id,'tournamentName',t.name,
   'boutNo',b.bout_no,'entrantsCount',t.entrants_count,
   'format',t.format,'round',b.round_no,
   'championshipId',CASE WHEN t.format<>'ROUND_ROBIN' AND NOT t.contract_prize AND b.bout_no=CASE WHEN t.format='TWO_BLOCKS' THEN 15 ELSE t.entrants_count-1 END
     AND (t.interim_prize_opened_week IS NULL OR prize.playable) THEN t.championship_id END,
   'championshipContest',CASE WHEN prize.playable AND b.bout_no=CASE WHEN t.format='TWO_BLOCKS' THEN 15 ELSE t.entrants_count-1 END THEN 'INTERIM' END,
   'personA',a.members->0,'personB',z.members->0
  )||CASE WHEN t.format='TAG_ELIMINATION' THEN
   jsonb_build_object('teams',jsonb_build_array(
    jsonb_build_object('teamId',b.team_a,'name',a.team_name,'members',a.members),
    jsonb_build_object('teamId',b.team_b,'name',z.team_name,'members',z.members)
   )) ELSE '{}'::jsonb END AS card
  FROM ppw_tournaments t
  JOIN ppw_tournament_bouts b USING(world_id,promotion_id,tournament_id)
  CROSS JOIN LATERAL (SELECT EXISTS(
   SELECT FROM ppw_interim_title_cycles i WHERE
    (i.world_id,i.promotion_id,i.championship_id,i.opened_week_index)=
    (t.world_id,t.promotion_id,t.championship_id,t.interim_prize_opened_week)
    AND i.closed_week_index IS NULL AND i.interim_reign_id IS NULL
  ) AS playable) prize
  CROSS JOIN LATERAL (
   SELECT (d.year-1)*52+d.week-1 AS week
  ) time
  CROSS JOIN LATERAL (
   SELECT jsonb_agg(qualified.wrestler ORDER BY qualified.person_id)
     FILTER(WHERE qualified.side='A') AS members,
    count(*) FILTER(WHERE qualified.side='A')::int AS member_count,
    max(qualified.team_name) FILTER(WHERE qualified.side='A') AS team_name,
    jsonb_agg(qualified.wrestler ORDER BY qualified.person_id)
     FILTER(WHERE qualified.side='B') AS other_members,
    count(*) FILTER(WHERE qualified.side='B')::int AS other_count,
    max(qualified.team_name) FILTER(WHERE qualified.side='B') AS other_name
   FROM (
    SELECT seed.side,p.person_id,seed.team_name,jsonb_build_object(
     'personId',p.person_id,'name',p.name,'contractId',terms.contract_id,
     'appearanceFee',terms.appearance_fee,'creativeControl',terms.creative_control) AS wrestler
    FROM (
     SELECT id.side,id.person_id,NULL::text AS team_name
     FROM (VALUES ('A',b.person_a),('B',b.person_b)) id(side,person_id)
     WHERE t.format<>'TAG_ELIMINATION'
     UNION ALL
     SELECT id.side,member.person_id,team.name
     FROM (VALUES ('A',b.team_a),('B',b.team_b)) id(side,team_id)
     JOIN ppw_tag_teams team ON team.world_id=b.world_id AND team.team_id=id.team_id
      AND team.status='ACTIVE'
     JOIN ppw_tag_team_members member ON member.world_id=team.world_id
      AND member.team_id=team.team_id AND member.active
     WHERE t.format='TAG_ELIMINATION'
    ) seed
    JOIN ppw_people p ON p.world_id=b.world_id AND p.person_id=seed.person_id
     AND p.status='ACTIVE' AND p.booking_division=t.division
    JOIN LATERAL(
     SELECT c.contract_id,c.appearance_fee::float8,c.creative_control
     FROM ppw_contracts c WHERE c.world_id=b.world_id AND c.promotion_id=b.promotion_id
      AND c.person_id=p.person_id AND c.status='SIGNED'
      AND c.start_week_index<=time.week AND c.expires_week_index>=time.week
      AND (c.family='EXCLUSIVE' OR c.remaining_dates>0)
     ORDER BY c.start_week_index DESC,(c.family='EXCLUSIVE') DESC,c.contract_id LIMIT 1
    ) terms ON TRUE
    WHERE NOT EXISTS(SELECT 1 FROM ppw_contracts rival
     WHERE rival.world_id=p.world_id AND rival.person_id=p.person_id
      AND rival.promotion_id<>b.promotion_id AND rival.status='SIGNED'
      AND rival.family='EXCLUSIVE' AND rival.expires_week_index>=time.week)
     AND NOT EXISTS(SELECT 1 FROM ppw_medical_absences med
      WHERE med.world_id=p.world_id AND med.person_id=p.person_id
       AND med.status='ACTIVE' AND med.injured_week_index<time.week
       AND med.cleared_week_index>time.week)
   ) qualified
  ) a
  CROSS JOIN LATERAL (SELECT a.other_members AS members,a.other_name AS team_name) z
  WHERE t.world_id=d.world_id AND t.promotion_id=d.promotion_id AND t.status='ACTIVE'
   AND (NOT prize.playable OR b.bout_no<>CASE WHEN t.format='TWO_BLOCKS' THEN 15 ELSE t.entrants_count-1 END OR (d.year,d.week)=(w.year,w.week))
   AND b.resolved_week_index IS NULL AND (b.show_id IS NULL OR b.show_id=d.draft_id)
   AND a.member_count=CASE WHEN t.format='TAG_ELIMINATION' THEN 2 ELSE 1 END
   AND a.other_count=a.member_count
   AND (b.round_no IS NULL OR NOT EXISTS(
    SELECT FROM ppw_tournament_bouts earlier
    WHERE earlier.world_id=b.world_id AND earlier.promotion_id=b.promotion_id
     AND earlier.tournament_id=b.tournament_id AND earlier.round_no<b.round_no
     AND earlier.resolved_week_index IS NULL))
  ORDER BY b.bout_no LIMIT 4
 ) f
`;
