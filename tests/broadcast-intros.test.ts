import assert from "node:assert/strict";
import test from "node:test";
import {BROADCAST_PACKAGES} from "../src/domain/broadcast-packages.js";
import {EVENT_POSTER_SKINS} from "../src/domain/event-poster-skins.js";
import {premiumIntro,televisionIntro} from "../src/domain/broadcast-intros.js";

test("standard and all nine owned television identities select their approved intro",()=>{
 assert.equal(televisionIntro(null),"arena-pulse");
 assert.equal(televisionIntro("__proto__"),"arena-pulse");
 assert.equal(televisionIntro("TERRITORY_TV"),"arena-pulse","Results Skin is independent");
 assert.deepEqual(BROADCAST_PACKAGES.map(pkg=>televisionIntro(pkg.style)),[
  "prime-time-combat","saturday-night-territory","midnight-frequency","prizefight",
  "renegade-tv","the-grand-stage","bookervision-2002","strong-style-network","lucha-fiesta",
 ]);
});

test("only an actual Vegas Lights series assignment maps to the dedicated PPV intro",()=>{
 assert.equal(premiumIntro(undefined),"premium-live");
 assert.equal(premiumIntro("unrecognized"),"premium-live");
 const dedicated=EVENT_POSTER_SKINS.filter(poster=>premiumIntro(poster.style)==="vegas-lights");
 assert.deepEqual(dedicated.map(poster=>poster.style),["VEGAS_LIGHTS"]);
 assert.equal(EVENT_POSTER_SKINS.filter(poster=>premiumIntro(poster.style)==="premium-live").length,17);
});
