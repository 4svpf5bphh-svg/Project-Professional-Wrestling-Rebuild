import {staffOfficeThemeByStyle,type StaffOfficeThemeStyle} from "../domain/staff-office-themes.js";
import "./staff-office-themes.css";

export const staffOfficeSections = [
 ["MEETINGS","Staff Meeting"],
 ["TEAM","My Staff"],
 ["MARKET","Staff Market"],
 ["GORILLA","Gorilla Position"],
 ["DELEGATION","Delegation"],
] as const;

const officeBranding:Record<StaffOfficeThemeStyle,readonly [string,string,string]> = {
 GORILLA_CONTROL:["Production desk","Live production","Run the show from behind the curtain."],
 TERRITORY_ROOM:["Booking ledger","Office copy","The week’s business, in black and white."],
 EXECUTIVE_SUITE:["Executive office","Private briefing","Leadership. Strategy. Performance."],
 EWR_OFFICE_2002:["PPW management system","OFFICE.EXE","Staff management · Weekly report"],
 UNDERGROUND_OFFICE:["Independent wrestling","DIY booking","The business behind the rebellion."],
 CREATIVE_STUDIO:["Creative workshop","Studio notes","Ideas, people and plans."],
 BROADCAST_NEWSROOM:["Sports network","On air","Your weekly management bulletin."],
 NEON_CONTROL:["Production grid","System online","Creative control, illuminated."],
 STEELWORKS_OFFICE:["Industrial control","Operations","Hard work. Precise execution."],
};

export function staffOfficeBrand(style?:string|null):HTMLElement {
 const theme=staffOfficeThemeByStyle(style);
 if(theme) {
  const [desk,mark,caption]=officeBranding[theme.style];
  const banner=document.createElement("div");
  banner.className="ppw-staff-themed-brand";
  const brandline=document.createElement("div");
  brandline.className="ppw-staff-brandline";
  const name=document.createElement("span");
  name.textContent=desk;
  const stamp=document.createElement("span");
  stamp.className="ppw-staff-brand-stamp";
  stamp.textContent=mark;
  brandline.append(name,stamp);
  const title=document.createElement("h1");
  title.textContent="Staff Office";
  const subtitle=document.createElement("p");
  subtitle.className="ppw-staff-brand-subtitle";
  subtitle.textContent=caption;
  banner.append(brandline,title,subtitle);
  return banner;
 }

 const brand = document.createElement("div");
 brand.className = "ppw-v22-office-brand ppw-v22-staff-brand";
 const wordmark = document.createElement("div");
 wordmark.className = "ppw-v22-office-wordmark";
 const emblem = document.createElement("span");
 emblem.className = "ppw-v22-office-emblem";
 emblem.textContent = "▤";
 emblem.setAttribute("aria-hidden","true");
 const title = document.createElement("h1");
 title.textContent = "Staff Office";
 wordmark.append(emblem,title);
 brand.append(wordmark);
 return brand;
}
