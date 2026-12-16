import test from "node:test";
import assert from "node:assert/strict";
import {distinctPromoterOpinion,promoterChoices,validatePromoterCopy,type PromoterStatement} from "../src/domain/promoter-dialogue.js";
import {acceptedPromoterEditorial,includePromoterEditorial} from "../src/domain/promoter-editorial.js";
import {weeklyEditorialMessages,weeklyEditorialResponseFormat} from "../src/domain/weekly-world-editorial.js";

const statement:PromoterStatement={
 id:"one",year:1,week:3,threadId:"root",authorType:"AI",ownerId:"ai:frontier",
 promotionId:"frontier",promotionName:"Frontier Pro",authorName:"Riley Mercer",targetId:"arena",targetName:"Arena Pro",
 source:{id:"event:arena",year:1,week:1,promotionId:"arena",promotionName:"Arena Pro",desk:"OFFICIAL",
  title:"Arena Pro presents Spring Showcase",summary:"Spring Showcase aired in Week 1.",showId:null},
 parent:{id:"root",authorName:"Casey Dawson",text:"I want to hear the ring bell over the press room."},
 text:"I have been following the coverage and the next audience still matters.",stance:"Reply",
};
const valid={speaker:"frontier",target:"arena",source:"event:arena",parent:"root",
 text:"I like the sound of a bell, too. Arena Pro can keep the podium warm while we get on with the wrestling."};

test("promoter fallback rotates the actual opinion rather than repeating it behind a different introduction",()=>{
 const lines=["Pressure makes the spotlight matter.","I care about the crowd's reaction."];
 assert.equal(distinctPromoterOpinion(lines,0,["I heard NXT. "+lines[0]]),lines[1]);
 assert.equal(distinctPromoterOpinion(lines,0,lines),undefined);
});
test("original promoter opinion preserves provenance and rejects invented facts or abuse",()=>{
 assert.equal(validatePromoterCopy(valid,statement),valid.text);
 for(const override of [{speaker:"arena"},{target:"manager-secret"},{source:"other-source"},{parent:null},
  {text:"I watched Arena Pro sign Nova today. We all knew it was coming."},
  {text:"I confirm Arena Pro signed a secret deal with Nova."},
  {text:"I saw Arena Pro beat Frontier in the main event."},
  {text:"I heard Arena Pro lost the title when Nova got hurt."},
  {text:"I know Arena Pro put Nova in the hospital with a concussion."},
  {text:"I can't believe Arena Pro is run by a moron."},
  {text:"I'll book Arena Pro in the title match. That's a promise."},
  {text:"I heard Arena Pro's owner say “Nova is ours.”"},
  {text:"I know what's in Arena Pro's private correspondence."},
 ])assert.equal(validatePromoterCopy({...valid,...override},statement),null,JSON.stringify(override));
 assert.equal(validatePromoterCopy(valid,statement,[valid.text]),null);
});

test("provider fields are independent additions and human previews have distinct exact text",()=>{
 const s={...statement.source,showId:undefined,certainty:"CONFIRMED" as const,sourceKind:"EVENT"};
 const anchors=[{key:"s0",story:s}];
 const body={messages:weeklyEditorialMessages(anchors,true),response_format:weeklyEditorialResponseFormat(anchors),max_completion_tokens:2000};
 const slots=[{statement,voice:"dry"},{statement:{...statement,id:"two",promotionId:"other"},voice:"theatrical"}];
 const next=includePromoterEditorial(body,slots);
 const packed=JSON.parse(next.messages[1]!.content);
 assert.deepEqual(packed.edition,JSON.parse(body.messages[1]!.content));
 assert.deepEqual(packed.promoters[0].parent,statement.parent);
 assert.deepEqual(next.response_format.json_schema.schema.required,["s0","owner0","owner1"]);
 assert.equal(next.max_completion_tokens,2300);
 assert.deepEqual(acceptedPromoterEditorial(slots,{owner0:valid,owner1:{...valid}}),{one:valid.text});
 assert.deepEqual(acceptedPromoterEditorial(slots,{owner1:"malformed"}),{});
 const replies=promoterChoices(statement.source,statement.promotionName,statement);
 assert.equal(new Set(replies.map(x=>x.text)).size,4);
 assert.ok(replies.every(x=>x.text.includes(statement.authorName)||x.text.includes(statement.promotionName)));
});

test("promoters may discuss verified signings and exact ratings without creating deals",()=>{
 const signing={...statement,source:{...statement.source,id:"signing:nova",title:"Nova signed with Arena Pro",summary:"Nova signed with Arena Pro."}};
 const candidate={...valid,source:signing.source.id,text:"Nova signed with Arena Pro. I reckon they bought themselves a headline, not an audience."};
 assert.equal(validatePromoterCopy(candidate,signing),candidate.text);
 assert.equal(validatePromoterCopy({...candidate,text:"Nova signed with Frontier Pro. I think Arena Pro missed out."},signing),null);
 const rating={...statement,source:{...statement.source,id:"broadcast:ratings:weekly",title:"Weekly TV watch: Arena Pro",summary:"Arena Pro: 1.50 household rating."}};
 const take={...valid,source:rating.source.id,text:"Arena Pro got a 1.50 household rating. I'd rather have an audience that comes back next week."};
 assert.equal(validatePromoterCopy(take,rating),take.text);
 assert.equal(validatePromoterCopy({...take,text:"Arena Pro got a 4.50 household rating. I'd rather have loyal fans."},rating),null);
 assert.equal(validatePromoterCopy({...candidate,text:"I watched Arena Pro sign somebody else today."},signing),null);
 assert.equal(validatePromoterCopy({...candidate,text:"Arena Pro will sign somebody else. I know how they operate."},signing),null);
 const two={...rating,source:{...rating.source,summary:"Arena Pro: 1.50 household rating; Frontier Pro: 4.50 household rating."}};
 assert.equal(validatePromoterCopy({...take,text:"Arena Pro got a 4.50 household rating. I'd rather have loyal fans."},two),null);
 assert.equal(validatePromoterCopy(take,two),take.text);
});
