/** Centralised standard fallback event graphic in the Arena Pulse identity.
 * Used across Home, Booking previews, Completed Show Results and Tape Library
 * whenever no purchased skin, broadcast package or custom poster is active.
 * Deliberately restrained so premium skins remain a clear visual upgrade.
 */
import {promotionBrand} from "./broadcast-identity.js";
import "./standard-event-graphic.css";

export type StandardEventKind="TV"|"PPV"|"LIVE";
export type StandardEventVariant="hero"|"compact"|"booking"|"thumbnail";

export interface StandardEventGraphicOptions{
 eventName:string;
 promotionName:string;
 kind:StandardEventKind;
 variant:StandardEventVariant;
 period?:{year:number;week:number}|null;
 broadcastDate?:string|null;
}

const el=(tag:string,cls="",text="")=>{
 const node=document.createElement(tag);
 if(cls)node.className=cls;
 if(text)node.textContent=text;
 return node;
};

const kindBadge:Record<StandardEventKind,string>={
 TV:"WEEKLY TELEVISION",
 PPV:"PPV EVENT",
 LIVE:"LIVE EVENT",
};

const shortBadge:Record<StandardEventKind,string>={
 TV:"TV",
 PPV:"PPV",
 LIVE:"LIVE",
};

const compactKicker:Record<StandardEventKind,string>={
 TV:"PPW / ON AIR",
 PPV:"PPW / PPV EVENT",
 LIVE:"PPW / LIVE EVENTS",
};

export function createStandardEventGraphic(options:StandardEventGraphicOptions):HTMLElement{
 const kindKey=options.kind.toLowerCase();
 const promotionName=options.promotionName.trim()||"PPW";
 const eventName=options.eventName.trim()||(options.kind==="PPV"?"Premium event":"Weekly show");
 const brand=promotionBrand(promotionName);

 if(options.variant==="hero"){
  const header=el("header","ppw-results-show-intro ppw-ringside-marquee ppw-v22-standard-opening ppw-standard-event-graphic");
  if(options.kind==="PPV")header.classList.add("ppw-results-premium-intro");
  header.dataset.eventKind=kindKey;
  header.dataset.standardVariant="hero";
  const backdrop=el("div","ppw-seg-backdrop");
  backdrop.setAttribute("aria-hidden","true");
  header.append(backdrop);
  const content=el("div","ppw-ringside-event-name ppw-seg-hero-copy");
  const meta=el("div","ppw-seg-meta");
  meta.append(el("span","ppw-seg-badge",kindBadge[options.kind]));
  if(options.period)meta.append(el("span","ppw-seg-period","Y"+options.period.year+" · W"+options.period.week));
  else if(options.broadcastDate)meta.append(el("span","ppw-seg-period",options.broadcastDate));
  content.append(meta,el("p","ppw-seg-promotion",promotionName),el("h1","",eventName));
  header.append(content);
  return header;
 }

 if(options.variant==="compact"){
  const card=el("div","ppw-home-standard-opening ppw-standard-event-graphic");
  card.dataset.eventKind=kindKey;
  card.dataset.standardVariant="compact";
  const head=el("div","ppw-seg-compact-head");
  head.append(el("small","",compactKicker[options.kind]),
   el("span","ppw-seg-compact-promotion",promotionName));
  card.append(head,el("strong","",eventName));
  return card;
 }

 if(options.variant==="booking"){
  const card=el("div","ppw-booking-event-art ppw-standard-event-graphic");
  card.dataset.eventKind=kindKey;
  card.dataset.standardVariant="booking";
  card.setAttribute("aria-hidden","true");
  card.append(el("span","ppw-seg-mini-badge",shortBadge[options.kind]),
   el("strong","ppw-seg-mini-mark",brand.mark.slice(0,5)));
  return card;
 }

 const thumb=el("span","ppw-archive-art ppw-standard-event-graphic");
 thumb.dataset.eventKind=kindKey;
 thumb.dataset.standardVariant="thumbnail";
 thumb.append(el("span","ppw-seg-mini-badge",shortBadge[options.kind]),
  el("strong","ppw-seg-mini-mark",brand.mark.slice(0,5)));
 return thumb;
}
