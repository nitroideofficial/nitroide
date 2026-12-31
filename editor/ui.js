/* NitroIDE workspace interface: status, explorer, tabs, layouts, dividers, project manager, first start, preview tools, console and problems. */
const $id = (i) => document.getElementById(i);
const nitroPhone = () => window.innerWidth <= 768;

/* ================= lightweight mode =================
   For machines with little memory: fewer background checks, no smooth effects, a calmer auto-run. */
function nitroLite() { return workspacePrefs.lite === !0; }
function nitroEditorOptions() { const l = nitroLite(); return { cursorSmoothCaretAnimation: l ? "off" : "on", cursorBlinking: l ? "solid" : "smooth", smoothScrolling: !l, occurrencesHighlight: l ? "off" : "singleFile", selectionHighlight: !l, renderLineHighlight: l ? "none" : "all", bracketPairColorization: { enabled: !l }, links: !l, colorDecorators: !l, codeLens: !1, folding: !l, renderValidationDecorations: "on" }; }
function nitroApplyLite() {
  document.documentElement.classList.toggle("nitro-lite", nitroLite());
  [htmlMonaco, cssMonaco, jsMonaco].forEach((e) => e && e.updateOptions(nitroEditorOptions()));
  try { const t = monaco.languages.typescript, d = { noSemanticValidation: nitroLite(), noSyntaxValidation: !1, noSuggestionDiagnostics: nitroLite() }; t.javascriptDefaults.setDiagnosticsOptions(d); t.typescriptDefaults.setDiagnosticsOptions(d); } catch (e) {}
}

/* ================= status and name ================= */
function setWorkspaceStatus(text, state = "ready", hold = !1) {
  _nitroSaveFailed && "running" !== state && "saving" !== state && ((text = _nitroSaveText), (state = "error"));
  const o = $id("workspaceStatus"), s = $id("workspaceStatusText"); if (!o || !s) return;
  clearTimeout(statusTimer); o.dataset.state = state; s.textContent = text;
  hold || "error" === state || (statusTimer = setTimeout(nitroShowDirty, 1800));
}
/* What the status says when nothing is happening: whether your work is stored. */
function nitroShowDirty() {
  const o = $id("workspaceStatus"), s = $id("workspaceStatusText"); if (!o || !s || "error" === o.dataset.state) return;
  if (_nitroSaveFailed) return setWorkspaceStatus(_nitroSaveText, "error");
  clearTimeout(statusTimer); o.dataset.state = _nitroDirty ? "dirty" : "ready"; s.textContent = isEmbedMode ? "Ready" : _nitroDirty ? "Unsaved" : "Saved";
}
function nitroShowName() { const b = $id("projectName"); if (b) { b.querySelector("span").textContent = currentProject.name; b.title = "Project: " + currentProject.name + ". Open the project manager."; } document.body.dataset.kind = currentProject.kind; }

/* ================= explorer and tabs ================= */
const nitroIcon = (n) => { const x = nitroExt(n); return { html: ["ph-file-html", "#e34c26"], htm: ["ph-file-html", "#e34c26"], css: ["ph-file-css", "#264de4"], js: ["ph-file-js", "#f7df1e"], mjs: ["ph-file-js", "#f7df1e"], jsx: ["ph-file-jsx", "#61dafb"], ts: ["ph-file-ts", "#3178c6"], tsx: ["ph-file-tsx", "#3178c6"], svg: ["ph-file-svg", "#ffb13b"], json: ["ph-brackets-curly", "#969da7"], md: ["ph-file-text", "#969da7"] }[x] || (/^(png|jpe?g|gif|webp|avif|ico|bmp)$/.test(x) ? ["ph-file-image", "#a78bfa"] : ["ph-file", "#969da7"]); };
const nitroIconHtml = (n) => { const [i, c] = nitroIcon(n); return `<i class="ph-fill ${i}" style="color:${c};" aria-hidden="true"></i>`; };
let nitroFolded = new Set();
function nitroFocusedFile() { const p = document.querySelector(".editor-panel.active-mobile"), k = p ? p.id.replace("Panel", "") : "html"; return activeFiles[k] || activeFiles.html; }
function renderVFS() {
  const box = $id("vfsList"), tabs = $id("mobileTabs"), site = nitroIsSite(), core = ["index.html", "style.css", "script.js"], one = nitroFocusedFile();
  const names = site ? Object.keys(vfs).concat([...assets.keys()]) : core.concat(Object.keys(vfs).filter((n) => !core.includes(n)), [...assets.keys()]);
  const open = new Set(Object.values(activeFiles)), solo = nitroPhone() || nitroLayout() === "tabs";
  const row = (n, label, depth, own) => { const q = nitroJsArg(n), h = escTxt(n), on = solo ? n === one : open.has(n); return `<div class="file-item ${on ? "active" : ""}" style="--depth:${depth}" role="button" tabindex="0" ${on ? 'aria-current="true"' : ""} onkeydown="nitroKeyClick(event)" onclick="switchFile(${q})">${nitroIconHtml(n)} <span class="vfs-filename" title="${h}">${escTxt(label)}</span> ${own ? `<div class="file-actions"><button type="button" class="file-action-btn" aria-label="Rename ${h}" title="Rename" onclick="renameFile(event, ${q})"><i class="ph-bold ph-pencil-simple"></i></button><button type="button" class="file-action-btn del" aria-label="Delete ${h}" title="Delete" onclick="deleteFile(event, ${q})"><i class="ph-bold ph-trash"></i></button></div>` : ""}</div>`; };
  if (box) {
    let out = "";
    if (site) {
      const tree = {}; names.forEach((n) => { let t = tree; const p = n.split("/"); p.slice(0, -1).forEach((d) => { t = t["/" + d] = t["/" + d] || {}; }); t[p[p.length - 1]] = n; });
      const walk = (t, at, depth) => { Object.keys(t).sort((a, b) => (b[0] === "/") - (a[0] === "/") || a.localeCompare(b)).forEach((k) => { if (k[0] !== "/") { out += row(t[k], k, depth, !0); return; } const dir = at + k.slice(1), shut = nitroFolded.has(dir); out += `<div class="file-item file-folder" style="--depth:${depth}" role="button" tabindex="0" aria-expanded="${!shut}" onkeydown="nitroKeyClick(event)" onclick="nitroFold(${nitroJsArg(dir)})"><i class="ph-bold ph-caret-${shut ? "right" : "down"}" aria-hidden="true"></i> <span class="vfs-filename">${escTxt(k.slice(1))}</span><div class="file-actions"><button type="button" class="file-action-btn" aria-label="New file in ${escTxt(dir)}" title="New file here" onclick="event.stopPropagation();createNewFile(${nitroJsArg(dir)})"><i class="ph-bold ph-plus"></i></button></div></div>`; shut || walk(t[k], dir + "/", depth + 1); }); };
      walk(tree, "", 0);
    } else names.forEach((n) => { nitroHasFile(n) || assets.has(n) ? (out += row(n, n, 0, !core.includes(n))) : 0; });
    out += `<button type="button" class="btn btn-compact btn-outline new-file-btn" onclick="createNewFile()"><i class="ph-bold ph-plus"></i> New File</button>`;
    box.innerHTML = out;
  }
  if (tabs) {
    const list = site ? (openFiles || (openFiles = [...new Set(Object.values(activeFiles).filter(Boolean))])).filter(nitroHasFile) : names.filter(nitroHasFile);
    tabs.innerHTML = list.map((n) => { const q = nitroJsArg(n), on = n === one, short = n.split("/").pop(), twin = list.some((x) => x !== n && x.split("/").pop() === short); return `<span class="tab-wrap"><button class="mob-tab ${on ? "active" : ""}" aria-pressed="${on}" title="${escTxt(n)}" onclick="switchFile(${q})">${nitroIconHtml(n)} ${escTxt(twin ? n : short)}</button>${site && list.length > 1 ? `<button type="button" class="tab-close" aria-label="Close ${escTxt(n)}" onclick="nitroCloseTab(${q})"><i class="ph-bold ph-x"></i></button>` : ""}</span>`; }).join("");
    const a = tabs.querySelector(".mob-tab.active"); a && a.scrollIntoView({ block: "nearest", inline: "nearest" });
  }
}
function nitroFold(dir) { nitroFolded.has(dir) ? nitroFolded.delete(dir) : nitroFolded.add(dir); renderVFS(); }
function nitroCloseTab(n) {
  const pane = nitroPane(n), i = openFiles.indexOf(n), was = nitroFocusedFile() === n; openFiles = openFiles.filter((x) => x !== n);
  if (activeFiles[pane] === n) { nitroSyncVfs(); nitroKeepView(pane); activeFiles[pane] = openFiles.find((x) => nitroPane(x) === pane) || n; activeFiles[pane] === n || nitroShowFile(pane); nitroSyncPills(); }
  was ? switchFile(openFiles[Math.min(i, openFiles.length - 1)]) : renderVFS(); nitroSaveView();
}
function nitroSyncPills() { [["htmlPanelPillText", "html"], ["cssPanelPillText", "css"], ["jsPanelPillText", "js"]].forEach((x) => { const el = $id(x[0]); el && (el.innerText = activeFiles[x[1]] || "No " + { html: "page", css: "CSS file", js: "script" }[x[1]] + " yet"); }); }
/* Images are shown, not edited. */
async function nitroShowAsset(n) {
  const a = assets.get(n), img = /^image\//.test(a.type), m = $id("assetModal"); $id("assetTitle").textContent = n;
  $id("assetBody").innerHTML = (img ? `<img alt="${escTxt(n)}" src="${await nitroAssetUrl(n)}">` : `<p>NitroIDE keeps this file and uses it in the preview, but cannot edit it.</p>`) + `<p class="feedback-desc">${escTxt(a.type)}, ${nitroBytes(a.data.size)}. Use it as <code>${escTxt((img ? 'src="' : 'href="') + n + '"')}</code></p>`;
  m.classList.add("active");
}
const nitroBytes = (n) => (n < 1024 ? n + " B" : n < 1048576 ? (n / 1024).toFixed(n < 10240 ? 1 : 0) + " KB" : (n / 1048576).toFixed(1) + " MB");

/* ================= layouts =================
   panes: the three editors side by side, as always. tabs: one large editor. beside: preview on the right instead of below. */
/* A phone on its side is wide but very low: one editor with the preview next to it is the only thing that leaves room for both. */
const nitroLow = () => innerWidth > 768 && innerHeight < 500;
function nitroLayout() { if (nitroLow()) return "tabs"; const l = workspacePrefs.layouts || {}; return l[currentProject.kind] || (nitroIsSite() ? "tabs" : "panes"); }
function nitroBeside() { if (nitroLow()) return !0; const l = workspacePrefs.besides || {}; return nitroPhone() ? !1 : nitroHas(l, currentProject.kind) ? l[currentProject.kind] : nitroIsSite(); }
function nitroSetLayout(layout, beside) {
  const k = currentProject.kind; saveWorkspacePrefs({ layouts: { ...workspacePrefs.layouts, [k]: layout }, besides: { ...workspacePrefs.besides, [k]: beside } }); nitroApplyLayout();
}
function nitroApplyLayout() {
  const main = $id("ideMainSplit"); if (!main || isEmbedMode) return;
  const tabs = nitroLayout() === "tabs" && !nitroPhone(), side = nitroBeside(), top = $id("editorTopSplit"), out = $id("outputBottomSplit"), bar = document.querySelector(".ide-resizer.vert");
  main.classList.toggle("layout-tabs", tabs); main.classList.toggle("layout-beside", side); $id("mobileTabs").classList.toggle("hide-on-desktop", !tabs);
  if (side) { top.style.height = out.style.height = ""; main.style.setProperty("--side", workspacePrefs.sideWidth || "50%"); }
  else { workspacePrefs.topHeight && (top.style.height = workspacePrefs.topHeight); workspacePrefs.bottomHeight && (out.style.height = workspacePrefs.bottomHeight); }
  if (bar) bar.setAttribute("aria-orientation", side ? "vertical" : "horizontal");
  const panels = ["htmlPanel", "cssPanel", "jsPanel"].map($id);
  if (tabs) { panels.forEach((p) => { p.classList.remove("collapsed"); p.style.flex = p.style.width = ""; }); panels.some((p) => p.classList.contains("active-mobile")) || panels[0].classList.add("active-mobile"); }
  else if (!nitroPhone()) { panels.forEach((p) => p.classList.remove("active-mobile")); }
  renderVFS(); nitroDividerValues(); setTimeout(() => { triggerLayoutUpdate(); nitroSizePreview(); }, 30);
}
function focusPanel(pane, quiet) {
  const p = $id(pane + "Panel"); if (!p) return;
  if (nitroPhone() || nitroLayout() === "tabs") { document.querySelectorAll(".editor-panel").forEach((x) => { x.style.display = ""; x.classList.toggle("active-mobile", x === p); }); }
  else { document.querySelectorAll(".editor-panel").forEach((x) => (x.style.display = "")); p.classList.contains("collapsed") && togglePanel(pane + "Panel"); p.style.transition = "box-shadow 0.2s ease"; p.style.boxShadow = "inset 0 0 0 1px var(--text-muted)"; setTimeout(() => (p.style.boxShadow = "none"), 300); }
  setTimeout(() => { quiet || (nitroPaneEditor(pane) && nitroPaneEditor(pane).focus()); triggerLayoutUpdate(); }, 60);
}

/* ================= dividers: mouse, touch and keyboard ================= */
function initCustomResizers() {
  const panels = ["htmlPanel", "cssPanel", "jsPanel"].map($id), row = $id("editorTopSplit"), out = $id("outputBottomSplit"), main = $id("ideMainSplit");
  const keep = () => { nitroBeside() ? saveWorkspacePrefs({ sideWidth: main.style.getPropertyValue("--side") }) : saveWorkspacePrefs({ topHeight: row.style.height, bottomHeight: out.style.height, panelFlex: panels.map((e) => ({ id: e.id, flex: e.style.flex, width: e.style.width, collapsed: e.classList.contains("collapsed") })) }); nitroDividerValues(); triggerLayoutUpdate(); };
  const columns = (i) => { const a = panels[i], b = panels[i + 1], wa = a.getBoundingClientRect().width, wb = b.getBoundingClientRect().width, all = row.getBoundingClientRect().width; return (d) => { const x = wa + d, y = wb - d, pc = (n) => `0 0 ${(n / all) * 100}%`, shut = (p, q) => { p.classList.add("collapsed"); p.style.flex = "none"; p.style.width = "40px"; q.style.flex = pc(wa + wb - 40); }; if (x < 80) shut(a, b); else if (y < 80) shut(b, a); else { a.classList.remove("collapsed"); b.classList.remove("collapsed"); a.style.flex = pc(x); b.style.flex = pc(y); } }; };
  const halves = () => { const side = nitroBeside(), k = side ? "width" : "height", a = row.getBoundingClientRect()[k], all = main.getBoundingClientRect()[k], b = out.getBoundingClientRect()[k]; return (d) => { const x = a + d, y = b - d; if (side) { x > 240 && y > 240 && main.style.setProperty("--side", (x / all) * 100 + "%"); return; } if (x > 60 && y > 40) { row.style.height = (x / all) * 100 + "%"; out.style.height = (y / all) * 100 + "%"; } }; };
  document.querySelectorAll(".ide-resizer").forEach((bar) => {
    const i = [...document.querySelectorAll(".ide-resizer.horiz")].indexOf(bar), across = () => i >= 0 || nitroBeside();
    bar.tabIndex = 0; bar.setAttribute("role", "separator"); bar.setAttribute("aria-orientation", i >= 0 ? "vertical" : "horizontal"); bar.setAttribute("aria-label", i === 0 ? "Resize HTML and CSS panels" : i === 1 ? "Resize CSS and JavaScript panels" : "Resize editors and preview"); bar.style.touchAction = "none";
    bar.addEventListener("pointerdown", (e) => {
      if (e.button) return; e.preventDefault(); const at = across() ? e.clientX : e.clientY, move = i >= 0 ? columns(i) : halves();
      bar.setPointerCapture(e.pointerId); bar.classList.add("active-drag"); document.body.classList.add("is-dragging"); document.body.style.cursor = across() ? "col-resize" : "row-resize"; document.querySelectorAll("#outPreview iframe").forEach((f) => (f.style.pointerEvents = "none"));
      const go = (m) => move((across() ? m.clientX : m.clientY) - at), end = () => { bar.removeEventListener("pointermove", go); bar.classList.remove("active-drag"); document.body.classList.remove("is-dragging"); document.body.style.cursor = ""; document.querySelectorAll("#outPreview iframe").forEach((f) => (f.style.pointerEvents = "")); keep(); };
      bar.addEventListener("pointermove", go); bar.addEventListener("lostpointercapture", end, { once: !0 });
    });
    bar.addEventListener("keydown", (e) => { const d = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 }[e.key], fits = across() ? /Left|Right/ : /Up|Down/; if (!d || !fits.test(e.key)) return; e.preventDefault(); (i >= 0 ? columns(i) : halves())(d * (e.shiftKey ? 80 : 24)); keep(); });
  });
  nitroDividerValues();
}
function nitroDividerValues() { const p = (a, b, k) => { a = $id(a).getBoundingClientRect()[k]; b = $id(b).getBoundingClientRect()[k]; return String(Math.round((a / (a + b || 1)) * 100)); }, h = document.querySelectorAll(".ide-resizer.horiz"), v = document.querySelector(".ide-resizer.vert"); h[0] && h[0].setAttribute("aria-valuenow", p("htmlPanel", "cssPanel", "width")); h[1] && h[1].setAttribute("aria-valuenow", p("cssPanel", "jsPanel", "width")); v && v.setAttribute("aria-valuenow", p("editorTopSplit", "outputBottomSplit", nitroBeside() ? "width" : "height")); }

/* ================= phones: one thing at a time, or both ================= */
function nitroPhoneView(v) { document.body.dataset.view = v; document.querySelectorAll("[data-view-btn]").forEach((b) => b.setAttribute("aria-pressed", b.dataset.viewBtn === v)); saveWorkspacePrefs({ phoneView: v }); setTimeout(() => { triggerLayoutUpdate(); nitroSizePreview(); }, 30); }
/* Choosing Preview or Console while only the code is showing brings the other half back, at full height. */
function nitroPhoneTab() { nitroPhone() && document.body.dataset.view === "code" && nitroPhoneView("output"); }
const NITRO_KEYS = ["Tab", "<", ">", "/", "{", "}", "(", ")", "[", "]", '"', "'", "=", ";", ":", "#", ".", "-", "$", "`", "↶", "↷"];
let _nitroLastEd = null;
function nitroSymbols() {
  const bar = $id("symbolBar"); if (!bar || bar.childElementCount) return;
  bar.innerHTML = NITRO_KEYS.map((k) => `<button type="button" tabindex="-1" data-key="${escTxt(k)}" aria-label="${k === "↶" ? "Undo" : k === "↷" ? "Redo" : k === "Tab" ? "Tab" : "Type " + escTxt(k)}">${escTxt(k)}</button>`).join("");
  /* pointerdown, not click: the keyboard stays open only if the editor never loses focus. */
  bar.addEventListener("pointerdown", (e) => { const b = e.target.closest("button"); if (!b) return; e.preventDefault(); b._x = e.clientX; });
  bar.addEventListener("pointerup", (e) => { const b = e.target.closest("button"), ed = _nitroLastEd; if (!b || !ed || Math.abs(e.clientX - b._x) > 10) return; e.preventDefault(); const k = b.dataset.key; ed.focus(); k === "↶" ? ed.trigger("bar", "undo") : k === "↷" ? ed.trigger("bar", "redo") : k === "Tab" ? ed.trigger("bar", "tab") : ed.trigger("keyboard", "type", { text: k }); });
}
/* The on-screen keyboard covers the page on iPhones instead of resizing it; follow what is really visible. */
function nitroFollowKeyboard() { const v = window.visualViewport, box = $id("codebox"); if (!v || !box) return; const fit = () => { const open = nitroPhone() && window.innerHeight - v.height > 120 && v.scale < 1.05; document.body.classList.toggle("keyboard-open", open); box.style.height = open ? v.height + "px" : ""; if (open) window.scrollTo(0, 0); setTimeout(triggerLayoutUpdate, 60); }; v.addEventListener("resize", fit); }

/* ================= preview tools ================= */
const NITRO_SIZES = [["fit", "Responsive", 0, 0], ["320", "320 × 568 small phone", 320, 568], ["375", "375 × 667 phone", 375, 667], ["390", "390 × 844 phone", 390, 844], ["430", "430 × 932 large phone", 430, 932], ["768", "768 × 1024 tablet", 768, 1024], ["1024", "1024 × 768 tablet, wide", 1024, 768], ["1280", "1280 × 800 laptop", 1280, 800], ["1440", "1440 × 900 desktop", 1440, 900], ["1920", "1920 × 1080 desktop", 1920, 1080]];
function nitroView() { return { w: 0, h: 0, zoom: "fit", ...(workspacePrefs.preview || {}) }; }
function nitroSetView(o) { saveWorkspacePrefs({ preview: { ...nitroView(), ...o } }); nitroSizePreview(); nitroPreviewBar(); }
function nitroPickSize(v) { if (v === "custom") return; const s = NITRO_SIZES.find((x) => x[0] === v); nitroSetView({ w: s[2], h: s[3] }); }
/* Gives the frame its exact size in CSS pixels, then scales the picture. The page always sees the size you chose. */
function nitroSizePreview() {
  const box = $id("outPreview"), f = $id("liveIframe"); if (!box || !f || isEmbedMode) return;
  const { w, h, zoom } = nitroView(), plain = !w && (zoom === "fit" || +zoom === 1);
  /* Nothing to measure for a page that simply fills its pane. Measuring here made the browser lay out the whole editor. */
  if (plain) { box.classList.remove("sized"); if (f.style.width) ["width", "height", "transform", "margin", "flex"].forEach((k) => (f.style[k] = "")); $id("previewSize").textContent = ""; return; }
  const pads = getComputedStyle(box), W = box.clientWidth - parseFloat(pads.paddingRight) - (nitroComparing() ? nitroCompareWidth() : 0), H = box.clientHeight - parseFloat(pads.paddingBottom);
  box.classList.toggle("sized", !!w);
  if (!W || !H) return;
  const pad = w ? 24 : 0, z = zoom === "fit" ? Math.min(1, (W - pad) / w, h ? (H - pad) / h : 1) : +zoom, ww = w || W / z, hh = h || (H - pad) / z;
  Object.assign(f.style, { flex: "none", width: ww + "px", height: hh + "px", transform: `scale(${z})`, transformOrigin: "0 0", margin: `${w ? Math.max(pad / 2, (H - hh * z) / 2) : 0}px ${-ww * (1 - z)}px ${-hh * (1 - z)}px ${w ? Math.max(pad / 2, (W - ww * z) / 2) : 0}px` });
  $id("previewSize").textContent = `${Math.round(ww)} × ${Math.round(hh)} at ${Math.round(z * 100)}%`;
}
function setDevice(e) { nitroSetView("mobile" === e ? { w: 375, h: 667 } : "tablet" === e ? { w: 768, h: 1024 } : { w: 0, h: 0 }); saveWorkspacePrefs({ device: e }); const m = $id("optionsMenu"); m && m.classList.remove("active"); }
function nitroPreviewBar() {
  const v = nitroView(), s = $id("sizeSelect"), nav = $id("previewNav"); if (!s) return;
  const hit = NITRO_SIZES.find((x) => x[2] === v.w && x[3] === v.h); s.innerHTML = NITRO_SIZES.map((x) => `<option value="${x[0]}">${x[1]}</option>`).join("") + (hit ? "" : `<option value="custom">${v.w} × ${v.h} custom</option>`); s.value = hit ? hit[0] : "custom"; $id("zoomSelect").value = String(v.zoom); $id("sizeW").value = v.w || ""; $id("sizeH").value = v.h || "";
  nav.hidden = !nitroIsSite(); if (nitroIsSite()) { $id("navBack").disabled = nitroTrailAt < 1; $id("navNext").disabled = nitroTrailAt >= nitroTrail.length - 1; const p = $id("pageSelect"), pages = Object.keys(vfs).filter((n) => /\.html?$/.test(n)); p.innerHTML = pages.map((n) => `<option>${escTxt(n)}</option>`).join(""); p.value = nitroPage; }
}
function nitroFullscreen() { const b = $id("outputBottomSplit"), on = !b.classList.contains("preview-full"); if (on && !nitroPhone() && b.requestFullscreen) return void b.requestFullscreen().catch(() => nitroFullToggle(!0)); document.fullscreenElement ? document.exitFullscreen() : nitroFullToggle(on); }
function nitroFullToggle(on) { $id("outputBottomSplit").classList.toggle("preview-full", on); $id("fullBtn").setAttribute("aria-pressed", on); switchOutputTab("preview"); setTimeout(nitroSizePreview, 60); }
document.addEventListener("fullscreenchange", () => nitroFullToggle(!!document.fullscreenElement));
/* A second frame with the same page at phone width, next to the main one. */
let _nitroCompare = !1; const nitroComparing = () => _nitroCompare && !nitroPhone(), nitroCompareWidth = () => Math.min(414, Math.max(240, $id("outPreview").clientWidth * 0.36));
function nitroToggleCompare() { _nitroCompare = !_nitroCompare; $id("compareBtn").setAttribute("aria-pressed", _nitroCompare); $id("outPreview").classList.toggle("comparing", nitroComparing()); nitroCompareRun(); nitroSizePreview(); }
function nitroCompareRun() {
  const box = $id("outPreview"); let f = box.querySelector(".nitro-compare"); if (f) { nitroDismiss(f); f.remove(); }
  if (!nitroComparing() || !nitroLastDoc || nitroLastDoc.project !== currentProjectId) return; f = document.createElement("iframe"); f.className = "nitro-compare"; f.title = "Preview at 390 pixels"; f.setAttribute("sandbox", $id("liveIframe").getAttribute("sandbox")); const w = nitroCompareWidth() - 24, z = Math.min(1, w / 390), H = box.clientHeight - 24; Object.assign(f.style, { width: "390px", height: H / z + "px", transform: `scale(${z})`, marginRight: `${12 - 390 * (1 - z)}px`, marginBottom: `${-(H / z) * (1 - z)}px` }); const key = nitroNewKey(); nitroAdmit(f, key, "compare"); f.srcdoc = nitroLastDoc.html.split(nitroLastDoc.key).join(key); box.appendChild(f);
}
function nitroCompareCss(m) { const e = nitroLines.get(document.querySelector(".nitro-compare")); e && e.port && e.port.postMessage(m); }
function nitroShowPaused(on) { const p = $id("previewPaused"); p && (p.hidden = !on); }
/* NitroLens is loaded the first time it is used. */
let _nitroLensOn = !1;
async function nitroToggleLens(on = !_nitroLensOn) {
  _nitroLensOn = on; $id("lensBtn").setAttribute("aria-pressed", on);
  if (on && !window.NitroLens) try { await new Promise((ok, no) => { const s = document.createElement("script"); s.src = "/editor/lens.js?v=" + NITRO_SCRIPT_VERSION; s.onload = ok; s.onerror = no; document.head.appendChild(s); }); } catch (e) { _nitroLensOn = !1; $id("lensBtn").setAttribute("aria-pressed", !1); return nitroWarn("NitroLens could not be loaded. Check your connection."); }
  if (window.NitroLens) on ? NitroLens.start() : NitroLens.stop(); on && nitroTrack("lens_opened");
}
function nitroLensReady() { _nitroLensOn && window.NitroLens && NitroLens.start(!0); }

/* ================= console ================= */
let _nitroConsoleKind = "all", _nitroConsoleText = "";
function filterConsole(kind, btn) { kind && (_nitroConsoleKind = kind); if (btn) document.querySelectorAll(".console-filters .filter-btn").forEach((e) => { e.classList.toggle("active", e === btn); e.setAttribute("aria-pressed", e === btn); }); nitroFilterRows(document.querySelectorAll("#consoleLogs .console-entry")); }
function nitroFilterRows(rows) { const want = { error: ["con-err-line"], warn: ["con-warn-line"], log: ["con-log-line", "con-ret-line"] }[_nitroConsoleKind], t = _nitroConsoleText; rows.forEach((r) => { r.style.display = (!want || want.some((c) => r.classList.contains(c))) && (!t || r.textContent.toLowerCase().includes(t)) ? "flex" : "none"; }); }
function nitroSearchConsole(v) { _nitroConsoleText = v.trim().toLowerCase(); filterConsole(); }
function nitroFlushLogs() {
  clearTimeout(_nitroLogT); _nitroLogT = 0; const s = $id("consoleLogs");
  if (s && _nitroLogQ.length) { const shown = $id("outConsole").classList.contains("active"), stick = !shown || s.scrollHeight - s.scrollTop - s.clientHeight < 40, n = s.childElementCount; s.insertAdjacentHTML("beforeend", _nitroLogQ.slice(-5000).join("")); (_nitroConsoleKind !== "all" || _nitroConsoleText) && nitroFilterRows([...s.children].slice(n)); for (let i = s.childElementCount - 5000; i > 0; i--) s.firstElementChild.remove(); shown && (stick || !n) && (s.scrollTop = s.scrollHeight); }
  _nitroLogQ = [];
}

/* ================= problems: what the editor and the running page found, with the place in your code ================= */
let nitroProblems = [], _nitroProblemTimer = 0;
function nitroShowProblem(msg, m, d) { nitroProblems.length < 100 && nitroProblems.push({ msg: msg.slice(0, 500), file: m.file || (m.line && !nitroIsSite() ? "script.js" : ""), line: m.line, col: d.col, run: !0 }); clearTimeout(_nitroProblemTimer); _nitroProblemTimer = setTimeout(nitroRenderProblems, 80); }
function nitroAllProblems() {
  const seen = new Set(), out = [];
  nitroModels.forEach((m, name) => { monaco.editor.getModelMarkers({ resource: m.model.uri }).filter((x) => x.severity >= 4).forEach((x) => out.push({ msg: x.message, file: name, line: x.startLineNumber, col: x.startColumn, warn: x.severity < 8 })); });
  return out.concat(nitroProblems).filter((p) => { const k = p.file + p.line + p.msg; return !seen.has(k) && seen.add(k); });
}
function nitroRenderProblems() {
  const list = isIdeInitialized && !isEmbedMode ? nitroAllProblems() : [], bad = list.filter((p) => !p.warn), badge = $id("problemBadge"), box = $id("problemList"), strip = $id("previewProblem"), run = nitroProblems[0];
  if (badge) { badge.hidden = !bad.length; badge.textContent = bad.length > 99 ? "99+" : bad.length; }
  if (box) box.innerHTML = list.length ? list.map((p) => `<button type="button" class="problem ${p.warn ? "warn" : "err"}" ${p.file && p.line ? `onclick="nitroGoToProblem(${nitroJsArg(p.file)},${p.line},${+p.col || 1})"` : "disabled"}><i class="ph-bold ${p.warn ? "ph-warning" : "ph-x-circle"}" aria-hidden="true"></i><span>${p.warn ? '<b class="sr-only">Warning:</b>' : '<b class="sr-only">Error:</b>'} ${escTxt(p.msg)}</span><em>${p.file ? escTxt(p.file) + (p.line ? ":" + p.line : "") : p.run ? "page" : ""}</em></button>`).join("") : '<p class="problem-none">No problems found.</p>';
  if (strip) { strip.hidden = !run || _nitroStripShut; if (run) { $id("previewProblemText").textContent = run.msg; const g = $id("previewProblemGo"); g.hidden = !(run.file && run.line); g.textContent = run.file ? run.file + ":" + run.line : ""; g.onclick = () => nitroGoToProblem(run.file, run.line, run.col || 1); } else { $id("previewProblemText").textContent = ""; $id("previewProblemGo").onclick = null; } }
}
let _nitroStripShut = !1;
function nitroClearProblems() { nitroProblems = []; _nitroStripShut = !1; nitroRenderProblems(); }
function nitroGoToProblem(file, line, col) { const pane = nitroPane(file); if (!pane || !nitroHasFile(file)) return; nitroPhone() && document.body.dataset.view === "output" && nitroPhoneView("code"); goToLine({ html: "htmlEditor", css: "cssEditor", js: "jsEditor" }[pane], line, file); const ed = nitroPaneEditor(pane); setTimeout(() => { ed.setPosition({ lineNumber: line, column: col || 1 }); ed.revealLineInCenter(line); ed.focus(); }, 80); }
function goToLine(which, line, file) {
  if (!line || line < 1) return; const pane = file && nitroHasFile(file) ? nitroPane(file) : "htmlEditor" === which ? "html" : "cssEditor" === which ? "css" : "js";
  file && nitroHasFile(file) && activeFiles[pane] !== file ? switchFile(file) : focusPanel(pane, !0);
  const ed = nitroPaneEditor(pane); if (!ed || !ed.getModel()) return; ed.revealLineInCenter(line); ed.setPosition({ lineNumber: line, column: 1 }); ed.focus();
  const d = ed.createDecorationsCollection([{ range: new monaco.Range(line, 1, line, 1), options: { isWholeLine: !0, className: "nitro-err-line" } }]); setTimeout(() => d.clear(), 2500);
}

/* ================= State tab: Nitro.watch(name, value) ================= */
let nitroStates = new Map();
function handleStateWatch(e) {
  if (typeof e.data !== "string" || e.data.length > 2e5) return;
  let v; try { v = JSON.parse(e.data); } catch (t) { v = String(e.data); } const name = String(e.name).slice(0, 200), s = nitroStates.get(name) || { n: 0 }, text = JSON.stringify(v);
  if (!nitroStates.has(name) && nitroStates.size > 200) return; if (s.n && s.text === text) return;
  nitroStates.set(name, { v, text, prev: s.n ? s.v : void 0, had: s.n > 0, n: s.n + 1, at: Date.now() }); nitroRenderStatesSoon();
}
let _nitroStateT = 0; function nitroRenderStatesSoon() { _nitroStateT = _nitroStateT || setTimeout(() => { _nitroStateT = 0; renderStateVisualizer(); }, 60); }
function renderStateVisualizer() {
  const box = $id("stateVisualizer"); if (!box) return;
  box.innerHTML = [...nitroStates].map(([k, s]) => `<section class="state-item"><header><b>${escTxt(k)}</b><span>${s.n === 1 ? "set once" : "changed " + (s.n - 1) + (s.n === 2 ? " time" : " times")}, ${new Date(s.at).toLocaleTimeString([], { hour12: !1 })}</span></header><pre class="json-block">${syntaxHighlightJSON(s.v)}</pre>${s.had ? `<details><summary>Before</summary><pre class="json-block">${syntaxHighlightJSON(s.prev === void 0 ? "undefined" : s.prev)}</pre></details>` : ""}</section>`).join("");
}
function clearState(quiet) { nitroStates = new Map(); renderStateVisualizer(); quiet || showToast("<i class='ph-bold ph-trash'></i> State Cleared"); }

/* ================= project manager ================= */
const nitroDashboardOpen = () => { const d = $id("projectDashboard"); return !!d && d.classList.contains("active"); };
let _nitroFind = "";
async function openDashboard() { $id("optionsMenu").classList.remove("active"); $id("projectDashboard").classList.add("active"); if (_nitroDirty) nitroCommitProject(); await nitroLoadCards(); nitroRefreshCard(); renderDashboard(); }
function closeDashboard() { $id("projectDashboard").classList.remove("active"); }
const nitroAgo = (t) => { const s = (Date.now() - t) / 1000; return s < 60 ? "just now" : s < 3600 ? Math.floor(s / 60) + " min ago" : s < 86400 ? Math.floor(s / 3600) + " h ago" : s < 7 * 86400 ? Math.floor(s / 86400) + " d ago" : new Date(t).toLocaleDateString([], { year: "numeric", month: "short", day: "numeric" }); };
async function renderDashboard() {
  const box = $id("projectGrid"); if (!box) return; const find = _nitroFind.toLowerCase();
  const list = projects.filter((p) => !find || p.name.toLowerCase().includes(find)).sort((a, b) => !!b.pinned - !!a.pinned || (b.id === currentProjectId) - (a.id === currentProjectId) || Math.max(b.opened || 0, b.lastModified) - Math.max(a.opened || 0, a.lastModified));
  box.innerHTML = list.map((t) => { const on = t.id === currentProjectId, q = nitroJsArg(t.id), n = escTxt(t.name), files = t.files || 3; return `<article class="proj-card ${on ? "active" : ""}">
    <div class="proj-top"><h3>${n}</h3><button type="button" class="proj-icon" aria-pressed="${!!t.pinned}" aria-label="${t.pinned ? "Unpin" : "Pin"} ${n}" title="${t.pinned ? "Unpin" : "Pin to the top"}" onclick="nitroPin(${q})"><i class="${t.pinned ? "ph-fill" : "ph-bold"} ph-push-pin"></i></button></div>
    <p>${t.kind === "site" ? "Website" : "Playground"}, ${files} file${files === 1 ? "" : "s"}, ${nitroBytes(t.chars || 0)}</p><p>Edited ${escTxt(nitroAgo(t.lastModified))}</p>
    <div class="proj-actions">${on ? '<span class="proj-badge">Open now</span>' : `<button class="btn btn-compact" onclick="switchProject(${q})">Open</button>`}<span class="proj-more"><button type="button" class="proj-icon" aria-label="Rename ${n}" title="Rename" onclick="nitroRename(${q})"><i class="ph-bold ph-pencil-simple"></i></button><button type="button" class="proj-icon" aria-label="Duplicate ${n}" title="Duplicate" onclick="nitroDuplicate(${q})"><i class="ph-bold ph-copy"></i></button><button type="button" class="proj-icon danger" aria-label="Move ${n} to Trash" title="Move to Trash" onclick="deleteProject(${q})"><i class="ph-bold ph-trash"></i></button></span></div></article>`; }).join("") || `<p class="feedback-desc">No project is called “${escTxt(_nitroFind)}”.</p>`;
  const bin = await NitroStore.listTrash(), t = $id("projectTrash"); if (!t) return; t.hidden = !bin.length;
  t.querySelector("summary").textContent = "Trash (" + bin.length + ")";
  $id("trashList").innerHTML = bin.map((x) => `<li><span><b>${escTxt(x.name)}</b> ${x.files} file${x.files === 1 ? "" : "s"}, deleted ${escTxt(nitroAgo(x.deletedAt))}</span><button class="btn btn-compact" onclick="nitroRestoreProject(${nitroJsArg(x.id)})">Restore</button><button class="btn btn-compact btn-outline danger-btn" onclick="nitroPurge(${nitroJsArg(x.id)})">Delete forever</button></li>`).join("");
}
function nitroFindProject(v) { _nitroFind = v.trim(); renderDashboard(); }
async function nitroPin(id) { const p = projects.find((x) => x.id === id); p.pinned = !p.pinned; id === currentProjectId && (currentProject.pinned = p.pinned); await NitroStore.patch(id, { pinned: p.pinned }); renderDashboard(); }
async function nitroRename(id) { const p = projects.find((x) => x.id === id), raw = prompt("Project name:", p.name), n = raw && raw.trim().slice(0, 120); if (!n || n === p.name) return; p.name = n; id === currentProjectId && ((currentProject.name = n), nitroShowName()); await NitroStore.patch(id, { name: n }); renderDashboard(); }
async function nitroDuplicate(id) {
  id === currentProjectId && (await nitroCommitProject()); const p = await NitroStore.load(id); if (!p) return;
  const copy = { ...p, id: NitroStore.newId(), name: nitroFreeName(p.name + " copy"), pinned: !1, created: Date.now(), lastModified: Date.now(), opened: 0, assets: await NitroStore.assets(id) };
  try { await NitroStore.addMany([copy]); } catch (e) { return nitroWarn("There is not enough storage for a copy."); } await nitroLoadCards(); renderDashboard(); nitroGood("Copied as &ldquo;" + escTxt(copy.name) + "&rdquo;.");
}
/* Deleting moves a project to the Trash, with its images. Nothing is lost for 30 days. */
async function deleteProject(id) {
  const p = projects.find((x) => x.id === id); if (!p) return;
  if (NitroStore.backend !== "indexeddb" && !confirm("Delete “" + p.name + "”? This browser has no Trash, so this cannot be undone.")) return;
  if (id === currentProjectId && !(await nitroCommitProject())) return nitroWarn("Your latest changes could not be saved, so the project was not deleted.");
  try { await NitroStore.trash(id); } catch (e) { return nitroWarn("The project could not be moved to the Trash. Nothing was changed."); }
  await nitroLoadCards(); _nitroDirty = !1;
  if (id === currentProjectId) { nitroRevokePreviews(); const next = projects.slice().sort((a, b) => Math.max(b.opened || 0, b.lastModified) - Math.max(a.opened || 0, a.lastModified))[0]; currentProjectId = ""; next ? await openProject(next.id, !0) : await nitroAddProject({ name: "Default Workspace", vfs: nitroCopy(defaultVfs) }); $id("projectDashboard").classList.add("active"); }
  renderDashboard(); showToast("<i class='ph-bold ph-trash' style='margin-right:6px;'></i> &ldquo;" + escTxt(p.name) + "&rdquo; is in the Trash for " + NitroStore.TRASH_DAYS + " days." + (NitroStore.backend === "indexeddb" ? ` <button class="toast-btn" onclick="nitroRestoreProject(${nitroJsArg(id)})">Undo</button>` : ""), 7e3);
}
async function nitroRestoreProject(id) { await NitroStore.untrash(id); await nitroLoadCards(); renderDashboard(); nitroGood("Project restored."); }
async function nitroPurge(id) { if (!confirm("Delete this project forever? This cannot be undone.")) return; await NitroStore.purge([id]); renderDashboard(); }

/* ================= starting something ================= */
let nitroTemplates = null;
function createNewProject() { closeDashboard(); openStart(); }
function openStart(first) { $id("startTitle").textContent = first ? "What would you like to make?" : "New project"; $id("startLead").hidden = !first; $id("startSkip").textContent = first ? "Just show me the editor" : "Cancel"; nitroStartStep("choose"); $id("startModal").classList.add("active"); }
function closeStart() { $id("startModal").classList.remove("active"); try { localStorage.setItem("nitroide_onboarded", "1"); } catch (e) {} }
function nitroStartStep(step) { ["choose", "paste", "templates"].forEach((s) => ($id("start-" + s).hidden = s !== step)); step === "paste" && setTimeout(() => $id("pasteBox").focus(), 60); step === "templates" && nitroListTemplates(); }
async function nitroStartBlank(kind) {
  closeStart(); const name = nitroFreeName(kind === "site" ? "My website" : "My playground");
  const site = { "index.html": '<!DOCTYPE html>\n<html lang="en">\n<head>\n  <meta charset="UTF-8">\n  <meta name="viewport" content="width=device-width, initial-scale=1">\n  <title>My website</title>\n  <link rel="stylesheet" href="css/style.css">\n  <script type="module" src="js/main.js"></' + 'script>\n</head>\n<body>\n  <h1>Hello</h1>\n  <p>Edit <code>index.html</code>, or go to the <a href="about.html">about page</a>.</p>\n  <p id="time"></p>\n</body>\n</html>\n', "about.html": '<!DOCTYPE html>\n<html lang="en">\n<head>\n  <meta charset="UTF-8">\n  <meta name="viewport" content="width=device-width, initial-scale=1">\n  <title>About</title>\n  <link rel="stylesheet" href="css/style.css">\n</head>\n<body>\n  <h1>About</h1>\n  <p><a href="index.html">Back</a></p>\n</body>\n</html>\n', "css/style.css": "body {\n  font-family: system-ui, sans-serif;\n  max-width: 40rem;\n  margin: 3rem auto;\n  padding: 0 1rem;\n  line-height: 1.6;\n}\n", "js/main.js": 'import { clock } from "./clock.js";\n\nclock(document.querySelector("#time"));\n', "js/clock.js": "export function clock(el) {\n  const tick = () => { el.textContent = new Date().toLocaleTimeString(); };\n  tick();\n  setInterval(tick, 1000);\n}\n" };
  (await nitroAddProject(kind === "site" ? { name, kind: "site", vfs: site, activeFiles: { html: "index.html" } } : { name, vfs: { "index.html": "<h1>Hello</h1>\n", "style.css": "body {\n  font-family: system-ui, sans-serif;\n}\n", "script.js": "" } })) && nitroTrack("project_created", { kind: kind === "site" ? "site" : "blank" });
}
async function nitroListTemplates() {
  const box = $id("templateList"); if (!nitroTemplates) { box.innerHTML = "<p class='feedback-desc'>Loading templates…</p>"; try { nitroTemplates = await (await fetchWithTimeout("/templates.json")).json(); } catch (e) { box.innerHTML = "<p class='feedback-desc'>The templates could not be loaded. Check your connection.</p>"; return; } }
  box.innerHTML = nitroTemplates.map((t) => `<button type="button" class="start-card small" onclick="nitroStartTemplate(${nitroJsArg(t.slug)})"><b>${escTxt(t.name)}</b><span>${escTxt(t.description || "")}</span></button>`).join("");
}
async function nitroStartTemplate(slug) { const t = nitroTemplates.find((x) => x.slug === slug); closeStart(); (await nitroAddProject({ name: t.name, vfs: t.files })) && nitroTrack("template_loaded", { template: slug }); }
/* Reads an answer copied from an assistant: a whole page, a fragment, or a chat reply with ``` blocks. */
function nitroReadPaste(raw) {
  const text = raw.replace(/\r\n/g, "\n").trim(); if (!text) return null; const blocks = []; text.replace(/^[ \t]*(`{3,}|~{3,})[ \t]*([\w+-]*)[^\n]*\n([\s\S]*?)^[ \t]*\1[ \t]*$/gm, (m, f, lang, code) => { blocks.push([lang.toLowerCase(), code]); return ""; });
  const pick = (...l) => blocks.filter((b) => l.includes(b[0])).map((b) => b[1].trim()).join("\n\n"); let html = blocks.length ? pick("html", "xml", "markup", "svg") : text, css = pick("css"), js = pick("js", "javascript");
  if (blocks.length && !html && !css && !js) html = blocks.map((b) => b[1]).sort((a, b) => b.length - a.length)[0].trim();
  if (!blocks.length && !/<[a-z!][^>]*>/i.test(html)) { if (/^[^{}]+\{[^{}]*:[^{}]*\}/m.test(text) && !/\b(function|const|let|var|=>)\b/.test(text)) { css = text; html = ""; } else if (/\b(function|const|let|var|console|document)\b|=>/.test(text)) { js = text; html = ""; } }
  const whole = /<html[\s>]|<!doctype html/i.test(html), title = (/<title\b[^>]*>([^<]{1,80})<\/title>/i.exec(html) || [])[1];
  if (whole) { const files = { "index.html": html + "\n" }; if (css) files["style.css"] = css + "\n"; if (js) files["script.js"] = js + "\n"; return { kind: css || js ? "playground" : "site", name: title ? title.trim() : "Pasted page", vfs: files, whole }; }
  return { kind: "playground", name: title ? title.trim() : "Pasted code", vfs: { "index.html": html + "\n", "style.css": css + "\n", "script.js": js + "\n" } };
}
function nitroPasteHint() { const r = nitroReadPaste($id("pasteBox").value), h = $id("pasteHint"); $id("pasteRun").disabled = !r; h.textContent = !r ? "" : r.whole ? (r.kind === "site" ? "A complete page. It will run exactly as written." : "A page with separate CSS or JavaScript.") : "Code for the three panes: " + [["index.html", "HTML"], ["style.css", "CSS"], ["script.js", "JavaScript"]].filter((x) => r.vfs[x[0]].trim()).map((x) => x[1]).join(", ") + "."; }
async function nitroRunPaste() { const r = nitroReadPaste($id("pasteBox").value); if (!r) return; closeStart(); if (await nitroAddProject(r)) { $id("pasteBox").value = ""; nitroTrack("project_created", { kind: "paste" }); switchOutputTab("preview"); nitroPhone() && nitroPhoneView("split"); } }
/* A playground can become a website: same files, but each page then links its own CSS and scripts. */
async function nitroConvertToSite() {
  if (nitroIsSite() || !confirm("Turn “" + currentProject.name + "” into a website project?\n\nFiles stay separate, pages link to each other, and folders, images and ES modules work. A copy is made; this project is not changed.")) return;
  nitroSyncVfs(); const files = nitroCopy(vfs), page = files["index.html"], css = Object.keys(files).filter((n) => n.endsWith(".css") && files[n].trim()), js = Object.keys(files).filter((n) => n.endsWith(".js") && files[n].trim()), babel = cdnLinks.some((u) => /babel/i.test(u)), head = css.map((n) => `  <link rel="stylesheet" href="${n}">\n`).join(""), foot = js.map((n) => `<script ${babel ? 'type="text/babel" ' : ""}src="${n}"></` + "script>\n").join(""), body = nitroStripLocalRefs(page).trim();
  files["index.html"] = /<html[\s>]/i.test(body) ? body.replace(/<\/head>/i, () => head + "</head>").replace(/<\/body>/i, () => foot + "</body>") + "\n" : `<!DOCTYPE html>\n<html lang="en">\n<head>\n  <meta charset="UTF-8">\n  <meta name="viewport" content="width=device-width, initial-scale=1">\n  <title>${escTxt(currentProject.name)}</title>\n${head}</head>\n<body>\n${body}\n${foot}</body>\n</html>\n`;
  await nitroAddProject({ name: currentProject.name + " website", kind: "site", vfs: files, cdnLinks, assets: nitroForBackup().assets, activeFiles });
}

/* ================= settings ================= */
function openSettings() { $id("optionsMenu").classList.remove("active"); const s = (i, v) => { const e = $id(i); e && (e.type === "checkbox" ? (e.checked = v) : (e.value = v)); }; s("setLayout", nitroLayout()); s("setBeside", nitroBeside() ? "beside" : "below"); s("setDelay", String(workspacePrefs.runDelay || 500)); s("setGuard", nitroGuardOn); s("setLite", nitroLite()); s("setSymbols", workspacePrefs.symbols !== !1); s("setFallback", aiFallbackOn()); s("setSessionKeys", aiSessionKeys()); $id("setLayoutFor").textContent = nitroIsSite() ? "for website projects" : "for playgrounds"; $id("settingsModal").classList.add("active"); }
function closeSettings() { $id("settingsModal").classList.remove("active"); }
function nitroSetting(k, v) { if (k === "lite") { saveWorkspacePrefs({ lite: v }); nitroApplyLite(); } if (k === "delay") saveWorkspacePrefs({ runDelay: +v }); if (k === "symbols") { saveWorkspacePrefs({ symbols: v }); document.body.classList.toggle("no-symbols", !v); } if (k === "layout") nitroSetLayout($id("setLayout").value, $id("setBeside").value === "beside"); }

/* ================= dialogs =================
   A closed dialog is hidden from the keyboard and from screen readers. An open one keeps focus until it closes, then gives it back. */
(() => {
  const IDS = ["aiDiffModal", "aiSetupModal", "timeMachineModal", "projectDashboard", "shareModal", "deployModal", "startModal", "settingsModal", "assetModal", "cmdPalette", "feedbackModal"];
  const F = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), summary, [tabindex]:not([tabindex="-1"])', stack = [], back = new Map(); let from = null;
  const items = (d) => [...d.querySelectorAll(F)].filter((n) => n.offsetParent !== null);
  document.addEventListener("focusin", (e) => { if (!stack.length && !e.target.closest(".feedback-backdrop,.cmd-palette-backdrop,.options-dropdown")) from = e.target; });
  const setup = () => IDS.forEach((id) => {
    const d = $id(id); if (!d) return;
    new MutationObserver(() => {
      const on = d.classList.contains("active"), i = stack.indexOf(d);
      if (on && i < 0) { stack.push(d); back.set(d, from); setTimeout(() => { if (!d.classList.contains("active") || d.contains(document.activeElement)) return; const t = d.querySelector("[data-autofocus]") || items(d).find((n) => !/^close/i.test(n.getAttribute("aria-label") || "")) || d; t.focus(); }, 120); }
      if (!on && i >= 0) { stack.splice(i, 1); const f = back.get(d); back.delete(d); if (!stack.length && f && document.contains(f) && f.offsetParent !== null && (d.contains(document.activeElement) || document.activeElement === document.body)) f.focus(); }
    }).observe(d, { attributes: !0, attributeFilter: ["class"] });
  });
  document.readyState === "loading" ? document.addEventListener("DOMContentLoaded", setup) : setup();
  document.addEventListener("keydown", (e) => { const d = stack[stack.length - 1]; if (e.key !== "Tab" || !d) return; const l = items(d); if (!l.length) { e.preventDefault(); return d.focus(); } const a = document.activeElement, first = l[0], last = l[l.length - 1]; if (!d.contains(a)) { e.preventDefault(); first.focus(); } else if (e.shiftKey && a === first) { e.preventDefault(); last.focus(); } else if (!e.shiftKey && a === last) { e.preventDefault(); first.focus(); } });
})();

/* ================= ready ================= */
function nitroUiReady() {
  $id("pictureItem").hidden = !nitroCanPicture(); dispatchEvent(new Event("nitro-ready"));
  document.body.classList.toggle("no-symbols", workspacePrefs.symbols === !1); nitroApplyLite(); nitroShowName(); nitroApplyLayout(); nitroPreviewBar(); nitroSizePreview(); nitroFollowKeyboard();
  if (nitroPhone()) nitroPhoneView(workspacePrefs.phoneView || "split");
  [htmlMonaco, cssMonaco, jsMonaco].forEach((ed) => ed && ed.onDidFocusEditorText(() => { _nitroLastEd = ed; nitroPhone() && nitroSymbols(); document.body.classList.add("typing"); }));
  [htmlMonaco, cssMonaco, jsMonaco].forEach((ed) => ed && ed.onDidBlurEditorText(() => setTimeout(() => { [htmlMonaco, cssMonaco, jsMonaco].some((e) => e.hasTextFocus()) || document.body.classList.remove("typing"); }, 50)));
  monaco.editor.onDidChangeMarkers(() => { clearTimeout(_nitroProblemTimer); _nitroProblemTimer = setTimeout(nitroRenderProblems, 250); });
  new ResizeObserver(() => nitroSizePreview()).observe($id("outPreview")); let phone = nitroPhone(), low = nitroLow(); window.addEventListener("resize", () => { if (phone !== nitroPhone() || low !== nitroLow()) { phone = nitroPhone(); low = nitroLow(); nitroApplyLayout(); phone && focusPanel("html", !0); } });
}
/* The start screen needs the storage, not the code editor, so a first visitor sees it right away. */
function nitroFirstScreen(show = nitroFirstVisit) {
  let seen = !0; try { seen = !!localStorage.getItem("nitroide_onboarded"); } catch (e) {}
  const m = $id("startModal"); m.querySelector(".feedback-card").inert = !1; show && !seen && !isEmbedMode ? openStart(!0) : m.classList.remove("active");
}
/* Drop or pick a whole folder. */
async function nitroDroppedFiles(dt) {
  const roots = [...(dt.items || [])].map((i) => i.webkitGetAsEntry && i.webkitGetAsEntry()).filter(Boolean); if (!roots.some((r) => r.isDirectory)) return [...dt.files]; const out = [];
  const walk = async (e, at) => { if (out.length > NITRO_LIMIT.files) return; if (e.isFile) { const f = await new Promise((ok, no) => e.file(ok, no)); Object.defineProperty(f, "webkitRelativePath", { value: at + e.name, configurable: !0 }); out.push(f); return; } if (/^(node_modules|\.git)$/.test(e.name)) return; const r = e.createReader(); for (;;) { const l = await new Promise((ok, no) => r.readEntries(ok, no)); if (!l.length) break; for (const x of l) await walk(x, at + e.name + "/"); } };
  for (const r of roots) await walk(r, ""); return out;
}

/* Monaco is the largest download by far, so it starts at once, next to opening your projects and loading the rest of the page.
   initIDE() asks for the same files later and gets them from here; if this fails, that is where the error is handled. */
if (!isEmbedMode && window.self === window.top && typeof require === "function" && require.config) try {
  const s = document.querySelector('script[src*="/vendor/monaco/vs/loader.js"]').src.split("/vs/loader.js")[0];
  require.config({ paths: { vs: s + "/vs" } }); require(["vs/editor/editor.main"], () => require(["vs/language/typescript/monaco.contribution", "vs/language/html/monaco.contribution", "vs/language/css/monaco.contribution", "vs/basic-languages/monaco.contribution"], () => {}, () => {}), () => {});
} catch (e) {}

/* ================= picture of the preview =================
   Only where the browser can prove that it photographs this very tab. */
const nitroCanPicture = () => !nitroPhone() && !!(navigator.mediaDevices && navigator.mediaDevices.getDisplayMedia && navigator.mediaDevices.setCaptureHandleConfig);
async function nitroSavePicture() {
  $id("optionsMenu").classList.remove("active"); if (!nitroCanPicture()) return nitroWarn("This browser cannot take a picture of the preview. Use your computer's own screenshot instead.");
  switchOutputTab("preview"); const name = nitroFileSlug();
  try {
    if (!window.NitroPicture) await new Promise((ok, no) => { const s = document.createElement("script"); s.src = "/editor/picture.js?v=" + NITRO_SCRIPT_VERSION; s.onload = ok; s.onerror = no; document.head.append(s); });
    const p = await NitroPicture.take(); if (!p) return; nitroSaveBlob(p.blob, name + ".png"); nitroGood("Picture saved, " + p.width + " \u00d7 " + p.height + " pixels.");
  } catch (e) { nitroWarn(e && e.message === "other" ? "Choose &ldquo;This tab&rdquo; in the browser's question. Nothing was saved." : "The picture could not be taken. Nothing was saved."); }
}
