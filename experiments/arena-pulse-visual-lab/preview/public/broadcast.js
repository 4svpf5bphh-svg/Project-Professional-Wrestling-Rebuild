import { profiles } from "./receipt.js";
import {
  arenaVenue,
  reaction as crowdBand,
  segmentTemperature,
  titleWin,
} from "./released-presentation.js";
const $ = (s) => document.querySelector(s),
  main = $("main"),
  media = "media/lab/";
const register = await fetch(media + "roster.json").then((r) => r.json());
const club = new Map(register.map(([name, file, id]) => [id, { name, file }]));
const player = (id) => club.get(id);
const art = (file, alt = "", cls = "") =>
  `<img class="${cls}" src="${media + file}" alt="${alt}">`;
const photo = (id, cls = "") =>
  player(id) ? art(player(id).file, "", cls) : "";
const fmt = (n) => n.toLocaleString("en-US");
const kicker = (t) => `<div class="kicker">${t}</div>`;
const btn = (id, label, cls = "") =>
  `<button id="${id}" class="${cls}">${label}</button>`;
const mutedMotion = matchMedia("(prefers-reduced-motion: reduce)");
const celebrated = new Set();
const memory = new Map();
let profile = 0,
  step = 0,
  film = false,
  show,
  skin,
  section;
// Profile switching compares already resolved, controller-scoped views.
// In the game the server alone resolves ownership, tenure and eligible series.
const tvKeys = {
  MIDNIGHT_FREQUENCY: "midnight-frequency",
  THE_GRAND_STAGE: "the-grand-stage",
  PRIZEFIGHT: "prizefight",
};
const kind = () => (show.bookingClass === "PREMIUM" ? "PPV" : "TV");
function openingKey() {
  return kind() === "PPV"
    ? show.eventPosterStyle === "VEGAS_LIGHTS"
      ? "vegas-lights"
      : "premium-live"
    : tvKeys[show.broadcastPackage] || "arena-pulse";
}
const key = () => "ppw-lab-v2:intro:" + kind();
function enabled() {
  try {
    return (localStorage.getItem(key()) ?? memory.get(key())) !== "off";
  } catch {
    return memory.get(key()) !== "off";
  }
}
function setIntro(on) {
  const value = on ? "on" : "off";
  memory.set(key(), value);
  try {
    localStorage.setItem(key(), value);
  } catch {}
}
function paint(html, focus = true) {
  const old = $("video");
  if (old) {
    old.onended = null;
    old.pause();
    old.removeAttribute("src");
    old.load();
  }
  main.innerHTML = html;
  if (focus) {
    window.scrollTo(0, 0);
    main.focus({ preventScroll: true });
  }
}
const titleChange = (e) => titleWin(e)?.winnerName;
const badge = () => `<span class="bug">${profiles[profile].label}</span>`;
function identity() {
  return `<div class="picker"><label for="channel">Broadcast identity</label><select id="channel">
 ${profiles.map(({ label, show: s }, i) => `<option value="${i}" ${i === profile ? "selected" : ""}>${label} · ${s.audience.format}</option>`).join("")}</select></div>`;
}
function stageImage() {
  if (skin === "vegas-lights") return "vegas-lights.svg";
  if (skin === "arena-pulse") return "home-arena.webp";
  if (skin === "premium-live") return "released2.webp";
  return skin + ".jpg";
}
function opening() {
  const custom = show.customPoster;
  return `<section class="marquee">
 ${art(stageImage(), "", "backdrop")}
 ${custom ? art("weekly-match.webp", "Local custom PPV poster", "custom " + custom.fit) : ""}
 <div class="marqueeTop"><span>Y${show.year} &nbsp; / &nbsp; Week ${show.week}</span>${badge()}</div>
 <div class="wordmark">${kicker("PPW &nbsp; / &nbsp; " + (kind() === "TV" ? "Weekly television" : "Pay-per-view"))}
 <h1>${show.showName}</h1>
 <div class="meta">${show.arenaSnapshot.venueName} &nbsp; • &nbsp; ${show.matchCount} matches &nbsp; • &nbsp; ${show.angleCount} angles</div></div></section>
 <section class="opening">
 ${identity()}
 <label class="toggle"><input type="checkbox" id="intros" ${enabled() ? "checked" : ""}><span></span>Play ${kind()} opening film <small>8 sec</small></label>
 ${btn("watch", '<span aria-hidden="true" class="playicon"></span> Watch show', "primary wide")}
 <p class="caption">${["Standard presentation · No purchase required", "Kayfabe Points · TV package preview", "Kayfabe Points · TV package preview", "Kayfabe Points · TV package preview", "Standard PPV · No purchase required", "Kayfabe Points · Series poster preview", "Private poster fixture · Vegas Lights series"][profile]}</p></section>`;
}
function play() {
  film = true;
  paint(`<div class="cinema"><div class="frame"><video playsinline muted controls preload="none" aria-label="Opening film" src="${media}intro-${skin}.mp4"></video><div hidden id="sign"><small>PPW</small>Ignition</div></div>
 <div id="filmstatus" role="status"></div><div class="actions">${btn("stop", "Back") + btn("skip", "Skip intro ›", "primary")}</div></div>`);
  const v = $("video");
  $("#skip").onclick = () => go(1);
  $("#stop").onclick = () => go(0);
  v.onended = () => go(1);
  v.ontimeupdate = () => {
    if (v.isConnected) $("#sign").hidden = !(v.duration - v.currentTime <= 3);
  };
  v.onplaying = () => {
    if (v.isConnected) $("#filmstatus").textContent = "";
  };
  v.onerror = () => {
    if (v.isConnected)
      $("#filmstatus").textContent = "Video unavailable. Skip to the arena.";
  };
  v.play().catch(() => {
    if (v.isConnected && !v.error)
      $("#filmstatus").textContent = "Tap play or skip to the arena.";
  });
}
// Approved V2 production captures for the hall1 snapshot. Other venue variants
// remain the responsibility of the production Arena Pulse renderer.
const venuePlates = { 1: { stage: "released2.webp", ring: "released0.webp" } };
function arena() {
  const snapshot = show.arenaSnapshot;
  const attendance = show.economics.attendance;
  const occupancy = Math.min(100, (100 * attendance) / snapshot.capacity);
  const plates = venuePlates[arenaVenue(snapshot.venueId, snapshot.capacity)];
  return `<section class="arena">
 ${plates ? `<img class="full" src="${media + plates.stage}" width="1600" height="900" alt="Entrance stage">` : ""}
 <div class="venue">${kicker(snapshot.promotionName + " · Arena Pulse")}<h1>${snapshot.venueName}</h1>
 <b>${fmt(attendance)} in attendance</b><p>${fmt(snapshot.capacity)} capacity · ${Math.round(occupancy)}% occupied · ${human(snapshot.productionLevel)} production</p></div>
 ${plates ? `<img class="full ring" src="${media + plates.ring}" width="1600" height="900" alt="Hard camera view of the full ring">` : ""}</section>`;
}
const formats = {
  SINGLES: "Singles match",
  "2v2": "Tag team match",
  "3-WAY": "Triple threat",
  "4-WAY": "Fatal four-way",
  PROMO: "In-ring promo",
  INTERVIEW: "Backstage interview",
  DEBUT: "On the ramp",
};
const finishes = {
  CLEAN_PIN: "Pinfall",
  FLASH_PIN: "Surprise pin",
  SUBMISSION: "Tap-out",
  DISQUALIFICATION: "Disqualification",
  COUNT_OUT: "Count-out",
  DRAW: "Draw",
  NO_CONTEST: "No contest",
  FOREIGN_OBJECT: "Controversial win",
  PROTECTED_FINISH: "Disputed decision",
  INJURY_STOPPAGE: "Referee stoppage",
  OVER_THE_TOP_ROPE: "Final elimination",
  RETRIEVAL: "Prize retrieval",
  TABLE_BREAK: "Table break",
  TEN_COUNT: "Ten-count knockout",
  VERBAL_SURRENDER: "I quit",
};
const human = (s) =>
  (s ?? "")
    .toLowerCase()
    .replaceAll("_", " ")
    .replace(/^./, (c) => c.toUpperCase());
const format = (e) =>
  formats[e.matchContext?.format || e.segmentKind] ||
  human(e.matchContext?.format || e.segmentKind) ||
  "Match";
const finish = (e) => finishes[e.outcome] || human(e.outcome) || "Decision";
const matchRating = (e) => e.fallout?.ratingStars ?? e.segmentRatingStars;
function billing(e) {
  const ctx = e.matchContext;
  const teams = ctx
    ? (ctx.sideParticipants ??
      ctx.sides.map((side) => side.map((name) => ({ name }))))
    : [
        [
          ...e.actorIds.map((personId, i) => ({
            personId,
            name: e.segmentContext?.actorNames[i],
          })),
          ...(e.segmentContext?.targetPresence === "ON_SCREEN"
            ? e.targetIds.map((personId, i) => ({
                personId,
                name: e.segmentContext.targetNames[i],
              }))
            : []),
        ],
      ];
  const title = e.fallout?.title;
  const label = ctx?.championshipContested && title ? title.name : format(e);
  const mentioned =
    e.segmentContext?.targetPresence === "MENTIONED"
      ? e.segmentContext.targetNames
      : [];
  return `<article class="billing ${ctx ? "bout" : "angle"}">
 <div class="cardhead">${kicker(ctx?.isMainEvent ? "Main event · " + format(e) : ctx ? "Match introduction" : "On location")}
 <h1>${label}</h1>${mentioned?.length ? `<p>Featuring ${teams[0].map(({ name }) => name).join(" & ")} · Addresses ${mentioned.join(" & ")}</p>` : ""}</div>
 <div class="faces n${teams.length}" style="--art:url('${media}${ctx ? "released0.webp" : e.segmentKind === "INTERVIEW" ? "backstage.webp" : "released2.webp"}')">
 ${teams.map((side, i) => `<div class="team">${ctx?.teamNames?.[i] ? `<b class="team-name">${ctx.teamNames[i]}</b>` : ""}${side.map(({ personId, name }) => `<figure>${photo(personId)}<figcaption>${name ?? player(personId)?.name ?? "Participant"}</figcaption></figure>`).join("")}</div>`).join("")}
 ${teams.length === 2 ? '<strong class="vs">VS</strong>' : ""}</div>
 ${ctx?.championshipContested && title?.priorHolderName ? `<div class="stakes">${art("world.webp", title.name)}<div>${kicker("Defending champion")}<b>${title.priorHolderName}</b></div></div>` : ""}
 </article>`;
}
function rating(e) {
  const score = matchRating(e);
  if (score == null) return "";
  const heat = segmentTemperature(score);
  return `<div class="rating">${e.type === "MATCH" ? `<span class="stars" aria-hidden="true">${[0, 1, 2, 3, 4].map((i) => `<i style="--fill:${Math.max(0, Math.min(100, (score - i) * 100))}%">★</i>`).join("")}</span>` : "<b>Angle heat · " + heat.label + "</b>"}<strong aria-label="${score.toFixed(2)} out of five stars">${score.toFixed(2)} / 5</strong></div>`;
}
function reaction(e) {
  const n = e.crowdResponse;
  const band = crowdBand(n, e.audienceReaction?.reason);
  if (!band) return '<div class="reaction">Crowd response unavailable</div>';
  return `<div class="reaction" style="--heat:${band.tint}"><div class="row"><div>${kicker("Crowd response")}<b class="pop-label">${band.phrase}</b></div><strong>${n} / 100</strong></div><div class="gauge" aria-hidden="true"><i style="width:${n}%"></i></div></div>`;
}
function verdict(e) {
  return e.type === "MATCH"
    ? (e.matchContext?.winnerNames?.join(" & ") || "No winner") +
        " · " +
        finish(e)
    : e.headline;
}
function result(e) {
  const ctx = e.matchContext,
    change = titleWin(e),
    winners = ctx?.winnerNames ?? [];
  const celebrationKey = show.showId + ":" + e.slotId;
  const animate = change && !review && !celebrated.has(celebrationKey);
  if (animate) celebrated.add(celebrationKey);
  const ids = ctx
    ? (ctx.sideParticipants ?? [])
        .flat()
        .filter((p) => winners.includes(p.name))
        .map((p) => p.personId)
    : e.actorIds;
  return `<article class="report">
 <div class="decision ${change ? "gold" : ""}"><div class="winners">${ids.map((id) => photo(id)).join("")}</div>
 <div><div class="kicker">${change ? (change.division === "TAG" ? "New champions" : "New champion") : ctx ? "Winner" + (ids.length > 1 ? "s" : "") : format(e)}</div>
 <h2>${ctx ? winners.join(" & ") || "No winner" : e.segmentContext?.actorNames.join(" & ") || e.headline}</h2>
 <b>${ctx ? finish(e) + (e.fallout?.actualMinutes != null ? " · " + e.fallout.actualMinutes + " min" : "") : e.segmentMinutes + " min"}</b></div></div>
 ${change ? `<div class="celebrate${animate ? " first-title" : ""}">${art("world.webp", change.name)}<div>${kicker("Certified title change")}<strong>${e.fallout.title.name}</strong><p>${change.priorHolderName} → ${change.winnerName}</p></div></div>` : ""}
 ${rating(e)}${reaction(e)}
 <div class="story"><h2>${e.headline}</h2>${e.summary
   .split("\n\n")
   .map((t) => `<p>${t}</p>`)
   .join("")}</div></article>`;
}
function summary() {
  const a = show.audience;
  const title = show.entries.find((entry) => titleWin(entry));
  const breakthrough = show.careerBreakthroughs?.[0];
  return `<section class="summary"><div class="final">${kicker("Final Bell · " + show.showName)}<h1>${show.crowdResponse}<small> / 100 crowd</small></h1>
 <div>${a.format === "TV" ? a.householdRating.toFixed(1) + " TV rating · " + fmt(a.estimatedViewers) + " viewers" : fmt(a.ppvBuys) + " PPV buys"} · ${fmt(show.economics.attendance)} attending</div></div>
 ${title || breakthrough ? `<div class="bell-headlines">${title ? `<div>${kicker("Championship changed hands")}<b>${titleWin(title).winnerName} · ${titleWin(title).name}</b></div>` : ""}${breakthrough ? `<div>${kicker("Career breakthrough")}<b>${breakthrough.name}</b></div>` : ""}</div>` : ""}
 <h2>Full results</h2>${show.entries.map((e, i) => `<button class="recap" data-replay="${i}"><span>0${i + 1}</span><div>${kicker(format(e) + " · " + (matchRating(e)?.toFixed(2) ?? "—") + " / 5")}<b>${verdict(e)}</b>${titleChange(e) ? "<em> New champion</em>" : ""}</div>›</button>`).join("")}</section>`;
}
const end = () => 2 + 2 * show.entries.length;
let review = false;
let reviewReturn;
function go(n) {
  step = n;
  film = false;
  director();
}
function director() {
  show = profiles[profile].show;
  skin = openingKey();
  document.body.dataset.skin = skin;
  const index = Math.floor((step - 2) / 2),
    e = show.entries[index],
    revealed = step % 2 === 1;
  const label =
    step === 1
      ? "Arena reveal"
      : step === end()
        ? "Show complete"
        : `Segment ${index + 1} of ${show.entries.length}`;
  const next = !step
    ? ""
    : review
      ? revealed
        ? reviewReturn
          ? "Back to analysis"
          : "Back to summary"
        : "Reveal again"
      : step === 1
        ? "First segment"
        : step === end()
          ? "After the Bell"
          : !revealed
            ? e.type === "MATCH"
              ? "Reveal result"
              : "Watch angle"
            : step === end() - 1
              ? "Show summary"
              : "Next segment";
  const bar = `<div class="actions director-actions">${btn("prev", review ? (revealed ? "Intro" : "Summary") : "‹ Back") + btn("next", next + " &nbsp; ›", "primary")}</div>`;
  paint(
    step === 0
      ? opening()
      : `<div class="channelbar">${badge()}<b>${label}</b></div>
 <div class="timeline" aria-hidden="true">${show.entries.map((_, i) => `<i class="${i < index || step === end() ? "done" : i === index ? "now" : ""}"></i>`).join("")}</div>
 ${step === 1 ? arena() : step === end() ? summary() : revealed ? result(e) : billing(e)}${bar}
 <details><summary>Broadcast settings</summary>${identity()}${btn("restart", "Restart show", "wide")}</details>`,
  );
  const custom = $(".custom");
  if (custom) {
    custom.onerror = () => custom.remove();
    if (custom.complete && !custom.naturalWidth) custom.remove();
  }
  $("#channel").onchange = (ev) => {
    profile = +ev.target.value;
    director();
    if (step) {
      $("details").open = true;
      $("#channel").focus({ preventScroll: true });
    }
  };
  if (!step) {
    $("#intros").onchange = (ev) => setIntro(ev.target.checked);
    $("#watch").onclick = () => (enabled() ? play() : go(1));
  } else {
    $("#restart").onclick = () => {
      review = false;
      go(0);
    };
    $("#prev").onclick = () => {
      if (review && !revealed) {
        review = false;
        if (reviewReturn) return finishReview();
        go(end());
      } else go(step - 1);
    };
    $("#next").onclick = () => {
      if (review && !revealed) return go(step + 1);
      if (review) return finishReview();
      if (step === end()) return afterBell();
      const to = step + 1;
      review = false;
      go(to);
    };
    document.querySelectorAll("[data-replay]").forEach(
      (b) =>
        (b.onclick = () => {
          openMoment(Number(b.dataset.replay));
        }),
    );
  }
}
function openMoment(index, returnTo) {
  review = true;
  reviewReturn = returnTo;
  go(3 + index * 2);
}
function finishReview() {
  review = false;
  const returnTo = reviewReturn;
  reviewReturn = undefined;
  if (returnTo) returnTo();
  else go(end());
}
const shared = {
  $,
  main,
  paint,
  art,
  photo,
  fmt,
  kicker,
  btn,
  mutedMotion,
  matchRating,
  human,
  crowdBand,
};
async function afterBell() {
  const completed = show;
  const { mountAfterBell } = await import("./after-bell.js");
  if (section !== "show" || completed !== show || step !== end()) return;
  mountAfterBell(completed, shared, {
    summary: () => go(end()),
    moment: (index, restore) => openMoment(index, restore),
    home: (back) => paintManagement(back),
  });
}
function paintManagement(back) {
  paint(`<section class="management"><header class="section-mast management-head"><div>${kicker(show.promotionName + " · Promotion management")}<h1>Home</h1></div><span>Fixture</span></header>
    <div class="workspace-feature home-feature">${art("home-arena.webp")}<div>${kicker("Year " + show.year + " · Week " + show.week)}<h2>Back at the office</h2></div></div>
    <div class="workspace-pane"><h3>${show.showName} · Certified</h3><p>${fmt(show.economics.attendance)} in attendance · ${show.crowdResponse} / 100 crowd response</p>
    ${btn("office-results", "Review After the Bell")}</div></section>`);
  $("#office-results").onclick = () => back();
}
function research() {
  const docs =
    "https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/blob/experiments/arena-pulse-visual-lab/experiments/arena-pulse-visual-lab/";
  paint(`<article class="story findings">${kicker("Broadcast & Motion · V3")}<h1>Integration notes</h1>
 <p>Show Director and After the Bell use one certified-format card across standard and premium identities. Motion Desk demonstrates the same presentation techniques in representative PPW screens.</p>
 <div class="links"><a href="${docs}V3-REPORT.md">Production integration assessment ›</a>
 <a href="${docs}BUILD.md">Build and verification ›</a>
 <a href="archive.html">Earlier experiments ›</a></div></article>`);
}
async function route() {
  section =
    { D: "show", J: "motion" }[location.hash.slice(1)] ||
    location.hash.slice(1) ||
    "show";
  if (!["show", "motion", "research", "territory"].includes(section)) section = "show";
  film = false;
  review = false;
  reviewReturn = undefined;
  document
    .querySelectorAll("header a,nav a")
    .forEach((a) =>
      a.setAttribute(
        "aria-current",
        a.hash === "#" + section ? "page" : "false",
      ),
    );
  document.body.dataset.skin = "arena-pulse";
  document.title =
    {
      show: "Show Director",
      motion: "Motion Desk",
      research: "Integration notes",
      territory: "Territory War",
    }[section] + " · PPW";
  if (section === "territory") {
    paint("");
    const { mount } = await import("./war/map.js");
    if (section === "territory") mount(main, register);
    return;
  }
  if (section === "motion") {
    const { mountMotion } = await import("./motion.js");
    if (section !== "motion") return;
    return mountMotion(shared, {
      watchTitle: () => {
        profile = 0;
        const demo = profiles[profile].show;
        const index = demo.entries.findIndex((entry) => titleWin(entry));
        celebrated.delete(demo.showId + ":" + demo.entries[index].slotId);
        step = 2 + 2 * index;
        location.hash = "show";
      },
    });
  }
  if (section === "research") return research();
  director();
}
window.addEventListener("hashchange", route);
window.addEventListener("keydown", (e) => {
  if (film && e.key === "Escape") go(1);
});
route();
