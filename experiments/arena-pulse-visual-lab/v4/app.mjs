import { paint, media, surface } from "./paint.mjs";
import { halls, logo, names, events, colors } from "../v3/data.mjs";
import { show, portrait } from "../v3/show.mjs";
import { renderCertifiedEntry } from "ppw-entry";
const $ = (s) => document.querySelector(s);
const venues = [halls[0], halls[2], halls[3]];
const methods = [
  "V3 · Three.js",
  "Blender still",
  "GLB · Three.js",
  "Blender layers",
];
const angles = ["Hardcam", "Ringside", "Entrance"];
const spend = ["Lean", "Standard", "Premium"];
const flows = [
  "Arena",
  "Plan event",
  "Show opening",
  "Match graphic",
  "Major preview",
];
const setup = { v: 1, a: 0, p: 2, b: 0, e: 1, m: 3, f: 100 };
const cfg = { ...setup, tier: 3 };
const query = new URLSearchParams(location.search);
for (const [key, values] of Object.entries({
  v: [0, 1, 2],
  m: [0, 1, 2, 3],
  a: [0, 1, 2],
  f: [25, 50, 75, 100],
  p: [0, 1, 2],
  b: [0, 1],
  e: [0, 1],
})) {
  if (query.has(key) && values.includes(Number(query.get(key))))
    cfg[key] = Number(query.get(key));
}
const entry = show.entries.at(-1);
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
let paused = reduced.matches,
  flow = 0,
  token = 0,
  fixture = false,
  previous,
  opened = false;
const number = (n) => n.toLocaleString("en-US");
const fans = () => Math.round((venues[cfg.v][2] * cfg.f) / 100);
const label = () => names[cfg.b] + " Wrestling";
const button = (text, attrs) => "<button " + attrs + ">" + text + "</button>";
const icon = (path) =>
  '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' +
  path +
  '"/></svg>';
$("#zoom").innerHTML = icon("M3 9V3H9M15 3H21V9M21 15V21H15M9 21H3V15");
const fields = [
  ["venues", "v", ["Independent", "Arena", "Stadium"]],
  ["angles", "a", angles],
  ["methods", "m", methods],
  ["spend", "p", spend],
  ["seats", "f", [25, 50, 75, 100]],
  ["brands", "b", names],
  ["events", "e", ["Weekly TV", "Major PPV"]],
  ["flows", "flow", flows],
];
for (const [id, k, items] of fields) {
  $("#" + id).innerHTML = items
    .map((t, i) =>
      button(
        (k === "b" ? '<img alt="" src="' + media(logo(i)) + '">' : "") +
          t +
          (k === "f" ? "%" : ""),
        'data-key="' + k + '" data-value="' + (k === "f" ? t : i) + '"',
      ),
    )
    .join("");
}
window.fixturePortrait = (name) => {
  const i = new Image();
  i.alt = name;
  i.src = media(portrait(name));
  return i;
};
function mode(next) {
  if (fixture) {
    Object.assign(cfg, previous);
    fixture = false;
  }
  flow = next;
  if (flow >= 2) {
    previous = { ...cfg };
    fixture = true;
    Object.assign(cfg, setup, {
      m: cfg.m,
      f: Math.round((show.economics.attendance / venues[1][2]) * 100),
      a: flow === 2 ? 2 : flow === 3 ? 1 : 0,
    });
  }
}
function control(k, i) {
  if (k === "flow") mode(i);
  else {
    if (fixture && !["m", "a"].includes(k)) mode(0);
    cfg[k] = i;
  }
  opened = false;
  if (k === "flow" || window.scrollY > $("#frame").offsetTop)
    $("#display").scrollIntoView({ block: "start" });
  refresh();
}
function details() {
  const hero = $("#bill"),
    usage = $("#usage");
  document.body.dataset.flow = flow;
  hero.innerHTML = "";
  usage.innerHTML = "";
  if (flow) $("#display").append(usage);
  else $("#flows").after(usage);
  if (flow === 0) return;
  if (flow === 1) {
    usage.innerHTML =
      '<div class="ppw-planner"><div class="ppw-planner-header"><h2>Show planner</h2><p>' +
      label() +
      " · " +
      events[cfg.e] +
      '</p></div><section class="ppw-planner-form"><h2>Venue &amp; production</h2><div class="planning">' +
      [
        ["v", "Venue", venues.map((v) => v[0] + " · " + number(v[2]))],
        ["p", "Show production", spend],
        [
          "tier",
          "Company tier (example)",
          ["Local", "Independent", "Rising", "National", "Global"],
        ],
      ]
        .map(
          ([k, title, opts]) =>
            "<label>" +
            title +
            '<select data-pick="' +
            k +
            '">' +
            opts
              .map(
                (t, i) =>
                  '<option value="' +
                  i +
                  '" ' +
                  (i === cfg[k] ? "selected" : "") +
                  ">" +
                  t +
                  "</option>",
              )
              .join("") +
            "</select></label>",
        )
        .join("") +
      '</div><p class="ppw-planner-summary">Attendance scenario · ' +
      number(fans()) +
      " of " +
      number(venues[cfg.v][2]) +
      " seats. Company tier leaves the chosen venue and show production unchanged. This preview saves no booking.</p></section></div>";
    return;
  }
  const players = entry.matchContext.sides.flat();
  const intro =
    '<p class="hint">' +
    (flow === 4 ? "Major event preview" : "Completed show fixture") +
    " · The Meridian · " +
    number(show.economics.attendance) +
    " in attendance (" +
    cfg.f +
    "%). Changing the event setup returns to the arena.</p>";
  const heading =
    "<small>" +
    show.promotionName +
    " &nbsp; / &nbsp; Year " +
    show.year +
    " · Week " +
    show.week +
    "</small>";
  const title = "<strong>" + show.showName + "</strong>";
  if (flow === 3) {
    hero.innerHTML =
      '<div class="match">' +
      players
        .map(
          (n) =>
            '<div><img src="' +
            media(portrait(n)) +
            '" alt=""><b>' +
            n +
            "</b></div>",
        )
        .join("<i>VS</i>") +
      "<span>Atlas World Championship</span></div>";
    usage.innerHTML =
      intro +
      button(
        opened ? "Hide match report" : "Read match report",
        'id="report" class="primary"',
      ) +
      '<div class="ppw-results"></div>';
    if (opened) {
      const report = renderCertifiedEntry(entry, show);
      report.open = true;
      report
        .querySelectorAll(".ppw-result-photo-fallback")
        .forEach((n) => n.remove());
      $(".ppw-results").append(report);
    }
  } else {
    hero.innerHTML = '<div class="strap">' + heading + title + "</div>";
    usage.innerHTML =
      intro +
      '<div class="ppw-results"><div class="ppw-result-hero"><div class="ppw-result-hero-main"><div class="ppw-result-title-wrap"><h2>' +
      show.showName +
      "</h2><p>" +
      show.promotionName +
      " · PPV · " +
      show.matchCount +
      " matches / " +
      show.angleCount +
      " angles</p></div></div><p>" +
      (flow === 2
        ? "Opening · Year 2, Week 16"
        : "Main event · " + entry.headline + " · Atlas World Championship") +
      "</p>" +
      button(
        flow === 2 ? "Watch main event" : "Preview match graphic",
        'data-key="flow" data-value="3" class="primary"',
      ) +
      "</div></div>";
  }
}
function motion() {
  const active = cfg.m === 3 && !reduced.matches && !paused;
  const t = $("#motionToggle");
  t.hidden = cfg.m !== 3 || reduced.matches;
  t.setAttribute("aria-label", active ? "Pause motion" : "Play motion");
  t.innerHTML = icon(active ? "M8 5V19M16 5V19" : "M6 4L19 12L6 20Z");
  $("#motion").className = active ? "playing" : "";
  $("#motion").style.setProperty(
    "--wash",
    cfg.p === 0 ? "#ffc684" : colors[cfg.b],
  );
  $("#motion").style.setProperty("--wind", cfg.a === 2 ? "39%" : "14%");
  $("#motion").innerHTML = active
    ? Array.from({ length: cfg.v ? 12 : 4 }, (_, i) => {
        const x = (3 + i * 37) % 97,
          y =
            cfg.a === 0
              ? 5 + ((i * 17) % 25)
              : cfg.a === 1
                ? 22 + ((i * 19) % 27)
                : 17 + ((i * 13) % 32);
        if (cfg.a === 2 && x > 14 && x < 86) return "";
        return (
          '<i style="left:' +
          x +
          "%;top:" +
          y +
          "%;animation-delay:-" +
          i * 1.27 +
          's"></i>'
        );
      }).join("")
    : "";
}
async function refresh() {
  const id = ++token;
  $("#inspect").inert = true;
  const { m, v, p, a, f } = cfg;
  document.body.dataset.ready = "loading";
  document.documentElement.style.setProperty("--accent", colors[cfg.b]);
  for (const b of document.querySelectorAll(".seg button")) {
    const k = b.dataset.key;
    b.setAttribute(
      "aria-pressed",
      Number(b.dataset.value) === (k === "flow" ? flow : cfg[k]),
    );
  }
  $("#name").textContent = venues[v][0];
  $("#tickets").textContent =
    number(fans()) + " / " + number(venues[v][2]) + " seats";
  $("#result").textContent = "Preparing " + methods[m] + "…";
  $("#frame").setAttribute("aria-busy", "true");
  $("#bill").innerHTML = "";
  $("#motion").innerHTML = "";
  const start = performance.now();
  try {
    const { canvas, stats } = await paint({ ...cfg });
    if (token !== id) return;
    canvas.setAttribute(
      "aria-label",
      [
        venues[v][0],
        angles[a],
        label(),
        events[cfg.e],
        spend[p],
        f + "% attendance",
      ].join(", "),
    );
    $("#shot").replaceChildren(canvas);
    $("#frame").setAttribute("aria-busy", "false");
    motion();
    details();
    const elapsed = performance.now() - start;
    $("#result").textContent =
      (stats.archive
        ? "WebGL unavailable · V3 capture"
        : stats.fallback
          ? "WebGL unavailable · Blender still"
          : methods[m]) +
      "  /  " +
      events[cfg.e] +
      "  ·  " +
      (fixture ? "85%  ·  " : "") +
      Math.round(elapsed) +
      " ms";
    $("#notes").textContent = stats.archive
      ? "WebGL unavailable. This is the matched capture from the V3 scene."
      : stats.fallback
        ? "WebGL could not draw this view. The same setup is shown as a still."
        : [
            "Original V3 scene with a matched lens. V3 has two lighting presets. Lean and Standard share the regular preset.",
            "Cycles still with an interchangeable crowd and event graphics. The frame stays fixed after assembly.",
            "The browser renders the Blender ring or stage once. It shares the V4 stands, rig and event graphics.",
            reduced.matches
              ? "Reduced motion is on. The animated lighting is paused."
              : "The layered version adds subtle light sweeps and camera flashes. Pause to compare the still.",
          ][m];
    window.lastShot = { ...stats, elapsed, id, config: { ...cfg }, flow };
    document.body.dataset.ready = "yes";
    $("#inspect").inert = false;
  } catch (err) {
    if (id !== token) return;
    $("#result").textContent = "Could not load this view. Please retry.";
    document.body.dataset.ready = "failed";
    console.error(err);
  }
}
const viewer = $("#viewer");
function zoom(title, children) {
  viewer.querySelector("strong").textContent = title;
  viewer.classList.remove("actual");
  $("#actual").textContent = "Actual pixels";
  viewer.querySelector("section").replaceChildren(...children);
  viewer.showModal();
  viewer.querySelector("section").scrollTo(0, 0);
}
$("#inspect").innerHTML =
  button("Full resolution", 'id="still"') +
  button("Compare crowds", 'id="crowds"') +
  button("V3 / V4 pair", 'id="pair"');
document.addEventListener("change", (e) => {
  if (e.target.dataset.pick) control(e.target.dataset.pick, +e.target.value);
});
document.addEventListener("click", async (e) => {
  const el = e.target.closest("button");
  if (!el) return;

  if (el.dataset.key) {
    control(el.dataset.key, +el.dataset.value);
    return;
  }
  switch (el.id) {
    case "actual":
      el.textContent = viewer.classList.toggle("actual")
        ? "Fit view"
        : "Actual pixels";
      break;
    case "close":
      viewer.close();
      break;
    case "report":
      opened = !opened;
      details();
      if (opened) $(".ppw-results").scrollIntoView({ block: "nearest" });
      break;
    case "motionToggle":
      paused = !paused;
      motion();
      break;
    case "zoom":
    case "still": {
      const c = surface(),
        shot = $("#shot canvas");
      if (shot) {
        c.getContext("2d").drawImage(shot, 0, 0);
        zoom(angles[cfg.a], [c]);
      }
      break;
    }
    case "crowds":
    case "pair": {
      const crop = el.id === "crowds";
      const views = [];
      const snapshot = { ...cfg, a: crop ? 0 : cfg.a };
      zoom(crop ? "Opposite stands" : "Matched views", [
        document.createTextNode("Preparing comparison…"),
      ]);
      try {
        for (const m of [0, 1]) {
          const { canvas, stats } = await paint({ ...snapshot, m });
          const head = document.createElement("h3");
          head.textContent = methods[m] + (stats.archive ? " (capture)" : "");
          views.push(head);
          if (stats.fallback) {
            views.push(
              document.createTextNode(
                "WebGL unavailable. See the archived V3 plates.",
              ),
            );
            continue;
          }
          if (crop) {
            const clip = surface(1600, 380);
            clip.getContext("2d").drawImage(canvas, 0, 0);
            views.push(clip);
          } else views.push(canvas);
        }
        if (viewer.open)
          viewer.querySelector("section").replaceChildren(...views);
      } catch {
        viewer.querySelector("section").textContent =
          "Comparison unavailable. Retry from the arena.";
      }
    }
  }
});
viewer.onclose = () => viewer.querySelector("section").replaceChildren();
reduced.addEventListener("change", motion);
refresh();
