/* Home: hero, league snapshot, highlights, a small news teaser and season previews. */
(async () => {
  const host = document.getElementById("app");
  try {
    const [cfg, lineups, results, schedule, news] = await Promise.all([
      VRS.json("data/config.json"),
      VRS.json("data/lineups.json"),
      VRS.json("data/results.json").catch(() => ({ rounds: [] })),
      VRS.json("data/schedule.json").catch(() => ({ rounds: [] })),
      VRS.json("data/news.json").catch(() => ({ items: [] })),
    ]);
    const pal = await VRS.palette();
    VRS.shell(cfg, "index.html");

    const rounds = results.rounds || [];
    const teams = lineups.teams || [];
    const slots = cfg.slots || [];
    const racing = teams.filter((t) => t.division === "F1" || t.division === "F2");
    const f1Teams = racing.filter((t) => t.division === "F1").length;
    const f2Teams = racing.filter((t) => t.division === "F2").length;
    const seats = teams.reduce(
      (n, team) =>
        n +
        slots
          .filter((slot) => VRS.slotApplies(slot, team))
          .reduce((m, slot) => m + (slot.capacity || 1), 0),
      0
    );
    const filled = teams.reduce(
      (n, team) =>
        n + Object.values(team.slots || {}).reduce((m, slot) => m + (slot.members || []).length, 0),
      0
    );
    const calendar = (schedule.rounds || []).slice().sort((a, b) => a.round - b.round);
    const f1 = VRS.computeStandings(rounds, cfg, "F1");
    const top = f1.drivers.slice(0, 5);
    const next = VRS.nextEvent(schedule, cfg);

    const items = (news.items || [])
      .slice()
      .sort((a, b) => String(b.at || "").localeCompare(String(a.at || "")));
    const featured = items[0] || null;
    const newsTotal = items.length;

    const fiaTeam = teams.find((t) => t.key === "fia");
    const fiaKeys = ["president", "assistants", "directors", "safety", "stewards"];
    const fiaRows = fiaTeam
      ? fiaKeys
          .map((key) => slots.find((slot) => slot.key === key))
          .filter(Boolean)
          .map((slot) => {
            const members = (((fiaTeam.slots || {})[slot.key] || {}).members) || [];
            return {
              code: VRS.slotCode(slot),
              role: VRS.slotRole(slot),
              names: members.map((member) => member.name),
            };
          })
      : [];

    const excerpt = (text, max = 230) => {
      const clean = String(text || "").replace(/\s+/g, " ").trim();
      return clean.length > max ? clean.slice(0, max).replace(/\s+\S*$/, "") + "…" : clean;
    };
    const firstParagraph = featured
      ? excerpt(String(featured.body || "").split(/\n\s*\n/)[0])
      : "";

    const invite = cfg.discordInvite
      ? `<a class="btn ghost" href="${VRS.esc(cfg.discordInvite)}" target="_blank" rel="noopener">Join the Discord</a>`
      : "";

    const pointsPreview = ((cfg.scoring && cfg.scoring.race) || [])
      .slice(0, 10)
      .map((points, index) => `<span><b>P${index + 1}</b>${VRS.esc(points)}</span>`)
      .join("");

    const newsTeaser = featured
      ? `<article class="card news-teaser${featured.image ? "" : " no-media"}">
          ${
            featured.image
              ? `<div class="news-teaser-media"><img src="${VRS.esc(featured.image)}"
                   alt="${VRS.esc(featured.imageAlt || "")}" loading="lazy"></div>`
              : ""
          }
          <div class="news-teaser-body">
            <div class="story-meta">
              <span class="chip accent">Latest news</span>
              <span>${VRS.esc(VRS.dateLabel(featured.at))}</span>
              ${featured.by ? `<span class="sep">·</span><span>${VRS.esc(featured.by)}</span>` : ""}
            </div>
            <h3>${VRS.esc(featured.title || "Announcement")}</h3>
            <p>${VRS.esc(firstParagraph)}</p>
            <div class="teaser-foot">
              <a class="btn primary small" href="news.html">Open the newsroom →</a>
              <span class="small muted">${newsTotal} ${newsTotal === 1 ? "story" : "stories"} on the News tab</span>
            </div>
          </div>
        </article>`
      : `<div class="card empty-state">
          <b>No news yet</b>
          <span>Announcements from the stewards will appear on the News tab.</span>
          <a class="btn small" href="news.html">Open News →</a>
        </div>`;

    const championship = top.length
      ? `<div class="table-wrap"><table>
          <thead><tr><th class="pos">#</th><th>Driver</th><th>Team</th>
          <th class="num">Wins</th><th class="num">Podiums</th><th class="num">Pts</th></tr></thead>
          <tbody>${top
            .map(
              (d, i) => `<tr>
                <td class="pos">${i + 1}</td>
                <td><b>${VRS.esc(d.driver)}</b></td>
                <td class="muted"><span class="team-dot" style="background:${VRS.colorOf(
                  pal,
                  d.team
                )}"></span>${VRS.esc(VRS.teamName(lineups, d.team))}</td>
                <td class="num">${d.wins}</td><td class="num">${d.podiums}</td>
                <td class="num"><b>${d.points}</b></td></tr>`
            )
            .join("")}</tbody></table></div>`
      : `<div class="empty-state">
          <b>Lights out soon</b>
          <span>No results are published yet. The first timing sheet lands after the opening round.</span>
          <div class="points-preview" aria-label="Points for the top ten">${pointsPreview}</div>
          <a class="btn small" href="races.html">Race centre →</a>
        </div>`;

    const calendarPreview = calendar.length
      ? `<ul class="round-list">${calendar
          .slice(0, 4)
          .map(
            (r) => `<li>
              <span class="round-tag">R${String(r.round).padStart(2, "0")}</span>
              <span><b>${VRS.esc(r.circuit || "TBA")}</b><small>${VRS.esc(r.country || "")}</small></span>
              <span class="flag-tile" aria-hidden="true">${VRS.esc(VRS.countryCode(r.country))}</span>
            </li>`
          )
          .join("")}</ul>
        <p class="small muted" style="margin-top:12px">${VRS.esc(
          schedule._note || "Further rounds may be added."
        )}</p>`
      : `<div class="empty-state"><b>No rounds yet</b><span>The calendar will appear here when it is published.</span></div>`;

    const fiaCard = fiaTeam
      ? `<div class="card">
          <div class="section-head compact">
            <h2>FIA office</h2>
            <a class="text-link" href="team.html?team=fia">FIA team →</a>
          </div>
          <p class="small muted" style="margin-bottom:4px">The governing body runs the rulebook,
          the stewards' desk and the calendar.</p>
          <ul class="office-list">${fiaRows
            .map(
              (row) => `<li>
                <span class="slot-code">${VRS.esc(row.code)}</span>
                <span><small>${VRS.esc(row.role)}</small>
                <b class="${row.names.length ? "" : "vacant"}">${
                  row.names.length ? VRS.esc(row.names.join(", ")) : "Vacant"
                }</b></span>
              </li>`
            )
            .join("")}</ul>
        </div>`
      : "";

    host.innerHTML = `
      <section class="home-hero" aria-labelledby="heroTitle">
        <img class="hero-bg" src="assets/news/preseason.jpg"
          alt="A formula car at speed on a grand prix circuit" width="1392" height="752" fetchpriority="high">
        <div class="hero-grid">
          <div class="hero-copy">
            <p class="eyebrow">Vanta Racing Series · Season ${VRS.esc(cfg.season || "")}</p>
            <h1 id="heroTitle">Two divisions.<br><span class="accent">One paddock.</span></h1>
            <p class="lead">A Roblox racing league run in Formula Venturi 26. Every team carries
            a budget, every signing costs it, and every seat comes straight from Discord roles.
            ${f1Teams} F1 teams. ${f2Teams} F2 teams. One place to follow it all.</p>
            <div class="row hero-actions">
              <a class="btn primary" href="grid.html">Explore the grid</a>
              <a class="btn" href="seats.html">Find an open seat</a>
              ${invite}
            </div>
          </div>
          <aside class="hero-card" aria-label="Next session">
            ${VRS.countdown(next)}
            <div class="hero-card-foot">
              <span>Formula Venturi 26 · Roblox</span>
              <a href="schedule.html">Calendar →</a>
            </div>
          </aside>
        </div>
      </section>

      <div class="stat-strip" aria-label="League snapshot">
        <div class="stat"><b>${f1Teams}</b><span>F1 teams</span></div>
        <div class="stat"><b>${f2Teams}</b><span>F2 teams</span></div>
        <div class="stat"><b>${filled}<small>/${seats}</small></b><span>seats filled</span></div>
        <div class="stat"><b>${calendar.length}</b><span>rounds scheduled</span></div>
      </div>

      <div class="section-head">
        <h2>Start here</h2>
        <span class="small muted">Everything in the paddock, one click away.</span>
      </div>
      <div class="feature-grid">
        <a class="card feature-card" href="grid.html">
          <span class="feature-num" aria-hidden="true">01</span>
          <span class="eyebrow">Teams &amp; drivers</span>
          <h3>The Grid</h3>
          <p>All ${racing.length} racing teams plus the FIA, with every seat and the people who hold it.</p>
          <span class="feature-link">Open the grid →</span>
        </a>
        <a class="card feature-card" href="races.html">
          <span class="feature-num" aria-hidden="true">02</span>
          <span class="eyebrow">Standings &amp; timing</span>
          <h3>Race Centre</h3>
          <p>Driver and constructor standings, timing sheets and steward decisions, built from published results.</p>
          <span class="feature-link">Enter the race centre →</span>
        </a>
        <a class="card feature-card" href="seats.html">
          <span class="feature-num" aria-hidden="true">03</span>
          <span class="eyebrow">Signings</span>
          <h3>Seat Board</h3>
          <p>See which seats are still open across F1, F2 and the FIA, and how to claim one.</p>
          <span class="feature-link">Find an open seat →</span>
        </a>
      </div>

      <div class="section-head">
        <h2>Around the paddock</h2>
        <a class="text-link" href="news.html">All news →</a>
      </div>
      <div class="grid2 home-split">
        ${newsTeaser}
        <div class="card">
          <div class="section-head compact">
            <h2>F1 championship</h2>
            <a class="text-link" href="races.html">Full standings →</a>
          </div>
          ${championship}
        </div>
      </div>

      <div class="grid2 home-split-even" style="margin-top:20px">
        <div class="card">
          <div class="section-head compact">
            <h2>Calendar</h2>
            <a class="text-link" href="schedule.html">Full calendar →</a>
          </div>
          ${calendarPreview}
        </div>
        ${fiaCard}
      </div>`;
  } catch (error) {
    VRS.fail(host, error);
  }
})();
