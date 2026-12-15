import overlays from "./approved-portrait-overlays.json" with {type:"json"};

export interface ApprovedPortraitOverlay {
 path:string;
 sha256:string;
 source:string;
 author:string;
 licence:string;
 transformation:string;
}
const approved:Readonly<Record<string,ApprovedPortraitOverlay>>=overlays;

export function approvedPortraitOverlay(id?:string|null):ApprovedPortraitOverlay|undefined{
 return id&&Object.hasOwn(approved,id)?approved[id]:undefined;
}
