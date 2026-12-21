type Call=(method:string,input?:Record<string,unknown>)=>Promise<unknown>;
const el=(tag:string,text="",className="")=>{
 const node=document.createElement(tag);node.textContent=text;node.className=className;return node;
};
const bytes=(value:string)=>Uint8Array.from(atob(value.replace(/-/g,"+").replace(/_/g,"/")+"=".repeat((4-value.length%4)%4)),c=>c.charCodeAt(0));

/** One switch in Settings. The phone only asks for permission after a tap. */
export async function mountPhoneNotifications(root:HTMLElement,call:Call){
 const settings=await call("phoneNotifications") as {publicKey:string|null};
 if(!settings.publicKey||!root.isConnected)return;
 const publicKey=settings.publicKey;
 root.hidden=false;
 root.setAttribute("aria-label","Phone notifications");
 const status=el("p");status.setAttribute("role","status");
 root.replaceChildren(el("h2","Phone notifications"),
  el("p","Three things only: your show is ready, a rival needs an answer, or booking closes soon."),status);
 const standalone=matchMedia("(display-mode: standalone)").matches||(navigator as {standalone?:boolean}).standalone===true;
 if(!("serviceWorker" in navigator)||!("PushManager" in window)||!("Notification" in window)){
  status.textContent=/iphone|ipad/i.test(navigator.userAgent)&&!standalone?
   "On an iPhone, first add the game to your Home Screen: tap Share, then Add to Home Screen. Open it from there and come back to this page.":
   "This browser can't receive notifications.";
  return;
 }
 const registration=await navigator.serviceWorker.ready;
 let device=await registration.pushManager.getSubscription();
 const toggle=document.createElement("button");toggle.type="button";toggle.className="ppw-access-button";
 const paint=()=>{
  toggle.textContent=device?"Turn off notifications":"Turn on notifications";
  toggle.setAttribute("aria-pressed",String(!!device));
 };
 toggle.onclick=async()=>{
  toggle.disabled=true;
  try{
   if(device){
    await call("removePushDevice",{endpoint:device.endpoint});
    await device.unsubscribe();device=null;
    status.textContent="Notifications are off on this phone.";
   }else{
    if(await Notification.requestPermission()!=="granted"){
     status.textContent="Your phone is blocking notifications for this game. You can allow them in the phone's own settings.";
     return;
    }
    const added=await registration.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:bytes(publicKey)});
    const {endpoint,keys}=added.toJSON();
    try{await call("savePushDevice",{device:{endpoint,p256dh:keys?.p256dh,auth:keys?.auth}});}
    catch(error){await added.unsubscribe();throw error;}
    device=added;status.textContent="Notifications are on for this phone.";
   }
  }catch{status.textContent="That didn't go through. Check your connection and try again.";}
  finally{toggle.disabled=false;paint();}
 };
 paint();root.append(toggle);
}
