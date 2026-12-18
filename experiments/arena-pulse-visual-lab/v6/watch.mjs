import { createAnimatedEventPoster } from "../../../src/ui/animated-event-poster.ts";
import {
  resultsPresentation,
  createResultsEdition,
} from "../../../src/ui/results-presentation.ts";
import {
  certifiedBody,
  resultsHeader,
  resultsMasthead,
  finishLabel,
  matchPortraits,
  publicSummaryStrip,
} from "ppw-ui";
import {
  readRingsideProgress,
  writeRingsideProgress,
} from "../../../src/ui/ringside-progress.ts";
import { createWrestlerPortrait } from "../../../src/ui/wrestler-portrait.ts";
import { createBroadcastPackageFrame } from "../../../src/ui/broadcast-package-frame.ts";
import { promotionBrand } from "../../../src/ui/broadcast-identity.ts";
import { el, button, link, remember, read } from "./dom.mjs";
import { venues, occupancy } from "../v5/mapping.mjs";
import { paint, palettes } from "./paint.mjs";
import { decision, meter, titleWin } from "./moments.mjs";
import registry from "../v5-evidence/portraits.json";
const scope = { worldId: "arena-v6", playerId: "local-manager" };
const routes = ["watch", "weekly"];
const sources = ["v5/show.json", "weekly.json"];
const scopeKey = (i) => "tape:" + routes[i];
const badge = (t) => el("span", "eyebrow", t);
const primary = (label, fn) => button(label, fn, "primary");
const actions = (...items) => el("div", "actions", ...items);
const format = (n) => n.toLocaleString("en-GB");
const label = (e) =>
  e.fallout?.title?.name ??
  {
    SINGLES: "Singles match",
    "2v2": "Tag team match",
    "3-WAY": "Three-way match",
  }[e.matchContext?.format] ??
  e.headline;
function edition(i, saved, show) {
  const venue = i ? 0 : 1;
  const [house, capacity] = venues[venue];
  return {
    ...saved,
    venue,
    house,
    capacity,
    p: i ? 1 : 2,
    event: show.showName,
    attendance: show.economics.attendance,
  };
}
export function library(root, saved) {
  root.append(
    badge("Ringside  /  Results archive"),
    el("h1", "", "Tape Library"),
  );
  for (const [i, route] of routes.entries()) {
    const original = read(scopeKey(i), null);
    const name = original?.event ?? (i ? "Crown Live" : "The Grand Stage");
    const info = original
      ? original.name + " · " + original.house
      : "First screening · " + saved.name;
    const tape = el(
      "article",
      "tape",
      badge(
        i ? "Weekly TV   /   Illustrative card" : "PPV   /   Original V5 card",
      ),
      el("h2", "", name),
      el("p", "quiet", info),
      actions(
        link("Watch show", "#" + route, "primary"),
        link("Full show", "#" + route + "-full"),
      ),
    );
    tape.style.setProperty("--tone", palettes[(original ?? saved).color][1]);
    root.append(tape);
  }
  root.append(
    el(
      "p",
      "hint",
      "The first screening saves the appearance for this browser. Preview your current House style without replacing either tape.",
    ),
    actions(
      link("PPV preview", "#watch-demo"),
      link("TV preview", "#weekly-demo"),
    ),
    el("h2", "", "Opening examples"),
    actions(
      link("Animated PPV", "#watch-poster"),
      link("Custom PPV", "#watch-custom"),
      link("Results skin", "#watch-skin"),
    ),
    actions(
      link("Crowd reaction guide", "#reactions"),
      link("Archived V5 lab", "v5/"),
    ),
  );
}
function angleCards(e) {
  const ctx = e.segmentContext;
  const names = [
    ...ctx.actorNames,
    ...(ctx.targetPresence === "ON_SCREEN" ? ctx.targetNames : []),
  ];
  const strip = el("div", "ppw-result-lineup");
  for (const name of names) {
    const fallback = el(
      "span",
      "ppw-result-photo-fallback",
      promotionBrand(name).mark,
    );
    const well = el("span", "ppw-result-photo", fallback);
    const id = registry[name]?.[0];
    const image = id && createWrestlerPortrait(name, 140, id);
    if (image) {
      image.onload = () => (fallback.hidden = true);
      image.onerror = () => image.remove();
      well.append(image);
    }
    strip.append(
      el(
        "div",
        "ppw-result-team",
        el(
          "div",
          "ppw-result-competitor",
          well,
          el("span", "ppw-result-competitor-name", name),
        ),
      ),
    );
  }
  return strip;
}
function shot(e) {
  if (e.type === "MATCH") return 0;
  return ["DEBUT", "VIDEO_PACKAGE", "CONFRONTATION"].includes(e.segmentKind)
    ? 2
    : 1;
}
function rating(e) {
  const stars = e.fallout?.ratingStars ?? e.segmentRatingStars;
  const minutes = e.fallout?.actualMinutes ?? e.segmentMinutes;
  return el(
    "div",
    "stats",
    el("strong", "", "★ " + stars.toFixed(2) + " / 5"),
    el("span", "", e.type === "MATCH" ? "Match rating" : "Angle execution"),
    el("span", "", minutes + " min"),
  );
}
export async function watch(root, weekly, saved, mode) {
  const i = Number(weekly);
  const response = await fetch(sources[i]);
  if (!response.ok) throw Error("Missing show");
  const show = await response.json();
  if (!root.isConnected) return;
  const { entries, showId } = show,
    N = entries.length;
  // Isolated examples stand in for already authorised CompletedShowView fields.
  const example = !weekly && ["poster", "custom", "skin"].includes(mode);
  const demo = mode === "demo" || example;
  if (example) {
    if (mode === "skin") show.resultsSkin = "FIGHT_NIGHT";
    else show.eventPosterStyle = "THUNDER_STRIKE";
    if (mode === "custom") show.customArt = "poster-example.webp";
  }
  const setup = demo
    ? edition(i, saved, show)
    : read(scopeKey(i), edition(i, saved, show));
  if (!demo) remember(scopeKey(i), setup);
  const f = occupancy(setup.attendance, setup.capacity, setup.venue);
  const tone = palettes[setup.color][1];
  root.className = "showroot ppw-results " + (weekly ? "weekly" : "premium");
  root.style.setProperty("--tone", tone);
  const prior = readRingsideProgress(demo ? undefined : scope, showId);
  let count = mode === "full" ? N : Math.min(prior.revealed, N);
  let position =
    mode === "full" || prior.full
      ? N
      : prior.introHandled
        ? Math.max(0, count - 1)
        : -1;
  const backgrounds = new Map();
  function backdrop(container, a, opening = false) {
    if (f === null) return;
    if (!backgrounds.has(a)) {
      const task = paint({ ...setup, a, f }).then((full) => {
        if (a === 2) return full;
        const small = el("canvas");
        small.width = 800;
        small.height = 450;
        small.getContext("2d").drawImage(full, 0, 0, 800, 450);
        full.width = 1;
        return small;
      });
      backgrounds.set(a, task);
    }
    return backgrounds
      .get(a)
      .then((frame) => {
        if (!container.isConnected) return;
        const c = el("canvas");
        c.width = opening ? 1600 : 800;
        c.height = (c.width * 9) / 16;
        c.getContext("2d").drawImage(frame, 0, 0, c.width, c.height);
        c.dataset.angle = ["hardcam", "ringside", "entrance"][a];
        container.prepend(c);
      })
      .catch(() => {
        backgrounds.delete(a);
        container.classList.add("no-art");
      });
  }
  function save() {
    if (!demo)
      writeRingsideProgress(scope, showId, {
        revealed: count,
        full: position === N,
        ...(position >= 0 ? { introHandled: true } : {}),
      });
  }
  function go(index) {
    position = index;
    if (position === N) count = N;
    save();
    draw();
    window.scrollTo(0, 0);
  }
  function replay() {
    count = 0;
    go(-1);
  }
  function extend(article, e, first) {
    const head = article.querySelector(".bill");
    head.classList.remove("premiere");
    if (e.matchContext) {
      const actors = head.querySelectorAll(".ppw-result-competitor");
      e.matchContext.sideParticipants.flat().forEach(({ name }, index) => {
        if (!e.matchContext.winnerNames.includes(name)) return;
        actors[index].dataset.winner = "true";
        actors[index]
          .querySelector(".ppw-result-photo")
          .append(el("small", "ppw-pulse-winner", "WINNER"));
      });
      article.append(decision(e, finishLabel(e), head, first));
    }
    const body = certifiedBody(e, show);
    body.querySelector(".ppw-pulse-thermometer")?.remove();
    const story = body.querySelector(".ppw-ringside-slot");
    story.tabIndex = -1;
    article.append(body, rating(e), meter(e, first));
    if (first)
      (head.querySelector(".moment button") ?? story).focus({
        preventScroll: true,
      });
  }
  function segment(e, revealed, archive = false) {
    const match = e.type === "MATCH";
    const card = el("article", "segment " + (match ? "bout" : "angle"));
    card.dataset.slot = e.slotId;
    if (e.matchContext?.championshipContested) card.classList.add("gold");
    if (["DEBUT", "CONFRONTATION"].includes(e.segmentKind))
      card.classList.add("feature");
    const head = el("div", "bill");
    if (!archive && !revealed) head.classList.add("premiere");
    const strip = match
      ? matchPortraits({
          type: "MATCH",
          matchContext: {
            sideParticipants: e.matchContext.sideParticipants,
            winnerNames: [],
          },
        })
      : angleCards(e);
    const place = e.matchContext?.isMainEvent
      ? "Main event"
      : match
        ? "In the ring"
        : e.segmentKind === "INTERVIEW"
          ? "Backstage"
          : "On air";
    const bug = el("div", "signal", el("i"), el("i"), el("i"));
    bug.ariaHidden = "true";
    const wall = el("span", "wall", promotionBrand(setup.name).mark);
    wall.ariaHidden = "true";
    head.append(
      wall,
      bug,
      badge(
        (archive ? String(e.position + 1).padStart(2, "0") + "  /  " : "") +
          place +
          "   ·   " +
          setup.event,
      ),
      el("h2", "", label(e)),
      strip,
    );
    backdrop(head, shot(e));
    card.append(head);
    if (revealed) extend(card, e, false);
    return card;
  }
  function arena() {
    const intro = el(
      "div",
      "intro",
      el(
        "div",
        "introtext",
        badge(setup.name),
        el("h1", "", setup.event),
        el(
          "p",
          "",
          setup.house + " · " + format(setup.attendance) + " in attendance",
        ),
      ),
    );
    return intro;
  }
  function start() {
    const scene = arena();
    scene.classList.add("cinematic");
    const advance = () => {
      if (scene.isConnected) go(0);
    };
    const next = primary("Continue", advance);
    root.replaceChildren(scene, actions(next));
    window.scrollTo(0, 0);
    next.focus({ preventScroll: true });
    Promise.resolve(backdrop(scene, 2, true)).then(() => {
      if (!scene.isConnected) return;
      scene.classList.add("rolling");
      if (!matchMedia("(prefers-reduced-motion: reduce)").matches)
        setTimeout(advance, 4500);
    });
  }
  function opening() {
    const cover = el("div", "show-cover");
    const premium = show.bookingClass === "PREMIUM";
    const skin = resultsPresentation(show.resultsSkin);
    if (skin) {
      cover.dataset.resultsSkin = skin;
      cover.append(createResultsEdition(skin, "card", show));
    }
    const graphic = premium
      ? createAnimatedEventPoster({
          style: show.eventPosterStyle,
          eventName: setup.event,
          promotionName: setup.name,
          completed: true,
        })
      : show.broadcastPackage &&
        createBroadcastPackageFrame({
          style: show.broadcastPackage,
          kind: "OPEN",
          promotion: setup.name,
          show: setup.event,
          televised: show.audience?.format === "TV",
          period: show,
        });
    function fallback() {
      if (graphic) cover.append(graphic);
      else if (skin)
        cover.append(
          el(
            "div",
            "edition-event",
            badge(setup.name),
            el("h1", "", setup.event),
          ),
        );
      else {
        const banner = arena();
        cover.append(banner);
        backdrop(banner, 2, true);
      }
    }
    if (premium && show.customArt) {
      const art = el("img", "custom-art");
      art.alt = setup.event + " poster";
      const stage = el(
        "section",
        "custom-cover",
        art,
        badge(setup.name),
        el("h1", "", setup.event),
      );
      art.onerror = () => {
        stage.remove();
        fallback();
      };
      cover.append(stage);
      art.src = show.customArt;
    } else fallback();
    root.append(
      cover,
      actions(
        primary("Start show", start),
        link(
          weekly ? "Watch the PPV" : "Watch weekly TV",
          weekly ? "#watch" : "#weekly",
        ),
      ),
      actions(
        button("Complete results", () => go(N), "text"),
        link("House style", "#house"),
      ),
    );
    root.append(
      el(
        "p",
        "quiet note",
        weekly
          ? "Illustrative weekly fixture · Five segments, including a debut, a return and two title matches."
          : "Seven segments · The original result text and championship names are preserved.",
      ),
    );
  }
  function summary() {
    const block = el(
      "section",
      "summary",
      badge("Final bell"),
      el("h2", "", setup.event),
    );
    if (!weekly) block.append(publicSummaryStrip(show));
    for (const e of entries) {
      const t = titleWin(e);
      if (t) block.append(el("p", "champ", t.name + " · " + t.winnerName));
    }
    block.append(
      el(
        "p",
        "quiet",
        setup.house + " · " + format(setup.attendance) + " in attendance",
      ),
    );
    root.append(
      block,
      actions(
        button("Previous", () => go(N - 1)),
        primary("Replay", replay),
      ),
      el("h2", "fulltitle", "Full show"),
    );
    for (const entry of entries) root.append(segment(entry, true, true));
    root.append(
      actions(
        link("Tape Library", "#tapes"),
        button("Back to top", () => window.scrollTo(0, 0)),
      ),
    );
  }
  function draw() {
    root.replaceChildren();
    if (demo)
      root.append(
        el("p", "preview-label", "House style preview · Tape unchanged"),
      );
    if (position === -1 || position === N) {
      root.append(
        resultsHeader({
          openArchive: () => (location.hash = "tapes"),
          back: () => (location.hash = "book"),
          backLabel: "Event Planner",
        }),
        resultsMasthead(show),
      );
      return position === N ? summary() : opening();
    }
    const entry = entries[position],
      revealed = position < count;
    const article = segment(entry, revealed);
    const top = el(
      "div",
      "between step",
      link("‹ Tape Library", "#tapes"),
      el("strong", "", setup.name),
      el(
        "span",
        "",
        String(position + 1).padStart(2, "0") +
          " / " +
          String(N).padStart(2, "0"),
      ),
    );
    const advance = () =>
      primary(
        position === N - 1
          ? "Show summary"
          : position + 1 < count
            ? "Next"
            : "Reveal next segment",
        () => go(position + 1),
      );
    const next = revealed
      ? advance()
      : primary(
          entry.type === "MATCH" ? "Reveal result" : "Reveal segment",
          () => {
            count = position + 1;
            save();
            extend(article, entry, true);
            next.replaceWith(advance());
          },
        );
    root.append(
      top,
      article,
      actions(
        button("Previous", () => go(position - 1)),
        next,
      ),
      actions(
        button("Complete results", () => go(N), "text"),
        button("Replay", replay, "text"),
      ),
    );
  }
  draw();
}
