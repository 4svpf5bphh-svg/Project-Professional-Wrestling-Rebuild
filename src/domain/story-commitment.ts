export type StoryKind="LAST_CHANCE"|"RETURN_MATCH"|"NUMBER_ONE_CONTENDER";
export type ContenderWeeks=4|8;
export interface ContenderStakes{
 championshipId:string;weeks:ContenderWeeks;
}
export interface StoryClause{
 kind:"LAST_CHANCE"|"RETURN_MATCH";programmeId:string;championId:string;challengerId:string;weeks:2|4;
}
export type StoryRecord={id:string;kind:StoryKind;name:string;personId:string;made:number;due:number;status:string;delta:number};
export function readStoryTerms(raw:Record<string,unknown>,ids:string[]){
 if(raw.storyClause===undefined&&raw.storyOverride===undefined)return {};
 if(typeof raw.championshipId!=="string"||raw.championshipContest!==undefined)
  throw Error("Story terms require a lineal championship match.");
 if(raw.storyOverride!==undefined){
  if(raw.storyClause!==undefined||typeof raw.storyOverride!=="string"||!/^[a-f0-9]{32}$/.test(raw.storyOverride))
   throw Error("Review the existing last chance before booking a rematch.");
  return {storyOverride:raw.storyOverride};
 }
 const c=raw.storyClause as Partial<StoryClause>|null;
 if(!c||ids.length!==2||raw.tournamentId!==undefined||raw.titleOpportunityId!==undefined||
  !c.programmeId||typeof c.programmeId!=="string"||c.programmeId.length>200||
  (c.weeks!==2&&c.weeks!==4)||(c.kind!=="LAST_CHANCE"&&c.kind!=="RETURN_MATCH")||
  !ids.includes(c.championId!)||!ids.includes(c.challengerId!)||c.championId===c.challengerId)
  throw Error("Choose two programme opponents, a title and a two or four week condition.");
 const storyClause:StoryClause={kind:c.kind,programmeId:c.programmeId,championId:c.championId!,
  challengerId:c.challengerId!,weeks:c.weeks};
 return {storyClause};
}
export function readContenderStakes(raw:Record<string,unknown>,family:"INDIVIDUAL"|"TEAMS"){
 if(raw.contenderStakes===undefined)return {};
 if(family!=="INDIVIDUAL")
  throw Error("No. 1 contender matches require an individual singles, multi-way or battle royal format.");
 if(raw.championshipId!==undefined||raw.championshipContest!==undefined||
  raw.storyClause!==undefined||raw.storyOverride!==undefined||
  raw.tournamentId!==undefined||raw.titleOpportunityId!==undefined)
  throw Error("A No. 1 contender match cannot also be a championship, tournament or cash-in match.");
 const c=raw.contenderStakes as Partial<ContenderStakes>|null;
 if(!c||typeof c!=="object"||typeof c.championshipId!=="string"||!c.championshipId.trim()||
  c.championshipId.length>200||(c.weeks!==4&&c.weeks!==8))
  throw Error("Choose a championship and a four or eight week contender window.");
 const contenderStakes:ContenderStakes={championshipId:c.championshipId,weeks:c.weeks};
 return {contenderStakes};
}
export function storyLabel(kind:StoryKind){
 return kind==="LAST_CHANCE"?"Last chance":
  kind==="NUMBER_ONE_CONTENDER"?"No. 1 contender":"Promised return match";
}
export function storySummary(row:StoryRecord){
 return storyLabel(row.kind)+" · "+row.name+" · "+row.status.toLowerCase()+" · through Y"+
  (1+Math.floor(row.due/52))+" W"+(1+row.due%52)+(row.delta?" · promotion trust "+(row.delta>0?"+":"")+row.delta:"");
}
