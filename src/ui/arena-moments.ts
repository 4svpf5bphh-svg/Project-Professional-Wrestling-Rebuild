import type {ShowResultEntry} from "../db/show-results-view.js"
export function el(tag:string,cls="",...children:(string|Node)[]){
 const item=document.createElement(tag); item.className=cls; item.append(...children); return item
}
export const bands = [
  [0, "STFU!", "#a2aeca"],
  [20, "WHAT?!", "#d3afff"],
  [35, "WEAK POP", "#89b4eb"],
  [50, "GOOD POP", "#59d9b2"],
  [72, "HOT!", "#ffaf62"],
  [90, "MASSIVE POP!", "#ff7768"],
  [97, "MEGA POP!", "#ffda73"],
] as const;
export function reaction(score:number, reason?:string) {
  if (!Number.isFinite(score) || score < 0 || score > 100) return null;
  const level = bands.filter(([floor]) => score >= floor).length-1;
  const heat = reason === "HEEL_HEAT";
  return {
    level,
    phrase: heat
      ? score >= 90
        ? "NUCLEAR HEAT!"
        : score >= 72
          ? "LOUD BOOS!"
          : "HEEL HEAT"
      : bands[level][1],
    tint: heat ? "#ff9773" : bands[level][2],
  };
}
export const reduced = () =>
  matchMedia("(prefers-reduced-motion: reduce)").matches;
export function meter(entry:ShowResultEntry, first:boolean) {
  const score = entry.crowdResponse;
  const r = reaction(score, entry.audienceReaction?.reason);
  if (!r) return el("p", "quiet", "Crowd response unavailable");
  const fill = el("i"),
    rail = el("div", "rail", fill);
  const word = el("strong", "reaction", r.phrase);
  const number = el("b", "number", Math.round(score) + " / 100");
  const box = el(
    "section",
    "meter",
    el("div", "reading", el("div", "", el("div", "sd-kicker", "Crowd response"), word), number),
    rail,
  );
  box.dataset.level = String(r.level);
  box.style.setProperty("--heat", r.tint);
  box.style.setProperty("--response", String(score / 100));
  box.setAttribute(
    "aria-label",
    "Crowd response " + Math.round(score) + " out of 100 · " + r.phrase,
  );
  box.setAttribute("role", "img");
  if (first && !reduced()) {
    box.classList.add("charging");
    const finish = () => {
      box.classList.remove("charging");
      box.classList.add("hit");
    };
    fill.onanimationend = finish;
    fill.addEventListener("animationcancel",finish);
  }
  return box;
}
export function titleWin(entry:ShowResultEntry) {
  const t = entry.fallout?.title;
  return entry.type === "MATCH" &&
    t?.changed === true &&
    t.winnerName?.trim() &&
    t.winnerName !== t.priorHolderName
    ? t
    : null;
}
