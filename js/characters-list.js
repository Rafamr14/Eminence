/* Characters index: renders every group and its cards from
   data/characters_index.json, with live search and a quick-jump dropdown. */

document.addEventListener("DOMContentLoaded", () => {
    "use strict";

    const { fetchJSON, escapeHtml } = window.Site;

    const groupsEl = document.getElementById("character-groups");
    const searchEl = document.getElementById("character-search");
    const jumpEl = document.getElementById("group-jump");
    const noResultsEl = document.getElementById("no-results");

    const RARITY_IMAGES = { 1: "Rare_A.png", 2: "Rare_S.png", 3: "Rare_SS_01.png" };

    function characterCard(ch) {
        const badges = [];
        if (RARITY_IMAGES[ch.rarity]) {
            badges.push(`<img class="rarity" src="img/CHroles/${RARITY_IMAGES[ch.rarity]}" alt="Rarity" onerror="this.remove()">`);
        } else {
            badges.push("<span></span>");
        }
        if (ch.attribute && ch.role) {
            badges.push(`<img src="img/CHroles/Color_0${ch.attribute}_${ch.role}.png" alt="" onerror="this.remove()">`);
        }
        return `
<article class="card" data-search="${escapeHtml(`${ch.title} ${ch.fullTitle}`.toLowerCase())}">
    <a href="Characters/${ch.code}.html">
        <div class="card-media">
            <img loading="lazy" src="img/CO/CO_${ch.code}.png" alt="${escapeHtml(ch.fullTitle)}">
            <div class="card-badges">${badges.join("")}</div>
        </div>
        <div class="card-body">
            <h3 class="card-title">${escapeHtml(ch.title)}</h3>
            <p class="card-meta">${ch.date ? "Released " + escapeHtml(ch.date) : ""}</p>
        </div>
    </a>
</article>`;
    }

    function groupSection(group) {
        const art = group.hero
            ? `<img class="group-art" src="${escapeHtml(group.hero)}" alt="" onerror="this.remove()">`
            : "";
        return `
<section class="character-group" id="${escapeHtml(group.id)}" data-name="${escapeHtml(group.name.toLowerCase())}">
    <div class="group-banner">
        <h2>${escapeHtml(group.name)}<span class="count">${group.characters.length} cards</span></h2>
        ${art}
    </div>
    <div class="grid">${group.characters.map(characterCard).join("")}</div>
</section>`;
    }

    fetchJSON("data/characters_index.json").then((data) => {
        groupsEl.innerHTML = data.groups.map(groupSection).join("");

        for (const group of data.groups) {
            const option = document.createElement("option");
            option.value = group.id;
            option.textContent = `${group.name} (${group.characters.length})`;
            jumpEl.appendChild(option);
        }

        jumpEl.addEventListener("change", () => {
            const section = document.getElementById(jumpEl.value);
            if (section) section.scrollIntoView({ behavior: "smooth", block: "start" });
        });

        searchEl.addEventListener("input", () => {
            const query = searchEl.value.trim().toLowerCase();
            let anyVisible = false;

            document.querySelectorAll(".character-group").forEach((section) => {
                const groupMatches = section.dataset.name.includes(query);
                let visibleCards = 0;

                section.querySelectorAll(".card").forEach((card) => {
                    const show = !query || groupMatches || card.dataset.search.includes(query);
                    card.style.display = show ? "" : "none";
                    if (show) visibleCards += 1;
                });

                section.style.display = visibleCards ? "" : "none";
                if (visibleCards) anyVisible = true;
            });

            noResultsEl.hidden = anyVisible;
        });

        // Support #anchor deep links (the old page linked to group ids).
        if (location.hash) {
            const section = document.getElementById(location.hash.slice(1));
            if (section) section.scrollIntoView();
        }
    }).catch((error) => {
        console.error("characters index:", error);
        groupsEl.innerHTML = '<p class="empty-note">Could not load the character list.</p>';
    });
});
