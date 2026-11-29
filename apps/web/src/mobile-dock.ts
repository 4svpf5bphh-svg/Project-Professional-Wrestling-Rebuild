/** Scroll hysteresis keeps a small correction or tap from changing navigation. */
export function mountMobileDock(dock: HTMLElement): () => void {
 const viewport = window.visualViewport;
 const abort = new AbortController();
 const options = {signal:abort.signal};
 let previous = Math.max(0,window.scrollY);
 let travel = 0;
 let frame = 0;
 let compact = false;

 function setCompact(next: boolean) {
  if(compact === next)return;
  compact=next;
  dock.toggleAttribute("data-compact",next);
 }
 function expand() {
  previous=Math.max(0,window.scrollY);
  travel=0;
  setCompact(false);
 }
 function trackScroll() {
  if(frame)return;
  frame=window.requestAnimationFrame(()=>{
   frame=0;
   const position=Math.max(0,window.scrollY);
   const delta=position-previous;
   previous=position;
   if(position<32||dock.matches(":focus-within")){
    expand();
    return;
   }
   if(!delta)return;
   travel=Math.sign(travel)===Math.sign(delta)?travel+delta:delta;
   if(travel>56)setCompact(true);
   if(travel< -28)setCompact(false);
  });
 }
 function trackKeyboard() {
  const active=document.activeElement;
  const editor=active instanceof HTMLElement &&
   active.matches('textarea,input:not([type]),input:is([type="text"],[type="search"],[type="number"],[type="email"],[type="password"],[type="tel"],[type="url"]),[contenteditable="true"]');
  const keyboard=Boolean(editor&&viewport&&viewport.scale<1.05&&
   window.innerHeight-viewport.height>110);
  dock.toggleAttribute("data-keyboard",keyboard);
 }
 window.addEventListener("scroll",trackScroll,{...options,passive:true});
 viewport?.addEventListener("resize",trackKeyboard,{...options,passive:true});
 document.addEventListener("focusin",trackKeyboard,options);
 document.addEventListener("focusout",()=>{
  if(!abort.signal.aborted)queueMicrotask(()=>{
   if(!abort.signal.aborted)trackKeyboard();
  });
 },options);
 dock.addEventListener("focusin",expand,options);
 dock.addEventListener("click",expand,options);
 trackKeyboard();
 return ()=>{
  abort.abort();
  window.cancelAnimationFrame(frame);
 };
}
