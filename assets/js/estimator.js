// Utility waste estimator (home page).
// All the assumptions live in ASSUMPTIONS below. Change them there and nowhere else.
// See "Estimator assumptions" in 060 MARKETING/POSITIONING - Dec 2026.md.

(function () {
  "use strict";

  const ASSUMPTIONS = {
    // Share of annual utility spend lost to each kind of waste, as [low, high].
    rates: {
      billing: [0.01, 0.03], // billing errors, duplicate or wrong charges, late fees, taxes on exempt accounts
      rates:   [0.02, 0.04], // wrong rate schedule, demand set too high, supply price above market
      usage:   [0.03, 0.08], // leaks, equipment left running, usage drifting up unnoticed
    },
    // How much of that waste is likely still there, given who checks the bills today.
    practice: { none: 1.0, glance: 0.85, detail: 0.6 },
    // Years of past billing errors that can often still be claimed back.
    lookbackYears: 2,
    // Per-type notes shown under the result. These describe the building type, not the visitor's buildings.
    typeNotes: {
      apartments: "Common in apartment portfolios: hidden water leaks, and sewer charged on water that never reaches the sewer.",
      office:     "Common in office portfolios: demand charges set by one bad month, and systems running nights and weekends.",
      senior:     "Common in senior living and healthcare: round-the-clock loads that creep up, and accounts billed on the wrong rate.",
      hotel:      "Common in hotel portfolios: heavy hot-water and laundry use, and paying for full occupancy in slow months.",
      retail:     "Common in retail and branch portfolios: closed or idle sites still billed, and many small accounts nobody reviews.",
      mixed:      "Common in mixed portfolios: dozens of accounts on different rates, with nobody owning the whole picture.",
    },
  };

  const form = document.getElementById("estimator");
  if (!form) return;
  form.hidden = false;

  const $ = (sel, root = form) => root.querySelector(sel);
  const $$ = (sel, root = form) => Array.from(root.querySelectorAll(sel));
  const steps = $$("[data-step]");
  const spendInput = $("#spend");
  const spendError = $("#spend-error");
  const stepNow = $("[data-step-now]");
  const progress = $(".est-progress");
  let current = 1;

  const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });

  // Round to a sensible precision so the estimate doesn't look falsely exact.
  function roundNice(n) {
    if (n >= 100000) return Math.round(n / 5000) * 5000;
    if (n >= 10000) return Math.round(n / 1000) * 1000;
    return Math.round(n / 100) * 100;
  }
  const money = (n) => usd.format(roundNice(n));

  function parseSpend() {
    const raw = (spendInput.value || "").toLowerCase().replace(/[$,\s]/g, "");
    if (!raw) return NaN;
    const m = raw.match(/^(\d+(?:\.\d+)?)(k|m)?$/);
    if (!m) return NaN;
    return parseFloat(m[1]) * (m[2] === "m" ? 1e6 : m[2] === "k" ? 1e3 : 1);
  }

  const value = (name) => (form.querySelector(`input[name="${name}"]:checked`) || {}).value;

  function annualSpend() {
    const n = parseSpend();
    return value("period") === "month" ? n * 12 : n;
  }

  function show(step) {
    steps.forEach((el) => { el.hidden = el.dataset.step !== String(step); });
    current = step;
    progress.hidden = step === "result";
    if (step !== "result") stepNow.textContent = step;
    const target = step === "result" ? $(".est-result") : $(`[data-step="${step}"] legend`);
    if (target && target.focus) { target.setAttribute("tabindex", "-1"); target.focus({ preventScroll: true }); }
    // Only scroll if the top of the estimator has gone off screen.
    const section = document.getElementById("estimate");
    if (section.getBoundingClientRect().top < 0) {
      const smooth = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      section.scrollIntoView({ behavior: smooth ? "smooth" : "auto", block: "start" });
    }
  }

  function validateSpend() {
    const n = annualSpend();
    if (!isFinite(n) || n <= 0) {
      spendError.textContent = "Enter a dollar amount, for example 500,000.";
      spendInput.setAttribute("aria-invalid", "true");
      spendInput.focus();
      return false;
    }
    spendError.textContent = "";
    spendInput.removeAttribute("aria-invalid");
    return true;
  }

  function calculate() {
    const spend = annualSpend();
    const factor = ASSUMPTIONS.practice[value("practice")] ?? 1;
    const buildings = parseInt(value("buildings"), 10) || 5;
    const out = { cats: {}, low: 0, high: 0 };
    for (const [cat, [lo, hi]] of Object.entries(ASSUMPTIONS.rates)) {
      const low = spend * lo * factor;
      const high = spend * hi * factor;
      out.cats[cat] = { low, high };
      out.low += low;
      out.high += high;
    }
    out.perBuilding = ((out.low + out.high) / 2) / buildings;
    out.lookback = out.cats.billing.high * ASSUMPTIONS.lookbackYears;
    out.typeNote = ASSUMPTIONS.typeNotes[value("type")] || "";
    return out;
  }

  function render(r) {
    $('[data-out="low"]').textContent = money(r.low);
    $('[data-out="high"]').textContent = money(r.high);
    $('[data-out="perBuilding"]').textContent = money(r.perBuilding);
    $('[data-out="lookback"]').textContent = money(r.lookback);
    $('[data-out="typeNote"]').textContent = r.typeNote;
    const maxHigh = Math.max(...Object.values(r.cats).map((c) => c.high));
    for (const [cat, c] of Object.entries(r.cats)) {
      const li = $(`[data-cat="${cat}"]`);
      li.querySelector(".cat-amt").textContent = `${money(c.low)} to ${money(c.high)}`;
      li.querySelector(".cat-bar span").style.width = `${(c.high / maxHigh) * 100}%`;
    }
  }

  // Format the number as the visitor types (commas), keeping k/m shorthand.
  spendInput.addEventListener("input", () => {
    spendError.textContent = "";
    spendInput.removeAttribute("aria-invalid");
  });
  spendInput.addEventListener("blur", () => {
    const n = parseSpend();
    if (isFinite(n) && n > 0) spendInput.value = Math.round(n).toLocaleString("en-US");
  });
  spendInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter") { e.preventDefault(); if (validateSpend()) show(2); }
  });

  $$("[data-pick]").forEach((btn) => btn.addEventListener("click", () => {
    spendInput.value = Number(btn.dataset.pick).toLocaleString("en-US");
    form.querySelector('input[name="period"][value="year"]').checked = true;
    validateSpend();
    show(2);
  }));

  $$("[data-next]").forEach((btn) => btn.addEventListener("click", () => {
    if (current === 1 && !validateSpend()) return;
    show(current + 1);
  }));
  $$("[data-back]").forEach((btn) => btn.addEventListener("click", () => show(current - 1)));

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    if (!validateSpend()) { show(1); return; }
    render(calculate());
    show("result");
  });

  $("[data-restart]").addEventListener("click", () => { form.reset(); show(1); spendInput.focus(); });
})();
