/* The rulebook, readable without Discord. Numbers come from data/config.json. */
(async () => {
  const host = document.getElementById("app");
  try {
    const cfg = await VRS.json("data/config.json");
    const lineups = await VRS.json("data/lineups.json").catch(() => ({ teams: [] }));
    VRS.shell(cfg, "rules.html");

    const fmt = cfg.format || {};
    const money = (n) => {
      const value = Number(n) || 0;
      if (value >= 1000000) {
        return `$${(value / 1000000).toLocaleString("en-US", { maximumFractionDigits: 1 })}M`;
      }
      return `$${value.toLocaleString("en-US")}`;
    };
    const scoring = (cfg.scoring && cfg.scoring.race) || [];
    const fastestLap = (cfg.scoring && cfg.scoring.fastestLap) || 0;
    const polePoints = (cfg.scoring && cfg.scoring.pole) || 0;
    const fees = cfg.entryFees || {};
    const prize = cfg.prizeMoney || [];
    const teams = lineups.teams || [];
    const racing = teams.filter((t) => t.division === "F1" || t.division === "F2");
    const f1Count = racing.filter((t) => t.division === "F1").length;
    const f2Count = racing.filter((t) => t.division === "F2").length;
    const fiaCount = teams.filter((t) => t.division === "FIA").length;

    const toc = [
      ["league", "The league"],
      ["entry", "Entry & money"],
      ["grid", "The grid"],
      ["weekend", "Race weekend"],
      ["points", "Points"],
      ["calendar", "Calendar"],
      ["stewards", "Stewards"],
      ["signing-up", "Signing up"],
    ];

    const pointsChips = scoring
      .map((points, index) => `<span><b>P${index + 1}</b>${VRS.esc(points)}</span>`)
      .join("");
    const prizeChips = prize
      .map((value, index) => `<span><b>P${index + 1}</b>${VRS.esc(money(value))}</span>`)
      .join("");
    const invite = cfg.discordInvite
      ? `<p style="margin-top:14px"><a class="btn primary" href="${VRS.esc(
          cfg.discordInvite
        )}" target="_blank" rel="noopener">Join the Discord</a></p>`
      : "";

    host.innerHTML = `
      <div class="page-head">
        <p class="eyebrow">Rulebook</p>
        <h1>The rules</h1>
        <p class="lead">Everything that decides a race weekend, on one page. If a rule is
        missing here it is not a rule yet.</p>
      </div>

      <div class="rules-layout">
        <nav class="rules-toc" aria-label="Rule sections">
          ${toc.map(([id, label]) => `<a href="#${id}">${VRS.esc(label)}</a>`).join("")}
        </nav>

        <div class="rules">
          <section class="card rule-card" id="league">
            <div class="rule-num" aria-hidden="true">01</div>
            <div>
              <h2>The league</h2>
              <p>Vanta Racing Series is a Roblox racing league run in <b>Formula Venturi 26</b>,
              with two divisions — <b>F1</b> and <b>F2</b> — and ${VRS.esc(
                f1Count
              )} F1 teams plus ${VRS.esc(f2Count)} F2 teams${
                fiaCount ? ", with the FIA running the league" : ""
              }. Every team carries a budget, every signing costs it, and every seat is written down.</p>
              <p>Seats come from Discord roles: the lineup on this site is the same list the
              stewards work from.</p>
            </div>
          </section>

          <section class="card rule-card" id="entry">
            <div class="rule-num" aria-hidden="true">02</div>
            <div>
              <h2>Entry and money</h2>
              <div class="kv">
                <span>F1 entry</span><b>${VRS.esc(money(fees.F1 || 0))}</b>
                <span>F2 entry</span><b>${VRS.esc(money(fees.F2 || 0))}</b>
                <span>Team boss seat</span><b>${VRS.esc(money(fees.boss || 0))}</b>
              </div>
              <p>Prize money is paid by finishing position:</p>
              <div class="chips-row">${prizeChips}</div>
            </div>
          </section>

          <section class="card rule-card" id="grid">
            <div class="rule-num" aria-hidden="true">03</div>
            <div>
              <h2>The grid</h2>
              <p>Each team has <b>eleven seats</b>: owner, team principal, engineer, two
              drivers, two reserves and four pit crew.</p>
              <p>Only the <b>two drivers</b> race. A Roblox server holds 50 players including
              the FIA and the host, which is exactly one full field of drivers plus the desk —
              the other nine seats are the team behind the car.</p>
              <p>Teams without an owner are run by the <b>FIA</b> until someone buys them.</p>
            </div>
          </section>

          <section class="card rule-card" id="weekend">
            <div class="rule-num" aria-hidden="true">04</div>
            <div>
              <h2>A race weekend</h2>
              <div class="kv">
                <span>Day</span><b>${VRS.esc(fmt.raceDay || "Saturday")}</b>
                <span>Qualifying</span><b>${VRS.esc(fmt.qualiStart || "15:00 UTC")} · ${VRS.esc(
      fmt.qualiMinutes || 10
    )} minutes</b>
                <span>Race</span><b>~${VRS.esc(fmt.raceMinutes || 20)} minutes</b>
                <span>Pre-season test race</span><b>~${VRS.esc(
                  fmt.testRaceMinutes || 15
                )} minutes</b>
              </div>
              <p>Qualifying is one session and your <b>best lap counts</b>. The grid is set
              from it directly.</p>
            </div>
          </section>

          <section class="card rule-card" id="points">
            <div class="rule-num" aria-hidden="true">05</div>
            <div>
              <h2>Points</h2>
              <div class="chips-row">${pointsChips}</div>
              <p>Points go to the top ten, plus <b>${VRS.esc(fastestLap)}</b> for the fastest
              lap${polePoints ? `, and <b>${VRS.esc(polePoints)}</b> for pole` : ""}.</p>
              <p>${
                polePoints ? "" : "No points for pole. "
              }A team that fields no driver is a <b>DNS</b> and scores nothing.</p>
            </div>
          </section>

          <section class="card rule-card" id="calendar">
            <div class="rule-num" aria-hidden="true">06</div>
            <div>
              <h2>Calendar and rhythm</h2>
              <p>Races run in blocks of two with a <b>free week</b> between them. The free week
              is also the <b>transfer window</b> — the only time a driver may change teams.</p>
              <p>Dates are published once the grid is there. The calendar is the track list
              until then, and further rounds may be added. <a href="schedule.html">See the calendar →</a></p>
            </div>
          </section>

          <section class="card rule-card" id="stewards">
            <div class="rule-num" aria-hidden="true">07</div>
            <div>
              <h2>Stewards</h2>
              <p>Incidents are investigated by the stewards, and every penalty is published in
              the FIA channel and on this site — nothing is decided in private.</p>
              <p>Decisions appear on the <a href="races.html">race centre</a> and on the
              <a href="news.html">news page</a>.</p>
            </div>
          </section>

          <section class="card rule-card" id="signing-up">
            <div class="rule-num" aria-hidden="true">08</div>
            <div>
              <h2>Signing up</h2>
              <p>A driver does <b>not</b> sign himself. Tell a <b>team boss</b> or the
              <b>FIA</b> that you want the seat; they post the signing in
              <code>#signings</code> and the budget moves. Only the FIA and team bosses can
              sign.</p>
              <p>Open seats are on the <a href="seats.html">seat board</a> — every team, every
              seat, and who already holds it.</p>
              ${invite}
            </div>
          </section>
        </div>
      </div>`;
  } catch (error) {
    VRS.fail(host, error);
  }
})();
