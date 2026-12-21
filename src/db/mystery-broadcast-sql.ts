/** Mystery casting belongs to the booker. The public pairing is withheld
 * until the reveal has aired at the chapter's place in the broadcast order.
 * Archive reads use the same boundary, even after the mystery is settled.
 */
export function privateMysteryChapterSql(chapter:{
 world:string;promotion:string;programme:string;show:string;slot:string;week:string;
}):string{
 return `EXISTS (
  SELECT FROM ppw_rivalry_mystery_attacks mystery
  LEFT JOIN ppw_booking_drafts reveal_show ON (reveal_show.world_id,reveal_show.draft_id)=
   (mystery.world_id,mystery.revealed_show_id)
  LEFT JOIN ppw_booking_drafts current_show ON (current_show.world_id,current_show.draft_id)=
   (mystery.world_id,${chapter.show})
  LEFT JOIN ppw_completed_show_segments reveal ON (reveal.world_id,reveal.show_id,reveal.slot_id)=
   (mystery.world_id,mystery.revealed_show_id,mystery.revealed_slot_id)
  LEFT JOIN ppw_card_slots current_slot ON (current_slot.world_id,current_slot.draft_id,current_slot.slot_id)=
   (mystery.world_id,${chapter.show},${chapter.slot})
  WHERE (mystery.world_id,mystery.promotion_id,mystery.programme_id)=
   (${chapter.world},${chapter.promotion},${chapter.programme})
   AND NOT COALESCE(reveal.story_json ? 'certifiedReveal' AND (
    mystery.revealed_week_index<${chapter.week} OR (
     mystery.revealed_week_index=${chapter.week} AND (
      (mystery.revealed_show_id=${chapter.show} AND reveal.position<=current_slot.position)
      OR reveal_show.show_day<current_show.show_day
     )
    )
   ),false)
 )`;
}
