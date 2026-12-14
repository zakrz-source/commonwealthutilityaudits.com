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
      apartments: "In apartments, water is often the biggest drain: unreported leaks in units, and sewer billed on water that never reaches the sewer.",
      office:     "In offices, it's usually systems running nights and weekends, and demand charges set by one bad hour.",
      senior:     "In senior living and healthcare, buildings run around the clock, so a small problem does too.",
      hotel:      "In hotels, it's hot water, laundry and kitchens, and rooms heated or cooled whether booked or not.",
      retail:     "Across retail and branch sites, nobody looks closely at any one small account, and idle sites keep running up charges.",
      mixed:      "In a mixed portfolio, dozens of accounts on different rates mean nobody sees the whole picture.",
      other:      "The more buildings and accounts there are, the easier it is for one problem to hide among the rest.",
    },
    // Tied to "Who checks the bills today?" Reasons only, no numbers.
    // Asset value: no market cap rate is assumed. The visitor's own cap rate is used;
    // the field starts at 6% and the page says that's only an example.
    // Value = NOI / cap rate (definition cited to CBRE's cap rate survey on the page).
    // Building-count choices as ranges, so the per-building figure is shown as a range
    // rather than pretending to know the exact count.
    buildingRanges: { "1-4": [1, 4], "5-9": [5, 9], "10-24": [10, 24], "25-99": [25, 99], "100+": [100, null] },
    practiceNotes: {
      none:   "Right now nobody checks the bills, so a wrong charge can repeat for months before anyone notices.",
      glance: "A total can look normal while a wrong charge or the wrong rate sits inside it.",
      detail: "A detailed review catches many billing errors, but rarely usage creeping up, which is where the number above comes from.",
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
  const MAX_SPEND = 500e6; // sanity check on typos, not a business rule
  // Where details go: the same Apps Script web app as the booking form (saves to the
  // "CUA booking form responses" sheet and emails Zak). See 060 MARKETING/BOOKING FORM.
  const ENDPOINT = "https://script.google.com/macros/s/AKfycbyIBCoPUEVJ33wY2T6k2FRajbicbIgzC_7phyPRZvymPaPKlaHWYunGBxT3_obvhiEu/exec";
  const lead = document.getElementById("lead");
  const leadError = document.getElementById("lead-error");
  let lastResult = null;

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
    if (step === 2) preloadCal();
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
    if (!isFinite(n) || n <= 0 || n > MAX_SPEND) {
      spendError.textContent = n > MAX_SPEND
        ? "That's more than $500 million a year. Check the figure, or pick a monthly amount."
        : "Enter a dollar amount, for example 500,000.";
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
    const range = ASSUMPTIONS.buildingRanges[value("buildings")] || [1, 1];
    const total = spend * ASSUMPTIONS.wasteShare;
    return {
      spend,
      total,
      perMonth: total / 12,
      perBuilding: range[1] === null
        ? "up to " + money(total / range[0])
        : range[0] === range[1] ? money(total / range[0])
        : "about " + money(total / range[1]) + " to " + money(total / range[0]),
      typeNote: ASSUMPTIONS.typeNotes[value("type")] || ASSUMPTIONS.typeNotes.other,
      practiceNote: ASSUMPTIONS.practiceNotes[value("practice")] || "",
    };
  }

  function render(r) {
    const set = (key, text) => { $(`[data-out="${key}"]`).textContent = text; };
    set("total", money(r.total));
    set("total2", money(r.total));
    set("perMonth", money(r.perMonth));
    set("perBuilding", r.perBuilding);
    set("spend", usd.format(Math.round(r.spend)));
    set("practiceNote", r.practiceNote);
    set("typeNote", r.typeNote);
    lastTotal = r.total;
    lastResult = r;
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
    if (current === "result") { sendLead(); return; }
    if (current !== 3) { if (current === 1 && !validateSpend()) return; show(current + 1); return; }
    if (!validateSpend()) { show(1); return; }
    render(calculate());
    show("result");
    setupLead();
  });

  // ---------- After the number: calendar first, email as the fallback ----------
  const leadField = (n) => lead.querySelector(`[name="${n}"]`);
  const labelOf = (name) => {
    const el = form.querySelector(`input[name="${name}"]:checked`);
    return el ? el.parentElement.textContent.trim() : "";
  };
  const part = (sel) => lead.querySelector(sel);
  const isSmall = () => (form.querySelector('input[name="buildings"]:checked') || {}).value === "1-4";
  let mode = "book";
  // Start the calendar loading as soon as someone gets past the first question,
  // so it's ready by the time their number appears.
  function preloadCal() {
    const cal = part("iframe[data-src]");
    if (cal.getAttribute("src") === "about:blank") cal.src = cal.dataset.src;
  }
  function setMode(m) {
    mode = m;
    part(".lead-book").hidden = m !== "book";
    part(".lead-ask").hidden = m === "book" || m === "done";
    part(".lead-thanks").hidden = m !== "done";
    lead.classList.toggle("is-booking", m === "book");
    if (m === "book") preloadCal();
    if (m === "small") {
      part("[data-ask-title]").textContent = "Want your real number?";
      part("[data-ask-text]").textContent = "Monthly diagnostics is built for portfolios of five or more buildings. Leave your details and we'll email you within one business day with what we can do for a portfolio your size.";
      part("[data-lead-send]").textContent = "Send";
      part("[data-lead-back]").hidden = true;
    } else if (m === "email") {
      part("[data-ask-title]").textContent = "Email me this estimate";
      part("[data-ask-text]").textContent = "Leave your details and we'll email you this estimate, and how a free check would work, within one business day.";
      part("[data-lead-send]").textContent = "Email me the estimate";
      part("[data-lead-back]").hidden = false;
    }
  }
  function setupLead() {
    leadError.textContent = "";
    const btn = part("[data-lead-send]"); btn.disabled = false;
    setMode(isSmall() ? "small" : "book");
  }
  function sendLead() {
    const need = ["lead_name", "lead_email", "lead_company", "lead_role"];
    let ok = true;
    need.forEach((n) => {
      const el = leadField(n), v = (el.value || "").trim();
      const good = n === "lead_email" ? /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v) : v !== "";
      el.setAttribute("aria-invalid", good ? "false" : "true");
      if (!good) ok = false;
    });
    if (!ok) { leadError.textContent = "Please fill in each field, with a valid work email."; return; }
    leadError.textContent = "";
    if (leadField("website").value) return; // bot
    const name = leadField("lead_name").value.trim().split(/\s+/);
    const r = lastResult || {};
    const small = mode === "small";
    const d = {
      submitted: new Date().toISOString(),
      qualified: small ? "Estimator, under 5 buildings" : "Estimator, asked for estimate by email",
      first_name: name[0],
      last_name: name.slice(1).join(" "),
      email: leadField("lead_email").value.trim(),
      company: leadField("lead_company").value.trim(),
      role: leadField("lead_role").value,
      buildings: labelOf("buildings"),
      types: labelOf("type"),
      annual_spend: usd.format(Math.round(r.spend || 0)),
      notes: (small ? "" : "Wants this estimate emailed (did not book). ") + "Waste estimator: about " + money(r.total || 0) + " a year. Who checks the bills: " + labelOf("practice").replace(/\.$/, "") + ". Cap rate entered: " + (capInput.value || "") + "%.",
      source: "estimator",
    };
    const btn = part("[data-lead-send]");
    btn.disabled = true; btn.textContent = "Sending...";
    const done = () => {
      part('[data-out="leadFirst"]').textContent = d.first_name;
      part("[data-thanks-text]").innerHTML = small
        ? "We'll email you within one business day with what we can do for a portfolio your size."
        : "We'll email you this estimate, and how a free check would work, within one business day. If you'd rather talk sooner, <a href=\"" + part(".lead-alt a").href + "\">pick a time for a call</a>.";
      setMode("done");
      part(".lead-thanks").focus({ preventScroll: true });
      lead.scrollIntoView({ block: "start" });
    };
    fetch(ENDPOINT, { method: "POST", mode: "no-cors", body: new URLSearchParams(d) }).then(done, done);
  }
  part("[data-lead-send]").addEventListener("click", sendLead);
  part("[data-lead-email]").addEventListener("click", () => { setMode("email"); leadField("lead_name").focus(); });
  part("[data-lead-cal]").addEventListener("click", () => { setMode("book"); lead.scrollIntoView({ block: "start" }); });

  $("[data-restart]").addEventListener("click", () => { form.reset(); show(1); spendInput.focus(); });
})();
