import { trophyArtwork } from "./released-presentation.js";

// A representative management session. All state is local to this fixture;
// the simulated snapshot controls explicitly advance its published evidence.
const session = {
  week: 12,
  contract: "draft",
  challenge: "INVITED",
  claim: false,
  booking: "In-ring promo",
  shown: new Set(),
};
const deal = {
  talent: "Alex Windsor",
  id: "person-0486",
  term: "52 weeks",
  pay: "$2,400 weekly",
  promotion: "Crown Wrestling",
};
const routes = [
  ["home", "Home"],
  ["book", "Book"],
  ["roster", "Roster"],
  ["world", "World"],
  ["more", "More"],
];
const pages = {
  home: ["Crown Wrestling", "Promotion home"],
  book: ["Booking", "Production board"],
  roster: ["Roster", "Talent directory"],
  world: ["World", "Industry news and rivalries"],
  more: ["Management", "Promotion workspaces"],
  contracts: ["Contract Desk", "Roster / Contracts"],
  trophies: ["Trophy Room", "Rewards / Achievements"],
  wallet: ["KP Wallet", "Rewards / Kayfabe Points"],
  wire: ["PPW Wire", "World / Official News"],
  challenge: ["Ratings Challenges", "Business / Ratings War"],
  business: ["Business", "Broadcast performance"],
};
const parents = {
  contracts: "roster",
  wire: "world",
  challenge: "more",
  trophies: "more",
  wallet: "more",
  business: "more",
};
const weeks = [
  { week: 11, attendance: 5210, rating: 1.4, crowd: 79, gate: 156300 },
  { week: 12, attendance: 6100, rating: 1.6, crowd: 86, gate: 183000 },
];
const motionTitles = {
  signing: "Signing confirmed",
  trophy: "Achievement unlocked",
  challenge: "Ratings challenge",
  lock: "World Lock complete",
};

export function mountMotion(ui, { watchTitle }) {
  const { $, main, paint, art, photo, fmt, kicker, mutedMotion } = ui;
  let page = "home";
  let editorial = false;
  let rosterFilter = "";
  let statsWeek = session.week === 13 ? 1 : 0;
  let deskTab =
    session.contract === "draft"
      ? "terms"
      : session.contract === "pending"
        ? "offers"
        : "signed";
  const command = (id, label, cls = "") =>
    `<button data-command="${id}" class="${cls}">${label}</button>`;
  const link = (to, label) => command("route:" + to, label, "workspace-link");
  const reference = (label, value) =>
    `<div><dt>${label}</dt><dd>${value}</dd></div>`;
  const ledger = (...lines) => `<dl class="ledger">${lines.join("")}</dl>`;
  const status = (text) =>
    `<p class="workspace-status" role="status">${text}</p>`;
  const views = {
    home: () => `<div class="workspace-feature home-feature">${art("home-arena.webp")}<div>${kicker("Year 1 · Week " + session.week)}<h2>${session.week === 12 ? "Your week at a glance" : "Week 13 is open"}</h2></div></div>
      <div class="workspace-pane"><h3>${session.week === 12 ? "Week 12 · Ready for results" : "Week 12 · Certified"}</h3>
       ${session.week === 12 ? "<p>View the next published weekly snapshot to see the completed update.</p>" : "<p>The last show is certified. Your next booking week is available.</p>"}
       ${session.week === 12 ? command("snapshot", "Load published Week 13", "primary") : link("business", "View weekly performance")}
       ${link("contracts", "Contract Desk")}${link("trophies", "Trophy Room")}
      </div>`,
    book: () => `<div class="workspace-pane"><h2>Week ${session.week} card</h2>
      <label for="booking-note">Opening segment</label>
      <select id="booking-note"><option>In-ring promo</option><option>Singles match</option><option>Backstage interview</option></select>
      <p class="subtle">Current card · Local draft</p>${command("title", "Watch a certified title result ›", "workspace-link")}</div>`,
    roster:
      () => `<div class="workspace-pane"><label for="roster-filter">Filter talent</label><input id="roster-filter" type="search" placeholder="Search roster">
      <div id="roster-rows">${rosterRows()}</div>${link("contracts", "Contract Desk")}</div>`,
    world: () =>
      `<div class="workspace-pane"><h2>Industry desk</h2>${link("wire", "PPW Wire")}</div>`,
    more: () =>
      `<div class="workspace-pane"><h2>Promotion tools</h2>${link("business", "Business")}${link("trophies", "Trophy Room")}${link("wallet", "KP Wallet")}${link("contracts", "Contract Desk")}</div>`,
    contracts:
      () => `<div class="workspace-tabs" aria-label="Contract Desk sections">
      ${command("terms", "Negotiation", deskTab === "terms" ? "selected" : "")}${command("offers", "Offers", deskTab === "offers" ? "selected" : "")}${command("signed", "Roster", deskTab === "signed" ? "selected" : "")}</div>
      <div class="workspace-pane"><div class="lineup">${photo(deal.id)}<div>${kicker("Talent negotiations")}<h2>${deal.talent}</h2></div></div>
      ${ledger(reference("Promotion", deal.promotion), reference("Contract term", deal.term), reference("Guarantee", deal.pay))}
      ${contractPanel()}</div>`,
    trophies:
      () => `<div class="trophy-feature">${trophyArtwork}<div>${kicker("Certified career record")}<h2>The Regular</h2><p>Silver · Promoter Career</p></div></div>
       <div class="workspace-pane"><h3>${session.week === 13 ? "Earned · 10 certified shows" : "In progress · 9 of 10 certified shows"}</h3>
       <progress value="${session.week === 13 ? 10 : 9}" max="10" aria-label="Certified shows"></progress>
       ${session.week === 12 ? command("snapshot", "Load published Week 13", "primary") : ""}
       ${link("wallet", "Open KP Wallet")}</div>`,
    wallet: () => `<div class="workspace-pane"><h2>Kayfabe Points</h2>
      ${status(session.claim ? "150 KP claimed" : session.week === 13 ? "150 KP ready to claim" : "Week 12 rewards pending certification")}
      ${ledger(reference("Certified weekly show", "100 KP"), reference("Booker’s Challenge · Talk is money", "50 KP"))}
      ${session.week === 13 && !session.claim ? command("claim", "Claim 150 KP", "primary") : ""}
      ${link("trophies", "Trophy Room")}</div>`,
    wire: () => `<div class="workspace-tabs"><span class="selected">Official News</span><span>Industry</span></div>
      <div class="wire-feature">${art("wire.webp")}<article class="workspace-pane">${editorial ? photo("person-0158", "wire-wrestler") : ""}${kicker(editorial ? "Title change · Confirmed" : "Weekly editorial")}
      ${editorial ? `<div class="headline-reveal"><span class="breaking-tag">Breaking</span><h2>Gabe Kidd takes the Crown World Championship</h2></div><p>Kidd pinned Taichi in Crown Wrestling’s Week 12 main event. The championship changed hands.</p>` : "<h2>Crown looks ahead to Week 13</h2><p>The promotion’s next television card is taking shape.</p>"}
      ${editorial ? command("wire-back", "Back to editorial") : command("breaking", "Open confirmed Wire bulletin", "primary")}
      </article></div>`,
    challenge:
      () => `<div class="workspace-pane"><div class="challenge-brand"><span class="frontier-mark" aria-label="Frontier Wrestling">FW</span><b>vs</b>${art("crown-wrestling-emblem.svg", "Crown Wrestling")}</div>
       <h2>Frontier vs Crown</h2>${status({ INVITED: "Awaiting acceptance", ACTIVE: "In progress", DECLINED: "Declined" }[session.challenge])}
       <p>Average certified TV rating · Year 1, Weeks 15–18.</p>
       <p>Each promotion needs two completed, certified regular TV episodes. Equal averages are a tie.</p>
       ${session.challenge === "INVITED" ? `<div class="inline-actions">${command("accept", "Accept challenge", "primary")}${command("decline", "Decline challenge")}</div>` : ""}
       </div>`,
    business: () => {
      const current = weeks[statsWeek];
      const past = weeks[0];
      const values = [
        ["Attendance", "attendance", 7500, fmt],
        ["TV rating", "rating", 2, (n) => n.toFixed(2)],
        ["Crowd / 100", "crowd", 100, fmt],
        ["Ticket gate", "gate", 225000, (n) => "$" + fmt(n)],
      ];
      return `<div class="workspace-tabs" aria-label="Certified week">
       ${weeks.map((w, i) => command("week:" + i, "Week " + w.week, statsWeek === i ? "selected" : "")).join("")}</div>
       <div class="workspace-pane business"><div class="section-heading"><h2>Weekly performance</h2><span>Week ${current.week}</span></div>
       ${statsWeek ? '<div class="stat-key"><span>Week 11</span><span>Week 12</span></div>' : ""}
       ${values.map(([label, key, scale, number]) => `<div class="metric"><div class="row"><b>${label}</b><strong class="stat-number">${number(current[key])}</strong></div>${statsWeek ? `<i aria-hidden="true" style="width:${(past[key] / scale) * 100}%"></i>` : ""}<i aria-hidden="true" class="latest-stat" style="width:${(current[key] / scale) * 100}%"></i></div>`).join("")}
       ${link("challenge", "Ratings Challenges")}</div>`;
    },
  };

  function rosterRows() {
    const people = [
      ["person-0158", "Gabe Kidd"],
      ["person-0044", "Ivar"],
    ];
    if (session.contract === "signed") people.unshift([deal.id, deal.talent]);
    return (
      people
        .filter(([, name]) =>
          name.toLowerCase().includes(rosterFilter.toLowerCase()),
        )
        .map(
          ([id, name]) =>
            `<div class="lineup">${photo(id)}<b>${name}</b></div>`,
        )
        .join("") || "<p>No matching talent.</p>"
    );
  }
  function contractPanel() {
    if (deskTab === "signed")
      return status(
        session.contract === "signed"
          ? "Signed · Active contract"
          : "No active contract for this offer.",
      );
    if (deskTab === "offers")
      return session.contract === "pending"
        ? status("Awaiting decision · Offer submitted") +
            command("outcome", "View settled negotiation", "primary")
        : status(
            session.contract === "signed"
              ? "Offer resolved · Signed"
              : "No outstanding offer.",
          );
    return session.contract === "draft"
      ? command("offer", "Submit offer", "primary")
      : status("Terms submitted for settlement.");
  }

  function render({ focus = true, transition = false, stay = "" } = {}) {
    const [title, sub] = pages[page];
    const y = window.scrollY;
    paint(
      `<section class="management">
      <header class="section-mast management-head">${art("crown-wrestling-emblem.svg", "Crown Wrestling")}<div>${kicker(sub)}<h1>${title}</h1></div><span>Fixture</span></header>
      <nav class="management-nav" aria-label="Promotion management">${routes.map(([route, label]) => `<button data-command="route:${route}" aria-current="${(parents[page] ?? page) === route ? "page" : "false"}">${label}</button>`).join("")}</nav>
      <div class="workspace-view">${views[page]()}</div></section>`,
      focus,
    );
    main
      .querySelectorAll(".workspace-tabs button")
      .forEach((button) =>
        button.setAttribute(
          "aria-pressed",
          String(button.classList.contains("selected")),
        ),
      );
    main
      .querySelectorAll("[data-command]")
      .forEach(
        (button) => (button.onclick = () => execute(button.dataset.command)),
      );
    const booking = $("#booking-note");
    if (booking) {
      booking.value = session.booking;
      booking.onchange = () => {
        session.booking = booking.value;
      };
    }
    const field = $("#roster-filter");
    if (field) {
      field.value = rosterFilter;
      field.oninput = () => {
        rosterFilter = field.value;
        $("#roster-rows").innerHTML = rosterRows();
      };
    }
    if (transition && !mutedMotion.matches)
      $(".workspace-view").animate([{ opacity: 0.72 }, { opacity: 1 }], {
        duration: 125,
      });
    if (!focus) {
      window.scrollTo(0, y);
      if (stay)
        main
          .querySelector(`[data-command="${stay}"]`)
          ?.focus({ preventScroll: true });
    }
  }

  function announce(kind, body) {
    if (session.shown.has(kind)) return;
    session.shown.add(kind);
    const origin = document.activeElement;
    const dialog = document.createElement("dialog");
    dialog.className = "motion-announcement";
    dialog.setAttribute("aria-labelledby", "motion-title");
    dialog.innerHTML = `<div class="announcement-inner"><h2 id="motion-title">${motionTitles[kind]}</h2>${body}
      <button class="primary wide" autofocus>Continue</button></div>`;
    main.append(dialog);
    dialog.querySelector("button").onclick = () => dialog.close();
    dialog.onclose = () => {
      dialog.remove();
      const target =
        origin?.matches("button") && origin.isConnected ? origin : main;
      target.focus({ preventScroll: true });
    };
    dialog.showModal();
  }
  function showUnlock() {
    announce(
      "trophy",
      `<div class="award-art">${trophyArtwork}</div><b>The Regular · 10 certified shows</b><p>Week 12 rewards available in KP Wallet · 100 KP for the certified week and 50 KP for the Booker’s Challenge.</p>`,
    );
  }
  function execute(code) {
    const [type, value] = code.split(":");
    if (type === "route") {
      page = value;
      render({ transition: true });
      if (page === "challenge" && session.challenge === "INVITED")
        announce(
          "challenge",
          `<div class="lineup">${art("jack-mercer-portrait.webp", "Jack Mercer")}<div><span class="frontier-mark">FW</span><b class="promoter-name">Jack Mercer · Frontier Wrestling</b></div></div><p>Frontier invites Crown to a certified TV ratings challenge over Weeks 15–18.</p>`,
        );
      if (page === "trophies" && session.week === 13) showUnlock();
      return;
    }
    if (type === "terms" || type === "offers" || type === "signed")
      deskTab = type;
    if (type === "offer") {
      session.contract = "pending";
      deskTab = "offers";
    }
    if (type === "outcome") {
      if (session.contract !== "pending") return;
      session.contract = "signed";
      deskTab = "signed";
      render({ focus: false, stay: "signed" });
      return announce(
        "signing",
        `<div class="lineup">${photo(deal.id)}<div>${kicker(deal.promotion)}<b>${deal.talent}</b></div>${art("crown-wrestling-emblem.svg", "Crown Wrestling", "challenger-mark")}</div>
        ${ledger(reference("Term", deal.term), reference("Guarantee", deal.pay))}`,
      );
    }
    if (type === "snapshot") {
      if (session.week === 13) return;
      session.week = 13;
      statsWeek = 1;
      render({ focus: false });
      if (page === "trophies") return showUnlock();
      return announce(
        "lock",
        `<div>${kicker("Crown Wrestling · Year 1")}<b>Week 12 → Week 13</b></div><p>Last show certified · 86 crowd response · 6,100 in attendance. The next booking week is available.</p>`,
      );
    }
    if (type === "claim") session.claim = true;
    if (type === "breaking") editorial = true;
    if (type === "wire-back") editorial = false;
    if (type === "accept" || type === "decline") {
      if (session.challenge !== "INVITED") return;
      session.challenge = type === "accept" ? "ACTIVE" : "DECLINED";
    }
    const oldStatsWeek = statsWeek;
    const oldBars =
      type === "week"
        ? [...main.querySelectorAll(".latest-stat")].map((bar) =>
            parseFloat(bar.style.width),
          )
        : [];
    if (type === "week") statsWeek = Number(value);
    if (type === "title") return watchTitle();
    render({ focus: false, stay: code });
    if (
      !mutedMotion.matches &&
      type === "breaking" &&
      !session.shown.has("wire")
    ) {
      session.shown.add("wire");
      $(".headline-reveal").animate(
        [{ clipPath: "inset(0 100% 0 0)" }, { clipPath: "inset(0)" }],
        { duration: 240, easing: "ease-out" },
      );
    }
    if (!mutedMotion.matches && type === "week" && oldStatsWeek !== statsWeek) {
      main.querySelectorAll(".latest-stat").forEach((bar, i) => {
        const width = parseFloat(bar.style.width);
        bar.animate(
          [
            { transform: `scaleX(${oldBars[i] / width})` },
            { transform: "scaleX(1)" },
          ],
          { duration: 230, easing: "ease-out" },
        );
      });
      main.querySelectorAll(".stat-number").forEach((number) =>
        number.animate(
          [
            { opacity: 0.72, transform: "translateY(2px)" },
            { opacity: 1, transform: "translateY(0)" },
          ],
          { duration: 170, easing: "ease-out" },
        ),
      );
    }
  }
  render();
}
