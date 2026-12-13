// Meter & Margin (placeholder name) — site script. Keep it small; the site must work without it.
document.querySelectorAll("[data-year]").forEach(el => { el.textContent = new Date().getFullYear(); });
