/** A tournament is a three-bout elimination structure, not a second
 * match simulator. Draw order is user-seeded; actual winners come from
 * canonical certified show receipts only.
 */
export const TOURNAMENT_FORMATS=["SINGLES_ELIMINATION","TAG_ELIMINATION","ROUND_ROBIN"] as const;
export type TournamentFormat=typeof TOURNAMENT_FORMATS[number];
export type TournamentSize=4|6|8;
export type TournamentBoutNo=1|2|3|4|5|6|7|8|9|10|11|12|13|14|15;
export function tournamentFinalBoutNo(size:TournamentSize):3|7{
 return size===8?7:3;
}
export function tournamentOpeningPairings(entrants:readonly string[]){
 if(![4,8].includes(entrants.length)||new Set(entrants).size!==entrants.length||
  entrants.some(p=>typeof p!=="string"||!p||p.length>200))
  throw new Error("Choose four or eight distinct tournament entrants");
 if(entrants.length===4)return seededSemifinals(entrants);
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
export function tournamentBoutLabel(size:TournamentSize,n:number){
 if(n===tournamentFinalBoutNo(size))return "Final";
 if(size===8&&n<=4)return "Quarterfinal "+n;
 if(size===8&&n>=5&&n<=6)return "Semifinal "+(n-4);
 if(size===4&&n<=2)return "Semifinal "+n;
 return "Unknown round";
}
export function tournamentAdvancement(size:TournamentSize){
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
export function isTournamentFixtureNo(n:unknown,format:unknown):n is TournamentBoutNo{
 return format==="ROUND_ROBIN"?
  typeof n==="number"&&Number.isInteger(n)&&n>=1&&n<=15:isTournamentBoutNo(n);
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

export function competitionFixtures(format:TournamentFormat,entrants:readonly string[]){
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
