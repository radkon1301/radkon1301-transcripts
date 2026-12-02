/* Metrical records viewer.
 *
 * Opens straight from disk (file://). Documents are listed in
 * documents/manifest.js and each one is a script documents/data/<id>.js that
 * sets window.TRANSCRIPTS[id]. See CLAUDE.md for the data format.
 *
 * Edit mode keeps changes in localStorage until "Save file" writes the data
 * file (File System Access API where available, otherwise a download).
 */
(function () {
  "use strict";

  const $ = (id) => document.getElementById(id);
  const MANIFEST = window.MANIFEST || [];
  window.TRANSCRIPTS = window.TRANSCRIPTS || {};
  const LS_EDITS = "mr-edits:";
  const LS_UI = "mr-ui";

  const state = {
    id: null,
    doc: null,          // working copy
    fileJson: "",       // JSON of the data file as loaded from disk
    words: [],          // flat list of word refs
    hover: null,
    selected: null,
    editing: false,
    dirty: false,
    undo: [],
    view: { s: 1, tx: 0, ty: 0 },
    drawing: false,
    fileHandles: {},
    ghBase: {},         // per id: JSON last saved to GitHub from this page
  };
  const ui = Object.assign({ split: 55, tsplit: 50, showBoxes: false, enhance: false, simple: true, fontStep: 0, tourDone: false, textView: "translation", v: 2,
    lang: "pl", sort: "alpha" }, readJSON(localStorage.getItem(LS_UI)) || {});
  if ((ui.v || 1) < 2) { ui.tsplit = 50; ui.simple = true; ui.v = 2; } // settings saved before simple mode existed
  const FONT_SCALES = [1, 1.25, 1.55];

  // Saving on the hosted site: Save commits the data file to the GitHub
  // repository through the GitHub API. The token that allows this is kept only
  // in the editor's browser (localStorage), never in the repository. The save
  // password is only a guard against accidental edits: just its SHA-256 hash
  // (of "mr-save:" + password) is stored here.
  const GH = { owner: "radkon1301", repo: "radkon1301-transcripts", branch: "main" };
  const GH_PASS_HASH = "fdada2a71db31418c03f2f8a80270b5391798191231bb05ff3a769ae6eb61add";
  const LS_GH_TOKEN = "mr-gh-token";
  const HOSTED = /\.github\.io$/i.test(location.hostname) || localStorage.getItem("mr-gh-test") === "1";
  if (HOSTED) {
    $("saveBtn").dataset.i18n = "saveGh";
    $("saveBtn").dataset.i18nTitle = "saveGhTitle";
    $("localBanner").dataset.i18nHtml = "localBannerGh";
  }

  function readJSON(s) { try { return s ? JSON.parse(s) : null; } catch (e) { return null; } }
  function saveUI() { localStorage.setItem(LS_UI, JSON.stringify(ui)); }
  function esc(s) { return String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c])); }
  function strings() { return (window.I18N || {})[ui.lang] || (window.I18N || {}).en || {}; }
  function t(key, vars) {
    let s = strings()[key];
    if (s == null) s = ((window.I18N || {}).en || {})[key];
    if (s == null) return key;
    if (vars) s = s.replace(/\{(\w+)\}/g, (m, k) => (vars[k] != null ? vars[k] : m));
    return s;
  }
  function langName(l) { return (strings().langs || {})[l] || l || "?"; }
  function regionLabel(reg) { return (strings().regions || {})[reg.id] || reg.label || reg.id; }

  // Static interface text in index.html (data-i18n* attributes).
  function applyStaticText() {
    document.documentElement.lang = ui.lang;
    document.querySelectorAll("[data-i18n]").forEach((el) => { el.textContent = t(el.dataset.i18n); });
    document.querySelectorAll("[data-i18n-html]").forEach((el) => { el.innerHTML = t(el.dataset.i18nHtml); });
    document.querySelectorAll("[data-i18n-title]").forEach((el) => { el.title = t(el.dataset.i18nTitle); });
    document.querySelectorAll("[data-i18n-aria]").forEach((el) => { el.setAttribute("aria-label", t(el.dataset.i18nAria)); });
    document.querySelectorAll("[data-i18n-placeholder]").forEach((el) => { el.placeholder = t(el.dataset.i18nPlaceholder); });
    document.querySelectorAll(".lang-switch button[data-lang]").forEach((b) => b.classList.toggle("active", b.dataset.lang === ui.lang));
  }

  function setLang(lang) {
    if (!(window.I18N || {})[lang]) return;
    ui.lang = lang;
    saveUI();
    applyStaticText();
    buildPicker();
    if (state.id && state.doc) {
      $("docSelect").value = state.id;
      renderAll();
      if (state.selected) { const r = refByKey(state.selected); if (r) $("edPos").textContent = t("linePos", { region: regionLabel(r.reg), line: r.li + 1, word: r.wi + 1 }); }
      if (!$("tour").hidden) showTourStep();
    } else document.title = t("appTitle");
    clearHover();
  }

  /* ---------------------------------------------------------------- loading */

  function loadScript(src) {
    return new Promise((resolve, reject) => {
      const s = document.createElement("script");
      s.src = src + "?v=" + Date.now();
      s.onload = () => { s.remove(); resolve(); };
      s.onerror = () => { s.remove(); reject(new Error("Could not load " + src)); };
      document.head.appendChild(s);
    });
  }

  async function openDoc(id) {
    const entry = MANIFEST.find((m) => m.id === id);
    if (!entry) { showHome(); return; }
    if (state.editing) closeEditor();
    delete window.TRANSCRIPTS[id];
    try {
      await loadScript(entry.data);
    } catch (e) {
      toast(e.message);
      return;
    }
    const fileDoc = window.TRANSCRIPTS[id];
    state.id = id;
    state.fileJson = JSON.stringify(fileDoc);
    state.undo = [];
    state.selected = null;
    state.hover = null;
    state.pinned = null;
    const local = readJSON(localStorage.getItem(LS_EDITS + id));
    let usingLocal = false;
    if (local && local.json && local.json !== state.fileJson) {
      state.doc = JSON.parse(local.json);
      usingLocal = true;
    } else {
      if (local) localStorage.removeItem(LS_EDITS + id);
      state.doc = JSON.parse(state.fileJson);
    }
    state.dirty = usingLocal && !local.saved;
    $("localBanner").hidden = !usingLocal;
    $("home").hidden = true;
    $("viewer").hidden = false;
    $("docSelect").value = id;
    if (location.hash.slice(1) !== id) history.replaceState(null, "", "#" + encodeURIComponent(id));
    document.title = state.doc.title || id;

    const img = $("pageImg");
    const ready = () => {
      renderAll(); fit();
      if (ui.simple && !ui.tourDone && $("tour").hidden) setTimeout(openTour, 450);
    };
    img.onload = ready;
    img.src = state.doc.image;
    if (img.complete && img.naturalWidth) ready();
    updateDirty();
  }

  function indexWords() {
    state.words = [];
    state.doc.regions.forEach((reg, ri) => {
      reg.lines.forEach((ln, li) => {
        ln.words.forEach((w, wi) => {
          state.words.push({ ri, li, wi, w, reg, key: ri + ":" + li + ":" + wi });
        });
      });
    });
  }
  function refByKey(key) { return state.words.find((r) => r.key === key) || null; }

  /* -------------------------------------------------------------- rendering */

  function renderAll() {
    indexWords();
    renderHeader();
    renderTranscript();
    renderTranslation();
    renderDetails();
    renderBoxes();
    if (state.selected) {
      const r = refByKey(state.selected);
      if (!r) state.selected = null;
    }
    applySelection();
  }

  function renderHeader() {
    const d = state.doc;
    $("docTitle").textContent = d.title || d.id;
    const total = state.words.length;
    const unc = state.words.filter((r) => r.w.u).length;
    $("docMeta").innerHTML =
      '<span class="badge ' + esc(d.language) + '">' + esc(langName(d.language)) + "</span>" +
      "<span>" + esc(d["script_" + ui.lang] || d.script || "") + "</span>" +
      "<span>· " + t("words", { n: total }) + (unc ? " · " + t("uncertainCount", { n: unc }) : "") + "</span>";
  }

  function renderTranscript() {
    const root = $("transcript");
    root.innerHTML = "";
    state.doc.regions.forEach((reg, ri) => {
      const sec = document.createElement("section");
      sec.className = "region " + reg.id;
      sec.innerHTML = '<div class="region-label">' + esc(regionLabel(reg)) + "</div>";
      reg.lines.forEach((ln, li) => {
        const row = document.createElement("div");
        row.className = "tline";
        row.innerHTML = '<span class="ln">' + (li + 1) + '</span><span class="words"></span>';
        const wrap = row.lastChild;
        ln.words.forEach((w, wi) => {
          const sp = document.createElement("span");
          sp.className = "w" + (w.u ? " uncertain" : "") + (w.t ? "" : " empty");
          sp.textContent = w.t;
          sp.dataset.key = ri + ":" + li + ":" + wi;
          if (w.n) sp.title = w.n;
          wrap.appendChild(sp);
          wrap.appendChild(document.createTextNode(" "));
        });
        sec.appendChild(row);
      });
      root.appendChild(sec);
    });
    fitTranscriptFont();
  }

  // Keep every manuscript line on one row: shrink the font until the widest
  // line fits the pane (13–20px), then apply the user's text size. If that is
  // too big to fit, lines wrap (with a hanging indent) instead of scrolling.
  function fitTranscriptFont() {
    const scale = FONT_SCALES[ui.fontStep] || 1;
    document.documentElement.style.setProperty("--fscale", scale);
    const root = $("transcript");
    const wrap = $("transcriptWrap");
    if (!wrap.clientWidth) return;
    root.classList.remove("wrap");
    root.style.setProperty("--tfs", "20px");
    let widest = 0;
    root.querySelectorAll(".tline .words").forEach((el) => { widest = Math.max(widest, el.scrollWidth); });
    const gutter = ui.simple ? 0 : 36; // line numbers are hidden in simple mode
    const avail = wrap.clientWidth - 44 - gutter;
    const rawFit = 20 * avail / Math.max(1, widest);
    let fs = Math.max(13, Math.min(20, rawFit)) * scale;
    if (ui.simple) fs = Math.max(fs, 16);
    fs = Math.floor(fs * 10) / 10;
    root.classList.toggle("wrap", fs > rawFit + 0.05);
    root.style.setProperty("--tfs", fs + "px");
  }

  function hasTranslation() {
    const tr = state.doc && state.doc.translation;
    return !!(tr && tr.sentences && tr.sentences.length);
  }
  function cap(s) { return s ? s.charAt(0).toUpperCase() + s.slice(1) : s; }
  function viewLabel(lang) { return cap(langName(lang)); }

  // Which text the right pane shows for translated documents:
  // "translation" (default), "original" or "both".
  function applyTextView() {
    const v = hasTranslation() ? (ui.textView || "translation") : "original";
    const tab = $("tab-transcript");
    ["translation", "original", "both"].forEach((x) => tab.classList.toggle("view-" + x, x === v));
    $("viewSwitch").querySelectorAll("button").forEach((b) => {
      const on = b.dataset.view === v;
      b.classList.toggle("active", on);
      b.setAttribute("aria-pressed", on ? "true" : "false");
    });
    if (v !== "translation") requestAnimationFrame(fitTranscriptFont);
  }
  function setTextView(v) {
    ui.textView = v;
    saveUI();
    applyTextView();
    if (state.hover) { const r = state.hover; state.hover = null; setHover(r, "image"); }
  }

  // Share the height between original and translation by ui.tsplit (%).
  function setSplit() {
    $("translationWrap").style.flex = ui.tsplit + " 1 0px";
    $("transcriptWrap").style.flex = (100 - ui.tsplit) + " 1 0px";
  }

  function renderTranslation() {
    const tr = state.doc.translation;
    const has = !!(tr && tr.sentences && tr.sentences.length);
    $("translationWrap").hidden = !has;
    $("hsplit").hidden = !has;
    $("originalLabel").hidden = !has;
    $("viewSwitchBar").hidden = !has;
    applyTextView();
    if (!has) return;
    const vb = $("viewSwitch").querySelectorAll("button");
    vb[0].textContent = viewLabel(tr.language);
    vb[1].textContent = viewLabel(state.doc.language);
    $("originalLabel").textContent = t("originalLabel", { lang: langName(state.doc.language) });
    $("translationLabel").textContent = t("translationLabel", { lang: (strings().langsTo || {})[tr.language] || tr.language });
    setSplit();
    const root = $("translation");
    root.innerHTML = "";
    tr.sentences.forEach((s, i) => {
      const sp = document.createElement("span");
      sp.className = "tsent";
      sp.dataset.sid = s.id;
      sp.innerHTML = '<span class="tag">' + esc(s.id) + '</span><span class="ttext"></span> ';
      const tt = sp.querySelector(".ttext");
      tt.textContent = s.text;
      tt.contentEditable = state.editing ? "true" : "false";
      tt.dataset.idx = i;
      root.appendChild(sp);
      if (/^[a-z]/i.test(s.id) && i + 1 < tr.sentences.length) root.appendChild(document.createElement("br"));
    });
  }

  function renderDetails() {
    const d = state.doc;
    const facts = $("facts");
    facts.innerHTML = "";
    (d.facts || []).forEach((f, i) => {
      const dt = document.createElement("dt");
      dt.textContent = f.k;
      const dd = document.createElement("dd");
      dd.textContent = f.v;
      dd.dataset.idx = i;
      dd.contentEditable = state.editing ? "true" : "false";
      facts.append(dt, dd);
    });
    const notes = $("notes");
    notes.innerHTML = "";
    (d.notes || []).forEach((n, i) => {
      const li = document.createElement("li");
      const sp = document.createElement("span");
      sp.textContent = n;
      sp.dataset.idx = i;
      sp.contentEditable = state.editing ? "true" : "false";
      li.appendChild(sp);
      notes.appendChild(li);
    });
    if (!(d.notes || []).length) notes.innerHTML = '<li class="muted">' + esc(t("none")) + '</li>';
    const unc = state.words.filter((r) => r.w.u);
    $("fileInfo").innerHTML =
      "<dt>" + t("image") + "</dt><dd><code>" + esc(d.image) + "</code></dd>" +
      "<dt>" + t("dataFile") + "</dt><dd><code>documents/data/" + esc(d.id) + ".js</code></dd>" +
      (d.original ? "<dt>" + t("originalName") + "</dt><dd><code>" + esc(d.original) + "</code></dd>" : "") +
      "<dt>" + t("uncertainWords") + "</dt><dd>" + (unc.length ? unc.map((r) => esc(r.w.t)).join(", ") : t("noneLower")) + "</dd>";
  }

  function renderBoxes() {
    const layer = $("boxLayer");
    layer.innerHTML = "";
    state.words.forEach((r) => {
      const b = r.w.b;
      if (!b) return;
      const el = document.createElement("div");
      el.className = "wbox" + (r.w.u ? " uncertain" : "");
      el.dataset.key = r.key;
      setRect(el, b);
      layer.appendChild(el);
    });
  }

  function setRect(el, b) {
    el.style.left = b[0] + "px";
    el.style.top = b[1] + "px";
    el.style.width = b[2] + "px";
    el.style.height = b[3] + "px";
  }

  /* ------------------------------------------------------------ hover links */

  function partnerOf(r) {
    if (!r || r.w.g == null) return null;
    return state.words.find((o) => o !== r && o.w.g === r.w.g && o.ri === r.ri) || null;
  }

  function spanFor(r) { return r ? $("transcript").querySelector('.w[data-key="' + r.key + '"]') : null; }

  function setHover(r, source) {
    if (r === state.hover) return;
    clearHover();
    state.hover = r;
    if (!r) return;
    const partner = partnerOf(r);
    // image
    showHoverBox($("hoverBox"), r, true);
    if (partner && partner.w.b) {
      const hb2 = document.createElement("div");
      hb2.className = "hover-box second";
      hb2.id = "hoverBox2";
      setRect(hb2, partner.w.b);
      $("layer").appendChild(hb2);
    }
    // transcript
    [r, partner].forEach((x) => { const sp = spanFor(x); if (sp) sp.classList.add("hl"); });
    if (source === "image") {
      const sp = spanFor(r);
      if (sp) scrollIntoViewIfNeeded(sp, $("transcriptWrap"));
    }
    // In edit mode hovering the text must not move the scan (it gets in the way
    // of fixing boxes); a click centres the word instead.
    if (source === "text" && !state.editing) ensureBoxVisible(r);
    // translation sentence
    if (r.w.s != null) {
      const ts = $("translation").querySelector('.tsent[data-sid="' + cssEsc(r.w.s) + '"]');
      if (ts) { ts.classList.add("hl"); scrollIntoViewIfNeeded(ts, $("translationWrap")); }
    }
    // info bar (in simple mode it only appears for uncertain words / notes)
    const lineNo = r.li + 1;
    $("infobar").classList.toggle("has-note", !!(r.w.u || r.w.n));
    $("infobar").innerHTML =
      '<span class="iw">' + esc(r.w.t || "∅") + "</span>" +
      '<span class="muted pos">' + esc(t("linePos", { region: regionLabel(r.reg), line: lineNo, word: r.wi + 1 })) + "</span>" +
      (r.w.u ? '<span class="tag">' + esc(t("uncertain")) + "</span>" : "") +
      (r.w.n ? '<span class="muted">' + esc(r.w.n) + "</span>" : "");
  }

  function showHoverBox(el, r) {
    if (!r.w.b) { el.hidden = true; return; }
    setRect(el, r.w.b);
    $("hoverLabel").innerHTML = esc(r.w.t || "∅") + (r.w.u ? '<span class="q">?</span>' : "");
    el.hidden = false;
    // restart pop animation
    el.style.animation = "none"; void el.offsetWidth; el.style.animation = "";
  }

  function clearHover() {
    state.hover = null;
    $("hoverBox").hidden = true;
    const h2 = $("hoverBox2"); if (h2) h2.remove();
    document.querySelectorAll(".w.hl").forEach((e) => e.classList.remove("hl"));
    document.querySelectorAll(".tsent.hl").forEach((e) => e.classList.remove("hl"));
    $("infobar").classList.remove("has-note");
    $("infobar").innerHTML = '<span class="muted">' + (state.editing
      ? t("infoEdit") : t("infoView")) + "</span>";
  }

  // Leaving a word: go back to the clicked ("pinned") word, if any.
  function unhover() {
    if (state.pinned && refByKey(state.pinned.key) === state.pinned) setHover(state.pinned, null);
    else { state.pinned = null; clearHover(); }
  }
  function pin(r) {
    state.pinned = r || null;
    document.querySelectorAll(".w.pinned").forEach((e) => e.classList.remove("pinned"));
    const sp = spanFor(r); if (sp) sp.classList.add("pinned");
  }

  function cssEsc(s) { return String(s).replace(/["\\]/g, "\\$&"); }

  function scrollIntoViewIfNeeded(el, container) {
    const c = container.getBoundingClientRect();
    const e = el.getBoundingClientRect();
    const pad = 30;
    if (e.top < c.top + pad || e.bottom > c.bottom - pad) {
      container.scrollTo({ top: container.scrollTop + (e.top - c.top) - c.height / 2 + e.height / 2, behavior: "smooth" });
    }
  }

  function sentenceHighlight(sid, on) {
    state.words.forEach((r) => {
      if (r.w.s !== sid) return;
      const sp = spanFor(r); if (sp) sp.classList.toggle("hl2", on);
      const bx = $("boxLayer").querySelector('.wbox[data-key="' + r.key + '"]');
      if (bx) bx.classList.toggle("sentence", on);
    });
  }

  /* --------------------------------------------------------- image pan/zoom */

  const stage = $("stage");
  const layerEl = $("layer");

  function applyView(animate) {
    const v = state.view;
    layerEl.style.transition = animate ? "transform .35s cubic-bezier(.2,.7,.2,1)" : "none";
    layerEl.style.transform = "translate(" + v.tx + "px," + v.ty + "px) scale(" + v.s + ")";
    layerEl.style.setProperty("--inv", (1 / v.s).toFixed(4));
  }

  function fit() {
    const img = $("pageImg");
    if (!img.naturalWidth) return;
    const W = stage.clientWidth, H = stage.clientHeight;
    const s = Math.min(W / img.naturalWidth, H / img.naturalHeight) * 0.97;
    state.view = { s, tx: (W - img.naturalWidth * s) / 2, ty: (H - img.naturalHeight * s) / 2 };
    applyView(true);
  }

  function zoomAt(factor, cx, cy, animate) {
    const v = state.view;
    const ns = Math.min(8, Math.max(0.1, v.s * factor));
    const k = ns / v.s;
    v.tx = cx - (cx - v.tx) * k;
    v.ty = cy - (cy - v.ty) * k;
    v.s = ns;
    applyView(animate);
  }

  function toImage(clientX, clientY) {
    const r = stage.getBoundingClientRect();
    const v = state.view;
    return { x: (clientX - r.left - v.tx) / v.s, y: (clientY - r.top - v.ty) / v.s };
  }

  function wordAt(p) {
    let best = null, area = Infinity;
    for (const r of state.words) {
      const b = r.w.b;
      if (!b) continue;
      if (p.x >= b[0] && p.x <= b[0] + b[2] && p.y >= b[1] && p.y <= b[1] + b[3]) {
        const a = b[2] * b[3];
        if (a < area) { area = a; best = r; }
      }
    }
    return best;
  }

  function centerOn(r, minScale) {
    if (!r || !r.w.b) return;
    const b = r.w.b, v = state.view;
    if (minScale && v.s < minScale) v.s = minScale;
    v.tx = stage.clientWidth / 2 - (b[0] + b[2] / 2) * v.s;
    v.ty = stage.clientHeight / 2 - (b[1] + b[3] / 2) * v.s;
    applyView(true);
  }

  function ensureBoxVisible(r) {
    if (!r.w.b) return;
    const b = r.w.b, v = state.view;
    const x0 = b[0] * v.s + v.tx, y0 = b[1] * v.s + v.ty;
    const x1 = x0 + b[2] * v.s, y1 = y0 + b[3] * v.s;
    if (x1 < 20 || y1 < 20 || x0 > stage.clientWidth - 20 || y0 > stage.clientHeight - 20) centerOn(r);
  }

  stage.addEventListener("wheel", (e) => {
    e.preventDefault();
    const r = stage.getBoundingClientRect();
    const f = Math.exp(-e.deltaY * (e.deltaMode === 1 ? 0.05 : 0.0016));
    zoomAt(f, e.clientX - r.left, e.clientY - r.top, false);
  }, { passive: false });

  /* Edit mode: the selected word's box can be moved (drag inside it) or
     resized (drag a corner or an edge). Returns null, "move", or a string of
     the edges being dragged ("nw", "e", ...). */
  const HANDLE_PX = 9; // grab distance in screen pixels
  function boxHit(clientX, clientY) {
    if (!state.editing || state.drawing || !state.selected) return null;
    const r = refByKey(state.selected);
    if (!r || !r.w.b) return null;
    const p = toImage(clientX, clientY), b = r.w.b, tol = HANDLE_PX / state.view.s;
    const x0 = b[0], y0 = b[1], x1 = b[0] + b[2], y1 = b[1] + b[3];
    if (p.x < x0 - tol || p.x > x1 + tol || p.y < y0 - tol || p.y > y1 + tol) return null;
    let dir = "";
    if (Math.abs(p.y - y0) <= tol) dir += "n"; else if (Math.abs(p.y - y1) <= tol) dir += "s";
    if (Math.abs(p.x - x0) <= tol) dir += "w"; else if (Math.abs(p.x - x1) <= tol) dir += "e";
    if (dir) return dir;
    return p.x >= x0 && p.x <= x1 && p.y >= y0 && p.y <= y1 ? "move" : null;
  }
  const HIT_CURSOR = { move: "move", n: "ns-resize", s: "ns-resize", e: "ew-resize", w: "ew-resize",
    nw: "nwse-resize", se: "nwse-resize", ne: "nesw-resize", sw: "nesw-resize" };

  function liveBox(key, b) {
    const bx = $("boxLayer").querySelector('.wbox[data-key="' + key + '"]');
    if (bx) setRect(bx, b);
    if (state.hover && state.hover.key === key && !$("hoverBox").hidden) setRect($("hoverBox"), b);
  }

  let drag = null;
  stage.addEventListener("pointerdown", (e) => {
    if (e.button !== 0) return;
    stage.setPointerCapture(e.pointerId);
    if (state.drawing) {
      const p = toImage(e.clientX, e.clientY);
      drag = { mode: "draw", x0: p.x, y0: p.y };
      const db = $("drawBox");
      setRect(db, [p.x, p.y, 0, 0]);
      db.hidden = false;
      return;
    }
    const hit = boxHit(e.clientX, e.clientY);
    if (hit) {
      const r = refByKey(state.selected);
      drag = { mode: "box", hit, key: r.key, p0: toImage(e.clientX, e.clientY), b0: r.w.b.slice(), b: r.w.b.slice(), moved: false };
      return;
    }
    drag = { mode: "pan", sx: e.clientX, sy: e.clientY, tx: state.view.tx, ty: state.view.ty, moved: false };
  });
  stage.addEventListener("pointermove", (e) => {
    if (drag && drag.mode === "pan") {
      const dx = e.clientX - drag.sx, dy = e.clientY - drag.sy;
      if (!drag.moved && Math.hypot(dx, dy) > 4) { drag.moved = true; stage.classList.add("panning"); clearHover(); }
      if (drag.moved) {
        state.view.tx = drag.tx + dx; state.view.ty = drag.ty + dy;
        applyView(false);
      }
      return;
    }
    if (drag && drag.mode === "draw") {
      const p = toImage(e.clientX, e.clientY);
      setRect($("drawBox"), [Math.min(p.x, drag.x0), Math.min(p.y, drag.y0), Math.abs(p.x - drag.x0), Math.abs(p.y - drag.y0)]);
      return;
    }
    if (drag && drag.mode === "box") {
      const p = toImage(e.clientX, e.clientY);
      const dx = p.x - drag.p0.x, dy = p.y - drag.p0.y;
      if (!drag.moved && Math.hypot(dx, dy) * state.view.s < 3) return;
      drag.moved = true;
      const b0 = drag.b0, h = drag.hit, MIN = 4;
      let x0 = b0[0], y0 = b0[1], x1 = b0[0] + b0[2], y1 = b0[1] + b0[3];
      if (h === "move") { x0 += dx; x1 += dx; y0 += dy; y1 += dy; }
      else {
        if (h.includes("w")) x0 = Math.min(x0 + dx, x1 - MIN);
        if (h.includes("e")) x1 = Math.max(x1 + dx, x0 + MIN);
        if (h.includes("n")) y0 = Math.min(y0 + dy, y1 - MIN);
        if (h.includes("s")) y1 = Math.max(y1 + dy, y0 + MIN);
      }
      drag.b = [x0, y0, x1 - x0, y1 - y0].map(Math.round);
      liveBox(drag.key, drag.b);
      return;
    }
    if (state.drawing) return;
    const hit = boxHit(e.clientX, e.clientY);
    stage.style.cursor = hit ? HIT_CURSOR[hit] : "";
    setHover(wordAt(toImage(e.clientX, e.clientY)), "image");
  });
  stage.addEventListener("pointerup", (e) => {
    if (!drag) return;
    const d = drag; drag = null;
    stage.classList.remove("panning");
    if (d.mode === "box") {
      if (d.moved) {
        commitOpenEditor();
        commit(() => { refByKey(d.key).w.b = d.b; }, "box");
        openEditor(refByKey(d.key));
      } else {
        // a plain click inside the selected box: select the (smallest) word under it
        const r = wordAt(toImage(e.clientX, e.clientY));
        if (r && r.key !== d.key) openEditor(r);
      }
      return;
    }
    if (d.mode === "draw") {
      $("drawBox").hidden = true;
      const p = toImage(e.clientX, e.clientY);
      const box = [Math.min(p.x, d.x0), Math.min(p.y, d.y0), Math.abs(p.x - d.x0), Math.abs(p.y - d.y0)].map(Math.round);
      stopDrawing();
      if (box[2] > 4 && box[3] > 4 && state.selected) {
        const key = state.selected;
        commit(() => { refByKey(key).w.b = box; }, "box");
        openEditor(refByKey(key));
      }
      return;
    }
    if (!d.moved) {
      const r = wordAt(toImage(e.clientX, e.clientY));
      if (state.editing) { if (r) openEditor(r); return; }
      pin(r);
      if (r) { state.hover = null; setHover(r, "image"); } else clearHover();
    }
  });
  stage.addEventListener("pointerleave", () => { if (!drag) { unhover(); stage.style.cursor = ""; } });

  $("zoomIn").onclick = () => zoomAt(1.3, stage.clientWidth / 2, stage.clientHeight / 2, true);
  $("zoomOut").onclick = () => zoomAt(1 / 1.3, stage.clientWidth / 2, stage.clientHeight / 2, true);
  $("zoomFit").onclick = fit;

  /* ------------------------------------------------------ transcript events */

  $("transcript").addEventListener("mouseover", (e) => {
    const sp = e.target.closest(".w");
    if (sp) setHover(refByKey(sp.dataset.key), "text");
  });
  $("transcript").addEventListener("mouseleave", () => unhover());
  $("transcript").addEventListener("click", (e) => {
    const sp = e.target.closest(".w");
    if (!sp) return;
    const r = refByKey(sp.dataset.key);
    if (state.editing) { openEditor(r); centerOn(r); return; }
    pin(r);
    centerOn(r, 1.0);
  });

  $("translation").addEventListener("mouseover", (e) => {
    const ts = e.target.closest(".tsent");
    document.querySelectorAll(".hl2").forEach((x) => x.classList.remove("hl2"));
    document.querySelectorAll(".wbox.sentence").forEach((x) => x.classList.remove("sentence"));
    if (ts) { ts.classList.add("hl"); sentenceHighlight(ts.dataset.sid, true); }
  });
  $("translation").addEventListener("click", (e) => {
    const ts = e.target.closest(".tsent");
    if (!ts || state.editing) return;
    const first = state.words.find((r) => r.w.s === ts.dataset.sid && r.w.b);
    if (first) centerOn(first, 1.0);
  });
  $("viewSwitch").addEventListener("click", (e) => {
    const b = e.target.closest("button[data-view]");
    if (b) setTextView(b.dataset.view);
  });
  $("translation").addEventListener("mouseout", (e) => {
    const ts = e.target.closest(".tsent");
    if (ts && !ts.contains(e.relatedTarget)) { ts.classList.remove("hl"); sentenceHighlight(ts.dataset.sid, false); }
  });

  /* -------------------------------------------------------------- edit mode */

  function setEditing(on) {
    if (on && ui.simple) on = false;
    state.editing = on;
    $("editMode").checked = on;
    document.body.classList.toggle("editing", on);
    $("editActions").hidden = !on;
    if (!on) { closeEditor(); stopDrawing(); }
    if (state.doc) { renderTranslation(); renderDetails(); }
    clearHover();
    updateDirty();
  }

  function snapshot() { return JSON.stringify(state.doc); }

  function commit(mutate, what) {
    state.undo.push(snapshot());
    if (state.undo.length > 200) state.undo.shift();
    mutate();
    afterChange();
  }

  function afterChange() {
    state.dirty = true;
    const json = snapshot();
    if (json === state.fileJson) {
      localStorage.removeItem(LS_EDITS + state.id);
      state.dirty = false;
    } else {
      localStorage.setItem(LS_EDITS + state.id, JSON.stringify({ json, base: state.fileJson, at: new Date().toISOString(), saved: false }));
    }
    $("localBanner").hidden = !state.dirty && !localStorage.getItem(LS_EDITS + state.id);
    const keepHover = state.hover && state.hover.key;
    renderAll();
    if (keepHover) state.hover = null;
    updateDirty();
  }

  function updateDirty() {
    $("dirtyPill").hidden = !state.dirty;
    $("undoBtn").disabled = !state.undo.length;
    $("discardBtn").disabled = !state.dirty && !localStorage.getItem(LS_EDITS + (state.id || ""));
  }

  function undo() {
    if (!state.undo.length) return;
    state.doc = JSON.parse(state.undo.pop());
    closeEditor();
    afterChange();
    if (snapshot() === state.fileJson) state.dirty = false;
    updateDirty();
    toast(t("tUndone"));
  }

  function discard() {
    if (!confirm(t("confirmDiscard"))) return;
    localStorage.removeItem(LS_EDITS + state.id);
    state.doc = JSON.parse(state.fileJson);
    state.undo = [];
    state.dirty = false;
    closeEditor();
    $("localBanner").hidden = true;
    renderAll();
    updateDirty();
    toast(t("tDiscarded"));
  }

  function fileText(doc) {
    return "// Transcript data for " + doc.id + ".\n" +
      "// Source of truth for this document. Edited by index.html (Edit mode -> Save)\n" +
      "// and by tools/*.py. Keep it valid JSON after the '=' sign.\n" +
      "window.TRANSCRIPTS = window.TRANSCRIPTS || {};\n" +
      "window.TRANSCRIPTS[" + JSON.stringify(doc.id) + "] = " + JSON.stringify(doc, null, 1) + ";\n";
  }

  async function save() {
    if (!state.doc) return;
    commitOpenEditor();
    if (HOSTED) { openGhDialog(); return; }
    const text = fileText(state.doc);
    const id = state.id;
    if (window.showSaveFilePicker) {
      try {
        let handle = state.fileHandles[id];
        if (!handle) {
          handle = await window.showSaveFilePicker({
            suggestedName: id + ".js",
            types: [{ description: "Transcript data file", accept: { "text/javascript": [".js"] } }],
          });
        }
        const w = await handle.createWritable();
        await w.write(text);
        await w.close();
        state.fileHandles[id] = handle;
        markSaved();
        toast(t("tSaved", { file: handle.name, id }));
        return;
      } catch (e) {
        if (e && e.name === "AbortError") return;
        console.warn("Save picker failed, falling back to download", e);
      }
    }
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([text], { type: "text/javascript" }));
    a.download = id + ".js";
    document.body.appendChild(a); a.click(); a.remove();
    markSaved();
    toast(t("tDownloaded", { id }), 7000);
  }

  /* save to GitHub (hosted site) */
  async function sha256Hex(s) {
    const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
    return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, "0")).join("");
  }
  function utf8ToBase64(s) {
    const bytes = new TextEncoder().encode(s);
    let bin = "";
    for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    return btoa(bin);
  }
  function base64ToUtf8(b64) {
    const bin = atob(b64.replace(/\s/g, ""));
    return new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
  }
  function docFromFileText(text) {
    const m = /window\.TRANSCRIPTS\[[^\]]+\]\s*=\s*/.exec(text);
    if (!m) return null;
    try { return JSON.parse(text.slice(m.index + m[0].length).trim().replace(/;$/, "")); } catch (e) { return null; }
  }

  function openGhDialog() {
    const hasToken = !!localStorage.getItem(LS_GH_TOKEN);
    $("ghTokenRow").hidden = hasToken;
    $("ghChangeToken").hidden = !hasToken;
    $("ghToken").value = "";
    $("ghPass").value = "";
    $("ghError").hidden = true;
    $("ghSubmit").disabled = false;
    $("ghDialog").hidden = false;
    (hasToken ? $("ghPass") : $("ghToken")).focus();
  }
  function closeGhDialog() { $("ghDialog").hidden = true; }
  function ghError(msg) { $("ghError").textContent = msg; $("ghError").hidden = false; $("ghSubmit").disabled = false; }

  async function submitGhSave() {
    $("ghSubmit").disabled = true;
    $("ghError").hidden = true;
    if ((await sha256Hex("mr-save:" + $("ghPass").value)) !== GH_PASS_HASH) {
      ghError(t("ghWrongPass")); $("ghPass").select(); return;
    }
    const typed = $("ghToken").value.trim();
    if (!$("ghTokenRow").hidden && !typed) { ghError(t("ghNeedToken")); $("ghToken").focus(); return; }
    const token = typed || localStorage.getItem(LS_GH_TOKEN);
    const id = state.id;
    const path = "documents/data/" + id + ".js";
    const url = "https://api.github.com/repos/" + GH.owner + "/" + GH.repo + "/contents/" + path;
    const headers = { Authorization: "Bearer " + token, Accept: "application/vnd.github+json" };
    $("ghStatus").hidden = false;
    try {
      // Current file on GitHub: its sha is needed to replace it, and its content
      // tells us whether someone else saved this record in the meantime.
      const cur = await fetch(url + "?ref=" + GH.branch, { headers, cache: "no-store" });
      if (cur.status === 401 || cur.status === 403 || cur.status === 404) {
        if (!typed) localStorage.removeItem(LS_GH_TOKEN);
        $("ghTokenRow").hidden = false; $("ghChangeToken").hidden = true;
        throw new Error(t("ghBadToken"));
      }
      if (!cur.ok) throw new Error("GitHub: " + cur.status);
      const curInfo = await cur.json();
      const remoteDoc = docFromFileText(base64ToUtf8(curInfo.content || ""));
      const base = state.ghBase[id] || state.fileJson;
      if (remoteDoc && JSON.stringify(remoteDoc) !== base && JSON.stringify(remoteDoc) !== snapshot()) {
        if (!confirm(t("ghConflict"))) { closeGhDialog(); return; }
      }
      const text = fileText(state.doc);
      const put = await fetch(url, {
        method: "PUT",
        headers: Object.assign({ "Content-Type": "application/json" }, headers),
        body: JSON.stringify({
          message: "Edit " + id + " in the viewer",
          content: utf8ToBase64(text),
          sha: curInfo.sha,
          branch: GH.branch,
        }),
      });
      if (put.status === 401 || put.status === 403) {
        if (!typed) localStorage.removeItem(LS_GH_TOKEN);
        $("ghTokenRow").hidden = false; $("ghChangeToken").hidden = true;
        throw new Error(t("ghBadToken"));
      }
      if (put.status === 409) throw new Error(t("ghRetry"));
      if (!put.ok) throw new Error("GitHub: " + put.status);
      if (typed) localStorage.setItem(LS_GH_TOKEN, typed);
      state.ghBase[id] = snapshot();
      markSaved();
      closeGhDialog();
      toast(t("ghSaved"), 8000);
    } catch (e) {
      ghError(e && e.message && !/fetch/i.test(e.message) ? e.message : t("ghNetwork"));
    } finally {
      $("ghStatus").hidden = true;
    }
  }

  $("ghForm").addEventListener("submit", (e) => { e.preventDefault(); submitGhSave(); });
  $("ghCancel").onclick = closeGhDialog;
  $("ghChangeToken").onclick = () => { $("ghTokenRow").hidden = false; $("ghChangeToken").hidden = true; $("ghToken").focus(); };
  $("ghDialog").addEventListener("keydown", (e) => { if (e.key === "Escape") { e.preventDefault(); closeGhDialog(); } e.stopPropagation(); });

  function markSaved() {
    state.dirty = false;
    const json = snapshot();
    // Keep the local copy until the page sees the same content in the file
    // (on the next load); then it is removed automatically.
    localStorage.setItem(LS_EDITS + state.id, JSON.stringify({ json, base: state.fileJson, at: new Date().toISOString(), saved: true }));
    $("localBanner").hidden = true;
    updateDirty();
  }

  /* editor popover */
  function openEditor(r) {
    if (!r) return;
    commitOpenEditor();
    state.selected = r.key;
    applySelection();
    const ed = $("editor");
    ed.hidden = false;
    $("edPos").textContent = t("linePos", { region: regionLabel(r.reg), line: r.li + 1, word: r.wi + 1 });
    $("edText").value = r.w.t;
    $("edUncertain").checked = !!r.w.u;
    $("edNote").value = r.w.n || "";
    positionEditor(r);
    $("edText").focus();
    $("edText").select();
  }

  function positionEditor(r) {
    const ed = $("editor");
    const sp = spanFor(r);
    const tp = $("textPane").getBoundingClientRect();
    let x = tp.left + 20, y = tp.top + 120;
    if (sp) {
      const b = sp.getBoundingClientRect();
      x = Math.min(Math.max(b.left - 10, 8), window.innerWidth - ed.offsetWidth - 8);
      y = b.bottom + 8;
      if (y + ed.offsetHeight > window.innerHeight - 8) y = b.top - ed.offsetHeight - 8;
    }
    ed.style.left = x + "px";
    ed.style.top = Math.max(8, y) + "px";
  }

  function commitOpenEditor() {
    if ($("editor").hidden || !state.selected) return;
    const r = refByKey(state.selected);
    if (!r) return;
    const t = $("edText").value.trim();
    const u = $("edUncertain").checked;
    const n = $("edNote").value.trim();
    if (t !== r.w.t || u !== !!r.w.u || n !== (r.w.n || "")) {
      const key = r.key;
      commit(() => { const w = refByKey(key).w; w.t = t; w.u = u; w.n = n; }, "text");
    }
  }

  function closeEditor() {
    $("editor").hidden = true;
    state.selected = null;
    applySelection();
  }

  function applySelection() {
    // Only the box loses its children (the resize handles); a transcript
    // span's text must stay.
    document.querySelectorAll(".w.selected").forEach((e) => e.classList.remove("selected"));
    document.querySelectorAll(".wbox.selected").forEach((e) => { e.classList.remove("selected"); e.textContent = ""; });
    if (!state.selected) return;
    const sp = $("transcript").querySelector('.w[data-key="' + state.selected + '"]');
    if (sp) sp.classList.add("selected");
    const bx = $("boxLayer").querySelector('.wbox[data-key="' + state.selected + '"]');
    if (bx) {
      bx.classList.add("selected");
      if (state.editing && !bx.firstChild) ["nw", "ne", "sw", "se"].forEach((c) => {
        const h = document.createElement("span"); h.className = "handle " + c; bx.appendChild(h);
      });
    }
  }

  function step(dir) {
    const i = state.words.findIndex((r) => r.key === state.selected);
    commitOpenEditor();
    const j = i + dir;
    if (j >= 0 && j < state.words.length) {
      const r = state.words[j];
      openEditor(r);
      ensureBoxVisible(r);
      const sp = spanFor(r); if (sp) scrollIntoViewIfNeeded(sp, $("transcriptWrap"));
    }
  }

  function startDrawing() {
    if (!state.selected) return;
    commitOpenEditor();
    const r = refByKey(state.selected);
    state.drawing = true;
    stage.classList.add("drawing");
    $("drawHint").innerHTML = t("drawHint", { word: esc(r ? (r.w.t || "∅") : "") });
    $("drawHint").hidden = false;
    $("editor").hidden = true;
    clearHover();
  }
  function stopDrawing() {
    state.drawing = false;
    stage.classList.remove("drawing");
    $("drawHint").hidden = true;
    $("drawBox").hidden = true;
  }

  $("edText").addEventListener("keydown", (e) => {
    if (e.key === "Enter") { e.preventDefault(); commitOpenEditor(); closeEditor(); }
  });
  $("editor").addEventListener("keydown", (e) => {
    if (e.key === "Tab") { e.preventDefault(); step(e.shiftKey ? -1 : 1); }
    else if (e.key === "Escape") { e.preventDefault(); commitOpenEditor(); closeEditor(); }
    e.stopPropagation();
  });
  $("edClose").onclick = () => { commitOpenEditor(); closeEditor(); };
  $("edRedraw").onclick = startDrawing;
  $("edInsert").onclick = () => {
    commitOpenEditor();
    const r = refByKey(state.selected);
    if (!r) return;
    const { ri, li, wi } = r;
    let nb = null;
    if (r.w.b) { const b = r.w.b; nb = [b[0] + b[2] + 4, b[1], 80, b[3]]; }
    commit(() => {
      const words = state.doc.regions[ri].lines[li].words;
      words.splice(wi + 1, 0, { t: "", b: nb, u: false, n: "", s: r.w.s != null ? r.w.s : null });
    }, "insert");
    const nr = refByKey(ri + ":" + li + ":" + (wi + 1));
    openEditor(nr);
    toast(t("tWordAdded"));
  };
  $("edDelete").onclick = () => {
    const r = refByKey(state.selected);
    if (!r) return;
    const { ri, li, wi } = r;
    $("editor").hidden = true;
    state.selected = null;
    commit(() => { state.doc.regions[ri].lines[li].words.splice(wi, 1); }, "delete");
    toast(t("tWordDeleted"));
  };

  // contenteditable fields: translation sentences, facts, notes
  document.addEventListener("focusout", (e) => {
    if (!state.editing || !state.doc) return;
    const el = e.target;
    if (el.classList && el.classList.contains("ttext")) {
      const i = +el.dataset.idx, v = el.textContent.trim();
      if (state.doc.translation.sentences[i].text !== v) commit(() => { state.doc.translation.sentences[i].text = v; });
    } else if (el.tagName === "DD" && el.closest("#facts")) {
      const i = +el.dataset.idx, v = el.textContent.trim();
      if (state.doc.facts[i].v !== v) commit(() => { state.doc.facts[i].v = v; });
    } else if (el.tagName === "SPAN" && el.closest("#notes")) {
      const i = +el.dataset.idx, v = el.textContent.trim();
      if (state.doc.notes[i] !== v) commit(() => { state.doc.notes[i] = v; });
    }
  });

  /* ------------------------------------------------------------ chrome & ui */

  function toast(msg, ms) {
    const t = $("toast");
    t.textContent = msg;
    t.hidden = false;
    clearTimeout(toast._t);
    toast._t = setTimeout(() => { t.hidden = true; }, ms || 2600);
  }

  function showHome() {
    $("viewer").hidden = true;
    $("home").hidden = false;
    state.id = null;
    document.title = t("appTitle");
    $("docSelect").value = "";
    if (location.hash) history.replaceState(null, "", location.pathname);
  }

  // The year of a record is the one in its id (Firstname_Surname_YYYY[_2]).
  function docYear(m) { const r = /_(\d{4})(?:_\d+)?$/.exec(m.id); return r ? +r[1] : 9999; }
  // Records in the order chosen on the home page: alphabetical (by title) or by year.
  function orderedDocs() {
    const byTitle = (a, b) => a.title.localeCompare(b.title, ui.lang);
    return MANIFEST.slice().sort(ui.sort === "year" ? (a, b) => docYear(a) - docYear(b) || byTitle(a, b) : byTitle);
  }
  function setSort(v) {
    ui.sort = v === "year" ? "year" : "alpha";
    saveUI();
    buildPicker();
    if (state.id) $("docSelect").value = state.id;
  }
  // (sortSwitch may be missing if the browser still has an older index.html cached)
  document.querySelectorAll("#sortSwitch button").forEach((b) => { b.onclick = () => setSort(b.dataset.sort); });

  function buildPicker() {
    const docs = orderedDocs();
    document.querySelectorAll("#sortSwitch button").forEach((b) => {
      const on = b.dataset.sort === (ui.sort === "year" ? "year" : "alpha");
      b.classList.toggle("active", on);
      b.setAttribute("aria-pressed", on ? "true" : "false");
    });
    const sel = $("docSelect");
    sel.innerHTML = '<option value="">' + esc(t("chooseRecord")) + "</option>" +
      docs.map((m) => '<option value="' + esc(m.id) + '">' + esc(m.title) + (ui.simple ? "" : " · " + esc(langName(m.language))) + "</option>").join("");
    sel.onchange = () => { if (sel.value) location.hash = encodeURIComponent(sel.value); else showHome(); };
    const cards = $("cards");
    cards.innerHTML = "";
    docs.forEach((m) => {
      const c = document.createElement("button");
      c.className = "card";
      c.innerHTML = '<div class="thumb" style="background-image:url(\'' + esc(m.image) + '\')"></div>' +
        '<div class="card-body"><div class="card-title">' + esc(m.title) + '</div>' +
        '<span class="badge ' + esc(m.language) + '">' + esc(langName(m.language)) + "</span></div>";
      c.onclick = () => { location.hash = encodeURIComponent(m.id); };
      cards.appendChild(c);
    });
    if (!MANIFEST.length) cards.innerHTML = '<p class="muted">' + esc(t("noDocs")) + "</p>";
  }

  function moveDoc(dir) {
    const docs = orderedDocs();
    if (!docs.length) return;
    let i = docs.findIndex((m) => m.id === state.id);
    i = (i + dir + docs.length) % docs.length;
    location.hash = encodeURIComponent(docs[i].id);
  }

  function route() {
    const id = decodeURIComponent(location.hash.slice(1));
    if (id && MANIFEST.some((m) => m.id === id)) {
      if (id !== state.id) {
        if (state.editing && state.dirty) toast(t("tEditsKept"));
        openDoc(id);
      }
    } else showHome();
  }

  $("prevDoc").onclick = () => moveDoc(-1);
  $("nextDoc").onclick = () => moveDoc(1);
  document.querySelector(".brand").onclick = () => { location.hash = ""; showHome(); };
  $("editMode").onchange = (e) => setEditing(e.target.checked);
  $("saveBtn").onclick = save;
  $("undoBtn").onclick = undo;
  $("discardBtn").onclick = discard;

  $("showBoxes").checked = ui.showBoxes;
  document.body.classList.toggle("show-boxes", ui.showBoxes);
  $("showBoxes").onchange = (e) => { ui.showBoxes = e.target.checked; document.body.classList.toggle("show-boxes", ui.showBoxes); saveUI(); };
  $("enhance").checked = ui.enhance;
  $("pageImg").classList.toggle("enhanced", ui.enhance);
  $("enhance").onchange = (e) => { ui.enhance = e.target.checked; $("pageImg").classList.toggle("enhanced", ui.enhance); saveUI(); };

  document.querySelectorAll("#tabs button").forEach((b) => {
    b.onclick = () => {
      document.querySelectorAll("#tabs button").forEach((x) => x.classList.toggle("active", x === b));
      $("tab-transcript").hidden = b.dataset.tab !== "transcript";
      $("tab-details").hidden = b.dataset.tab !== "details";
    };
  });

  // vertical splitter (image | text)
  $("imagePane").style.flexBasis = ui.split + "%";
  (function () {
    const sp = $("splitter");
    let on = false;
    sp.addEventListener("pointerdown", (e) => { on = true; sp.setPointerCapture(e.pointerId); sp.classList.add("dragging"); });
    sp.addEventListener("pointermove", (e) => {
      if (!on) return;
      const r = $("viewer").getBoundingClientRect();
      ui.split = Math.min(80, Math.max(25, ((e.clientX - r.left) / r.width) * 100));
      $("imagePane").style.flexBasis = ui.split + "%";
    });
    sp.addEventListener("pointerup", () => { if (on) fitTranscriptFont(); on = false; sp.classList.remove("dragging"); saveUI(); });
  })();
  // horizontal splitter (transcript / translation)
  (function () {
    const sp = $("hsplit");
    let on = false;
    sp.addEventListener("pointerdown", (e) => { on = true; sp.setPointerCapture(e.pointerId); sp.classList.add("dragging"); });
    sp.addEventListener("pointermove", (e) => {
      if (!on) return;
      const r = $("tab-transcript").getBoundingClientRect();
      ui.tsplit = Math.min(75, Math.max(12, ((r.bottom - e.clientY) / r.height) * 100));
      setSplit();
    });
    sp.addEventListener("pointerup", () => { on = false; sp.classList.remove("dragging"); saveUI(); });
  })();

  document.addEventListener("keydown", (e) => {
    if (!$("tour").hidden) {
      if (e.key === "Escape") { e.preventDefault(); closeTour(); }
      else if (e.key === "ArrowRight") { e.preventDefault(); tourGo(1); }
      else if (e.key === "ArrowLeft") { e.preventDefault(); tourGo(-1); }
      return;
    }
    const typing = e.target.closest && e.target.closest("input, textarea, select, [contenteditable=true]");
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") { if (state.editing) { e.preventDefault(); save(); } return; }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z" && !typing) { if (state.editing) { e.preventDefault(); undo(); } return; }
    if (e.key === "Escape") {
      if (state.drawing) { stopDrawing(); const r = refByKey(state.selected); if (r) openEditor(r); }
      else if (state.pinned) { pin(null); clearHover(); }
      return;
    }
    if (typing) return;
    if (e.altKey && e.key === "ArrowLeft") { moveDoc(-1); return; }
    if (e.altKey && e.key === "ArrowRight") { moveDoc(1); return; }
    if ($("viewer").hidden) return;
    if (e.key === "+" || e.key === "=") $("zoomIn").click();
    else if (e.key === "-") $("zoomOut").click();
    else if (e.key === "0") fit();
    else if (e.key.toLowerCase() === "e" && !ui.simple) setEditing(!state.editing);
    else if (e.key.toLowerCase() === "b" && state.editing && state.selected) startDrawing();
  });

  window.addEventListener("resize", () => {
    if (!$("viewer").hidden) { fit(); fitTranscriptFont(); }
    if (!$("tour").hidden) showTourStep();
  });
  window.addEventListener("hashchange", route);

  /* ------------------------------------------- simple mode and text size */

  function setSimple(on) {
    ui.simple = on;
    saveUI();
    $("simpleMode").checked = on;
    document.body.classList.toggle("simple", on);
    if (on && state.editing) setEditing(false);
    buildPicker();
    if (state.id) $("docSelect").value = state.id;
    fitTranscriptFont();
    clearHover();
  }
  $("simpleMode").onchange = (e) => setSimple(e.target.checked);

  function setFontStep(i) {
    ui.fontStep = Math.max(0, Math.min(FONT_SCALES.length - 1, i));
    saveUI();
    document.querySelectorAll(".font-size button").forEach((b) => {
      const on = +b.dataset.fs === ui.fontStep;
      b.classList.toggle("active", on);
      b.setAttribute("aria-pressed", on ? "true" : "false");
    });
    fitTranscriptFont();
  }
  document.querySelectorAll(".font-size button").forEach((b) => { b.onclick = () => setFontStep(+b.dataset.fs); });

  /* ------------------------------------------------------------ guided tour */

  const TOUR = [
    { id: "welcome" },
    { id: "scan", target: "#imagePane", demo: true, key: () => (hasTranslation() && ui.textView === "translation" ? "scanTr" : "scan") },
    { id: "view", target: "#viewSwitchBar", when: hasTranslation },
    { id: "text", target: "#transcriptWrap", demo: true, when: () => !hasTranslation() || ui.textView !== "translation" },
    { id: "translation", target: "#translationWrap", demo: true, when: () => hasTranslation() && ui.textView !== "original" },
    { id: "summary", target: '#tabs [data-tab="details"]' },
    { id: "zoom", target: ".zoom-controls" },
    { id: "size", target: ".font-size" },
    { id: "docs", target: ".doc-picker" },
  ];
  let tourSteps = [], tourI = 0;

  function demoWord() {
    const body = state.doc && state.doc.regions.find((r) => r.id === "body");
    if (!body) return state.words[0] || null;
    const ri = state.doc.regions.indexOf(body);
    const cands = state.words.filter((r) => r.ri === ri && r.li >= 2 && r.w.t.length >= 5 && r.w.b);
    return cands[0] || state.words.find((r) => r.ri === ri) || null;
  }

  function openTour() {
    if ($("viewer").hidden) {
      if (MANIFEST.length) { ui.tourDone = false; location.hash = encodeURIComponent(MANIFEST[0].id); }
      return;
    }
    if (state.editing) setEditing(false);
    $("tabs").querySelector('[data-tab="transcript"]').click();
    tourSteps = TOUR.filter((s) => !s.when || s.when());
    tourI = 0;
    $("tour").hidden = false;
    showTourStep();
  }

  function closeTour() {
    $("tour").hidden = true;
    ui.tourDone = true;
    saveUI();
    unhover();
    $("helpBtn").focus();
  }

  function tourGo(d) {
    const n = tourI + d;
    if (n < 0) return;
    if (n >= tourSteps.length) { closeTour(); return; }
    tourI = n;
    showTourStep();
  }

  function showTourStep() {
    const st = tourSteps[tourI];
    if (!st) return;
    const all = strings().tour || {};
    const key = st.key ? st.key() : st.id;
    const raw = all[key] || window.I18N.en.tour[key];
    const vars = hasTranslation()
      ? { tr: viewLabel(state.doc.translation.language), orig: viewLabel(state.doc.language) } : {};
    const tx = raw.map((x) => x.replace(/\{(\w+)\}/g, (m, k) => (vars[k] != null ? vars[k] : m)));
    $("tourStep").textContent = t("tourStepOf", { n: tourI + 1, total: tourSteps.length });
    $("tourTitle").textContent = tx[0];
    $("tourText").textContent = tx[1];
    $("tourBack").hidden = tourI === 0;
    $("tourNext").textContent = tourI === tourSteps.length - 1 ? t("tourDone") : t("tourNext");

    if (st.demo) { const r = demoWord(); state.hover = null; if (r) setHover(r, "image"); }
    else clearHover();

    const spot = $("tourSpot"), card = $("tourCard");
    const W = window.innerWidth, H = window.innerHeight, m = 18;
    const el = st.target && document.querySelector(st.target);
    let rc = null;
    if (el && el.offsetParent !== null) {
      const b = el.getBoundingClientRect(), pad = 6;
      rc = { left: Math.max(4, b.left - pad), top: Math.max(4, b.top - pad), right: Math.min(W - 4, b.right + pad), bottom: Math.min(H - 4, b.bottom + pad) };
      Object.assign(spot.style, { left: rc.left + "px", top: rc.top + "px", width: rc.right - rc.left + "px", height: rc.bottom - rc.top + "px" });
      spot.classList.remove("none");
    } else {
      Object.assign(spot.style, { left: W / 2 + "px", top: H / 2 + "px", width: "0px", height: "0px" });
      spot.classList.add("none");
    }
    const cw = card.offsetWidth, ch = card.offsetHeight;
    const clampX = (x) => Math.max(m, Math.min(W - cw - m, x));
    const clampY = (y) => Math.max(m, Math.min(H - ch - m, y));
    let x = (W - cw) / 2, y = (H - ch) / 2;
    if (rc) {
      const cy = clampY((rc.top + rc.bottom) / 2 - ch / 2), cx = clampX((rc.left + rc.right) / 2 - cw / 2);
      if (rc.bottom + m + ch < H) { x = cx; y = rc.bottom + m; }
      else if (rc.right + m + cw < W) { x = rc.right + m; y = cy; }
      else if (rc.left - m - cw > 0) { x = rc.left - m - cw; y = cy; }
      else if (rc.top - m - ch > 0) { x = cx; y = rc.top - m - ch; }
    }
    card.style.left = x + "px";
    card.style.top = y + "px";
    $("tourNext").focus();
  }

  $("tourNext").onclick = () => tourGo(1);
  $("tourBack").onclick = () => tourGo(-1);
  $("tourClose").onclick = closeTour;
  $("helpBtn").onclick = openTour;

  document.querySelectorAll(".lang-switch button[data-lang]").forEach((b) => { b.onclick = () => setLang(b.dataset.lang); });
  document.body.classList.toggle("simple", ui.simple);
  $("simpleMode").checked = ui.simple;
  setFontStep(ui.fontStep);
  applyStaticText();
  buildPicker();
  route();
  clearHover();
})();
