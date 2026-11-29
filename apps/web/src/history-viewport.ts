/** Preserve scroll for an actual browser-history entry. Page data stays in its workspace. */
export function createHistoryViewport() {
 const positions = new Map<string,number>();
 const documentKey = Date.now().toString(36)+":"+Math.random().toString(36).slice(2);
 let nextKey = 0;
 let activeKey: string | undefined;
 let cancelRestore = () => {};

 function reset() {
  cancelRestore();
  activeKey=undefined;
  positions.clear();
 }
 function leave() {
  cancelRestore();
  if(activeKey!==undefined)positions.set(activeKey,window.scrollY);
 }
 function enter(view:HTMLElement) {
  const key=history.state?.ppwViewportEntry;
  const recorded=(typeof key==="string" ? positions.get(key) : undefined)??0;
  const next=typeof key==="string"&&positions.has(key)?key:documentKey+":"+(++nextKey);
  activeKey=next;
  if(next!==key)history.replaceState({...history.state,ppwViewportEntry:next},"");
  window.scrollTo({top:0,behavior:"instant"});
  if(recorded<=0)return;

  function restore() {
   if(!view.isConnected || document.documentElement.scrollHeight-window.innerHeight<recorded)return;
   window.scrollTo({top:recorded,behavior:"instant"});
   cancelRestore();
  }
  if(typeof ResizeObserver!=="function"){
   window.scrollTo({top:recorded,behavior:"instant"});
   return;
  }
  const observer = new ResizeObserver(restore);
  const interaction = new AbortController();
  const timeout = window.setTimeout(()=>{
   if(view.isConnected)window.scrollTo({top:recorded,behavior:"instant"});
   cancelRestore();
  },2200);
  cancelRestore=()=>{
   observer.disconnect();
   interaction.abort();
   window.clearTimeout(timeout);
   cancelRestore=()=>{};
  };
  for(const type of ["wheel","pointerdown","touchstart","keydown"]){
   window.addEventListener(type,()=>cancelRestore(),{signal:interaction.signal,passive:true});
  }
  observer.observe(view);
  restore();
 }
 return {leave,enter,reset};
}
