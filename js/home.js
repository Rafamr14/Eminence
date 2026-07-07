/* Home page: server clock and reset countdown, active events with live
   timers (data/live_events.json), latest characters and event stories. */

document.addEventListener("DOMContentLoaded", () => {
    "use strict";

    const { fetchJSON, escapeHtml } = window.Site;

    function pad(n) { return String(n).padStart(2, "0"); }

    // --- Server clock (UTC) and daily reset countdown (19:00 UTC) ----------
    const timeEl = document.getElementById("server-time");
    const resetEl = document.getElementById("reset-countdown");

    function tickClock() {
        const now = new Date();
        timeEl.textContent =
            `${pad(now.getUTCHours())}:${pad(now.getUTCMinutes())}:${pad(now.getUTCSeconds())}`;

        const reset = new Date(now);
        reset.setUTCHours(19, 0, 0, 0);
        if (reset <= now) reset.setUTCDate(reset.getUTCDate() + 1);

        const diff = Math.floor((reset - now) / 1000);
        resetEl.textContent =
            `${pad(Math.floor(diff / 3600))}:${pad(Math.floor((diff % 3600) / 60))}:${pad(diff % 60)}`;
    }

    if (timeEl && resetEl) {
        tickClock();
        setInterval(tickClock, 1000);
    }

    // --- Active events with live countdowns --------------------------------
    const liveEl = document.getElementById("live-events");

    function formatDuration(ms) {
        const total = Math.floor(ms / 1000);
        const days = Math.floor(total / 86400);
        const h = pad(Math.floor((total % 86400) / 3600));
        const m = pad(Math.floor((total % 3600) / 60));
        const s = pad(total % 60);
        return days > 0 ? `${days}d ${h}:${m}:${s}` : `${h}:${m}:${s}`;
    }

    function shortDate(iso) {
        const d = new Date(iso);
        return `${pad(d.getUTCDate())}/${pad(d.getUTCMonth() + 1)}/${d.getUTCFullYear()}`;
    }

    function renderLiveEvents(events) {
        if (!events.length) {
            liveEl.innerHTML = '<p class="empty-note" style="padding:0.5rem 0">No active events right now.</p>';
            return;
        }

        liveEl.innerHTML = events.map((ev, i) => {
            const media = ev.image
                ? `<div class="live-media"><img loading="lazy" src="${escapeHtml(ev.image)}" alt="" onerror="this.closest('.live-media').remove()"></div>`
                : "";
            const tag = ev.link ? "a" : "div";
            const href = ev.link ? ` href="${escapeHtml(ev.link)}"` : "";
            return `
<${tag} class="live-event"${href} data-live-index="${i}">
    ${media}
    <div class="live-body">
        <p class="live-title">${escapeHtml(ev.title)}</p>
        <p class="live-range">${shortDate(ev.start)} → ${shortDate(ev.end)} UTC</p>
        <p class="timer">—</p>
    </div>
</${tag}>`;
        }).join("");

        function tickTimers() {
            const now = Date.now();
            liveEl.querySelectorAll("[data-live-index]").forEach((el) => {
                const ev = events[Number(el.dataset.liveIndex)];
                const start = Date.parse(ev.start);
                const end = Date.parse(ev.end);
                const timer = el.querySelector(".timer");

                el.classList.remove("upcoming", "active", "ended");
                if (now < start) {
                    el.classList.add("upcoming");
                    timer.textContent = `Starts in ${formatDuration(start - now)}`;
                } else if (now < end) {
                    el.classList.add("active");
                    timer.textContent = `Ends in ${formatDuration(end - now)}`;
                } else {
                    el.classList.add("ended");
                    timer.textContent = "Ended";
                }
            });
        }

        tickTimers();
        setInterval(tickTimers, 1000);
    }

    if (liveEl) {
        fetchJSON("data/live_events.json").then((data) => {
            // Active and upcoming first (soonest deadline on top), ended last.
            const now = Date.now();
            const events = [...(data.events || [])].sort((a, b) => {
                const aEnded = now >= Date.parse(a.end);
                const bEnded = now >= Date.parse(b.end);
                if (aEnded !== bEnded) return aEnded ? 1 : -1;
                return Date.parse(a.end) - Date.parse(b.end);
            });
            renderLiveEvents(events);
        }).catch((error) => {
            console.error("live events:", error);
            liveEl.innerHTML = '<p class="empty-note" style="padding:0.5rem 0">Could not load events.</p>';
        });
    }

    // --- Latest characters (horizontal strip) -------------------------------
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
            target.innerHTML = flat.slice(0, 12).map(({ ch, groupName }) => `
<a class="card-overlay" href="Characters/${ch.code}.html">
    <img loading="lazy" src="img/CO/CO_${ch.code}.png" alt="${escapeHtml(ch.fullTitle)}">
    <div class="overlay-caption">
        <p class="name">${escapeHtml(ch.title)}</p>
        <p class="sub">${escapeHtml(groupName)}${ch.date ? " · " + escapeHtml(ch.date) : ""}</p>
    </div>
</a>`).join("");
        }
    }).catch((error) => console.error("characters index:", error));

    // --- Event stories -------------------------------------------------------
    fetchJSON("data/events_index.json").then((data) => {
        const countEl = document.getElementById("count-events");
        if (countEl) countEl.textContent = data.events.length;

        const target = document.getElementById("latest-events");
        if (target) {
            const withStory = data.events.filter((e) => e.hasStory && e.image);
            target.innerHTML = withStory.slice(0, 4).map((ev) => `
<article class="card">
    <a href="events/${ev.code}.html">
        <div class="card-media wide"><img loading="lazy" src="${escapeHtml(ev.image)}" alt=""></div>
        <div class="card-body">
            <h3 class="card-title">${escapeHtml(ev.title)}</h3>
            <p class="card-meta">Story transcript available</p>
        </div>
    </a>
</article>`).join("");
        }
    }).catch((error) => console.error("events index:", error));

    fetchJSON("data/banners_index.json").then((data) => {
        const countEl = document.getElementById("count-banners");
        if (countEl) countEl.textContent = data.banners.length;
    }).catch((error) => console.error("banners index:", error));
});
