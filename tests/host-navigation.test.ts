import test from "node:test";
import assert from "node:assert/strict";
import {HOST_SECTIONS,hostSectionHash,readHostSection,
 contractAttentionHash,readContractFocus,plannerCardHash,backstageUnreadHash,
 bookingHistoryState,readBookingHistory,readBookingProgrammeFocus}
 from "../src/web/host-navigation.js";
test("every workspace is addressable and all routes avoid private credentials",()=>{
 for(const item of HOST_SECTIONS){
  assert.equal(readHostSection(hostSectionHash(item.id)),item.id);
  assert.equal(hostSectionHash(item.id).includes("token"),false);
 }
 assert.equal(HOST_SECTIONS.filter(s=>"primary" in s&&s.primary).length,5);
 assert.equal(readHostSection("#/admin"),"admin"); // Shell and server enforce operator ownership.
});
test("malformed section deep links resolve to the safe default",()=>{
 for(const bad of ["","#/roster?player=x","#/../secret",
  "#/roster/secret","#/ROSTER","#/contracts%00"])
  assert.equal(readHostSection(bad),"home");
});

test("Admin is a private route protected by the host",()=>{
 assert.equal(readHostSection("#/admin"),"admin");
 assert.equal(readHostSection("#/admin?token=secret"),"home");
});

test("direct tabs, More and workspace routes account for every desk",async()=>{
 const {HOST_PRIMARY_NAV,HOST_MORE_GROUPS,navTabForSection}=await import("../src/web/host-navigation.js");
 assert.deepEqual(HOST_PRIMARY_NAV.map(tab=>[tab.label,tab.landing]),[
  ["Home","home"],["Book","book"],["Roster","roster"],["World","industry"],
 ]);
 const destinations=HOST_MORE_GROUPS.flatMap(group=>group.destinations.map(([section])=>section));
 assert.equal(destinations.length,new Set(destinations).size);
 const workspaceRoutes=["business-activity","business-events","business-territories",
  "hall-of-fame","annual-awards","world-moments"] as const;
 for(const route of workspaceRoutes){
  assert.ok(!destinations.includes(route));
  assert.equal(readHostSection(hostSectionHash(route)),route);
 }
 assert.deepEqual(new Set([...destinations,...HOST_PRIMARY_NAV.map(tab=>tab.landing),"card",...workspaceRoutes]),
  new Set(HOST_SECTIONS.map(section=>section.id).filter(id=>id!=="showtime")));
 // Showtime remains addressable solely for authorised legacy bookmarks.
 assert.equal(readHostSection("#/showtime"),"showtime");
 assert.ok(!destinations.includes("showtime"));
 assert.ok(destinations.includes("admin"));
 for(const tab of HOST_PRIMARY_NAV){
  for(const section of tab.sections)assert.equal(navTabForSection(section),tab.key);
 }
 assert.equal(navTabForSection("backstage"),"more");
 assert.equal(readHostSection("#/industry/legends"),"legends");
 assert.equal(readHostSection("#/business/ratings"),"business");
});

test("Home alerts deep-link to the right contract queue without revealing wrestler IDs",()=>{
 assert.equal(contractAttentionHash("EXPIRING"),"#/contracts/expiring");
 assert.equal(contractAttentionHash("PENDING"),"#/contracts/pending");
 for(const focus of ["EXPIRING","PENDING"] as const){
  const url=contractAttentionHash(focus);
  assert.equal(readHostSection(url),"contracts");
  assert.equal(readContractFocus(url),focus);
 }
 assert.equal(readContractFocus("#/contracts"),"ATTENTION");
 for(const bad of ["#/contracts/other","#/contracts/expiring?person=123",
  "#/contracts/pending/secret","#/contracts/%2e%2e"]){
  assert.equal(readHostSection(bad),"home");
  assert.equal(readContractFocus(bad),"ATTENTION");
 }
});

test("Home alerts open the unfinished card or unread inbox without exposing identities",()=>{
 assert.equal(plannerCardHash,"#/planner/card");
 assert.equal(backstageUnreadHash,"#/backstage/unread");
 assert.equal(readHostSection(plannerCardHash),"planner");
 assert.equal(readHostSection(backstageUnreadHash),"backstage");
 for(const bad of ["#/planner/card/person-3","#/backstage/unread?name=John",
  "#/backstage/unread/secret","#/planner/card#token"])
  assert.equal(readHostSection(bad),"home");
});

test("private selected-card history survives a reload but never crosses promotion or World",()=>{
 const state=bookingHistoryState("w1","mine","ppv-night");
 assert.equal(readHostSection("#/card"),"card");
 assert.equal(readBookingHistory(state,"w1","mine"),"ppv-night");
 assert.equal(readBookingHistory(state,"w1","rival"),null);
 assert.equal(readBookingHistory(state,"w2","mine"),null);
 assert.equal(readBookingHistory(null,"w1","mine"),null);
 assert.equal(readBookingHistory({ppwBooking:{worldId:"w1",promotionId:"mine",
  showId:""}}, "w1","mine"),null);
 assert.equal(readBookingHistory({ppwBooking:{worldId:"w1",promotionId:"mine",
  showId:"x".repeat(201)}}, "w1","mine"),null);
 assert.throws(()=>bookingHistoryState("w1","mine",""));
 assert.equal("#/card".includes("ppv-night"),false);
});

test("Programme to booking focus survives iPhone history navigation without crossing managers",()=>{
 const state=bookingHistoryState("shared","cwa","ascension",{
  programmeId:"joe-riddle",ideaKind:"CONFRONTATION"});
 assert.equal(readBookingHistory(state,"shared","cwa"),"ascension");
 assert.deepEqual(readBookingProgrammeFocus(state,"shared","cwa"),{
  programmeId:"joe-riddle",ideaKind:"CONFRONTATION"});
 assert.equal(readBookingProgrammeFocus(state,"shared","other-manager"),null);
 assert.equal(readBookingProgrammeFocus(state,"other-world","cwa"),null);
 assert.equal(readBookingProgrammeFocus(bookingHistoryState("shared","cwa","ascension"),
  "shared","cwa"),null);
 assert.equal(readBookingProgrammeFocus({
  ppwBooking:{...state.ppwBooking,programmeId:""}}, "shared","cwa"),null);
 assert.throws(()=>bookingHistoryState("shared","cwa","ascension",{programmeId:""}));
 assert.throws(()=>bookingHistoryState("shared","cwa","ascension",{
  programmeId:"joe-riddle",ideaKind:"X".repeat(100)}));
 assert.equal("#/card".includes("joe-riddle"),false);
});

test("a saved Story Blueprint beat survives only the owner's scoped private card history",()=>{
 const focus={programmeId:"joe-riddle",
  blueprintBeat:{blueprintId:"SLOW_BURN_VILLAIN",beatId:"resent"}};
 const state=bookingHistoryState("world","cwa","ascension",focus);
 assert.deepEqual(readBookingProgrammeFocus(state,"world","cwa"),focus);
 assert.equal(readBookingProgrammeFocus(state,"world","rival"),null);
 assert.equal(readBookingProgrammeFocus(state,"other-world","cwa"),null);
 assert.equal("#/card".includes(focus.blueprintBeat.beatId),false);
 assert.throws(()=>bookingHistoryState("world","cwa","ascension",{
  programmeId:"joe-riddle",blueprintBeat:{blueprintId:"",beatId:"resent"}}));
 assert.throws(()=>bookingHistoryState("world","cwa","ascension",{
  programmeId:"joe-riddle",blueprintBeat:{blueprintId:"SLOW_BURN_VILLAIN",beatId:"x".repeat(81)}}));
 const forged={ppwBooking:{...state.ppwBooking,
  blueprintBeat:{blueprintId:"SLOW_BURN_VILLAIN",beatId:null}}};
 assert.equal(readBookingProgrammeFocus(forged,"world","cwa"),null);
});
