/* Home page: server clock, latest characters and events pulled from the
   JSON indices. */

document.addEventListener("DOMContentLoaded", () => {
    "use strict";

    const { fetchJSON, escapeHtml } = window.Site;

    // --- Server clock (UTC) and daily reset countdown (19:00 UTC) ----------
    const timeEl = document.getElementById("server-time");
    const resetEl = document.getElementById("reset-countdown");

    function pad(n) { return String(n).padStart(2, "0"); }

    function tick() {
        const now = new Date();
        timeEl.textContent =
            `${pad(now.getUTCHours())}:${pad(now.getUTCMinutes())}:${pad(now.getUTCSeconds())}`;

        const reset = new Date(now);
        reset.setUTCHours(19, 0, 0, 0);
        if (reset <= now) reset.setUTCDate(reset.getUTCDate() + 1);

        const diff = Math.floor((reset - now) / 1000);
        const h = Math.floor(diff / 3600);
        const m = Math.floor((diff % 3600) / 60);
        const s = diff % 60;
        resetEl.textContent = `${pad(h)}:${pad(m)}:${pad(s)}`;
    }

    if (timeEl && resetEl) {
        tick();
        setInterval(tick, 1000);
    }

    // --- Latest characters ---------------------------------------------------
    function characterCard(ch, groupName) {
        return `
<article class="card">
    <a href="Characters/${ch.code}.html">
        <div class="card-media"><img loading="lazy" src="img/CO/CO_${ch.code}.png" alt="${escapeHtml(ch.fullTitle)}"></div>
        <div class="card-body">
            <h3 class="card-title">${escapeHtml(ch.title)}</h3>
            <p class="card-meta">${escapeHtml(groupName)}${ch.date ? " · " + escapeHtml(ch.date) : ""}</p>
        </div>
    </a>
</article>`;
    }

    fetchJSON("data/characters_index.json").then((data) => {
        const flat = [];
        for (const group of data.groups) {
            for (const ch of group.characters) flat.push({ ch, groupName: group.name });
        }

        const countEl = document.getElementById("count-characters");
        if (countEl) countEl.textContent = flat.length;

        flat.sort((a, b) => (b.ch.dateIso || "").localeCompare(a.ch.dateIso || ""));
        const target = document.getElementById("latest-characters");
        if (target) {
            target.innerHTML = flat.slice(0, 8)
                .map(({ ch, groupName }) => characterCard(ch, groupName)).join("");
        }
    }).catch((error) => console.error("characters index:", error));

    // --- Latest event stories ------------------------------------------------
    function eventCard(ev) {
        const media = ev.image
            ? `<div class="card-media wide"><img loading="lazy" src="${escapeHtml(ev.image)}" alt=""></div>`
            : `<div class="card-media wide placeholder">${escapeHtml(ev.title)}</div>`;
        return `
<article class="card">
    <a href="events/${ev.code}.html">
        ${media}
        <div class="card-body">
            <h3 class="card-title">${escapeHtml(ev.title)}</h3>
            <p class="card-meta">${ev.hasStory ? "Story transcript available" : "Event"}</p>
        </div>
    </a>
</article>`;
    }

    fetchJSON("data/events_index.json").then((data) => {
        const countEl = document.getElementById("count-events");
        if (countEl) countEl.textContent = data.events.length;

        const target = document.getElementById("latest-events");
        if (target) {
            const withStory = data.events.filter((e) => e.hasStory && e.image);
            target.innerHTML = withStory.slice(0, 4).map(eventCard).join("");
        }
    }).catch((error) => console.error("events index:", error));

    fetchJSON("data/banners_index.json").then((data) => {
        const countEl = document.getElementById("count-banners");
        if (countEl) countEl.textContent = data.banners.length;
    }).catch((error) => console.error("banners index:", error));
});
