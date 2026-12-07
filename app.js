/* SixClips checklist site. Static: reads data/guide_db.json (built from /workspace/sixclips/guide_db) and
   data/map.json (built from tools/leonida_map.py). Ticks live in this browser's localStorage only. */
(function () {
  "use strict";
  var CFG = window.SIXCLIPS_CONFIG || {};
  var KEY = "sixclips_checklist_v1";
  var state = { done: {}, steps: {} };
  var entries = [], mapData = null;
  var filters = { q: "", series: "All", hideDone: false };
  var openIds = {};

  // ---------- storage (fails soft when the browser blocks it) ----------
  function load() {
    try { var s = JSON.parse(localStorage.getItem(KEY) || "null"); if (s && s.done && s.steps) state = s; } catch (e) {}
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {} }

  // ---------- helpers ----------
  function el(tag, attrs, kids) {
    var n = document.createElement(tag);
    if (attrs) for (var k in attrs) {
      if (k === "class") n.className = attrs[k];
      else if (k === "text") n.textContent = attrs[k];
      else if (k.slice(0, 2) === "on") n.addEventListener(k.slice(2), attrs[k]);
      else if (attrs[k] !== false && attrs[k] !== null && attrs[k] !== undefined) n.setAttribute(k, attrs[k] === true ? "" : attrs[k]);
    }
    (kids || []).forEach(function (c) { if (c) n.appendChild(typeof c === "string" ? document.createTextNode(c) : c); });
    return n;
  }
  function safeUrl(u) { return typeof u === "string" && /^https:\/\//i.test(u) ? u : null; }
  function $(id) { return document.getElementById(id); }
  function stepsDone(e) { var s = state.steps[e.id] || {}; return e.steps.filter(function (_, i) { return s[i]; }).length; }
  function isDone(e) { return !!state.done[e.id]; }

  // ---------- progress ----------
  function progress() {
    var n = entries.length, d = entries.filter(isDone).length;
    $("bar-fill").style.width = (n ? Math.round(d / n * 100) : 0) + "%";
    $("progress-text").textContent = d + " of " + n + " guides ticked" + (n ? " (" + Math.round(d / n * 100) + "%)" : "") + ". Saved in this browser only.";
  }

  // ---------- list ----------
  function matches(e) {
    if (filters.series !== "All" && e.series !== filters.series) return false;
    if (filters.hideDone && isDone(e)) return false;
    if (filters.q) {
      var blob = [e.title, e.summary, (e.tags || []).join(" "), e.series, e.steps.map(function (s) { return s.text + " " + (s.details || []).join(" "); }).join(" ")].join(" ").toLowerCase();
      return filters.q.toLowerCase().split(/\s+/).every(function (w) { return blob.indexOf(w) >= 0; });
    }
    return true;
  }
  function patchLabel(e) {
    var p = e.patch_status || {};
    if (p.status === "working") return "Patch status: working" + (p.checked ? " (checked " + p.checked + ")" : "");
    if (p.status === "changed") return "Patch status: changed" + (p.checked ? " (checked " + p.checked + ")" : "");
    return "Patch status: not rechecked since " + (e.posted_date || "it was built");
  }
  function card(e) {
    var det = el("div", { class: "detail", id: "d-" + e.id, hidden: !openIds[e.id] });
    if (e.summary) det.appendChild(el("p", { class: "summary", text: e.summary }));
    var ol = el("ol", { class: "steps" });
    e.steps.forEach(function (s, i) {
      var ticked = !!(state.steps[e.id] || {})[i];
      var cb = el("input", { type: "checkbox", "aria-label": "Step " + (i + 1) + " done", checked: ticked, onchange: function (ev) {
        var m = state.steps[e.id] || (state.steps[e.id] = {});
        if (ev.target.checked) m[i] = 1; else delete m[i];
        if (stepsDone(e) === e.steps.length) state.done[e.id] = 1;
        save(); render();
      } });
      var body = el("div", { class: "st" }, [el("span", { text: s.text })]);
      if (s.details && s.details.length) body.appendChild(el("ul", null, s.details.map(function (d) { return el("li", { text: d }); })));
      ol.appendChild(el("li", { class: "step" + (ticked ? " ticked" : "") }, [cb, body]));
    });
    det.appendChild(ol);
    if (e.catch) det.appendChild(el("div", { class: "catch" }, [el("strong", { text: "Catch: " }), document.createTextNode(e.catch)]));
    var loc = e.map && e.map.key && mapData && mapData.locations[e.map.key];
    if (loc) det.appendChild(el("p", { class: "small", text: "Area: " + loc.place + (loc.region ? ", " + loc.region : "") + " (map pin is area level)." }));
    var src = el("div", { class: "sources" }, [el("strong", { text: "Sources: " })]);
    var seen = {};
    (e.sources || []).forEach(function (s) {
      var u = safeUrl(s.url); if (!u || s.outlet === "YouTube") return;
      var k = s.outlet + u; if (seen[k]) return; seen[k] = 1;
      src.appendChild(el("a", { href: u, target: "_blank", rel: "noopener noreferrer", text: s.outlet }));
    });
    det.appendChild(src);
    det.appendChild(el("p", { class: "patch", text: patchLabel(e) }));
    var act = el("div", { class: "actions" });
    var v = e.videos || {};
    if (safeUrl(v.youtube)) act.appendChild(el("a", { class: "btn", href: v.youtube, target: "_blank", rel: "noopener noreferrer", text: "Watch on YouTube" }));
    if (safeUrl(v.tiktok)) act.appendChild(el("a", { class: "btn", href: v.tiktok, target: "_blank", rel: "noopener noreferrer", text: "Watch on TikTok" }));
    if (loc) act.appendChild(el("button", { class: "btn", text: "Show on map", onclick: function () { showTab("map"); selectPlace(e.map.key, true); } }));
    det.appendChild(act);
    if (e.gameplay_credit) det.appendChild(el("p", { class: "small", text: "Gameplay in the video: " + e.gameplay_credit }));

    var cb = el("input", { type: "checkbox", id: "c-" + e.id, checked: isDone(e), "aria-label": "Mark done: " + e.title, onchange: function (ev) {
      if (ev.target.checked) state.done[e.id] = 1; else delete state.done[e.id];
      save(); render();
    } });
    var meta = el("div", { class: "meta" }, [el("span", { class: "tag series", text: e.series + (e.series_part ? " " + e.series_part : "") })]);
    (e.tags || []).slice(0, 3).forEach(function (t) { meta.appendChild(el("span", { class: "tag", text: t })); });
    if (e.steps.length) meta.appendChild(el("span", { class: "tag", text: stepsDone(e) + "/" + e.steps.length + " steps" }));
    var tg = el("button", { class: "toggle", "aria-expanded": !!openIds[e.id], "aria-controls": "d-" + e.id, text: openIds[e.id] ? "Hide steps" : "Show steps", onclick: function () { openIds[e.id] = !openIds[e.id]; render(); } });
    var head = el("div", { class: "item-head" }, [cb, el("div", { class: "item-main" }, [el("p", { class: "item-title", text: e.title }), meta, tg])]);
    return el("li", { class: "item" + (isDone(e) ? " done" : ""), id: "item-" + e.id }, [head, det]);
  }
  function renderList() {
    var list = $("list"); list.textContent = "";
    var shown = entries.filter(matches);
    shown.forEach(function (e) { list.appendChild(card(e)); });
    $("count").textContent = shown.length + " of " + entries.length + " guides shown";
    $("empty").hidden = shown.length > 0;
  }
  function renderChips() {
    var box = $("chips"); box.textContent = "";
    var all = ["All"].concat(Array.from(new Set(entries.map(function (e) { return e.series; }))));
    all.forEach(function (s) {
      box.appendChild(el("button", { class: "chip", "aria-pressed": filters.series === s, text: s, onclick: function () { filters.series = s; renderChips(); renderList(); } }));
    });
  }

  // ---------- map ----------
  var zoom = 1, selected = null;
  var PIN = '<svg viewBox="0 0 30 30" aria-hidden="true"><path d="M15 29C15 29 4 18.5 4 11.5a11 11 0 0 1 22 0C26 18.5 15 29 15 29z" fill="COLOR"/></svg>';
  function placeEntries() {
    var m = {};
    entries.forEach(function (e) { var k = e.map && e.map.key; if (k && mapData.locations[k]) (m[k] = m[k] || []).push(e); });
    return m;
  }
  function renderPins() {
    var inner = $("map-inner");
    Array.prototype.slice.call(inner.querySelectorAll(".pin")).forEach(function (n) { n.remove(); });
    var pe = placeEntries();
    Object.keys(pe).forEach(function (k) {
      var loc = mapData.locations[k], list = pe[k];
      var all = list.every(isDone);
      var b = el("button", { class: "pin" + (selected === k ? " sel" : ""), "aria-label": loc.place + ": " + list.length + " guide" + (list.length > 1 ? "s" : "") + (all ? ", all ticked" : ""), onclick: function () { selectPlace(k, false); } });
      b.style.left = loc.x + "%"; b.style.top = loc.y + "%";
      b.innerHTML = PIN.replace("COLOR", all ? "#b0ff00" : "#ff2d7a");
      b.appendChild(el("span", { class: "n", text: String(list.length) }));
      inner.appendChild(b);
    });
  }
  function selectPlace(k, scroll) {
    selected = k; renderPins();
    var loc = mapData.locations[k], list = placeEntries()[k] || [];
    var p = $("pin-panel"); p.hidden = false; p.textContent = "";
    p.appendChild(el("h3", { text: loc.place + (loc.region ? ", " + loc.region : "") }));
    list.forEach(function (e) {
      p.appendChild(el("button", { class: "lnk", onclick: function () { openIds[e.id] = true; showTab("list"); filters.series = "All"; filters.q = ""; $("q").value = ""; renderChips(); renderList(); var t = $("item-" + e.id); if (t) t.scrollIntoView({ behavior: "smooth", block: "start" }); } },
        [el("span", { text: (isDone(e) ? "Done: " : "") + e.title })]));
    });
    if (scroll) {
      var sc = $("map-scroll"), im = $("map-img");
      if (zoom < 2) setZoom(2);
      sc.scrollLeft = loc.x / 100 * im.clientWidth - sc.clientWidth / 2;
      sc.scrollTop = loc.y / 100 * im.clientHeight - sc.clientHeight / 2;
    }
  }
  function setZoom(z) {
    var sc = $("map-scroll"), cx = (sc.scrollLeft + sc.clientWidth / 2) / ($("map-inner").clientWidth || 1), cy = (sc.scrollTop + sc.clientHeight / 2) / ($("map-inner").clientHeight || 1);
    zoom = Math.max(1, Math.min(4, z));
    $("map-inner").style.width = (zoom * 100) + "%";
    sc.scrollLeft = cx * $("map-inner").clientWidth - sc.clientWidth / 2;
    sc.scrollTop = cy * $("map-inner").clientHeight - sc.clientHeight / 2;
  }

  // ---------- tabs ----------
  function showTab(which) {
    var map = which === "map";
    $("tab-list").setAttribute("aria-selected", String(!map));
    $("tab-map").setAttribute("aria-selected", String(map));
    $("panel-list").hidden = map; $("panel-map").hidden = !map;
    if (map) renderPins();
  }

  function render() { progress(); renderList(); if (!$("panel-map").hidden) { renderPins(); if (selected) selectPlace(selected, false); } }

  // ---------- signup (Kit form 10296000, double opt-in) ----------
  function signup() {
    var url = safeUrl(CFG.signupFormUrl);
    var form = $("signup-form"), input = $("signup-email"), btn = $("signup-btn"), note = $("signup-note");
    if (!url) {  // no Kit form configured: show the placeholder and send nothing
      input.disabled = true; btn.disabled = true; btn.textContent = "Opening soon";
      note.textContent = "The email list is opening soon. Follow on YouTube or TikTok in the meantime.";
      form.addEventListener("submit", function (ev) { ev.preventDefault(); });
      return;
    }
    var page = safeUrl(CFG.signupPageUrl);
    function fallback(msg) {
      note.textContent = msg + " ";
      if (page) note.appendChild(el("a", { href: page, target: "_blank", rel: "noopener noreferrer", text: "Sign up on the Kit page instead." }));
    }
    form.addEventListener("submit", function (ev) {
      ev.preventDefault();
      var v = input.value.trim();
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v)) { note.textContent = "Enter a valid email address."; input.focus(); return; }
      btn.disabled = true; btn.textContent = "Sending...";
      var fd = new FormData(); fd.append("email_address", v);
      fetch(url, { method: "POST", body: fd, headers: { Accept: "application/json" } })
        .then(function (r) { return r.json().then(function (j) { return { ok: r.ok, j: j }; }); })
        .then(function (res) {
          if (res.j && res.j.url && /^https:\/\/([a-z0-9-]+\.)*kit\.com\//i.test(res.j.url)) { window.location.href = res.j.url; return; }  // Kit's own check page
          if (res.ok && res.j && !res.j.error && !res.j.errors) {
            form.hidden = true;
            note.textContent = "Success! Now check your email to confirm your subscription. If it is not there in a few minutes, check spam.";
          } else { btn.disabled = false; btn.textContent = "Send me guides"; fallback("Sorry, that did not go through."); }
        })
        .catch(function () { btn.disabled = false; btn.textContent = "Send me guides"; fallback("Could not reach the email service."); });
    });
  }

  // ---------- init ----------
  function init(gd, md) {
    mapData = md;
    entries = (gd.entries || []).filter(function (e) { return e.sources_verified && !(e.patch_status && e.patch_status.status === "patched"); })
      .sort(function (a, b) { return (b.tips_n || 0) - (a.tips_n || 0); });
    load();
    $("map-credit").textContent = md.attribution + " Map cropped and re-encoded for this site.";
    $("foot-credit").textContent = md.attribution;
    $("lnk-yt").href = CFG.youtube || "#"; $("lnk-tt").href = CFG.tiktok || "#";
    $("tab-list").addEventListener("click", function () { showTab("list"); });
    $("tab-map").addEventListener("click", function () { showTab("map"); });
    $("q").addEventListener("input", function (ev) { filters.q = ev.target.value; renderList(); });
    $("hide-done").addEventListener("change", function (ev) { filters.hideDone = ev.target.checked; renderList(); });
    $("zin").addEventListener("click", function () { setZoom(zoom + 0.75); });
    $("zout").addEventListener("click", function () { setZoom(zoom - 0.75); });
    $("zreset").addEventListener("click", function () { setZoom(1); });
    $("export").addEventListener("click", function () {
      var txt = JSON.stringify(state);
      if (navigator.clipboard) navigator.clipboard.writeText(txt).then(function () { alert("Copied. Paste it somewhere safe to move your ticks to another device."); }, function () { prompt("Copy this text:", txt); });
      else prompt("Copy this text:", txt);
    });
    $("import").addEventListener("click", function () {
      var t = prompt("Paste the text you copied from \"Copy my ticks\":"); if (!t) return;
      try { var s = JSON.parse(t); if (s && s.done && s.steps) { state = s; save(); render(); } else alert("That text is not a SixClips tick list."); } catch (e) { alert("That text is not a SixClips tick list."); }
    });
    $("reset").addEventListener("click", function () { if (confirm("Clear every tick on this device?")) { state = { done: {}, steps: {} }; save(); render(); } });
    renderChips(); render(); signup();
  }

  Promise.all([fetch("data/guide_db.json").then(function (r) { return r.json(); }), fetch("data/map.json").then(function (r) { return r.json(); })])
    .then(function (a) { init(a[0], a[1]); })
    .catch(function () { $("count").textContent = "Could not load the guides. Refresh the page."; });
})();
