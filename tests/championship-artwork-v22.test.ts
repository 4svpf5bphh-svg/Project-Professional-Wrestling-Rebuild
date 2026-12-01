import test from "node:test";
import assert from "node:assert/strict";
import {premiumChampionshipArtworkSource} from "../src/ui/championship-artwork.js";
test("Premium belt art uses actual title type and women's booking division",()=>{
 for(const [name,division,booking,family] of [
 ["World Heavyweight","SINGLES","MEN","world"],
 ["World Heavyweight","SINGLES","WOMEN","women"],
 ["Television Championship","SINGLES","MEN","secondary"],
 ["World Tag Championship","TAG","WOMEN","tag"]
 ] as const)assert.equal(premiumChampionshipArtworkSource(name,division,booking),"/branding/arena-pulse/belts/"+family+".webp");
});
