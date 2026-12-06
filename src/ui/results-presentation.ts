import "./results-presentation.css";

const resultsEditions = {
 "territory-tv": {label:"Territory TV", title:"Ringside Report", channel:"PPW Territory Television", card:"The wrestling journal", aftermath:"The aftermath"},
 "fight-night": {label:"Fight Night", title:"Fight Night", channel:"PPW / Fight Night", card:"The official fight report", aftermath:"After the bell"},
 "underground-zine": {label:"Underground Zine", title:"Underground Zine", channel:"PPW / Underground Zine", card:"Independent wrestling press", aftermath:"After the bell!"},
 "retro-booker-02": {label:"Retro Booker ’02", title:"Retro Booker ’02", channel:"PPW / Event Report", card:"Classic booking sim", aftermath:"After the show"},
} as const;
const editionIssueLabel={"territory-tv":"Weekly edition","fight-night":"Roundup",
 "underground-zine":"Issue","retro-booker-02":"Report"} as const;

export function resultsPresentation(style:string|null|undefined) {
 const key = style?.replace(/^RESULTS_/, "").toLowerCase().replaceAll("_", "-");
 return key && Object.prototype.hasOwnProperty.call(resultsEditions, key)
  ? key as keyof typeof resultsEditions : null;
}

export function createResultsEdition(style:keyof typeof resultsEditions, context:"card"|"aftermath"|"preview"="card",
 period?:{year:number;week:number}):HTMLElement {
 const edition = resultsEditions[style];
 const header = document.createElement("header");
 header.className = "ppw-results-edition";
 header.dataset.resultsSkin = style;
 const channel = document.createElement("span");
 channel.textContent = edition.channel;
 const masthead=document.createElement("div");
 masthead.className="ppw-results-edition-masthead";
 masthead.append(channel);
 if(period) {
  const date=document.createElement("span");
  date.textContent=style==="territory-tv"?"Vol. "+String(period.year).padStart(2,"0")+" / No. "+period.week:
   "Y"+period.year+" / W"+period.week;
  masthead.append(date);
 }
 const title = document.createElement(context==="preview" ? "strong" : "h2");
 title.textContent = context==="aftermath" ? edition.aftermath :
  context==="preview" ? edition.label : edition.title;
 const subtitle = document.createElement("small");
 subtitle.className="ppw-results-edition-footer";
 const descriptor=document.createElement("span");
 descriptor.textContent = context==="aftermath" ? edition.label : edition.card;
 subtitle.append(descriptor);
 if(period) {
  const issue=document.createElement("span");
  issue.textContent=editionIssueLabel[style]+(style==="territory-tv"?"":" "+String(period.week).padStart(3,"0"));
  subtitle.append(issue);
 }
 header.append(masthead, title, subtitle);
 return header;
}

export function createReportCrowdChart(scores:readonly {position:number;crowdResponse:number}[]):SVGSVGElement {
 const namespace="http://www.w3.org/2000/svg";
 const chart=document.createElementNS(namespace,"svg");
 chart.classList.add("ppw-crowd-curve","ppw-report-chart");
 chart.setAttribute("viewBox","0 0 300 100");
 chart.setAttribute("aria-hidden","true");
 const grid=document.createElementNS(namespace,"path");
 grid.setAttribute("d","M15 12H285 M15 47H285 M15 82H285");
 grid.classList.add("ppw-report-chart-grid");
 chart.append(grid);
 const lower=Math.min(50,...scores.map(point=>Math.floor(point.crowdResponse/10)*10));
 const points=scores.map((score,index)=>({
  x:15+270*index/(scores.length-1),
  y:82-70*(score.crowdResponse-lower)/(100-lower),
 }));
 const trace=document.createElementNS(namespace,"polyline");
 trace.classList.add("ppw-report-chart-trace");
 trace.setAttribute("points",points.map(({x,y})=>x+","+y).join(" "));
 chart.append(trace);
 const labelInterval=Math.ceil(scores.length/8);
 for(const [index,{x,y}] of points.entries()) {
  const dot=document.createElementNS(namespace,"circle");
  dot.setAttribute("cx",String(x));
  dot.setAttribute("cy",String(y));
  dot.setAttribute("r",scores.length>12?"2":"3.5");
  chart.append(dot);
  if(index%labelInterval!==0&&index!==scores.length-1)continue;
  const label=document.createElementNS(namespace,"text");
  label.setAttribute("x",String(x));
  label.setAttribute("y","95");
  label.setAttribute("text-anchor","middle");
  label.textContent=String(scores[index]!.position+1);
  chart.append(label);
 }
 return chart;
}
