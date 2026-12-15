import {previewSavedAuthenticityCalendar} from "../src/db/universe-content-mapping.js";
import {postgresPool} from "../src/db/postgres.js";

const worldId=process.argv[2];
const address=process.env.PPW_PLAYTEST_DB_URL;
if(!address||!worldId)throw new Error("Supply a disposable PPW_PLAYTEST_DB_URL and World ID");
const url=new URL(address);
if(!["postgres:","postgresql:"].includes(url.protocol)||
 !["localhost","127.0.0.1","[::1]"].includes(url.hostname)||
 !/^\/ppw_(?:test|m8)(?:_[a-z0-9_]+)?$/.test(url.pathname)||url.search||url.hash)
 throw new Error("Use a loopback PPW test database");
const db=postgresPool(url.href,2);
try{
 console.log(JSON.stringify(await previewSavedAuthenticityCalendar(db.pool,worldId),null,2));
}finally{await db.close();}
