import type {BroadcastPackageStyle} from "./broadcast-packages.js";

const televisionIntros={
 PRIME_TIME_COMBAT:"prime-time-combat",
 SATURDAY_NIGHT_TERRITORY:"saturday-night-territory",
 MIDNIGHT_FREQUENCY:"midnight-frequency",
 PRIZEFIGHT:"prizefight",
 RENEGADE_TV:"renegade-tv",
 THE_GRAND_STAGE:"the-grand-stage",
 BOOKERVISION_2002:"bookervision-2002",
 STRONG_STYLE_NETWORK:"strong-style-network",
 LUCHA_FIESTA:"lucha-fiesta",
} as const satisfies Record<BroadcastPackageStyle,string>;

export type BroadcastIntroId="arena-pulse"|"premium-live"|"vegas-lights"|
 (typeof televisionIntros)[BroadcastPackageStyle];
export type BroadcastIntroKind="TV"|"PPV";

export function televisionIntro(style:string|null|undefined):BroadcastIntroId{
 return Object.hasOwn(televisionIntros,style??"")?
  televisionIntros[style as BroadcastPackageStyle]:"arena-pulse";
}

export function premiumIntro(seriesPosterStyle:string|null|undefined):BroadcastIntroId{
 return seriesPosterStyle==="VEGAS_LIGHTS"?"vegas-lights":"premium-live";
}
