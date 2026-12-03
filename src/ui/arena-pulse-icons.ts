/** Owner-approved V22 line icons. Only these fixed SVG fragments are parsed;
 * all authenticated values enter the DOM as text, never as HTML. */
const v22Icons:Record<string,string>={
 crown:'<path d="m3 7 5 5 4-8 4 8 5-5-2 13H5z"/>',
 calendar:'<rect height="16" rx="2" width="18" x="3" y="5"/><path d="M7 3v4m10-4v4M3 10h18m-14 5h4m3 0h3"/>',
 pin:'<path d="M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 0 1 14 0Z"/><circle cx="12" cy="10" r="2.5"/>',
 chev:'<path d="m9 5 7 7-7 7"/>',
 globe:'<circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9"/><path d="M3 12h18"/>',
 sliders:'<path d="M3 5h18M3 12h18M3 19h18"/><circle cx="8" cy="5" fill="#102638" r="2"/><circle cx="15" cy="12" fill="#102638" r="2"/><circle cx="9" cy="19" fill="#102638" r="2"/>',
 chat:'<path d="M3 4h18v13h-9l-5 4v-4H3zM7 9h10m-10 4h6"/>',
 tv:'<rect height="13" rx="2" width="18" x="3" y="6"/><path d="m8 2 4 4 4-4m-7 20h6"/>',
 coin:'<ellipse cx="12" cy="6" rx="8" ry="3"/><path d="M4 6v5c0 4 16 4 16 0V6M4 11v5c0 4 16 4 16 0v-5"/>',
 briefcase:'<rect height="15" rx="2" width="18" x="3" y="6"/><path d="M8 6V3h8v3M3 12h18m-12 0v3h6v-3"/>'
};
export function arenaPulseIcon(name:string){
 const svg=document.createElementNS("http://www.w3.org/2000/svg","svg");
 svg.setAttribute("class","ico");svg.setAttribute("viewBox","0 0 24 24");
 svg.setAttribute("aria-hidden","true");svg.innerHTML=v22Icons[name]??v22Icons.chev!;
 return svg;
}
