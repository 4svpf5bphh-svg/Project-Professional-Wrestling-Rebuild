import "./staff-office-themes.css";

export const staffOfficeSections = [
 ["MEETINGS","Staff Meeting"],
 ["TEAM","My Staff"],
 ["MARKET","Staff Market"],
 ["GORILLA","Gorilla Position"],
 ["DELEGATION","Delegation"],
] as const;

export function staffOfficeBrand():HTMLElement {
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
