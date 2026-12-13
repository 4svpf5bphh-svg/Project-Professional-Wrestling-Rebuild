import {writeFileSync} from "node:fs";
import {postgresPool} from "../src/db/postgres.js";
import {disposableDatabaseUrl} from "../tests/fixtures/milestone8-local-world.js";
import {publishFixture,sample,pack} from "../tests/fixtures/mpr841.js";
const db=postgresPool(disposableDatabaseUrl(process.env.PPW_M8_DATABASE_URL).href);
try{
 for(const name of ["classic","lottery","archive"]){
  const {generation,cache,request,reasons,diagnostics,review}=await publishFixture(db.pool,name,sample(name));
  console.log(name,diagnostics.fields,Buffer.byteLength(JSON.stringify(request)),generation,cache);
  writeFileSync(pack+"/"+name+".request.json",JSON.stringify(request,null,2)+"\n");
  writeFileSync(pack+"/"+name+".published.json",JSON.stringify({mask:diagnostics.fields,details:diagnostics.details,reasons,review},null,2)+"\n");
 }
}finally{await db.close();}
