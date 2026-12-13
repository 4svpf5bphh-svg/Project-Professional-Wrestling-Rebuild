import {writeFileSync} from "node:fs";
import {postgresPool} from "../src/db/postgres.js";
import {disposableDatabaseUrl} from "../tests/fixtures/milestone8-local-world.js";
import {publishFixture,sample,pack,ringsideCards} from "../tests/fixtures/mpr841.js";
const out=process.env.PPW_RINGSIDE_PACK_OUT??pack;
const db=postgresPool(disposableDatabaseUrl(process.env.PPW_M8_DATABASE_URL).href);
try{
 for(const name of ringsideCards){
  const {generation,cache,request,reasons,diagnostics,review}=await publishFixture(db.pool,name,sample(name));
  if(!review)throw new Error("No report published for "+name);
  console.log(name,diagnostics.fields,Buffer.byteLength(JSON.stringify(request)),generation,cache);
  writeFileSync(out+"/"+name+".request.json",JSON.stringify(request,null,2)+"\n");
  writeFileSync(out+"/"+name+".published.json",JSON.stringify({mask:diagnostics.fields,details:diagnostics.details,reasons,review},null,2)+"\n");
 }
}finally{await db.close();}
