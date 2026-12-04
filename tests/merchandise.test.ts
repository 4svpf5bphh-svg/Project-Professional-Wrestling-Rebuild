import assert from "node:assert/strict";
import test from "node:test";
import {merchandiseSale} from "../src/domain/merchandise.js";
import {merchandiseAskingPremium} from "../src/domain/contract-economics.js";

test("strong characters sell more to the same audience, and a certified spotlight adds bounded demand",()=>{
 const quiet={personId:"worker",overness:64,recognition:60,gimmickReception:42,momentum:56,recentFollowing:0};
 const connected={...quiet,gimmickReception:84};
 const sale=(performer:typeof quiet&{spotlight?:number},attendance=500,reach=48)=>
  merchandiseSale(attendance,reach,[performer],"LIVE");
 assert.ok(sale(connected).gross>sale(quiet).gross);
 assert.ok(sale(connected,5000,75).gross>sale(connected).gross);
 const spike=sale({...connected,spotlight:1});
 assert.ok(spike.gross>sale(connected).gross);
 assert.deepEqual(spike,sale({...connected,spotlight:100}),"One appearance has a finite commercial lift");
 assert.ok(spike.sellers[0]!.amount<=spike.gross);
 assert.ok(spike.cost>0&&spike.cost<spike.gross);
 assert.deepEqual(sale(connected,0),{gross:0,cost:0,sellers:[]});
 assert.equal(merchandiseAskingPremium(null),0);
 assert.equal(merchandiseAskingPremium(.5),.03);
 assert.equal(merchandiseAskingPremium(2),.06);
});
