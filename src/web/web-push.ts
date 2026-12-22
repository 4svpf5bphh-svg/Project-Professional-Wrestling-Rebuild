import {createCipheriv,createECDH,createPrivateKey,hkdfSync,randomBytes,sign} from "node:crypto";

/** Web Push without a dependency: RFC 8291 encryption and RFC 8292 signing. */
export interface PushKeys{publicKey:string;privateKey:string;subject:string}
export interface PushDevice{endpoint:string;p256dh:string;auth:string}
export interface PushMessage{title:string;body:string;url:string;tag:string}

const decode=(value:string)=>Buffer.from(value,"base64url");

/** Phone notifications stay off until all three values are configured. */
export function pushKeys(env:Record<string,string|undefined>):PushKeys|null{
 const publicKey=env.PPW_VAPID_PUBLIC_KEY?.trim(),privateKey=env.PPW_VAPID_PRIVATE_KEY?.trim(),subject=env.PPW_VAPID_SUBJECT?.trim();
 if(!publicKey||!privateKey||!subject||!/^(mailto:|https:\/\/)/.test(subject))return null;
 if(decode(publicKey).length!==65||decode(privateKey).length!==32)return null;
 return {publicKey,privateKey,subject};
}

const services=[/(^|\.)push\.apple\.com$/,/^fcm\.googleapis\.com$/,/(^|\.)push\.services\.mozilla\.com$/,/(^|\.)notify\.windows\.com$/];
/** Only the browser makers' own push services may ever be called. */
export function pushDevice(value:unknown):PushDevice|null{
 const x=value as Partial<PushDevice>|null;
 if(!x||typeof x.endpoint!=="string"||typeof x.p256dh!=="string"||typeof x.auth!=="string"||x.endpoint.length>1000)return null;
 let url:URL;
 try{url=new URL(x.endpoint);}catch{return null;}
 if(url.protocol!=="https:"||url.port||url.username||url.password||!services.some(host=>host.test(url.hostname)))return null;
 if(!/^[\w-]+={0,2}$/.test(x.p256dh)||!/^[\w-]+={0,2}$/.test(x.auth))return null;
 const key=decode(x.p256dh);
 return key.length===65&&key[0]===4&&decode(x.auth).length===16?{endpoint:url.href,p256dh:key.toString("base64url"),auth:decode(x.auth).toString("base64url")}:null;
}

export function encryptPush(device:PushDevice,text:string,salt=randomBytes(16),local=createECDH("prime256v1")):Buffer{
 let localPublic:Buffer;
 try{localPublic=local.getPublicKey();}catch{localPublic=local.generateKeys();}
 const remote=decode(device.p256dh),shared=local.computeSecret(remote);
 const ikm=Buffer.from(hkdfSync("sha256",shared,decode(device.auth),
  Buffer.concat([Buffer.from("WebPush: info\0"),remote,localPublic]),32));
 const key=Buffer.from(hkdfSync("sha256",ikm,salt,Buffer.from("Content-Encoding: aes128gcm\0"),16));
 const nonce=Buffer.from(hkdfSync("sha256",ikm,salt,Buffer.from("Content-Encoding: nonce\0"),12));
 const cipher=createCipheriv("aes-128-gcm",key,nonce);
 const body=Buffer.concat([cipher.update(Buffer.concat([Buffer.from(text),Buffer.from([2])])),cipher.final(),cipher.getAuthTag()]);
 const size=Buffer.alloc(4);size.writeUInt32BE(4096);
 return Buffer.concat([salt,size,Buffer.from([localPublic.length]),localPublic,body]);
}

export function vapidHeader(endpoint:string,keys:PushKeys,now=Date.now()):string{
 const publicKey=decode(keys.publicKey);
 const part=(value:object)=>Buffer.from(JSON.stringify(value)).toString("base64url");
 const token=part({typ:"JWT",alg:"ES256"})+"."+part({aud:new URL(endpoint).origin,exp:Math.floor(now/1000)+12*3600,sub:keys.subject});
 const key=createPrivateKey({format:"jwk",key:{kty:"EC",crv:"P-256",d:keys.privateKey,
  x:publicKey.subarray(1,33).toString("base64url"),y:publicKey.subarray(33).toString("base64url")}});
 return "vapid t="+token+"."+sign("sha256",Buffer.from(token),{key,dsaEncoding:"ieee-p1363"}).toString("base64url")+", k="+keys.publicKey;
}

/** "GONE" means the phone removed the game or the permission: forget it. */
export async function sendPush(device:PushDevice,message:PushMessage,keys:PushKeys,
 transport:typeof fetch=fetch):Promise<"SENT"|"GONE"|"FAILED">{
 try{
  const response=await transport(device.endpoint,{method:"POST",redirect:"error",signal:AbortSignal.timeout(2500),
   headers:{authorization:vapidHeader(device.endpoint,keys),"content-encoding":"aes128gcm",
    "content-type":"application/octet-stream",ttl:"43200",urgency:"normal"},
   body:new Uint8Array(encryptPush(device,JSON.stringify(message)))});
  return response.ok?"SENT":response.status===404||response.status===410?"GONE":"FAILED";
 }catch{return "FAILED";}
}
