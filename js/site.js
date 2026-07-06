/* Shared site behaviour: theme toggle, mobile navigation, small helpers. */

(function () {
    "use strict";

    // --- Theme ------------------------------------------------------------
    // The initial theme is applied by an inline script in <head> to avoid a
    // flash; this wires up the toggle button.
    const root = document.documentElement;

    function applyTheme(theme) {
        root.dataset.theme = theme;
        localStorage.setItem("theme", theme);
        const btn = document.getElementById("theme-toggle");
        if (btn) {
            btn.textContent = theme === "dark" ? "☀️" : "🌙";
            btn.setAttribute("aria-label", theme === "dark" ? "Switch to light theme" : "Switch to dark theme");
        }
    }

    document.addEventListener("DOMContentLoaded", () => {
        applyTheme(root.dataset.theme === "light" ? "light" : "dark");

        const themeBtn = document.getElementById("theme-toggle");
        if (themeBtn) {
            themeBtn.addEventListener("click", () => {
                applyTheme(root.dataset.theme === "dark" ? "light" : "dark");
            });
        }

        // --- Mobile navigation ---------------------------------------------
        const navToggle = document.querySelector(".nav-toggle");
        const navMenu = document.getElementById("site-menu");
        if (navToggle && navMenu) {
            navToggle.addEventListener("click", () => {
                const open = navMenu.classList.toggle("open");
                navToggle.setAttribute("aria-expanded", String(open));
            });
        }

        // --- Highlight current page in the nav -------------------------------
        const page = document.body.dataset.page;
        if (page) {
            document.querySelectorAll('.nav-menu a[data-nav]').forEach((a) => {
                if (a.dataset.nav === page) a.setAttribute("aria-current", "page");
            });
        }
    });

    // --- Shared helpers (exposed on window.Site) ----------------------------
    async function fetchJSON(url) {
        const response = await fetch(url);
        if (!response.ok) throw new Error(`${url}: HTTP ${response.status}`);
        return response.json();
    }

    function escapeHtml(value) {
        return String(value ?? "")
            .replaceAll("&", "&amp;")
            .replaceAll("<", "&lt;")
            .replaceAll(">", "&gt;")
            .replaceAll('"', "&quot;");
    }

    // "dd/mm/yyyy" → Date (or null)
    function parseDate(text) {
        const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec((text || "").trim());
        return m ? new Date(`${m[3]}-${m[2]}-${m[1]}T00:00:00Z`) : null;
    }

    window.Site = { fetchJSON, escapeHtml, parseDate };
})();
