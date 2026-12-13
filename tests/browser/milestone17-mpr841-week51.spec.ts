import {expect,test} from "@playwright/test";
import {postgresPool} from "../../src/db/postgres.js";
import {recapProvenance} from "../../src/domain/terra-editorial-diagnostics.js";
import {disposableDatabaseUrl} from "../fixtures/milestone8-local-world.js";
import {publishFixture,sample} from "../fixtures/mpr841.js";
import {signedResults} from "../fixtures/mpr841-signed.js";

signedResults("week51");

test("Sol saves only verified fields when Ascension copy misstates the card",async()=>{
 test.skip(!process.env.PPW_M8_DATABASE_URL,"Loopback only");
 const db=postgresPool(disposableDatabaseUrl(process.env.PPW_M8_DATABASE_URL).href);
 try{
  const draft=JSON.parse(sample("week51"));
  const opening=draft.opening;
  const tag=draft.slots.card_0;
  const submission=draft.slots.card_1;
  const pin=draft.slots.card_2;
  const lead=submission.recap.split(" Once he got hold")[0];
  const tagHeadline=tag.headline;
  draft.opening="The private memo REJECTED-DRAFT-CANARY was circulated before the show.";
  tag.recap="Both partners remained legal. Chris Sabin pinned Austin Gunn for three.";
  submission.headline="Riddle won by pinfall";
  submission.recap=lead+" Riddle landed a piledriver for the win.";
  pin.recap="Regal hit La Mistica, then pinned Místico for three. Místico suffered a concussion.";
  const {review,diagnostics,generation,cache}=await publishFixture(db.pool,"week51",JSON.stringify(draft));
  expect(review?.opening).not.toBe(opening);
  expect(review?.slots[0]?.headline).toBe(tagHeadline);
  expect(review?.slots[1]?.headline).not.toBe(submission.headline);
  expect(review?.slots[1]?.recap).toBe(lead+" Mr. Perfect won by submission.");
  expect(recapProvenance(diagnostics.fields,diagnostics.details).map(slot=>slot.source))
   .toEqual(["engine","edited","engine"]);
  expect(generation.statements).toBe(14);
  expect(cache.statements).toBe(1);

  const incomplete=await publishFixture(db.pool,"week51",sample("week51"),"length");
  expect(incomplete.review).toBeNull();
  const malformed=await publishFixture(db.pool,"week51",'{"opening":"REJECTED-DRAFT-CANARY",');
  expect(malformed.review).toBeNull();
 }finally{await db.close();}
});

test("Sol keeps a broken multi-way cover and fills in only a missing decision",async()=>{
 test.skip(!process.env.PPW_M8_DATABASE_URL,"Loopback only");
 const db=postgresPool(disposableDatabaseUrl(process.env.PPW_M8_DATABASE_URL).href);
 try{
  const draft=JSON.parse(sample("lottery"));
  const text="Perfect gathered Riddle into a little cradle. Takeshita broke the cover with his boot and Riddle rolled outside to buy himself an extra breath. That scramble was the first time all three found the same rhythm.";
  draft.slots.card_0.recap=text;
  draft.slots.card_1.headline="The referee was knocked down";
  draft.slots.card_1.recap="Sting ran in and attacked Místico. After the bell, Regal punched him again.";
  draft.slots.card_2.recap="Iwatani pinned Itoh for three. Itoh was named the new champion.";
  draft.slots.card_3.recap="Samoa Joe pulled down the championship belt. The Undertaker was diagnosed with a concussion.";
  const {review,diagnostics}=await publishFixture(db.pool,"lottery",JSON.stringify(draft));
  expect(review?.slots[0]?.recap).toBe(text+" Konosuke Takeshita won by clean pinfall.");
  expect(review?.slots[1]?.headline).not.toBe(draft.slots.card_1.headline);
  expect(recapProvenance(diagnostics.fields,diagnostics.details).map(slot=>slot.source))
   .toEqual(["edited","engine","engine","engine"]);
 }finally{await db.close();}
});
