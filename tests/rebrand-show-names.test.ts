import assert from "node:assert/strict";
import test from "node:test";
import {rebrandShowName,rebrandStockShows} from "../src/domain/rebrand-show-names.js";

test("stock show names follow a renamed promotion's brand",()=>{
 assert.equal(rebrandShowName("Northstar Showcase","Northstar Pro","Northern Rising Wrestling"),"Northern Rising Showcase");
 assert.equal(rebrandShowName("Crown Live","Crown Pro","Royal Rumble Wrestling"),"Royal Rumble Live");
 assert.equal(rebrandShowName("RCW Uprising","Revolution Championship Wrestling","New Rise Wrestling"),"NRW Uprising");
 assert.equal(rebrandShowName("Acme Flagship","Acme","Bolt Wrestling"),"Bolt Wrestling Flagship");
 assert.equal(rebrandShowName("True North","Northstar Pro","Northern Rising Wrestling"),null);
});

test("only stock names change; player-chosen names are kept",()=>{
 const changes=rebrandStockShows("promotion-009","Northstar Pro","Northern Rising Wrestling",[
  {seriesId:"calendar-default-flagship",name:"Northstar Showcase"},
  {seriesId:"calendar-default-ppv-true-north",name:"True North"},
  {seriesId:"custom-1",name:"Northstar Nights"}
 ]);
 assert.deepEqual(changes,[{seriesId:"calendar-default-flagship",from:"Northstar Showcase",name:"Northern Rising Showcase"}]);
});
