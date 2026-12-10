const destinations=[
 ["industry","Industry"],["ratings-war","Ratings War"],["news","Media"],
 ["broadcasts","Broadcasts"],["records","Almanac"]
] as const;

export function worldWorkspaceTabs(active:typeof destinations[number][0],action?:HTMLElement){
 const nav=document.createElement("nav");
 nav.className="ppw-v22-world-tabs";
 nav.setAttribute("aria-label","World workspaces");
 for(const [id,label] of destinations){
  const link=document.createElement("a");
  link.className="ppw-industry-button";
  link.href="#/"+id;link.textContent=label;
  link.dataset.newsFocus="#/"+id;
  if(id===active)link.setAttribute("aria-current","page");
  nav.append(link);
 }
 if(action){nav.classList.add("ppw-v22-world-tabs-six");nav.append(action);}
 return nav;
}
