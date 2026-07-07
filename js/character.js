/* Character detail page: loads data/characters/{code}.json (+ _jp variant),
   renders the stats table, skill cards with level-dependent values, and the
   rarity / attribute badges next to the title. */

document.addEventListener("DOMContentLoaded", () => {
    "use strict";

    const rootEl = document.getElementById("character-root");
    if (!rootEl) return;

    const code = rootEl.dataset.characterCode;
    const titleRow = document.getElementById("title-row");
    const artEl = document.getElementById("character-art");
    const statsBody = document.getElementById("stats-body");
    const skillsList = document.getElementById("skills-list");
    const awakenList = document.getElementById("awaken-list");
    const levelSlider = document.getElementById("level-slider");
    const levelValue = document.getElementById("level-value");
    const langButtons = document.querySelectorAll(".lang-switch [data-lang]");

    const { escapeHtml } = window.Site;

    const STAT_KEYS = [
        "Health", "PhysicalAttack", "MagicAttack", "PhysicalDefense", "MagicDefense",
        "SpecialPoint", "CriticalChance.Percent", "CriticalMultiplier.Percent",
        "CriticalResistance.Percent", "RecoveryHealth", "RecoverySpecialPoint",
        "DrainHealth.Percent", "GainHeal.Percent", "GainSpecialPoint.Percent",
        "SpecialPointReduction.Percent", "Dodge.Percent", "Accuracy.Percent",
        "AttackRange", "HealthPerLevel", "PhysicalAttackPerLevel", "MagicAttackPerLevel",
        "PhysicalDefensePerLevel", "MagicDefensePerLevel",
    ];

    const RARITY_IMAGES = { 1: "Rare_A.png", 2: "Rare_S.png", 3: "Rare_SS_01.png" };
    const RARITY_LABELS = { 3: "SS", 4: "SS+", 5: "SS++" };

    let skillsToUpdate = [];

    if (artEl) {
        artEl.addEventListener("error", () => { artEl.hidden = true; }, { once: true });
    }

    function resolvePath(obj, path) {
        return path.split(".").reduce((acc, part) => (acc == null ? acc : acc[part]), obj);
    }

    function prettyStatName(key) {
        return key.replace(".Percent", "").replace(/([a-z])([A-Z])/g, "$1 $2");
    }

    const TILE_STATS = [
        ["Health", "HP"],
        ["PhysicalAttack", "Physical ATK"],
        ["MagicAttack", "Magic ATK"],
        ["PhysicalDefense", "Physical DEF"],
        ["MagicDefense", "Magic DEF"],
        ["CriticalMultiplier.Percent", "Crit multiplier"],
    ];

    function renderStatTiles(characters) {
        const tilesEl = document.getElementById("stat-tiles");
        if (!tilesEl) return;

        // Show the highest available rarity as the headline numbers.
        const best = characters.reduce((a, b) => (b.Rarity > a.Rarity ? b : a), characters[0]);
        const rarityLabel = RARITY_LABELS[best.Rarity] ?? best.Rarity;

        tilesEl.innerHTML = TILE_STATS.map(([key, label]) => {
            let value = resolvePath(best, key);
            if (value === undefined || value === null) value = "—";
            if (key.endsWith(".Percent") && value !== "—") value = `${value}%`;
            return `
<div class="stat-tile">
    <div class="label">${escapeHtml(label)}</div>
    <div class="value">${escapeHtml(value)}</div>
    <div class="hint">at rarity ${escapeHtml(rarityLabel)}</div>
</div>`;
        }).join("");
    }

    function renderStats(characters) {
        const header = ["<tr><th>Stat</th>"];
        characters.forEach((ch) => {
            header.push(`<th class="num">Rarity ${RARITY_LABELS[ch.Rarity] ?? ch.Rarity}</th>`);
        });
        header.push("</tr>");

        const rows = STAT_KEYS.map((key) => {
            const cells = characters.map((ch) => {
                const value = resolvePath(ch, key);
                return `<td class="num">${value !== undefined && value !== null ? escapeHtml(value) : "—"}</td>`;
            });
            return `<tr><td><strong>${escapeHtml(prettyStatName(key))}</strong></td>${cells.join("")}</tr>`;
        });

        statsBody.innerHTML = header.join("") + rows.join("");
    }

    function renderBadges(info) {
        titleRow.querySelectorAll("img.title-badge").forEach((img) => img.remove());

        const addBadge = (src, alt, height) => {
            const img = document.createElement("img");
            img.src = src;
            img.alt = alt;
            img.className = "title-badge";
            if (height) img.style.height = `${height}px`;
            img.addEventListener("error", () => img.remove(), { once: true });
            titleRow.appendChild(img);
        };

        if (RARITY_IMAGES[info.DefaultRarity]) {
            addBadge(`../img/CHroles/${RARITY_IMAGES[info.DefaultRarity]}`, `Rarity ${info.DefaultRarity}`, 40);
        }
        if (info.Attribute && info.Role) {
            addBadge(`../img/CHroles/Color_0${info.Attribute}_${info.Role}.png`, "Attribute and role", 44);
        }
    }

    function skillCard(mainSkill) {
        const card = document.createElement("article");
        card.className = "skill-card";

        const icon = document.createElement("img");
        icon.alt = "";
        icon.src = mainSkill.SkillIconCode
            ? `../img/SkillIcon/BI_${String(mainSkill.SkillIconCode).padStart(7, "0")}.png`
            : "../img/SkillIcon/default_icon.png";
        icon.addEventListener("error", () => { icon.src = "../img/SkillIcon/default_icon.png"; }, { once: true });

        const body = document.createElement("div");
        const name = document.createElement("h3");
        name.className = "skill-name";
        name.textContent = mainSkill.Name || "Unknown skill";
        const desc = document.createElement("p");
        desc.className = "skill-desc";
        desc.innerHTML = mainSkill.Description || "No description";

        body.append(name, desc);
        card.append(icon, body);
        return { card, desc };
    }

    function renderSkills(skills, skillPowerMappings) {
        skillsList.innerHTML = "";
        awakenList.innerHTML = "";
        skillsToUpdate = [];

        const byCode = new Map();
        for (const skill of skills) {
            const skillCode = skill.Code || skill.SkillCode || skill.PassiveSkillCode;
            if (!skillCode) continue;
            if (!byCode.has(skillCode)) byCode.set(skillCode, []);
            byCode.get(skillCode).push(skill);
        }

        for (const [skillCode, group] of byCode) {
            const mainSkill = group.find((s) => s.Name && s.Description);
            if (!mainSkill) continue;

            // Second-to-last digit selects the column: 0x = skill, 1x = awaken dupe.
            const marker = String(skillCode).slice(-2)[0];
            const target = marker === "0" ? skillsList : marker === "1" ? awakenList : null;
            if (!target) continue;

            const { card, desc } = skillCard(mainSkill);
            target.appendChild(card);

            const mapping = skillPowerMappings[skillCode];
            if (!mapping) continue;

            const powers = {};
            for (const [placeholder, powerCode] of Object.entries(mapping)) {
                const entry = group.find((s) => s.SkillPowerCode === parseInt(powerCode, 10));
                powers[placeholder] = entry && entry.SkillPowers ? entry.SkillPowers : [];
            }

            skillsToUpdate.push({
                descEl: desc,
                originalDescription: mainSkill.Description || "No description",
                powers,
            });
        }

        if (!skillsList.children.length) skillsList.innerHTML = '<p class="empty-note">No skill data.</p>';
        if (!awakenList.children.length) awakenList.innerHTML = '<p class="empty-note">No awaken data.</p>';
    }

    function formatPower(powerObj) {
        let value = powerObj.Power;
        if (powerObj.IsPercent) value *= 100;
        const text = powerObj.IsPercent ? `${value.toFixed(2)}%` : value.toFixed(2);
        return `<span class="skill-value">${text}</span>`;
    }

    function updateSkillDescriptions(level) {
        for (const skill of skillsToUpdate) {
            let description = skill.originalDescription;
            for (const [placeholder, powerArray] of Object.entries(skill.powers)) {
                let powerObj = null;
                if (powerArray.length === 1 && powerArray[0].Level === 1) {
                    powerObj = powerArray[0];
                } else if (powerArray.length > 0) {
                    powerObj = powerArray.find((p) => p.Level === level) || null;
                }
                if (powerObj) {
                    description = description.replaceAll(`{${placeholder}}`, formatPower(powerObj));
                }
            }
            skill.descEl.innerHTML = description;
        }
    }

    async function loadData(language) {
        statsBody.innerHTML = "";
        skillsList.innerHTML = '<p class="empty-note">Loading…</p>';
        awakenList.innerHTML = "";

        langButtons.forEach((btn) => btn.classList.toggle("active", btn.dataset.lang === language));

        const suffix = language === "jp" ? "_jp" : "";
        try {
            const [characterData, skillPowerMappings] = await Promise.all([
                window.Site.fetchJSON(`../data/characters/${code}${suffix}.json`),
                window.Site.fetchJSON("../data/skills/skill_power_mappings.json"),
            ]);

            const rarities = (characterData.Characters || []).filter(
                (ch) => ch.CharacterCode === parseInt(code, 10)
            );
            if (rarities.length) {
                renderStatTiles(rarities);
                renderStats(rarities);
            }

            if (characterData.Characters && characterData.Characters[0]) {
                renderBadges(characterData.Characters[0]);
            }

            renderSkills(characterData.Skills || [], skillPowerMappings);
            updateSkillDescriptions(parseInt(levelSlider.value, 10) || 1);
        } catch (error) {
            console.error("Failed to load character data:", error);
            skillsList.innerHTML = '<p class="empty-note">Could not load character data.</p>';
        }
    }

    levelSlider.addEventListener("input", (event) => {
        const level = parseInt(event.target.value, 10);
        levelValue.textContent = level;
        updateSkillDescriptions(level);
    });

    langButtons.forEach((btn) => {
        btn.addEventListener("click", () => {
            if (!btn.classList.contains("active")) loadData(btn.dataset.lang);
        });
    });

    loadData("en");
});
