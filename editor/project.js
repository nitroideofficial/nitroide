/* NitroIDE projects: what is open, how it is saved, files and their editors, restore points, sharing, import and export. */

/* ================= files and names ================= */
const NITRO_PANE = { html: "html", htm: "html", svg: "html", xml: "html", txt: "html", md: "html", csv: "html", css: "css", js: "js", mjs: "js", cjs: "js", json: "js", jsx: "js", ts: "js", tsx: "js", webmanifest: "js" };
const NITRO_LANG = { html: "html", htm: "html", svg: "xml", xml: "xml", md: "markdown", css: "css", js: "javascript", mjs: "javascript", cjs: "javascript", jsx: "javascript", ts: "typescript", tsx: "typescript", json: "json", webmanifest: "json" };
const NITRO_ASSET = { png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", gif: "image/gif", webp: "image/webp", avif: "image/avif", ico: "image/x-icon", bmp: "image/bmp", woff: "font/woff", woff2: "font/woff2", ttf: "font/ttf", otf: "font/otf", mp3: "audio/mpeg", wav: "audio/wav", ogg: "audio/ogg", m4a: "audio/mp4", mp4: "video/mp4", webm: "video/webm", pdf: "application/pdf", wasm: "application/wasm" };
const NITRO_LIMIT = { files: 2000, text: 2e6, allText: 2e7, asset: 1e7, assets: 5e7 };
function nitroHas(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }
function nitroHasFile(n) { return nitroHas(vfs, n); }
function nitroExt(n) { const m = /\.([a-z0-9]+)$/i.exec(n); return m ? m[1].toLowerCase() : ""; }
function nitroPane(n) { return NITRO_PANE[nitroExt(n)] || null; }
function nitroIsSite() { return currentProject.kind === "site"; }
/* One spelling for every path: no leading slash, no "..", nothing a file system or an object key could trip over. null = refuse. */
function nitroCleanPath(raw) {
  const parts = String(raw == null ? "" : raw).replace(/\\/g, "/").split("/").map((s) => s.trim()).filter((s) => s && s !== ".");
  if (!parts.length || parts.length > 20 || parts.some((s) => s === ".." || s === "__proto__" || s.length > 120 || /[\u0000-\u001f\u007f<>:"|?*]/.test(s))) return null;
  const path = parts.join("/");
  return path.length > 240 ? null : path;
}
/* A playground always has its three files. A website has exactly the files it has. */
function ensureCoreFiles(e, kind) {
  const t = {};
  if (e && typeof e === "object" && !Array.isArray(e)) Object.keys(e).forEach((k) => { if (typeof e[k] === "string" && k !== "__proto__") t[k] = e[k]; });
  if (kind === "site") { Object.keys(t).length || (t["index.html"] = ""); return t; }
  nitroHas(t, "index.html") || (t["index.html"] = "\n");
  nitroHas(t, "style.css") || (t["style.css"] = "/* Imported workspace is missing style.css */\n");
  nitroHas(t, "script.js") || (t["script.js"] = "// Imported workspace is missing script.js\n");
  return t;
}
/* Which file each pane shows. In a website a pane can have none (""). */
function normalizeActiveFiles(e, t) {
  const core = { html: "index.html", css: "style.css", js: "script.js" }, out = {};
  ["html", "css", "js"].forEach((k) => {
    const want = e && typeof e === "object" && !Array.isArray(e) ? e[k] : null;
    out[k] = typeof want === "string" && nitroPane(want) === k && nitroHas(t, want) ? want : nitroHas(t, core[k]) ? core[k] : Object.keys(t).find((n) => nitroPane(n) === k) || "";
  });
  return out;
}
function normalizeCdnLinks(e) { return Array.isArray(e) ? e.filter((x) => typeof x === "string") : []; }
/* Links that arrive from outside (share link, backup, exported page): web addresses or our own vendor files only. */
function nitroSafeLinks(e) { return normalizeCdnLinks(e).filter((u) => /^https?:\/\//i.test(u) || (/^\/vendor\/[\w.\/-]+$/.test(u) && !u.includes(".."))); }
function normalizeProject(e) {
  if (!e || typeof e !== "object" || Array.isArray(e)) return null;
  const kind = e.kind === "site" ? "site" : "playground", t = ensureCoreFiles(e.vfs, kind);
  return { ...e, kind, id: typeof e.id === "string" && e.id ? e.id : NitroStore.newId(), name: typeof e.name === "string" && e.name ? e.name : "Default Workspace", vfs: t, activeFiles: normalizeActiveFiles(e.activeFiles, t), cdnLinks: normalizeCdnLinks(e.cdnLinks), lastModified: typeof e.lastModified === "number" ? e.lastModified : Date.now() };
}

/* ================= what is open ================= */
const nitroCopy = (o) => JSON.parse(JSON.stringify(o));
/* projects: one card per project, no file contents. The open project is currentProject; vfs, activeFiles, cdnLinks and assets are its parts. */
let projects = [], currentProjectId = "", currentProject = { id: "", name: "Workspace", kind: "playground", rev: 0 };
let vfs = nitroCopy(defaultVfs), activeFiles = normalizeActiveFiles(null, vfs), openFiles = null, assets = new Map();
let nitroRestorePoints = [];
var _nitroDirty = !1, _nitroUserEdited = !1, _nitroFirstRunSent = !1, _nitroSaveFailed = !1, _nitroSaveText = "Not saved: storage full", _nitroSaveWarnedAt = 0, _nitroExternal = !1, _nitroEditSeq = 0, _nitroBase = "", _nitroRunIntent, _nitroImport;
function nitroSnapshotOf() { return { ...currentProject, vfs, activeFiles, openFiles, cdnLinks }; }
function nitroWarn(html, ms) { showToast("<i class='ph-bold ph-warning-circle' style='margin-right:6px;'></i> " + html, ms || 7e3); }
function nitroGood(html, ms) { showToast("<i class='ph-bold ph-check-circle' style='color:var(--success); margin-right:6px;'></i> " + html, ms || 2500); }

/* ================= saving =================
   One save at a time. Each asks the store to write only if nobody else has since we last read or wrote. */
let _nitroSaving = Promise.resolve(!0);
function nitroCommitProject() {
  if (isEmbedMode) return Promise.resolve(!0);
  return (_nitroSaving = _nitroSaving.catch(() => !1).then(nitroSaveNow));
}
async function nitroSaveNow() {
  nitroSyncVfs();
  const seq = _nitroEditSeq, id = currentProjectId, mine = nitroSnapshotOf(), print = NitroStore.print(mine), media = [...assets].map(([path, a]) => ({ path, type: a.type, data: a.data }));
  if (print !== _nitroBase || !mine.rev) mine.lastModified = Date.now();
  let out;
  try { out = await NitroStore.save(mine); }
  catch (e) { console.warn("NitroIDE: could not save", e); return id === currentProjectId ? nitroSaveFailed(e) : !1; }
  /* Deleted in another tab: that copy stays in the Trash, and what is on this screen becomes a project of its own. */
  if (out.gone) return nitroKeepAsCopy(mine, media, print, "", "This project was deleted in another tab. What you have here is kept as a new project.");
  if (id !== currentProjectId) return !!out.ok || (out.conflict && out.conflict.print !== print ? nitroKeepAsCopy(mine, media, print, " (copy)", "") : !!out.conflict);
  if (out.conflict) return nitroResolveConflict(out.conflict, mine, print, media);
  currentProject.rev = out.rev; currentProject.lastModified = mine.lastModified; _nitroBase = print; _nitroSaveFailed = !1;
  _nitroDirty = seq !== _nitroEditSeq;
  _nitroDirty || NitroStore.clearJournal();
  nitroRefreshCard();
  return !0;
}
/* Only a full disk is called a full disk. */
const nitroIsFull = (e) => !e || e.name === "QuotaExceededError" || /quota|full/i.test(String(e.message));
function nitroSaveFailed(e) {
  const full = nitroIsFull(e);
  _nitroSaveFailed = !0; _nitroDirty = !0; NitroStore.journal(nitroSnapshotOf());
  _nitroSaveText = full ? "Not saved: storage full" : "Not saved"; setWorkspaceStatus(_nitroSaveText, "error");
  if (Date.now() - _nitroSaveWarnedAt > 15e3) { _nitroSaveWarnedAt = Date.now(); nitroWarn(full ? "Storage is full: your latest changes are NOT saved. Use Menu &rarr; Back Up Project now, then delete a project you no longer need." : "Your latest changes are NOT saved: the browser refused to store them. Use Menu &rarr; Back Up Project now, then reload the page.", 8e3); }
  return !1;
}
/* Another tab saved this project. Only they changed it: take theirs. Both did: keep both, ours as a copy. */
async function nitroResolveConflict(theirs, mine, print, media) {
  if (theirs.print === print) { currentProject.rev = theirs.rev; _nitroBase = print; _nitroDirty = !1; NitroStore.clearJournal(); return !0; }
  if (print === _nitroBase) { nitroAdopt(theirs, { keepView: !0 }); nitroReadAssets(); showToast("<i class='ph-bold ph-info' style='margin-right:6px;'></i> Updated with changes made in another tab.", 4e3); return !0; }
  return nitroKeepAsCopy(mine, media, print, " (copy)", "This project was also edited in another tab. Your version is now a separate project.");
}
/* The version on this screen gets an id of its own, with its images. The preview starts again under that name. */
async function nitroKeepAsCopy(mine, media, print, suffix, why) {
  const seq = _nitroEditSeq, copy = { ...mine, id: NitroStore.newId(), name: mine.name + suffix, rev: 0, pinned: !1, lastModified: Date.now(), assets: media };
  try { await NitroStore.addMany([copy]); } catch (e) { return mine.id === currentProjectId ? nitroSaveFailed(e) : !1; }
  if (currentProjectId !== mine.id) { await nitroLoadCards(); return !0; }
  nitroRevokePreviews(); currentProject = { ...currentProject, id: copy.id, name: copy.name, rev: 1, lastModified: copy.lastModified, pinned: !1 }; currentProjectId = copy.id; _nitroBase = print; _nitroDirty = seq !== _nitroEditSeq; _nitroSaveFailed = !1; nitroRestorePoints = [];
  _nitroDirty || NitroStore.clearJournal(); nitroRememberOpen(); await nitroLoadCards(); nitroShowName(); nitroRun({ clear: !0 }); _nitroDirty && scheduleProjectSave();
  why && showToast("<i class='ph-bold ph-info' style='margin-right:6px;'></i> " + why + " &ldquo;" + escTxt(copy.name) + "&rdquo;", 8e3);
  return !0;
}
async function nitroReadAssets() { const id = currentProjectId, list = await NitroStore.assets(id); if (id !== currentProjectId) return; assets = new Map(list.map((a) => [a.path, { type: a.type, data: a.data }])); renderVFS(); nitroRun(); }
async function nitroLoadCards() { projects = await NitroStore.list(); }
function nitroRefreshCard() { const i = projects.findIndex((p) => p.id === currentProjectId), c = { ...currentProject, activeFiles, openFiles, cdnLinks, files: Object.keys(vfs).length, chars: Object.values(vfs).reduce((n, t) => n + t.length, 0) }; i < 0 ? projects.push(c) : (projects[i] = { ...projects[i], ...c }); }
function nitroRememberOpen() { try { localStorage.setItem("nitro_current_project_id", currentProjectId); } catch (e) {} }
/* What other tabs did. An idle tab follows at once; a tab with unsaved typing waits for its own save, which settles it. */
async function nitroFollow(m) {
  if (m.type === "upgrade") return nitroWarn("NitroIDE was updated in another tab. Reload this page to keep saving.", 1e4);
  await nitroLoadCards();
  if (m.type === "saved" && m.id === currentProjectId && m.rev > currentProject.rev && !_nitroDirty) { const p = await NitroStore.load(m.id); p && m.id === currentProjectId && !_nitroDirty && p.rev > currentProject.rev && nitroAdopt(p, { keepView: !0 }); }
  if (m.type === "assets" && m.id === currentProjectId) await nitroReadAssets();
  if (m.type === "removed" && m.id === currentProjectId) { setWorkspaceStatus("Deleted in another tab", "error"); nitroWarn("This project was moved to the Trash in another tab. It stays on screen here. If you change something, your version is kept as a new project.", 9e3); }
  if (m.type === "patched" && m.id === currentProjectId && m.fields) { Object.assign(currentProject, m.fields); nitroShowName(); }
  nitroDashboardOpen() && renderDashboard();
}
function nitroNoteEdit() { _nitroDirty = !0; _nitroEditSeq++; nitroShowDirty(); try { [htmlMonaco, cssMonaco, jsMonaco].some((e) => e && e.hasTextFocus()) && (_nitroUserEdited = !0); } catch (e) {} }
/* Last-chance save: typing and closing the tab right away must not lose work. The journal is written before this returns. */
function nitroFlushOnHide() { if (isIdeInitialized && !isEmbedMode && _nitroDirty) { nitroSyncVfs(); NitroStore.journal({ ...nitroSnapshotOf(), lastModified: Date.now() }); nitroCommitProject(); } }
window.addEventListener("pagehide", nitroFlushOnHide);
document.addEventListener("visibilitychange", () => { "hidden" === document.visibilityState && nitroFlushOnHide(); });
window.addEventListener("beforeunload", (e) => { if (!_nitroDirty || !_nitroSaveFailed || (_nitroExternal && !_nitroUserEdited)) return; e.preventDefault(); e.returnValue = ""; });

/* The database is there but did not open. Say so and keep saying it: an empty or old project list must never look like lost work. */
function nitroStoreAway() {
  const box = document.createElement("div"); box.className = "store-away"; box.setAttribute("role", "alert");
  box.innerHTML = "<p><strong>Your saved projects could not be opened right now.</strong> They have not been deleted. What you see is an older copy or an empty project. Work you do now is added to your projects next time.</p><button type='button' class='btn-secondary' onclick='location.reload()'>Try Again</button>";
  document.body.prepend(box);
}

/* ================= opening ================= */
/* Makes p the open project everywhere: state, editors, file list and preview. Never reloads the page. */
function nitroAdopt(p, o = {}) {
  const same = p.id === currentProjectId; if (!same && currentProjectId) nitroRevokePreviews(); /* first of all: pages of the old project must not see the new one */
  const view = o.keepView ? activeFiles : null;
  currentProject = { id: p.id, name: p.name, kind: p.kind, rev: p.rev || 0, created: p.created, lastModified: p.lastModified, opened: p.opened, pinned: p.pinned }; currentProjectId = p.id;
  vfs = ensureCoreFiles(p.vfs, p.kind); cdnLinks = normalizeCdnLinks(p.cdnLinks);
  activeFiles = normalizeActiveFiles(view ? { ...p.activeFiles, ...Object.fromEntries(Object.entries(view).filter((x) => x[1] && nitroHasFile(x[1]))) } : p.activeFiles, vfs);
  openFiles = Array.isArray(p.openFiles) ? p.openFiles.filter(nitroHasFile) : null;
  if (p.assets) assets = new Map(p.assets.map((a) => [a.path, { type: a.type, data: a.data }])); else if (!same) assets = new Map();
  if (p.history) nitroRestorePoints = p.history;
  _nitroBase = NitroStore.print({ vfs, cdnLinks, kind: p.kind }); _nitroDirty = !1; _nitroSaveFailed = !1;
  if (!isIdeInitialized) return;
  clearTimeout(runTimeout); clearTimeout(scheduleProjectSave.timer);
  nitroResetModels(); nitroShowName(); renderVFS(); renderCDNs(); nitroApplyLayout(); nitroPreviewHome(); nitroRun({ clear: !0 });
}
/* Only the last project asked for is opened. Every wait below is followed by the question whether that is still this one. */
let _nitroOpening = 0;
async function nitroFetchProject(id) { const [p, media, history] = await Promise.all([NitroStore.load(id), NitroStore.assets(id), NitroStore.history(id)]); return p && { ...p, assets: media, history }; }
async function openProject(id, quiet) {
  const turn = ++_nitroOpening;
  if (id === currentProjectId && isIdeInitialized) return closeDashboard();
  if (_nitroDirty && !(await nitroCommitProject()) && !confirm("Your latest changes in this project could not be saved because storage is full. Opening another project will lose them.\n\nPress Cancel to stay here and use Menu → Back Up Project first.")) return;
  if (turn !== _nitroOpening) return;
  const p = await nitroFetchProject(id); if (turn !== _nitroOpening) return;
  if (!p) return nitroWarn("That project is no longer here.");
  /* Typed while it was loading? Save that too before leaving. */
  if (_nitroDirty) { await nitroCommitProject(); if (turn !== _nitroOpening) return; }
  _nitroExternal = !1; _nitroUserEdited = !1; clearState(!0);
  p.opened = Date.now(); NitroStore.patch(id, { opened: p.opened }).catch(() => {});
  nitroAdopt(p); nitroRememberOpen(); await nitroLoadCards(); closeDashboard();
  quiet || nitroGood("Opened &ldquo;" + escTxt(p.name) + "&rdquo;.");
}
function switchProject(id) { return openProject(id); }
function nitroFreeName(base) { let n = base, i = 2; while (projects.some((p) => p.name === n)) n = base + " " + i++; return n; }
/* Adds a project and opens it. The one that was open is saved first and never touched. */
async function nitroAddProject(o) {
  const turn = ++_nitroOpening;
  if (isIdeInitialized && _nitroDirty && !(await nitroCommitProject())) return !1;
  const p = normalizeProject({ id: NitroStore.newId(), name: nitroFreeName(String(o.name || "Untitled").trim().slice(0, 120) || "Untitled"), kind: o.kind, vfs: o.vfs, activeFiles: o.activeFiles, cdnLinks: o.cdnLinks || [], lastModified: Date.now(), created: Date.now(), opened: Date.now() });
  p.assets = o.assets || [];
  let saved = !0;
  try { await NitroStore.addMany([p]); p.rev = 1; } catch (e) { console.warn("NitroIDE: could not add the project", e); saved = !1; p.rev = 0; }
  if (!saved && !o.evenIfFull) { nitroWarn("Storage is full, so a new project cannot be saved. Back up and delete one you no longer need."); return !1; }
  await nitroLoadCards(); if (turn !== _nitroOpening) return saved; /* it exists, but something else was opened meanwhile */
  p.history = []; clearState(!0); nitroAdopt(p); nitroRememberOpen(); nitroRefreshCard(); isIdeInitialized || (typeof nitroEarlyRun === "function" && nitroEarlyRun());
  if (!saved) { _nitroSaveFailed = !0; _nitroDirty = !0; }
  return saved;
}
/* Content from a link opens as its own project, so saving it can never replace yours. Opening the same link again reuses it. */
async function openScratchProject(name, files, active, links, kind) {
  _nitroExternal = !0;
  const print = NitroStore.print({ vfs: files, cdnLinks: links, kind }), same = projects.find((p) => p.print === print && (p.name === name || p.name.indexOf(name + " ") === 0));
  if (same) { const turn = ++_nitroOpening, p = await nitroFetchProject(same.id); if (turn !== _nitroOpening) return !0; nitroAdopt(p); nitroRememberOpen(); return !0; }
  return nitroAddProject({ name, vfs: files, activeFiles: active, cdnLinks: links, kind, evenIfFull: !0 });
}

/* ================= start ================= */
const nitroShared = (() => {
  /* New links carry the project after "#", which browsers do not send to the server. Old ?code= links keep working. */
  const m = /(?:^#|&)code=([^&]+)/.exec(location.hash), code = m ? m[1] : urlParams.get("code");
  if (!code) return null;
  try {
    const text = LZString.decompressFromEncodedURIComponent(code.replace(/ /g, "+"));
    if (!text || text.length > 25e5) throw new Error("size");
    const t = JSON.parse(text), kind = t.kind === "site" ? "site" : "playground";
    if (!t || typeof t.vfs !== "object" || Array.isArray(t.vfs) || !t.vfs) throw new Error("shape");
    const files = {};
    Object.keys(t.vfs).slice(0, NITRO_LIMIT.files).forEach((k) => { const c = nitroCleanPath(k); c && typeof t.vfs[k] === "string" && (files[c] = t.vfs[k]); });
    const ok = ensureCoreFiles(files, kind);
    return { kind, name: typeof t.name === "string" ? t.name.slice(0, 80) : "", vfs: ok, activeFiles: normalizeActiveFiles(t.activeFiles, ok), cdnLinks: nitroSafeLinks(t.cdnLinks) };
  } catch (e) { return { broken: !0 }; }
})();
var _sharedApplied = !1, _envName = "react" === targetEnv ? "React starter" : "tailwind" === targetEnv ? "Tailwind starter" : null, _envCdns = _envName ? cdnLinks.slice() : null;
/* The code in the address is read once. Taking it out right away keeps it out of history, analytics and error reports. */
function nitroCleanAddress() {
  if (isEmbedMode) return;
  const q = new URLSearchParams();
  urlParams.forEach((v, k) => { k.toLowerCase().indexOf("utm_") === 0 && q.set(k, v); });
  try { history.replaceState({}, document.title, location.pathname + (q.toString() ? "?" + q : "")); } catch (e) {}
}
if (nitroShared || _envName) nitroCleanAddress();
const nitroReady = (async () => {
  if (isEmbedMode) {
    if (nitroShared && !nitroShared.broken) { ({ vfs, activeFiles, cdnLinks } = nitroShared); currentProject.kind = nitroShared.kind; _sharedApplied = !0; }
    else if (_envName) cdnLinks = _envCdns.slice(); else cdnLinks = [];
    return;
  }
  cdnLinks = [];
  const moved = await NitroStore.start();
  NitroStore.on((m) => { nitroFollow(m).catch(() => {}); });
  await nitroLoadCards();
  let first = !projects.length;
  if (first) { await NitroStore.addMany([normalizeProject({ id: NitroStore.newId(), name: "Default Workspace", vfs: nitroCopy(defaultVfs), lastModified: Date.now(), created: Date.now() })]).catch(() => {}); await nitroLoadCards(); }
  let want = null; try { want = localStorage.getItem("nitro_current_project_id"); } catch (e) {}
  const card = projects.find((p) => p.id === want) || projects.slice().sort((a, b) => (b.opened || b.lastModified) - (a.opened || a.lastModified))[0];
  const p = (card && (await nitroFetchProject(card.id))) || normalizeProject({ name: "Default Workspace", vfs: nitroCopy(defaultVfs) });
  nitroAdopt(p); nitroRememberOpen();
  if (moved.unsaved && moved.unsaved.length) {
    /* The disk is full, so work from last time is still only in its recovery record. Show the newest, marked as unsaved. */
    const u = moved.unsaved[0], home = projects.find((x) => x.id === u.id);
    if (home) { if (home.id !== p.id) { const q = await nitroFetchProject(home.id); q && nitroAdopt(q); } vfs = u.vfs; cdnLinks = u.cdnLinks; activeFiles = u.activeFiles; }
    if (home && home.rev !== u.rev) currentProject.rev = u.rev || 1;
    _nitroDirty = !0; _nitroSaveFailed = !0; setTimeout(() => nitroSaveFailed(), 1200);
  }
  /* Opening a link or a starter as a project needs the files after this one. On a real network they can still be on their way. */
  if ((_envName || (nitroShared && !nitroShared.broken)) && typeof clearState !== "function") await new Promise((r) => addEventListener("DOMContentLoaded", r, { once: !0 }));
  if (_envName && !(nitroShared && !nitroShared.broken)) await openScratchProject(_envName, nitroCopy(defaultVfs), null, _envCdns.slice());
  else if (nitroShared && !nitroShared.broken) {
    const ok = await openScratchProject(nitroShared.name || "Shared project", nitroShared.vfs, nitroShared.activeFiles, nitroShared.cdnLinks, nitroShared.kind);
    _sharedApplied = !0;
    setTimeout(() => ok ? nitroGood("Opened shared project. Your own projects are untouched.", 6e3) : nitroWarn("Opened shared project, but it is NOT saved: storage is full. Your own projects are untouched."), 0);
  } else if (nitroShared) setTimeout(() => nitroWarn("This share link is damaged or incomplete, so your own workspace was opened instead."), 0);
  nitroFirstVisit = first && !externalImportRequested && !nitroShared && !_envName;
  typeof nitroFirstScreen === "function" ? nitroFirstScreen() : addEventListener("DOMContentLoaded", () => nitroFirstScreen(), { once: !0 });
  if (moved.recovered) setTimeout(() => nitroGood("Work that had not been saved last time was recovered.", 6e3), 900);
  if (moved.away) nitroStoreAway();
  else if (moved.failed && localStorage.getItem("nitro_projects")) setTimeout(() => nitroWarn("This browser blocks the storage NitroIDE prefers, so projects are kept in a smaller one. Back up anything important.", 9e3), 1500);
})().catch((e) => { console.error("NitroIDE: start failed", e); typeof nitroFirstScreen === "function" && nitroFirstScreen(!1); setTimeout(() => nitroWarn("Your projects could not be opened. Nothing was deleted. Try reloading the page.", 12e3), 0); });
var nitroFirstVisit = !1;
async function applyExternalImport(e) {
  if (_envName || _sharedApplied) return;
  if (isEmbedMode) { vfs = e.vfs; activeFiles = normalizeActiveFiles(e.activeFiles, vfs); currentProject.kind = e.kind || "playground"; return; }
  await openScratchProject(e.name || "Imported project", e.vfs, e.activeFiles, [], e.kind);
}

/* ================= one editor model per file =================
   Each file keeps its own undo history, cursor and scroll position while the project is open. */
const nitroModels = new Map();
let _nitroModelNo = 0; /* part of each address, so reopening a project never meets a model that is not gone yet */
function nitroPaneEditor(pane) { return pane === "html" ? htmlMonaco : pane === "css" ? cssMonaco : jsMonaco; }
function nitroModel(name) {
  let m = nitroModels.get(name);
  /* The address has to end in the real file name: Monaco takes from it whether this is JavaScript or strict TypeScript. */
  if (!m) { const uri = monaco.Uri.from({ scheme: "file", path: "/" + _nitroModelNo + "/" + name }), old = monaco.editor.getModel(uri); old && old.dispose(); m = { model: monaco.editor.createModel(vfs[name], NITRO_LANG[nitroExt(name)] || "plaintext", uri), view: null }; nitroModels.set(name, m); }
  return m;
}
let _nitroEmpty = null;
function nitroShowFile(pane) {
  const ed = nitroPaneEditor(pane), name = activeFiles[pane];
  if (!ed) return;
  if (!name) { _nitroEmpty = _nitroEmpty || {}; const e = (_nitroEmpty[pane] = _nitroEmpty[pane] || monaco.editor.createModel("", "plaintext")); ed.getModel() !== e && ed.setModel(e); ed.updateOptions({ readOnly: !0 }); return; }
  const m = nitroModel(name);
  if (ed.getModel() !== m.model) { nitroKeepView(pane); ed.setModel(m.model); m.view && ed.restoreViewState(m.view); }
  ed._nitroFile = name; ed.updateOptions({ readOnly: isEmbedMode });
}
function nitroKeepView(pane) { const ed = nitroPaneEditor(pane), m = ed && ed._nitroFile && nitroModels.get(ed._nitroFile); m && ed.getModel() === m.model && (m.view = ed.saveViewState()); }
/* After vfs was replaced as a whole. Same files keep their models when only the text differs, so undo survives a restore. */
function nitroResetModels(keep) {
  isRestoringSnapshot = !0;
  try {
    if (!keep) { _nitroModelNo++; const old = [...nitroModels.values()]; nitroModels.clear(); [htmlMonaco, cssMonaco, jsMonaco].forEach((e) => { e && (e._nitroFile = null); }); ["html", "css", "js"].forEach(nitroShowFile); old.forEach((m) => m.model.dispose()); }
    else { [...nitroModels.keys()].forEach((n) => { const m = nitroModels.get(n); if (!nitroHasFile(n)) { nitroModels.delete(n); m.gone = !0; } else if (m.model.getValue() !== vfs[n]) { m.model.pushStackElement(); m.model.pushEditOperations([], [{ range: m.model.getFullModelRange(), text: vfs[n] }], () => null); m.model.pushStackElement(); } }); ["html", "css", "js"].forEach(nitroShowFile); }
  } finally { isRestoringSnapshot = !1; }
  nitroSyncPills();
}
function nitroDropModel(name) { const m = nitroModels.get(name); if (m) { nitroModels.delete(name); setTimeout(() => m.model.dispose(), 0); } }
function nitroSyncVfs() { if (isIdeInitialized) ["html", "css", "js"].forEach((k) => { const ed = nitroPaneEditor(k), n = activeFiles[k]; ed && n && nitroHasFile(n) && ed._nitroFile === n && (vfs[n] = ed.getValue()); }); }
/* The one way to change a file's text from outside its editor. Keeps undo when the file has a model. */
function nitroWriteFile(name, text, source) {
  if (!nitroHasFile(name)) return !1;
  const pane = nitroPane(name), ed = nitroPaneEditor(pane), m = nitroModels.get(name);
  if (ed && ed._nitroFile === name && ed.getModel() === (m && m.model)) { ed.pushUndoStop(); ed.executeEdits(source || "nitro", [{ range: m.model.getFullModelRange(), text }]); ed.pushUndoStop(); return !0; }
  if (m) { m.model.pushStackElement(); m.model.pushEditOperations([], [{ range: m.model.getFullModelRange(), text }], () => null); m.model.pushStackElement(); }
  vfs[name] = text; queueUpdate(pane || "js");
  return !0;
}

/* ================= files ================= */
function switchFile(name) {
  const pane = nitroPane(name);
  if (!pane || !nitroHasFile(name)) return nitroHasAsset(name) ? nitroShowAsset(name) : void 0;
  nitroSyncVfs(); nitroKeepView(pane); activeFiles[pane] = name;
  openFiles && !openFiles.includes(name) && openFiles.push(name);
  nitroShowFile(pane); nitroSyncPills(); focusPanel(pane); renderVFS(); nitroSaveView();
  window.innerWidth <= 768 && toggleSidebar("close");
}
let _nitroViewTimer = 0;
function nitroSaveView() { clearTimeout(_nitroViewTimer); isEmbedMode || (_nitroViewTimer = setTimeout(() => NitroStore.patch(currentProjectId, { activeFiles: { ...activeFiles }, openFiles }).catch(() => {}), 600)); }
function nitroStarter(name) { const x = nitroExt(name); return x === "js" || x === "mjs" ? "// " + name + "\n" : x === "css" ? "/* " + name + " */\n" : x === "json" ? "{}\n" : x === "html" ? (nitroIsSite() ? '<!DOCTYPE html>\n<html lang="en">\n<head>\n  <meta charset="UTF-8">\n  <meta name="viewport" content="width=device-width, initial-scale=1">\n  <title>' + name.replace(/^.*\/|\.html$/g, "") + "</title>\n</head>\n<body>\n\n</body>\n</html>\n" : "\n<div>\n  \n</div>\n") : ""; }
function createNewFile(folder) {
  let raw = prompt(nitroIsSite() ? "File name. Use slashes for folders (for example css/theme.css or pages/about.html):" : "Enter filename (e.g., utils.js, theme.css, nav.html):", typeof folder === "string" ? folder + "/" : "");
  if (!raw || !(raw = raw.trim())) return;
  let name = nitroCleanPath(raw);
  if (!name) return nitroWarn("That name has characters a file name cannot have.");
  name.split("/").pop().includes(".") || (name += ".js");
  if (Object.keys(vfs).concat([...assets.keys()]).some((n) => n.toLowerCase() === name.toLowerCase())) return nitroWarn("File already exists!");
  if (!nitroPane(name) || (!nitroIsSite() && !/\.(html|css|js)$/.test(name))) return nitroWarn(nitroIsSite() ? "NitroIDE cannot edit that kind of file." : "Only .js, .css, and .html files supported.");
  vfs[name] = nitroStarter(name); renderVFS(); switchFile(name); nitroNoteEdit(); smartRun();
}
function renameFile(e, t) {
  e && e.stopPropagation();
  const raw = prompt("Rename file:", t); if (!raw || raw.trim() === t) return;
  let n = nitroCleanPath(raw); if (!n) return nitroWarn("That name has characters a file name cannot have.");
  const ext = "." + nitroExt(t); n.split("/").pop().includes(".") || (n += ext);
  if ("." + nitroExt(n) !== ext) return nitroWarn("Cannot change file extension.");
  if (Object.keys(vfs).concat([...assets.keys()]).some((x) => x !== t && x.toLowerCase() === n.toLowerCase())) return nitroWarn("Name already exists.");
  if (nitroHasAsset(t)) return nitroMoveAsset(t, n);
  nitroSyncVfs();
  /* Keep the file's place in the list: the order decides the order scripts run in. */
  const order = {}; Object.keys(vfs).forEach((k) => { order[k === t ? n : k] = vfs[k]; }); vfs = order;
  const pane = nitroPane(t); nitroKeepView(pane);
  const view = (nitroModels.get(t) || {}).view; nitroDropModel(t);
  openFiles && (openFiles = openFiles.map((x) => (x === t ? n : x)));
  if (activeFiles[pane] === t) { activeFiles[pane] = n; nitroPaneEditor(pane)._nitroFile = null; nitroModel(n).view = view; nitroShowFile(pane); }
  nitroSyncPills(); renderVFS(); nitroNoteEdit(); smartRun();
}
async function deleteFile(e, t) {
  e && e.stopPropagation();
  if (!confirm("Delete " + t + "?")) return;
  const home = currentProjectId;
  if (nitroHasAsset(t)) { assets.delete(t); await NitroStore.removeAsset(home, t).catch(() => {}); if (home !== currentProjectId) return; renderVFS(); return void smartRun(); }
  nitroSyncVfs(); await saveTimeSnapshot("delete"); if (home !== currentProjectId || !nitroHasFile(t)) return;
  const pane = nitroPane(t); delete vfs[t]; openFiles && (openFiles = openFiles.filter((x) => x !== t));
  if (!nitroIsSite()) vfs = ensureCoreFiles(vfs);
  if (activeFiles[pane] === t) { activeFiles[pane] = ""; nitroPaneEditor(pane)._nitroFile = null; activeFiles = normalizeActiveFiles(activeFiles, vfs); nitroShowFile(pane); }
  nitroDropModel(t); nitroSyncPills(); renderVFS(); nitroNoteEdit(); smartRun();
}
function nitroHasAsset(n) { return assets.has(n); }
async function nitroMoveAsset(a, b) { const home = currentProjectId, x = assets.get(a); try { await NitroStore.putAssets(home, [{ path: b, type: x.type, data: x.data }]); await NitroStore.removeAsset(home, a); } catch (e) { return nitroWarn("The file could not be renamed."); } if (home !== currentProjectId) return; assets.delete(a); assets.set(b, x); renderVFS(); smartRun(); }

/* ================= restore points ================= */
function readTimeSnapshots() { return nitroRestorePoints; }
function nitroSameAsLatestSnapshot() { const s = nitroRestorePoints[0]; return !!s && JSON.stringify(s.vfs) === JSON.stringify(vfs); }
/* Resolves to the restore point's id only when it is really stored. */
async function saveTimeSnapshot(reason = "compile") {
  const files = { ...vfs }, now = Date.now();
  const snap = { id: `snap_${now}_${Math.random().toString(36).slice(2, 7)}`, createdAt: now, reason, projectId: currentProjectId, projectName: currentProject.name, fileCount: Object.keys(files).length, totalChars: getSnapshotCharCount(files), activeFiles: { ...activeFiles }, cdnLinks: cdnLinks.slice(), vfs: files, console: { total: 0, errors: 0, warnings: 0, logs: 0, preview: [], pending: !0 } };
  try { await NitroStore.addSnapshot(snap); } catch (e) { nitroWarn("History storage is full."); return null; }
  if (snap.projectId === currentProjectId) { nitroRestorePoints = [snap, ...nitroRestorePoints].slice(0, NitroStore.HISTORY_LIMIT); renderTimeMachineList(); }
  return snap.id;
}
function finalizeTimeSnapshot(id) { const s = nitroRestorePoints.find((x) => x.id === id); if (s) { s.console = { ...getConsoleSummary(), pending: !1 }; NitroStore.addSnapshot(s).catch(() => {}); renderTimeMachineList(); } }
async function clearTimeSnapshots() { if (!confirm("Clear all local snapshots for this project?")) return; await NitroStore.clearHistory(currentProjectId).catch(() => {}); nitroRestorePoints = []; renderTimeMachineList(); nitroGood("Local history cleared."); }
async function restoreTimeSnapshot(id) {
  const t = nitroRestorePoints.find((x) => x.id === id);
  if (!t || !t.vfs || !Object.keys(t.vfs).length) return nitroWarn("Snapshot not found.");
  nitroSyncVfs(); const home = currentProjectId;
  if (!nitroSameAsLatestSnapshot() && !(await saveTimeSnapshot("restore")) && !confirm("Storage is full, so your current version cannot be kept as a restore point. Restoring will replace it.\n\nPress Cancel and use Menu → Back Up Project if you want to keep it.")) return;
  if (home !== currentProjectId) return;
  vfs = ensureCoreFiles(t.vfs, currentProject.kind); activeFiles = normalizeActiveFiles(t.activeFiles, vfs); openFiles && (openFiles = openFiles.filter(nitroHasFile));
  Array.isArray(t.cdnLinks) && ((cdnLinks = normalizeCdnLinks(t.cdnLinks)), renderCDNs());
  nitroResetModels(!0); renderVFS(); triggerLayoutUpdate(); closeTimeMachine(); nitroNoteEdit();
  const ok = await smartRun(!1);
  ok ? showToast("<i class='ph-bold ph-arrow-counter-clockwise' style='margin-right:6px;'></i> Snapshot restored.") : nitroWarn("Snapshot restored in the editor, but NOT saved: storage is full.");
}

/* ================= sharing ================= */
/* A link this long still opens in NitroIDE, but chat apps and social sites cut long addresses. */
var NITRO_LONG_SHARE_URL = 8000, NITRO_MAX_SHARE_URL = 100000;
function buildShareUrl(embed) {
  if ("undefined" == typeof LZString) return null;
  isEmbedMode || nitroSyncVfs();
  const o = { vfs, activeFiles, cdnLinks }; nitroIsSite() && ((o.kind = "site"), (o.name = currentProject.name));
  return location.origin + location.pathname + (embed ? "?embed=1" : "") + "#code=" + LZString.compressToEncodedURIComponent(JSON.stringify(o));
}
function copyEmbedCode() {
  const url = buildShareUrl(!0);
  if (!url) return nitroWarn("Compression library missing.");
  if (url.length > NITRO_MAX_SHARE_URL) return nitroWarn("This project is too large to embed by link. Host the exported ZIP instead.", 5e3);
  nitroCopyText('<iframe src="' + url + '" width="100%" height="500" frameborder="0" title="' + escTxt(currentProject.name) + '" loading="lazy"></iframe>').then((ok) => { ok ? (showToast("Embed code copied!"), nitroTrack("share_created", { method: "embed" })) : showToast("Your browser blocked copying. Open Share, copy the link, and see the embed docs.", 5e3); });
}
function openShareModal() {
  const url = buildShareUrl(), $ = (i) => document.getElementById(i);
  if (!url) return nitroWarn("Compression library missing.");
  const m = (vfs["index.html"] || "").match(/<title\b[^<>]{0,200}>([^<]{0,300})<\/title>/i), title = (m && m[1].trim()) || "NitroIDE workspace";
  $("shareTitle").textContent = title; $("shareLinkInput").value = url;
  const huge = url.length > NITRO_MAX_SHARE_URL, long = url.length > NITRO_LONG_SHARE_URL, note = [];
  if (huge) note.push("This project makes a " + url.length.toLocaleString() + "-character link, which is too long to be reliable. Send the ZIP instead.");
  else if (long) note.push("This is a long link (" + url.length.toLocaleString() + " characters). It opens in a browser, but chat apps and social sites may cut it. Email or a file works better, or send the ZIP.");
  if (assets.size) note.push("Images and other media files (" + assets.size + ") are not part of a link. Send the ZIP to include them.");
  $("shareTooLong").style.display = note.length ? "" : "none"; $("shareTooLongText").textContent = note.join(" ");
  document.querySelectorAll("#shareModal .share-link-row").forEach((x) => { x.hidden = huge; });
  document.querySelectorAll("#shareModal .share-social-row,#shareNative").forEach((x) => { x.hidden = huge || long; });
  const text = encodeURIComponent(title + " \u2014 built with NitroIDE"), u = encodeURIComponent(url);
  $("shareX").href = "https://twitter.com/intent/tweet?text=" + text + "&url=" + u; $("shareWa").href = "https://wa.me/?text=" + text + "%20" + u; $("shareTg").href = "https://t.me/share/url?url=" + u + "&text=" + text;
  $("shareNative").style.display = navigator.share ? "" : "none"; $("shareModal").classList.add("active"); window._shareUrl = url; window._shareTitle = title;
}

/* ================= import ================= */
/* The library is never asked to check sums: it would unpack everything, limits or not, just to look.
   Reads one ZIP entry and stops as soon as it is larger than it may be, whatever size the ZIP claims. */
function nitroUnzip(entry, limit) {
  return new Promise((ok, no) => {
    const parts = []; let n = 0, dead = !1; const s = entry.internalStream("uint8array");
    s.on("data", (d) => { if (dead) return; n += d.length; if (n > limit) { dead = !0; s.pause(); no(new Error("too large")); return; } parts.push(d); }).on("error", no).on("end", () => { if (dead) return; const out = new Uint8Array(n); let i = 0; parts.forEach((p) => { out.set(p, i); i += p.length; }); const sum = entry._data && entry._data.crc32; if (typeof sum === "number" && deployCrc32(out) !== sum >>> 0) return no(new Error("a file in it is damaged")); ok(out); }).resume();
  });
}
const nitroText = (bytes) => new TextDecoder("utf-8").decode(bytes);
function nitroUnwrapExport(inc, links) {
  if (!inc["index.html"] || !/data-nitro=/.test(inc["index.html"])) return;
  const raw = inc["index.html"], d = new DOMParser().parseFromString(raw, "text/html"), q = (x) => Array.from(d.querySelectorAll('[data-nitro="' + x + '"]'));
  links.push(...nitroSafeLinks(q("cdn").map((n) => n.getAttribute("src") || n.getAttribute("href"))));
  const css = q("css")[0], js = q("js")[0];
  css && !inc["style.css"] && (inc["style.css"] = css.textContent.trim().replace(/<\\\/style/gi, "</style") + "\n");
  js && !inc["script.js"] && (inc["script.js"] = js.textContent.trim().replace(/<\\\/script/gi, "</script") + "\n");
  const own = /^<!DOCTYPE html>\n<html lang="en">\n<head>\n  <meta charset="UTF-8">\n  <meta name="viewport"/.test(raw);
  d.querySelectorAll("[data-nitro]").forEach((n) => n.remove());
  inc["index.html"] = own ? d.body.innerHTML.trim() + "\n" : "<!DOCTYPE html>\n" + d.documentElement.outerHTML;
}
/* Everything readable in the chosen files. {files, media, links, skipped, folder} or {backup} */
async function nitroReadFiles(list) {
  const files = {}, media = [], links = [], skipped = []; let text = 0, bin = 0, name = "";
  const put = (path, bytes) => {
    const p = nitroCleanPath(path), x = p && nitroExt(p);
    if (!p || (!NITRO_PANE[x] && !NITRO_ASSET[x])) return void skipped.push(path);
    if (Object.keys(files).length + media.length >= NITRO_LIMIT.files) throw new Error("more than " + NITRO_LIMIT.files + " files");
    if (NITRO_PANE[x]) { text += bytes.length; if (bytes.length > NITRO_LIMIT.text || text > NITRO_LIMIT.allText) throw new Error("too large"); files[p] = nitroText(bytes); }
    else { bin += bytes.length; if (bin > NITRO_LIMIT.assets) throw new Error("too large"); media.push({ path: p, type: NITRO_ASSET[x], data: new Blob([bytes], { type: NITRO_ASSET[x] }) }); }
  };
  const paths = list.map((f) => f.webkitRelativePath || ""), top = (paths[0] || "").split("/")[0], base = paths[0] && paths.every((p) => p.startsWith(top + "/")) ? top + "/" : ""; name = base && top;
  for (const f of list) {
    if (/(^|\/)(node_modules|\.git|__MACOSX)\//.test(f.webkitRelativePath || "")) continue;
    if (!/\.zip$/i.test(f.name)) { if (f.size > NITRO_LIMIT.asset) throw new Error("too large"); put((f.webkitRelativePath || f.name).slice(base.length), new Uint8Array(await f.arrayBuffer())); continue; }
    await ensureJSZip();
    if (f.size > NITRO_LIMIT.allText + NITRO_LIMIT.assets) throw new Error("too large");
    let z; try { z = await JSZip.loadAsync(f); } catch (e) { throw new Error("not a readable ZIP"); }
    const names = Object.keys(z.files).filter((n) => !z.files[n].dir && !/(^|\/)(__MACOSX|node_modules|\.git)\//.test(n) && !/(^|\/)(\.DS_Store|Thumbs\.db)$/.test(n));
    const man = names.find((n) => /^([^/]+\/)?nitroide-backup\.json$/.test(n)); if (man) return { backup: [z, man] };
    if (names.length > NITRO_LIMIT.files) throw new Error("more than " + NITRO_LIMIT.files + " files");
    if (names.reduce((a, n) => a + ((z.files[n]._data && z.files[n]._data.uncompressedSize) || 0), 0) > NITRO_LIMIT.allText + NITRO_LIMIT.assets) throw new Error("too large");
    /* Most ZIPs wrap the site in one folder; paths start inside it. */
    const root = names.length && names[0].includes("/") && names.every((n) => n.split("/")[0] === names[0].split("/")[0]) ? names[0].split("/")[0] + "/" : "";
    for (const n of names) { const x = nitroExt(n); if (!NITRO_PANE[x] && !NITRO_ASSET[x]) { skipped.push(n); continue; } put(n.slice(root.length), await nitroUnzip(z.files[n], NITRO_PANE[x] ? NITRO_LIMIT.text : NITRO_LIMIT.asset)); }
    name = name || f.name.replace(/\.zip$/i, "") || root.slice(0, -1);
  }
  nitroUnwrapExport(files, links);
  return { files, media, links, skipped, name };
}
async function processImportedFiles(list) {
  if (!isIdeInitialized) return;
  const arr = Array.from(list), many = arr.some((f) => /\.zip$/i.test(f.name) || f.webkitRelativePath);
  showToast("<i class='ph-bold ph-spinner-gap' style='margin-right:6px;'></i> Importing...");
  const menu = document.getElementById("optionsMenu"); menu && menu.classList.remove("active");
  const home = currentProjectId, moved = () => home !== currentProjectId && (nitroWarn("You opened another project while the files were being read, so nothing was imported. Import them again here if you want them in this one.", 8e3), !0);
  let r;
  try { r = await nitroReadFiles(arr); }
  catch (e) { return nitroWarn(e.message === "jszip-load" ? "Could not load ZIP library. Check connection." : "Nothing was imported: " + (e.message === "too large" ? "that is too large for the browser editor" : escTxt(e.message)) + ".", 6e3); }
  if (r.backup) return nitroRestoreBackup(...r.backup);
  const names = Object.keys(r.files), left = r.skipped.length ? " " + r.skipped.length + " file" + (r.skipped.length > 1 ? "s were" : " was") + " left out (not something a web page can use)." : "";
  if (!names.length && !r.media.length) return nitroWarn("No files here that NitroIDE can open." + left);
  /* A website, with folders, several pages or images, becomes its own project with every path unchanged. */
  const flat = names.every((n) => /^[^/]+\.(html|css|js)$/.test(n)), pages = names.filter((n) => /\.html?$/.test(n)).length, whole = /<html[\s>]/i.test(r.files["index.html"] || "");
  if (many && names.length && (!flat || pages > 1 || r.media.length || (whole && names.length > 1 && !names.every((n) => /^(index\.html|style\.css|script\.js)$/.test(n))))) {
    const ok = await nitroAddProject({ name: r.name || "Imported website", kind: "site", vfs: r.files, cdnLinks: r.links, assets: r.media, activeFiles: { html: names.find((n) => n === "index.html") || names.find((n) => /\.html?$/.test(n)) } });
    ok && (nitroTrack("project_imported", { kind: "site" }), nitroGood("Imported " + (names.length + r.media.length) + " files as a new website project, folders included." + left, 6e3));
    closeDashboard(); return;
  }
  if (moved()) return;
  nitroSyncVfs();
  const clash = names.filter((n) => nitroHasFile(n) && vfs[n].trim() && vfs[n] !== r.files[n] && vfs[n] !== defaultVfs[n]), stop = () => void showToast("Import cancelled. Nothing was changed.");
  if (clash.length) {
    if (!confirm("Importing will replace " + clash.join(", ") + " in “" + currentProject.name + "”.\n\nYour current version is kept in Menu → History — Time Machine. Continue?")) return stop();
    if (!(await saveTimeSnapshot("import"))) {
      /* No restore point means no undo: only go on once the user holds a backup file. */
      if (!confirm("Storage is full, so a restore point could not be saved. Nothing has been changed yet.\n\nPress OK to download a backup of this project first, or Cancel to stop the import.")) return stop();
      const file = await nitroMakeBackup([nitroForBackup()]).catch(() => null);
      if (!file) return nitroWarn("The backup could not be created, so nothing was imported.", 6e3);
      const name = nitroFileSlug() + "-backup.zip"; nitroSaveBlob(file, name);
      if (!confirm("Check that " + name + " is in your downloads.\n\nPress OK to import now and replace the current files, or Cancel to stop.")) return stop();
    }
  }
  if (moved()) return;
  if (r.media.length) { try { await NitroStore.putAssets(home, r.media); if (moved()) return; r.media.forEach((a) => assets.set(a.path, { type: a.type, data: a.data })); } catch (e) { return nitroWarn("There is not enough storage for " + (r.media.length > 1 ? "those files" : "that file") + "."); } }
  names.forEach((n) => { vfs[n] = r.files[n]; }); r.links.forEach((l) => { cdnLinks.includes(l) || cdnLinks.push(l); });
  vfs = ensureCoreFiles(vfs, currentProject.kind);
  names.some((n) => n === activeFiles[nitroPane(n)]) || names.forEach((n) => { activeFiles[nitroPane(n)] = n; }); activeFiles = normalizeActiveFiles(activeFiles, vfs);
  nitroResetModels(!0); renderCDNs(); renderVFS(); nitroNoteEdit();
  const saved = await smartRun(), n = names.length + r.media.length;
  saved ? nitroGood(`Imported ${n} file${n > 1 ? "s" : ""}.` + left) : nitroWarn("Imported into the editor, but NOT saved: storage is full.");
}

/* ================= backup ================= */
function nitroForBackup() { nitroSyncVfs(); return { ...nitroSnapshotOf(), assets: [...assets].map(([path, a]) => ({ path, type: a.type, data: a.data })) }; }
/* Every file kept separately and unchanged, plus names, order, open files, libraries and images. Never AI keys, tokens or settings.
   Version 1 files open in v31 too, so version 2 is only used when a project needs it. */
async function nitroMakeBackup(list) {
  await ensureJSZip();
  const z = new JSZip(), out = [], v2 = list.some((p) => p.kind === "site" || (p.assets && p.assets.length));
  list.forEach((p, i) => {
    const seen = {}, dir = "project-" + (i + 1) + "/", spot = (name, j, media) => {
      /* Odd names (quotes, slashes, clashes on Windows/macOS) get a neutral file name; the real one is in the list. */
      let path = /^[\w][\w .()-]{0,100}$/.test(name) && !/[ .]$/.test(name) && !/^(con|prn|aux|nul|com\d|lpt\d)(\.|$)/i.test(name) && !nitroHas(seen, name.toLowerCase()) ? name : (media ? "media-" : "file-") + (j + 1) + (/\.[a-z0-9]{1,12}$/i.exec(name) || [".txt"])[0];
      while (nitroHas(seen, path.toLowerCase())) path = "_" + path;
      seen[path.toLowerCase()] = 1; return dir + path;
    };
    const files = Object.keys(p.vfs).map((name, j) => {
      const text = p.vfs[name], path = spot(name, j);
      if (/[\ud800-\udbff](?![\udc00-\udfff])|(?:[^\ud800-\udbff]|^)[\udc00-\udfff]/.test(text)) return { name, text };
      return z.file(path, text), { name, path, length: text.length };
    });
    const o = { name: p.name, activeFiles: p.activeFiles, cdnLinks: p.cdnLinks || [], files };
    if (v2) { o.kind = p.kind || "playground"; o.media = (p.assets || []).map((a, j) => { const path = spot(a.path, j, !0); z.file(path, a.data, /svg|text/.test(a.type) ? {} : { compression: "STORE" }); /* pictures are compressed already */ return { name: a.path, path, type: a.type, size: a.data.size }; }); }
    out.push(o);
  });
  z.file("nitroide-backup.json", JSON.stringify({ format: "nitroide-backup", version: v2 ? 2 : 1, createdAt: new Date().toISOString(), note: "Import this ZIP in NitroIDE (Menu > Import) to get the projects back exactly. Edit files in NitroIDE, not here.", projects: out }, null, 2));
  const blob = await z.generateAsync({ type: "blob", compression: "DEFLATE" });
  /* Read it back before anyone relies on it. */
  const back = await nitroReadBackup(await JSZip.loadAsync(blob, { checkCRC32: !0 }), "nitroide-backup.json");
  if (back.length !== list.length || back.some((b, i) => JSON.stringify(b.vfs) !== JSON.stringify(list[i].vfs) || b.assets.length !== (list[i].assets || []).length || b.assets.some((a, k) => a.data.size !== list[i].assets[k].data.size))) throw new Error("backup check failed");
  return blob;
}
async function nitroReadBackup(z, man) {
  const root = man.replace(/nitroide-backup\.json$/, ""), m = JSON.parse(nitroText(await nitroUnzip(z.files[man], NITRO_LIMIT.allText)));
  if (!m || "nitroide-backup" !== m.format || !Array.isArray(m.projects) || !m.projects.length) throw new Error("This backup file is damaged");
  if (!(m.version <= 2)) throw new Error("This backup was made by a newer version of NitroIDE");
  const out = [], damaged = () => { throw new Error("This backup file is damaged"); }; let total = 0;
  const read = async (p, cap) => { const e = "string" == typeof p && nitroHas(z.files, root + p) && z.files[root + p]; if (!e) throw new Error("This backup is incomplete"); const b = await nitroUnzip(e, cap); total += b.length; if (total > 25e7) throw new Error("This backup is too large"); return b; };
  for (const p of m.projects) {
    if (!p || !Array.isArray(p.files) || !p.files.length) damaged();
    const files = {}, media = [];
    for (const f of p.files) {
      if (!f || "string" != typeof f.name || !f.name || f.name.length > 300 || "__proto__" === f.name || nitroHas(files, f.name)) damaged();
      if ("string" == typeof f.text) { files[f.name] = f.text; continue; }
      const text = nitroText(await read(f.path, 5e7));
      if (text.length !== f.length) throw new Error("This backup is incomplete");
      files[f.name] = text;
    }
    for (const a of Array.isArray(p.media) ? p.media : []) {
      const name = nitroCleanPath(a && a.name), type = name && NITRO_ASSET[nitroExt(name)]; if (!type) damaged();
      const b = await read(a.path, NITRO_LIMIT.asset); if (b.length !== a.size) throw new Error("This backup is incomplete");
      media.push({ path: name, type, data: new Blob([b], { type }) });
    }
    const kind = p.kind === "site" ? "site" : "playground";
    out.push({ name: "string" == typeof p.name && p.name.trim() ? p.name.slice(0, 200) : "Restored project", kind, vfs: files, assets: media, activeFiles: normalizeActiveFiles(p.activeFiles, ensureCoreFiles(files, kind)), cdnLinks: nitroSafeLinks(p.cdnLinks) });
  }
  return out;
}
/* All or nothing, always as new projects: a restore never touches what is already here. */
async function nitroRestoreBackup(z, man) {
  let list; try { list = await nitroReadBackup(z, man); } catch (e) { return nitroWarn("Backup not restored: " + escTxt(e instanceof SyntaxError ? "the file is damaged" : e.message) + ". Nothing was changed."); }
  if (_nitroDirty && !(await nitroCommitProject())) return nitroWarn("Backup not restored: storage is full and your open project has unsaved changes. Nothing was changed.", 8e3);
  const stamp = Date.now(), taken = projects.map((p) => p.name);
  const added = list.map((p, i) => { let n = p.name, k = 2; if (taken.includes(n)) { const b = n + " (restored)"; for (n = b; taken.includes(n); ) n = b + " " + k++; } taken.push(n); return { ...normalizeProject({ ...p, id: NitroStore.newId() + i, name: n, lastModified: stamp + i }), assets: p.assets, created: stamp + i }; });
  try { await NitroStore.addMany(added); } catch (e) { return nitroWarn("There is not enough storage to restore this backup. Nothing was changed. Delete a project you no longer need and try again.", 8e3); }
  await nitroLoadCards(); await openProject(added[0].id, !0);
  nitroGood("Restored " + (added.length > 1 ? added.length + " projects" : "&ldquo;" + escTxt(added[0].name) + "&rdquo;") + " from backup.", 5e3);
}
async function backupProject(all) {
  if (!isIdeInitialized) return;
  const m = document.getElementById("optionsMenu"); m && m.classList.remove("active");
  try {
    const list = !all ? [nitroForBackup()] : await Promise.all(projects.map(async (p) => (p.id === currentProjectId ? nitroForBackup() : { ...(await NitroStore.load(p.id)), assets: await NitroStore.assets(p.id) })));
    nitroSaveBlob(await nitroMakeBackup(list), (all ? "nitroide-all-projects" : nitroFileSlug()) + "-backup.zip");
    nitroGood("Backup downloaded. Import this ZIP in NitroIDE to get " + (all ? "every project" : "the project") + " back.", 5e3);
  } catch (e) { console.error("NitroIDE: backup failed", e); nitroWarn("The backup could not be created.", 5e3); }
}
