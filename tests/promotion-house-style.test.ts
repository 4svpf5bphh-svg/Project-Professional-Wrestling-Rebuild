import test from "node:test";
import assert from "node:assert/strict";
import {BALANCED_HOUSE_STYLE,effectiveHouseStyle,evolvePromotionPhilosophy,philosophyRecruitingFit,readHouseStyle}
 from "../src/domain/promotion-house-style.js";
import {reactToShowCard,type AudienceProfile,type CrowdBeat} from "../src/domain/audience-reaction.js";
import {programmeHeatBand} from "../src/domain/programme-signals.js";

test("house style advances in World weeks and changes the match that fits the audience",()=>{
 const from=BALANCED_HOUSE_STYLE;
 const technical={from,target:readHouseStyle({workrate:80,entertainment:5,traditional:10,alternative:5}),week:15};
 const alternative={from,target:readHouseStyle({workrate:5,entertainment:5,traditional:10,alternative:80}),week:15};
 assert.throws(()=>readHouseStyle({workrate:90,entertainment:90,traditional:0,alternative:0}),/100%/);
 assert.deepEqual(effectiveHouseStyle(technical,15),from);
 assert.deepEqual(effectiveHouseStyle(technical,23),technical.target);
 assert.equal(Object.values(effectiveHouseStyle(technical,18)).reduce((a,b)=>a+b,0),100);
 const audience:AudienceProfile={interest:50,loyalty:50,home:false,risk:50,workrate:50,stars:50};
 const wrestling:CrowdBeat={position:0,kind:"MATCH",technical:90,spectacle:30,story:45,crowd:66,strength:50};
 const stunt={...wrestling,technical:30,spectacle:90};
 const score=(style:typeof technical,match:CrowdBeat)=>reactToShowCard({...audience,style:effectiveHouseStyle(style,23)},[match])[0]!;
 assert.ok(score(technical,wrestling).crowd>score(technical,stunt).crowd);
 assert.ok(score(alternative,stunt).crowd>score(alternative,wrestling).crowd);
 const regular=reactToShowCard(audience,[{...wrestling,heat:45}])[0]!;
 const hot=reactToShowCard(audience,[{...wrestling,heat:80}])[0]!;
 assert.equal(programmeHeatBand(80),"Must-see");
 assert.ok(hot.crowd>regular.crowd);
});
test("certified promotion practices lead to bounded recruiting differences",()=>{
 const philosophy=evolvePromotionPhilosophy({homegrown:75,loyalty:45,stars:5,prestige:0,quality:50},
  {homegrown:80,loyalty:48,stars:4,prestige:100,quality:60});
 assert.ok(philosophy.prestige>0&&philosophy.prestige<20);
 const worker={stage:"PROSPECT",prior:false,popularity:50,craft:68,prestigePriority:50};
 assert.ok(philosophyRecruitingFit(philosophy,worker)>philosophyRecruitingFit(philosophy,{...worker,stage:"PRIME"}));
 assert.ok(philosophyRecruitingFit(philosophy,worker)<=1.5);
});
