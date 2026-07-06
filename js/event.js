/* Event detail page: loads data/events/{code}.json ({"1": [lines...], ...})
   and renders each episode as a collapsible dialogue transcript. */

document.addEventListener("DOMContentLoaded", () => {
    "use strict";

    const rootEl = document.getElementById("event-root");
    if (!rootEl) return;

    const code = rootEl.dataset.eventCode;
    const hasStory = rootEl.dataset.hasStory === "true";
    const hasJp = rootEl.dataset.hasJp === "true";
    const episodesEl = document.getElementById("episodes");
    const langSwitch = document.getElementById("event-lang");
    const langButtons = langSwitch ? langSwitch.querySelectorAll("[data-lang]") : [];

    // Known character portrait ids per speaker name (img/IconoPj/IC_{id}1.png).
    const SPEAKER_ICONS = {
        "Cid": [100101, 100102, 100103, 100104, 100105, 100106, 100107, 100108],
        "Alpha": [100201, 100202, 100203, 100204, 100205, 100206, 100207],
        "Beta": [100301, 100302, 100303, 100304, 100305, 100306, 100307],
        "Gamma": [100401, 100402, 100403, 100404, 100405, 100406, 100407],
        "Delta": [100501, 100502, 100503, 100504, 100505],
        "Epsilon": [100601, 100602, 100603, 100604, 100605, 100606, 100607],
        "Zeta": [100701, 100702, 100703, 100704, 100705, 100706],
        "Eta": [100801, 100802, 100803, 100804, 100805, 100806, 100807],
        "Nu": [100901, 100902, 100903],
        "Claire": [101201, 101202, 101203, 101204, 101205, 101206],
        "Alexia": [101301, 101302, 101303, 101304, 101305, 101306],
        "Iris": [101401, 101402, 101403],
        "No. 666": [101501, 101502, 101503],
        "Rose": [101501, 101502, 101503, 101504],
        "Sherry": [101601, 101602, 101603],
        "Aurora": [1017051, 101702, 101706],
        "Beatrix": [102001, 102002],
        "Annerose": [102101],
        "Lambda": [102201],
        "Victoria": [102302],
        "Elisabeth": [102401],
        "Yukime": [102501],
        "Subtitle": [1000001],
        "Maximilian": [404701],
        "Po": [4019011],
        "Skel": [4018011],
    };

    function speakerIconId(line) {
        const name = (line.SpeakerName || "").trim();
        if (!name) return 1000001;

        const candidates = SPEAKER_ICONS[name];
        if (candidates) {
            for (const id of candidates) {
                if ((line.LeftCharacter && line.LeftCharacter.ResourceId === id) ||
                    (line.RightCharacter && line.RightCharacter.ResourceId === id) ||
                    (line.CenterCharacter && line.CenterCharacter.ResourceId === id)) {
                    return id;
                }
            }
            return candidates[0];
        }
        return 1000002;
    }

    function renderEpisodes(data) {
        episodesEl.innerHTML = "";

        for (const episodeNumber of Object.keys(data)) {
            const lines = data[episodeNumber];
            if (!Array.isArray(lines)) continue;

            const details = document.createElement("details");
            details.className = "episode";

            const info = lines.find((l) => l.EpisodeText || l.Title) || {};
            const summary = document.createElement("summary");
            summary.textContent = info.Title || `Episode ${episodeNumber}`;
            details.appendChild(summary);

            const dialogue = document.createElement("div");
            dialogue.className = "dialogue";

            for (const line of lines) {
                if (!line.Text) continue;

                const row = document.createElement("div");
                row.className = "dialogue-line";
                const speaker = (line.SpeakerName || "").trim();
                if (!speaker || speaker === "Subtitle") row.classList.add("subtitle");

                const icon = document.createElement("img");
                icon.loading = "lazy";
                icon.alt = "";
                icon.src = `../img/IconoPj/IC_${speakerIconId(line)}1.png`;
                icon.addEventListener("error", () => { icon.style.visibility = "hidden"; }, { once: true });

                const body = document.createElement("div");
                if (speaker && speaker !== "Subtitle") {
                    const name = document.createElement("p");
                    name.className = "speaker";
                    name.textContent = speaker;
                    body.appendChild(name);
                }
                const text = document.createElement("p");
                text.className = "text";
                text.textContent = line.Text;
                body.appendChild(text);

                row.append(icon, body);
                dialogue.appendChild(row);
            }

            details.appendChild(dialogue);
            episodesEl.appendChild(details);
        }

        if (!episodesEl.children.length) {
            episodesEl.innerHTML = '<p class="empty-note">No transcript available for this event.</p>';
        } else {
            episodesEl.firstElementChild.open = true;
        }
    }

    async function loadLanguage(language) {
        langButtons.forEach((btn) => btn.classList.toggle("active", btn.dataset.lang === language));
        episodesEl.innerHTML = '<p class="empty-note">Loading…</p>';

        const dir = language === "jp" ? "events_jp" : "events";
        try {
            const data = await window.Site.fetchJSON(`../data/${dir}/${code}.json`);
            renderEpisodes(data);
        } catch (error) {
            console.error("Failed to load event data:", error);
            episodesEl.innerHTML = '<p class="empty-note">Could not load the transcript.</p>';
        }
    }

    if (!hasStory) {
        episodesEl.innerHTML =
            '<p class="empty-note">The story transcript for this event has not been added to the database yet.</p>';
        return;
    }

    if (langSwitch && hasJp) {
        langSwitch.hidden = false;
        langButtons.forEach((btn) => {
            btn.addEventListener("click", () => {
                if (!btn.classList.contains("active")) loadLanguage(btn.dataset.lang);
            });
        });
    }

    loadLanguage("en");
});
