import {writeFile} from "node:fs/promises";
import {parseArgs} from "node:util";
import {betaKpReset} from "../src/db/beta-kp-reset.js";
import {postgresPool} from "../src/db/postgres.js";

async function main(){
 const {values}=parseArgs({options:{
  player:{type:"string"},name:{type:"string"},host:{type:"string"},database:{type:"string"},
  "reset-id":{type:"string"},apply:{type:"boolean"},confirm:{type:"string"},backup:{type:"string"},
 }});
 const raw=process.env.PPW_BETA_KP_RESET_DATABASE_URL;
 if(!raw)throw new Error("Load the explicit operator connection as PPW_BETA_KP_RESET_DATABASE_URL.");
 const url=new URL(raw);
 if(!["postgres:","postgresql:"].includes(url.protocol)||url.host!==values.host||
  decodeURIComponent(url.pathname.slice(1))!==values.database||
  [...url.searchParams.keys()].some(key=>!["sslmode","channel_binding"].includes(key)))
  throw new Error("Connection does not match the confirmed host and database, or contains connection overrides.");
 if(!values.player||!values.name||!values["reset-id"]||!values.host||!values.database)
  throw new Error("Supply --player, --name, --host, --database and --reset-id.");
 const target={playerId:values.player,displayName:values.name,host:values.host,database:values.database,resetId:values["reset-id"]};
 const digest=values.confirm,backup=values.backup;
 if(values.apply&&(!digest||!/^[0-9a-f]{64}$/.test(digest)||!backup))
  throw new Error("Apply requires the exact dry-run --confirm digest and a new private --backup file.");
 const db=postgresPool(raw,1);
 try{
  const result=await betaKpReset(db.pool,target,values.apply&&backup&&digest?{
   digest,backup:async data=>writeFile(backup,JSON.stringify(data,null,2)+"\n",{mode:0o600,flag:"wx"}),
  }:undefined);
  process.stdout.write(JSON.stringify(result,null,2)+"\n");
 }finally{await db.close();}
}
main().catch((error:unknown)=>{
 // Never print a connection URL, credentials or a raw PostgreSQL error.
 if(error instanceof Error&&!Object.hasOwn(error,"code")&&
  /^(Load the explicit|Connection does not|Supply --|Apply requires|Explicit player|Database or account|This account|The account changed|Account KP reset verification)/.test(error.message))
  console.error(error.message);
 else console.error("KP reset did not complete. Check operator access, database readiness and backup path. Re-run the dry run with the same reset ID.");
 process.exitCode=1;
});
