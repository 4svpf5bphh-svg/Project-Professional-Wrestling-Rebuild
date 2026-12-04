import {defineConfig} from "vite";
import {gzipSync} from "node:zlib";
export default defineConfig({
 root:"apps/web",
 plugins:[{name:"ppw-entry-transfer-budget",generateBundle(_options,bundle){
  // Measure the complete static entry graph (including CSS), not just the
  // largest JavaScript chunk. Dynamic workspaces are counted separately.
  for(const file of Object.values(bundle)){
   if(file.type!=="chunk")continue;
   const audit=Object.keys(file.modules).find(id=>
    /\/(?:full-real-roster-identity-guide|real-roster-editorial-audit-wave\d+)\.ts$/.test(id));
   if(audit)this.error("Roster editorial source belongs on the server: "+audit);
  }
  const initial=new Set<string>();
  const visit=(name:string)=>{
   if(initial.has(name))return;
   const file=bundle[name];if(!file)return;
   initial.add(name);
   if(file.type==="chunk"){
    for(const dep of file.imports)visit(dep);
    for(const css of file.viteMetadata?.importedCss??[])visit(css);
   }
  };
  for(const file of Object.values(bundle))if(file.type==="chunk"&&file.isEntry)visit(file.fileName);
  const size=(name:string)=>{const f=bundle[name]!;return gzipSync(f.type==="chunk"?f.code:f.source).length;};
  const initialJs=[...initial].filter(name=>name.endsWith(".js")).reduce((n,name)=>n+size(name),0);
  const initialCss=[...initial].filter(name=>name.endsWith(".css")).reduce((n,name)=>n+size(name),0);
  const lazyEditor=Object.values(bundle).find(file=>file.type==="chunk"&&file.isDynamicEntry&&file.name==="card-editor");
  console.log("PPW initial gzip transfer bytes:",JSON.stringify({initialJs,initialCss,total:initialJs+initialCss,bookingEditor:lazyEditor?size(lazyEditor.fileName):null}));
  if(!lazyEditor||initial.has(lazyEditor.fileName))this.error("Booking editor must remain a lazy workspace");
  for(const name of ["card-browser","persona-desk","career-desk","kayfabe-desk","world-calendar"]){
   const workspace=Object.values(bundle).find(file=>file.type==="chunk"&&file.name===name);
   if(!workspace||initial.has(workspace.fileName))this.error(name+" must load on demand");
  }
  if(initialJs+initialCss>606_000)this.error("Initial shell exceeds measured V22.1 gzip transfer baseline");
 }}],
 build:{outDir:"../../dist/web",emptyOutDir:true,target:"es2022"},
 server:{strictPort:true}
});
