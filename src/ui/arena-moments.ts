import type {ShowResultEntry} from "../db/show-results-view.js"
import {premiumChampionshipArtworkSource} from "./championship-artwork.js"
export function el(tag:string,cls="",...children:(string|Node)[]){
 const item=document.createElement(tag); item.className=cls; item.append(...children); return item
}
export const bands = [
  [0, "STFU!", "#a2aeca"],
  [20, "WHAT?!", "#d3afff"],
  [35, "WEAK POP", "#89b4eb"],
  [50, "GOOD POP", "#59d9b2"],
  [70, "HOT!", "#ffaf62"],
  [85, "MASSIVE POP!", "#ff7768"],
  [97, "MEGA POP!", "#ffda73"],
] as const;
export function reaction(score:number, reason?:string) {
  if (!Number.isFinite(score) || score < 0 || score > 100) return null;
  const level = bands.filter(([floor]) => score >= floor).length-1;
  const heat = reason === "HEEL_HEAT";
  return {
    level,
    phrase: heat
      ? score >= 85
        ? "NUCLEAR HEAT!"
        : score >= 70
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
  const number = el("b", "number", score + " / 100");
  const box = el(
    "section",
    "meter",
    el("div", "reading", el("span", "", "Crowd"), word, number),
    rail,
  );
  box.dataset.level = String(r.level);
  box.style.setProperty("--heat", r.tint);
  box.style.setProperty("--response", String(score / 100));
  box.setAttribute(
    "aria-label",
    "Crowd response " + score + " out of 100 · " + r.phrase,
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
function belt(t:NonNullable<ReturnType<typeof titleWin>>) {
  const art = document.createElement("img");
  art.alt = "";
  art.src = premiumChampionshipArtworkSource(t.name,t.division??"SINGLES");
  art.onerror = () => art.replaceWith(el("b", "missing-belt", "★"));
  return art;
}
export function decision(entry:ShowResultEntry, finish:string, head:HTMLElement, first:boolean) {
  const t = titleWin(entry);
  const result = el("div", "decision");
  const winners = entry.matchContext?.winnerNames??[];
  if (!t) {
    result.append(
      el(
        "strong",
        "",
        winners.length
          ? (winners.length > 1 ? "Winners" : "Winner") +
              " · " +
              winners.join(" & ")
          : "No winner",
      ),
      el("span", "", finish),
    );
    return result;
  }
  const caption = t.division === "TAG" ? "New champions" : "New champion";
  result.classList.add("title-win");
  result.append(
    belt(t),
    el("div", "", el("small", "", caption), el("strong", "", t.winnerName)),
    el("span", "", finish),
  );
  if (first && !reduced()) {
    const plate = el("div", "metal", el("div", "", belt(t)));
    const close = () => {
      const moveFocus = scene.contains(document.activeElement);
      clearTimeout(timer);
      scene.remove();
      head.classList.remove("celebrating");
      if (moveFocus)
        head.parentElement
          ?.querySelector<HTMLElement>(".ppw-ringside-slot")
          ?.focus({ preventScroll: true });
    };
    const skip = document.createElement("button"); skip.type="button"; skip.textContent="Skip"; skip.onclick=close;
    const scene = el(
      "div",
      "moment",
      el("span", "title-name", t.name),
      plate,
      el(
        "div",
        "award-name",
        el("small", "", caption),
        el("strong", "", t.winnerName),
      ),
      skip,
    );
    const timer = setTimeout(close, 3150);
    scene.onkeydown = (e) => {
      if (e.key === "Escape") close();
    };
    head.classList.add("celebrating");
    head.append(scene);
  }
  return result;
}
