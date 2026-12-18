import { el, button, link } from "./dom.mjs";
import { premiumChampionshipArtworkSource } from "../../../src/ui/championship-artwork.ts";
export const bands = [
  [0, "STFU!", "#a2aeca"],
  [20, "WHAT?!", "#d3afff"],
  [35, "WEAK POP", "#89b4eb"],
  [50, "GOOD POP", "#59d9b2"],
  [70, "HOT!", "#ffaf62"],
  [85, "MASSIVE POP!", "#ff7768"],
  [97, "MEGA POP!", "#ffda73"],
];
export function reaction(score, reason) {
  if (!Number.isFinite(score) || score < 0 || score > 100) return null;
  const level = bands.findLastIndex(([floor]) => score >= floor);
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
export function meter(entry, first) {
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
  box.dataset.level = r.level;
  box.style.setProperty("--heat", r.tint);
  box.style.setProperty("--response", score / 100);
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
    fill.onanimationcancel = finish;
  }
  return box;
}
export function guide(root) {
  root.className = "showroot";
  root.append(
    link("‹ Ringside", "#watch"),
    el("h1", "", "Crowd reactions"),
    el(
      "p",
      "quiet",
      "Sample scores · Tap a band to replay its reveal. Heel heat follows the recorded audience reaction.",
    ),
  );
  for (const [i, score] of [13, 28, 43, 64.7, 79, 92, 99, 88].entries()) {
    const sample = {
      crowdResponse: score,
      audienceReaction: i === 7 ? { reason: "HEEL_HEAT" } : undefined,
    };
    const from = bands[i]?.[0];
    const range =
      i === 7 ? "Heel heat" : from + "–" + ((bands[i + 1]?.[0] ?? 101) - 1);
    const play = button(range, () =>
      row.lastChild.replaceWith(meter(sample, true)),
    );
    const row = el("div", "example", play, meter(sample, false));
    root.append(row);
  }
}
export function titleWin(entry) {
  const t = entry.fallout?.title;
  return entry.type === "MATCH" &&
    t?.changed === true &&
    t.winnerName?.trim() &&
    t.winnerName !== t.priorHolderName
    ? t
    : null;
}
function belt(t) {
  const art = el("img");
  art.alt = "";
  art.src = premiumChampionshipArtworkSource(t.name, t.division).replace(
    "/branding/arena-pulse/",
    "",
  );
  art.onerror = () => art.replaceWith(el("b", "missing-belt", "★"));
  return art;
}
export function decision(entry, finish, head, first) {
  const t = titleWin(entry);
  const result = el("div", "decision");
  const winners = entry.matchContext.winnerNames;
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
          ?.querySelector(".ppw-ringside-slot")
          ?.focus({ preventScroll: true });
    };
    const skip = button("Skip", close);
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
