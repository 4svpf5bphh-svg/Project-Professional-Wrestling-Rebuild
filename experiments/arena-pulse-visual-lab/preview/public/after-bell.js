// The laboratory receives the same show view as the director. The brief and feed
// are local examples of the existing Right Hand and Hot Tag projections.
const brief = {
  copy: "Oba earned the belt. Now give the chase a reason to continue. Akira and Titán gave you a pairing worth testing again. Check Allie’s recovery before you promise the next card.",
  items: [
    [
      "Creative opportunity",
      "Give the title chase a second chapter",
      "Oba and Ivar closed with the strongest crowd response. Decide what each man wants next.",
      "Develop programme",
      "programmes",
      6,
    ],
    [
      "Match chemistry",
      "Keep the tag pairing in the mix",
      "Akira and Titán’s timing with Gallows and Tito gave the match a clear turning point.",
      "Review the next card",
      "planner",
      2,
    ],
    [
      "Medical",
      "Check Allie’s availability",
      "A knee strain was recorded. The estimated recovery is two weeks.",
      "View dossier",
      "dossier",
      4,
    ],
  ],
};
const feed = [
  {
    displayName: "Oba Femi",
    handle: "@ObaFemi",
    personId: "person-0074",
    slotId: "ignition-7",
    text: "I told him exactly where to find me. He knows where the belt is now, too.",
    likes: 1041,
    replies: 92,
    reposts: 204,
  },
  {
    displayName: "The Hard Cam",
    handle: "@TheHardCam",
    slotId: "ignition-3",
    text: "Rewatch the blind tag. Tito never saw Titán coming.",
    likes: 328,
    replies: 28,
    reposts: 44,
  },
];

export function mountAfterBell(show, ui, navigation) {
  const {
    $,
    main,
    paint,
    art,
    photo,
    fmt,
    kicker,
    btn,
    human,
    matchRating,
    crowdBand,
  } = ui;
  const { economics, audience, arenaSnapshot, staffReport, gorillaLog } = show;
  let pressAnswered = show.pressProgress?.answered ?? 0;
  const roster = show.entries.flatMap((entry) => entry.fallout?.injuries ?? []);
  const dollars = (n) =>
    new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
      maximumFractionDigits: 0,
    }).format(BigInt(n));
  const metric = (label, value, note = "") =>
    `<div><dt>${label}</dt><dd>${value}</dd>${note ? `<small>${note}</small>` : ""}</div>`;
  const row = (label, value) => `<div><dt>${label}</dt><dd>${value}</dd></div>`;
  const disclosure = (id, title, body) =>
    `<details class="analysis-fold" id="${id}"><summary>${title}</summary><div class="fold-body">${body}</div></details>`;
  const action = (destination, label, index) =>
    `<button class="v3-action" data-destination="${destination}" data-index="${index}">${label} <span aria-hidden="true">›</span></button>`;
  const matchOrder = show.entries
    .filter((e) => e.type === "MATCH")
    .sort((a, b) => matchRating(b) - matchRating(a));
  const crowdOrder = [...show.entries].sort(
    (a, b) => b.crowdResponse - a.crowdResponse,
  );
  const titleChanges = matchOrder.filter(
    (entry) => entry.fallout?.title?.changed,
  );
  const attendance = fmt(economics.attendance);
  const capacity = fmt(arenaSnapshot.capacity);
  const occupancy = Math.round(
    (economics.attendance / arenaSnapshot.capacity) * 100,
  );
  const broadcast =
    audience.format === "TV"
      ? metric("TV rating", audience.householdRating.toFixed(2)) +
        metric("Estimated viewers", fmt(audience.estimatedViewers))
      : metric("Estimated PPV buys", fmt(audience.ppvBuys));
  const costs = [
    ["Ticket gate", economics.gateRevenue],
    ["PPV distribution", economics.ppvRevenue],
    ["Merchandise sales", economics.merchandiseGross],
    ["Venue", economics.venueCost],
    ["Production", economics.productionCost],
    ["Travel", economics.travelCost],
    ["Appearance fees", economics.appearanceFees],
    ["Merchandise fulfilment", economics.merchandiseCost],
    ["Total event cost", economics.totalCost],
    ["Event profit / loss", economics.netResult],
  ].filter(([, value]) => value != null);
  const delivery = economics.programmeDelivery;
  const label = (e) => crowdBand(e.crowdResponse, e.audienceReaction?.reason);
  const points = show.entries.map((e, i) => [
    30 + (i * 540) / Math.max(1, show.entries.length - 1),
    134 - e.crowdResponse * 1.1,
  ]);
  const crowd = `<div class="flow-graph" role="img" aria-label="Crowd response by segment. Scores and recorded moments below.">
   <svg viewBox="0 0 600 154" aria-hidden="true">
    ${[24, 79, 134].map((y, i) => `<text x="2" y="${y + 4}">${100 - i * 50}</text><path class="flow-grid" d="M30 ${y}H570"/>`).join("")}
    <polyline class="flow-area" points="30,134 ${points.map((p) => p.join(",")).join(" ")} 570,134"/>
    <polyline class="flow-line" points="${points.map((p) => p.join(",")).join(" ")}"/>
    ${points.map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="5" style="--dot:${label(show.entries[i]).tint}"/>`).join("")}</svg></div>
   <ol class="analysis-list flow-list">${show.entries.map((e, i) => `<li><button data-moment="${i}" aria-label="See moment ${i + 1}, ${e.headline}"><span class="flow-slot">${i + 1}</span><span><b>${e.headline}</b><small style="color:${label(e).tint}">${label(e).phrase}</small></span><strong>${e.crowdResponse}</strong><span aria-hidden="true">›</span></button></li>`).join("")}</ol>`;
  const crew = `<article><h3>${staffReport.reporter} · Road Agent</h3><b>${staffReport.headline}</b><p>${staffReport.praise}</p><p>${staffReport.concern}</p><p>${staffReport.recommendation}</p>${action("moment", "See recorded moment", 2)}</article>
    <article><h3>At the curtain</h3><b>${gorillaLog.staffName}</b>${gorillaLog.incidents.length ? gorillaLog.incidents.map((incident) => `<p>${incident.evidence} · ${incident.reason}</p>`).join("") : "<p>The crew kept the show on course. No production intervention was needed.</p>"}</article>`;
  const posts = `<div class="hot-strip"><h2 class="visually-hidden">Hot Tag</h2>${art("hot.webp")}</div>
    ${feed
      .map((p) => {
        const index = show.entries.findIndex((e) => e.slotId === p.slotId);
        return `<article class="social-post"><div class="post-author">${p.personId ? photo(p.personId) : '<span class="post-avatar" aria-hidden="true">HC</span>'}<div><b>${p.displayName}</b><small>${p.handle} · ${p.personId ? "Wrestler" : "Fan"}</small></div></div><p>${p.text}</p>
        <small>${fmt(p.likes)} likes · ${fmt(p.replies)} replies · ${fmt(p.reposts)} reposts</small><div class="inline-actions">${action("moment", "See moment", index)}${p.personId ? action("dossier", "View dossier", index) + action("programmes", "Develop programme", index) : ""}</div></article>`;
      })
      .join("")}`;
  const comparison = show.headToHead;
  const compareLine = (side) =>
    comparison.line
      .map((point, i) =>
        [
          30 + (i * 540) / Math.max(1, comparison.line.length - 1),
          134 - point[side] * 1.1,
        ].join(","),
      )
      .join(" ");
  const headToHead = comparison
    ? `<section class="analysis-block head-to-head"><h2>Head-to-Head Night</h2><p>${comparison.verdict}</p>
    <div class="flow-graph"><svg viewBox="0 0 600 154" role="img" aria-label="Running crowd average from the two certified broadcasts">
    <path class="flow-grid" d="M30 24H570 M30 79H570 M30 134H570"/>
    <polyline class="flow-line" points="${compareLine("own")}"/><polyline class="flow-line rival-line" points="${compareLine("rival")}"/></svg></div>
    <dl class="ledger">${row(comparison.own.promotionName + " · " + comparison.own.showName, comparison.own.rating.toFixed(2) + " TV")}${row(comparison.rival.promotionName + " · " + comparison.rival.showName, comparison.rival.rating.toFixed(2) + " TV")}</dl></section>`
    : "";
  const render = (restore) => {
    paint(`<section class="after">
      <header class="section-mast"><div>${kicker("PPW Management · " + show.showName)}<h1>After the Bell</h1><p>${arenaSnapshot.venueName} · Year ${show.year}, Week ${show.week}</p></div><span>${audience.format}</span></header>
      <section class="analysis-block numbers"><h2>The Night in Numbers</h2>
        <dl class="score-grid">${metric("Overall crowd rating", show.crowdResponse + " / 100")}${metric("Attendance", attendance, occupancy + "% of " + capacity)}${broadcast}${metric("Event P&L", dollars(economics.netResult))}${metric("Recorded injuries", roster.length, roster.map((i) => i.personName + " · " + i.weeksOut + " weeks out").join(", "))}</dl>
        ${disclosure(
          "score",
          "Segment ratings and event finances",
          `<h3>Segment ratings</h3><ol class="analysis-list rating-list">${show.entries.map((e, i) => `<li><button data-moment="${i}"><span>${e.headline}</span><strong>${matchRating(e).toFixed(2)} / 5</strong></button></li>`).join("")}</ol>
        <dl class="ledger">${row("Match of the night", matchOrder[0].headline)}${row("Lowest-rated match", matchOrder.at(-1).headline)}${row("Crowd peak", crowdOrder[0].headline)}${row("Quietest moment", crowdOrder.at(-1).headline)}${row("Title changes", titleChanges.map((e) => e.fallout.title.winnerName).join(", ") || "None")}</dl>
        ${titleChanges.length ? action("championships", "View championships", show.entries.indexOf(titleChanges[0])) : ""}<h3>Event finances</h3><dl class="ledger">${costs.map(([key, value]) => row(key, dollars(value))).join("")}</dl>
        <p>${fmt(economics.bookedDemand)} tickets in demand before weekly competition. ${attendance} of ${capacity} seats filled.</p>
        ${delivery ? `<p>Programme fulfilled · ${delivery.deliveredMinutes} of ${delivery.targetMinutes} minutes · ${delivery.satisfaction}/100 audience satisfaction. ${action("commercials", "Review commercials", 0)}</p>` : ""}
        <p>Appearance fees are included in event costs and already settled by World accounting. Weekly salaries and other business costs are separate.</p>${action("finances", "Review cash and commitments", 0)}`,
        )}
      </section>
      <section class="analysis-block right-hand">
        <div class="adviser">${art("right-hand-brick.webp", "Brick")}<div>${kicker("Your Right Hand")}<h2>Brick’s brief</h2><p>${brief.copy}</p></div></div>
        <div class="brief-actions">${brief.items.map(([kind, title, copy, label, destination, index]) => `<article>${kicker(kind)}<h3>${title}</h3><p>${copy}</p>${action(destination, label, index)}</article>`).join("")}</div>
      </section>
      <section class="analysis-block"><div class="section-heading"><h2>Crowd Flow</h2><span>Opening bell → Main event</span></div>${crowd}</section>
      ${headToHead}<section class="analysis-block more-analysis">
        ${disclosure("crew", "Crew and Gorilla notes", crew)}
        ${disclosure("wire", "Official Wire dispatch", `<h3>${show.shortform.news.headline}</h3><p>${show.shortform.news.summary}</p>`)}
        ${audience.format === "PPV" ? disclosure("press", "Meet the Press", `<p>Premium event media scrum · ${pressAnswered} answered</p>${action("press", "Open press room", 6)}`) : ""}
      </section>
      <section class="analysis-block social">${posts}</section>
      <section class="analysis-block share-strip">${btn("share-show", "Share show card")}<span id="share-status" role="status"></span></section>
      <div class="actions">${btn("final-bell", "‹ Final Bell")}${btn("continue-management", "Return to management ›", "primary")}</div>
    </section>`);
    $("#final-bell").onclick = navigation.summary;
    $("#continue-management").onclick = () => navigation.home(render);
    $("#share-show").onclick = () => void shareCard();
    const returnTo = (source) => {
      const disclosures = [...main.querySelectorAll("details[open]")].map(
        ({ id }) => id,
      );
      const y = window.scrollY;
      const candidates = [
        ...main.querySelectorAll("[data-moment],[data-destination]"),
      ];
      const index = candidates.indexOf(source);
      return () => render({ disclosures, y, index });
    };
    main
      .querySelectorAll("[data-moment]")
      .forEach(
        (control) =>
          (control.onclick = () =>
            navigation.moment(
              Number(control.dataset.moment),
              returnTo(control),
            )),
      );
    main.querySelectorAll("[data-destination]").forEach(
      (control) =>
        (control.onclick = () => {
          const back = returnTo(control);
          const index = Number(control.dataset.index);
          if (control.dataset.destination === "moment")
            return navigation.moment(index, back);
          destination(control.dataset.destination, index, back);
        }),
    );
    if (restore) {
      restore.disclosures.forEach((id) => ($("#" + id).open = true));
      main
        .querySelectorAll("[data-moment],[data-destination]")
        [restore.index]?.focus({ preventScroll: true });
      window.scrollTo(0, restore.y);
    }
  };
  async function shareCard() {
    const control = $("#share-show");
    const status = $("#share-status");
    control.disabled = true;
    try {
      const canvas = document.createElement("canvas");
      canvas.width = 960;
      canvas.height = 540;
      const ctx = canvas.getContext("2d");
      const background = new Image();
      background.src = "media/lab/released0.webp";
      await background.decode();
      ctx.drawImage(background, 0, 0, canvas.width, canvas.height);
      ctx.fillStyle = "#0b111ce0";
      ctx.fillRect(0, 276, canvas.width, 264);
      ctx.fillStyle = "#7ad8ff";
      ctx.font = "700 26px system-ui";
      ctx.fillText(show.promotionName + "    /    FINAL BELL", 48, 336);
      ctx.fillStyle = "#fff";
      ctx.font = "800 76px system-ui";
      ctx.fillText(show.showName, 48, 424, 864);
      ctx.font = "600 30px system-ui";
      ctx.fillText(
        show.crowdResponse +
          " / 100 crowd    ·    " +
          attendance +
          " attending",
        48,
        486,
        864,
      );
      const image = await new Promise((resolve) =>
        canvas.toBlob(resolve, "image/png"),
      );
      if (!image) throw new Error("Image unavailable");
      const file = new File([image], "ppw-ignition-show-card.png", {
        type: "image/png",
      });
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: show.showName });
        status.textContent = "Show card shared";
      } else {
        const url = URL.createObjectURL(file);
        const download = document.createElement("a");
        download.href = url;
        download.download = file.name;
        download.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        status.textContent = "Show card downloaded";
      }
    } catch (error) {
      if (error.name !== "AbortError")
        status.textContent = "Show card unavailable";
    } finally {
      control.disabled = false;
    }
  }
  function destination(key, index, back) {
    if (key === "press") return pressRoom(back);
    const entry = show.entries[index];
    const dossiers = {
      "ignition-5": ["person-0527", "Allie"],
      "ignition-7": ["person-0074", "Oba Femi"],
    };
    const [personId, name] = dossiers[entry.slotId] ?? dossiers["ignition-7"];
    const pages = {
      championships: [
        "Championships",
        entry.fallout?.title?.name ?? "Title lineage",
        "Current holder · " + entry.fallout?.title?.winnerName,
        "Previous holder · " + entry.fallout?.title?.priorHolderName,
      ],
      programmes: [
        "Programmes",
        "Oba Femi · Ivar",
        "Championship programme",
        "The certified title change is available as the latest chapter.",
      ],
      planner: [
        "Booking",
        "Week 13 card",
        "Next card · Draft",
        "Akira & Titán and Gallows & Tito are available to review from their prior match.",
      ],
      dossier: [
        "Roster dossier",
        name,
        "Wrestler profile",
        name === "Allie"
          ? "Last recorded medical result · Knee strain, estimated two weeks out."
          : "Last recorded result · Won the PPW World Championship.",
      ],
      finances: [
        "Business / Finances",
        "Event statement",
        show.showName,
        "Event profit / loss · " + dollars(economics.netResult),
      ],
      commercials: [
        "Business / Commercials",
        "Broadcast delivery",
        "Weekly TV",
        "Programme fulfilled · " +
          delivery?.deliveredMinutes +
          " of " +
          delivery?.targetMinutes +
          " minutes delivered.",
      ],
      press: [
        "Media scrum",
        "Meet the Press",
        "Premium event · " + show.showName,
        "The press is assembled for the post-show questions.",
      ],
    };
    const [area, title, sub, content] = pages[key];
    paint(`<article class="analysis-destination"><header class="section-mast"><div>${kicker(area)}<h1>${title}</h1><p>${sub}</p></div></header>
      <div class="analysis-block">${key === "dossier" ? photo(personId, "dossier-portrait") : ""}<p>${content}</p><p class="subtle">Local fixture · ${entry.headline}</p>
      ${btn("report-back", "‹ After the Bell")}</div></article>`);
    $("#report-back").onclick = back;
  }
  function pressRoom(back) {
    const question = "What comes next for the World Championship?";
    paint(`<article class="analysis-destination">
      <header class="section-mast"><div>${kicker("Media scrum · Premium event")}<h1>Meet the Press</h1></div></header>
      <section class="analysis-block"><h2>${question}</h2>
      <p>PPW Wire · Ignition</p><div class="inline-actions">${btn("press-answer", "The champion will speak next week", "primary")}${btn("press-dismiss", "Close the scrum")}</div>
      <p id="press-status" role="status"></p>${btn("press-back", "‹ After the Bell")}</section></article>`);
    function showAnswer() {
      $("#press-status").textContent = "Answer recorded in this fixture.";
      $("#press-answer").disabled = true;
    }
    if (pressAnswered) showAnswer();
    $("#press-answer").onclick = () => {
      pressAnswered += 1;
      showAnswer();
    };
    $("#press-dismiss").onclick = back;
    $("#press-back").onclick = back;
  }
  render();
}
