import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {approvedPortraitOverlay} from "../src/ui/approved-portrait-overlays.js";
import {portraitCredit,portraitSource} from "../src/ui/wrestler-portrait.js";
test("verified wrestler portraits use credited Commons sources",()=>{
 for(const name of ["Roman Reigns","Cody Rhodes","Rhea Ripley","CM Punk","Will Ospreay","Jon Moxley","Bryan Danielson","Adam Page","AJ Styles","Kazuchika Okada","Mercedes Moné","Samoa Joe","Hiroshi Tanahashi","Bianca Belair","Sami Zayn","John Cena"]){
  const info=portraitCredit(name);
  assert.ok(info?.file);
  assert.ok(info?.author);
  assert.match(portraitSource(name)!,/^https:\/\/commons\.wikimedia\.org\/wiki\/Special:FilePath\//);
 }
});
test("unknown wrestler identity does not silently borrow someone else's portrait",()=>{
 assert.equal(portraitSource("A Generated Wrestler"),null);
 assert.equal(portraitCredit("Not A Real Person"),null);
});

test("documented ring-name aliases resolve to the same genuine credited photo",()=>{
 for(const [alias,identity] of [
  ["Sasha Banks","Mercedes Moné"],["Dean Ambrose","Jon Moxley"],
  ["Daniel Bryan","Bryan Danielson"],["Tyler Black","Seth Rollins"],
  ["The American Nightmare","Cody Rhodes"],["The Rainmaker","Kazuchika Okada"],["Adam Page","Hangman Adam Page"]
 ]){
  assert.equal(portraitSource(alias),portraitSource(identity));
  assert.deepEqual(portraitCredit(alias),portraitCredit(identity));
 }
});
test("portrait widths are bounded without database requests",()=>{
 assert.match(portraitSource("Cody Rhodes",999)!,/width=420$/);
 assert.match(portraitSource("Cody Rhodes",1)!,/width=100$/);
});

test("batch of 25 credited AEW wrestler portraits resolves to individual source files",()=>{
 const names=["jade cargill","thunder rosa","brody king","dante martin","darius martin","eddie kingston","harley cameron","jamie hayter","jay white","juice robinson","julia hart","jun akiyama","konosuke takeshita","kota ibushi","kyle fletcher","leila grey","marina shafir","matt menard","ricochet","riho","saraya","serena deeb","yuka sakazaki","skye blue","angelo parker"];
 assert.equal(names.length,25);
 const files=new Set<string>();
 for(const name of names){const credit=portraitCredit(name);assert.ok(credit?.file,name);assert.equal(credit.license,"CC BY-SA 4.0");assert.ok(!files.has(credit.file),name);files.add(credit.file);assert.ok(portraitSource(name));}
});

test("25 Diego Serrano wrestler photographs have unique credited Wikimedia Commons files",()=>{
 const names=["alexa bliss","angelo dawkins","asuka","austin theory","b-fab","bayley","bobby lashley","braun strowman","bray wyatt","brock lesnar","bubba ray dudley","candice lerae","carmelo hayes","charlotte flair","chelsea green","dakota kai","damian priest","dominik mysterio","drew mcintyre","finn bálor","giulia","gunther","ivy nile","iyo sky","jacob fatu"];
 assert.equal(names.length,25);
 const files=new Set<string>();
 for(const name of names){const credit=portraitCredit(name);assert.ok(credit?.file,name);assert.equal(credit.author,["bobby lashley","bray wyatt"].includes(name)?"diegofernandophotography":"Diego Serrano");assert.equal(credit.license,"CC BY 2.0");assert.ok(!files.has(credit.file),name);files.add(credit.file);assert.ok(portraitSource(name));}
});

test("second 25-photo batch resolves unique credited WWE wrestler identities",()=>{
 const names=["akam","jaida parker","jey uso","jimmy uso","joe hendry","kairi sane","karrion kross","kevin owens","la knight","liv morgan","logan paul","lyra valkyria","michin","montez ford","naomi","nia jax","nikki bella","penta","r-truth","randy orton","raquel rodriguez","rey mysterio","rezar","roxanne perez","stephanie vaquer"];
 assert.equal(names.length,25);
 const files=new Set<string>();
 for(const name of names){const credit=portraitCredit(name);assert.ok(credit?.file,name);assert.equal(credit.author,["bobby lashley","bray wyatt"].includes(name)?"diegofernandophotography":"Diego Serrano");assert.equal(credit.license,"CC BY 2.0");assert.ok(!files.has(credit.file),name);files.add(credit.file);assert.ok(portraitSource(name));}
});

test("unresolved identities cannot borrow an unrelated photograph",()=>{
 for(const name of ["Completely Fictional Wrestler","Not A Real Person","Unlisted Ring Identity"]){
  assert.equal(portraitCredit(name),null,name);
  assert.equal(portraitSource(name),null,name);
 }
 assert.ok(portraitSource("santos escobar"));
});
test("original Commons creator identity is credited accurately",()=>{
 for(const [name,author] of Object.entries({"jeff hardy":"EGGE","matt hardy":"EGGE","bobby lashley":"diegofernandophotography","bray wyatt":"diegofernandophotography"}))
  assert.equal(portraitCredit(name)?.author,author,name);
});
test("verified Nakamura file is independent of batch photographer assumption",()=>{assert.equal(portraitCredit("Shinsuke Nakamura")?.file,"Shinsuke Nakamura 2024 (cropped).jpg");assert.equal(portraitCredit("Shinsuke Nakamura")?.author,"Carter Sterling");});

test("25 new portrait candidates are unique and resolve to accountable photo sources",()=>{
 const names=["orange cassidy","toni storm","swerve strickland","mjf",
  "willow nightingale","chris jericho","rey fenix","adam cole",
  "claudio castagnoli","hikaru shida","kris statlander","zack sabre jr.",
  "jeff hardy","matt hardy","aj lee","jordynne grace","bandido",
  "matt cardona","nic nemeth","christian cage","athena","pac",
  "darby allin","cash wheeler","dax harwood"];
 assert.equal(names.length,25);
 const files=new Set<string>();
 for(const name of names){
  const info=portraitCredit(name);
  assert.ok(info?.file, name+" needs original file");
  assert.ok(info.author?.trim(),name+" needs real creator attribution");
  assert.match(info.license,/^(CC0|CC BY 2.0|CC BY-SA (2.0|3.0|4.0))$/);
  assert.equal(files.has(info.file),false,name+" must not reuse another portrait");
  files.add(info.file);
  assert.match(portraitSource(name)!,/^https:\/\/commons\.wikimedia\.org\/wiki\/Special:FilePath\//);
 }
});
test("renamed wrestlers and ring-name variants keep the same photo attribution",()=>{
 for(const [alias,person] of [
  ['"Hangman" Adam Page',"Hangman Adam Page"],["Dolph Ziggler","Nic Nemeth"],
  ["Cesaro","Claudio Castagnoli"],["Rey Fénix","Rey Fenix"],
  ["Zack Sabre Jr","Zack Sabre Jr."],["Christian","Christian Cage"]
 ]){
  assert.deepEqual(portraitCredit(alias),portraitCredit(person),alias);
  assert.equal(portraitSource(alias),portraitSource(person));
 }
});

test("18 newly verified prominent missing wrestlers have unique credited photographs",()=>{
 const names=["tiffany stratton","trick williams","the miz","kofi kingston","ilja dragunov","bron breakker","zoey stark","solo sikoa","andrade","xavier woods","sheamus","zelina vega","grayson waller","tama tonga","dragon lee","ludwig kaiser","chad gable","otis"];
 assert.equal(names.length,18);
 const files=new Set<string>();
 for(const name of names){
  const credit=portraitCredit(name);
  assert.ok(credit?.file,name);
  assert.ok(credit.author.length>1,name);
  assert.ok(!files.has(credit.file),name);
  files.add(credit.file);
  assert.match(portraitSource(name)!,/^https:\/\/commons\.wikimedia\.org\/wiki\/Special:FilePath\//);
 }
 assert.equal(portraitCredit("Trick Williams")?.license,"CC BY 4.0");
 for(const [alias,canonical] of [["Otis Dozovic","Otis"],["Andrade El Idolo","Andrade"],["Marcel Barthel","Ludwig Kaiser"]])
  assert.equal(portraitSource(alias),portraitSource(canonical));
});

test("nine new licensed portrait sources have matching ring identity and aliases",()=>{
 const names=["tonga loa","carlito","britt baker","mariah may","daniel garcia","kyle o'reilly","powerhouse hobbs","natalya","cedric alexander"];
 assert.equal(names.length,9);
 const seen=new Set<string>();
 for(const name of names){
  const credit=portraitCredit(name);
  assert.ok(credit?.author,name);
  assert.ok(credit?.license,name);
  assert.ok(credit?.file,name);
  assert.equal(seen.has(credit.file),false,name);
  seen.add(credit.file);
  assert.ok(portraitSource(name));
 }
 for(const [alias,real] of [["Tanga Loa","Tonga Loa"],["Blake Monroe","Mariah May"],
  ["Will Hobbs","Powerhouse Hobbs"],["Nattie Neidhart","Natalya"]])
  assert.deepEqual(portraitCredit(alias),portraitCredit(real));
});

test("38 real Genesis wrestler identities resolve unique Commons portraits with creator credits",()=>{
 const newest=["Mike Bailey","Adam Priest","Blake Christian","Lee Moriarty","Lio Rush","Rocky Romero","Shane Haste","Chris Bey","Alan Angels","Gringo Loco","Luke Jacobs","Mance Warner","Esfinge","Megan Bayne","Mina Shirakawa","Queen Aminata","Dani Luna","Thekla","Xia Brookside","Masha Slamovich","Indi Hartwell","Jody Threat","Syuri","AZM","Mei Seira","Natsuko Tora","Momo Watanabe","Konami","Suzu Suzuki","Rina Yamashita","Saya Iida","Momo Kohgo","Maika","HANAKO","Lana Austin","Trish Adora","Mayu Iwatani","Shotzi Blackheart"];
 assert.equal(newest.length,38);
 const files=new Set<string>();
 for(const name of newest){
  const credit=portraitCredit(name);
  assert.ok(credit?.file,name);
  assert.ok(credit.author.length>2,name);
  assert.match(credit.license,/^CC BY(?:-SA)? (?:2\.0|4\.0)$/);
  assert.equal(files.has(credit.file),false,name);
  files.add(credit.file);
  assert.ok(portraitSource(name));
 }
 for(const [alias,canonical] of [
  ["Shotzi","Shotzi Blackheart"],["Speedball Mike Bailey","Mike Bailey"],
  ["Aminata","Queen Aminata"]
 ])assert.deepEqual(portraitCredit(alias),portraitCredit(canonical));
});

test("verified existing Genesis ring-name changes reuse the exact photographer source",()=>{
 for(const [genesis,current] of [
  ["Nattie","Natalya"],["Paige","Saraya"],["Andrade El Ídolo","Andrade"]
 ]){
  assert.deepEqual(portraitCredit(genesis),portraitCredit(current),genesis);
  assert.equal(portraitSource(genesis),portraitSource(current),genesis);
 }
 assert.notDeepEqual(portraitCredit("Paige"),portraitCredit("Kenzie Paige"));
});


test("every stable-ID overlay matches the historical approvals or retained portrait receipt",()=>{
 const paths=[
  "OWNER-APPROVAL-20261215.json",
  "OWNER-APPROVAL-VIKINGO.json",
  "OWNER-APPROVAL-FINAL-RETAINED.json"
 ];
 const approvals=paths.flatMap(path=>JSON.parse(readFileSync("docs/development/mpr10-1/portraits/"+path,"utf8")).items) as {stable_id:string;sha256:string;approved:boolean}[];
 const overlays=JSON.parse(readFileSync("src/ui/approved-portrait-overlays.json","utf8")) as Record<string,{sha256:string;path:string}>;
 const approved=approvals.filter(a=>a.approved);
 assert.equal(approved.length,194);
 assert.equal(new Set(approved.map(a=>a.stable_id)).size,194);
 const retainedFolder="docs/development/mpr10-1/portraits/";
 const retained=JSON.parse(readFileSync(retainedFolder+"RETAINED-PORTRAIT-INTEGRATION.json","utf8")).items as {
  stable_id:string;sha256:string;source_page:string;licence:string;
 }[];
 const roster=readFileSync(retainedFolder+"FINAL-RETAINED-WORKLIST.csv","utf8");
 const rosterIds=new Set([...roster.matchAll(/^(person-\d+),/gm)].map(row=>row[1]));
 assert.equal(rosterIds.size,94);
 for(const item of retained){
  assert.ok(rosterIds.has(item.stable_id),item.stable_id);
  assert.equal(approvedPortraitOverlay(item.stable_id)?.source,item.source_page,item.stable_id);
  assert.equal(approvedPortraitOverlay(item.stable_id)?.licence,item.licence,item.stable_id);
 }
 const ownerBatch=JSON.parse(readFileSync("data/mpr11-portrait-artwork-manifest.json","utf8")).portraits as {
  stableId:string;bundleSha256:string;inputSha256:string;path:string;
 }[];
 assert.equal(ownerBatch.length,38);
 assert.equal(approved.length+retained.length,197);
 for(const item of ownerBatch){
  const entry=approvedPortraitOverlay(item.stableId);
  assert.equal(entry?.path,item.path);
  assert.match(item.inputSha256,/^[0-9a-f]{64}$/);
  assert.equal(entry?.author,"Photographer unverified");
  assert.equal(entry?.licence,"Redistribution rights unverified");
 }
 const integrated=[...approved,...retained,...ownerBatch.map(item=>({
  stable_id:item.stableId,sha256:item.bundleSha256
 }))];
 assert.equal(new Set(integrated.map(item=>item.stable_id)).size,integrated.length);
 assert.equal(Object.keys(overlays).length,integrated.length);
 assert.equal(new Set(Object.values(overlays).map(entry=>entry.sha256)).size,integrated.length);
 assert.equal(new Set(Object.values(overlays).map(entry=>entry.path)).size,integrated.length);
 const credits=readFileSync("apps/web/public/approved-portrait-credits.html","utf8");
 for(const a of integrated){
  const overlay=approvedPortraitOverlay(a.stable_id);
  assert.ok(overlay,a.stable_id);
  assert.equal(overlay.sha256,a.sha256,a.stable_id);
  assert.ok(credits.includes(`id="${a.stable_id}"`),"Attribution entry: "+a.stable_id);
  assert.equal(createHash("sha256").update(readFileSync("apps/web/public"+overlay.path)).digest("hex"),a.sha256,a.stable_id);
  assert.equal(portraitSource("Unknown display name",220,a.stable_id),overlay.path,a.stable_id);
 }
});
