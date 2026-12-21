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
function owner([a, b]) {
  return !a && !b ? 3 : Math.abs(a - b) <= 1 ? 2 : Number(b > a);
}
export function mount(main, register) {
  let gains = rows.map((_, i) => [i % 3 === 0 ? 3 : 0, i % 4 === 0 ? 3 : 0]);
  let zoom = false,
    week = 8,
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
  const by = (i) => owner(gains[i]);
  const state = (i) => (by(i) < 2 ? "Held by " + names[by(i)] : names[by(i)]);
  function tint() {
    const canvas = root.querySelector("canvas");
    if (!canvas) return;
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
    body.innerHTML = `<div class="brief">
 <div class="mast"><h1>Territory War</h1><strong>Week ${week} / 12</strong></div>
 <div class="score">${teams.map((t, i) => `<div style="--team:${t.colour}">${t.mark} ${t.name} <b>${counts[i]}</b></div>`).join("")}</div>
 <div class="key">Held this season <strong>⚔ ${counts[2]} contested</strong> ${counts[3]} neutral</div>
 <div class="due">Road week · Pick a territory</div></div>
 <div class="surface ${zoom ? "zoom" : ""}">${list ? board() : `<div class="chart"><canvas width="${width}" height="${height}" aria-hidden="true"></canvas>${board()}</div>`}</div>
 <div class="tools">${button("list", list ? "Map view" : "List view")}${list ? "" : button("zoom", zoom ? "Zoom out" : "Zoom in")}${button("reset", "Reset view")}</div>`;
    tint();
  }
  function detail() {
    const r = rows[selected],
      k = r.known;
    return `<div class="kicker">${state(selected)}</div><h2 id="place">${r.name}</h2>
 <p>${flavour[selected]} ${r.home ? "Home of " + r.home + "." : selected === 8 || selected === 9 ? "Home of " + names[selected - 8] + "." : ""}</p>
 <table><thead><tr><th>Promotion</th><th>Ground</th><th>Awareness</th></tr></thead><tbody>
 ${teams.map((t, i) => `<tr><th>${t.mark} ${t.name}</th><td>+${gains[selected][i]}</td><td>${k[i]}/100</td></tr>`).join("")}</tbody></table>
 <p>${names[Number(k[1] > k[0])]} are better known. Only ground gained this season counts.</p>`;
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
    sheet.close();
    selected = -1;
    tint();
  }
  sheet.oncancel = (e) => {
    e.preventDefault();
    history.back();
  };
  window.addEventListener("popstate", () => {
    if (sheet.open) close();
  });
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
    if (key === "close") return history.back();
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
