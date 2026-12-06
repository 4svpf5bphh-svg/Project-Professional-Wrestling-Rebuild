import "./back-to-top.css";

/** Place after the page actions so the control cannot cover them or the dock. */
export function backToTop(target:HTMLElement,scroller?:HTMLElement){
 const button=document.createElement("button");
 button.type="button";
 button.className="ppw-back-to-top";
 button.textContent="Back to top";
 target.tabIndex=-1;
 button.onclick=()=>{
  const behavior:ScrollBehavior=matchMedia("(prefers-reduced-motion: reduce)").matches?
   "instant":"smooth";
  target.focus({preventScroll:true});
  if(scroller&&getComputedStyle(scroller).overflowY!=="visible"&&
   scroller.scrollHeight>scroller.clientHeight+4){
   scroller.scrollTo({top:0,behavior});
   return;
  }
  if(target.closest("dialog")){
   target.scrollIntoView({block:"start",behavior});
   return;
  }
  window.scrollTo({top:0,behavior});
 };
 return button;
}

