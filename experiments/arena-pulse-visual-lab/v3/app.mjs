import { departmentIcon, renderCertifiedEntry, finishLabel } from "ppw-entry";
import { historyHero } from "../../../src/ui/history-v22.ts";
import { show, people, portrait, title } from "./show.mjs";
import { halls, cameras, events, names, art, plate } from "./data.mjs";
import {
  stage,
  mount,
  cfg,
  modes,
  motion,
  tests,
  file,
  url,
} from "./player.mjs";

const $ = (q) => document.querySelector(q),
  game = $("#game"),
  dialog = $("dialog");
const img = (path, alt = "", cls = "") =>
  `<img class="${cls}" alt="${alt}" src="${url(path)}">`;
const pulse = (k) => "branding/arena-pulse/" + k + ".webp";
const photo = (n) => img(portrait(n), n, "portrait");
window.fixturePortrait = (name) => {
  const i = new Image();
  i.alt = name;
  i.src = url(portrait(name));
  return i;
};
const btn = (label, action, cls = "") =>
  `<button class="${cls}" data-act="${action}">${label}</button>`;
const nav = (label, path, cls = "") => btn(label, "go:" + path, cls);
const cap = (text) => '<small class="cap">' + text + "</small>";
const row = (...args) => '<div class="row">' + args.join("") + "</div>";
const list = (items, active, key) =>
  row(
    ...items.map((s, i) =>
      btn(s, key + ":" + i, i === active ? "selected" : ""),
    ),
  );
const select = (label, k, items, v) =>
  `<label>${label}<select data-key="${k}">${items.map((s, i) => `<option value="${i}" ${v === i ? "selected" : ""}>${s}</option>`).join("")}</select></label>`;
let comparing = false,
  route = "arena",
  current = false,
  cleanup,
  spot = 0,
  desk = 0,
  story = 0,
  testing = false,
  intro = false,
  step = 0,
  revealed = false,
  started = false;
const entries = show.entries;
try {
  const saved = JSON.parse(localStorage.ppwLab3);
  if (entries[saved.step]) {
    step = saved.step;
    revealed = !!saved.revealed;
    started = true;
  }
} catch {}
function save() {
  started = true;
  try {
    localStorage.ppwLab3 = JSON.stringify({ step, revealed });
  } catch {}
}
function scores() {
  const { tier, brand, ppv, cam } = cfg;
  const record = tests[[tier, brand, ppv, cam].join("")] || {};
  return modes
    .map(
      (m, i) => "<span>" + m + "<b>" + (record[i] || "—") + " fps</b></span>",
    )
    .join("");
}
function arena() {
  const { mode, tier, brand, cam, ppv } = cfg;

  return `<div class="arena"><div><div class="title"><div>${cap("Production · " + halls[tier][1])}<h1>${halls[tier][0]}</h1></div>${btn("Expand", "expand")}</div>
 ${stage(cfg)}
 ${list(modes, mode, "mode")}
 ${mode === 0 ? "<p>V2 has three views. Regional uses its hall. V2 has no event screen treatment.</p>" : ""}
 </div><div class="panel">
 <div class="fields">${select(
   "Venue",
   "tier",
   halls.map((h) => h[0]),
   tier,
 )}${select("Camera", "cam", cameras.slice(0, mode ? 6 : 3), cam)}${select(
   "Promotion",
   "brand",
   names.map((n) => n + " Wrestling"),
   brand,
 )}${select("Production", "ppv", ["Weekly TV", "Major PPV"], ppv)}</div>
 ${!testing && !intro ? '<label class="travel">Camera travel<input id="travel" type="range" min="0" max="100" value="0"></label>' : ""}
 ${row(btn(intro ? "Stop opening" : "▶︎ Opening", "opening", "primary"), btn(testing ? "Stop test" : "Camera test", "test"))}
 ${motion.matches ? "<p>Reduced motion · Choose still cameras manually.</p>" : ""}
 <div id="bench">${scores()}</div>
 <small>3.2 s camera test · 30 fps target · 85% attendance</small>
 </div></div>
 <div class="callout">${cap("Ringside · Completed show")}<h2>The Grand Stage</h2>${row(nav("Watch show", "watch", "primary"), nav("Full results", "results"))}</div>
 ${row(nav("Championships", "titles"), nav("Media Hub", "world"))}
 ${Object.keys(window.labFiles).length ? "" : row('<a href="v1/index.html">Original V1 ↗</a>', '<a href="v2/index.html#arena">Original V2 ↗</a>')}`;
}
function home() {
  return (
    cap("My promotion · Year 2 / Week 16") +
    `<h1>Atlas Wrestling</h1><div class="poster" style="background-image:linear-gradient(0deg,#071423 4%,transparent),url(${current ? url(pulse("home-arena")) : file(plate(2, 0, 1, 3))})">${cap("Completed · Premium PPV")}<h2>The Grand Stage</h2>The Meridian · 6,800 in attendance</div>` +
    row(
      current
        ? ""
        : nav(started ? "Resume show" : "Watch show", "watch", "primary"),
      nav("Show results", "results", current ? "primary" : ""),
    ) +
    "<h2>My promotion</h2>" +
    row(nav("Running order", "book"), nav("Championships", "titles")) +
    row(nav("Media Hub", "world"), nav("Record Book", "records")) +
    nav("Arena comparison", "arena")
  );
}
const label = (e) =>
  e.matchContext?.isMainEvent
    ? "Championship main event"
    : e.type === "MATCH"
      ? {
          SINGLES: "Singles match",
          "2v2": "Tag team",
          "3-WAY": "Triple threat",
        }[e.matchContext.format]
      : e.headline;
function lineup(e) {
  const sides = e.matchContext?.sides || [
    [Object.keys(people).find((k) => people[k] === e.actorIds[0])],
  ];
  const many = sides.flat().length > 2;
  return (
    '<div class="lineup ' +
    (many ? "many" : "") +
    '">' +
    sides
      .map(
        (team) =>
          '<div class="team">' +
          team
            .map(
              (n) =>
                "<figure>" +
                photo(n) +
                "<figcaption>" +
                n +
                "</figcaption></figure>",
            )
            .join("") +
          "</div>",
      )
      .join("<i>VS</i>") +
    "</div>"
  );
}
function book() {
  return (
    cap("Book · Running order") +
    "<h1>The Grand Stage</h1><p>Completed · 87 min · 4 matches / 3 angles</p>" +
    entries
      .map((e, i) =>
        btn(
          "<b>" + (i + 1) + "　" + label(e) + "</b><br>" + e.headline,
          "slot:" + i,
          "order",
        ),
      )
      .join("") +
    nav("Show results", "results", "primary")
  );
}
function report(e) {
  const dom = renderCertifiedEntry(e, show);
  dom.querySelectorAll(".ppw-result-photo-fallback").forEach((n) => n.remove());
  return dom.outerHTML;
}
function verdict(e) {
  return `<div class="verdict" data-slot="${e.slotId}"><strong>${e.matchContext?.winnerNames.join(" & ") || "On air"}</strong>
 <div>${finishLabel(e)} · ${e.fallout?.actualMinutes ?? e.segmentMinutes} min · ★ ${(e.fallout?.ratingStars ?? e.segmentRatingStars).toFixed(2)} / 5</div>
 Crowd response · ${e.crowdResponse} / 100</div>`;
}
function results() {
  const ec = show.economics;
  return `<div class="ppw-results">${cap("Ringside / Year 2 · Week 16")}<div class="ppw-result-hero"><div class="ppw-result-hero-main"><div class="ppw-result-title-wrap"><h1>${show.showName}</h1><p>Atlas Wrestling · PPV</p></div><div class="ppw-result-score-wrap"><strong class="ppw-result-score">${show.crowdResponse}</strong><span class="ppw-result-score-label">CROWD / 100</span></div></div>
 <div class="ppw-result-pulse">${[
   [ec.attendance.toLocaleString("en-US"), "ATTENDANCE"],
   [show.audience.ppvBuys.toLocaleString("en-US"), "PPV BUYS"],
   ["$" + Number(ec.netResult) / 1000 + "k", "NET RESULT"],
 ]
   .map(
     ([n, l]) =>
       '<div class="ppw-result-pulse-stat"><strong>' +
       n +
       "</strong><span>" +
       l +
       "</span></div>",
   )
   .join("")}</div></div>
 ${row(current ? nav("Watch in V3", "watch") : btn("↻ Replay show", "replay", "primary"), nav("Running order", "book"))}
 <h2>After the bell</h2><section class="panel">${cap("Road agent · Show feedback")}<p>Strongest response · Main event (97). The opener drew 81. The singles match was the low point at 69.</p>Gate $${Number(ec.gateRevenue).toLocaleString("en-US")} · PPV $${Number(ec.ppvRevenue).toLocaleString("en-US")}<br>Costs $${Number(ec.totalCost).toLocaleString("en-US")}${row(nav("Title history", "records"), nav("Press room", "press"))}</section>
 <h2>Full report</h2>${entries.map((e) => report(e) + verdict(e)).join("")}${nav("Back to Home", "home")}</div>`;
}
const replay = { tier: 2, brand: 0, ppv: 1, cam: 5 };
function watch() {
  const e = entries[step];

  if (intro)
    return (
      cap("Ringside · Atlas Wrestling") +
      "<h1>The Grand Stage</h1>" +
      stage(replay) +
      row(btn("Skip intro", "skip", "primary"), nav("Full results", "results"))
    );
  const bg =
    e.type === "MATCH"
      ? art(1)
      : pulse(
          ["INTERVIEW", "POST_MATCH_ASSAULT"].includes(e.segmentKind)
            ? e.segmentKind === "INTERVIEW"
              ? "backstage"
              : "crowd"
            : "weekly-angle",
        );
  return `<div class="title">${cap("The Grand Stage · " + (step + 1) + " / 7")}${nav("Full results", "results")}</div>
 <progress value="${step + 1}" max="7"></progress>
 <article class="bill" style="--bg:url(${url(bg)})">${cap(e.fallout?.title ? title.name : "Atlas Wrestling · PPV")}<h1>${label(e)}</h1>${lineup(e)}</article>
 ${revealed || e.type === "SEGMENT" ? '<section class="story">' + cap("Ringside · Written report") + '<p class="copy">' + e.summary + "</p>" + verdict(e) + "</section>" + (e.fallout?.title?.changed ? moment(0) + nav("Championship history", "records") : "") + btn(step === 6 ? "After the bell →" : "Next segment →", "next", "primary block") : btn("Read match report ↓", "reveal", "primary block")}
 ${row(step ? btn("← Previous", "prev") : "", btn("↻ Replay show", "replay"))}`;
}
// Additional archive and newsroom examples are fixed lab records, never live stories.
const records = [
  [
    "New champion",
    title.winnerName,
    title.name,
    "Y2 · W16 · Defeated Booker T",
    "world",
  ],
  [
    "Successful defence",
    "Booker T",
    title.name,
    "Y2 · W12 · Retained against James Storm",
    "world",
  ],
  [
    "Inaugural champion",
    "Lita",
    "Atlas Women’s Championship",
    "Y2 · W01 · Defeated Molly Holly",
    "women",
  ],
  [
    "Tournament winner",
    "AJ Styles",
    "Atlas Cup",
    "Y2 · W15 · Final against Bobby Roode",
  ],
  [
    "Annual award",
    "Gail Kim",
    "Wrestler of the Year",
    "Year 1 · Annual Awards",
  ],
  ["Hall of Fame induction", "Bret Hart", "Hall of Fame", "Class of Year 1"],
];
function moment(i) {
  const [type, who, what, when, belt] = records[i];
  if (current || i === 1)
    return (
      '<article class="panel compact">' +
      photo(who) +
      "<div>" +
      cap(type) +
      "<h3>" +
      who +
      "</h3>" +
      what +
      "<p>" +
      when +
      "</p></div></article>"
    );
  const bg = pulse(
    i === 3 ? "legacy/tournaments" : i === 4 ? "crowd" : "championship",
  );
  return `<article class="moment" style="--bg:url(${url(bg)})">${cap(what)}<h2>${type}</h2>${photo(who)}${belt ? img(pulse("belts/" + belt), what, "belt") : ""}<h2>${who}</h2>${when}</article>`;
}
function titles() {
  return (
    (spot >= 4
      ? historyHero(spot === 4 ? "awards" : "hall", true).outerHTML
      : '<header class="ppw-title-hero">' +
        cap(
          spot === 3
            ? "My promotion / Tournaments"
            : "PPW / Championship division",
        ) +
        "<h1>" +
        (spot === 3 ? "Tournaments" : "Championships") +
        "</h1></header>") +
    select(
      "Archive moment",
      "spot",
      records.map((r) => r[0]),
      spot,
    ) +
    moment(spot) +
    row(nav("Record Book", "records"), nav("Show results", "results")) +
    (started ? nav("Resume show", "watch") : "")
  );
}
function history() {
  return (
    historyHero("records", true).outerHTML +
    "<h2>Championship history</h2><p>Atlas World Championship · Booker T → AJ Styles</p>" +
    records
      .map(([t, w, what, when], i) =>
        btn(
          cap(what) + "<h3>" + w + " · " + t + "</h3>" + when,
          "moment:" + i,
          "order",
        ),
      )
      .join("") +
    nav("Full results", "results") +
    (started ? nav("Resume show", "watch", "primary") : "")
  );
}
const desks = [
  "Official News",
  "Dirt Sheets",
  "Hot Tag",
  "Promoter Relations",
  "Press Conference",
  "Media Plays",
];
const news = [
  [
    "Breaking · Championship",
    "AJ Styles ends Booker T’s reign",
    entries[6].summary,
    "title-news",
  ],
  [
    "Major signing",
    "Atlas signs Gail Kim",
    "Gail Kim joins the Atlas women’s division. Her first listed appearance is the three-way match at The Grand Stage.",
    "signing",
  ],
  [
    "Ratings war",
    "RCW leads the weekly race",
    "Week 15 · RCW Uprising finished ahead of Northstar Championship Wrestling in household rating.",
    "ratings-war",
  ],
  [
    "Industry News",
    "Atlas Cup final",
    "AJ Styles defeated Bobby Roode in the Year 2 final.",
    "industry-news",
  ],
  [
    "Speculation · Unconfirmed",
    "A return match for Booker T?",
    "A rematch is being discussed in the rumour column. No return bout appears on the published card.",
  ],
  [
    "Hot Tag · Fan reaction",
    "“That two-count.”",
    "Booker T got two. AJ Styles kicked out. That’s the moment I’ll remember.",
  ],
  [
    "Promoter rivalry",
    "The fight for Friday night",
    "Revolution Championship Wrestling and Northstar Championship Wrestling · Weekly television rivals. Compare their Week 15 ratings in Official News.",
    "ratings-war",
  ],
  [
    "Post-show press conference",
    "The Grand Stage",
    "Question 1 · How do you assess the change of champion after 29 minutes in the main event?",
    "press-room",
  ],
  [
    "Player activity · Media play",
    "Call out a rival",
    "Draft only · No statement issued. “Let’s see which promotion draws the bigger audience next Friday.”",
    "press-room",
  ],
];
function world() {
  const i = desk ? desk + 3 : story,
    [tag, h, copy, asset] = news[i];
  const rival = [6, 8].includes(i);
  const graphic =
    i === 0
      ? photo(title.winnerName) + img(pulse("belts/world"), title.name, "belt")
      : i === 1
        ? photo("Gail Kim")
        : i === 2
          ? '<div class="numbers">RCW　2.8 <i>VS</i> 2.5　NCW</div>'
          : rival
            ? '<div class="rivals">' +
              ["Jack Mercer", "Victoria Sterling"]
                .map(
                  (n) =>
                    "<figure>" +
                    img(
                      "branding/promoters/" +
                        n.toLowerCase().replace(" ", "-") +
                        "-portrait.webp",
                      n,
                      "portrait",
                    ) +
                    "<figcaption>" +
                    n +
                    "</figcaption></figure>",
                )
                .join("<i>VS</i>") +
              "</div>"
            : i === 7
              ? img("branding/atlas-wrestling-emblem.svg", "Atlas", "seal")
              : "";
  const enhanced = !current && !!graphic;
  return (
    cap("World / Year 2 · Week 16") +
    "<h1>Media Hub</h1>" +
    '<nav class="ppw-v22-media-tabs">' +
    desks
      .map((n, i) =>
        btn(
          n,
          "desk:" + i,
          "ppw-industry-button " + (desk === i ? "selected" : ""),
        ),
      )
      .join("") +
    "</nav>" +
    (desk < 3
      ? '<div class="ppw-news-masthead">' +
        img(
          pulse(["wire", "dirt", "hot"][desk]),
          desks[desk],
          "ppw-news-masthead-art",
        ) +
        "</div>"
      : "") +
    (!desk
      ? select(
          "Official News",
          "story",
          news.slice(0, 4).map((s) => s[0]),
          story,
        )
      : "") +
    `<article class="ppw-news-story panel"><div class="${enhanced ? "feature" : ""}" style="--bg:url(${url(pulse(asset ? "legacy/news-" + asset : i === 4 ? "dirt" : "hot"))})">
 ${cap(tag)}${enhanced ? graphic : ""}<h2 class="ppw-news-story-title">${h}</h2></div>
 ${i === 2 && !enhanced ? "RCW 2.8 · NCW 2.5" : rival && !enhanced ? "Jack Mercer / Victoria Sterling" : ""}<p>${copy}</p>
 ${i === 0 ? nav("Read results", "results") : i === 6 ? btn("Ratings war", "story:2") : i === 7 ? nav("Post-show report", "results") : ""}</article>` +
    (!desk
      ? news
          .slice(0, 4)
          .map(([tag, h], j) =>
            j === i
              ? ""
              : btn(cap(tag) + "<h3>" + h + "</h3>", "story:" + j, "order"),
          )
          .join("")
      : "")
  );
}
function roster() {
  return (
    cap("Roster · Atlas Wrestling") +
    '<h1>Show participants</h1><div class="grid">' +
    Object.keys(people)
      .filter((n) => n !== "Bret Hart")
      .map(
        (n) =>
          "<figure>" + photo(n) + "<figcaption>" + n + "</figcaption></figure>",
      )
      .join("") +
    "</div>" +
    nav("Hall of Fame", "hall")
  );
}
const pages = {
  arena,
  home,
  watch,
  results,
  book,
  titles,
  records: history,
  world,
  roster,
};
function render(reset = true) {
  cleanup?.();
  cleanup = null;
  if (dialog.open) dialog.close();
  const lab = route === "arena";
  $("#account").innerHTML =
    `<div class="ppw-account-banner"><div class="ppw-shell-identity">${img("branding/ppw-badge.svg", "PPW", "ppw-shell-logo")}<div class="ppw-shell-brand"><strong>${lab ? "Arena Pulse V3" : "Atlas Wrestling"}</strong><small>${lab ? "Visual laboratory" : "Y2 · W16 · Fixture"}</small></div></div>${nav(lab ? "Open PPW →" : "Arena lab", lab ? "home" : "arena")}</div>` +
    (lab
      ? ""
      : list(["Current game · fixture", "Proposed V3"], +!current, "version"));
  game.innerHTML =
    '<section class="ppw-workspace ' +
    (lab ? "lab" : "") +
    '">' +
    pages[route]() +
    "</section>";
  document.querySelector(".ppw-bottom-navigation")?.remove();
  const dock = document.createElement("nav");
  dock.className = "ppw-bottom-navigation";
  dock.setAttribute("aria-label", "Promotion navigation");
  for (const label of ["Home", "Book", "Roster", "World", "More"]) {
    const k = label.toLowerCase(),
      b = document.createElement("button");
    b.className =
      "ppw-bottom-tab" + (route === k ? " ppw-bottom-tab-active" : "");
    b.dataset.act = "go:" + k;
    b.append(departmentIcon(k), label);
    dock.append(b);
  }
  document.body.append(dock);
  if (reset) scrollTo(0, 0);
  if (lab || intro) {
    const params = lab
      ? {
          ...cfg,
          test: testing,
          endTest: () => {
            testing = false;
            render(false);
          },
        }
      : { ...replay, mode: cfg.mode === 2 ? 2 : 1 };
    cleanup = mount(
      params,
      intro
        ? () => {
            intro = false;
            render();
          }
        : null,
    );
  }
  if (motion.matches && lab)
    for (const k of ["opening", "test"])
      $('[data-act="' + k + '"]').disabled = true;
}
function go(path) {
  comparing = false;
  if (path === "more") {
    dialog.innerHTML =
      '<div class="title"><h2>More</h2>' +
      btn("Close", "close") +
      "</div>" +
      [
        ["Ringside", "results"],
        ["Watch show", "watch"],
        ["Championships", "titles"],
        ["Record Book", "records"],
        ["Media Hub", "world"],
        ["Arena comparison", "arena"],
      ]
        .map(([l, k]) => nav(l, k, "order"))
        .join("");
    dialog.showModal();
    return;
  }
  intro = testing = false;
  if (path === "hall") {
    spot = 5;
    path = "titles";
  }
  if (path === "press") {
    desk = 4;
    path = "world";
  }
  if (path === "watch") {
    current = false;
    intro = !started && !motion.matches;
    save();
  }
  route = path;
  render();
}
function jump(i) {
  if (i >= entries.length) {
    started = false;
    try {
      localStorage.removeItem("ppwLab3");
    } catch {}
    step = 0;
    revealed = false;
    go("results");
    return;
  }
  step = i;
  revealed = false;
  intro = false;
  save();
  go(current ? "results" : "watch");
  if (current)
    document.querySelectorAll(".ppw-result-entry")[i].scrollIntoView();
}
document.addEventListener("click", (ev) => {
  const item = ev.target.closest("[data-act]");
  if (!item) return;
  const [key, arg] = item.dataset.act.split(":"),
    v = Number(arg);
  switch (key) {
    case "close":
      return dialog.close();
    case "go":
      return go(arg);
    case "expand": {
      const el = $(".arena>div");
      el.classList.toggle("expanded");
      item.textContent = el.classList.contains("expanded") ? "Close" : "Expand";
      return;
    }
    case "mode":
      cfg.mode = v;
      if (!v) cfg.cam = Math.min(2, cfg.cam);
      testing = intro = false;
      break;
    case "opening":
      intro = !intro;
      testing = false;
      if (cfg.mode === 0) cfg.mode = 1;
      break;
    case "test":
      testing = !testing;
      intro = false;
      break;
    case "moment":
      spot = v;
      return go("titles");
    case "slot":
      return jump(v);
    case "version":
      current = !v;
      if (current && route === "watch") {
        go("results");
        comparing = true;
        document.querySelectorAll(".ppw-result-entry")[step].scrollIntoView();
        return;
      }
      if (!current && comparing) return go("watch");
      render(false);
      return;
    case "skip":
      intro = false;
      break;
    case "reveal":
      revealed = true;
      save();
      render(false);
      $(".story").scrollIntoView({ block: "nearest" });
      return;
    case "next":
      return jump(step + 1);
    case "prev":
      return jump(step - 1);
    case "replay":
      started = false;
      revealed = false;
      step = 0;
      return go("watch");
    case "desk":
      desk = v;
      break;
    case "story":
      story = v;
      desk = 0;
      break;
  }
  render();
});
document.addEventListener("change", (e) => {
  const key = e.target.dataset.key,
    v = +e.target.value;
  if (key === "cam" && !testing && !intro) {
    cfg.cam = v;
    cleanup.camera(v);
    $("#bench").innerHTML = scores();
    return;
  }
  if (key === "spot") spot = v;
  else if (key === "story") story = v;
  else if (key in cfg) {
    cfg[key] = v;
    testing = intro = false;
  }
  render(false);
});
motion.addEventListener("change", () => {
  intro = testing = false;
  if (motion.matches) cfg.mode = 2;
  render(false);
});
window.addEventListener("pagehide", () => cleanup?.());
window.addEventListener("pageshow", (e) => {
  if (e.persisted) render(false);
});
render();
