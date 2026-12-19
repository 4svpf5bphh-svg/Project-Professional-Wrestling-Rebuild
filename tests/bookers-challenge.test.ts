import test from "node:test";
import assert from "node:assert/strict";
import {BOOKERS_CHALLENGES,bookersChallenge,bookersChallengeIndex} from "../src/domain/bookers-challenge.js";
import {bookersChallengeMetSql} from "../src/db/bookers-challenge.js";

test("Booker's Challenge rotates through every goal before repeating",()=>{
 const six=new Set(Array.from({length:6},(_,i)=>bookersChallengeIndex(40+i)));
 assert.equal(six.size,BOOKERS_CHALLENGES.length);
 assert.equal(bookersChallenge(1,1).id,BOOKERS_CHALLENGES[2]!.id);
 assert.deepEqual(bookersChallenge(2,1),bookersChallenge(2,1));
});
test("the SQL judge lists the challenges in the same order as the domain",()=>{
 const sql=bookersChallengeMetSql("$1","$2","$3","$4");
 assert.match(sql,/mod\(\(\(\$3::integer-1\)\*52\+\$4::integer-1\)\*5\+2,6\)/);
 assert.equal((sql.match(/WHEN \d THEN/g)??[]).length,BOOKERS_CHALLENGES.length);
});
