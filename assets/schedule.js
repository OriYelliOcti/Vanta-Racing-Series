/* Calendar: the confirmed circuits, in round order. */
(async () => {
  const host = document.getElementById("app");
  try {
    const cfg = await VRS.json("data/config.json");
    const schedule = await VRS.json("data/schedule.json");
    VRS.shell(cfg, "schedule.html");

    const rounds = (schedule.rounds || []).slice().sort((a, b) => a.round - b.round);
    const note = schedule._note || "Further rounds may be added.";
    const fmt = cfg.format || {};
    const divisions = (cfg.divisions || ["F1", "F2"]).join(" / ");
    const invite = cfg.discordInvite
      ? `<a class="btn primary" href="${VRS.esc(cfg.discordInvite)}" target="_blank" rel="noopener">Get dates in Discord</a>`
      : "";

    host.innerHTML = `
      <div class="page-head">
        <p class="eyebrow">Season ${VRS.esc(cfg.season || "")}</p>
        <h1>Calendar</h1>
        <p class="lead">The ${rounds.length} confirmed rounds of the ${VRS.esc(
          cfg.season || ""
        )} season. Dates and start times are announced in Discord before each
        round; every round runs on the same F1 and F2 weekend format.</p>
      </div>

      <div class="weekend-strip" aria-label="Weekend format">
        <div><small>Race day</small><b>${VRS.esc(fmt.raceDay || "Saturday")}</b></div>
        <div><small>Qualifying</small><b>${VRS.esc(fmt.qualiStart || "15:00 UTC")} · ${VRS.esc(
          fmt.qualiMinutes || 10
        )} min</b></div>
        <div><small>Race</small><b>~${VRS.esc(fmt.raceMinutes || 20)} min</b></div>
        <div><small>Divisions</small><b>${VRS.esc(divisions)}</b></div>
      </div>

      <div class="circuits">
        ${
          rounds.length
            ? rounds
                .map(
                  (r) => `<article class="card circuit">
                    <span class="round-ghost" aria-hidden="true">${String(r.round).padStart(
                      2,
                      "0"
                    )}</span>
                    <div class="circuit-top">
                      <span class="flag-tile" aria-hidden="true">${VRS.esc(
                        VRS.countryCode(r.country)
                      )}</span>
                      <span class="round-label">Round ${VRS.esc(r.round)}</span>
                    </div>
                    <h3>${VRS.esc(r.circuit || "TBA")}</h3>
                    <p class="country">${VRS.esc(r.country || "")}</p>
                    <div class="circuit-foot">
                      <span class="chip">${VRS.esc(divisions)}</span>
                      <span class="small muted">Date in Discord</span>
                    </div>
                  </article>`
                )
                .join("")
            : `<div class="card empty-state"><b>No rounds yet</b><span>The calendar will appear here when it is published.</span></div>`
        }
      </div>

      <p class="small muted" style="margin-top:16px">${VRS.esc(note)}</p>

      <div class="join-band">
        <div>
          <h2>Dates drop in Discord first</h2>
          <p>Session times, server details and any calendar changes are announced before each round.</p>
        </div>
        ${invite}
      </div>`;
  } catch (error) {
    VRS.fail(host, error);
  }
})();
