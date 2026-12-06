import "./back-to-top.css";

/** Place after the page actions so the control cannot cover them or the dock. */
export function backToTop(target:HTMLElement){
 const button=document.createElement("button");
 button.type="button";
 button.className="ppw-back-to-top";
 button.textContent="Back to top";
 target.tabIndex=-1;
 button.onclick=()=>{
  target.focus({preventScroll:true});
  target.scrollIntoView({block:"start",behavior:matchMedia("(prefers-reduced-motion: reduce)").matches?
   "instant":"smooth"});
 };
 return button;
}
