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
// A separate career avoids revealing any outcome from Ignition.
const thumbnails = {
  signing: "news-signing.webp",
  achievement: "desk-tournaments.webp",
  victory: "desk-world.webp",
};
const events = [
  ["Contract desk", "Signing confirmed", "contract-desk.webp", "signing"],
  ["Trophy Room", "Achievement unlocked", "tournaments.webp", "achievement"],
  ["PPW Wire", "Breaking news", "wire.webp", "wire"],
  ["World", "Promoter challenge", "atlas-wrestling-emblem.svg", "challenge"],
  ["Championships", "Title victory", "world.webp", "victory"],
  ["Business", "Weekly statistics", "news-ratings-war.webp", "weekly"],
  ["Home", "World Lock complete", "home-arena.webp", "lock"],
];
let openEvent = -1;
function desk(returnTo = -1) {
  openEvent = -1;
  paint(`<section class="inbox"><div class="office">
 ${art("crown-wrestling-emblem.svg", "Crown Wrestling")}
 <div>${kicker("Crown Wrestling · Y1 W13")}<h1>Promoter inbox</h1></div></div>
 <div class="row group"><b>This week</b><span>7 updates</span></div>
 ${events.map(([name, title, file, code], i) => `<button class="message ${code}" data-event="${i}">${art(thumbnails[code] || file)}<div>${kicker(name)}<strong>${title}</strong></div><span aria-hidden="true">›</span></button>`).join("")}</section>`);
  document
    .querySelectorAll(".message")
    .forEach((b) => (b.onclick = () => notice(+b.dataset.event)));
  if (returnTo >= 0) $('[data-event="' + returnTo + '"]').focus();
}
const line = (key, value) =>
  `<div class="row fact"><span>${key}</span><b>${value}</b></div>`;
const details = (title, body) =>
  `<details><summary>${title}</summary>${body}</details>`;
function notice(i) {
  openEvent = i;
  const [area, title, file, code] = events[i];
  let html = "";
  if (code === "signing") {
    html = `<div class="deal">${art("contract-desk.webp", "", "backdrop")}${photo("person-0486", "idpic")}
 <div><strong class="stamp">Signed</strong>${kicker("New signing")}<h1>Alex Windsor</h1></div></div>
 <div class="slip">${kicker("Contract confirmed")}${line("Promotion", "Crown Wrestling") + line("Term", "52 weeks") + line("Weekly pay", "$2,400")}</div>
 ${details("Roster details", "<p>Active wrestler · Singles division</p><p>Available for the next show. No match booked.</p>")}`;
  } else if (code === "achievement") {
    html = `<div class="award">${art(file, "Trophy Room", "full")}<div>${kicker("Silver · Promoter career")}<h1>The Regular</h1><p>10 certified shows</p></div></div>
 <div class="slip">${kicker("Kayfabe Points · Ready to claim")}${line("Week 12 show", "100 KP") + line("Booker’s Challenge", "50 KP")}<div class="amount">150 KP</div>
 <p>“Talk is money” met. An angle drew at least 75 crowd response. The trophy records your milestone separately.</p></div>`;
  } else if (code === "wire") {
    html = `${art(file, "PPW Wire", "full")}<div class="bulletin">Breaking &nbsp; / &nbsp; Talent movement</div>
 <div class="slip">${photo("person-0486", "wirepic")}<h1>Crown lands Alex Windsor</h1>
 <p>Crown Wrestling has confirmed a year-long deal for Alex Windsor. The signing puts a new name in contention for the singles division ahead of Week 13.</p><p>The promotion has yet to announce an opponent for his first outing.</p></div>`;
  } else if (code === "challenge") {
    html = `<div class="rivals">${art(file, "Atlas Wrestling")}<b>VS</b>${art("crown-wrestling-emblem.svg", "Crown Wrestling")}</div>
 <div class="slip">${kicker("Invitation · Awaiting acceptance")}<h1>Atlas vs Crown</h1>
 <p>Atlas Wrestling challenges Crown Wrestling to compare average certified TV rating.</p>
 ${line("First week", "Y1 W15") + line("Final week", "Y1 W18")}</div>
 ${details("Review challenge", "<p>Each promotion needs two completed, certified regular TV episodes or the challenge is void. Equal averages are a tie.</p><p>Preview only. No reply will be sent.</p>")}`;
  } else if (code === "victory") {
    html = `<div class="podium">${art(file, "Crown World Championship", "full")}<div class="decision gold"><div class="winners">${photo("person-0158")}</div><div>${kicker("New world champion")}<h1>Gabe Kidd</h1></div></div></div>
 <div class="slip">${kicker("Crown Wrestling · Week 12")}<h2>World Championship</h2>${line("Defeated", "Taichi") + line("Finish", "Pinfall · 21 min") + line("Match rating", "★ 4.50 / 5")}</div>`;
  } else if (code === "weekly") {
    html = `<div class="slip">${kicker("Business · Week 12")}<h1>Weekly report</h1>
 <p>Crown Wrestling <span class="subtle">/ Last two broadcasts</span></p>
 <div class="legend">Previous <b>Latest</b></div>
 ${[
   ["Attendance", 5210, 6100, 7500],
   ["TV rating", 1.4, 1.6, 2],
   ["Crowd / 100", 79, 86, 100],
   ["Gate", 156300, 183000, 225000],
 ]
   .map(([name, prev, now, range]) => {
     const amount = (n) => (name === "Gate" ? "$" : "") + fmt(n);
     return `<div class="metric"><div class="row"><b>${name}</b><span>${amount(prev)} &nbsp; <strong>${amount(now)}</strong></span></div><i style="width:${(100 * prev) / range}%"></i><i style="width:${(100 * now) / range}%"></i></div>`;
   })
   .join("")}</div>`;
  } else {
    html = `<div class="wrapup">${kicker("World Lock complete")}<h1>Week 13 is open</h1>
 <p>Year 1 &nbsp; / &nbsp; Week 12 → Week 13</p></div>
 <div class="slip">${kicker("Crown Wrestling · Home")}<h2>Last show certified</h2>
 ${line("Crowd response", "86 / 100") + line("Attendance", "6,100") + line("Roster additions", "1")}</div>
 ${btn("stats", "View weekly report ›", "primary wide")}`;
  }
  paint(`<section class="notice ${code}"><div class="row noticebar">${btn("inbox", "‹ Inbox")}<b>${area}</b>${btn("replay", "Replay")}</div>
 <div class="noticebody">${html}</div>
 <div class="actions">${btn("nextEvent", i === events.length - 1 ? "Back to inbox" : "Next update ›", "wide")}</div></section>`);
  $("#inbox").onclick = () => desk(i);
  $("#nextEvent").onclick = () =>
    i === events.length - 1 ? desk() : notice(i + 1);
  $("#replay").onclick = () => notice(i);
  if ($("#stats")) $("#stats").onclick = () => notice(5);
  if (!mutedMotion.matches) {
    const el = $(".noticebody");
    el.animate([{ clipPath: "inset(0 0 6% 0)" }, { clipPath: "inset(0)" }], {
      duration: 150,
      easing: "ease-out",
    });
    for (const [j, bar] of document
      .querySelectorAll(".metric i:last-child")
      .entries()) {
      bar.animate([{ transform: "scaleX(.15)" }, { transform: "scaleX(1)" }], {
        duration: 260 + j * 40,
        easing: "ease-out",
      });
    }
  }
}

function showcase() {
  const studies = [
    [
      "Full belt",
      0.5,
      0.5,
      "World Championship",
      "The curved plate frames a black globe. Follow the laurel branches up to the crown.",
    ],
    [
      "Crown",
      0.5,
      0.16,
      "Crown & scrollwork",
      "Narrow highlights pick out the raised leaves against a darker, textured field.",
    ],
    [
      "Globe",
      0.5,
      0.46,
      "Central medallion",
      "Polished continents stand out against the grain between the fine gold lines.",
    ],
    [
      "Side",
      0.12,
      0.52,
      "Side plate",
      "The globe repeats at a smaller scale. The gold rim catches light where it meets the black strap.",
    ],
  ];
  paint(`<section class="exhibit">
 <div class="museum">${kicker("Championship showcase")}<h1>World title</h1></div>
 <div id="loupe">${art("world.webp", "Gold World Championship on black leather")}</div>
 <div class="presets">${studies.map(([label], i) => `<button data-lens="${i}">${label}</button>`).join("")}</div>
 <div class="closeup"><label for="zoom">Inspect</label><input id="zoom" min="1" max="2.15" step=".01" value="1" type="range"><output for="zoom"></output></div>
 <div class="note" aria-live="polite"></div>
 <p class="caption">Zoom and drag &nbsp; / &nbsp; Single studio image</p>
 </section>`);
  const box = $("#loupe"),
    image = $("#loupe img"),
    zoom = $("#zoom");
  image.draggable = false;
  let x = 0.5,
    y = 0.5,
    drag;
  const clamp = (n, min, max) => Math.min(max, Math.max(min, n));
  function position() {
    const z = +zoom.value,
      edge = 0.5 / z;
    x = clamp(x, edge, 1 - edge);
    y = clamp(y, edge, 1 - edge);
    image.style.transform = `translate(${(0.5 - z * x) * 100}%,${(0.5 - z * y) * 100}%) scale(${z})`;
    box.classList.toggle("zoomed", z > 1);
    $("output").textContent = z.toFixed(2) + "×";
  }
  function select(i) {
    const [, px, py, title, description] = studies[i];
    x = px;
    y = py;
    zoom.value = i ? 2.15 : 1;
    document
      .querySelectorAll("[data-lens]")
      .forEach((b, j) => b.setAttribute("aria-pressed", j === i));
    $(".note").innerHTML = `<h2>${title}</h2><p>${description}</p>`;
    position();
  }
  document
    .querySelectorAll("[data-lens]")
    .forEach((b, i) => (b.onclick = () => select(i)));
  zoom.oninput = () => {
    if (+zoom.value === 1) select(0);
    else position();
  };
  box.onpointerdown = (e) => {
    if (!e.isPrimary || +zoom.value === 1) return;
    box.setPointerCapture(e.pointerId);
    drag = [x, y, e.clientX, e.clientY, e.pointerId];
  };
  box.onpointermove = (e) => {
    if (!drag || drag[4] !== e.pointerId) return;
    x = drag[0] - (e.clientX - drag[2]) / (box.clientWidth * zoom.value);
    y = drag[1] - (e.clientY - drag[3]) / (box.clientHeight * zoom.value);
    position();
  };
  box.onlostpointercapture = () => {
    drag = null;
  };
  select(0);
}
function research() {
  const docs =
    "https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/blob/experiments/arena-pulse-visual-lab/experiments/arena-pulse-visual-lab/";
  paint(`<article class="story findings">${kicker("Broadcast & motion · V2")}<h1>Research notes</h1>
 <p>Ignition uses one seven-segment fixture. Compare the standard broadcast with three TV packages and three PPV examples. Change identity in Broadcast settings during a show to keep the same place.</p>
 ${details("Results and ownership", "<p>The card is fixed before playback. Stars, angle execution, crowd response and the recorded championship decision come from separate fields. No outcome is generated here.</p><p>The lab simulates already eligible views. PPW should keep checking ownership and series eligibility on the server. Custom art stays private. Opening preferences are local and separate for TV and PPV.</p>")}
 ${details("Motion and mobile", "<p>Motion Desk uses a separate Crown Wrestling career. Open any update to replay its effect. Use the device’s reduced-motion setting to remove transitions. Inbox actions never submit a challenge, sign a wrestler or grant points.</p><p>Chromium emulation covers 320, 390 and 430 px. Physical iPhone Safari, heat and battery use remain untested.</p>")}
 ${details("Belt and environment", "<p>The 720 × 480 PPW World plate is a single approved image. The detail viewer has no 3D engine. Further angles need a cleared model or matched product images.</p><p>The Cloud proxy denied the external asset-library requests before origin contact. Four CPU cores and 16 GiB of memory are available, with no hardware GPU. Existing offline Blender work remains recoverable.</p>")}
 <div class="links"><a href="${docs}V2-REPORT.md">Performance and integration ›</a><a href="${docs}ENVIRONMENT.md">Asset access and owner options ›</a>
 <a href="media/lab/arena-credits.txt">Arena sources and licences ›</a>
 <a href="archive.html">Previous lab archive ›</a></div></article>`);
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
  document.title =
    ({
      show: "Show Director",
      motion: "Motion Desk",
      research: "Research",
      title: "Championship Showcase",
    }[section] || "Show Director") + " · PPW";
  if (section === "motion") return desk();
  if (section === "title") return showcase();
  if (section === "research") return research();
  director();
}
window.addEventListener("hashchange", route);
window.addEventListener("keydown", (e) => {
  if (section === "motion" && openEvent >= 0 && e.key === "Escape")
    desk(openEvent);
  if (film && e.key === "Escape") go(1);
});
route();
