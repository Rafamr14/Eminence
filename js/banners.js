/* Banner gallery: renders data/banners_index.json in batches so the page
   stays light even with hundreds of images. */

document.addEventListener("DOMContentLoaded", () => {
    "use strict";

    const { fetchJSON, escapeHtml } = window.Site;

    const gridEl = document.getElementById("banner-grid");
    const loadMoreBtn = document.getElementById("load-more");
    const countEl = document.getElementById("banner-count");

    const BATCH_SIZE = 48;
    let banners = [];
    let rendered = 0;

    function renderBatch() {
        const batch = banners.slice(rendered, rendered + BATCH_SIZE);
        const html = batch.map((src) => `
<article class="card">
    <div class="card-media wide">
        <img loading="lazy" src="${escapeHtml(src)}" alt="Gacha banner" onerror="this.closest('article').remove()">
    </div>
</article>`).join("");
        gridEl.insertAdjacentHTML("beforeend", html);
        rendered += batch.length;
        loadMoreBtn.hidden = rendered >= banners.length;
        loadMoreBtn.textContent = `Load more (${banners.length - rendered} remaining)`;
    }

    fetchJSON("data/banners_index.json").then((data) => {
        banners = [...data.banners].reverse(); // newest ids last in the file
        countEl.textContent = `${banners.length} banners.`;
        renderBatch();
        loadMoreBtn.addEventListener("click", renderBatch);
    }).catch((error) => {
        console.error("banners index:", error);
        gridEl.innerHTML = '<p class="empty-note">Could not load the banner gallery.</p>';
    });
});
