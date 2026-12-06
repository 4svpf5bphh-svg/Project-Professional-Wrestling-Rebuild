import {staffOfficeThemeClass} from "../domain/staff-office-themes.js";
import {staffOfficeBrand,staffOfficeSections} from "./staff-office-presentation.js";

const el=(tag:string,cls:string,text="")=>{
 const element=document.createElement(tag);
 element.className=cls;
 element.textContent=text;
 return element;
};

export function createStaffOfficeThemePreview(style:string):HTMLElement {
 const root=el("div","ppw-staff ppw-staff-theme-preview");
 root.dataset.staffOfficeTheme=staffOfficeThemeClass(style);
 root.setAttribute("aria-label","Staff Office theme preview");
 const header=el("header","ppw-staff-head");
 header.append(staffOfficeBrand(style));
 const tabs=el("div","ppw-staff-nav ppw-staff-workspaces");
 for (const [key,label] of staffOfficeSections) {
  const tab=el("span","ppw-staff-button",label);
  if(key==="MEETINGS")tab.setAttribute("aria-current","page");
  tabs.append(tab);
 }
 const panel=el("section","ppw-staff-panel");
 panel.append(el("h2","","Weekly agenda"));
 root.append(header,tabs,panel);
 return root;
}
