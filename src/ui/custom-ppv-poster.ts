import type {CinematicScope} from "./cinematic-player.js";
import {MAX_POSTER_INPUT_BYTES,PPV_POSTER_TYPES,ppvPosterUrl,
 type AnnualPosterEdition,type CustomPpvPoster,type PpvPosterFit} from "../domain/custom-ppv-poster.js";
import "./custom-ppv-poster.css";

export interface PosterEditReply {
 status:"APPLIED"|"REPLAYED"|"STALE";
 revision:number;
 result?:{showId:string;poster:CustomPpvPoster|null};
}

export type PosterMutation={
 requestId:string;expectedRevision:number;showId:string;edition?:AnnualPosterEdition;file?:File;fit:PpvPosterFit;
};

export function posterImage(source:string,fit:PpvPosterFit,label:string){
 const image=document.createElement("img");
 image.className="ppw-custom-poster";
 image.dataset.fit=fit;
 image.decoding="async";
 image.alt=label;
 image.src=source;
 return image;
}

// Reuse only the last certified image already delivered to this signed
// viewer. Browsing an archive page must not trigger storage reads.
let lastCertifiedPoster:{scope:CinematicScope;image:HTMLImageElement}|undefined;
export function rememberCertifiedPoster(scope:CinematicScope|undefined,image:HTMLImageElement){
 if(!scope)return;
 const remember=()=>{
  if(image.isConnected&&image.naturalWidth>0)lastCertifiedPoster={scope,image};
 };
 if(image.complete)remember();
 else image.addEventListener("load",remember,{once:true});
}

export function certifiedPosterThumbnail(scope:CinematicScope|undefined,source:string,fit:PpvPosterFit){
 const cached=lastCertifiedPoster;
 if(!scope||!cached||cached.scope.playerId!==scope.playerId||cached.scope.worldId!==scope.worldId||
  cached.image.getAttribute("src")!==source)return null;
 const thumbnail=document.createElement("canvas");
 thumbnail.className="ppw-archive-art ppw-certified-poster-thumbnail";
 thumbnail.width=160;thumbnail.height=120;
 const context=thumbnail.getContext("2d");
 if(!context)return null;
 const {image}=cached;
 const scale=Math[fit==="fit"?"min":"max"](thumbnail.width/image.naturalWidth,thumbnail.height/image.naturalHeight);
 const width=image.naturalWidth*scale,height=image.naturalHeight*scale;
 context.drawImage(image,(thumbnail.width-width)/2,(thumbnail.height-height)/2,width,height);
 return thumbnail;
}

export function openPpvPosterEditor(options:{
 trigger:HTMLElement;mount:HTMLElement;promotionId:string;showId:string;showName:string;
 poster?:CustomPpvPoster;edition?:AnnualPosterEdition;editable:boolean;revision:number;
 save(input:PosterMutation):Promise<PosterEditReply>;
 update(reply:PosterEditReply):void;
 refresh():Promise<{revision:number;editable:boolean}>;
}){
 const dialog=document.createElement("dialog");
 dialog.className="ppw-choice-dialog ppw-confirm-action ppw-poster-editor";
 dialog.setAttribute("aria-label","PPV poster for "+options.showName);
 const heading=document.createElement("h2");
 heading.textContent=options.showName+" · PPV poster";
 const preview=document.createElement("div");
 preview.className="ppw-poster-preview";
 const feedback=document.createElement("p");
 feedback.setAttribute("role","status");
 feedback.className="ppw-poster-feedback";
 const actions=document.createElement("div");
 actions.className="ppw-confirm-actions";
 function button(label:string,action:()=>void){
  const control=document.createElement("button");
  control.type="button";control.textContent=label;control.onclick=action;actions.append(control);
  return control;
 }
 let file:File|undefined,fit=options.poster?.fit??"fit";
 let image:HTMLImageElement|undefined,previewUrl:string|undefined;
 let busy=false,ready=false,requestId=crypto.randomUUID();
 let revision=options.revision,editable=options.editable;
 let action:"upload"|"remove"|undefined;
 function renderPreview(source?:string){
  if(previewUrl&&!file){
   URL.revokeObjectURL(previewUrl);previewUrl=undefined;
  }
  preview.replaceChildren();
  if(!source){
   preview.textContent="This event uses its usual artwork.";
   image=undefined;return;
  }
  const next=posterImage(source,fit,file?"Selected poster preview":options.showName+" poster");
  const localUrl=previewUrl;
  next.onload=()=>{
   if(localUrl)URL.revokeObjectURL(localUrl);
   if(previewUrl===localUrl)previewUrl=undefined;
   if(image!==next||!file)return;
   ready=true;sync();
  };
  next.onerror=()=>{
   if(localUrl)URL.revokeObjectURL(localUrl);
   if(previewUrl===localUrl)previewUrl=undefined;
   if(image!==next)return;
   image=undefined;preview.textContent=file?"Preview unavailable. Choose another image.":"Artwork unavailable.";
   ready=false;sync();
  };
  preview.append(next);image=next;
 }
 const input=document.createElement("input");
 input.type="file";input.accept=PPV_POSTER_TYPES.join(",");
 const label=document.createElement("label");
 label.append("Choose image",input);
 const help=document.createElement("p");
 help.textContent="JPEG, PNG or WebP, up to 4 MiB."+ (options.edition?
  " This poster stays with this date. Moving or removing the edition clears its artwork.":"");
 const framing=document.createElement("fieldset");
 const legend=document.createElement("legend");legend.textContent="Poster framing";framing.append(legend);
 const radios=(["fit","crop"] as const).map(value=>{
  const option=document.createElement("input");
  option.type="radio";option.name="poster-fit";option.value=value;option.checked=fit===value;
  const optionLabel=document.createElement("label");
  optionLabel.append(option,value==="fit"?"Fit whole image":"Centre crop");
  option.onchange=()=>{
   fit=value;requestId=crypto.randomUUID();
   if(image)image.dataset.fit=value;
  };
  framing.append(optionLabel);
  return option;
 });
 const savedSource=options.poster?ppvPosterUrl(options.promotionId,options.showId,options.poster.id):undefined;
 input.onchange=()=>{
  if(previewUrl)URL.revokeObjectURL(previewUrl);
  previewUrl=undefined;ready=false;feedback.textContent="";
  file=input.files?.[0];
  requestId=crypto.randomUUID();
  if(file&&file.size>MAX_POSTER_INPUT_BYTES){
   feedback.textContent="Choose an image up to 4 MiB.";
   file=undefined;input.value="";
  }
  previewUrl=file?URL.createObjectURL(file):undefined;
  renderPreview(previewUrl??savedSource);sync();
 };
 const close=button("Close",()=>dialog.close());
 const remove=button("Remove custom poster",()=>void save("remove"));
 remove.classList.add("ppw-confirm-destructive");
 const upload=button("Save poster",()=>void save("upload"));
 upload.classList.add("ppw-poster-save");
 function sync(){
  input.disabled=busy||!editable;
  for(const radio of radios)radio.disabled=busy||!editable||!file;
  remove.disabled=busy||!editable||!options.poster;
  upload.disabled=busy||!editable||!file||!ready;
  close.disabled=busy;
 }
 async function save(next:"upload"|"remove"){
  if(busy||!editable)return;
  if(action&&action!==next)requestId=crypto.randomUUID();
  action=next;busy=true;sync();feedback.textContent=next==="upload"?"Saving artwork…":"Removing artwork…";
  try{
   const reply=await options.save({showId:options.showId,edition:options.edition,expectedRevision:revision,requestId,
    file:next==="upload"?file:undefined,fit});
   if(reply.status==="STALE"){
    const current=await options.refresh();
    revision=current.revision;editable=current.editable;requestId=crypto.randomUUID();
    feedback.textContent=editable?"The World changed. Your image is still selected. Review it and save again.":
     "The World changed and this event’s artwork is now locked.";
    return;
   }
   options.update(reply);
   dialog.close();
  }catch(error){
   feedback.textContent=error instanceof Error?error.message:"Poster change unavailable.";
  }finally{
   busy=false;sync();
  }
 }
 if(!options.editable){remove.hidden=true;upload.hidden=true;}
 else if(!options.poster)remove.hidden=true;
 dialog.append(heading,preview);
 if(options.editable)dialog.append(label,help,framing);
 dialog.append(feedback,actions);
 dialog.oncancel=event=>{if(busy)event.preventDefault();};
 dialog.onkeydown=event=>event.stopPropagation();
 dialog.addEventListener("close",()=>{
  if(previewUrl)URL.revokeObjectURL(previewUrl);
  dialog.remove();
  if(options.trigger.isConnected)options.trigger.focus({preventScroll:true});
 },{once:true});
 options.mount.append(dialog);
 renderPreview(savedSource);sync();
 dialog.showModal();close.focus({preventScroll:true});
}
