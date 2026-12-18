import { paint, palettes } from "./paint.mjs";
import {
  normalisePromotionName,
  productionPicker,
  PRODUCTION_LEVELS,
} from "ppw-ui";
import { watch } from "./watch.mjs";
import { el, button, select, link, field, remember, read } from "./dom.mjs";

import { venues } from "./mapping.mjs";
const game = document.querySelector("#game"),
  dialog = document.querySelector("dialog");

const promotions = [
  "Chaotic Wrestling Alliance",
  "Next Level Entertainment",
  "Crown Pro",
  "International Championship Wrestling Alliance of America",
];
const events = ["Ascension", "Crown Live", "Coronation", "The Grand Stage"];
const angles = ["Hardcam", "Ringside", "Entrance"];
const choices = [0, 10, 25, 50, 75, 100];
const cfg = {
  name: promotions[0],
  event: events[0],
  color: read("preset:" + promotions[0], 0),
  venue: 1,
  p: 2,
  f: 100,
  a: 0,
};
let tier = 1,
  drawId = 0;
function promotion(index) {
  cfg.name = promotions[index];
  cfg.event = events[[0, 3, 1, 2][index]];
  cfg.color = read("preset:" + cfg.name, [0, 1, 4, 3][index]);
}
function production(update) {
  const pick = productionPicker(PRODUCTION_LEVELS[cfg.p], () => {
    cfg.p = pick.selectedIndex;
    update();
  });
  return field("Show production", pick);
}
function venue(update) {
  return field(
    "Venue",
    select(
      venues.map(([n, cap]) => n + " · " + cap.toLocaleString("en-GB")),
      cfg.venue,
      (i) => {
        cfg.venue = i;
        update();
      },
    ),
  );
}
function picker(update, onSync) {
  const buttons = el("div", "swatches");
  const caption = el("strong");
  palettes.forEach(([label, color, base], i) => {
    const b = button(
      "",
      () => {
        cfg.color = i;
        remember("preset:" + cfg.name, i);
        sync();
        update();
      },
      "swatch",
    );
    b.title = label;
    b.setAttribute("aria-label", label);
    b.style.setProperty("--tone", color);
    b.style.setProperty("--base", base);
    buttons.append(b);
  });
  function sync() {
    caption.textContent = palettes[cfg.color][0];
    [...buttons.children].forEach((b, i) =>
      b.setAttribute("aria-pressed", String(i === cfg.color)),
    );
  }
  sync();
  onSync?.(sync);
  return el(
    "section",
    "palette",
    el(
      "div",
      "between",
      el("span", "ppw-business-kicker", "Arena presentation"),
      caption,
    ),
    buttons,
  );
}
function camera(update) {
  const row = el("div", "cameras");
  angles.forEach((a, i) => {
    const b = button(a, () => {
      cfg.a = i;
      sync();
      update();
    });
    row.append(b);
  });
  function sync() {
    [...row.children].forEach((b, i) =>
      b.setAttribute("aria-pressed", String(i === cfg.a)),
    );
  }
  sync();
  return row;
}
function preview(planning = false) {
  const frame = el("div", "viewer");
  const figure = el("div", "frame");
  const zoom = button(
    "Full size",
    () => {
      const original = figure.querySelector("canvas");
      if (!original) return;
      const copy = el("canvas");
      copy.width = 1600;
      copy.height = 900;
      copy.getContext("2d").drawImage(original, 0, 0);
      dialog.querySelector("div").replaceChildren(copy);
      dialog.showModal();
    },
    "zoom",
  );
  const title = el("h1"),
    caption = el("p", "caption");
  const compare = link("V4 comparison", "v4/");
  compare.target = "_blank";
  compare.rel = "noopener";
  const update = async () => {
    const id = ++drawId;
    const [house, capacity] = venues[cfg.venue];
    title.textContent = planning ? cfg.event : house;
    caption.textContent = planning
      ? house + " · Unoccupied venue preview"
      : Math.round((cfg.f * capacity) / 100).toLocaleString("en-GB") +
        " / " +
        capacity.toLocaleString("en-GB") +
        " seats";
    compare.href =
      "v4/?m=3&v=" +
      (cfg.venue % 3) +
      "&a=" +
      cfg.a +
      "&p=" +
      cfg.p +
      "&f=" +
      (cfg.f < 25 ? 25 : cfg.f);
    compare.textContent =
      cfg.venue >= 3 || cfg.f < 25 ? "V4 reference" : "V4 comparison";
    figure.setAttribute("aria-busy", "true");
    try {
      const canvas = await paint({ ...cfg, f: planning ? 0 : cfg.f });
      if (id !== drawId || !figure.isConnected) {
        canvas.width = 1;
        return;
      }
      canvas.setAttribute("role", "img");
      canvas.setAttribute(
        "aria-label",
        [
          cfg.name,
          cfg.event,
          house,
          angles[cfg.a],
          palettes[cfg.color][0],
        ].join(", "),
      );
      const previous = figure.querySelector("canvas");
      figure.replaceChildren(canvas);
      if (previous) previous.width = 1;
    } catch (err) {
      if (id === drawId)
        figure.replaceChildren(button("Arena unavailable · Retry", update));
      console.error(err);
    } finally {
      if (id === drawId) figure.setAttribute("aria-busy", "false");
    }
  };
  frame.append(
    el("div", "between herohead", el("div", "", title, caption), zoom),
    figure,
    camera(update),
  );
  if (!planning)
    frame.append(
      el(
        "div",
        "between sub",
        el("span", "", "Blender layers · 1600 × 900"),
        compare,
      ),
    );
  return { frame, update };
}
dialog.onclose = () => {
  const copy = dialog.querySelector("canvas");
  if (copy) copy.width = 1;
  dialog.querySelector("div").replaceChildren();
};
function studio() {
  const { frame, update } = preview();
  const form = el("div", "panel");
  const preset = select(
    [...promotions, "Custom promotion"],
    promotions.indexOf(cfg.name) < 0 ? 4 : promotions.indexOf(cfg.name),
    (i) => {
      if (i === 4) {
        name.focus();
        name.select();
        return;
      }
      promotion(i);
      studio();
    },
  );
  const name = el("input"),
    event = el("input");
  name.autocomplete = "off";
  name.value = cfg.name;
  name.maxLength = 56;
  event.value = cfg.event;
  event.maxLength = 56;
  const note = el("small", "error");
  let syncScheme;
  const schemes = picker(update, (sync) => (syncScheme = sync));
  name.oninput = () => {
    try {
      cfg.name = normalisePromotionName(name.value);
      note.textContent = "";
      preset.selectedIndex = promotions.includes(cfg.name)
        ? promotions.indexOf(cfg.name)
        : 4;
      update();
    } catch (err) {
      note.textContent = err.message;
    }
  };
  name.onchange = () => {
    if (!note.textContent) {
      cfg.color = read("preset:" + cfg.name, cfg.color);
      syncScheme();
      update();
    }
  };
  event.oninput = () => {
    cfg.event = event.value.trim() || "Live event";
    update();
  };
  const row = el(
    "div",
    "grid",
    venue(update),
    production(update),
    field(
      "Attendance scenario",
      select(
        ["Empty", "10% · Sparse", "25%", "50%", "75%", "100% · Full"],
        choices.indexOf(cfg.f),
        (i) => {
          cfg.f = choices[i];
          update();
        },
      ),
    ),
  );
  form.append(
    schemes,
    field("Example identity", preset),
    field("Promotion name", name),
    note,
    field("Event name", event),
    row,
    el(
      "p",
      "hint",
      "Illustrative venues and attendance. The show replay uses its recorded gate and championship history.",
    ),
  );
  game.replaceChildren(el("div", "studio", frame, form));
  update();
}
function planner() {
  const { frame, update } = preview(true);
  const details = el("details", "ppw-business-panel");
  details.append(
    el("summary", "", "Business · Arena presentation"),
    picker(update),
    el(
      "p",
      "ppw-business-muted",
      "Alongside House style. Saved on this device for this promotion. Colours have no effect on demand or costs.",
    ),
  );
  const names = [...new Set([cfg.event, ...events])];
  const kind = el("p", "ppw-planner-summary");
  function refresh() {
    kind.textContent =
      (events.slice(2).includes(cfg.event)
        ? "PPV"
        : events.includes(cfg.event)
          ? "Weekly TV"
          : "Show") +
      " · Venue capacity " +
      venues[cfg.venue][1].toLocaleString("en-GB");
    update();
  }
  const form = el(
    "section",
    "ppw-planner-form",
    el("h2", "", "Venue & production"),
    field(
      "Show",
      select(names, 0, (i) => {
        cfg.event = names[i];
        refresh();
      }),
    ),
    venue(refresh),
    production(refresh),
    kind,
    field(
      "Company tier · example",
      select(
        ["Local", "Independent", "Rising", "National", "Global"],
        tier,
        (i) => {
          tier = i;
        },
      ),
    ),
    el(
      "p",
      "hint",
      "The tier does not set the stage. No forecast is attached to this planning example. The room is shown before doors open.",
    ),
  );
  game.replaceChildren(
    el(
      "div",
      "ppw-planner",
      el(
        "div",
        "ppw-planner-header",
        el("span", "ppw-business-kicker", cfg.name),
        el("h1", "", "Event Planner"),
      ),
      frame,
      form,
      details,
      link("Edit promotion in Studio", "#studio"),
    ),
  );
  refresh();
}
function route() {
  const page = location.hash.slice(1) || "studio";
  drawId++;
  document
    .querySelectorAll("nav a")
    .forEach((a) =>
      a.setAttribute(
        "aria-current",
        a.hash ===
          "#" +
            (["public", "ai", "tapes", "original"].includes(page)
              ? "watch"
              : page)
          ? "page"
          : "false",
      ),
    );
  window.scrollTo(0, 0);
  if (page === "planner") planner();
  else if (["watch", "public", "ai", "tapes", "original"].includes(page)) {
    const slot = el("div", "showroot");
    game.replaceChildren(slot);
    watch(slot, page, { name: cfg.name, color: cfg.color }).catch((e) => {
      console.error(e);
      slot.replaceChildren(button("Reload results", route));
    });
  } else studio();
}
window.onhashchange = route;
route();
