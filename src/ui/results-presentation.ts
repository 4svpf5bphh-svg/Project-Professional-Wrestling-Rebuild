import "./results-presentation.css";

const resultsEditions = {
 "territory-tv": {label:"Territory TV", title:"Ringside Report", channel:"PPW Territory Television", card:"The complete night", aftermath:"The aftermath"},
 "fight-night": {label:"Fight Night", title:"Fight Night", channel:"PPW Sports", card:"Match report", aftermath:"After the bell"},
 "underground-zine": {label:"Underground Zine", title:"Underground Zine", channel:"The Underground Report", card:"Every bell. Every brawl.", aftermath:"After the bell!"},
 "retro-booker-02": {label:"Retro Booker ’02", title:"Retro Booker ’02", channel:"PPW Booker 2002 / Results.exe", card:"Match results", aftermath:"After the show"},
} as const;

export function resultsPresentation(style:string|null|undefined) {
 const key = style?.replace(/^RESULTS_/, "").toLowerCase().replaceAll("_", "-");
 return key && Object.prototype.hasOwnProperty.call(resultsEditions, key)
  ? key as keyof typeof resultsEditions : null;
}

export function createResultsEdition(style:keyof typeof resultsEditions, context:"card"|"aftermath"|"preview"="card"):HTMLElement {
 const edition = resultsEditions[style];
 const header = document.createElement("header");
 header.className = "ppw-results-edition";
 header.dataset.resultsSkin = style;
 const channel = document.createElement("span");
 channel.textContent = style==="retro-booker-02"&&context==="card" ? "File 02 / "+edition.channel : edition.channel;
 const title = document.createElement(context==="preview" ? "strong" : "h2");
 title.textContent = context==="aftermath" ? edition.aftermath :
  context==="preview" ? edition.label : edition.title;
 const subtitle = document.createElement("small");
 subtitle.textContent = context==="aftermath" ? edition.label : edition.card;
 header.append(channel, title, subtitle);
 return header;
}
