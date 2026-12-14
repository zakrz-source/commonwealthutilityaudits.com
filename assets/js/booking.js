// Booking form on /start/. Same fields and endpoint as the live CUA booking form, so answers land in
// the "CUA booking form responses" sheet and Zak's inbox. Qualified visitors then see the calendar.
(function () {
  var form = document.getElementById("book-form");
  if (!form) return;
  var ENDPOINT = "https://script.google.com/macros/s/AKfycbyIBCoPUEVJ33wY2T6k2FRajbicbIgzC_7phyPRZvymPaPKlaHWYunGBxT3_obvhiEu/exec";
  // true: 1 to 4 buildings, or buildings only outside VA/DC/MD, get the thank-you note instead of the calendar.
  var GATE = true;
  var steps = [].slice.call(form.querySelectorAll(".step"));
  var bars = document.querySelectorAll(".book-progress i");
  var cur = 0;
  var src = new URLSearchParams(location.search).get("src") || "new-site";

  function top() { document.querySelector(".booking").scrollIntoView({ block: "start" }); }
  function show(i) {
    steps.forEach(function (s, k) { s.hidden = k !== i; });
    bars.forEach(function (b, k) { b.classList.toggle("on", k <= i); });
    cur = i; top();
    var f = steps[i].querySelector("input:not([type=hidden]), select"); if (f) f.focus({ preventScroll: true });
  }
  function valid(sec) {
    var ok = true;
    sec.querySelectorAll("[required]").forEach(function (el) {
      var good = el.type === "checkbox" ? el.checked : (el.value || "").trim() !== "";
      if (el.type === "email") good = good && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(el.value.trim());
      if (el.type === "tel") good = good && el.value.replace(/\D/g, "").length >= 10;
      el.setAttribute("aria-invalid", good ? "false" : "true"); if (!good) ok = false;
    });
    sec.querySelectorAll("[data-group]").forEach(function (g) { if (!g.querySelector("input:checked")) ok = false; });
    sec.querySelector(".err").style.display = ok ? "none" : "block";
    return ok;
  }
  form.querySelectorAll(".next").forEach(function (b) { b.addEventListener("click", function () { if (valid(steps[cur])) show(cur + 1); }); });
  form.querySelectorAll(".back").forEach(function (b) { b.addEventListener("click", function () { show(cur - 1); }); });
  form.addEventListener("keydown", function (e) {
    if (e.key === "Enter" && e.target.tagName !== "TEXTAREA" && cur < steps.length - 1) { e.preventDefault(); if (valid(steps[cur])) show(cur + 1); }
  });

  function collect() {
    var d = {};
    new FormData(form).forEach(function (v, k) { d[k] = d[k] ? d[k] + ", " + v : v; });
    if (!d.text_reminder) d.text_reminder = "No";
    d.source = src; d.submitted = new Date().toISOString();
    return d;
  }
  function qualified(d) {
    if (!GATE) return true;
    return d.buildings !== "1 to 4" && /Virginia|Washington|Maryland/.test(d.where || "");
  }
  form.addEventListener("submit", function (e) {
    e.preventDefault();
    if (!valid(steps[2])) return;
    var d = collect();
    if (d.website) return; // bot
    var ok = qualified(d); d.qualified = ok ? "Yes" : "No";
    var btn = document.getElementById("book-send"); btn.disabled = true; btn.textContent = "One moment...";
    var done = function () {
      var box = document.getElementById(ok ? "book-cal" : "book-later");
      box.querySelectorAll(".who").forEach(function (x) { x.textContent = d.first_name; });
      box.querySelectorAll(".em").forEach(function (x) { x.textContent = d.email; });
      if (ok) { var f = box.querySelector("iframe"); f.src = f.dataset.src; }
      form.hidden = true; document.querySelector(".book-progress").hidden = true; document.querySelector(".book-intro").hidden = true;
      box.hidden = false; top(); box.focus({ preventScroll: true });
    };
    fetch(ENDPOINT, { method: "POST", mode: "no-cors", body: new URLSearchParams(d) }).then(done, done);
  });
})();
