/* Seat board: who sits where, which seats are open and how to claim one. */
(async () => {
  const host = document.getElementById("app");
  try {
    const cfg = await VRS.json("data/config.json");
    const lineups = await VRS.json("data/lineups.json");
    const pal = await VRS.palette();
    VRS.shell(cfg, "seats.html");

    const SLOTS = cfg.slots || [];
    const teams = lineups.teams || [];
    const slotsFor = (team) => SLOTS.filter((slot) => VRS.slotApplies(slot, team));
    const membersOf = (team, key) => ((team.slots || {})[key] || {}).members || [];

    const seatTotal = (team) =>
      slotsFor(team).reduce((n, s) => n + (s.capacity || 1), 0);
    const seatFilled = (team) =>
      slotsFor(team).reduce((n, s) => n + membersOf(team, s.key).length, 0);

    const total = teams.reduce((n, t) => n + seatTotal(t), 0);
    const filled = teams.reduce((n, t) => n + seatFilled(t), 0);
    const racingTeams = teams.filter((t) => t.division === "F1" || t.division === "F2");
    const drivers = racingTeams.reduce((n, t) => n + membersOf(t, "driver").length, 0);
    const ownerless = racingTeams.filter((t) => membersOf(t, "boss").length === 0).length;

    const divisions = (cfg.divisions || ["F1", "F2"]).slice();
    if (!divisions.includes("FIA") && teams.some((t) => t.division === "FIA")) {
      divisions.push("FIA");
    }
    const divisionOrder = (d) => {
      const index = divisions.indexOf(d);
      return index === -1 ? 99 : index;
    };

    const invite = cfg.discordInvite
      ? `<a class="btn primary" href="${VRS.esc(cfg.discordInvite)}" target="_blank" rel="noopener">Join the Discord</a>`
      : "";

    host.innerHTML = `
      <div class="page-head">
        <p class="eyebrow">Signings &amp; vacancies</p>
        <h1>Seat board</h1>
        <p class="lead">Every seat in the league — who holds it and which ones are still
        open. Two drivers per team race; the other nine seats run the team.</p>
      </div>

      <div class="stats" style="margin-bottom:20px">
        <div class="stat"><b>${filled}<small>/${total}</small></b><span>seats filled</span></div>
        <div class="stat"><b>${total - filled}</b><span>seats open</span></div>
        <div class="stat"><b>${drivers}</b><span>drivers signed</span></div>
        <div class="stat"><b>${ownerless}</b><span>teams without an owner</span></div>
      </div>

      <div class="card callout-row">
        <div>
          <p class="eyebrow">How signing works</p>
          <h2>Find a seat. Get signed by a boss or the FIA.</h2>
          <p>A driver does not sign themselves. Tell a team boss or the FIA that you want the
          seat; they post the signing in <code>#signings</code> and the budget moves. Open seats
          are listed below.</p>
        </div>
        <div class="callout-actions">
          ${invite}
          <a class="btn" href="rules.html#signing-up">Signing rules →</a>
        </div>
      </div>

      <div class="filters" role="search" aria-label="Filter seats">
        <label class="field"><span>Division</span>
          <select id="fDivision">
            <option value="">All divisions</option>
            ${divisions
              .map((d) => `<option value="${VRS.esc(d)}">${VRS.esc(d)}</option>`)
              .join("")}
          </select>
        </label>
        <label class="field"><span>Show</span>
          <select id="fState">
            <option value="">Every team</option>
            <option value="open">Teams with open seats</option>
            <option value="full">Teams that are full</option>
          </select>
        </label>
        <button class="btn small ghost" id="fReset" type="button">Clear filters</button>
      </div>

      <p class="small muted" id="shown" style="margin:-8px 0 14px"></p>
      <div class="seatgrid" id="board"></div>`;

    const divisionSelect = document.getElementById("fDivision");
    const stateSelect = document.getElementById("fState");

    function seatLabel(slot, index, capacity) {
      const seats = slot.seats || [];
      if (seats[index]) return seats[index];
      if (seats.length && capacity > seats.length) return `${seats[0]} ${index + 1}`;
      return `Seat ${index + 1}`;
    }

    function card(team) {
      const own = slotsFor(team);
      const filledHere = seatFilled(team);
      const totalHere = seatTotal(team);
      const lines = [];

      for (const slot of own) {
        const members = membersOf(team, slot.key);
        const capacity = Math.max(slot.capacity || 1, members.length);
        members.forEach((member, i) => {
          lines.push(`<div class="seatline">
            <div class="code">${VRS.esc(VRS.slotCode(slot))}</div>
            <div class="role">${VRS.esc(seatLabel(slot, i, capacity))}</div>
            <div class="who">${VRS.esc(member.name)}</div>
          </div>`);
        });
        const open = Math.max(0, capacity - members.length);
        if (open > 0) {
          const label =
            open === 1
              ? seatLabel(slot, members.length, capacity)
              : `${seatLabel(slot, members.length, capacity)} · ${seatLabel(
                  slot,
                  capacity - 1,
                  capacity
                )}`;
          lines.push(`<div class="seatline">
            <div class="code">${VRS.esc(VRS.slotCode(slot))}</div>
            <div class="role">${VRS.esc(label)}</div>
            <div class="who open">${open === 1 ? "open" : `${open} seats open`}</div>
          </div>`);
        }
      }

      const pct = totalHere ? Math.round((filledHere / totalHere) * 100) : 0;
      const color = VRS.colorOf(pal, team.key);
      return `<article class="card seatcard" style="border-top-color:${VRS.esc(color)}">
        <div class="head">
          <div class="name"><a href="team.html?team=${VRS.esc(team.key)}">${VRS.esc(
            team.name
          )}</a><span class="team-code">${VRS.esc(VRS.codeOf(pal, team.key))}</span></div>
          ${VRS.divisionChip(team.division)}
        </div>
        <div class="count">${filledHere} of ${totalHere} seats filled${
          totalHere - filledHere ? ` · ${totalHere - filledHere} open` : " · full"
        }</div>
        <div class="bar"><i style="width:${pct}%;background:${VRS.esc(color)}"></i></div>
        ${lines.join("")}
        <div class="card-foot">
          <a class="text-link" href="team.html?team=${VRS.esc(team.key)}">Team profile →</a>
          <a class="text-link" href="grid.html">Full grid →</a>
        </div>
      </article>`;
    }

    function render() {
      const division = divisionSelect.value;
      const state = stateSelect.value;
      const list = teams
        .filter((t) => !division || t.division === division)
        .filter((t) => {
          if (!state) return true;
          const isFull = seatFilled(t) >= seatTotal(t);
          return state === "full" ? isFull : !isFull;
        })
        .sort(
          (a, b) =>
            divisionOrder(a.division) - divisionOrder(b.division) ||
            seatFilled(b) / Math.max(1, seatTotal(b)) -
              seatFilled(a) / Math.max(1, seatTotal(a)) ||
            a.name.localeCompare(b.name)
        );
      document.getElementById("board").innerHTML =
        list.map(card).join("") ||
        `<div class="card empty-state"><b>No teams match</b><span>Try clearing a filter to see more seats.</span></div>`;
      const shown = document.getElementById("shown");
      if (shown) shown.textContent = `${list.length} of ${teams.length} teams shown`;
    }

    divisionSelect.addEventListener("change", render);
    stateSelect.addEventListener("change", render);
    document.getElementById("fReset").addEventListener("click", () => {
      divisionSelect.value = "";
      stateSelect.value = "";
      render();
    });
    render();
  } catch (error) {
    VRS.fail(host, error);
  }
})();
