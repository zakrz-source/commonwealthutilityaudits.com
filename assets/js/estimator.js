// Utility waste estimator (home page).
// Every number shown comes from ASSUMPTIONS below, and each one is sourced on the page.
// Don't add a figure here without a public source for it.
// See "Home page: waste estimator" in 060 MARKETING/POSITIONING - Dec 2026.md.

(function () {
  "use strict";

  const ASSUMPTIONS = {
    // Berkeley Lab (Mills 2009): median whole-building energy savings of 16% when the
    // operating problems in 643 existing commercial buildings were found and fixed.
    // The page says this is applied to the whole utility bill as a rough guide.
    wasteShare: 0.16,
    // Why each type loses money. Plain reasons, no numbers.
    typeNotes: {
      apartments: "<strong>In apartment buildings,</strong> water is often the biggest drain: running toilets and pipe leaks in units nobody reports, and sewer charges billed on water that never reaches the sewer, such as irrigation.",
      office:     "<strong>In offices,</strong> the usual culprits are heating, cooling and lighting running nights and weekends, and demand charges set by a single bad hour.",
      senior:     "<strong>In senior living and healthcare,</strong> buildings run around the clock, so a small settings problem runs around the clock too.",
      hotel:      "<strong>In hotels,</strong> hot water, laundry and kitchens run hard, and rooms are heated and cooled whether or not they're booked.",
      retail:     "<strong>In retail and branch portfolios,</strong> many small accounts mean nobody looks closely at any one of them, and closed or idle sites can keep running up charges.",
      mixed:      "<strong>In a mixed portfolio,</strong> dozens of accounts on different rates and schedules mean nobody sees the whole picture.",
      other:      "<strong>Across any portfolio,</strong> the more accounts and buildings there are, the easier it is for one problem to hide among the rest.",
    },
    // Tied to "Who checks the bills today?" Reasons only, no numbers.
    // Asset value: no market cap rate is assumed. The visitor's own cap rate is used;
    // the field starts at 6% and the page says that's only an example.
    // Value = NOI / cap rate (definition cited to CBRE's cap rate survey on the page).
    practiceNotes: {
      none:   "Right now nobody checks the bills, so a wrong charge can repeat for months before anyone notices.",
      glance: "A total can look normal while a wrong charge or the wrong rate sits inside it.",
      detail: "A detailed review catches many billing errors, but it rarely shows usage creeping up, which is where the number above comes from.",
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
  let lastTotal = 0;
  const capInput = $("#cap");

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
    const buildings = parseFloat(value("buildings")) || 1;
    const total = spend * ASSUMPTIONS.wasteShare;
    return {
      spend,
      total,
      perMonth: total / 12,
      perBuilding: total / buildings,
      typeNote: ASSUMPTIONS.typeNotes[value("type")] || ASSUMPTIONS.typeNotes.other,
      practiceNote: ASSUMPTIONS.practiceNotes[value("practice")] || "",
    };
  }

  function render(r) {
    const set = (key, text) => { $(`[data-out="${key}"]`).textContent = text; };
    set("total", money(r.total));
    set("total2", money(r.total));
    set("perMonth", money(r.perMonth));
    set("perBuilding", money(r.perBuilding));
    set("spend", usd.format(Math.round(r.spend)));
    set("practiceNote", r.practiceNote);
    $('[data-out="typeNote"]').innerHTML = r.typeNote; // fixed strings from ASSUMPTIONS only
    lastTotal = r.total;
    renderAsset();
  }

  // Building value of the waste: yearly total / the visitor's cap rate.
  function renderAsset() {
    const set = (key, text) => { $(`[data-out="${key}"]`).textContent = text; };
    const cap = parseFloat((capInput.value || "").replace(/[%\s]/g, ""));
    set("total3", money(lastTotal));
    if (!isFinite(cap) || cap < 1 || cap > 20) {
      set("capPct", "your cap rate");
      set("assetValue", "(enter a cap rate between 1 and 20%)");
      return;
    }
    set("capPct", cap + "%");
    set("assetValue", money(lastTotal / (cap / 100)));
  }
  capInput.addEventListener("input", renderAsset);
  capInput.addEventListener("keydown", (e) => { if (e.key === "Enter") e.preventDefault(); });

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
