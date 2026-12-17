import type {PromoterStatement} from "./promoter-dialogue.js";

export const pressCategories={
 PROMOTE:"Promote Company",SHOT:"Take a Shot",PROMISE:"Make Public Promise",
 BRIDGES:"Build Bridges",SPECULATION:"Stir Speculation",
} as const;
export type PressCategory=keyof typeof pressCategories;
export type PromiseMetric="TV"|"QUALITY"|"SELLOUT"|"STAR"|"STANDING";
export type PromiseTarget={metric:PromiseMetric;due:number;label:string;showId?:string;personId?:string;capacity?:number};
export type PressOption={
 id:string;category:PressCategory;label:string;text:string;evidence:string;
 targetId:string;targetName:string;promise?:PromiseTarget;
 parent?:PromoterStatement;factual?:true;
};
export type PressHistory={
 text:string;category:PressCategory;targetName:string;playedWeek:number;
 dueWeek:number;outcome:string|null;promise?:string;
};
export const pressDate=(index:number)=>index<0?"Preparation":"Year "+(Math.floor(index/52)+1)+", Week "+(index%52+1);

export type PressOwner={
 id:string;name:string;author:string;ownerId:string;playerId:string|null;tenure:string|null;
 ai:boolean;risk:number;work:number;stars:number;prestige:number;
 broadcast:boolean;series:string|null;pendingPromise:boolean;
 latest:{id:string;name:string;tv:number|null;quality:number|null;crowd:number;week:number}|null;
 prospect:{id:string;name:string}|null;
 spotlight:{id:string;name:string}|null;
 event:{id:string;name:string;capacity:number}|null;
};

export function promoterMediaOptions(own:PressOwner,world:readonly PressOwner[],index:number,
 replies:readonly PromoterStatement[],canPromise:boolean):PressOption[]{
 const options:PressOption[]=[];
 const add=(id:string,category:PressCategory,label:string,text:string,evidence:string,target=own,
  extra:Partial<Pick<PressOption,"parent"|"promise"|"factual">>={})=>
  options.push({id:id+":"+target.id,category,label,text,evidence,targetId:target.id,targetName:target.name,...extra});
 add("ambition","PROMOTE","Set out your ambition",
  "I want "+own.name+" to put on the show people make time for every week. Judge us by what happens in the ring.",own.name);
 if(own.series)add("hype","PROMOTE","Hype "+own.series,
  "Put "+own.series+" on your radar. I want that crowd to leave already talking about the next card.",own.series);
 if(own.latest)add("praise","PROMOTE","Praise your last crowd",
  "The crowd at "+own.latest.name+" gave us something to build on. I want our next card to earn that reaction again.",own.latest.name);
 if(own.spotlight&&own.latest){
  add("spotlight","PROMOTE","Praise "+own.spotlight.name,
   own.spotlight.name+" did the work for us at "+own.latest.name+". I want people to watch what they do next.",
   own.latest.name+" · "+pressDate(own.latest.week));
  add("tease","SPECULATION","Tease more from "+own.spotlight.name,
   "Keep an eye on "+own.spotlight.name+". I have an idea for what comes next and we’ll see if it comes together.",
   "Recent certified appearance · "+own.latest.name);
 }
 add("surprise","SPECULATION","Tease a future surprise",
  "I have plans for "+own.name+" that I’m keeping close for now. If they come together, the crowd will find out when it matters.",
  "A teaser without a signing or advertised appearance");
 if(canPromise&&index>=0&&own.event)add("sellout","PROMISE","Sell out your event",
  "I’m aiming to fill all "+own.event.capacity+" seats at "+own.event.name+". Count the paid attendance when the show goes into the record.",
  own.event.name,own,{promise:{metric:"SELLOUT",due:index,showId:own.event.id,capacity:own.event.capacity,label:"Paid attendance must reach the advertised capacity at this event in "+pressDate(index)+"."}});
 if(canPromise&&index>=0&&own.prospect)add("star","PROMISE","Develop "+own.prospect.name,
  "Give "+own.prospect.name+" six more weeks. I’m putting our word on a four-star main event with them in the ring.",
  "An eligible signed prospect",own,{promise:{metric:"STAR",due:index+6,personId:own.prospect.id,
   label:"A certified main event of at least four stars featuring "+own.prospect.name+" by "+pressDate(index+6)+"."}});
 for(const rival of world){
  if(rival.id===own.id)continue;
  add("rivalry","SHOT","Challenge "+rival.name,
   rival.name+" can set its own standard. I’m putting "+own.name+" up against it and letting the audiences have the last word.",
   "Public competition between "+own.name+" and "+rival.name,rival);
  add("bridge","BRIDGES","Extend an olive branch to "+rival.name,
   rival.name+" and I don’t have to see wrestling the same way. There’s room to talk about what might help both crowds.",
   "An expression of interest",rival);
  if(rival.latest){
   const show=rival.latest;
   add("critique","SHOT","Question "+rival.name+"’s last card",
    show.name+" recorded a crowd response of "+Math.round(show.crowd)+". I think we can earn a stronger reaction on our next card.",
    show.name+" · "+pressDate(show.week),rival,{factual:true});
   add("congrats","BRIDGES","Credit "+rival.name+" for "+show.name,
    "Give "+rival.name+" their due for putting on "+show.name+". It takes work to bring a card to the bell.",
    show.name+" · "+pressDate(show.week),rival);
  }
  if(!canPromise||index<0)continue;
  if(own.broadcast&&rival.broadcast&&own.series&&rival.series)add("ratings","PROMISE","Beat "+rival.name+" on TV",
   "I’ll put our next TV rating up against "+rival.name+". This week’s certified household numbers can settle it.",
   "Both companies have active regular broadcast agreements",rival,
   {promise:{metric:"TV",due:index,label:"Higher certified regular-TV household rating in "+pressDate(index)+". Missing rival broadcast makes this void."}});
  if(own.series&&rival.series&&own.broadcast===rival.broadcast)add("quality","PROMISE","Outbook "+rival.name,
   "I’m backing our regular card to average a higher match rating than "+rival.name+" this week.",
   "Both companies run the same regular show format",rival,
   {promise:{metric:"QUALITY",due:index,label:"Higher average match rating on comparable certified regular events in "+pressDate(index)+". Missing comparison makes this void."}});
  if(own.prestige<rival.prestige&&own.latest&&rival.latest)add("overtake","PROMISE","Overtake "+rival.name,
   "By "+pressDate(index+6)+", I want "+own.name+" ahead of "+rival.name+" in the published standings.",
   rival.name+" currently leads on published prestige",rival,
   {promise:{metric:"STANDING",due:index+6,label:"Higher published prestige at "+pressDate(index+6)+". Both promotions must certify a regular event that week."}});
 }
 for(const parent of replies){
  const rival=world.find(p=>p.id===parent.promotionId);
  if(!rival)continue;
  add("reply:"+parent.id,"SHOT","Respond to "+parent.authorName,
   "I heard "+parent.authorName+". I’ll take that challenge in the ring and let our next crowd do the arguing for us.",
   parent.text,rival,{parent});
 }
 return options;
}
