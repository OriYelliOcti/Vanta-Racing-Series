/* The grid: lineups from Discord roles, filtered by division, team, slot and status. */
(async () => {
  const host = document.getElementById("app");
  try {
    const cfg = await VRS.json("data/config.json");
    const lineups = await VRS.json("data/lineups.json");
    // Race numbers and nationalities come from the bot's profiles.json, the same data
    // it puts into Discord nicknames. Missing entries simply show nothing.
    const profiles = (await VRS.json("data/profiles.json").catch(() => ({}))).users || {};
    const pal = await VRS.palette();
    VRS.shell(cfg, "grid.html");

    const SLOTS = cfg.slots || [];
    const teams = lineups.teams || [];
    const divisions = (cfg.divisions || ["F1", "F2"]).slice();
    if (!divisions.includes("FIA") && teams.some((t) => t.division === "FIA")) {
      divisions.push("FIA");
    }

    host.innerHTML = `
      <div class="page-head">
        <p class="eyebrow">League directory</p>
        <h1>The grid</h1>
        <p class="lead">Every team and every seat in the league, straight from the Discord
        roles. Lineups refresh every ${VRS.esc(cfg.syncHours || 5)} hours${
          lineups.generatedAt
            ? ` — last sync <b>${VRS.esc(VRS.dateLabel(lineups.generatedAt))}</b>`
            : ""
        }.</p>
      </div>

      <div class="filters" role="search" aria-label="Filter teams">
        <label class="field"><span>Division</span>
          <select id="fDivision">
            <option value="">All divisions</option>
            ${divisions
              .map((d) => `<option value="${VRS.esc(d)}">${VRS.esc(d)}</option>`)
              .join("")}
          </select>
        </label>
        <label class="field"><span>Team</span>
          <select id="fTeam"><option value="">All teams</option></select>
        </label>
        <label class="field"><span>Seat role</span>
          <select id="fSlot"><option value="">All roles</option>
            ${SLOTS.map(
              (s) => `<option value="${VRS.esc(s.key)}">${VRS.esc(VRS.slotCode(s))} · ${VRS.esc(
                VRS.slotRole(s)
              )}</option>`
            ).join("")}
          </select>
        </label>
        <label class="field"><span>Status</span>
          <select id="fState">
            <option value="">All seats</option>
            <option value="open">Open only</option>
            <option value="filled">Filled only</option>
          </select>
        </label>
        <button class="btn small ghost" id="fReset" type="button">Clear filters</button>
      </div>

      <div class="tally" id="totals" aria-label="Seats filled by role"></div>
      <p class="small muted" id="shown" style="margin:-8px 0 14px"></p>
      <div class="teams" id="teams"></div>`;

    const divisionSelect = document.getElementById("fDivision");
    const teamSelect = document.getElementById("fTeam");
    const slotSelect = document.getElementById("fSlot");
    const stateSelect = document.getElementById("fState");

    const profileOf = (member) => profiles[String(member && member.id)] || {};
    const profileLine = (member) => {
      const row = profileOf(member);
      const bits = [];
      if (row.number !== undefined && row.number !== "") bits.push(`#${VRS.esc(row.number)}`);
      if (row.nationality) bits.push(VRS.esc(row.nationality));
      return bits.length ? ` <span class="small muted">${bits.join(" · ")}</span>` : "";
    };

    const filledOf = (team, slotKey) => {
      const slot = (team.slots || {})[slotKey] || {};
      return slot.members || [];
    };
    const slotsFor = (team) => SLOTS.filter((slot) => VRS.slotApplies(slot, team));

    function totals() {
      const rows = SLOTS.map((slot) => {
        const owners = teams.filter((team) => VRS.slotApplies(slot, team));
        const total = owners.length * (slot.capacity || 1);
        const filled = owners.reduce((sum, team) => sum + filledOf(team, slot.key).length, 0);
        return { ...slot, total, filled };
      });
      return rows.filter((row) => row.total > 0);
    }

    function renderTotals() {
      document.getElementById("totals").innerHTML = totals()
        .map(
          (slot) => `<div class="tally-item" title="${VRS.esc(VRS.slotRole(slot))}">
            <b>${VRS.esc(VRS.slotCode(slot))}</b>
            <span>${slot.filled}/${slot.total}</span>
            <small>${VRS.esc(VRS.slotRole(slot))}</small>
          </div>`
        )
        .join("");
    }

    function renderTeamOptions() {
      const division = divisionSelect.value;
      const options = teams
        .filter((t) => !division || t.division === division)
        .sort((a, b) => a.division.localeCompare(b.division) || a.name.localeCompare(b.name))
        .map((t) => `<option value="${VRS.esc(t.key)}">${VRS.esc(t.name)}</option>`)
        .join("");
      teamSelect.innerHTML = `<option value="">All teams</option>${options}`;
    }

    function teamCard(team) {
      const slotFilter = slotSelect.value;
      const state = stateSelect.value;
      const own = slotsFor(team);
      const rows = [];

      for (const slot of own) {
        if (slotFilter && slot.key !== slotFilter) continue;
        const members = filledOf(team, slot.key);
        const capacity = Math.max(slot.capacity || 1, members.length);
        const seats = slot.seats || [];
        const seatLabel = (index) =>
          seats[index] ||
          (seats.length === 1 ? `${seats[0]} ${index + 1}` : `Seat ${index + 1}`);

        // Every filled seat gets its own line, labelled D1/D2, RD1/RD2, …
        if (state !== "open") {
          members.forEach((member, index) => {
            rows.push(`<div class="slot">
              <div class="code">${VRS.esc(VRS.slotCode(slot))}</div>
              <div class="seat">${VRS.esc(seatLabel(index))}</div>
              <div class="who">${VRS.esc(member.name)}${profileLine(member)}</div>
            </div>`);
          });
        }

        // All open seats of one role share a single line.
        const open = Math.max(0, capacity - members.length);
        if (open > 0 && state !== "filled") {
          const label =
            open === 1
              ? seatLabel(members.length)
              : `${seatLabel(members.length)} · ${seatLabel(capacity - 1)}`;
          rows.push(`<div class="slot">
            <div class="code">${VRS.esc(VRS.slotCode(slot))}</div>
            <div class="seat">${VRS.esc(label)}</div>
            <div class="who vacant">${open === 1 ? "vacant" : `${open} seats open`}</div>
          </div>`);
        }
      }
      const body = rows.join("");
      if (!body) return "";
      const filled = own.reduce((sum, s) => sum + filledOf(team, s.key).length, 0);
      const totalSeats = own.reduce((sum, s) => sum + (s.capacity || 1), 0);
      const pct = totalSeats ? Math.round((filled / totalSeats) * 100) : 0;
      const color = VRS.colorOf(pal, team.key);
      return `<article class="card team" style="border-top-color:${VRS.esc(color)}">
        <div class="head">
          <div class="name"><a href="team.html?team=${VRS.esc(team.key)}">${VRS.esc(
            team.name
          )}</a><span class="team-code">${VRS.esc(VRS.codeOf(pal, team.key))}</span></div>
          ${VRS.divisionChip(team.division)}
        </div>
        ${body}
        <div class="team-progress">
          <div class="bar"><i style="width:${pct}%;background:${VRS.esc(color)}"></i></div>
          <span class="small muted">${filled}/${totalSeats} filled</span>
        </div>
        <div class="card-foot">
          <a class="text-link" href="team.html?team=${VRS.esc(team.key)}">Team profile →</a>
          <a class="text-link" href="seats.html">Seat board →</a>
        </div>
      </article>`;
    }

    function render() {
      const division = divisionSelect.value;
      const teamKey = teamSelect.value;
      const list = teams
        .filter((t) => !division || t.division === division)
        .filter((t) => !teamKey || t.key === teamKey)
        .sort((a, b) => a.division.localeCompare(b.division) || a.name.localeCompare(b.name));
      const cards = list.map(teamCard).filter(Boolean).join("");
      document.getElementById("teams").innerHTML =
        cards || `<div class="card empty-state"><b>No seats match</b><span>Try clearing a filter to see more teams.</span></div>`;
      const shown = document.getElementById("shown");
      if (shown) {
        shown.textContent = `${cards ? list.length : 0} of ${teams.length} teams shown`;
      }
    }

    divisionSelect.addEventListener("change", () => {
      renderTeamOptions();
      render();
    });
    teamSelect.addEventListener("change", render);
    slotSelect.addEventListener("change", render);
    stateSelect.addEventListener("change", render);
    document.getElementById("fReset").addEventListener("click", () => {
      divisionSelect.value = "";
      slotSelect.value = "";
      stateSelect.value = "";
      renderTeamOptions();
      render();
    });

    renderTotals();
    renderTeamOptions();
    render();
  } catch (error) {
    VRS.fail(host, error);
  }
})();
