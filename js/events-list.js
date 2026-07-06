/* Events index: renders data/events_index.json with search and a
   "with transcript" filter. */

document.addEventListener("DOMContentLoaded", () => {
    "use strict";

    const { fetchJSON, escapeHtml } = window.Site;

    const gridEl = document.getElementById("event-grid");
    const searchEl = document.getElementById("event-search");
    const filterButtons = document.querySelectorAll("#event-filters .chip");
    const noResultsEl = document.getElementById("no-results");

    let activeFilter = "all";

    function eventCard(ev) {
        const media = ev.image
            ? `<div class="card-media wide"><img loading="lazy" src="${escapeHtml(ev.image)}" alt="" onerror="this.parentElement.outerHTML='<div class=\\'card-media wide placeholder\\'>${escapeHtml(ev.title)}</div>'"></div>`
            : `<div class="card-media wide placeholder">${escapeHtml(ev.title)}</div>`;
        const meta = [];
        if (ev.date) meta.push(escapeHtml(ev.date));
        const badge = ev.hasStory ? '<span class="badge">Transcript</span>' : "";
        return `
<article class="card" data-search="${escapeHtml(ev.title.toLowerCase())}" data-story="${ev.hasStory}">
    <a href="events/${ev.code}.html">
        ${media}
        <div class="card-body">
            <h3 class="card-title">${escapeHtml(ev.title)}</h3>
            <p class="card-meta">${meta.join(" · ")}${meta.length && badge ? " " : ""}${badge}</p>
        </div>
    </a>
</article>`;
    }

    function applyFilters() {
        const query = searchEl.value.trim().toLowerCase();
        let anyVisible = false;

        gridEl.querySelectorAll(".card").forEach((card) => {
            const matchesQuery = !query || card.dataset.search.includes(query);
            const matchesFilter = activeFilter === "all" || card.dataset.story === "true";
            const show = matchesQuery && matchesFilter;
            card.style.display = show ? "" : "none";
            if (show) anyVisible = true;
        });

        noResultsEl.hidden = anyVisible;
    }

    fetchJSON("data/events_index.json").then((data) => {
        // Transcribed events first, then the rest (both already newest-first).
        const events = [...data.events].sort(
            (a, b) => Number(b.hasStory) - Number(a.hasStory)
        );
        gridEl.innerHTML = events.map(eventCard).join("");

        searchEl.addEventListener("input", applyFilters);
        filterButtons.forEach((btn) => {
            btn.addEventListener("click", () => {
                filterButtons.forEach((b) => b.classList.toggle("active", b === btn));
                activeFilter = btn.dataset.filter;
                applyFilters();
            });
        });
    }).catch((error) => {
        console.error("events index:", error);
        gridEl.innerHTML = '<p class="empty-note">Could not load the event list.</p>';
    });
});
