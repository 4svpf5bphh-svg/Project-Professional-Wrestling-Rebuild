import {
  certifiedBody,
  resultsHeader,
  matchPortraits,
  renderCertifiedEntry,
  finishLabel,
  resultsMasthead,
  publicSummaryStrip,
  renderPublicEntry,
} from "ppw-ui";
import {
  readRingsideProgress,
  writeRingsideProgress,
} from "../../../src/ui/ringside-progress.ts";
import { el, button, link, remember, read } from "./dom.mjs";
import { occupancy } from "./mapping.mjs";
import { paint, palettes } from "./paint.mjs";

const scope = { worldId: "arena-v5-laboratory", playerId: "review" };
const primary = (label, fn) => button(label, fn, "primary");
const label = (t) => el("span", "eyebrow", t);
const fmt = (n) => n.toLocaleString("en-GB");
function actions(...items) {
  return el("div", "actions", ...items);
}
function publicReport(root, show, ai) {
  root.className = "showroot ppw-results";
  root.append(
    link("‹ Tape Library", "#tapes"),
    resultsMasthead(show, true),
    el("h1", "", ai ? "AI promotion" : "Published human show"),
    el("p", "quiet", "The Grand Stage · Public results example"),
    publicSummaryStrip(show),
    ...show.entries.map(renderPublicEntry),
  );
}
function archive(root, show, stored) {
  root.append(
    label("Ringside  /  Results archive"),
    el("h1", "", "Tape Library"),
    el(
      "section",
      "tape",
      resultsMasthead(show),
      el("h2", "", show.showName),
      el("p", "quiet", stored.name + " · " + palettes[stored.color][0]),
      actions(
        link("Watch Show", "#watch", "primary"),
        link("Complete results", "#watch", "complete"),
      ),
    ),
    el("h2", "", "Published World results"),
    actions(link("Human promotion", "#public"), link("AI promotion", "#ai")),
    el("p", "quiet", "Public cards use only the published results fields."),
    actions(link("Original PPW report", "#original")),
  );
  root.querySelector(".complete").onclick = () => {
    writeRingsideProgress(scope, show.showId, {
      revealed: show.entries.length,
      full: true,
      introHandled: true,
    });
  };
}
function heading(e) {
  return (
    e.fallout?.title?.name ??
    {
      SINGLES: "Singles match",
      "2v2": "Tag team match",
      "3-WAY": "Three-way match",
    }[e.matchContext?.format] ??
    e.headline
  );
}
function metrics(e) {
  const rating = e.fallout?.ratingStars ?? e.segmentRatingStars;
  return el(
    "div",
    "score",
    el("strong", "", "★ " + rating.toFixed(2) + " / 5"),
    el("span", "", e.crowdResponse + " / 100 crowd"),
    el("span", "", (e.fallout?.actualMinutes ?? e.segmentMinutes) + " min"),
  );
}
function summary(show) {
  const title = show.entries.find((e) => e.fallout?.title?.changed)?.fallout
    .title;
  const area = el(
    "section",
    "summary",
    label("Final bell"),
    el("h2", "", "Show summary"),
    publicSummaryStrip(show),
  );
  if (title)
    area.append(
      el("p", "champ", "New champion · " + title.winnerName),
      el("p", "", title.name),
    );
  area.append(
    el(
      "p",
      "quiet",
      fmt(show.economics.attendance) + " in attendance · The Meridian",
    ),
  );
  return area;
}
export async function watch(root, page, identity, preview = false) {
  const published = ["ai", "public"].includes(page);
  const response = await fetch(published ? "public.json" : "show.json");
  if (!response.ok) throw Error("Result unavailable");
  const show = await response.json();
  if (published) return publicReport(root, show, page === "ai");
  const { entries, showId } = show,
    N = entries.length;
  const key = "edition:" + showId;
  const edition = preview ? identity : read(key, identity);
  if (page === "tapes") return archive(root, show, edition);
  if (page === "original") {
    root.className = "showroot ppw-results";
    root.append(
      link("‹ Tape Library", "#tapes"),
      resultsMasthead(show),
      el("h1", "", show.showName),
      ...entries.map((e) => renderCertifiedEntry(e, show)),
    );
    return;
  }
  if (!preview) remember(key, edition);
  const setup = {
    ...edition,
    event: show.showName,
    venue: 1,
    p: 2,
    f: occupancy(show.economics.attendance, 8000, 1),
  };
  root.className = "showroot ppw-results";
  root.style.setProperty("--tone", palettes[edition.color][1]);
  const progress = readRingsideProgress(scope, showId);
  let count = Math.min(progress.revealed, N),
    position = progress.full
      ? N
      : progress.introHandled
        ? Math.min(count, N - 1)
        : -1;
  let frame;
  function backdrop(container, a) {
    // A single shared native bitmap for all four bouts in the completed timeline.
    if (setup.f === null) return;
    const task =
      a === 0 ? (frame ??= paint({ ...setup, a })) : paint({ ...setup, a });
    task
      .then((canvas) => {
        if (!container.isConnected) return;
        if (a === 0) {
          const c = el("canvas");
          c.width = 800;
          c.height = 450;
          c.getContext("2d").drawImage(canvas, 0, 0, 800, 450);
          container.prepend(c);
        } else container.prepend(canvas);
      })
      .catch(() => {
        container.classList.add("no-art");
      });
  }
  function save(full = false) {
    writeRingsideProgress(scope, showId, {
      revealed: count,
      full,
      ...(position >= 0 ? { introHandled: true } : {}),
    });
  }
  function go(to) {
    position = to;
    if (to === N) count = N;
    save(position === N);
    draw();
    window.scrollTo(0, 0);
  }
  function segment(e, revealed, all = false) {
    const match = e.type === "MATCH";
    const item = el("article", "segment " + (match ? "bout" : "angle"));
    item.dataset.slot = e.slotId;
    const head = el("div", "bill");
    const place = e.matchContext?.isMainEvent
      ? "Main event"
      : e.type === "MATCH"
        ? "In the ring"
        : "On air";
    head.append(
      label(
        (all ? String(e.position + 1).padStart(2, "0") + "  /  " : "") +
          place +
          "   ·   " +
          setup.event,
      ),
      el("h2", "", heading(e)),
    );
    if (match) {
      // At billing time the lineup receives only the published sides.
      head.append(
        matchPortraits({
          type: "MATCH",
          matchContext: {
            sideParticipants: e.matchContext.sideParticipants,
            winnerNames: [],
          },
        }),
      );
      backdrop(head, 0);
    } else if (!revealed) {
      head.append(el("p", "", e.segmentContext.actorNames.join(" & ")));
    }
    item.append(head);
    if (revealed) extend(item, e);
    return item;
  }
  function extend(item, e) {
    const strip = el("div", "decision");
    if (e.type === "MATCH") {
      const competitors = item.querySelectorAll(".ppw-result-competitor");
      e.matchContext.sideParticipants.flat().forEach(({ name }, i) => {
        if (!e.matchContext.winnerNames.includes(name)) return;
        competitors[i].dataset.winner = "true";
        competitors[i]
          .querySelector(".ppw-result-photo")
          .append(el("small", "ppw-pulse-winner", "WINNER"));
      });
      const flag = e.fallout.title?.changed ? "New champion" : "Winner";
      strip.append(
        el("strong", "", flag + " · " + e.matchContext.winnerNames.join(" & ")),
        el("span", "", finishLabel(e)),
      );
      item.append(strip);
    }
    const story = certifiedBody(e, show);
    // Retain the certified narrative and bulletins. Put execution and crowd alongside duration.
    story.querySelector(".ppw-pulse-thermometer")?.remove();
    item.append(story, metrics(e));
  }
  function draw() {
    const bar = el(
      "div",
      "between reelbar",
      link("‹ Tape Library", "#tapes"),
      resultsMasthead(show),
    );
    if (position === -1 || position === N)
      root.replaceChildren(
        resultsHeader({
          openArchive: () => (location.hash = "tapes"),
          back: () => (location.hash = "studio"),
          backLabel: "Arena Studio",
        }),
        resultsMasthead(show),
      );
    else root.replaceChildren(bar);
    if (position === N) {
      root.append(
        summary(show),
        actions(
          button("Previous", () => go(N - 1)),
          primary("Replay", replay),
        ),
        el("h2", "fulltitle", "Full show"),
      );
      for (const entry of entries) root.append(segment(entry, true, true));
      root.append(
        actions(
          link("Original PPW report", "#original"),
          button("Back to top", () => window.scrollTo(0, 0)),
        ),
      );
      return;
    }
    if (position === -1) {
      const intro = el(
        "div",
        "intro",
        el(
          "div",
          "introtext",
          label(edition.name),
          el("h1", "", setup.event),
          el(
            "p",
            "",
            "The Meridian · " +
              fmt(show.economics.attendance) +
              " in attendance",
          ),
        ),
      );
      backdrop(intro, 2);
      root.append(
        intro,
        actions(
          primary("Start show", () => go(0)),
          button("Skip introduction", () => {
            count = 1;
            go(0);
          }),
        ),
      );
      if (edition.color !== identity.color || edition.name !== identity.name) {
        root.append(
          el(
            "p",
            "quiet",
            "Archived presentation · " +
              edition.name +
              " · " +
              palettes[edition.color][0],
          ),
          button("Preview current Studio identity", () => {
            root.replaceChildren();
            watch(root, "watch", identity, true);
          }),
        );
      }
      root.append(
        el(
          "p",
          "quiet note",
          "Original results and title names from the V3 show. The promotion identity is a local preview.",
        ),
      );
    } else {
      const e = entries[position],
        revealed = position < count;
      const step = el(
        "div",
        "between step",
        el("strong", "", edition.name),
        el("span", "", "Segment " + (position + 1) + " of " + N),
      );
      const article = segment(e, revealed);
      root.append(step, article);
      const back = button("Previous", () => go(position - 1));
      const advance = () =>
        primary(
          position === N - 1
            ? "Show summary"
            : position + 1 < count
              ? "Next"
              : "Reveal next segment",
          () => go(position + 1),
        );
      const next = revealed
        ? advance()
        : primary(
            e.type === "MATCH" ? "Reveal result" : "Reveal segment",
            () => {
              count = position + 1;
              save();
              article.querySelector(".bill>p")?.remove();
              extend(article, e);
              const button = advance();
              next.replaceWith(button);
              const story = article.querySelector(".ppw-ringside-slot");
              story.tabIndex = -1;
              story.focus({ preventScroll: true });
            },
          );
      root.append(actions(back, next));
    }
    root.append(
      actions(
        button("Complete results", () => go(N), "text"),
        ...(position >= 0 ? [button("Replay", replay, "text")] : []),
      ),
    );
  }
  function replay() {
    count = 0;
    go(-1);
  }
  draw();
}
