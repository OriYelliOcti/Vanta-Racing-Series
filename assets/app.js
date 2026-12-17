/* Shared helpers: data loading, shell, theme, scoring. No build step, no framework. */
const VRS = (() => {
  const cache = new Map();

  // Theme first: set before anything renders so the page never flashes.
  // Dark is the league's home look; a saved light choice is still respected.
  const THEME_KEY = "vrs-theme";
  function storedTheme() {
    try {
      return localStorage.getItem(THEME_KEY);
    } catch (e) {
      return null;
    }
  }
  function applyTheme(theme) {
    document.documentElement.dataset.theme = theme;
    const btn = document.getElementById("themeToggle");
    if (btn) {
      const next = theme === "light" ? "dark" : "light";
      btn.setAttribute("aria-label", `Switch to ${next} theme`);
      btn.setAttribute("title", `Switch to ${next} theme`);
    }
  }
  function initTheme() {
    const saved = storedTheme();
    applyTheme(saved === "light" || saved === "dark" ? saved : "dark");
  }
  function toggleTheme() {
    const next = document.documentElement.dataset.theme === "light" ? "dark" : "light";
    try {
      localStorage.setItem(THEME_KEY, next);
    } catch (e) {
      /* private mode: the toggle still works for this page */
    }
    applyTheme(next);
  }
  initTheme();

  async function json(path) {
    if (cache.has(path)) return cache.get(path);
    const res = await fetch(path, { cache: "no-store" });
    if (!res.ok) throw new Error(`${path} — HTTP ${res.status}`);
    const data = await res.json();
    cache.set(path, data);
    return data;
  }

  const esc = (value) =>
    String(value ?? "").replace(/[&<>"']/g, (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])
    );

  const NAV = [
    ["index.html", "Home"],
    ["grid.html", "Grid"],
    ["seats.html", "Seats"],
    ["races.html", "Race Centre"],
    ["fantasy.html", "Fantasy"],
    ["schedule.html", "Calendar"],
    ["news.html", "News"],
    ["rules.html", "Rules"],
  ];

  // The FIA desk is the extra door: not in the navigation, opened by this hash.
  if (
    location.hash.toLowerCase() === "#vrs-fia" &&
    !/stewards\.html$/.test(location.pathname)
  ) {
    location.replace("stewards.html#vrs-FIA");
  }

  const brandMarkup = (label) => `
    <span class="brand-mark"><img src="assets/vanta-mark.png?v=20261217" alt=""
      width="344" height="161"></span>
    <span class="brand-text" ${label ? `aria-hidden="true"` : ""}>
      <span class="brand-word">Vanta</span>
      <span class="brand-sub">Racing Series</span>
    </span>`;

  function shell(cfg, active) {
    const links = NAV.map(
      ([href, label]) =>
        `<a href="${href}" class="${href === active ? "on" : ""}"${
          href === active ? ' aria-current="page"' : ""
        }>${label}</a>`
    ).join("");
    const header = `<a class="skip-link" href="#main">Skip to content</a>
    <header class="top"><div class="topbar">
      <a class="brand" href="index.html" aria-label="Vanta Racing Series — home">
        ${brandMarkup(false)}
      </a>
      <nav class="nav" id="siteNav" aria-label="Main navigation">${links}</nav>
      <div class="header-tools">
        <button class="iconbtn themebtn" id="themeToggle" type="button" aria-label="Switch theme">
          <svg class="icon-sun" viewBox="0 0 24 24" fill="none" stroke="currentColor"
            stroke-width="1.8" stroke-linecap="round" aria-hidden="true">
            <circle cx="12" cy="12" r="4"></circle>
            <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"></path>
          </svg>
          <svg class="icon-moon" viewBox="0 0 24 24" fill="none" stroke="currentColor"
            stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M20.5 14.2A8.6 8.6 0 0 1 9.8 3.5 8.6 8.6 0 1 0 20.5 14.2Z"></path>
          </svg>
        </button>
        <button class="iconbtn menubtn" id="navToggle" type="button"
          aria-controls="siteNav" aria-expanded="false" aria-label="Open menu">
          <span></span><span></span><span></span>
        </button>
      </div>
    </div></header>`;
    document.body.insertAdjacentHTML("afterbegin", header);

    const toggle = document.getElementById("themeToggle");
    if (toggle) toggle.addEventListener("click", toggleTheme);
    applyTheme(document.documentElement.dataset.theme || "dark");

    const nav = document.getElementById("siteNav");
    const navToggle = document.getElementById("navToggle");
    const closeMenu = () => {
      if (!nav || !navToggle) return;
      nav.classList.remove("open");
      navToggle.classList.remove("open");
      navToggle.setAttribute("aria-expanded", "false");
      navToggle.setAttribute("aria-label", "Open menu");
    };
    if (nav && navToggle) {
      navToggle.addEventListener("click", () => {
        const open = !nav.classList.contains("open");
        nav.classList.toggle("open", open);
        navToggle.classList.toggle("open", open);
        navToggle.setAttribute("aria-expanded", String(open));
        navToggle.setAttribute("aria-label", open ? "Close menu" : "Open menu");
      });
      nav.addEventListener("click", (event) => {
        if (event.target.closest("a")) closeMenu();
      });
      document.addEventListener("keydown", (event) => {
        if (event.key === "Escape") closeMenu();
      });
      document.addEventListener("click", (event) => {
        if (nav.classList.contains("open") && !event.target.closest(".top")) closeMenu();
      });
      window.addEventListener("resize", () => {
        if (window.innerWidth > 1080) closeMenu();
      });
    }

    const invite = cfg.discordInvite
      ? `<a class="btn primary small" href="${esc(cfg.discordInvite)}" target="_blank" rel="noopener">Join the Discord</a>`
      : "";
    const footer = `<footer class="site-footer">
      <div class="footer-grid">
        <div class="footer-brand">
          <a class="brand" href="index.html" aria-label="Vanta Racing Series — home">
            ${brandMarkup(false)}
          </a>
          <p>${esc(cfg.league || "Vanta Racing Series")} is a Roblox racing league run in
          Formula Venturi 26. Every seat, signing and result is written down.</p>
          ${invite}
        </div>
        <div class="footer-col">
          <h3>League</h3>
          <a href="grid.html">The grid</a>
          <a href="seats.html">Seat board</a>
          <a href="news.html">News</a>
          <a href="rules.html">Rules</a>
        </div>
        <div class="footer-col">
          <h3>Season ${esc(cfg.season || "")}</h3>
          <a href="races.html">Race centre</a>
          <a href="schedule.html">Calendar</a>
          <a href="fantasy.html">Fantasy</a>
          <a href="rules.html#signing-up">How to join</a>
        </div>
        <div class="footer-col">
          <div class="partner">
            <img class="partner-mark" src="assets/partner-tarigys-shield.png?v=20261127b"
              alt="" width="180" height="111">
            <span class="partner-text">
              <span class="partner-label">Official partner</span>
              <img class="partner-word" src="assets/partner-tarigys-wordmark.png?v=20261127b"
                alt="Tarigy's Motorsport" width="360" height="51">
              <img class="partner-word partner-word-ink"
                src="assets/partner-tarigys-wordmark-ink.png?v=20261127b"
                alt="" aria-hidden="true" width="360" height="51">
            </span>
          </div>
        </div>
      </div>
      <div class="footer-bottom">
        <span>${esc(cfg.league || "Vanta Racing Series")} · Season ${esc(cfg.season || "")}</span>
        <span>Built from Discord roles and race data</span>
      </div>
    </footer>`;
    document.body.insertAdjacentHTML("beforeend", footer);
  }

  const divisionChip = (division) =>
    `<span class="chip ${
      division === "F1" ? "f1" : division === "F2" ? "f2" : "org"
    }">${esc(division)}</span>`;

  /** Team colours live in data/teams.json so the lineup sync cannot wipe them. */
  let palettePromise = null;
  function palette() {
    if (!palettePromise) {
      palettePromise = json("data/teams.json")
        .then((data) => data.teams || {})
        .catch(() => ({}));
    }
    return palettePromise;
  }
  const colorOf = (pal, key) => (pal && pal[key] && pal[key].color) || "#7a8698";
  const codeOf = (pal, key) => (pal && pal[key] && pal[key].code) || "";

  const SLOT_CODES = {
    boss: "OWN",
    principal: "TP",
    engineer: "ENG",
    driver: "D",
    reserve: "RD",
    crew: "CREW",
    president: "PRES",
    assistants: "ASST",
    directors: "DIR",
    safety: "SC",
    stewards: "STWD",
  };
  const SLOT_ROLES = {
    boss: "Team Owner",
    principal: "Team Principal",
    engineer: "Engineer",
    driver: "Race Driver",
    reserve: "Reserve Driver",
    crew: "Pit Crew",
    president: "FIA President",
    assistants: "Assistant President",
    directors: "FIA Director",
    safety: "Safety Car",
    stewards: "FIA Steward",
  };
  function slotCode(slot) {
    if (!slot) return "SEAT";
    if (SLOT_CODES[slot.key]) return SLOT_CODES[slot.key];
    const plain = String(slot.code || "").replace(/[^\x20-\x7E]/g, "").trim();
    return (plain || String(slot.label || slot.key || "SEAT").slice(0, 4)).toUpperCase();
  }
  function slotRole(slot) {
    if (!slot) return "Seat";
    return SLOT_ROLES[slot.key] || slot.label || slot.key;
  }
  function slotApplies(slot, team) {
    return slot.teams ? slot.teams.includes(team.key) : team.division !== "FIA";
  }

  const COUNTRY_CODES = {
    italy: "IT",
    "saudi arabia": "SA",
    malaysia: "MY",
    macau: "MO",
    uae: "AE",
    "united arab emirates": "AE",
    turkey: "TR",
    singapore: "SG",
    netherlands: "NL",
  };
  function countryCode(country) {
    const key = String(country || "").trim().toLowerCase();
    if (COUNTRY_CODES[key]) return COUNTRY_CODES[key];
    const letters = String(country || "").replace(/[^A-Za-z]/g, "");
    return letters.slice(0, 2).toUpperCase() || "GP";
  }

  /** Dates in the data are either YYYY-MM-DD or ISO timestamps. Show them in UTC. */
  function dateLabel(value) {
    const text = String(value || "").trim();
    if (!text) return "";
    const dateOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text);
    const when = dateOnly
      ? new Date(Date.UTC(+dateOnly[1], +dateOnly[2] - 1, +dateOnly[3]))
      : new Date(text);
    if (Number.isNaN(when.getTime())) return text;
    const options = dateOnly
      ? { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }
      : {
          day: "numeric",
          month: "short",
          year: "numeric",
          hour: "2-digit",
          minute: "2-digit",
          hour12: false,
          timeZone: "UTC",
        };
    const out = when.toLocaleString("en-GB", options).replace(",", "");
    return dateOnly ? out : `${out} UTC`;
  }

  function demoBanner(rounds) {
    if (!rounds.some((r) => r.demo)) return "";
    return `<div class="warn" style="margin:0 0 18px">
      <b>Demo data.</b> The rounds flagged <code>demo: true</code> in
      <code>data/results.json</code> are placeholders so the tables have something
      to show. Delete them before the first real race weekend.
    </div>`;
  }

  /**
   * Points for one round row: race points by position + fastest lap + pole.
   */
  function rowPoints(row, cfg) {
    const table = (cfg.scoring && cfg.scoring.race) || [];
    let points = table[row.pos - 1] || 0;
    if (row.fastestLap) points += (cfg.scoring && cfg.scoring.fastestLap) || 0;
    if (row.pole) points += (cfg.scoring && cfg.scoring.pole) || 0;
    return points;
  }

  /**
   * Driver and constructor standings for one division, from every round.
   */
  function computeStandings(rounds, cfg, division) {
    const drivers = new Map();
    const teams = new Map();

    for (const round of rounds) {
      const rows = ((round.divisions || {})[division] || []).slice();
      for (const row of rows) {
        const points = rowPoints(row, cfg);

        const driver = drivers.get(row.driver) || {
          driver: row.driver,
          team: row.team,
          points: 0,
          starts: 0,
          wins: 0,
          podiums: 0,
          best: 99,
        };
        driver.points += points;
        driver.starts += 1;
        driver.best = Math.min(driver.best, row.pos);
        if (row.pos === 1) driver.wins += 1;
        if (row.pos <= 3) driver.podiums += 1;
        if (row.team) driver.team = row.team;
        drivers.set(row.driver, driver);

        const team = teams.get(row.team) || { team: row.team, points: 0, wins: 0, podiums: 0 };
        team.points += points;
        if (row.pos === 1) team.wins += 1;
        if (row.pos <= 3) team.podiums += 1;
        teams.set(row.team, team);
      }
    }

    const order = (a, b) => b.points - a.points || b.wins - a.wins || a.best - b.best;
    return {
      drivers: [...drivers.values()].sort(order),
      teams: [...teams.values()].sort((a, b) => b.points - a.points || b.wins - a.wins),
      rounds: rounds.filter((r) => ((r.divisions || {})[division] || []).length).length,
    };
  }

  function teamName(lineups, key) {
    const team = (lineups.teams || []).find((t) => t.key === key);
    return team ? team.name : key;
  }

  /**
   * The next session: the earliest future round with a date, else cfg.nextEvent.
   * Returns null when nothing is scheduled — the page then says so instead of guessing.
   */
  function nextEvent(schedule, cfg) {
    const now = Date.now();
    const dated = (schedule.rounds || [])
      .filter((r) => r.date && new Date(r.date).getTime() > now)
      .sort((a, b) => new Date(a.date) - new Date(b.date));
    if (dated.length) {
      const r = dated[0];
      return {
        title: r.circuit || "TBA",
        subtitle: `Round ${r.round}${r.country ? " · " + r.country : ""}`,
        date: r.date,
        note: r.note || "",
        country: r.country || "",
      };
    }
    const e = cfg.nextEvent;
    if (e && e.start && new Date(e.start).getTime() > now) {
      return {
        title: e.label || "Next session",
        subtitle: e.circuit || "",
        date: e.start,
        note: e.detail || "",
        country: e.country || "",
      };
    }
    return null;
  }

  /** Countdown markup plus a one-second ticker that replaces itself in place. */
  function countdown(event) {
    if (!event) {
      return `<div class="countdown">
        <div class="cdlabel">Next session</div>
        <div class="cdtitle">Date to be announced</div>
        <p class="cdmeta">Rounds get a date once the grid is there. Until then the
        calendar is the track list.</p>
        <a class="cdlink" href="schedule.html">View the calendar →</a>
      </div>`;
    }
    const id = "cd" + Math.random().toString(36).slice(2, 8);
    const stamp = dateLabel(event.date);
    const box = `<div class="countdown" id="${id}" data-at="${esc(event.date)}">
      <div class="cdlabel">Next session</div>
      <div class="cdtitle">${esc(event.title)}</div>
      <p class="cdmeta">${esc(event.subtitle)}${event.subtitle && stamp ? " · " : ""}${esc(
        stamp
      )}${event.note ? " · " + esc(event.note) : ""}</p>
      <div class="cdgrid">
        <div class="cdcell"><b data-u="d">0</b><span>days</span></div>
        <div class="cdcell"><b data-u="h">0</b><span>hours</span></div>
        <div class="cdcell"><b data-u="m">0</b><span>min</span></div>
        <div class="cdcell"><b data-u="s">0</b><span>sec</span></div>
      </div>
    </div>`;
    setTimeout(() => {
      const el = document.getElementById(id);
      if (!el) return;
      const target = new Date(el.dataset.at).getTime();
      const tick = () => {
        const left = target - Date.now();
        if (left <= 0) {
          const grid = el.querySelector(".cdgrid");
          if (grid) grid.outerHTML = `<div class="cddone">Under way — good luck.</div>`;
          return false;
        }
        const s = Math.floor(left / 1000);
        const parts = {
          d: Math.floor(s / 86400),
          h: Math.floor((s % 86400) / 3600),
          m: Math.floor((s % 3600) / 60),
          s: s % 60,
        };
        for (const [unit, value] of Object.entries(parts)) {
          const cell = el.querySelector(`[data-u="${unit}"]`);
          if (cell) cell.textContent = String(value).padStart(2, "0");
        }
        return true;
      };
      if (tick()) {
        const timer = setInterval(() => {
          if (!document.body.contains(el) || !tick()) clearInterval(timer);
        }, 1000);
      }
    }, 0);
    return box;
  }

  function fail(host, error) {
    host.innerHTML = `<div class="err"><b>Could not load the data.</b><br>${esc(
      error.message
    )}<br><span class="small">If you opened this file directly, serve it over HTTP
    (<code>python -m http.server</code>) — <code>fetch</code> cannot read JSON from
    <code>file://</code>.</span></div>`;
    console.error(error);
  }

  return {
    json, esc, shell, divisionChip, demoBanner, computeStandings, rowPoints, teamName,
    palette, colorOf, codeOf, nextEvent, countdown, fail, applyTheme, toggleTheme,
    slotCode, slotRole, slotApplies, countryCode, dateLabel,
  };
})();

window.VRS = VRS;
