import {createHash} from "node:crypto";
import {existsSync,mkdirSync,readFileSync,renameSync,rmSync,writeFileSync} from "node:fs";
import {execFileSync} from "node:child_process";
import {basename,join} from "node:path";
import {inspectImageBuffer} from "./portrait-pipeline.js";
import {portraitCredit} from "../../src/ui/wrestler-portrait.js";
import type {ApprovedPortraitOverlay} from "../../src/ui/approved-portrait-overlays.js";

type Candidate={
 stable_id:string;name:string;track:string;local_file:string;sha256:string;width:number;height:number;
 bytes:number;status:string;source_page?:string;author?:string;licence?:string;rights_evidence?:string;
};
type Restoration={
 stable_id:string;name:string;restored_file:string;restored_sha256:string;original_sha256:string;
 source_provenance:string;width:number;height:number;bytes:number;status:string;notes:string;
};
type Approval={stable_id:string;sha256:string;approved:boolean};
const folder="docs/development/mpr10-1/portraits";
const registry="src/ui/approved-portrait-overlays.json";
const hash=(data:Buffer)=>createHash("sha256").update(data).digest("hex");
const readJson=(root:string,path:string)=>JSON.parse(readFileSync(join(root,path),"utf8"));
const includedLegends=new Set(["doink-the-clown","brian-pillman","kane","ken-shamrock",
 "roddy-piper","bruiser-brody","tully-blanchard","verne-gagne"]);
const reviewedFormat={width:480,height:624};

export async function screenedPortraitApproval(root:string,options:{
 review?:string;approval?:string;apply?:boolean;
}){
 const staged=readJson(root,folder+"/staged-eligible-manifest.json").files as Candidate[];
 const history=readJson(root,folder+"/restorations/restoration-manifest.json").items as Restoration[];
 const candidates=[
  ...staged.filter(x=>x.status==="ELIGIBLE_LOCAL_FILE_PENDING_APPROVAL").map(x=>({
   stable_id:x.stable_id,name:x.name,sha256:x.sha256,bytes:x.bytes,path:x.local_file,
   width:x.width,height:x.height,approved:false,hold:portraitCredit(x.name)?"Existing credited portrait":null,
   source:x.source_page??"",author:x.author??"",licence:x.licence??"",
   transformation:"Cropped and resized to portrait WebP",original:null as Restoration|null
  })),
  ...history.map(x=>({
   stable_id:x.stable_id,name:x.name,sha256:x.restored_sha256,bytes:x.bytes,path:x.restored_file,
   width:x.width,height:x.height,approved:false,hold:
    includedLegends.has(x.stable_id.split(":")[1]??"")&&x.status==="RESTORED_PENDING_APPROVAL"?null:x.status==="RESTORED_PENDING_APPROVAL"?
     "Owner review required for rough hat and background edges":x.status,
   source:x.source_provenance,author:"Original owner-supplied Legend artwork",
   licence:"Source rights unverified for wider publication",
   transformation:x.notes,original:x
  }))
 ];
 const ids=new Set(candidates.map(x=>x.stable_id));
 if(ids.size!==candidates.length)throw new Error("Duplicate screened portrait identity");
 const byId=new Map(candidates.map(x=>[x.stable_id,x]));
 if(!options.approval&&!options.review)throw new Error("Provide an exact-ID approval manifest or review output");
 if(options.review&&options.apply)throw new Error("Review generation does not install portraits");
 const approvals:Approval[]=options.approval?
  JSON.parse(readFileSync(options.approval,"utf8")).items:[];
 if(!Array.isArray(approvals)||new Set(approvals.map(x=>x.stable_id)).size!==approvals.length)
  throw new Error("Expected unique stable IDs in the owner approval manifest");
 const selected=approvals.filter(x=>x.approved===true);
 if(options.apply&&!selected.length)throw new Error("No individually approved portraits were selected");
 for(const approval of selected){
  const candidate=byId.get(approval.stable_id);
  if(!candidate||candidate.hold||candidate.sha256!==approval.sha256)
   throw new Error("Cannot approve held, unknown or changed portrait "+approval.stable_id);
 }
 const verified=new Map<string,Buffer>();
 for(const x of candidates.filter(row=>row.path&&(options.review||selected.some(s=>s.stable_id===row.stable_id)))){
  const prefix=x.original?folder+"/restorations/":folder+"/staged-eligible/";
  if(x.path!==prefix+basename(x.path)||!x.path.endsWith(".webp"))
   throw new Error("Unexpected staged portrait path "+x.path);
  const bytes=readFileSync(join(root,x.path));
  const inspection=await inspectImageBuffer(bytes);
  if(!inspection.ok||inspection.sha256!==x.sha256||bytes.length!==x.bytes||
   inspection.width!==reviewedFormat.width||inspection.height!==reviewedFormat.height)
   throw new Error("Screened portrait verification failed for "+x.stable_id);
  if(x.original){
   const [zip,entry]=x.original.source_provenance.split(":");
   // The build installs the original supplied ZIP over checked-in fallbacks.
   const original=entry?execFileSync("unzip",["-p",join(root,zip),entry]):
    readFileSync(join(root,zip));
   if(hash(original)!==x.original.original_sha256)
    throw new Error("Original deployable Legend bytes changed for "+x.stable_id);
  }else{
   if(!x.source.startsWith("https://commons.wikimedia.org/wiki/")||!x.author||!x.licence)
    throw new Error("Missing original photo attribution for "+x.stable_id);
  }
  verified.set(x.stable_id,bytes);
 }
 if(options.review)writeFileSync(options.review,JSON.stringify({schemaVersion:1,
  items:candidates.map(({original:_,...entry})=>entry)},null,2)+"\n");
 const active=readJson(root,registry) as Record<string,ApprovedPortraitOverlay>;
 const files=selected.map(({stable_id,sha256})=>{
  const x=byId.get(stable_id)!;
  const path="/assets/approved-portraits/"+stable_id.replaceAll(":","-")+"-"+sha256.slice(0,12)+".webp";
  const target=join(root,"apps/web/public",path);
  if(active[stable_id]&&active[stable_id].sha256!==sha256)
   throw new Error("An existing approved overlay is protected for "+stable_id);
  if(existsSync(target)&&hash(readFileSync(target))!==sha256)
   throw new Error("Existing portrait file does not match its approved checksum "+target);
  return {stable_id,target,asset:{path,sha256,source:x.source,author:x.author,
   licence:x.licence,transformation:x.transformation}};
 });
 if(options.apply){
  const stagedFiles:string[]=[];
  const temp=join(root,registry+".tmp");
  try{
   mkdirSync(join(root,"apps/web/public/assets/approved-portraits"),{recursive:true});
   for(const {stable_id,target,asset} of files){
    if(!existsSync(target)){
     writeFileSync(target,verified.get(stable_id)!,{flag:"wx"});
     stagedFiles.push(target);
    }
    active[stable_id]=asset;
   }
   writeFileSync(temp,JSON.stringify(active,null,2)+"\n",{flag:"wx"});
   renameSync(temp,join(root,registry));
  }catch(error){
   for(const path of stagedFiles)rmSync(path,{force:true});
   throw error;
  }
 }
 return {reviewed:candidates.length,decoded:verified.size,selected:files.length,applied:!!options.apply};
}
