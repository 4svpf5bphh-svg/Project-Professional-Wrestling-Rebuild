import assert from "node:assert/strict";
import test from "node:test";
import {rosterBalance,rosterBalanceAdvice} from "../src/domain/roster-balance.js";
const split=(mf:number,mh:number,wf:number,wh:number)=>[{division:"MEN" as const,faces:mf,heels:mh},{division:"WOMEN" as const,faces:wf,heels:wh}];
test("tweeners never tip a roster's balance",()=>{
 assert.deepEqual(rosterBalance([{division:"MEN",alignment:"FACE"},{division:"MEN",alignment:"TWEENER"},{division:"WOMEN",alignment:"HEEL"}]),split(1,0,0,1));
});
test("the Right Hand flags a lopsided roster in their own voice and leaves an even one alone",()=>{
 assert.equal(rosterBalanceAdvice(split(5,5,4,3),"BRICK"),null);
 assert.equal(rosterBalanceAdvice(split(5,4,4,1),"BRICK"),null,"9 to 5 is workable");
 assert.equal(rosterBalanceAdvice(split(1,0,1,0),"BRICK"),null,"Too few signed to judge");
 assert.match(rosterBalanceAdvice(split(6,3,4,2),"BRICK")!,/^Boss, we’ve got ten faces and only five heels\. Turn at least one face or sign another heel\./);
 assert.match(rosterBalanceAdvice(split(2,6,1,4),"SYBLE")!,/^Darling, ten heels to three faces .* Turn at least two heels, or recruit another face\./);
 assert.match(rosterBalanceAdvice(split(5,6,3,0),"BRICK")!,/isn’t a single heel in our women’s division/);
 assert.match(rosterBalanceAdvice(split(0,8,3,3),"SYBLE")!,/men’s division has no faces/);
});
