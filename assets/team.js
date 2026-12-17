/* One team: seats, people, budget and results. Reads only JSON. */
(async () => {
  const host = document.getElementById("app");
  try {
    const cfg = await VRS.json("data/config.json");
    const lineups = await VRS.json("data/lineups.json");
    const results = await VRS.json("data/results.json").catch(() => ({ rounds: [] }));
    const budget = await VRS.json("data/budget.json").catch(() => null);
    const profiles = (await VRS.json("data/profiles.json").catch(() => ({}))).users || {};
    const pal = await VRS.palette();
    VRS.shell(cfg, "grid.html");

    const key = new URLSearchParams(location.search).get("team") || "";
    const team = (lineups.teams || []).find((t) => t.key === key);
    if (!team) {
      document.title = "Team not found · Vanta Racing Series";
      host.innerHTML = `
        <p class="crumbs"><a href="grid.html">← The grid</a></p>
        <div class="card empty-state">
          <b>No such team</b>
          <span>That team is not on the grid. Pick one from the team list.</span>
          <a class="btn primary" href="grid.html">Back to the grid</a>
        </div>`;
      return;
    }
    document.title = `${team.name} · Vanta Racing Series`;

    const money = (value) => {
      const n = Number(value) || 0;
      if (Math.abs(n) >= 1000000) {
        return `$${(n / 1000000).toLocaleString("en-US", { maximumFractionDigits: 1 })}M`;
      }
      return `$${Math.round(n / 1000).toLocaleString("en-US")}K`;
    };
    const isFia = team.division === "FIA";
    const seats = (cfg.slots || []).filter((slot) => VRS.slotApplies(slot, team));

    // Race number and nationality from the bot's profiles.json, same as on the grid.
    const profileLine = (member) => {
      const row = profiles[String(member && member.id)] || {};
      const bits = [];
      if (row.number !== undefined && row.number !== "") bits.push(`#${VRS.esc(row.number)}`);
      if (row.nationality) bits.push(VRS.esc(row.nationality));
      return bits.length ? ` <span class="small muted">${bits.join(" · ")}</span>` : "";
    };

    const seatLabel = (slot, index) =>
      (slot.seats || [])[index] ||
      ((slot.seats || []).length === 1 ? `${slot.seats[0]} ${index + 1}` : `Seat ${index + 1}`);

    const rows = [];
    let filled = 0;
    let capacity = 0;
    const holders = new Map();
    for (const slot of seats) {
      const members = (((team.slots || {})[slot.key] || {}).members) || [];
      const size = Math.max(slot.capacity || 1, members.length);
      capacity += size;
      members.forEach((member, index) => {
        filled += 1;
        holders.set(member.id || member.name, member.name);
        rows.push(`<div class="slot">
          <div class="code">${VRS.esc(VRS.slotCode(slot))}</div>
          <div class="seat">${VRS.esc(seatLabel(slot, index))}</div>
          <div class="who">${VRS.esc(member.name)}${profileLine(member)}</div>
        </div>`);
      });
      const open = size - members.length;
      if (open > 0) {
        rows.push(`<div class="slot">
          <div class="code">${VRS.esc(VRS.slotCode(slot))}</div>
          <div class="seat">${VRS.esc(
            open === 1
              ? seatLabel(slot, members.length)
              : `${seatLabel(slot, members.length)} · ${seatLabel(slot, size - 1)}`
          )}</div>
          <div class="who vacant">${open === 1 ? "vacant" : `${open} seats open`}</div>
        </div>`);
      }
    }

    const rounds = results.rounds || [];
    const standings = isFia
      ? { drivers: [], teams: [], rounds: 0 }
      : VRS.computeStandings(rounds, cfg, team.division);
    const teamRow = standings.teams.find((row) => row.team === team.key) || {};

    const driverMembers = isFia ? [] : (((team.slots || {}).driver || {}).members) || [];
    const drivers = driverMembers
      .map((member) => {
        const scored = standings.drivers.find((row) => row.driver === member.name) || {};
        return {
          name: member.name,
          meta: profileLine(member).trim(),
          points: scored.points || 0,
          starts: scored.starts || 0,
          wins: scored.wins || 0,
          podiums: scored.podiums || 0,
          best: scored.best === 99 ? "—" : scored.best || "—",
        };
      })
      .sort((a, b) => b.points - a.points || a.name.localeCompare(b.name));

    const budgetRow = (budget && (budget.teams || {})[team.key]) || null;
    const color = VRS.colorOf(pal, team.key);
    const code = VRS.codeOf(pal, team.key);
    const pct = capacity ? Math.round((filled / capacity) * 100) : 0;
    const open = capacity - filled;
    const raced = isFia
      ? []
      : rounds
          .map((round) => ({
            round: round.round,
            name: round.name || "",
            rows: (((round.divisions || {})[team.division] || []) || []).filter(
              (row) => row.team === team.key
            ),
          }))
          .filter((round) => round.rows.length);

    const applyButton = open
      ? cfg.discordInvite
        ? `<a class="btn primary" href="${VRS.esc(
            cfg.discordInvite
          )}" target="_blank" rel="noopener">Apply for a seat</a>`
        : `<a class="btn primary" href="seats.html">Find an open seat</a>`
      : "";

    const driversCard = isFia
      ? `<div class="card">
          <div class="section-head compact"><h2>FIA office</h2><span class="small muted">Governing body</span></div>
          <div class="stats">
            <div class="stat"><b>${filled}<small>/${capacity}</small></b><span>seats filled</span></div>
            <div class="stat"><b>${open}</b><span>seats open</span></div>
            <div class="stat"><b>${holders.size}</b><span>office holders</span></div>
          </div>
          <p class="small muted" style="margin-top:14px">The FIA runs the league, the rulebook
          and the stewards' desk. Its seats are separate from the racing teams.</p>
          <p style="margin-top:12px"><a class="text-link" href="rules.html">Read the rules →</a></p>
        </div>`
      : `<div class="card">
          <div class="section-head compact"><h2>Drivers</h2><span class="small muted">${
            drivers.length ? `${drivers.length} signed` : "No drivers yet"
          }</span></div>
          ${
            drivers.length
              ? `<div class="table-wrap"><table>
                  <thead><tr><th>Driver</th><th class="num">Pts</th><th class="num">Starts</th>
                  <th class="num">Wins</th><th class="num">Podiums</th><th class="num">Best</th></tr></thead>
                  <tbody>${drivers
                    .map(
                      (d) => `<tr><td><b>${VRS.esc(d.name)}</b>${
                        d.meta ? ` <span class="small muted">${d.meta}</span>` : ""
                      }</td><td class="num"><b>${d.points}</b></td>
                        <td class="num">${d.starts}</td><td class="num">${d.wins}</td>
                        <td class="num">${d.podiums}</td><td class="num">${d.best}</td></tr>`
                    )
                    .join("")}</tbody></table></div>`
              : `<div class="empty-state"><b>No drivers signed yet</b><span>Race seats fill from Discord signings.</span></div>`
          }
        </div>`;

    const seasonCard = isFia
      ? ""
      : `<div class="card">
          <div class="section-head compact"><h2>Season</h2><span class="small muted">${VRS.esc(
            team.division
          )}</span></div>
          <div class="stats">
            <div class="stat"><b>${teamRow.points || 0}</b><span>constructor points</span></div>
            <div class="stat"><b>${teamRow.wins || 0}</b><span>wins</span></div>
            <div class="stat"><b>${standings.rounds || 0}</b><span>rounds scored</span></div>
          </div>
          ${
            raced.length
              ? `<div class="table-wrap" style="margin-top:14px"><table><thead><tr><th>Round</th><th>Driver</th>
                 <th class="num">Pos</th><th class="num">Pts</th></tr></thead><tbody>${raced
                   .map((round) =>
                     round.rows
                       .map(
                         (row) => `<tr><td>R${VRS.esc(round.round)} ${VRS.esc(round.name)}</td>
                           <td>${VRS.esc(row.driver)}</td><td class="num">${row.pos}</td>
                           <td class="num">${VRS.rowPoints(row, cfg)}</td></tr>`
                       )
                       .join("")
                   )
                   .join("")}</tbody></table></div>`
              : `<p class="small muted" style="margin-top:14px">No results yet — the tables fill
                 when a steward publishes a race.</p>`
          }
        </div>`;

    host.innerHTML = `
      <p class="crumbs"><a href="grid.html">← The grid</a><span>/</span>
        <a href="seats.html">Seat board</a></p>

      <section class="card team-hero" style="--team-color:${VRS.esc(color)};border-top-color:${VRS.esc(color)}">
        <div class="team-hero-head">
          <div>
            <p class="eyebrow">${isFia ? "Governing body" : `${VRS.esc(team.division)} team`}</p>
            <h1>${VRS.esc(team.name)}</h1>
            <div class="team-hero-meta">
              ${VRS.divisionChip(team.division)}
              <span class="team-code-big">${VRS.esc(code)}</span>
            </div>
          </div>
        </div>
        <div class="team-hero-facts">
          <span><b>${filled} of ${capacity}</b> seats filled</span>
          ${open ? `<span><b>${open}</b> open</span>` : `<span><b>Full</b> roster</span>`}
          ${
            budgetRow
              ? `<span><b>${VRS.esc(money(budgetRow.budget))}</b> left</span>
                 <span><b>${VRS.esc(money(budgetRow.spent))}</b> spent</span>`
              : ""
          }
        </div>
        <div class="bar"><i style="width:${pct}%;background:${VRS.esc(color)}"></i></div>
        ${
          open
            ? `<div class="team-hero-actions">${applyButton}
               <span class="small muted">Ask a team boss or the FIA — a driver cannot sign themselves.</span></div>`
            : ""
        }
      </section>

      <div class="grid2 team-layout">
        <div class="card team-sheet">
          <div class="section-head compact">
            <h2>${isFia ? "FIA office seats" : "Team sheet"}</h2>
            <span class="small muted">${filled}/${capacity} filled</span>
          </div>
          ${rows.join("")}
        </div>
        <div class="card-stack">
          ${driversCard}
          ${seasonCard}
        </div>
      </div>`;
  } catch (error) {
    VRS.fail(host, error);
  }
})();
