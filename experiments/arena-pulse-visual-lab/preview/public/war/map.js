import { owner, sample, resolve, blocked, fits } from "./rules.js";
const css = document.createElement("link");
css.rel = "stylesheet";
css.href = "war/map.css";
document.head.append(css);
const rows = await fetch("war/markets.json").then((r) => r.json());
const mask = new Image();
mask.src = "war/mask.png";
await mask.decode();
const { width, height } = mask;
const ctx = Object.assign(document.createElement("canvas"), {
  width,
  height,
}).getContext("2d");
ctx.drawImage(mask, 0, 0);
const ids = ctx.getImageData(0, 0, width, height).data;
const flavour = [
  "The old ice hall shakes when the balcony stamps.",
  "Church halls give way to open-air rings in summer.",
  "The last train waits for the main event.",
  "Stunt riders fill the front row on their night off.",
  "Rival chants meet under the market clock.",
  "Mountain crowds make a day of the journey.",
  "The crowd sits close enough to hear every call.",
  "The ballroom still has its original sprung floor.",
  "The ferry brings fans straight to the stage door.",
  "Three generations share the same ringside seats.",
  "The night shift wants a scrap before the whistle.",
  "Sea air blows through the gaps in the grandstand.",
  "A quick crowd with a taste for the spectacular.",
  "They drive over the pass for a proper heavyweight.",
  "Even the cheap seats have a dress code.",
  "The rowing clubs turn up in rival colours.",
  "The school gym sells out before the posters go up.",
  "The old railway sheds have an echo all their own.",
  "Travelling shows pitch up beside the fairground.",
  "Dockers pack the pier for the last bout.",
];
const teams = [
  { name: "Northstar Pro", mark: "✦", colour: "#42dafa" },
  { name: "Crown Pro", mark: "♛", colour: "#ff5a73" },
];
const button = (key, label, cls = "") =>
  `<button data-do="${key}" class="${cls}">${label}</button>`;
export function mount(main, register) {
  let log = sample(8),
    current = log.at(-1),
    { week, gains } = current;
  let view = 0,
    choices = [undefined, undefined],
    empty = [false, false],
    stage = 0,
    result,
    timer,
    replay = false;
  const rival = () => 1 - view;
  const roster = (side, p) => register[side * 8 + p];
  const portrait = (side, p) =>
    `<img alt="" width="54" height="54" src="media/lab/${roster(side, p)[1]}">`;
  const personName = (side, p) => roster(side, p)[0];
  const action = () =>
    !replay && week <= 12 && week % 2 === 0 && choices[view] === undefined;
  const reason = (p) =>
    fits({ market: selected, person: p })
      ? [
          "The crowd loves a fast start.",
          "Power goes down well here.",
          "They love a hard hitter.",
          "A high flyer suits this hall.",
        ][p] + " A good fit wins extra ground."
      : [
          "Quick enough to win a cold room.",
          "Power the back row can feel.",
          "Can get a chant going with one blow.",
          "Can bring the balcony to its feet.",
        ][p];
  function due() {
    if (replay) return recap();
    if (week > 12)
      return (
        (current.champion == null
          ? "Season drawn"
          : current.champion === view
            ? "You won the season"
            : "You lost the season") + button("new", "Next season")
      );
    if (week % 2) return button("resolve", "TV week · Play the shows");
    const status = `<small>Rival · ${choices[rival()] === undefined ? "Still deciding" : "Decided"}</small>`;
    if (action())
      return (
        (empty[view]
          ? button("pass", "Nobody available · Sit out")
          : "Road week · Pick a territory") + status
      );
    const own = choices[view];
    return (
      (own
        ? `<small>${personName(view, own.person)} → ${rows[own.market].name}</small>`
        : "") +
      button(
        "resolve",
        choices[rival()] === undefined ? "Wait for rival" : "Reveal trips",
      ) +
      status
    );
  }
  function recent() {
    const visits = current.visits
      .filter((v) => v.market === selected)
      .slice(-3);
    return (
      `<p>Recent visits · ${visits.map((v) => `Week ${v.week} — ${v.person == null ? names[v.side] + " TV" : personName(v.side, v.person)} +${v.amount}`).join("<br>") || "None this season"}</p>` +
      (action() ? button("choose", "Send a wrestler", "primary") : "")
    );
  }
  function choose(all) {
    const people = Array.from({ length: 8 }, (_, i) => i).sort(
      (a, b) => Number(b === selected % 4) - Number(a === selected % 4),
    );
    open(
      `<div class="kicker">${names[view]} · Road week</div><h2 id="place">${rows[selected].name}</h2>
 <p>${empty[view] ? "Nobody is available this week." : "Who can win this crowd?"}</p>` +
        people
          .slice(0, all || empty[view] ? 8 : 3)
          .map((p) => {
            const why = blocked(p, empty[view]);
            return `<button class="talent" data-do="pick${p}" ${why ? "disabled" : ""}>${portrait(view, p)}<span><strong>${personName(view, p)}</strong>${why || reason(p)}</span></button>`;
          })
          .join("") +
        (empty[view]
          ? button("pass", "Sit out this week", "primary")
          : all
            ? ""
            : button("all", "See everyone", "primary")),
    );
  }
  function confirmPick(p) {
    open(`<div class="kicker">Road week · ${names[view]}</div><h2 id="place">${rows[selected].name}</h2>
 <div class="talent">${portrait(view, p)}<strong>${personName(view, p)}</strong></div>
 <p>${reason(p)} ${current.last[view] === selected ? "You came here last road week. A return earns less." : ""}</p>
 <p>Your choice stays secret until both sides decide. If you meet here, the better night wins double ground. The other side takes nothing.</p>${button("lock" + p, "Lock in trip", "primary")}${button("choose", "Change wrestler")}`);
  }
  function lock(p) {
    choices[view] = p === null ? null : { market: selected, person: p };
    zoom = false;
    if (sheet.open) history.back();
    render();
    root.querySelector(".due button")?.focus({ preventScroll: true });
    window.scrollTo(0, 0);
    const chart = root.querySelector(".chart");
    if (
      chart &&
      p !== null &&
      !matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      const start = rows[8 + view],
        end = rows[selected];
      const marker = document.createElement("span");
      marker.className = "traveller";
      marker.textContent = marks[view];
      chart.append(marker);
      const path = [start, end].map(({ x, y }) => ({
        transform: `translate(calc(${(x * chart.clientWidth) / 390}px - 50%),calc(${(y * chart.clientHeight) / 500}px - 50%))`,
      }));
      marker.animate(path, { duration: 950, easing: "ease-in-out" }).onfinish =
        () => marker.remove();
    }
  }
  function reveal() {
    if (week % 2 === 0 && choices[rival()] === undefined)
      choices[rival()] = empty[rival()]
        ? null
        : { market: (week * 3 + view + 2) % 20, person: week % 4 };
    result = resolve(current, choices, empty);
    stage = 1;
    scene();
  }
  function scene() {
    clearTimeout(timer);
    const events = result.visits.filter((v) => v.week === week);
    const title =
      stage === 1
        ? week % 2
          ? "On television"
          : "Out on the road"
        : stage === 2
          ? "Clash · " + rows[events[0].market].name
          : "Ground gained";
    const line = events
      .map(
        (v) =>
          `<div class="talent">${v.person != null ? portrait(v.side, v.person) : marks[v.side]}<span><strong>${v.person == null ? names[v.side] : personName(v.side, v.person)}</strong>${rows[v.market].name} ${stage === 3 ? "+" + v.amount : ""}</span></div>`,
      )
      .join("");
    const news = result.clash
      ? `${names[result.winner]} had the better night. The crowd picked a side and the roar carried all the way down the street. Double ground goes to the winners.`
      : week % 2
        ? "The cameras have gone, but both crowds are still talking about the show. Each side has made a little headway."
        : events.length === 2
          ? "Two towns, two packed halls. The fans stayed by the stage doors long after the lights went out. Both trips have paid off."
          : "One side stayed home. The visitors had the crowd to themselves.";
    if (stage === 3) {
      gains = result.gains;
      render();
    }
    open(`<div class="kicker">Week ${week}</div><h2 id="place">${title}</h2>${line}
 ${stage === 3 ? `<p>${news}</p>${[...new Set(events.map((v) => v.market))].map((i) => `<p>${rows[i].name} · ${state(i)}</p>`).join("")}${button("next", "Continue", "primary")}` : `<p>${stage === 2 ? "One crowd. Double ground at stake." : "Both sides have decided."}</p>${button("skip", "Skip", "primary")}`}`);
    if (stage < 3 && !document.hidden) timer = setTimeout(advance, 2000);
  }
  function advance() {
    if (!root.isConnected || document.hidden) return;
    stage = stage === 1 && result.clash ? 2 : 3;
    scene();
  }
  function complete() {
    clearTimeout(timer);
    current = result;
    log.push(current);
    cursor = log.length - 1;
    ({ week, gains } = current);
    choices = [undefined, undefined];
    empty = [false, false];
    stage = 0;
    render();
  }

  let zoom = false,
    list = false,
    selected = -1;
  const colours = [...teams.map((t) => t.colour), "#ffbd40"];
  const marks = [...teams.map((t) => t.mark), "⚔", ""];
  const names = [...teams.map((t) => t.name), "Contested", "Neutral"];
  main.innerHTML =
    '<section class="war"><div id="campaign"></div><dialog aria-labelledby="place"></dialog></section>';
  const root = main.firstChild,
    body = root.firstChild,
    sheet = root.lastChild;
  let flag = null,
    cursor = log.length - 1;
  const presets = [
    "Fresh season",
    "TV week",
    "Road week to decide",
    "Waiting for the rival",
    "A clash",
    "Week 10 on a knife-edge",
    "Season won",
    "Season lost",
    "Season drawn",
    "Nobody available",
  ];
  function start(index) {
    const target = [1, 5, 8, 8, 8, 10, 13, 13, 13, 8][index];
    log = sample(target);
    if (index === 6 || index === 7) {
      const loser = index === 6 ? rival() : view;
      const picks = [
        { market: 0, person: 0 },
        { market: 1, person: 1 },
      ];
      picks[loser].market = loser === 0 ? 13 : 10;
      log[12] = resolve(log[11], picks);
    }
    flag = null;
    choices = [undefined, undefined];
    empty = [false, false];
    if (index === 3) choices[view] = { market: 16, person: 2 };
    if (index === 4)
      choices = [
        { market: 4, person: 0 },
        { market: 4, person: 2 },
      ];
    if (index === 9) empty[view] = true;
    list = zoom = false;
    jump(log.length - 1);
    if (index === 4) {
      reveal();
      advance();
    }
  }
  function jump(i) {
    cursor = i;
    replay = i !== log.length - 1;
    current = log[i];
    ({ week, gains } = current);
    render();
    window.scrollTo(0, 0);
  }
  function timeline() {
    const end = log.length - 1;
    return `<div class="history"><strong>Season view</strong>
 ${button("previous", "‹ Earlier").replace("<button", cursor ? "<button" : "<button disabled")}
 ${cursor < end ? button("later", "Later ›") : ""}
 ${replay ? button("live", "Return to present") : ""}</div>
 <div class="lab"><strong>Demo controls · Sample season</strong>
 <label>Jump to<select id="preset"><option value="">Choose a moment</option>${presets.map((v, i) => `<option value="${i}">${v}</option>`).join("")}</select></label>
 <label>View as<select id="side">${teams.map((t, i) => `<option value="${i}" ${view === i ? "selected" : ""}>${t.name}</option>`).join("")}</select></label></div>`;
  }
  function recap() {
    const weekEvents = current.visits.filter((v) => v.week === cursor);
    return cursor
      ? `After week ${cursor} · ${current.clash ? "Clash" : cursor % 2 ? "TV" : "Road week"}<small>${weekEvents.map((v) => `${v.person == null ? names[v.side] : personName(v.side, v.person)} · ${rows[v.market].name} +${v.amount}`).join("<br>")}</small>`
      : "Before week one";
  }
  function pennant() {
    const id = week > 12 ? current.champion : flag;
    return id == null
      ? ""
      : `<div class="pennant" style="--team:${colours[id]}">⚑ ${marks[id]} ${names[id]} · ${week > 12 ? "Season winners" : "Reigning winners"}</div>`;
  }
  root.onchange = (e) => {
    if (e.target.id === "side") {
      view = +e.target.value;
      selected = -1;
      render();
      root.querySelector("#side").focus({ preventScroll: true });
    } else if (e.target.id === "preset" && e.target.value !== "")
      start(+e.target.value);
  };

  const by = (i) => owner(gains[i]);
  const state = (i) => (by(i) < 2 ? "Held by " + names[by(i)] : names[by(i)]);
  function tint() {
    const canvas = root.querySelector("canvas");
    if (!canvas) return;
    root
      .querySelectorAll(".pin")
      .forEach((el, i) =>
        el.setAttribute("aria-pressed", String(i === selected)),
      );
    const c = canvas.getContext("2d"),
      pixels = c.createImageData(width, height);
    const palette = gains.map((_, i) => {
      const colour = i === selected ? "#ffffff" : colours[by(i)];
      return colour
        ? [1, 3, 5].map((j) => parseInt(colour.slice(j, j + 2), 16))
        : null;
    });
    for (let j = 0; j < ids.length; j += 4) {
      const i = ids[j] - 1,
        rgb = palette[i];
      if (!rgb) continue;
      const edge =
        ids[j - 8] !== ids[j] ||
        ids[j + 8] !== ids[j] ||
        ids[j + width * 8] !== ids[j] ||
        ids[j - width * 8] !== ids[j];
      pixels.data[j] = rgb[0];
      pixels.data[j + 1] = rgb[1];
      pixels.data[j + 2] = rgb[2];
      pixels.data[j + 3] = edge ? 250 : 108;
    }
    c.putImageData(pixels, 0, 0);
  }
  function board() {
    return rows
      .map(({ x, y, name }, i) => {
        const status = by(i),
          label = `${name}, ${state(i)}, ground ${gains[i].join(" to ")}`;
        return list
          ? button(
              i,
              `<strong>${marks[status]} ${name}</strong> ${state(i)}<br>Ground ${gains[i].join(" – ")} · Awareness ${rows[i].known.join(" – ")}`,
              "market",
            )
          : `<button data-do="${i}" aria-label="${label}" class="pin" style="left:${x / 3.9}%;top:${y / 5}%;--team:${colours[status] || "#ddd"}">${marks[status] ? `<b>${marks[status]}</b>` : ""}<span>${name.split(" ")[0]}</span></button>`;
      })
      .join("");
  }
  function render() {
    const counts = names.map(
      (_, i) => gains.filter((g) => owner(g) === i).length,
    );
    const champion = week > 12 ? current.champion : flag;
    body.innerHTML = `<div class="brief">
 <div class="mast"><h1>Territory War</h1><strong>Week ${replay ? Math.max(cursor, 1) : Math.min(week, 12)} / 12</strong></div>
 <div class="score">${teams.map((t, i) => `<div style="--team:${t.colour}">${t.mark} ${t.name} <b>${counts[i]}</b></div>`).join("")}</div>
 <div class="key">Held this season <strong>⚔ ${counts[2]} contested</strong> ${counts[3]} neutral</div>
 <div class="due" aria-live="polite">${due()}</div>${pennant()}</div>
 <div class="surface ${zoom ? "zoom" : ""}">${list ? board() : `<div class="chart"><canvas width="${width}" height="${height}" aria-hidden="true"></canvas>${champion == null ? "" : `<div class="flag" style="--team:${colours[champion]}">${marks[champion]}</div>`}${board()}</div>`}</div>
 <div class="tools">${button("list", list ? "Map view" : "List view")}${list ? "" : button("zoom", zoom ? "Zoom out" : "Zoom in")}${button("reset", "Reset view")}</div>${timeline()}`;
    tint();
  }
  function detail() {
    const r = rows[selected],
      k = r.known;
    return `<div class="kicker">${state(selected)}</div><h2 id="place">${r.name}</h2>
 <p>${flavour[selected]} ${r.home ? "Home of " + r.home + "." : selected === 8 || selected === 9 ? "Home of " + names[selected - 8] + "." : ""}</p>
 <table><thead><tr><th>Promotion</th><th>Ground</th><th>Awareness</th></tr></thead><tbody>
 ${teams.map((t, i) => `<tr><th>${t.mark} ${t.name}</th><td>+${gains[selected][i]}</td><td>${k[i]}/100</td></tr>`).join("")}</tbody></table>
 <p>${names[Number(k[1] > k[0])]} are better known. Only ground gained this season counts. A gap of one or less leaves the territory contested once either side gains ground.</p>${recent()}`;
  }
  function open(html) {
    sheet.innerHTML = button("close", "Close", "dismiss") + html;
    if (!sheet.open) {
      history.pushState({ sheet: true }, "", location.href);
      sheet.showModal();
    }
    sheet.scrollTop = 0;
    sheet.querySelector("button").focus({ preventScroll: true });
  }
  function close() {
    const resolved = !!stage;
    if (stage) complete();
    sheet.close();
    sheet.innerHTML = "";
    if (resolved || (selected >= 0 && choices[view] !== undefined)) {
      main.focus({ preventScroll: true });
      window.scrollTo(0, 0);
    }
    selected = -1;
    tint();
  }
  sheet.oncancel = (e) => {
    e.preventDefault();
    history.back();
  };
  document.onvisibilitychange = () => {
    if (!root.isConnected || !stage || stage === 3) return;
    clearTimeout(timer);
    if (!document.hidden) timer = setTimeout(advance, 2000);
  };
  window.onpopstate = () => {
    if (sheet.open) close();
    else if (root.isConnected && history.state?.sheet)
      history.replaceState(null, "", location.href);
  };
  root.onclick = (e) => {
    let key = e.target.closest("button")?.dataset.do;
    if (e.target.tagName === "CANVAS") {
      const rect = e.target.getBoundingClientRect();
      key =
        ids[
          4 *
            (Math.floor(((e.clientY - rect.top) * height) / rect.height) *
              width +
              Math.floor(((e.clientX - rect.left) * width) / rect.width))
        ] - 1;
    }
    if (key === "previous") return jump(cursor - 1);
    if (key === "later") return jump(cursor + 1);
    if (key === "live") return jump(log.length - 1);
    if (key === "new") {
      flag = current.champion;
      log = sample(1);
      return jump(0);
    }
    if (key === "close") return history.back();
    if (key === "choose" || key === "all") return choose(key === "all");
    if (String(key).startsWith("pick")) return confirmPick(+key.slice(4));
    if (String(key).startsWith("lock")) return lock(+key.slice(4));
    if (key === "pass") return lock(null);
    if (key === "resolve") return reveal();
    if (key === "skip") {
      stage = 3;
      return scene();
    }
    if (key === "next") return history.back();
    if (rows[key]) {
      selected = Number(key);
      tint();
      return open(detail());
    }
    if (key === "reset" || key === "list" || key === "zoom") {
      zoom = key === "zoom" && !zoom;
      list = key === "list" && !list;
      render();
      window.scrollTo(0, 0);
    }
  };
  render();
}
