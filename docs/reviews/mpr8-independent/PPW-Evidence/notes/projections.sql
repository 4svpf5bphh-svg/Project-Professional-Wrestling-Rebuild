-- Recorded read-only projections used on the two disposable saves.
-- The database is retired. These queries document the CSV columns.

-- shows.csv
select s.world_id,s.week,p.name as promotion,d.booking_origin,d.show_name,s.show_id,d.show_day,d.ticket_strategy,d.production_level as raw_production,s.crowd_response,e.audience_format,e.attendance,e.gate_revenue,e.venue_cost,e.production_cost,e.travel_cost,e.appearance_fees,e.merchandise_gross,e.merchandise_cost,e.total_cost,e.net_result,e.tv_household_rating,e.ppv_buys,e.ppv_revenue,e.programme_delivery->>'status' as delivery,e.programme_delivery->>'bookedMinutes' as booked_min,e.programme_delivery->>'deliveredMinutes' as actual_min,e.programme_delivery->>'satisfaction' as satisfaction,e.programme_delivery->>'demandLoss' as demand_loss  from ppw_completed_shows s join ppw_booking_drafts d on d.world_id=s.world_id and d.draft_id=s.show_id join ppw_promotions p on s.world_id=p.world_id and s.promotion_id=p.promotion_id  join ppw_show_economics e on s.world_id=e.world_id and s.show_id=e.show_id order by 1,2,3,5;

-- cards.csv
select s.world_id,s.week,p.name as promotion,d.booking_origin,d.show_name,s.show_id,c.position+1 as slot,c.kind,coalesce(c.payload->>'matchType',c.payload->>'kind') as format,c.payload->>'stipulation' as stipulation,c.payload->>'intent' as intent,(select string_agg(a.name,' / ' order by f.ord) from jsonb_array_elements(c.payload->'participants') with ordinality f(t,ord) join ppw_people a on a.world_id=c.world_id and a.person_id=f.t->>'personId') as cast_list, m.actual_finish,m.actual_winner_side,coalesce(m.crowd_response,r.crowd_response) as crowd,u.rating_stars,u.actual_minutes  from ppw_completed_shows s join ppw_booking_drafts d on d.world_id=s.world_id and d.draft_id=s.show_id join ppw_promotions p on s.world_id=p.world_id and s.promotion_id=p.promotion_id  join ppw_card_slots c on s.world_id=c.world_id and c.draft_id=s.show_id left join ppw_completed_show_matches m on m.show_id=s.show_id and m.world_id=s.world_id and m.position=c.position left join ppw_completed_match_report_facts u on u.show_id=m.show_id and u.world_id=m.world_id and u.match_id=m.match_id left join ppw_completed_show_segments r on r.world_id=s.world_id and r.show_id=s.show_id and r.position=c.position order by 1,2,3,5,7;

-- deals.csv
select a.name as talent,p.name as company, o.submitted_week_index+1 as submitted_wk,ai_bid,o.status,resolved_utility,rejection_reason,terms from ppw_contract_offers o join ppw_people a using(world_id,person_id) join ppw_promotions p using(world_id,promotion_id) where a.name in ('Mayu Iwatani','Ryoya Tanaka') order by 3,2;

-- programmes.csv
select w.world_id,p.name as company,ai_authored,programme_key,status,heat,match_count,segment_count from ppw_programmes w join ppw_promotions p using (world_id,promotion_id) order by 1,2,4;

-- weeks.csv
select world_id,year,week,certified_promotions from ppw_week_resolution_seals order by 1,2,3;
