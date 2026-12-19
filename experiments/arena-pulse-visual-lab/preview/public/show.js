const $ = (id) => document.getElementById(id);
const main = document.querySelector("main");
const plate = $("plate"),
  source = document.querySelector("source");

const film = document.querySelector("video");
const portrait = matchMedia("(max-aspect-ratio: 1/1)").matches;
if (!portrait) source.srcset = source.nextElementSibling.srcset;
source.removeAttribute("media");
source.nextElementSibling.remove();
const shots = [
  ["House", "Arena wide"],
  ["Main", "Center stage"],
  ["Hard", "Hard camera"],
  ["Floor", "Ringside"],
  ["Walkout", "The walkout"],
  ["Detail", "Turnbuckle"],
  ["Grid", "High angle"],
];
if (portrait) [shots[0], shots[1]] = [shots[1], shots[0]];
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
let index = 0,
  studio = false,
  lens,
  paint,
  changeTimer;
const current = () => main.classList.contains("clean");
function status(message = "") {
  $("status").hidden = !message;
  $("status").textContent = message;
}
function metrics() {
  const item = performance.getEntriesByName(plate.currentSrc).at(-1);
  if (item)
    $("metrics").textContent =
      (item.encodedBodySize
        ? Math.round(item.encodedBodySize / 1024) + " KiB · "
        : "") +
      Math.round(item.duration) +
      " ms";
}
plate.onload = metrics;
if (plate.complete) metrics();
plate.onerror = () => {
  if (source.srcset) {
    source.removeAttribute("srcset");
    status("Camera unavailable. Showing the opening frame.");
  }
};
const num = (n) => String(n + 1).padStart(2, "0");
function select(n) {
  if (studio) return;
  status();
  index = (n + shots.length) % shots.length;
  const [key, name] = shots[index];
  const w = key === "House" || key === "Main" ? 1920 : 1600;
  if (n !== 0 || source.srcset.indexOf(key) < 0)
    source.srcset =
      "media/" + key + "-s.webp 960w, media/" + key + ".webp " + w + "w";
  main.dataset.view = key;
  plate.alt = name + " at the Meridian arena";
  $("cam").textContent = "CAM " + num(index);
  document.querySelector("h1").textContent = name;
  [...$("strip").children].forEach((b, i) =>
    b.setAttribute("aria-current", String(i === index)),
  );
  const b = $("strip").children[index];
  if (b)
    $("strip").scrollTo({
      left:
        b.offsetLeft -
        $("strip").offsetLeft -
        ($("strip").offsetWidth - b.offsetWidth) / 2,
      behavior: reduced.matches ? "instant" : "smooth",
    });
}
shots.forEach(([key, name], i) => {
  const b = document.createElement("button");
  b.className = "shot";
  b.title = name;
  b.setAttribute("aria-label", name);
  b.innerHTML =
    '<img src="media/' +
    key +
    '-t.webp" alt="" fetchpriority="low"><span>' +
    num(i) +
    "</span>";
  b.onclick = () => select(i);
  $("strip").append(b);
});
select(0);
$("prev").onclick = () => select(index - 1);
$("next").onclick = () => select(index + 1);
let start;
$("stage").onpointerdown = (e) => {
  start = [e.clientX, e.clientY];
};
$("stage").onpointerup = (e) => {
  if (!start || studio) return;
  const dx = e.clientX - start[0],
    dy = e.clientY - start[1];
  if (Math.abs(dx) > 45 && Math.abs(dy) < Math.abs(dx))
    select(index - Math.sign(dx));
  else if (current()) toggleFrame();
  start = null;
};
function toggleFrame() {
  main.classList.toggle("clean");
  $("full")
    .querySelector("use")
    .setAttribute("href", current() ? "#exit" : "#expand");
  $("full").setAttribute(
    "aria-label",
    current() ? "Show controls" : "View full frame",
  );
}
$("full").onclick = toggleFrame;
document.onkeydown = (e) => {
  if (document.querySelector("dialog[open]")) return;
  if (e.key === "Escape") {
    if (current()) toggleFrame();
    else if (studio) closeStudio();
  }
  if (studio) return;
  if (e.key === "ArrowLeft") select(index - 1);
  if (e.key === "ArrowRight") select(index + 1);
};
$("info").onclick = () => $("spec").showModal();
document
  .querySelectorAll("[data-dismiss]")
  .forEach((b) => (b.onclick = () => b.closest("dialog").close()));
$("watch").onclick = () => {
  film.poster = "media/opening.jpg";
  $("cinema").showModal();
  $("failure").hidden = true;
  if (!film.getAttribute("src")) film.src = "media/intro.mp4";
  film.currentTime = 0;
  film.play().catch((e) => {
    if (e.name !== "AbortError") $("failure").hidden = false;
  });
};
$("closeFilm").onclick = () => {
  film.pause();
  $("cinema").close();
};
$("cinema").onclose = () => film.pause();
film.onended = () => $("cinema").close();
film.onerror = () => {
  $("failure").hidden = false;
};
const defaults = [
  ["Coronation", "gold"],
  ["World Collision", "blue"],
  ["Ignition", "red"],
  ["Opening Night", "violet"],
];
function preset() {
  const [event, tint] = defaults[$("org").selectedIndex];
  $("customOrg").hidden = $("org").selectedIndex !== 3;
  $("event").value = event;
  $("tone").value = tint;
  repaint();
}
function repaint() {
  if (!paint || !studio) return;
  const i = $("org").selectedIndex;
  paint(
    i === 3 ? $("name").value.trim() || "My promotion" : $("org").value,
    $("event").value.trim() || defaults[i][0],
    $("tone").value,
    i,
  );
  if (lens) lens.update();
}
$("org").onchange = preset;
$("tone").onchange = repaint;
$("name").oninput = $("event").oninput = () => {
  clearTimeout(changeTimer);
  changeTimer = setTimeout(repaint, 120);
};
preset();
function stopLens() {
  if (lens) lens.stop();
  $("gl").hidden = true;
  $("custom").hidden = !studio || !paint;
  $("live").setAttribute("aria-pressed", "false");
  $("hint").textContent =
    "Changes appear on the center stage camera. The intro keeps its original PPW graphics.";
}
$("live").onclick = async () => {
  if (!$("gl").hidden) {
    stopLens();
    return;
  }
  $("live").disabled = true;
  try {
    if (!lens)
      lens = await (
        await import("./lens.js")
      ).createLens(
        $("gl"),
        $("custom"),
        (fps) => {
          $("rate").textContent = fps + " fps at " + $("gl").width + " px";
          if (fps < 12)
            $("hint").textContent =
              "Low frame rate. Lighting paused. Drag to move the camera.";
        },
        () => {
          stopLens();
          $("hint").textContent =
            "Graphics paused. The still camera is available.";
        },
      );
    if (!studio) return;
    $("live").setAttribute("aria-pressed", "true");
    $("custom").hidden = true;
    $("gl").hidden = false;
    $("hint").textContent =
      "Drag across the arena to move the lens. This view has a limited range.";
    lens.start(reduced.matches);
  } catch (e) {
    stopLens();
    $("hint").textContent =
      "Live lens is unavailable on this device. Branding still works.";
  } finally {
    $("live").disabled = false;
  }
};
function closeStudio() {
  studio = false;
  stopLens();
  main.classList.remove("studio");
  $("controls").hidden = true;
  $("brand").setAttribute("aria-label", "Brand studio");
  $("brand").querySelector("span").textContent = "Brand studio";
  $("brand").focus();
  status();
}
$("brand").onclick = async () => {
  if (studio) {
    closeStudio();
    return;
  }
  studio = true;
  main.classList.add("studio");
  $("controls").hidden = false;
  $("brand").setAttribute("aria-label", "Done");
  $("brand").querySelector("span").textContent = "Done";
  $("live").disabled = true;
  status("Preparing the stage…");
  try {
    if (!paint)
      paint = await (await import("./studio.js")).createStudio($("custom"));
    if (!studio) return;
    repaint();
    $("custom").hidden = false;
    status();
    $("live").disabled = false;
  } catch (e) {
    closeStudio();
    status("Branding could not load. Try again when connected.");
  }
};
$("done").onclick = closeStudio;
