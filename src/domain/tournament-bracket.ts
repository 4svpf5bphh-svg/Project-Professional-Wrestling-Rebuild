/** A tournament is a three-bout elimination structure, not a second
 * match simulator. Draw order is user-seeded; actual winners come from
 * canonical certified show receipts only.
 */
export const TOURNAMENT_FORMATS=["SINGLES_ELIMINATION","TAG_ELIMINATION","ROUND_ROBIN","TWO_BLOCKS"] as const;
export type TournamentFormat=typeof TOURNAMENT_FORMATS[number];
export type TournamentSize=4|6|8|16;
export type TournamentBoutNo=1|2|3|4|5|6|7|8|9|10|11|12|13|14|15;
export function tournamentFinalBoutNo(size:TournamentSize,format?:TournamentFormat):3|7|15{
 return format==="TWO_BLOCKS"||size===16?15:size===8?7:3;
}
export function tournamentOpeningPairings(entrants:readonly string[]){
 if(![4,8,16].includes(entrants.length)||new Set(entrants).size!==entrants.length||
  entrants.some(p=>typeof p!=="string"||!p||p.length>200))
  throw new Error("Choose four or eight distinct tournament entrants, or a full sixteen");
 if(entrants.length===4)return seededSemifinals(entrants);
 if(entrants.length===16)return [0,7,3,4,1,6,2,5].map(seed=>
  [entrants[seed]!,entrants[15-seed]!] as const);
 return [[entrants[0]!,entrants[7]!],
  [entrants[3]!,entrants[4]!],[entrants[1]!,entrants[6]!],
  [entrants[2]!,entrants[5]!]] as const;
}
export function tournamentInitialBouts(entrants:readonly string[]){
 const opening=tournamentOpeningPairings(entrants);
 return Array.from({length:entrants.length-1},(_,i)=>({
  n:i+1,a:opening[i]?.[0]??null,b:opening[i]?.[1]??null
 }));
}
export function tournamentBoutLabel(size:TournamentSize,n:number,format?:TournamentFormat){
 if(n===tournamentFinalBoutNo(size,format))return "Final";
 if(format==="TWO_BLOCKS")return n<=12?"Block "+(n<=6?"A":"B")+" · Fixture "+((n-1)%6+1):
  "Crossover semifinal "+(n-12);
 if(size===16&&n<=8)return "Round of 16 · Bout "+n;
 if(size===16&&n<=12)return "Quarterfinal "+(n-8);
 if(size===16&&n<=14)return "Semifinal "+(n-12);
 if(size===8&&n<=4)return "Quarterfinal "+n;
 if(size===8&&n>=5&&n<=6)return "Semifinal "+(n-4);
 if(size===4&&n<=2)return "Semifinal "+n;
 return "Unknown round";
}
export function tournamentAdvancement(size:TournamentSize){
 if(size===16)return [[1,2,9],[3,4,10],[5,6,11],[7,8,12],[9,10,13],[11,12,14],[13,14,15]] as const;
 return size===4?[[1,2,3]] as const:
  [[1,2,5],[3,4,6],[5,6,7]] as const;
}
export function seededSemifinals(entrants:readonly string[]){
 if(entrants.length!==4||new Set(entrants).size!==4||
  entrants.some(p=>typeof p!=="string"||!p||p.length>200))
  throw new Error("Choose four distinct tournament entrants");
 return [[entrants[0]!,entrants[3]!],
         [entrants[1]!,entrants[2]!]] as const;
}
export function isTournamentBoutNo(n:unknown):n is 1|2|3|4|5|6|7{
 return typeof n==="number"&&Number.isInteger(n)&&n>=1&&n<=7;
}
export function isTournamentFixtureNo(n:unknown):n is TournamentBoutNo{
 return typeof n==="number"&&Number.isInteger(n)&&n>=1&&n<=15;
}
export function isTournamentBlockBout(format:unknown,boutNo:unknown){
 return format==="ROUND_ROBIN"||format==="TWO_BLOCKS"&&typeof boutNo==="number"&&boutNo<=12;
}
export function verifiedTournamentWinner(a:string,b:string,
 bookedSides:readonly {sideId:string;personIds:readonly string[]}[],
 actualWinnerSide:string|null){
 if(!a||!b||a===b||bookedSides.length!==2||
  bookedSides.some(s=>s.personIds.length!==1)||
  new Set(bookedSides.flatMap(s=>s.personIds)).size!==2||
  !bookedSides.some(s=>s.sideId===actualWinnerSide)||
  ![a,b].every(p=>bookedSides.some(s=>s.personIds[0]===p)))
  throw new Error("Certified tournament match does not match the bracket");
 const winner=bookedSides.find(s=>s.sideId===actualWinnerSide)!.personIds[0]!;
 return {winner,loser:winner===a?b:a};
}

export function competitionFixtures(format:TournamentFormat,entrants:readonly string[]):
 {n:number;a:string|null;b:string|null;round:number|null}[]{
 if(format==="TWO_BLOCKS"){
  if(entrants.length!==8||new Set(entrants).size!==8)
   throw new Error("Choose eight distinct wrestlers for the two blocks");
  const blockA=competitionFixtures("ROUND_ROBIN",entrants.slice(0,4));
  const blockB=competitionFixtures("ROUND_ROBIN",entrants.slice(4)).map(b=>({...b,n:b.n+6}));
  return [...blockA,...blockB,...[13,14,15].map(n=>({n,a:null,b:null,round:n===15?5:4}))];
 }
 if(format!=="ROUND_ROBIN")return tournamentInitialBouts(entrants).map(b=>({...b,round:null}));
 if(![4,6].includes(entrants.length)||new Set(entrants).size!==entrants.length||
  entrants.some(id=>typeof id!=="string"||!id||id.length>200))
  throw new Error("Choose four or six distinct block entrants");
 const rotation=[...entrants];
 const fixtures:{n:number;a:string;b:string;round:number}[]=[];
 for(let round=1;round<entrants.length;round++){
  for(let side=0;side<entrants.length/2;side++){
   fixtures.push({n:fixtures.length+1,a:rotation[side]!,
    b:rotation[entrants.length-1-side]!,round});
  }
  rotation.splice(1,0,rotation.pop()!);
 }
 return fixtures;
}
export interface BlockFixtureResult{
 a:string;b:string;winner:string|null;complete:boolean;noContest?:boolean;
}
export function roundRobinStandings(seeding:readonly string[],fixtures:readonly BlockFixtureResult[]){
 const rows=seeding.map((id,i)=>({id,seed:i+1,wins:0,draws:0,losses:0,noContests:0,points:0,tiePoints:0}));
 const byId=new Map(rows.map(r=>[r.id,r]));
 const complete=fixtures.filter(f=>f.complete);
 for(const fixture of complete){
  const a=byId.get(fixture.a),b=byId.get(fixture.b);
  if(!a||!b||a===b||fixture.winner!==null&&fixture.winner!==a.id&&fixture.winner!==b.id)
   throw new Error("Invalid certified block fixture");
  if(fixture.noContest){a.noContests++;b.noContests++;}
  else if(fixture.winner===null){a.draws++;b.draws++;a.points++;b.points++;}
  else{
   const winner=fixture.winner===a.id?a:b;
   winner.wins++;winner.points+=2;
   (winner===a?b:a).losses++;
  }
 }
 for(const fixture of complete){
  const a=byId.get(fixture.a)!,b=byId.get(fixture.b)!;
  if(a.points!==b.points||fixture.noContest)continue;
  if(fixture.winner===null){a.tiePoints++;b.tiePoints++;}
  else byId.get(fixture.winner)!.tiePoints+=2;
 }
 return rows.sort((a,b)=>b.points-a.points||b.tiePoints-a.tiePoints||b.wins-a.wins||a.seed-b.seed);
}
export const roundRobinRules=
 "Win 2 points, time-limit draw 1 each, loss or medical no-contest 0. Ties go to points between the tied entrants, then most wins, then the original seed.";
