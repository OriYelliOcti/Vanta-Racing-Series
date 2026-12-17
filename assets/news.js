/* News: every announcement published to data/news.json, on its own tab. */
(async () => {
  const host = document.getElementById("app");
  try {
    const cfg = await VRS.json("data/config.json");
    const news = await VRS.json("data/news.json").catch(() => ({ items: [] }));
    VRS.shell(cfg, "news.html");

    const items = (news.items || [])
      .slice()
      .sort((a, b) => String(b.at || "").localeCompare(String(a.at || "")));

    const paragraphs = (body) =>
      String(body || "")
        .split(/\n\s*\n/)
        .map((part) => part.trim())
        .filter(Boolean)
        .map((part) => `<p>${VRS.esc(part).replace(/\n/g, "<br>")}</p>`)
        .join("");

    const readTime = (body) => {
      const words = String(body || "").trim().split(/\s+/).filter(Boolean).length;
      return `${Math.max(1, Math.round(words / 200))} min read`;
    };

    const meta = (item, index) => `
      <div class="story-meta">
        <span class="story-index">${String(index + 1).padStart(2, "0")}</span>
        <span>${VRS.esc(VRS.dateLabel(item.at))}</span>
        ${item.by ? `<span class="sep">·</span><span>${VRS.esc(item.by)}</span>` : ""}
        <span class="sep">·</span><span>${VRS.esc(readTime(item.body))}</span>
      </div>`;

    const media = (item, className) =>
      item.image
        ? `<div class="${className}"><img src="${VRS.esc(item.image)}"
             alt="${VRS.esc(item.imageAlt || "")}" loading="lazy"></div>`
        : "";

    const latest = items.length ? VRS.dateLabel(items[0].at) : "";
    const invite = cfg.discordInvite
      ? `<a class="btn primary" href="${VRS.esc(cfg.discordInvite)}" target="_blank" rel="noopener">Join the Discord</a>`
      : "";

    let content = "";
    if (!items.length) {
      content = `<div class="card empty-state">
        <b>No news yet</b>
        <span>Nothing has been published. The stewards write announcements in the FIA desk.</span>
      </div>`;
    } else {
      const [featured, ...rest] = items;
      content = `
        <article class="card featured-story${featured.image ? "" : " no-media"}">
          ${media(featured, "featured-media")}
          <div class="featured-body">
            ${meta(featured, 0)}
            <h2>${VRS.esc(featured.title || "Announcement")}</h2>
            <div class="story-body">${paragraphs(featured.body)}</div>
          </div>
        </article>
        ${
          rest.length
            ? `<div class="news-list">${rest
                .map(
                  (item, index) => `<article class="card news-card">
                    ${media(item, "news-card-media")}
                    ${meta(item, index + 1)}
                    <h3>${VRS.esc(item.title || "Announcement")}</h3>
                    <div class="story-body">${paragraphs(item.body)}</div>
                  </article>`
                )
                .join("")}</div>`
            : ""
        }`;
    }

    host.innerHTML = `
      <div class="page-head">
        <div class="page-head-row">
          <div>
            <p class="eyebrow">Paddock briefing</p>
            <h1>News</h1>
            <p class="lead">Announcements from the stewards — signings, calendar changes,
            session times and rulings that need more than a line.</p>
          </div>
          <div class="page-head-actions">
            <span class="pill"><b>${items.length}</b> ${items.length === 1 ? "story" : "stories"}${
              latest ? ` · latest ${VRS.esc(latest)}` : ""
            }</span>
          </div>
        </div>
      </div>
      ${content}
      <div class="join-band">
        <div>
          <h2>Never miss a briefing</h2>
          <p>Race updates, session times and signings land in Discord first. The News tab keeps the record.</p>
        </div>
        ${invite}
      </div>`;
  } catch (error) {
    VRS.fail(host, error);
  }
})();
