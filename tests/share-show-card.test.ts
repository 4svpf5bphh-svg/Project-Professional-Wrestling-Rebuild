import test from "node:test";
import assert from "node:assert/strict";
import {shareCardEntries,shareCardFileName,shareCardPalette,shareCardStars,SHARE_CARD_MAX_ENTRIES}
 from "../src/domain/share-show-card.js";
import {EVENT_POSTER_SKINS} from "../src/domain/event-poster-skins.js";

test("every owned poster skin has a show card palette",()=>{
 const fallback=shareCardPalette(null);
 for(const skin of EVENT_POSTER_SKINS)assert.notDeepEqual(shareCardPalette(skin.style),fallback,skin.style);
 assert.deepEqual(shareCardPalette("UNKNOWN"),fallback);
});
test("long cards keep the main event, stars show only when certified",()=>{
 const entries=Array.from({length:13},(_,i)=>({type:"MATCH" as const,headline:"M"+i,crowdResponse:60,stars:3,main:i===12}));
 const kept=shareCardEntries(entries);
 assert.equal(kept.length,SHARE_CARD_MAX_ENTRIES);
 assert.equal(kept.at(-1)!.headline,"M12");
 assert.equal(shareCardStars(4.25),"4.25★");
 assert.equal(shareCardStars(null),"");
 assert.equal(shareCardFileName({promotionName:"AEW",showName:"Dynamite!",year:1,week:4}),"aew-dynamite-y1-w4.png");
});
