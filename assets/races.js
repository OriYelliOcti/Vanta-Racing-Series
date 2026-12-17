/* Race centre: timing sheets, standings and steward decisions. */
(async () => {
  const host = document.getElementById("app");
  try {
    const cfg = await VRS.json("data/config.json");
    const results = await VRS.json("data/results.json");
    const lineups = await VRS.json("data/lineups.json");
    const decisions = await VRS.json("data/decisions.json").catch(() => ({ decisions: [] }));
    const pal = await VRS.palette();
    VRS.shell(cfg, "races.html");

    const rounds = results.rounds || [];
    const divisions = cfg.divisions || ["F1", "F2"];
    let division = divisions[0];

    host.innerHTML = `${VRS.demoBanner(rounds)}
      <div class="page-head">
        <p class="eyebrow">Championship &amp; results</p>
        <h1>Race centre</h1>
        <p class="lead">Points are calculated in the browser from the published
        results — race points by position, plus fastest lap${
          cfg.scoring && cfg.scoring.pole ? " and pole" : ""
        }. Nothing is fetched from a server at race time.</p>
      </div>
      <div class="tabs" id="tabs" role="group" aria-label="Division">
        ${divisions
          .map(
            (d) =>
              `<button type="button" data-division="${VRS.esc(d)}" class="${
                d === division ? "on" : ""
              }" aria-pressed="${d === division}">${VRS.esc(d)}</button>`
          )
          .join("")}
      </div>
      <div class="stats" id="summary" style="margin-bottom:20px"></div>
      <div class="grid2">
        <div class="card">
          <div class="section-head compact"><h2>Drivers</h2><span class="small muted" id="driverCount"></span></div>
          <div id="drivers"></div>
        </div>
        <div class="card">
          <div class="section-head compact"><h2>Constructors</h2><span class="small muted" id="teamCount"></span></div>
          <div id="constructors"></div>
        </div>
      </div>
      <div class="section-head"><h2>Timing sheet</h2><span class="small muted">Newest round first.</span></div>
      <div id="sheets"></div>
      <div class="section-head"><h2>Steward decisions</h2><span class="small muted">Published from the FIA desk.</span></div>
      <div id="decisions"></div>`;

    const teamLabel = (key) => VRS.teamName(lineups, key);
    const dot = (key) =>
      `<span class="team-dot" style="background:${VRS.esc(VRS.colorOf(pal, key))}"></span>`;

    function renderSummary(table) {
      const leader = table.drivers[0];
      document.getElementById("summary").innerHTML = `
        <div class="stat"><b>${table.rounds}</b><span>rounds scored</span></div>
        <div class="stat"><b class="stat-text">${VRS.esc(
          leader ? leader.driver : "—"
        )}</b><span>championship leader</span></div>
        <div class="stat"><b>${leader ? leader.points : 0}</b><span>points on top</span></div>
        <div class="stat"><b>${table.drivers.reduce((n, d) => n + d.wins, 0)}</b><span>wins handed out</span></div>`;
    }

    function renderDrivers(table) {
      document.getElementById("driverCount").textContent = table.drivers.length
        ? `${table.drivers.length} classified`
        : "";
      if (!table.drivers.length) {
        document.getElementById("drivers").innerHTML = `<div class="empty-state">
          <b>No results yet</b><span>The drivers' table fills after the first race.</span></div>`;
        return;
      }
      document.getElementById("drivers").innerHTML = `<div class="table-wrap"><table>
        <thead><tr><th class="pos">#</th><th>Driver</th><th>Team</th>
        <th class="num">Starts</th><th class="num">Wins</th><th class="num">Podiums</th>
        <th class="num">Best</th><th class="num">Pts</th></tr></thead>
        <tbody>${table.drivers
          .map(
            (d, i) => `<tr>
            <td class="pos">${i + 1}</td>
            <td><b>${VRS.esc(d.driver)}</b></td>
            <td class="muted">${dot(d.team)}${VRS.esc(teamLabel(d.team))}</td>
            <td class="num">${d.starts}</td>
            <td class="num">${d.wins}</td>
            <td class="num">${d.podiums}</td>
            <td class="num">${d.best === 99 ? "—" : d.best}</td>
            <td class="num"><b>${d.points}</b></td></tr>`
          )
          .join("")}</tbody></table></div>`;
    }

    function renderTeams(table) {
      document.getElementById("teamCount").textContent = table.teams.length
        ? `${table.teams.length} classified`
        : "";
      if (!table.teams.length) {
        document.getElementById("constructors").innerHTML = `<div class="empty-state">
          <b>No results yet</b><span>The constructors' table fills after the first race.</span></div>`;
        return;
      }
      document.getElementById("constructors").innerHTML = `<div class="table-wrap"><table>
        <thead><tr><th class="pos">#</th><th>Constructor</th>
        <th class="num">Wins</th><th class="num">Podiums</th><th class="num">Pts</th></tr></thead>
        <tbody>${table.teams
          .map(
            (t, i) => `<tr>
            <td class="pos">${i + 1}</td>
            <td>${dot(t.team)}<b>${VRS.esc(teamLabel(t.team))}</b></td>
            <td class="num">${t.wins}</td>
            <td class="num">${t.podiums}</td>
            <td class="num"><b>${t.points}</b></td></tr>`
          )
          .join("")}</tbody></table></div>`;
    }

    function renderSheets() {
      const scored = rounds.filter((r) => ((r.divisions || {})[division] || []).length);
      if (!scored.length) {
        document.getElementById("sheets").innerHTML = `<div class="card empty-state">
          <b>No timing sheet for ${VRS.esc(division)} yet</b>
          <span>Results appear here as soon as a steward publishes them.</span>
          <a class="btn small" href="schedule.html">View the calendar →</a>
        </div>`;
        return;
      }
      document.getElementById("sheets").innerHTML = scored
        .slice()
        .reverse()
        .map((round) => {
          const rows = round.divisions[division].slice().sort((a, b) => a.pos - b.pos);
          return `<div class="card" style="margin-bottom:14px">
            <div class="spread" style="margin-bottom:10px">
              <h3 style="font-family:var(--font-display);font-size:24px;text-transform:uppercase;letter-spacing:.015em">R${VRS.esc(
                round.round
              )} · ${VRS.esc(round.name || "")}</h3>
              <span class="small muted">${VRS.esc(VRS.dateLabel(round.date || ""))}${
                round.demo ? ' · <span class="chip demo">demo</span>' : ""
              }</span>
            </div>
            <div class="table-wrap"><table><thead><tr><th class="pos">#</th><th>Driver</th><th>Team</th>
              <th class="num">Pts</th><th>Notes</th></tr></thead>
            <tbody>${rows
              .map((row) => {
                const notes = [];
                if (row.fastestLap) notes.push("fastest lap");
                if (row.pole) notes.push("pole");
                if (row.note) notes.push(VRS.esc(row.note));
                return `<tr>
                  <td class="pos">${row.pos}</td>
                  <td><b>${VRS.esc(row.driver)}</b></td>
                  <td class="muted">${dot(row.team)}${VRS.esc(teamLabel(row.team))}</td>
                  <td class="num">${VRS.rowPoints(row, cfg)}</td>
                  <td class="small muted">${notes.join(" · ")}</td></tr>`;
              })
              .join("")}</tbody></table></div>
          </div>`;
        })
        .join("");
    }

    function deductionsFor() {
      const map = new Map();
      for (const entry of decisions.decisions || []) {
        if (entry.sanction !== "team-points" || !entry.team || !entry.points) continue;
        map.set(entry.team, (map.get(entry.team) || 0) + Number(entry.points));
      }
      return map;
    }

    function applyDeductions(table) {
      const map = deductionsFor();
      if (!map.size) return table;
      const teams = table.teams
        .map((row) => ({ ...row, points: row.points - (map.get(row.team) || 0) }))
        .sort((a, b) => b.points - a.points || b.wins - a.wins);
      return { ...table, teams };
    }

    function renderDecisions() {
      const list = (decisions.decisions || []).slice().reverse();
      if (!list.length) {
        document.getElementById("decisions").innerHTML = `<div class="card empty-state">
          <b>No steward decisions yet</b>
          <span>Rulings land here after each race weekend, straight from the FIA desk.</span>
        </div>`;
        return;
      }
      document.getElementById("decisions").innerHTML = `<div class="card"><ul class="list">${list
        .map((d) => {
          const bits = [];
          if (d.type) bits.push(d.type);
          if (d.sanction && d.sanction !== "none") {
            bits.push(
              d.sanction === "team-points"
                ? `team points −${VRS.esc(d.points || 0)} (${VRS.esc(teamLabel(d.team))})`
                : d.sanction
            );
          }
          const clip =
            d.clip && /^https?:\/\//.test(d.clip)
              ? ` <a class="text-link" href="${VRS.esc(d.clip)}" target="_blank" rel="noopener">Clip →</a>`
              : "";
          return `<li>
            <div class="spread">
              <div><span class="chip">R${VRS.esc(d.round)}</span>
                <b style="margin-left:6px">${VRS.esc(d.subject || "—")}</b>
                ${bits.length ? `<span class="small muted"> · ${bits.join(" · ")}</span>` : ""}</div>
              <span class="small muted">${VRS.esc(d.by || "FIA")}${
                d.publishedAt ? ` · ${VRS.esc(VRS.dateLabel(d.publishedAt))}` : ""
              }</span>
            </div>
            <div style="margin-top:6px;color:var(--ink-2)">${VRS.esc(d.text || "")}${clip}</div>
          </li>`;
        })
        .join("")}</ul></div>`;
    }

    function renderAll() {
      const table = applyDeductions(VRS.computeStandings(rounds, cfg, division));
      renderSummary(table);
      renderDrivers(table);
      renderTeams(table);
      renderSheets();
      const notes = [...deductionsFor()]
        .map(([team, pts]) => `${teamLabel(team)} −${pts}`)
        .join(" · ");
      if (notes) {
        document
          .getElementById("constructors")
          .insertAdjacentHTML(
            "beforeend",
            `<p class="table-note">Deductions: ${VRS.esc(notes)}</p>`
          );
      }
    }

    document.getElementById("tabs").addEventListener("click", (event) => {
      const button = event.target.closest("button[data-division]");
      if (!button) return;
      division = button.dataset.division;
      [...document.querySelectorAll("#tabs button")].forEach((b) => {
        const on = b === button;
        b.classList.toggle("on", on);
        b.setAttribute("aria-pressed", String(on));
      });
      renderAll();
    });

    renderDecisions();
    renderAll();
  } catch (error) {
    VRS.fail(host, error);
  }
})();
