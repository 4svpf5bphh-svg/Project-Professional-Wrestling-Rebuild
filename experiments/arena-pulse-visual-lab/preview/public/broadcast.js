import { profiles } from "./receipt.js";
const $ = (s) => document.querySelector(s),
  main = $("main"),
  media = "media/lab/";
const register = await fetch(media + "roster.json").then((r) => r.json());
const club = new Map(register.map(([name, file, id]) => [id, { name, file }]));
const player = (id) => club.get(id);
const art = (file, alt = "", cls = "") =>
  `<img class="${cls}" src="${media + file}" alt="${alt}">`;
const photo = (id, cls = "") => art(player(id).file, player(id).name, cls);
const fmt = (n) => n.toLocaleString("en-US");
const kicker = (t) => `<div class="kicker">${t}</div>`;
const btn = (id, label, cls = "") =>
  `<button id="${id}" class="${cls}">${label}</button>`;
const mutedMotion = matchMedia("(prefers-reduced-motion: reduce)");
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
const titleChange = (e) =>
  e.fallout?.title?.changed === true && e.fallout.title.winnerName;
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
function arena() {
  return `<section class="arena">${art("released2.webp", "Ignition entrance stage", "full")}
 <div class="venue">${kicker("Arena Pulse &nbsp; / &nbsp; House lights")}<h1>${show.arenaSnapshot.venueName}</h1>
 <b>${fmt(show.economics.attendance)} in attendance</b></div>
 <div class="ring">${art("released0.webp", "Ignition hard camera", "full")}</div></section>`;
}
const formats = {
  SINGLES: "Singles match",
  "2v2": "Tag team match",
  "3-WAY": "Triple threat",
  PROMO: "In-ring promo",
  INTERVIEW: "Backstage interview",
  DEBUT: "On the ramp",
};
const finish = {
  CLEAN_PIN: "Pinfall",
  SUBMISSION: "Submission",
  FLASH_PIN: "Flash pin",
};
const format = (e) => formats[e.matchContext?.format || e.segmentKind];
function billing(e) {
  const ctx = e.matchContext;
  const teams = ctx?.sideParticipants.map((side) =>
    side.map((p) => p.personId),
  ) || [e.actorIds];
  const label = ctx?.championshipContested ? e.fallout.title.name : format(e);
  return `<article class="billing ${ctx ? "bout" : "angle"}">
 <div class="cardhead">${kicker(ctx?.isMainEvent ? "Main event · " + format(e) : ctx ? "Match introduction" : "On location")}
 <h1>${label}</h1></div>
 <div class="faces n${teams.length}" style="--art:url('${media}${ctx ? "released0.webp" : e.segmentKind === "INTERVIEW" ? "backstage.webp" : "released2.webp"}')">
 ${teams.map((side) => `<div class="team">${side.map((id) => `<figure>${photo(id)}<figcaption>${player(id).name}</figcaption></figure>`).join("")}</div>`).join("")}
 ${teams.length === 2 ? '<strong class="vs">VS</strong>' : ""}</div>
 ${ctx?.championshipContested ? `<div class="stakes">${art("world.webp", "PPW World Championship")}<div>${kicker("Defending champion")}<b>${e.fallout.title.priorHolderName}</b></div></div>` : ""}
 </article>`;
}
function rating(e) {
  const stars = e.fallout?.ratingStars,
    score = stars ?? e.segmentRatingStars;
  if (score == null) return "";
  const heat = [
    "Freezing Cold",
    "Cool",
    "Mild",
    "Warming Up",
    "Hot",
    "Boiling",
  ][[1, 2, 3, 3.75, 4.5, 6].findIndex((x) => score < x)];
  return `<div class="rating">${stars != null ? `<span class="stars" aria-label="Match rating">${[0, 1, 2, 3, 4].map((i) => `<i style="--fill:${Math.max(0, Math.min(100, (score - i) * 100))}%">★</i>`).join("")}</span>` : "<b>Angle heat · " + heat + "</b>"}<strong>${score.toFixed(2)} / 5</strong></div>`;
}
function reaction(n) {
  return `<div class="reaction"><div class="row"><b>Crowd response</b><strong>${n} / 100</strong></div><div class="gauge"><i style="width:${n}%"></i></div></div>`;
}
function verdict(e) {
  return e.type === "MATCH"
    ? e.matchContext.winnerNames.join(" & ") + " · " + finish[e.outcome]
    : e.headline;
}
function result(e) {
  const ctx = e.matchContext,
    change = titleChange(e),
    winners = ctx?.winnerNames;
  const ids = ctx
    ? ctx.sideParticipants
        .flat()
        .filter((p) => winners.includes(p.name))
        .map((p) => p.personId)
    : e.actorIds;
  return `<article class="report">
 <div class="decision ${change ? "gold" : ""}"><div class="winners">${ids.map((id) => photo(id)).join("")}</div>
 <div><div class="kicker">${change ? "New world champion" : ctx ? "Winner" + (ids.length > 1 ? "s" : "") : format(e)}</div>
 <h2>${ctx ? winners.join(" & ") : e.segmentContext.actorNames.join(" & ")}</h2>
 <b>${ctx ? finish[e.outcome] + " · " + e.fallout.actualMinutes : e.segmentMinutes} min</b></div></div>
 ${change ? `<div class="celebrate">${art("world.webp", e.fallout.title.name)}<div>${kicker("Certified title change")}<strong>${e.fallout.title.name}</strong><p>${e.fallout.title.priorHolderName} → ${change}</p></div></div>` : ""}
 ${rating(e)}${reaction(e.crowdResponse)}
 <div class="story"><h2>${e.headline}</h2>${e.summary
   .split("\n\n")
   .map((t) => `<p>${t}</p>`)
   .join("")}</div></article>`;
}
function summary() {
  const a = show.audience;
  return `<section class="summary"><div class="final">${kicker("Final show rating · " + show.showName)}<h1>${show.crowdResponse}<small> / 100 crowd</small></h1>
 <div>${a.format === "TV" ? a.householdRating.toFixed(1) + " TV rating · " + fmt(a.estimatedViewers) + " viewers" : fmt(a.ppvBuys) + " PPV buys"} · ${fmt(show.economics.attendance)} attending</div></div>
 <h2>Full results</h2>${show.entries.map((e, i) => `<button class="recap" data-replay="${i}"><span>0${i + 1}</span><div>${kicker(format(e) + " · " + (e.fallout?.ratingStars ?? e.segmentRatingStars).toFixed(2) + " / 5")}<b>${verdict(e)}</b>${titleChange(e) ? "<em> New champion</em>" : ""}</div>›</button>`).join("")}</section>`;
}
const end = () => 2 + 2 * show.entries.length;
let review = false;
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
        ? "Back to summary"
        : "Reveal again"
      : step === 1
        ? "First segment"
        : step === end()
          ? "Watch again"
          : !revealed
            ? e.type === "MATCH"
              ? "Reveal result"
              : "Watch angle"
            : step === end() - 1
              ? "Show summary"
              : "Next segment";
  const bar = `<div class="actions">${btn("prev", review ? (revealed ? "Intro" : "Summary") : "‹ Back") + btn("next", next + " &nbsp; ›", "primary")}</div>`;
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
        go(end());
      } else go(step - 1);
    };
    $("#next").onclick = () => {
      if (review && !revealed) return go(step + 1);
      const to = review ? end() : step === end() ? 0 : step + 1;
      review = false;
      go(to);
    };
    document.querySelectorAll("[data-replay]").forEach(
      (b) =>
        (b.onclick = () => {
          review = true;
          go(3 + Number(b.dataset.replay) * 2);
        }),
    );
  }
}
function route() {
  section =
    { D: "show", J: "motion", C: "title" }[location.hash.slice(1)] ||
    location.hash.slice(1) ||
    "show";
  film = false;
  document
    .querySelectorAll("header a,nav a")
    .forEach((a) =>
      a.setAttribute(
        "aria-current",
        a.hash === "#" + section ? "page" : "false",
      ),
    );
  document.body.dataset.skin = "arena-pulse";
  if (section === "research") {
    paint(
      '<article class="story"><h1>Research</h1><p>Seven fixed segments. Broadcast identity changes only the presentation. No player account or live results.</p><a href="archive.html">Earlier experiments ↗</a></article>',
    );
    return;
  }
  director();
}
window.addEventListener("hashchange", route);
window.addEventListener("keydown", (e) => {
  if (film && e.key === "Escape") go(1);
});
route();
