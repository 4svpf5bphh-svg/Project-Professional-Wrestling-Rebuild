/** Wrap a search input in the shared Arena Pulse treatment. */
export function pulseSearchField(input:HTMLInputElement){
 const field=document.createElement("span");
 field.className="ppw-pulse-search";
 const icon=document.createElement("span");
 icon.className="ppw-v22-search-icon";
 icon.setAttribute("aria-hidden","true");
 field.append(icon,input);
 return field;
}
