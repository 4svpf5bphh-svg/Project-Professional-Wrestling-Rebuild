import assert from "node:assert/strict";
import test from "node:test";
import {createECDH,createPublicKey,verify} from "node:crypto";
import {encryptPush,pushDevice,pushKeys,sendPush,vapidHeader} from "../src/web/web-push.js";
import {playerMove} from "../src/db/phone-notifications.js";

// RFC 8291, appendix A.
const device={endpoint:"https://updates.push.services.mozilla.com/wpush/v2/abc",auth:"BTBZMqHH6r4Tts7J_aSIgg",
 p256dh:"BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4"};
const pair=createECDH("prime256v1");pair.generateKeys();
const env={PPW_VAPID_PUBLIC_KEY:pair.getPublicKey().toString("base64url"),
 PPW_VAPID_PRIVATE_KEY:pair.getPrivateKey().toString("base64url").padStart(43,"A"),PPW_VAPID_SUBJECT:"https://example.test"};

test("a notification is encrypted exactly as the published standard describes",()=>{
 const local=createECDH("prime256v1");
 local.setPrivateKey(Buffer.from("yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw","base64url"));
 assert.equal(encryptPush(device,"When I grow up, I want to be a watermelon",
  Buffer.from("DGv6ra1nlYgDCS1FRnbzlw","base64url"),local).toString("base64url"),
  "DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN");
});
test("notifications stay off without all three settings and sign for the right service",()=>{
 assert.equal(pushKeys({}),null);
 assert.equal(pushKeys({...env,PPW_VAPID_SUBJECT:""}),null);
 assert.equal(pushKeys({...env,PPW_VAPID_PRIVATE_KEY:"short"}),null);
 const keys=pushKeys(env)!;
 const [,token,key]=/^vapid t=([^,]+), k=(.+)$/.exec(vapidHeader(device.endpoint,keys,0))!;
 assert.equal(key,env.PPW_VAPID_PUBLIC_KEY);
 const [head,body,signature]=token!.split(".");
 assert.deepEqual(JSON.parse(Buffer.from(body!,"base64url").toString()),
  {aud:"https://updates.push.services.mozilla.com",exp:43200,sub:"https://example.test"});
 const point=pair.getPublicKey();
 assert.ok(verify("sha256",Buffer.from(head+"."+body),{dsaEncoding:"ieee-p1363",key:createPublicKey({format:"jwk",
  key:{kty:"EC",crv:"P-256",x:point.subarray(1,33).toString("base64url"),y:point.subarray(33).toString("base64url")}})},
  Buffer.from(signature!,"base64url")));
});
test("only the browser makers' own push services are ever called",()=>{
 for(const endpoint of ["https://web.push.apple.com/abc","https://fcm.googleapis.com/fcm/send/a:b",device.endpoint,"https://wns2-db5p.notify.windows.com/w/?token=x"])
  assert.ok(pushDevice({...device,endpoint}),endpoint);
 for(const endpoint of ["http://web.push.apple.com/a","https://localhost/a","https://169.254.169.254/latest","https://evil.test/push.apple.com",
  "https://notpush.apple.com.evil.test/a","https://evilpush.apple.com/a","https://web.push.apple.com:8443/a","https://u:p@web.push.apple.com/a","nonsense"])
  assert.equal(pushDevice({...device,endpoint}),null,endpoint);
 assert.equal(pushDevice({...device,p256dh:"AAAA"}),null);
 assert.equal(pushDevice(null),null);
});
test("a lost phone is forgotten and an outage is quiet",async()=>{
 const keys=pushKeys(env)!,message={title:"t",body:"b",url:"/",tag:"x"};
 const reply=(status:number)=>(async()=>new Response(null,{status})) as typeof fetch;
 assert.equal(await sendPush(device,message,keys,reply(201)),"SENT");
 assert.equal(await sendPush(device,message,keys,reply(410)),"GONE");
 assert.equal(await sendPush(device,message,keys,reply(500)),"FAILED");
 assert.equal(await sendPush(device,message,keys,(async()=>{throw Error("down");}) as typeof fetch),"FAILED");
});
test("a notification says that a move was made, never what is in it",()=>{
 const base={requestId:"r1",promotionId:"a"};
 const invite=playerMove({...base,method:"changeRatingsChallenge",action:{kind:"INVITE",opponentId:"b"}});
 assert.deepEqual([invite?.to,invite?.id,invite?.answer],["PARTNER","b",true]);
 assert.equal(playerMove({...base,method:"talentPact",action:{kind:"COUNTER"}})?.answer,true);
 assert.equal(playerMove({...base,method:"talentPact",action:{kind:"APPROVE"}})?.answer,false);
 assert.equal(playerMove({...base,method:"sharedSupershowAction",partnerPromotionId:"c",action:{kind:"PROPOSE"}})?.id,"c");
 assert.equal(playerMove({...base,method:"changeRatingsChallenge",action:{kind:"ACCEPT",challengeId:"x"}})?.to,"CHALLENGE");
 assert.deepEqual([playerMove({...base,method:"ready"})?.to,playerMove({...base,method:"ready"})?.weekly],["EVERYONE",true]);
 const sign=playerMove({...base,method:"raiseCrowdSign",targetShowId:"s",sign:"BOOKER"});
 assert.equal(sign?.to,"SHOW");assert.doesNotMatch(JSON.stringify(sign),/BOOKER/);
 for(const command of [null,{...base,method:"overview"},{...base,method:"save"},{...base,method:"sharedSupershowAction",action:{kind:"SCRIPT"}},
  {method:"ready",promotionId:"a"}])assert.equal(playerMove(command),null);
});
