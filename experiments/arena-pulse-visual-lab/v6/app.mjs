import {
  eventProductionBudget,
  productionVenueScale,
} from "../../../src/domain/event-financial-preview.ts";
import { originalTicketYield } from "../../../src/domain/legacy-show-economics.ts";
import { formatDollars } from "../../../src/ui/money-format.ts";
import { paint, palettes } from "./paint.mjs";
import { venues } from "../v5/mapping.mjs";
import {
  normalisePromotionName,
  productionPicker,
  PRODUCTION_LEVELS,
} from "ppw-ui";
import {
  HOUSE_STYLE_LABELS,
  BALANCED_HOUSE_STYLE,
} from "../../../src/domain/promotion-house-style.ts";
import { el, button, select, field, read, remember, link } from "./dom.mjs";
import { guide } from "./moments.mjs";
import { watch, library } from "./watch.mjs";

const game = document.querySelector("#game");
const storeKey = "promotion-010";
const initial = {
  name: "Crown Pro",
  color: 4,
  mat: 0,
  stage: 4,
  lights: 4,
  ropes: 4,
  eventApron: false,
};
let saved = read(storeKey, initial);
const plan = read("plan", {
  venue: 1,
  p: 2,
  event: "The Grand Stage",
  projection: 75,
  tier: 3,
});
const cameraNames = ["Hardcam", "Ringside", "Entrance"];
function viewer(style, booking) {
  let angle = 0,
    rev = 0;
  const frame = el("div", "frame");
  const cap = el("p", "caption");
  const controls = el("div", "cameras");
  const preview = el("section", "preview", frame, controls, cap);
  async function refresh() {
    const id = ++rev;
    const [venue, capacity] = venues[plan.venue];
    cap.textContent =
      venue +
      " · " +
      capacity.toLocaleString("en-GB") +
      " seats · " +
      (booking ? plan.projection + "% attendance projection" : "Style preview");
    for (const [i, b] of [...controls.children].entries())
      b.setAttribute("aria-pressed", String(i === angle));
    frame.setAttribute("aria-busy", "true");
    try {
      const canvas = await paint({
        ...style,
        ...plan,
        a: angle,
        f: booking ? plan.projection : 100,
      });
      if (id !== rev || !frame.isConnected) {
        canvas.width = 1;
        return;
      }
      const old = frame.querySelector("canvas");
      canvas.role = "img";
      canvas.setAttribute(
        "aria-label",
        [style.name, plan.event, venue, cameraNames[angle]].join(" · "),
      );
      frame.replaceChildren(canvas);
      if (old) old.width = 1;
    } catch (err) {
      console.error(String(err));
      if (id === rev) frame.replaceChildren(button("Reload arena", refresh));
    } finally {
      if (id === rev) frame.setAttribute("aria-busy", "false");
    }
  }
  cameraNames.forEach((name, i) =>
    controls.append(
      button(name, () => {
        angle = i;
        refresh();
      }),
    ),
  );
  return { preview, refresh };
}
function house(root) {
  const draft = { ...saved };
  const { preview, refresh } = viewer(draft, false);
  const head = el(
    "div",
    "",
    el(
      "span",
      "ppw-business-kicker",
      "MANAGEMENT HUB   /   COMPANY STANDING   /   IDENTITY",
    ),
    el("h1", "", "House style"),
  );
  const blend = el(
    "details",
    "ppw-house-style",
    el("summary", "", "Current wrestling blend"),
  );
  const bar = el("div", "ppw-house-blend");
  for (const [key, value] of Object.entries(BALANCED_HOUSE_STYLE)) {
    const part = el("span");
    part.dataset.style = key;
    part.style.flexGrow = value;
    bar.append(part);
  }
  blend.append(
    bar,
    el(
      "p",
      "quiet",
      Object.values(HOUSE_STYLE_LABELS)
        .map((l) => l + " 25%")
        .join(" · "),
    ),
    el(
      "p",
      "hint",
      "Example blend. Arena colours have no effect on crowd scores or costs.",
    ),
  );
  const controls = el(
    "section",
    "settings",
    el("h2", "", "Arena presentation"),
  );
  const status = el(
    "p",
    "hint",
    "Applies to future shows on this device. Saved tapes keep their original look.",
  );
  status.role = "status";
  const changed = () => {
    status.textContent = "Previewing unsaved changes";
    refresh();
  };
  const name = el("input");
  name.maxLength = 56;
  name.value = draft.name;
  const save = button(
    "Save appearance",
    () => {
      saved = { ...draft };
      remember(storeKey, saved);
      status.textContent = "Appearance saved · " + saved.name;
    },
    "primary",
  );
  name.oninput = () => {
    try {
      draft.name = normalisePromotionName(name.value);
      save.disabled = false;
      changed();
    } catch (e) {
      status.textContent = e.message;
      save.disabled = true;
    }
  };
  controls.append(field("Promotion name · manager fixture", name));
  const paletteTitle = el("strong");
  const swatches = el("div", "swatches");
  const options = el("div", "settings-grid");
  const selectors = [];
  function preset(i) {
    draft.color = draft.ropes = draft.stage = draft.lights = i;
    selectors.forEach((s) => (s.selectedIndex = i));
    sync();
    changed();
  }
  function sync() {
    const index = draft.color;
    const coordinated = [draft.stage, draft.lights, draft.ropes].every(
      (v) => v === index,
    );
    paletteTitle.textContent = coordinated ? palettes[index][0] : "Custom mix";
    [...swatches.children].forEach((b, i) =>
      b.setAttribute("aria-pressed", String(coordinated && i === index)),
    );
  }
  palettes.forEach(([title, tone, base], i) => {
    const b = button("", () => preset(i), "swatch");
    b.style.setProperty("--tone", tone);
    b.style.setProperty("--base", base);
    b.title = title;
    b.setAttribute("aria-label", title);
    swatches.append(b);
  });
  for (const [key, title] of [
    ["color", "Ring apron"],
    ["ropes", "Ropes"],
    ["stage", "Entrance stage"],
    ["lights", "Lighting"],
  ]) {
    const s = select(
      palettes.map((x) => x[0]),
      draft[key],
      (i) => {
        draft[key] = i;
        sync();
        changed();
      },
    );
    selectors.push(s);
    options.append(field(title, s));
  }
  options.append(
    field(
      "Mat styling",
      select(
        ["Round mark", "Plain canvas", "Boxed initials"],
        draft.mat,
        (i) => {
          draft.mat = i;
          changed();
        },
      ),
    ),
    field(
      "Apron lettering",
      select(["Promotion", "Event"], Number(draft.eventApron), (i) => {
        draft.eventApron = !!i;
        changed();
      }),
    ),
  );
  sync();
  controls.append(
    el(
      "div",
      "between preset",
      el("span", "ppw-business-kicker", "COLOUR PRESET"),
      paletteTitle,
    ),
    swatches,
    options,
    status,
    el(
      "div",
      "actions",
      button("Revert", () => {
        root.replaceChildren();
        house(root);
      }),
      save,
    ),
    el(
      "div",
      "between",
      link("Booking preview ›", "#book"),
      link("Ringside preview ›", "#watch-demo"),
    ),
  );
  root.append(
    head,
    el("div", "split", el("div", "monitor", preview, blend), controls),
  );
  refresh();
}
function book(root) {
  const { preview, refresh } = viewer(saved, true);
  const production = productionPicker(PRODUCTION_LEVELS[plan.p], () => {
    plan.p = production.selectedIndex;
    update();
  });
  const title = el("h1", "", plan.event);
  const input = el("input");
  input.value = plan.event;
  input.maxLength = 56;
  input.oninput = () => {
    plan.event = input.value.trim() || "Live event";
    update();
  };
  const tiers = Object.keys(productionVenueScale);
  const cost = el("strong");
  function estimate() {
    const capacity = venues[plan.venue][1];
    const gate = Math.round(
      ((capacity * plan.projection) / 100) *
        originalTicketYield("STANDARD", 50),
    );
    const value = eventProductionBudget(
      tiers[plan.tier],
      "MAJOR",
      0,
      gate,
      0,
      PRODUCTION_LEVELS[plan.p],
      capacity,
    );
    cost.textContent = formatDollars(value);
  }
  estimate();
  function update() {
    remember("plan", plan);
    title.textContent = plan.event;
    estimate();
    refresh();
  }
  const form = el(
    "section",
    "ppw-planner-form",
    el("h2", "", "Venue & production"),
    field("Show name", input),
    field(
      "Venue",
      select(
        venues.map(
          ([venue, seats]) => venue + " · " + seats.toLocaleString("en-GB"),
        ),
        plan.venue,
        (i) => {
          plan.venue = i;
          update();
        },
      ),
    ),
    field("Show production", production),
    field(
      "Projected attendance · example",
      select(
        [0, 10, 25, 50, 75, 100].map((v) => v + "%"),
        [0, 10, 25, 50, 75, 100].indexOf(plan.projection),
        (i) => {
          plan.projection = [0, 10, 25, 50, 75, 100][i];
          update();
        },
      ),
    ),
    field(
      "Promotion tier · example",
      select(
        tiers.map((t) => t[0] + t.slice(1).toLowerCase()),
        plan.tier,
        (i) => {
          plan.tier = i;
          update();
        },
      ),
    ),
    el("div", "between estimate", el("span", "", "Production estimate"), cost),
    el(
      "details",
      "hint",
      el("summary", "", "Major show assumptions"),
      el(
        "p",
        "",
        "PPW standard tickets, spending index 50, no hire fee or commercial support. Before staff and surcharges. This preview shows all venues without checking eligibility.",
      ),
    ),
    el(
      "p",
      "hint",
      "Preview only. The completed shows in Ringside use their own recorded venues and gates. Lean production keeps the canvas plain.",
    ),
    el(
      "div",
      "actions",
      link("House style", "#house"),
      link("Tape Library", "#tapes", "primary"),
    ),
  );
  root.append(
    el("span", "ppw-business-kicker", "EVENT PLANNER   /   " + saved.name),
    title,
    el("div", "split", el("div", "monitor", preview), form),
  );
  refresh();
}
function route() {
  const [page, mode] = (location.hash.slice(1) || "watch").split("-");
  const root = el("div", "showroot");
  game.replaceChildren(root);
  document
    .querySelectorAll("nav a")
    .forEach((a) =>
      a.setAttribute(
        "aria-current",
        a.hash === "#" + (["weekly", "watch"].includes(page) ? "watch" : page)
          ? "page"
          : "false",
      ),
    );
  window.scrollTo(0, 0);
  if (page === "house" || page === "book") {
    root.className = "management" + (page === "book" ? " ppw-planner" : "");
    return page === "house" ? house(root) : book(root);
  }
  if (page === "reactions") return guide(root);
  if (page === "tapes") return library(root, saved);
  watch(root, page === "weekly", saved, mode).catch((e) => {
    console.error(e);
    root.replaceChildren(button("Reload show", route));
  });
}
window.onhashchange = route;
route();
