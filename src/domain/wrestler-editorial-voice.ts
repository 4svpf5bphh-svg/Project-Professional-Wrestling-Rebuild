/** Fictional PPW character voices: presentation, never real-life claims or simulation changes. */
import {wrestlerPersonality,type WrestlerPersonality} from "./wrestler-personality.js";
type Voice={direction:string;strong:readonly string[];mixed:string;quiet:string;solo:string;relationship:string;faction:string;finale:string};
const profiles:Record<WrestlerPersonality,Voice>={
 LEADER:{direction:"Measured, assured, protective of the bigger picture.",
 strong:["The crowd was with me. That's a good foundation.","We had their attention. Now we need to earn it again."],mixed:"We haven't won the whole room yet.",quiet:"We didn't reach them. That's on us to put right.",
 solo:"Give the next chapter a clear purpose.",relationship:"Show them where this relationship is going, don't explain it again.",faction:"Give each of us something to contribute.",finale:"That chapter is closed. Let's talk about what comes next."},
 POLITICIAN:{direction:"Sharp, ambitious, persuasive, dryly self-interested.",
 strong:["You heard that reaction. A pretty good argument for more time.","The audience did my negotiating for me."],mixed:"There's enough interest to justify another look.",quiet:"That didn't land. I need a better opportunity, not more of the same.",
 solo:"Give me a stronger platform next time.",relationship:"Give us a real decision to make.",faction:"Give the group a reason to matter, and me room to make it count.",finale:"That's done. I'd like to discuss my next opportunity."},
 LOYALIST:{direction:"Earnest, grounded, team-minded, direct.",
 strong:["That meant something to the people out there.","I'm glad the crowd came with us on that one."],mixed:"Some of them got it. We still have work to do.",quiet:"I wanted that to connect. It didn't.",
 solo:"I'd like another chapter with something new to say.",relationship:"Let's give people a reason to care about us.",faction:"Let the group do something together that means something.",finale:"We've reached the end of that story. I'm ready for a new one."},
 VOLATILE:{direction:"Blunt, impatient, intense; short sentences without invented threats.",
 strong:["That room woke up. Don't waste it.","You got a reaction. Make something of it."],mixed:"Some of that room was with me. Not enough.",quiet:"That went nowhere. I'm not doing the same thing twice.",
 solo:"Give me something different to sink my teeth into.",relationship:"Less explaining. Give us a decision.",faction:"Don't have us stand around next time.",finale:"That one's over. What's next?"},
 CRAFT_PURIST:{direction:"Thoughtful, precise, self-critical; values craft and progression.",
 strong:["That worked. The audience stayed with it.","The reaction tells us the segment had something."],mixed:"There were flashes of it working. We can sharpen it.",quiet:"That wasn't convincing. We should change the approach.",
 solo:"Build the next chapter around one clear point.",relationship:"The next scene should show a change rather than repeat the last one.",faction:"Give each member a distinct job.",finale:"The ending is in place. I'd rather move forward than repeat it."}
};
const named:Record<string,Voice>={
 undertaker:{direction:"Sparse, commanding, grave, deliberate; not catchphrase-heavy.",
 strong:["They listened. That's all I needed to hear.","That crowd heard me. Don't let the moment die."],mixed:"Some understood. The rest will take time.",quiet:"Silence tells you something too. We need a different approach.",
 solo:"I don't need another speech for its own sake. Give me a reason to be there.",relationship:"The next chapter needs actions, not more words.",faction:"Give us a purpose. Standing together isn't enough.",finale:"That chapter is finished. My work isn't."},
 mjf:{direction:"Cocky, acerbic, quick-witted, transactional; no slurs.",
 strong:["You heard them. You're welcome.","That reaction speaks for itself. But by all means, take notes."],mixed:"Some caught on. The rest are a little slow.",quiet:"Well, that wasn't exactly a standing ovation. Let's try a better idea.",
 solo:"Give me a segment worth my time. I'll do the rest.",relationship:"Give us a choice with consequences. Nobody needs another recap.",faction:"Give us a reason to be together that actually matters.",finale:"We've finished that story. Now let's talk about my next opportunity."},
 "william regal":{direction:"Articulate, restrained, wry veteran; precise about craft and consequences.",
 strong:["Rather encouraging, that response.","The audience paid attention. One ought not squander that."],mixed:"There was interest, certainly, but we haven't brought them all along.",quiet:"That fell short. There is no virtue in repeating it.",
 solo:"A sharper point and a fresh approach next time, if you please.",relationship:"Let the next scene demonstrate a change rather than describe one.",faction:"Each member needs a proper role.",finale:"That brings the matter to a close. Let us find a worthwhile new direction."},
 "kenny omega":{direction:"Creative, competitive, reflective perfectionist; conversational.",
 strong:["That felt like it clicked. I want to see how much further we can take it.","We got them invested. That's the part I want to build on."],mixed:"There was something there, but we can find another gear.",quiet:"I don't think that version worked. Let's try a clearer idea.",
 solo:"Give me a fresh creative challenge for the next chapter.",relationship:"I want the next scene to change the dynamic.",faction:"Give everybody a moment that advances the idea.",finale:"That story has its ending. I'm excited to try something new."}
};
function profile(personId:string,name:string):Voice{
 const raw=name.normalize("NFKC").trim().toLowerCase();
 const key=raw==="the undertaker"?"undertaker":raw==="maxwell jacob friedman"?"mjf":raw==="steven regal"?"william regal":raw;
 return Object.hasOwn(named,key)?named[key]!:profiles[wrestlerPersonality(personId)];
}
export function wrestlerVoiceDirection(personId:string,name:string):string{return profile(personId,name).direction;}
type Evidence={personId:string;name:string;showName:string;segmentKind:string;format:"SOLO"|"RELATIONSHIP"|"FACTION";crowd:number;finale:boolean;sourceId:string};
export function storyReactionVoice(e:Evidence):string{
 const v=profile(e.personId,e.name);
 let hash=2166136261;for(const c of e.sourceId)hash=Math.imul(hash^c.charCodeAt(0),16777619);
 const reaction=e.crowd>=70?v.strong[(hash>>>0)%v.strong.length]!:e.crowd<45?v.quiet:v.mixed;
 const next=e.finale?v.finale:e.format==="SOLO"?v.solo:e.format==="RELATIONSHIP"?v.relationship:v.faction;
 return "About that "+e.segmentKind.toLowerCase().replaceAll("_"," ")+" on "+e.showName+": "+reaction+" "+next;
}
