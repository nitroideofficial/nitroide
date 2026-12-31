/* NitroIDE editor. Loaded only by tools/codebox.html, after script.js. */
const body = document.body;
let htmlMonaco,
  cssMonaco,
  jsMonaco,
  isIdeInitialized = !1,
  isRestoringSnapshot = !1,
  cdnLinks = [],
  files = {
    "index.html":
      '<div class="container">\n  <h1 class="bounce">NitroIDE 🚀</h1>\n  <p class="bounce">Type div>ul>li*3 and hit Tab to test Emmet!</p>\n</div>',
    "style.css":
      "body {\n  font-family: system-ui, sans-serif;\n  background: var(--bg, #000);\n  color: white;\n  display: grid;\n  place-items: center;\n  height: 100vh;\n  margin: 0;\n  transition: background 0.3s;\n}",
    "script.js": 'console.log("⚡ Workspace initialized.");\n\n// Write your JavaScript here...',
  };
const urlParams = new URLSearchParams(window.location.search),
  targetEnv = urlParams.get("env"),
  isEmbedMode = "1" === urlParams.get("embed");
isEmbedMode && (document.body && document.body.classList.add("embed-mode"), injectEmbedModeCSS());
const importGistId = (urlParams.get("gist") || "").trim(),
  importRawUrl = (urlParams.get("url") || "").trim(),
  importTemplateSlug = (urlParams.get("template") || "").trim(),
  externalImportRequested = Boolean(importGistId || importRawUrl || importTemplateSlug);
let externalImportPromise = Promise.resolve();
async function fetchWithTimeout(e, t = 12e3) {
  const n = new AbortController(),
    o = setTimeout(() => n.abort(), t);
  try {
    return await fetch(e, { signal: n.signal });
  } finally {
    clearTimeout(o);
  }
}
async function fetchGistWorkspace(e) {
  const t = await fetchWithTimeout("https://api.github.com/gists/" + encodeURIComponent(e));
  if (!t.ok) throw new Error("Gist request failed (HTTP " + t.status + ")");
  const n = await t.json(),
    all = Object.values(n.files || {}).filter((f) => f && f.filename);
  if (!all.length) throw new Error("Gist contains no files");
  let web = all.filter((f) => /\.(html?|css|js)$/i.test(f.filename));
  web.length || (web = [all[0]]);
  const out = {};
  for (const f of web) {
    let c = f.content || "";
    if (f.truncated && f.raw_url) {
      const r = await fetchWithTimeout(f.raw_url);
      if (!r.ok) throw new Error("Could not download the gist file");
      c = await r.text();
    }
    out[f.filename.replace(/\.htm$/i, ".html")] = c;
  }
  /* The editor needs index.html / style.css / script.js: adopt the first file of each type when the gist uses other names. */
  const names = Object.keys(out),
    adopt = (core, re) => {
      if (core in out) return;
      const m = names.find((x) => re.test(x) && x in out);
      if (m) {
        ((out[core] = out[m]), delete out[m]);
      }
    };
  (adopt("index.html", /\.html$/i), adopt("style.css", /\.css$/i), adopt("script.js", /\.js$/i));
  if (!("index.html" in out) && 1 === names.length && !/\.(css|js)$/i.test(names[0])) ((out["index.html"] = out[names[0]]), delete out[names[0]]);
  if (!Object.values(out).some((c) => c.trim())) throw new Error("Gist file is empty");
  const first = web.find((f) => /\.html?$/i.test(f.filename)) || web[0],
    g = first.filename.replace(/\.[^.]*$/, "").trim();
  return {
    name: g && "index" !== g.toLowerCase() ? g : "Imported project",
    vfs: ensureCoreFiles(out),
    activeFiles: { html: "index.html", css: "style.css", js: "script.js" },
  };
}
async function fetchRawUrlWorkspace(e) {
  let t;
  try {
    t = new URL(e);
  } catch (e) {
    throw new Error("Invalid URL");
  }
  if ("http:" !== t.protocol && "https:" !== t.protocol) throw new Error("Only http(s) URLs are supported");
  const n = await fetchWithTimeout(t.toString());
  if (!n.ok) throw new Error("URL request failed (HTTP " + n.status + ")");
  const o = await n.text();
  if (!o.trim()) throw new Error("URL returned empty content");
  let u = "";
  try {
    u = decodeURIComponent(t.pathname.split("/").filter(Boolean).pop() || "");
  } catch (_e) {}
  u = u.replace(/\.[^.]*$/, "").trim();
  return {
    name: u && "index" !== u.toLowerCase() ? u : "Imported project",
    vfs: ensureCoreFiles({ "index.html": o }),
    activeFiles: { html: "index.html", css: "style.css", js: "script.js" },
  };
}
async function fetchTemplateWorkspace(e) {
  const t =
      window.location.pathname.includes("/blog/") || window.location.pathname.includes("/tools/") || window.location.pathname.includes("/landing/"),
    n = await fetchWithTimeout((t ? "../" : "") + "templates.json");
  if (!n.ok) throw new Error("Could not load templates.json (HTTP " + n.status + ")");
  const o = await n.json(),
    s = (Array.isArray(o) ? o : []).find((t) => t && t.slug === e);
  if (!s || !s.files) throw new Error('Template "' + e + '" not found');
  return {
    name: typeof s.name === "string" && s.name.trim() ? s.name.trim() : "Imported project",
    vfs: ensureCoreFiles(s.files),
    activeFiles: { html: "index.html", css: "style.css", js: "script.js" },
  };
}
if (externalImportRequested) {
  const e = importGistId ? "gist" : importRawUrl ? "URL" : "template";
  externalImportPromise = (async () => {
    try {
      showToast("<i class='ph-bold ph-spinner-gap' style='margin-right:6px;'></i> Importing " + e + "...");
      const t = importGistId
        ? await fetchGistWorkspace(importGistId)
        : importRawUrl
          ? await fetchRawUrlWorkspace(importRawUrl)
          : await fetchTemplateWorkspace(importTemplateSlug);
      await nitroReady;
      if (_sharedApplied || _envName) return;
      (await applyExternalImport(t),
        (_nitroImport = e.toLowerCase()),
        "template" === e && nitroTrack("template_loaded", { template: importTemplateSlug }),
        showToast(
          "<i class='ph-bold ph-check-circle' style='color:var(--success); margin-right:6px;'></i> " +
            e.charAt(0).toUpperCase() +
            e.slice(1) +
            " loaded!",
        ));
    } catch (e) {
      console.warn("NitroIDE external import failed:", e);
      try {
        showToast("<i class='ph-bold ph-warning-circle' style='margin-right:6px;'></i> Import failed - loaded default workspace.");
      } catch (e) {}
    }
  })();
}
"react" === targetEnv
  ? ((cdnLinks = [
      "https://unpkg.com/react@18/umd/react.production.min.js",
      "https://unpkg.com/react-dom@18/umd/react-dom.production.min.js",
      "https://unpkg.com/@babel/standalone@7.26.4/babel.min.js",
    ]),
    (files["index.html"] = '<div id="root"></div>'),
    (files["style.css"] =
      "body {\n  font-family: system-ui, sans-serif;\n  background: var(--bg, #09090b);\n  color: white;\n  display: grid;\n  place-items: center;\n  height: 100vh;\n  margin: 0;\n}"),
    (files["script.js"] =
      "// React and Babel are pre-injected via CDN!\n\nfunction App() {\n  const [count, setCount] = React.useState(0);\n  \n  return (\n    <div style={{ textAlign: 'center' }}>\n      <h1 style={{ marginBottom: '20px' }}>NitroIDE + React ⚛️</h1>\n      <button \n        onClick={() => setCount(count + 1)} \n        style={{ padding: '10px 20px', fontSize: '16px', background: '#00e5ff', border: 'none', borderRadius: '8px', cursor: 'pointer', fontWeight: 'bold', color: '#000' }}>\n        Count: {count}\n      </button>\n    </div>\n  );\n}\n\nconst root = ReactDOM.createRoot(document.getElementById('root'));\nroot.render(<App />);"))
  : "tailwind" === targetEnv &&
    ((cdnLinks = ["/vendor/tailwindcss/play-cdn-3.4.17.min.js"]),
    (files["index.html"] =
      '<div class="min-h-screen bg-zinc-950 flex flex-col items-center justify-center p-4">\n  <h1 class="text-4xl font-extrabold text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 to-purple-500 mb-4">\n    NitroIDE + Tailwind\n  </h1>\n  <p class="text-zinc-400 text-lg mb-8">Edit this code and see changes instantly.</p>\n  <button class="px-6 py-2 bg-zinc-800 hover:bg-zinc-700 text-white rounded-lg transition-colors font-medium">\n    Utility Button\n  </button>\n</div>'),
    (files["style.css"] = "/* Tailwind handles the styling! */\n\nbody {\n  margin: 0;\n}"),
    (files["script.js"] = 'console.log("⚡ Tailwind CDN Injected Successfully.");'));
const defaultVfs = { "index.html": files["index.html"], "style.css": files["style.css"], "script.js": files["script.js"] };
function nitroTrySet(k, v) {
  try {
    return (localStorage.setItem(k, v), !0);
  } catch (e) {
    return !1;
  }
}
function toggleOptions() {
  var m = document.getElementById("optionsMenu");
  m.classList.toggle("active");
  if (m.classList.contains("active")) void m.offsetHeight;
}
const workspacePrefsKey = "nitro_workspace_prefs";
let statusTimer,
  workspacePrefs = {};
try {
  workspacePrefs = JSON.parse(localStorage.getItem(workspacePrefsKey)) || {};
} catch (e) {
  workspacePrefs = {};
}
function saveWorkspacePrefs(e = {}) {
  document.getElementById("codebox") &&
    ((workspacePrefs = { ...workspacePrefs, ...e }), localStorage.setItem(workspacePrefsKey, JSON.stringify(workspacePrefs)));
}
function resetWorkspacePrefs() {
  ((workspacePrefs = {}), localStorage.removeItem(workspacePrefsKey));
}
function getOutputTabButton(e) {
  return Array.from(document.querySelectorAll(".out-tab")).find((t) => (t.getAttribute("onclick") || "").includes(`'${e}'`));
}
var _nitroLastPanelToggleAt = 0;
function nitroNotePanelToggle() {
  try {
    _nitroLastPanelToggleAt = Date.now();
  } catch (_) {}
}
function nitroLayoutOneEditor(panelId, wrapId, ed) {
  try {
    if (!ed) return;
    var p = document.getElementById(panelId),
      w = document.getElementById(wrapId);
    if (!p || !w) return;
    if (p.classList.contains("collapsed")) return;
    if (!w.offsetWidth || !w.offsetHeight) return;
    ed.layout();
  } catch (_) {}
}
function triggerLayoutUpdate() {
  try {
    if (Date.now() - _nitroLastPanelToggleAt < 300) return;
  } catch (_) {}
  window.requestAnimationFrame(() => {
    (nitroLayoutOneEditor("htmlPanel", "htmlWrap", htmlMonaco),
      nitroLayoutOneEditor("cssPanel", "cssWrap", cssMonaco),
      nitroLayoutOneEditor("jsPanel", "jsWrap", jsMonaco));
  });
}
function togglePanel(e) {
  if (window.innerWidth <= 768) return;
  nitroNotePanelToggle();
  const t = document.getElementById(e),
    n = [document.getElementById("htmlPanel"), document.getElementById("cssPanel"), document.getElementById("jsPanel")];
  let o = n.filter((e) => !e.classList.contains("collapsed"));
  t.classList.contains("collapsed") || 1 !== o.length
    ? (t.classList.toggle("collapsed"),
      n.forEach((e) => {
        ((e.style.width = ""), (e.style.flex = ""));
      }),
      saveWorkspacePrefs({ collapsedPanels: n.filter((e) => e.classList.contains("collapsed")).map((e) => e.id) }),
      setTimeout(triggerLayoutUpdate, 300))
    : showToast("<i class='ph-bold ph-warning-circle' style='margin-right:6px;'></i> Cannot close the last panel.");
}
function toggleSidebar(e = "toggle") {
  nitroNotePanelToggle();
  const t = document.getElementById("fileSidebar"),
    n = document.getElementById("sidebarBackdrop");
  t &&
    (window.innerWidth <= 768
      ? "close" === e
        ? (t.classList.remove("mobile-open"), n.classList.remove("active"))
        : (t.classList.toggle("mobile-open"), n.classList.toggle("active"))
      : ("close" === e ? t.classList.add("collapsed") : t.classList.toggle("collapsed"),
        saveWorkspacePrefs({ sidebarCollapsed: t.classList.contains("collapsed") })),
    setTimeout(triggerLayoutUpdate, 300));
}
function toggleBottomPanel() {
  const e = document.getElementById("editorTopSplit"),
    t = document.getElementById("outputBottomSplit");
  ("46px" === t.style.height
    ? ((e.style.height = "60%"), (t.style.height = "40%"))
    : ((e.style.height = "calc(100% - 46px)"), (t.style.height = "46px")),
    saveWorkspacePrefs({ topHeight: e.style.height, bottomHeight: t.style.height }),
    setTimeout(triggerLayoutUpdate, 300));
}
document.addEventListener("click", (e) => {
  const t = document.getElementById("optionsMenu"),
    n = document.getElementById("optionsBtn");
  t && t.classList.contains("active") && !t.contains(e.target) && !n.contains(e.target) && t.classList.remove("active");
});
let currentFontSize = parseInt(localStorage.getItem("nitro_font")) || 14,
  isWordWrap = (() => {
    try {
      return "1" === localStorage.getItem("nitroide_wordwrap");
    } catch (e) {
      return !1;
    }
  })();
function toggleMinimap() {
  const e = document.getElementById("minimapToggle").checked,
    t = { minimap: { enabled: e } };
  (htmlMonaco && htmlMonaco.updateOptions(t),
    cssMonaco && cssMonaco.updateOptions(t),
    jsMonaco && jsMonaco.updateOptions(t),
    showToast('<i class="ph-bold ph-map-trifold" style="margin-right:6px;"></i> Minimap ' + (e ? "ON" : "OFF")),
    document.getElementById("optionsMenu").classList.remove("active"));
}
function syncWordWrapMenu() {
  const b = document.getElementById("wordWrapBtn");
  b && (b.innerHTML = '<i class="ph-bold ph-text-align-justify"></i> Word Wrap: ' + (isWordWrap ? "ON" : "OFF"));
}
function toggleWordWrap() {
  isWordWrap = !isWordWrap;
  const t = { wordWrap: isWordWrap ? "on" : "off" };
  (htmlMonaco && htmlMonaco.updateOptions(t), cssMonaco && cssMonaco.updateOptions(t), jsMonaco && jsMonaco.updateOptions(t));
  try {
    localStorage.setItem("nitroide_wordwrap", isWordWrap ? "1" : "0");
  } catch (e) {}
  (showToast('<i class="ph-bold ph-text-align-justify" style="margin-right:6px;"></i> Word Wrap ' + (isWordWrap ? "ON" : "OFF")), syncWordWrapMenu());
  const m = document.getElementById("optionsMenu");
  m && m.classList.remove("active");
}
function changeFontSize(e) {
  ((currentFontSize += e),
    currentFontSize < 8 && (currentFontSize = 8),
    currentFontSize > 32 && (currentFontSize = 32),
    localStorage.setItem("nitro_font", currentFontSize));
  const t = { fontSize: currentFontSize };
  (htmlMonaco && htmlMonaco.updateOptions(t),
    cssMonaco && cssMonaco.updateOptions(t),
    jsMonaco && jsMonaco.updateOptions(t),
    showToast(`<i class="ph-bold ph-text-aa" style="margin-right:6px;"></i> Font Size: ${currentFontSize}px`));
}
function toggleOutputTabs() {
  const e = document.querySelector(".output-tabs");
  ("none" === e.style.display ? (e.style.display = "flex") : (e.style.display = "none"),
    saveWorkspacePrefs({ outputTabsHidden: "none" === e.style.display }),
    triggerLayoutUpdate());
}
async function formatCode() {
  (htmlMonaco && (await htmlMonaco.getAction("editor.action.formatDocument").run()),
    cssMonaco && (await cssMonaco.getAction("editor.action.formatDocument").run()),
    jsMonaco && (await jsMonaco.getAction("editor.action.formatDocument").run()),
    smartRun(),
    showToast("<i class='ph-bold ph-magic-wand' style='margin-right:6px;'></i> Code Formatted!"),
    document.getElementById("optionsMenu").classList.remove("active"));
}
function nitroLogLoaderFailure(e, t) {
  try {
    if (e && typeof e === "object") e.__nitroCaptured = !0;
  } catch (_) {}
  try {
    var n = (e && e.moduleId) || t || "unknown",
      o = "";
    try {
      if (window.require && require.toUrl) o = require.toUrl(n);
    } catch (_) {}
    console.error("NitroIDE: Monaco module failed to load.", n, o, e);
    nitroSendToSentry(function () {
      try {
        if (window.Sentry && Sentry.captureMessage)
          Sentry.captureMessage("monaco-module-failed", {
            level: "error",
            extra: { moduleId: n, src: o, neededBy: (e && e.neededBy) || "", phase: (e && e.phase) || "" },
          });
      } catch (_) {}
    });
  } catch (_) {}
}
function nitroLogWorkerFailure(label, moduleId, detail) {
  try {
    window.__nitroWorkerFailureReported = window.__nitroWorkerFailureReported || {};
    var _k = String(moduleId || "")
      .split("/")
      .pop();
    if (window.__nitroWorkerFailureReported[_k]) {
      console.error("NitroIDE: Monaco worker file failed to load (already reported).", label, moduleId, detail);
      return;
    }
    window.__nitroWorkerFailureReported[_k] = 1;
    window.__nitroWorkerFailureReported[String(label || "")] = 1;
  } catch (_) {}
  try {
    console.error("NitroIDE: Monaco worker file failed to load.", label, moduleId, detail);
    nitroSendToSentry(function () {
      try {
        if (window.Sentry && Sentry.captureMessage)
          Sentry.captureMessage("monaco-worker-failed", {
            level: "error",
            extra: { workerLabel: label, moduleId: moduleId, workerError: true, detail: String(detail || "") },
          });
      } catch (_) {}
    });
  } catch (_) {}
}
function nitroPreloadWorkerFiles(base) {
  try {
    if (typeof fetch !== "function" || !base) return;
    var files = [
      ["editor", "vs/assets/editor.worker-Dpo8bqBT.js"],
      ["html", "vs/assets/html.worker-rsc3ukne.js"],
      ["css", "vs/assets/css.worker-lEaMCAnc.js"],
    ];
    files.forEach(function (f) {
      var label = f[0],
        mod = f[1],
        url = base + mod;
      function attempt(n) {
        fetch(url).then(
          function (res) {
            if (!res.ok) {
              if ((res.status >= 500 || res.status === 404) && n < 1) {
                setTimeout(function () {
                  attempt(n + 1);
                }, 400);
                return;
              }
              console.warn("NitroIDE: worker preload failed (will retry on use).", mod, "HTTP " + res.status);
            }
          },
          function (err) {
            if (n < 1) {
              setTimeout(function () {
                attempt(n + 1);
              }, 400);
              return;
            }
            console.warn("NitroIDE: worker preload failed (will retry on use).", mod, String((err && err.message) || err));
          },
        );
      }
      attempt(0);
    });
  } catch (_) {}
}
var _nitroLoaderListenerInstalled = !1;
var _nitroWorkerBirthHandlerInstalled = !1;
var _nitroMonacoWatchdog = null;
var _nitroMonacoFailureCaptured = !1;
function nitroInstallWorkerBirthErrorHandler() {
  if (_nitroWorkerBirthHandlerInstalled) return;
  _nitroWorkerBirthHandlerInstalled = !0;
  try {
    window.addEventListener("error", function (ev) {
      try {
        var m = "";
        try {
          m = String((ev && ev.message) || "");
        } catch (_) {}
        var f = "";
        try {
          f = String((ev && ev.filename) || "");
        } catch (_) {}
        var st = "";
        try {
          st = String((ev && ev.error && ev.error.stack) || "");
        } catch (_) {}
        var hay = m + " " + f + " " + st;
        if (hay.indexOf("importScripts") === -1 && hay.indexOf("Could not find source file") === -1) return;
        if (hay.indexOf("workerMain") === -1 && hay.indexOf("WorkerMain") === -1 && hay.indexOf(".worker-") === -1) return;
        try {
          if (window.__nitroWorkerWrapperActive) return;
          if (typeof isIdeInitialized !== "undefined" && isIdeInitialized) nitroLogWorkerFailure("worker", f || "unknown", m);
          else nitroMonacoLoadFailed(ev);
        } catch (_) {}
      } catch (_) {}
    });
  } catch (_) {}
}
function nitroInstallLoaderRejectionListener() {
  if (_nitroLoaderListenerInstalled) return;
  _nitroLoaderListenerInstalled = !0;
  try {
    nitroInstallWorkerBirthErrorHandler();
  } catch (_) {}
  try {
    window.addEventListener("unhandledrejection", function (ev) {
      try {
        var r = ev && ev.reason;
        if (!r) return;
        var m = "";
        try {
          m = String(r.message || r);
        } catch (_) {}
        var s = "";
        try {
          s = String(r.stack || "");
        } catch (_) {}
        var fn = "";
        try {
          fn = String(r.filename || "");
        } catch (_) {}
        var hay = m + " " + s + " " + fn;
        var isWorker =
          hay.indexOf("importScripts") !== -1 ||
          hay.indexOf("Could not find source file") !== -1 ||
          hay.indexOf("workerMain") !== -1 ||
          hay.indexOf("WorkerMain") !== -1 ||
          hay.indexOf(".worker-") !== -1;
        var targetSrc = "";
        try {
          if (r && r.target && r.target.src) targetSrc = String(r.target.src);
        } catch (_) {}
        if (
          targetSrc.indexOf("workerMain") !== -1 ||
          targetSrc.indexOf("WorkerMain") !== -1 ||
          targetSrc.indexOf(".worker-") !== -1 ||
          targetSrc.indexOf("/vendor/monaco/") !== -1
        )
          isWorker = true;
        var isObjectEvent = m.indexOf("[object Event]") !== -1;
        var strongEvidence = r.phase === "loading" || !!r.moduleId || isWorker || !!targetSrc;
        var isLoader = strongEvidence || isObjectEvent;
        if (!isLoader) return;
        var mid = r.moduleId || (targetSrc ? targetSrc.split("/").pop() : isWorker ? "editor.worker" : "unknown"),
          need = r.neededBy || "",
          captured = !1;
        try {
          captured = nitroSendToSentry(function () {
            try {
              if (window.Sentry && Sentry.captureException) {
                Sentry.captureException(r, {
                  level: "error",
                  extra: {
                    moduleId: mid,
                    neededBy: need,
                    phase: r.phase || "",
                    loaderError: !0,
                    workerError: isWorker,
                    failedUrl: targetSrc || ""
                  },
                });
              } else if (window.Sentry && Sentry.captureMessage) {
                Sentry.captureMessage("monaco-loader-failed", {
                  level: "error",
                  extra: {
                    moduleId: mid,
                    neededBy: need,
                    phase: r.phase || "",
                    workerError: isWorker,
                    failedUrl: targetSrc || ""
                  },
                });
              }
            } catch (_) {}
          });
        } catch (_) {}
        try {
          if (r && typeof r === "object") r.__nitroCaptured = !0;
        } catch (_) {}
        if (captured)
          try {
            ev.preventDefault();
          } catch (_) {}
        try {
          if (strongEvidence && (typeof isIdeInitialized === "undefined" || !isIdeInitialized))
            setTimeout(function () {
              try {
                if (typeof isIdeInitialized === "undefined" || !isIdeInitialized) nitroMonacoLoadFailed(r);
              } catch (_) {}
            }, 4000);
        } catch (_) {}
      } catch (_) {}
    });
  } catch (_) {}
}
function nitroMonacoLoadFailed(e) {
  try {
    if (typeof isIdeInitialized !== "undefined" && isIdeInitialized) return;
    if (window.__nitroMonacoFailed) return;
    window.__nitroMonacoFailed = !0;
  } catch (_) {}
  try {
    if (!_nitroMonacoFailureCaptured && !(e && e.__nitroCaptured)) {
      _nitroMonacoFailureCaptured = !0;
      nitroSendToSentry(function () {
        try {
          if (window.Sentry && Sentry.captureMessage) Sentry.captureMessage("monaco-start-failed", { level: "error", extra: { detail: String((e && e.message) || "") } });
        } catch (_) {}
      });
    }
  } catch (_) {}
  try {
    try {
      if (window.Sentry && Sentry.flush) {
        var fp = Sentry.flush(2000);
        if (fp && fp.catch) fp.catch(function () {});
      }
    } catch (_) {}
    var k = "nitro-monaco-retry";
    if (!sessionStorage.getItem(k)) {
      sessionStorage.setItem(k, "1");
      var d = 2100;
      setTimeout(function () {
        location.reload();
      }, d);
      return;
    }
  } catch (_) {}
  showMonacoLoadError(e);
}
function showMonacoLoadError(e) {
  console.error("NitroIDE: Monaco editor failed to load.", e);
  try {
    document.body.classList.remove("workspace-booting");
    var ob = document.getElementById("onboardOverlay");
    if (ob) ob.style.display = "none";
  } catch (_) {}
  if (document.getElementById("nitroMonacoLoadError")) return;
  var host = document.getElementById("editorTopSplit") || document.getElementById("codebox") || document.body;
  var d = document.createElement("div");
  d.id = "nitroMonacoLoadError";
  d.className = "monaco-load-error";
  d.setAttribute("role", "alertdialog");
  d.setAttribute("aria-labelledby", "nitroMonacoLoadTitle");
  d.setAttribute("aria-describedby", "nitroMonacoLoadMessage");
  d.style.cssText =
    "position:absolute;inset:0;z-index:50;display:flex;align-items:center;justify-content:center;padding:24px;text-align:center;background:var(--card,#18181b);color:var(--text,#e4e4e7);font-family:system-ui,sans-serif;";
  d.innerHTML =
    '<div style="max-width:420px;"><div id="nitroMonacoLoadTitle" style="font-size:20px;font-weight:700;margin-bottom:10px;">Editor couldn\'t load</div><div id="nitroMonacoLoadMessage" style="font-size:14px;line-height:1.55;opacity:.8;margin-bottom:20px;">The code editor didn\'t start. This can happen when a file is blocked, the connection drops, or loading takes too long. Reloading usually fixes it.</div><button type="button" id="nitroMonacoRetry" style="background:var(--text,#e4e4e7);color:var(--bg,#09090b);border:1px solid var(--border,rgba(255,255,255,.1));border-radius:8px;padding:10px 22px;font-size:14px;font-weight:600;cursor:pointer;outline:2px solid var(--brand-alt,#22d3ee);outline-offset:2px;">Retry loading editor</button></div>';
  host.appendChild(d);
  var b = document.getElementById("nitroMonacoRetry");
  if (b) {
    b.addEventListener("click", function () {
      try {
        sessionStorage.removeItem("nitro-monaco-retry");
      } catch (_) {}
      location.reload();
    });
    try {
      b.focus();
    } catch (_) {}
  }
}
/* Monaco 0.58 worker handshake guard (Sentry JAVASCRIPT-14/-15, Dec 2026):
   the language-worker protocol is postMessage("ignore") then
   postMessage(createData); the worker consumes the first message as a
   handshake and the second as createData. On some clients the first
   message is dropped/delayed, so createData is eaten as the handshake and
   the next protocol message becomes createData -> worker constructor
   crashes reading languageSettings.data / options.data. Buffer every
   message until the worker posts vscode-worker-ready (sent by the Blob
   shim after importScripts), then flush in order. If the worker dies
   before ready (importScripts network failure, JAVASCRIPT-10/-Z), retry
   creation once with a cache-busted URL and replay the queue; only a
   second failure is reported (once, via nitroLogWorkerFailure). */
function nitroInstallWorkerWrapper(base) {
  try {
    window.__nitroWorkerWrapperActive = !0;
    var files = {
      typescript: "assets/ts.worker-UVPVlqGu.js",
      javascript: "assets/ts.worker-UVPVlqGu.js",
      css: "assets/css.worker-lEaMCAnc.js",
      less: "assets/css.worker-lEaMCAnc.js",
      scss: "assets/css.worker-lEaMCAnc.js",
      html: "assets/html.worker-rsc3ukne.js",
      handlebars: "assets/html.worker-rsc3ukne.js",
      razor: "assets/html.worker-rsc3ukne.js",
      json: "assets/json.worker-BJDtq78O.js",
    };
    function spawn(url) {
      var code = "importScripts(" + JSON.stringify(url) + ");globalThis.postMessage({type:'vscode-worker-ready'});";
      return new Worker(URL.createObjectURL(new Blob([code], { type: "text/javascript" })));
    }
    window.MonacoEnvironment = {
      getWorker: function (moduleId, label) {
        var file = files[label] || "assets/editor.worker-Dpo8bqBT.js";
        var url = base + "vs/" + file;
        var queue = [],
          ready = false,
          retried = false,
          dead = false;
        var msgHandler = null,
          msgErrHandler = null,
          errListeners = [];
        var real = null,
          timer = null,
          attemptGen = 0;
        function flush() {
          var q = queue;
          queue = [];
          for (var i = 0; i < q.length; i++) {
            try {
              real.postMessage(q[i][0], q[i][1]);
            } catch (_) {}
          }
        }
        function fail(detail) {
          if (dead) return;
          dead = true;
          try {
            nitroLogWorkerFailure(label, file, detail);
          } catch (_) {}
          var ev = { message: String(detail || "worker failed to load"), filename: url };
          errListeners.slice().forEach(function (fn) {
            try {
              fn(ev);
            } catch (_) {}
          });
        }
        function attach(w) {
          real = w;
          var gen = ++attemptGen;
          w.onmessage = function (ev) {
            if (gen !== attemptGen) return;
            if (!ready && ev && ev.data && ev.data.type === "vscode-worker-ready") {
              ready = true;
              if (timer) clearTimeout(timer);
              flush();
              return;
            }
            if (msgHandler) msgHandler(ev);
          };
          w.onmessageerror = function (ev) {
            if (gen !== attemptGen) return;
            if (msgErrHandler) msgErrHandler(ev);
          };
          w.onerror = function (ev) {
            if (gen !== attemptGen) return;
            if (ready) {
              errListeners.slice().forEach(function (fn) {
                try {
                  fn(ev);
                } catch (_) {}
              });
              return;
            }
            if (!retried) {
              retried = true;
              try {
                w.terminate();
              } catch (_) {}
              attach(spawn(url + "?nitro-retry=1"));
              arm();
              return;
            }
            fail((ev && ev.message) || "importScripts failed");
          };
        }
        function arm() {
          if (timer) clearTimeout(timer);
          timer = setTimeout(function () {
            if (ready || dead) return;
            if (!retried) {
              retried = true;
              try {
                real.terminate();
              } catch (_) {}
              attach(spawn(url));
              arm();
              return;
            }
            fail("worker load timed out");
          }, 60000);
        }
        attach(spawn(url));
        arm();
        return {
          postMessage: function (msg, transfer) {
            if (dead) return;
            if (ready) {
              try {
                real.postMessage(msg, transfer);
              } catch (_) {}
            } else queue.push([msg, transfer]);
          },
          set onmessage(fn) {
            msgHandler = fn;
          },
          get onmessage() {
            return msgHandler;
          },
          set onmessageerror(fn) {
            msgErrHandler = fn;
          },
          get onmessageerror() {
            return msgErrHandler;
          },
          set onerror(fn) {
            if (fn) errListeners.push(fn);
          },
          addEventListener: function (type, fn) {
            if (type === "error" && fn) errListeners.push(fn);
          },
          removeEventListener: function (type, fn) {
            errListeners = errListeners.filter(function (f) {
              return f !== fn;
            });
          },
          terminate: function () {
            dead = true;
            if (timer) clearTimeout(timer);
            try {
              real.terminate();
            } catch (_) {}
          },
        };
      },
    };
  } catch (_) {}
}
function initIDE() {
  if (isIdeInitialized) return;
  if (window.self !== window.top && !isEmbedMode)
    return void console.warn("NitroIDE detected it is running inside an iframe. Aborting Monaco initialization.");
  if (window.self !== window.top && isEmbedMode) {
    document.body.classList.remove("workspace-booting");
    return void nitroRun();
  }
  initCustomResizers();
  const e = new ResizeObserver(() => triggerLayoutUpdate());
  ["htmlPanel", "cssPanel", "jsPanel", "editorTopSplit", "outputBottomSplit", "codebox"].forEach((t) => {
    const n = document.getElementById(t);
    n && e.observe(n);
  });
  const t = (() => {
    const s = document.querySelector('script[src*="/vendor/monaco/vs/loader.js"]');
    return s ? s.src.split("/vs/loader.js")[0] + "/" : location.origin + "/vendor/monaco/";
  })();
  window.MonacoEnvironment = {
    getWorkerUrl: function (e, n) {
      var w = {
        typescript: "assets/ts.worker-UVPVlqGu.js",
        javascript: "assets/ts.worker-UVPVlqGu.js",
        css: "assets/css.worker-lEaMCAnc.js",
        less: "assets/css.worker-lEaMCAnc.js",
        scss: "assets/css.worker-lEaMCAnc.js",
        html: "assets/html.worker-rsc3ukne.js",
        handlebars: "assets/html.worker-rsc3ukne.js",
        razor: "assets/html.worker-rsc3ukne.js",
        json: "assets/json.worker-BJDtq78O.js",
      };
      var u = t + "vs/" + (w[n] || "assets/editor.worker-Dpo8bqBT.js");
      return URL.createObjectURL(new Blob(["importScripts('" + u + "');"], { type: "text/javascript" }));
    },
  };
  if ("undefined" == typeof require) {
    nitroMonacoLoadFailed(new Error("Monaco AMD loader failed to load"));
    return;
  }
  (nitroInstallLoaderRejectionListener(),
    (_nitroMonacoWatchdog = setTimeout(function () {
      try {
        if (!isIdeInitialized) nitroMonacoLoadFailed(new Error("Monaco load timed out"));
      } catch (_) {}
    }, 30000)),
    require.config({ paths: { vs: t + "vs" } }),
    require(["vs/editor/editor.main"], function () {
      nitroInstallWorkerWrapper(t);
      (monaco.editor.defineTheme("toolbox-dark", {
        base: "vs-dark",
        inherit: !0,
        rules: [
          { token: "comment", foreground: "8b949e", fontStyle: "italic" },
          { token: "keyword", foreground: "ff7b72" },
          { token: "string", foreground: "a5d6ff" },
          { token: "number", foreground: "79c0ff" },
          { token: "tag", foreground: "7ee787" },
          { token: "attribute.name", foreground: "d2a8ff" },
        ],
        colors: { "editor.background": "#00000000", "editorLineNumber.foreground": "#484f58", "editorIndentGuide.background": "#21262d" },
      }),
        monaco.editor.defineTheme("cyberpunk", {
          base: "vs-dark",
          inherit: !0,
          rules: [
            { token: "comment", foreground: "00e5ff", fontStyle: "italic" },
            { token: "keyword", foreground: "ff003c", fontStyle: "bold" },
            { token: "string", foreground: "fcee0a" },
            { token: "tag", foreground: "ff003c" },
            { token: "attribute.name", foreground: "00e5ff" },
          ],
          colors: { "editor.background": "#00000000", "editorLineNumber.foreground": "#ff003c" },
        }),
        monaco.editor.defineTheme("tokyo-night", {
          base: "vs-dark",
          inherit: !0,
          rules: [
            { token: "comment", foreground: "565f89", fontStyle: "italic" },
            { token: "keyword", foreground: "bb9af7" },
            { token: "string", foreground: "9ece6a" },
            { token: "tag", foreground: "f7768e" },
            { token: "attribute.name", foreground: "7dcfff" },
          ],
          colors: { "editor.background": "#00000000", "editorLineNumber.foreground": "#565f89" },
        }));
      const e = {
        theme: document.documentElement.classList.contains("light-mode")
          ? "vs"
          : document.getElementById("editorTheme")
            ? document.getElementById("editorTheme").value
            : "toolbox-dark",
        automaticLayout: !1,
        minimap: { enabled: !!document.getElementById("minimapToggle") && document.getElementById("minimapToggle").checked },
        fontSize: currentFontSize,
        wordWrap: isWordWrap ? "on" : "off",
        fontFamily: "'JetBrains Mono', 'Fira Code', Consolas, monospace",
        tabSize: 2,
        padding: { top: 15 },
        cursorSmoothCaretAnimation: "on",
        cursorBlinking: "smooth",
        smoothScrolling: !0,
        stickyScroll: { enabled: !1 },
        renderLineHighlight: "all",
        fixedOverflowWidgets: !0,
        lineNumbersMinChars: 2,
      };
      require([
        "vs/language/typescript/monaco.contribution",
        "vs/language/html/monaco.contribution",
        "vs/language/css/monaco.contribution",
        "vs/basic-languages/monaco.contribution",
      ], function () {
        const pane = (id, label) => monaco.editor.create(document.getElementById(id), { ...e, ...nitroEditorOptions(), ariaLabel: label, model: null });
        ((htmlMonaco = pane("htmlWrap", "HTML editor")),
          (cssMonaco = pane("cssWrap", "CSS editor")),
          (jsMonaco = pane("jsWrap", "JavaScript editor")),
          (isRestoringSnapshot = !0),
          ["html", "css", "js"].forEach(nitroShowFile),
          (isRestoringSnapshot = !1),
          /* Monaco measures characters once; measure again when the web font arrives. */ document.fonts &&
            document.fonts
              .load('14px "JetBrains Mono"')
              .then(() => monaco.editor.remeasureFonts())
              .catch(() => {}),
          isEmbedMode &&
            [htmlMonaco, cssMonaco, jsMonaco].forEach((e) => {
              e && e.updateOptions({ readOnly: !0 });
            }),
          "undefined" != typeof emmetMonaco && (emmetMonaco.emmetHTML(monaco), emmetMonaco.emmetCSS(monaco)),
          htmlMonaco.onDidChangeModelContent((x) => x.isFlush && isRestoringSnapshot || queueUpdate("html")),
          cssMonaco.onDidChangeModelContent((x) => x.isFlush && isRestoringSnapshot || queueUpdate("css")),
          jsMonaco.onDidChangeModelContent((x) => x.isFlush && isRestoringSnapshot || queueUpdate("js")),
          nitroSyncPills(),
          (isIdeInitialized = !0),
          nitroTrackOpen(),
          nitroWarmOfflineCache(),
          clearTimeout(_nitroMonacoWatchdog),
          (window.__nitroMonacoFailed = !1),
          (() => {
            const o = document.getElementById("nitroMonacoLoadError");
            o && o.remove();
            try {
              sessionStorage.removeItem("nitro-monaco-retry");
            } catch (_) {}
          })(),
          triggerLayoutUpdate(),
          renderVFS(),
          applyWorkspacePrefs(),
          window.innerWidth <= 768 && (focusPanel("html", !0), renderVFS()),
          setTimeout(() => document.body.classList.remove("workspace-booting"), 250),
          nitroUiReady(),
          _nitroEarly === currentProjectId + _nitroBase || (nitroPreviewHome(), nitroRun({ clear: !0 })),
          nitroShowDirty(),
          (() => {
            const run = () => nitroLite() || nitroPreloadWorkerFiles(t);
            window.requestIdleCallback ? requestIdleCallback(run, { timeout: 5000 }) : setTimeout(run, 1500);
          })());
      }, function (err) {
        (nitroLogLoaderFailure(err), nitroMonacoLoadFailed(err));
      });
    }, function (e) {
      (nitroLogLoaderFailure(e), nitroMonacoLoadFailed(e));
    }));
}
function switchOutputTab(e, t) {
  (document.querySelectorAll(".out-tab").forEach((e) => e.classList.remove("active")),
    document.getElementById("outPreview").classList.remove("active"),
    document.getElementById("outConsole").classList.remove("active"),
    document.getElementById("outState").classList.remove("active"),
    document.getElementById("outProblems").classList.remove("active"),
    (document.getElementById("previewTools").hidden = "preview" !== e),
    "problems" === e && (document.getElementById("outProblems").classList.add("active"), nitroRenderProblems()),
    t || (t = getOutputTabButton(e)),
    t && t.classList.add("active"),
    "preview" === e && document.getElementById("outPreview").classList.add("active"),
    "console" === e &&
      (document.getElementById("outConsole").classList.add("active"), (() => { const s = document.getElementById("consoleLogs"); s.scrollTop = s.scrollHeight; })(), (document.getElementById("consoleBadge").style.display = "none")),
    "state" === e && document.getElementById("outState").classList.add("active"),
    saveWorkspacePrefs({ outputTab: e }));
  "46px" === document.getElementById("outputBottomSplit").style.height && toggleBottomPanel();
}
function applyWorkspacePrefs() {
  if (!document.getElementById("codebox")) return;
  const e = document.getElementById("fileSidebar"),
    t = document.querySelector(".output-tabs"),
    n = document.getElementById("editorTopSplit"),
    o = document.getElementById("outputBottomSplit"),
    s = [document.getElementById("htmlPanel"), document.getElementById("cssPanel"), document.getElementById("jsPanel")];
  (e && !1 === workspacePrefs.sidebarCollapsed && window.innerWidth > 768 && e.classList.remove("collapsed"),
    e && !0 === workspacePrefs.sidebarCollapsed && window.innerWidth > 768 && e.classList.add("collapsed"),
    t && workspacePrefs.outputTabsHidden && (t.style.display = "none"),
    n && workspacePrefs.topHeight && (n.style.height = workspacePrefs.topHeight),
    o && workspacePrefs.bottomHeight && (o.style.height = workspacePrefs.bottomHeight),
    Array.isArray(workspacePrefs.panelFlex)
      ? workspacePrefs.panelFlex.forEach((e) => {
          const t = document.getElementById(e.id);
          t && ((t.style.flex = e.flex || ""), (t.style.width = e.width || ""), t.classList.toggle("collapsed", !!e.collapsed));
        })
      : Array.isArray(workspacePrefs.collapsedPanels) &&
        s.forEach((e) => e && e.classList.toggle("collapsed", workspacePrefs.collapsedPanels.includes(e.id))),
    workspacePrefs.outputTab && switchOutputTab(workspacePrefs.outputTab, getOutputTabButton(workspacePrefs.outputTab)),
    setTimeout(() => {
      (triggerLayoutUpdate(), document.body.classList.remove("workspace-booting"));
    }, 120));
}
function applyLayoutPreset(e) {
  const t = document.getElementById("editorTopSplit"),
    n = document.getElementById("outputBottomSplit"),
    o = [document.getElementById("htmlPanel"), document.getElementById("cssPanel"), document.getElementById("jsPanel")];
  if (!t || !n) return;
  const s = { balanced: ["60%", "40%"], code: ["calc(100% - 38px)", "38px"], preview: ["28%", "72%"], debug: ["46%", "54%"] },
    [a, i] = s[e] || s.balanced;
  ((t.style.height = a),
    (n.style.height = i),
    o.forEach((e) => {
      e && (e.classList.remove("collapsed"), (e.style.flex = ""), (e.style.width = ""));
    }),
    "debug" === e && switchOutputTab("console", getOutputTabButton("console")),
    "preview" === e && switchOutputTab("preview", getOutputTabButton("preview")),
    saveWorkspacePrefs({ layoutPreset: e, topHeight: a, bottomHeight: i, panelFlex: [] }),
    setWorkspaceStatus(`Layout: ${e}`, "saved"),
    setTimeout(triggerLayoutUpdate, 160));
}
document.addEventListener("keydown", (e) => {
  const t = document.getElementById("codebox");
  t && t.classList.contains("active") && (e.ctrlKey || e.metaKey) && "s" === e.key && (e.preventDefault(), nitroSaveAndRun());
});
const workspaceCommands = [
  { id: "focus-html", icon: "ph-file-html", label: "Focus HTML", action: () => focusPanel("html") },
  { id: "focus-css", icon: "ph-file-css", label: "Focus CSS", action: () => focusPanel("css") },
  { id: "focus-js", icon: "ph-file-js", label: "Focus JavaScript", action: () => focusPanel("js") },
  { id: "compile", icon: "ph-play", label: "Compile Workspace", action: () => smartRun(!0) },
  { id: "time-machine", icon: "ph-clock-counter-clockwise", label: "Open History", action: () => openTimeMachine() },
  { id: "preview", icon: "ph-browser", label: "Show Preview", action: () => switchOutputTab("preview", getOutputTabButton("preview")) },
  { id: "console", icon: "ph-terminal", label: "Show Console", action: () => switchOutputTab("console", getOutputTabButton("console")) },
  { id: "state", icon: "ph-tree-structure", label: "Show State Visualizer", action: () => switchOutputTab("state", getOutputTabButton("state")) },
  { id: "sidebar", icon: "ph-sidebar-simple", label: "Toggle Explorer", action: () => toggleSidebar("toggle") },
  { id: "tabs", icon: "ph-arrows-out-line-vertical", label: "Toggle Output Tabs", action: () => toggleOutputTabs() },
  { id: "format", icon: "ph-magic-wand", label: "Format Code", action: () => formatCode() },
  { id: "tailwind", icon: "ph-wind", label: "Add Tailwind CDN", action: () => addSpecificCDN("/vendor/tailwindcss/play-cdn-3.4.17.min.js") },
  { id: "desktop", icon: "ph-monitor", label: "Preview Desktop Width", action: () => setDevice("desktop") },
  { id: "tablet", icon: "ph-device-tablet", label: "Preview Tablet Width", action: () => setDevice("tablet") },
  { id: "mobile", icon: "ph-device-mobile", label: "Preview Mobile Width", action: () => setDevice("mobile") },
  { id: "zip", icon: "ph-file-archive", label: "Download Website ZIP", action: () => downloadZip() },
  { id: "picture", icon: "ph-camera", label: "Save Preview as Picture", action: () => nitroSavePicture() },
  { id: "backup", icon: "ph-folder-open", label: "Back Up Project", action: () => backupProject() },
  { id: "share", icon: "ph-share-network", label: "Share Workspace", action: () => openShareModal() },
  { id: "embed", icon: "ph-code", label: "Copy Embed Code", action: () => copyEmbedCode() },
  { id: "install", icon: "ph-download-simple", label: "Install App", action: () => installAppHint() },
  { id: "dashboard", icon: "ph-kanban", label: "Open Project Manager", action: () => openDashboard() },
  { id: "theme", icon: "ph-sun", label: "Toggle Theme", action: () => toggleTheme() },
  { id: "layout-balanced", icon: "ph-layout", label: "Layout: Balanced", action: () => applyLayoutPreset("balanced") },
  { id: "layout-code", icon: "ph-code", label: "Layout: Code Focus", action: () => applyLayoutPreset("code") },
  { id: "layout-preview", icon: "ph-browser", label: "Layout: Preview Focus", action: () => applyLayoutPreset("preview") },
  { id: "layout-debug", icon: "ph-bug", label: "Layout: Console Debug", action: () => applyLayoutPreset("debug") },
  { id: "new-project", icon: "ph-plus", label: "New Project", action: () => openStart() },
  { id: "paste-html", icon: "ph-clipboard-text", label: "Paste HTML", action: () => (openStart(), nitroStartStep("paste")) },
  { id: "layout-tabs", icon: "ph-tabs", label: "Layout: One Editor With Tabs", action: () => nitroSetLayout("tabs", nitroBeside()) },
  { id: "layout-panes", icon: "ph-columns", label: "Layout: Three Panes", action: () => nitroSetLayout("panes", nitroBeside()) },
  { id: "layout-beside", icon: "ph-square-split-horizontal", label: "Layout: Preview Beside or Below", action: () => nitroSetLayout(nitroLayout(), !nitroBeside()) },
  { id: "lens", icon: "ph-crosshair", label: "NitroLens: Inspect the Preview", action: () => (switchOutputTab("preview"), nitroToggleLens()) },
  { id: "problems", icon: "ph-warning-circle", label: "Show Problems", action: () => switchOutputTab("problems") },
  { id: "restart", icon: "ph-arrow-clockwise", label: "Restart Preview", action: () => nitroRestartPreview() },
  { id: "settings", icon: "ph-gear", label: "Settings", action: () => openSettings() },
  { id: "ai-explain", icon: "ph-info", label: "AI: Explain Selected Code", action: () => aiChatOpenWith("Explain this code") },
  {
    id: "ai-generate",
    icon: "ph-magic-wand",
    label: "AI: Chat with AI...",
    action: () => {
      if (aiHasKey()) {
        aiToggleSidebar(true);
      } else {
        openAiSetupModal();
      }
    },
  },
  { id: "ai-fix", icon: "ph-bug", label: "AI: Fix Last Console Error", action: () => aiChatOpenWith("Fix this console error") },
  { id: "ai-settings", icon: "ph-faders", label: "AI: Key & Model", action: () => openAiSetupModal() },
  { id: "deploy-gh", icon: "ph-rocket-launch", label: "Deploy: Publish to GitHub Pages", action: () => openDeployModal("github") },
  { id: "deploy-nl", icon: "ph-rocket-launch", label: "Deploy: Publish to Netlify", action: () => openDeployModal("netlify") },
];
function renderWorkspaceCommands() {
  if (!document.getElementById("codebox")) return;
  const e = document.getElementById("cmdList"),
    t = document.getElementById("cmdInput");
  e &&
    (t && (t.placeholder = "Run a workspace command..."),
    (e.innerHTML = workspaceCommands
      .map(
        (e, t) =>
          `\n\t\t<button type="button" role="option" class="cmd-item ws-command-item" data-command="${e.id}" onclick="runWorkspaceCommand('${e.id}')">\n\t\t  <div class="cmd-item-left"><span class="cmd-icon-wrap"><i class="ph-bold ${e.icon}"></i></span><span>${e.label}</span></div>\n\t\t  <div class="cmd-item-right">${0 === t ? "Enter" : ""}</div>\n\t\t</button>\n\t  `,
      )
      .join("")),
    (selectedCommandIndex = 0),
    setSelectedCommand(0));
}
function runWorkspaceCommand(e) {
  const t = workspaceCommands.find((t) => t.id === e);
  if (!t) return;
  t.action();
  const n = document.getElementById("cmdPalette");
  n && n.classList.remove("active");
  const i = document.getElementById("cmdInput");
  i && i.blur();
}
function toggleCDN() {
  (document.getElementById("cdnManager").classList.toggle("active"), document.getElementById("optionsMenu").classList.remove("active"));
}
function isCssLink(e) {
  try {
    const t = new URL(e, window.location.href);
    return t.hostname.endsWith("fonts.googleapis.com") || t.pathname.toLowerCase().endsWith(".css");
  } catch (t) {
    return e.split("?")[0].split("#")[0].toLowerCase().endsWith(".css");
  }
}
function addCDN() {
  const e = document.getElementById("cdnInput"),
    t = e.value.trim();
  if (!t) return;
  e.value = "";
  if (cdnLinks.includes(t)) return showToast("<i class='ph-bold ph-warning-circle' style='margin-right:6px;'></i> Already added");
  let n;
  try {
    n = new URL(t);
  } catch (e) {
    return showToast("<i class='ph-bold ph-warning-circle' style='margin-right:6px;'></i> Invalid URL — paste a full https:// link");
  }
  if ("http:" !== n.protocol && "https:" !== n.protocol)
    return showToast("<i class='ph-bold ph-warning-circle' style='margin-right:6px;'></i> Invalid URL — paste a full https:// link");
  if (nitroIsSite()) return nitroLinkInPage(t);
  (cdnLinks.push(t), renderCDNs(), smartRun(), showToast("<i class='ph-bold ph-package' style='margin-right:6px;'></i> Library Added"));
}
/* In a website the library is a line in the page itself, so what you export is what you previewed. */
function nitroLinkInPage(u) {
  const page = nitroPage;
  nitroSyncVfs();
  const html = vfs[page] || "";
  if (html.includes(u)) return showToast("Already added");
  const line = isCssLink(u) ? `  <link rel="stylesheet" href="${escTxt(nitroPortableCdn(u))}">\n` : `  <script src="${escTxt(nitroPortableCdn(u))}"><\/script>\n`,
    i = html.search(/<\/head>/i);
  nitroWriteFile(page, i < 0 ? line + html : html.slice(0, i) + line + html.slice(i), "library");
  showToast("<i class='ph-bold ph-package' style='margin-right:6px;'></i> Added to " + escTxt(page));
}
function addSpecificCDN(e) {
  if (nitroIsSite()) return nitroLinkInPage(e);
  cdnLinks.includes(e) ||
    (cdnLinks.push(e), renderCDNs(), smartRun(), showToast("<i class='ph-bold ph-package' style='margin-right:6px;'></i> Library Added"));
}
function removeCDN(e) {
  (cdnLinks.splice(e, 1), renderCDNs(), smartRun());
}
function renderCDNs() {
  const l = document.getElementById("cdnList");
  if (!l) return;
  l.innerHTML = cdnLinks
    .map(
      (e, t) =>
        `<div class="cdn-item"><span>${escapeTimeMachineHTML(e)}</span><span class="cdn-remove" onclick="removeCDN(${t})"><i class="ph-bold ph-x"></i></span></div>`,
    )
    .join("");
}
function nitroPlainName(n) {
  return n.replace(/[\r\n\u2028\u2029<>]|\*\//g, " ");
}
function nitroPortableCdn(u) {
  return /^\/vendor\/tailwindcss\//.test(u)
    ? "https://cdn.tailwindcss.com/3.4.17"
    : "/" === u.charAt(0) && "/" !== u.charAt(1)
      ? "https://nitroide.com" + u
      : u;
}
/* Links from the HTML to the project's own files: the editor and exports inject those files themselves. */
function nitroStripLocalRefs(h) {
  const own = (u) => {
    const n = u.split(/[?#]/)[0].replace(/^\.?\//, "");
    return !/^[a-z]+:|^\/\//i.test(u) && nitroHasFile(n);
  };
  const attr = (t, a) => {
    const m = t.match(new RegExp("\\b" + a + "=[\"']([^\"']+)[\"']", "i"));
    return m ? m[1] : "";
  };
  return h
    .replace(/<link\b[^<>]{0,2000}>/gi, (m) => {
      const u = attr(m, "href");
      return /\.css([?#]|$)/i.test(u) && own(u) ? "" : m;
    })
    .replace(/(<script\b[^<>]{0,2000}>)\s{0,200}<\/script>/gi, (m, t) => {
      const u = attr(t, "src");
      return u && own(u) ? "" : m;
    });
}
/* Returns {files, single}: a site that runs anywhere, built from the same bundle the preview uses.
   data-nitro marks what we added, so importing an export gives back the original files. */
function nitroBuildSite() {
  nitroSyncVfs();
  const join = (x) =>
      Object.keys(vfs)
        .filter((n) => n.endsWith(x))
        .map((n) => (n === (".css" === x ? "style.css" : "script.js") ? "" : `/* --- ${nitroPlainName(n)} --- */\n`) + vfs[n])
        .join("\n"),
    css = join(".css"),
    js = join(".js"),
    html = collectHTML().replace(/ data-nitro-at="[^"]*"/g, "").trim();
  const babel = cdnLinks.some((u) => !isCssLink(u) && /babel/i.test(u)),
    esc = escapeTimeMachineHTML;
  const cdn = cdnLinks
    .map(nitroPortableCdn)
    .map((u) =>
      isCssLink(u) ? `  <link data-nitro="cdn" rel="stylesheet" href="${esc(u)}">\n` : `  <script data-nitro="cdn" src="${esc(u)}"><\/script>\n`,
    )
    .join("");
  const inlineJs = `<script data-nitro="js"${babel ? ' type="text/babel"' : ""}>\n${js.replace(/<\/script/gi, "<\\/script")}\n<\/script>\n`;
  const page = (style, script) => {
    if (/<html[\s>]|<head[\s>]|<body[\s>]/i.test(html)) {
      let h = html;
      const head = cdn + style;
      h = /<\/head>/i.test(h) ? h.replace(/<\/head>/i, () => head + "</head>") : head + h;
      const i = h.toLowerCase().lastIndexOf("</body>");
      return i > -1 ? h.slice(0, i) + script + h.slice(i) : h + "\n" + script;
    }
    return `<!DOCTYPE html>\n<html lang="en">\n<head>\n  <meta charset="UTF-8">\n  <meta name="viewport" content="width=device-width, initial-scale=1">\n  <title>${esc(currentProject.name || "NitroIDE project")}</title>\n${cdn}${style}</head>\n<body>\n${html}\n${script}</body>\n</html>\n`;
  };
  const files = {
    "index.html": page(
      '  <link data-nitro="ref" rel="stylesheet" href="style.css">\n',
      babel ? inlineJs : '<script data-nitro="ref" src="script.js"><\/script>\n',
    ),
    "style.css": css,
  };
  babel || (files["script.js"] = js);
  return { files, single: page(`  <style data-nitro="css">\n${css.replace(/<\/style/gi, "<\\/style")}\n  </style>\n`, inlineJs) };
}
function nitroSaveBlob(blob, name) {
  const a = document.createElement("a");
  ((a.href = URL.createObjectURL(blob)),
    (a.download = name),
    document.body.appendChild(a),
    a.click(),
    a.remove(),
    setTimeout(() => URL.revokeObjectURL(a.href), 1e4));
}
function nitroFileSlug() {
  return (
    (currentProject.name || "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 60) || "nitroide-project"
  );
}
async function exportSingleFile() {
  if (!isIdeInitialized) return;
  document.getElementById("optionsMenu").classList.remove("active");
  nitroSyncVfs();
  const name = nitroFileSlug();
  const page = nitroIsSite() ? (await nitroBuildPage(nitroPage, { plain: !0 })).html : await nitroInlineAssets(nitroBuildSite().single);
  nitroSaveBlob(new Blob([page], { type: "text/html" }), name + ".html");
  nitroTrack("html_exported");
  showToast("<i class='ph-bold ph-download-simple' style='margin-right:6px;'></i> " + (nitroIsSite() ? escTxt(nitroPage) + " downloaded as one file, with its styles, scripts and images inside." : "Downloading single file..."), nitroIsSite() ? 5e3 : 2500);
}
var _jszipPromise = null;
function ensureJSZip() {
  if (typeof JSZip !== "undefined") return Promise.resolve(!0);
  if (_jszipPromise) return _jszipPromise;
  var d = window.define;
  try {
    window.define = void 0;
  } catch (e) {}
  _jszipPromise = new Promise(function (res, rej) {
    var s = document.createElement("script");
    function done() {
      try {
        void 0 !== d ? (window.define = d) : delete window.define;
      } catch (e) {}
    }
    s.src = "/vendor/jszip/jszip.min.js?v=284";
    s.onload = function () {
      done();
      "undefined" !== typeof JSZip ? res(!0) : ((_jszipPromise = null), rej(new Error("jszip-load")));
    };
    s.onerror = function () {
      done();
      _jszipPromise = null;
      rej(new Error("jszip-load"));
    };
    document.head.appendChild(s);
  });
  return _jszipPromise;
}
async function downloadZip() {
  if (!isIdeInitialized) return;
  try {
    await ensureJSZip();
  } catch (e) {
    return showToast("<i class='ph-bold ph-warning-circle'></i> Could not load ZIP library. Check connection.");
  }
  try {
    const z = new JSZip(),
      name = nitroFileSlug(),
      out = await deployGetFiles(),
      extra = !nitroIsSite() && Object.keys(vfs).length > 3;
    (Object.keys(out).forEach((n) => z.file(n, out[n], typeof out[n] === "string" ? {} : { compression: "STORE" })), document.getElementById("optionsMenu").classList.remove("active"));
    (nitroSaveBlob(await z.generateAsync({ type: "blob", compression: "DEFLATE" }), name + ".zip"), nitroTrack("zip_exported"));
    showToast(
      "<i class='ph-bold ph-file-archive' style='margin-right:6px;'></i> Website ZIP downloaded, " + (nitroIsSite() ? "every file as you see it in the explorer." : "ready to publish.") +
        (extra ? " Your extra files are merged into it. To keep them separate for editing later, use Menu &rarr; Back Up Project." : ""),
      extra ? 8e3 : 3e3,
    );
  } catch (e) {
    (console.error("NitroIDE: ZIP export failed", e),
      showToast("<i class='ph-bold ph-warning-circle' style='margin-right:6px;'></i> The ZIP could not be created.", 5e3));
  }
}
/* Escape closes whatever is open in the workspace. The palette and feedback form are handled in script.js. */
function nitroEditorEscape() {
  const share = document.getElementById("shareModal"), menu = document.getElementById("optionsMenu");
  share && share.classList.remove("active");
  if (menu && menu.classList.contains("active")) {
    menu.classList.remove("active");
    document.getElementById("optionsBtn").focus();
  }
  deployCloseModal();
  closeAiSetupModal();
  closeTimeMachine();
  closeDashboard();
  closeSettings();
  document.getElementById("assetModal").classList.remove("active");
  document.getElementById("startModal").classList.contains("active") && closeStart();
}
document.addEventListener("DOMContentLoaded", () => {
  const share = document.getElementById("shareModal"), deploy = document.getElementById("deployModal");
  share && share.addEventListener("click", (e) => { "shareModal" === e.target.id && toggleShareModal(!1); });
  deploy && deploy.addEventListener("click", (e) => { "deployModal" === e.target.id && deployCloseModal(); });
});
let cmdHistory = [],
  historyIndex = -1;
function handleAutoRunToggle() {
  document.getElementById("autoRunToggle").checked && smartRun(!1);
}
function clearConsole(e = !1) {
  const t = document.getElementById("consoleLogs");
  ((_nitroLogQ = []), t && (t.innerHTML = ""), nitroClearProblems());
  const b = document.getElementById("consoleBadge");
  b && (b.style.display = "none");
}
function logToConsole(e, t = "error", n = null, o = "jsEditor", f = "") {
  if (!document.getElementById("consoleLogs")) return;
  "error" === t && !isEmbedMode && setWorkspaceStatus(n ? `Error on line ${n}` + (f ? " of " + f : "") : "Runtime error", "error", !0);
  const a = "error" === t ? "con-err-line" : "warn" === t ? "con-warn-line" : "return" === t ? "con-ret-line" : "con-log-line",
    now = new Date(), i = [now.getHours(), now.getMinutes(), now.getSeconds()].map((x) => String(x).padStart(2, "0")).join(":"),
    l = n
      ? `<span class="error-link" role="button" tabindex="0" onkeydown="nitroKeyClick(event)" onclick="goToLine('${o}', ${n}, ${nitroJsArg(f)})">[${f ? escTxt(f) + ":" : "Line "}${n}]</span>`
      : "",
    r = "return" === t ? '<i class="ph-bold ph-arrow-bend-down-right" style="margin-right:4px;"></i>' : "";
  _nitroLogQ.push(`<div class="console-entry ${a}"><span class="log-time">${i}</span> <div class="console-content">${r}${e} ${l}</div></div>`);
  /* Batched: appending one entry at a time re-parsed the whole log and froze the editor on busy loops. */
  _nitroLogT || (_nitroLogT = setTimeout(nitroFlushLogs, 16));
  if ("error" === t && !document.getElementById("outConsole").classList.contains("active")) {
    const b = document.getElementById("consoleBadge");
    b && (b.style.display = "inline-flex");
  }
}
var _nitroLogQ = [],
  _nitroLogT = 0,
  _nitroJsMap = [];
function sanitizeConsoleHTML(h) {
  return String(null == h ? "" : h)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/&lt;(\/span|\/pre|span class=&quot;con-(?:null|func|tag|str|num|key)&quot;|pre class=&quot;json-block&quot;)&gt;/g, function (m, g) {
      return "<" + g.split("&quot;").join(String.fromCharCode(34)) + ">";
    });
}
function syntaxHighlightJSON(e) {
  return (
    "string" != typeof e && (e = JSON.stringify(e, void 0, 2)),
    (e = e.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")).replace(
      /("(\\u[a-zA-Z0-9]{4}|\\[^u]|[^\\"])*"(\s*:)?|\b(true|false|null)\b|-?\d+(?:\.\d*)?(?:[eE][+\-]?\d+)?)/g,
      function (e) {
        var t = "con-num";
        return (
          /^"/.test(e)
            ? /:$/.test(e)
              ? ((t = "con-key"), (e = e.replace(/"/g, "")))
              : (t = "con-str")
            : /true|false/.test(e)
              ? (t = "con-func")
              : /null/.test(e) && (t = "con-null"),
          '<span class="' + t + '">' + e + "</span>"
        );
      },
    )
  );
}
function executeConsoleCmd(e) {
  const t = document.getElementById("consoleInput");
  if ("Enter" === e.key) {
    const e = t.value,
      n = e.trim();
    if (!n) return;
    (cmdHistory.push(n),
      (historyIndex = cmdHistory.length),
      logToConsole(`<span style="color:var(--text-muted)">&gt; ${n.replace(/</g, "&lt;")}</span>`, "log"),
      (t.value = ""));
    const o = n.toLowerCase().split(" "),
      s = o[0],
      a = {
        tailwind: "/vendor/tailwindcss/play-cdn-3.4.17.min.js",
        jquery: "https://code.jquery.com/jquery-3.7.1.min.js",
        gsap: "https://cdnjs.cloudflare.com/ajax/libs/gsap/3.12.2/gsap.min.js",
        react: "https://unpkg.com/react@18/umd/react.production.min.js",
        "react-dom": "https://unpkg.com/react-dom@18/umd/react-dom.production.min.js",
        bootstrap: "https://cdn.jsdelivr.net/npm/bootstrap@5.3.0/dist/css/bootstrap.min.css",
      };
    if ("install" === s || "add" === s) {
      const e = (n.split(/\s+/)[1] || "").toLowerCase();
      if ("react" === e) {
        ([
          "https://unpkg.com/react@18/umd/react.production.min.js",
          "https://unpkg.com/react-dom@18/umd/react-dom.production.min.js",
          "https://unpkg.com/@babel/standalone@7.26.4/babel.min.js",
        ].forEach((u) => {
          cdnLinks.includes(u) || cdnLinks.push(u);
        }),
          renderCDNs(),
          smartRun(),
          nitroFlushLogs());
        return void logToConsole("⚡ Success: Injected React, ReactDOM and Babel (JSX works).", "return");
      }
      return void (a[e]
        ? (addSpecificCDN(a[e]), logToConsole(`⚡ Success: Injected ${e}.`, "return"))
        : e
          ? (addSpecificCDN(`https://unpkg.com/${e}`), logToConsole(`Added https://unpkg.com/${escTxt(e)} to the preview.`, "return"))
          : logToConsole("Usage: install &lt;library_name&gt;", "warn"));
    }
    if ("theme" === s) {
      const e = o[1],
        t = document.documentElement.classList.contains("light-mode");
      return (
        "dark" === e && t ? toggleTheme() : "light" !== e || t ? "toggle" === e && toggleTheme() : toggleTheme(),
        void logToConsole("🎨 Theme updated.", "return")
      );
    }
    if ("export" === s)
      return void ("--zip" === o[1] || "zip" === o[1]
        ? (downloadZip(), logToConsole("📦 Bundling ZIP...", "return"))
        : (exportSingleFile(), logToConsole("📄 Exporting HTML...", "return")));
    if ("backup" === s) return void backupProject("all" === o[1]);
    if ("clear" === s) return void clearConsole(!0);
    if ("format" === s) return void formatCode();
    if ("help" === s)
      return void logToConsole(
        '\n\t\t\t <div style="padding: 10px 0; line-height: 1.8; font-family: \'JetBrains Mono\', monospace;">\n\t\t\t   <span style="color:var(--text); font-weight:bold;">Developer Command Line Interface</span><br>\n\t\t\t   <span style="color:var(--accent);">install &lt;lib&gt;</span> - Inject a CDN (e.g. <i>install tailwind</i>)<br>\n\t\t\t   <span style="color:var(--accent);">theme &lt;dark|light&gt;</span> - Change workspace aesthetic<br>\n\t\t\t   <span style="color:var(--accent);">export zip</span> - Download the website, ready to publish<br>\n\t\t\t   <span style="color:var(--accent);">backup</span> - Download the project for re-importing later<br>\n\t\t\t   <span style="color:var(--accent);">export html</span> - Download single-file bundle<br>\n\t\t\t   <span style="color:var(--accent);">format</span> - Prettify all active code panels<br>\n\t\t\t   <span style="color:var(--accent);">clear</span> - Wipe console history\n\t\t\t </div>\n\t\t   ',
        "log",
      );
    nitroPost({ type: "eval", cmd: e });
  } else
    "ArrowUp" === e.key
      ? (e.preventDefault(), historyIndex > 0 && (historyIndex--, (t.value = cmdHistory[historyIndex])))
      : "ArrowDown" === e.key &&
        (e.preventDefault(),
        historyIndex < cmdHistory.length - 1
          ? (historyIndex++, (t.value = cmdHistory[historyIndex]))
          : ((historyIndex = cmdHistory.length), (t.value = "")));
}
function getSnapshotCharCount(e) {
  return Object.values(e || {}).reduce((e, t) => e + String(t || "").length, 0);
}
function formatSnapshotTime(e) {
  return new Date(e).toLocaleString([], { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit", second: "2-digit" });
}
function getConsoleSummary() {
  const e = Array.from(document.querySelectorAll("#consoleLogs .console-entry")),
    t = e
      .slice(-4)
      .map((e) => {
        const t = e.querySelector(".console-content");
        return (t ? t.textContent : e.textContent || "").replace(/\s+/g, " ").trim();
      })
      .filter(Boolean);
  return {
    total: e.length,
    errors: e.filter((e) => e.classList.contains("con-err-line")).length,
    warnings: e.filter((e) => e.classList.contains("con-warn-line")).length,
    logs: e.filter((e) => e.classList.contains("con-log-line") || e.classList.contains("con-ret-line")).length,
    preview: t,
  };
}
function getSnapshotHealth(e) {
  const t = e.console || {};
  return t.pending
    ? { className: "is-pending", icon: "ph-spinner-gap", label: "Capturing console" }
    : t.errors > 0
      ? { className: "is-error", icon: "ph-warning-circle", label: `${t.errors} error${1 === t.errors ? "" : "s"}` }
      : t.warnings > 0
        ? { className: "is-warning", icon: "ph-warning", label: `${t.warnings} warning${1 === t.warnings ? "" : "s"}` }
        : t.total > 0
          ? { className: "is-clean", icon: "ph-check-circle", label: `${t.total} console item${1 === t.total ? "" : "s"}` }
          : { className: "is-quiet", icon: "ph-circle", label: "No console output" };
}
function renderTimeMachineList() {
  const e = document.getElementById("timeMachineList");
  if (!e) return;
  const t = readTimeSnapshots();
  t.length
    ? (e.innerHTML = t
        .map((e, t) => {
          /* What going back would change is what helps to choose. */
          const changed = [...new Set([...Object.keys(e.vfs || {}), ...Object.keys(vfs)])].filter((n) => (e.vfs || {})[n] !== vfs[n]),
            what = changed.length ? "Would change " + changed.slice(0, 3).map(escTxt).join(", ") + (changed.length > 3 ? " and " + (changed.length - 3) + " more" : "") : "Same as now",
            n = getSnapshotHealth(e), bad = /error|warn/i.test(n.className) ? " &middot; " + escTxt(n.label) : "";
          return `<article class="time-snapshot-card"><div class="time-snapshot-copy"><h4>${"import" === e.reason ? "Before an import" : "restore" === e.reason ? "Before a restore" : "delete" === e.reason ? "Before a deletion" : "Compiled"}, ${formatSnapshotTime(e.createdAt)}</h4><p>${what}${bad}</p></div><button class="btn btn-compact btn-outline" ${changed.length ? "" : "disabled"} aria-label="Restore the version of ${formatSnapshotTime(e.createdAt)}" onclick="restoreTimeSnapshot(${nitroJsArg(e.id)})">Restore</button></article>`;
        })
        .join(""))
    : (e.innerHTML =
        '\n\t\t  <div class="time-machine-empty">\n\t\t\t<i class="ph-bold ph-clock-counter-clockwise"></i>\n\t\t\t<h4>No restore points yet</h4>\n\t\t\t<p>Press Compile to keep the first one for this project.</p>\n\t\t  </div>\n\t\t');
}
function openTimeMachine() {
  const e = document.getElementById("optionsMenu"),
    t = document.getElementById("timeMachineModal");
  (e && e.classList.remove("active"), nitroSyncVfs(), renderTimeMachineList(), t && t.classList.add("active"));
}
function closeTimeMachine() {
  const e = document.getElementById("timeMachineModal");
  e && e.classList.remove("active");
}
function handleTimeMachineBackdrop(e) {
  e.target && "timeMachineModal" === e.target.id && closeTimeMachine();
}
/* Last-chance save: typing and closing the tab right away must not lose work. */
function nitroTrackOpen() {
  nitroTrack("editor_open", {
    entry: _sharedApplied
      ? "share"
      : _envName
        ? _envName.split(" ")[0].toLowerCase() + "_starter"
        : nitroShared || (externalImportRequested && !_nitroImport)
          ? "import_failed"
          : _nitroImport || "direct",
  });
}
function nitroTrackFirstRun(how) {
  if (_nitroFirstRunSent || isEmbedMode || !(_nitroUserEdited || "manual" === how)) return;
  _nitroRunIntent = how;
}
/* Called when a preview has actually been swapped in. */
function nitroPreviewShown() {
  if (isEmbedMode) return;
  nitroSignal("preview_painted");
  _nitroRunIntent && !_nitroFirstRunSent && ((_nitroFirstRunSent = !0), nitroTrack("first_preview_run", { trigger: _nitroRunIntent }));
}
/* First visit: the service worker takes control after Monaco has already loaded, so
   nothing cached the editor and offline failed until a second visit. Re-request what
   this page used (served from the HTTP cache) so the worker can store it. */
function nitroWarmOfflineCache() {
  if (!("serviceWorker" in navigator) || "https:" !== location.protocol) return;
  const run = () => {
    const seen = {}; /* JSZip loads on demand, so a page that has not exported yet has not requested it. */
    seen[location.origin + "/vendor/jszip/jszip.min.js?v=284"] = 1;
    performance.getEntriesByType("resource").forEach((r) => {
      const u = r.name.split("#")[0];
      0 === u.indexOf(location.origin + "/vendor/") && (seen[u] = 1);
    });
    caches
      .open("nitroide-vendor-v4" /* = VENDOR_CACHE in sw.js */)
      .then((c) => c.keys())
      .then((ks) => {
        const have = {};
        ks.forEach((k) => (have[k.url] = 1));
        Object.keys(seen)
          .filter((u) => !have[u])
          .forEach((u) => fetch(u, { cache: "force-cache" }).catch(() => {}));
      })
      .catch(() => {});
  };
  const later = () => setTimeout(run, 3e3);
  (navigator.serviceWorker.controller && later(), navigator.serviceWorker.addEventListener("controllerchange", later));
}
// Fix: Monaco right-click menu hiding behind panels/preview.
// Aggressive version: watch for any context menu and force it on top.
(function () {
  if (!document.getElementById("codebox")) return;
  function fixMenu(menu) {
    if (menu.dataset.nitroFixed) return;
    menu.dataset.nitroFixed = "1";
    // Force fixed positioning to escape overflow:hidden clipping
    var r = menu.getBoundingClientRect();
    // If menu is positioned absolute inside editor, convert coords to viewport
    var cs = getComputedStyle(menu);
    if (cs.position === "absolute") {
      var ed = menu.closest(".monaco-editor");
      if (ed) {
        var er = ed.getBoundingClientRect();
        menu.style.top = parseFloat(menu.style.top || r.top) + er.top + "px";
        menu.style.left = parseFloat(menu.style.left || r.left) + er.left + "px";
      }
    }
    menu.style.position = "fixed";
    menu.style.zIndex = "100000";
    menu.style.visibility = "visible";
    menu.style.display = "block";
  }
  var obs = new MutationObserver(function (muts) {
    muts.forEach(function (mu) {
      mu.addedNodes.forEach(function (n) {
        if (n.nodeType !== 1) return;
        // Check the node itself and its descendants
        var menus = [];
        if (n.classList && (n.classList.contains("context-view") || n.classList.contains("monaco-menu-container"))) {
          menus.push(n);
        }
        if (n.querySelectorAll) {
          n.querySelectorAll(".context-view, .monaco-menu-container").forEach(function (m) {
            menus.push(m);
          });
        }
        menus.forEach(fixMenu);
      });
    });
  });
  obs.observe(document.documentElement, { childList: true, subtree: true });
})();
function toggleShareModal(e) {
  const t = document.getElementById("shareModal");
  (t && t.classList.toggle("active", e !== !1),
    e !== !1 &&
      setTimeout(() => {
        const e = document.getElementById("shareLinkInput");
        e && (e.focus(), e.select());
      }, 50));
}
async function copyShareLink() {
  const e = document.getElementById("shareLinkInput"),
    b = document.querySelector(".share-copy-btn");
  if (!(await nitroCopyText(window._shareUrl || e.value)))
    return (e.focus(), e.select(), void showToast("Your browser blocked copying. The link is selected: press Ctrl+C.", 5e3));
  (showToast("<i class='ph-bold ph-check-circle' style='color:var(--success); margin-right:6px;'></i> Link copied to clipboard!"),
    nitroTrack("share_created", { method: "link" }));
  b &&
    ((b.textContent = "Copied"),
    clearTimeout(b._t),
    (b._t = setTimeout(() => {
      b.textContent = "Copy";
    }, 2e3)));
}
function nativeShare() {
  if (!navigator.share) return;
  const e = window._shareTitle || "NitroIDE workspace";
  navigator
    .share({ title: e, text: e + " — built with NitroIDE", url: window._shareUrl || document.getElementById("shareLinkInput").value })
    .then(() => nitroTrack("share_created", { method: "native" }))
    .catch(() => {});
}
function pinWsRight() {
  var e = document.querySelector(".workspace-body .ws-right");
  if (e) e.scrollLeft = e.scrollWidth;
}
function injectEmbedModeCSS() {
  if (document.getElementById("nitroEmbedCSS")) return;
  const e = document.createElement("style");
  ((e.id = "nitroEmbedCSS"),
    (e.textContent =
      "\n    body.embed-mode .ws-header,\n    body.embed-mode #fileSidebar,\n    body.embed-mode #sidebarBackdrop,\n    body.embed-mode .editor-half,\n    body.embed-mode .ide-resizer,\n    body.embed-mode .output-tabs,\n    body.embed-mode #outConsole,\n    body.embed-mode #outState,\n    body.embed-mode #cdnManager,\n    body.embed-mode #optionsMenu,\n    body.embed-mode .bg-grid,\n    body.embed-mode .ambient-glow { display: none !important; }\n    body.embed-mode #codebox { height: 100vh !important; }\n    body.embed-mode .ide-workspace { display: block !important; height: calc(100vh - 46px) !important; overflow: hidden; }\n    body.embed-mode .ide-split { display: block !important; height: 100% !important; }\n    body.embed-mode .output-half { height: 100% !important; min-height: 0 !important; }\n    body.embed-mode #outPreview.iframe-wrap { display: block !important; height: 100% !important; }\n    body.embed-mode #liveIframe { width: 100% !important; height: 100% !important; }\n    body.embed-mode .nitro-embed-footer {\n      position: fixed; left: 0; right: 0; bottom: 0; height: 46px; z-index: 9000;\n      display: flex; align-items: center; justify-content: center;\n      background: rgba(10,10,12,0.94); border-top: 1px solid var(--border);\n      backdrop-filter: blur(8px); -webkit-backdrop-filter: blur(8px);\n      font-size: 0.85rem; color: var(--text-muted);\n    }\n    body.embed-mode .nitro-embed-footer a {\n      color: #00e5ff; font-weight: 700; text-decoration: none;\n      display: inline-flex; align-items: center; gap: 6px;\n    }\n    body.embed-mode .nitro-embed-footer a:hover { text-decoration: underline; }\n    html.light-mode body.embed-mode .nitro-embed-footer { background: rgba(255,255,255,0.94); }\n  "),
    document.head.appendChild(e));
}
function injectEmbedFooter() {
  if (document.querySelector(".nitro-embed-footer")) return;
  let e = buildShareUrl();
  if (!e)
    try {
      const t = new URL(window.location.href);
      (t.searchParams.delete("embed"), (e = t.toString()));
    } catch (t) {
      e = window.location.pathname;
    }
  const t = document.createElement("div");
  t.className = "nitro-embed-footer";
  const n = document.createElement("a");
  ((n.href = e),
    (n.target = "_blank"),
    (n.rel = "noopener"),
    (n.innerHTML = '<i class="ph-bold ph-lightning"></i> Built with NitroIDE &mdash; open &amp; edit'),
    t.appendChild(n),
    document.body.appendChild(t));
}
function enhanceMonaco() {
  if (window.__nitroEnhanced) return;
  window.__nitroEnhanced = !0;
  (function applyTs(n) {
    try {
      var ts = "undefined" != typeof monaco && monaco.languages ? monaco.languages.typescript : null;
      if (ts && ts.javascriptDefaults) {
        ts.javascriptDefaults.setCompilerOptions({
          target: ts.ScriptTarget.ESNext,
          module: ts.ModuleKind.ESNext,
          moduleResolution: ts.ModuleResolutionKind.NodeJs,
          allowNonTsExtensions: !0,
          allowJs: !0,
          resolveJsonModule: !0,
          jsx: ts.JsxEmit.React,
          noEmit: !0,
          typeRoots: ["node_modules/@types"],
        });
        return;
      }
    } catch (_) {}
    if (n < 40)
      setTimeout(function () {
        applyTs(n + 1);
      }, 250);
  })(0);
  const e = {
    jquery: "https://unpkg.com/@types/jquery/index.d.ts",
    react: "https://unpkg.com/@types/react/index.d.ts",
    "react-dom": "https://unpkg.com/@types/react-dom/index.d.ts",
    lodash: "https://unpkg.com/@types/lodash/index.d.ts",
    gsap: "https://unpkg.com/@types/gsap/index.d.ts",
  };
  window.injectIntelliSense = async function (t) {
    let n = Object.keys(e).find((e) => t.toLowerCase().includes(e));
    if (n && !window[`_typesLoaded_${n}`])
      try {
        let t = await fetch(e[n]),
          o = await t.text();
        if (!(window.monaco && monaco.languages && monaco.languages.typescript && monaco.languages.typescript.javascriptDefaults)) return;
        (monaco.languages.typescript.javascriptDefaults.addExtraLib(o, `file:///node_modules/@types/${n}/index.d.ts`),
          (window[`_typesLoaded_${n}`] = !0),
          showToast(`<i class='ph-bold ph-magic-wand' style='color:#bb9af7; margin-right:6px;'></i> IntelliSense loaded for ${n}`));
      } catch (e) {}
  };
  const t = window.addSpecificCDN;
  window.addSpecificCDN = function (e) {
    (t && t(e), window.injectIntelliSense(e));
  };
  const n = window.addCDN;
  window.addCDN = function () {
    let e = document.getElementById("cdnInput").value;
    (e && (e = e.trim()), n && n(), e && window.injectIntelliSense(e));
  };
}
function handleImport(e) {
  (e.target.files.length > 0 && processImportedFiles(e.target.files), (e.target.value = ""));
}
(document.addEventListener("DOMContentLoaded", () => {
  (pinWsRight(), void 0 !== isEmbedMode && isEmbedMode && injectEmbedFooter());
}),
  window.addEventListener("load", () => {
    (pinWsRight(), setTimeout(pinWsRight, 600));
  }),
  window.addEventListener("orientationchange", () => {
    setTimeout(pinWsRight, 300);
  }),
  /* The editor needs its page and your projects, not every icon and font, so it does not wait for "load". */
  document.addEventListener("DOMContentLoaded", () => {
    if (document.getElementById("codebox")) {
      const e = () => {
        (initIDE(), setTimeout(enhanceMonaco, 1500));
      };
      nitroReady.then(() => (externalImportRequested ? Promise.race([externalImportPromise, new Promise((e) => setTimeout(e, 1e4))]) : 0)).then(nitroEarlyRun).finally(e);
    }
  }));
const dragOverlay = document.getElementById("dragOverlay");
let dragCounter = 0;
function nitroDragHasFiles(e) {
  return !!(e.dataTransfer && Array.from(e.dataTransfer.types || []).includes("Files"));
}
document.getElementById("codebox") &&
  (document.body.addEventListener("dragenter", (e) => {
    if (!nitroDragHasFiles(e)) return;
    (e.preventDefault(), dragCounter++, dragOverlay && (dragOverlay.style.display = "flex"));
  }),
  document.body.addEventListener("dragleave", (e) => {
    if (!nitroDragHasFiles(e)) return;
    (e.preventDefault(), dragCounter--, 0 === dragCounter && dragOverlay && (dragOverlay.style.display = "none"));
  }),
  document.body.addEventListener("dragover", (e) => {
    nitroDragHasFiles(e) && e.preventDefault();
  }),
  document.body.addEventListener("drop", (e) => {
    if (!nitroDragHasFiles(e)) return;
    (e.preventDefault(),
      (dragCounter = 0),
      dragOverlay && (dragOverlay.style.display = "none"),
      nitroDroppedFiles(e.dataTransfer).then((f) => f.length && processImportedFiles(f)));
  }));
document.addEventListener("DOMContentLoaded", function () {
  syncWordWrapMenu();
});
/* ================= v30: BYOK AI ================= */
const AI_PROVIDERS = {
  groq: {
    label: "Groq",
    defaultModel: "openai/gpt-oss-20b",
    keyUrl: "https://console.groq.com/keys",
    help: "Free, no card. Fastest with the most generous free daily limit. Get a key at console.groq.com/keys.",
    freePick: "openai/gpt-oss-20b",
    baseUrl: "https://api.groq.com/openai/v1",
  },
  gemini: {
    label: "Google Gemini",
    defaultModel: "gemini-2.5-flash-lite",
    keyUrl: "https://aistudio.google.com/apikey",
    help: "Free, no card at aistudio.google.com. Never enable billing on that project or you lose the free tier.",
    freePick: "gemini-2.5-flash-lite",
  },
  openrouter: {
    label: "OpenRouter",
    defaultModel: "qwen/qwen3.8-27b:free",
    keyUrl: "https://openrouter.ai/keys",
    help: "Free :free models at openrouter.ai/keys — 50 requests/day. Access to 300+ models. Prompts may train models unless you opt out in their privacy settings.",
    freePick: null,
    baseUrl: "https://openrouter.ai/api/v1",
  },
  openai: {
    label: "OpenAI",
    defaultModel: "gpt-4o-mini",
    keyUrl: "https://platform.openai.com/api-keys",
    help: "Paid API (separate from ChatGPT Plus/Go subscription). Cheapest coding model: gpt-4o-mini.",
    freePick: null,
    baseUrl: "https://api.openai.com/v1",
  },
  sambanova: {
    label: "SambaNova",
    defaultModel: "Meta-Llama-3.3-70B-Instruct",
    keyUrl: "https://cloud.sambanova.ai/",
    help: "Free tier with fast Llama models. Key goes via NitroIDE's proxy (SambaNova blocks browsers directly). We never store your key.",
    freePick: "Meta-Llama-3.3-70B-Instruct",
    baseUrl: "https://nitroide-sambanova.contactnitroide.workers.dev/v1",
    viaProxy: true,
  },
};
function aiGetProvider() {
  try {
    const p = localStorage.getItem("nitro_ai_provider") || "groq";
    if (AI_PROVIDERS[p]) return p;
    const next = Object.keys(AI_PROVIDERS).find(function (q) {
      try {
        return aiGetKey(q);
      } catch (e) {
        return null;
      }
    });
    return next || "groq";
  } catch (e) {
    return "groq";
  }
}
/* A new key lasts until its tab is closed, unless its owner ticks "Keep". Browsers that already keep a key go on doing so. */
function aiSessionKeys() {
  if (typeof workspacePrefs.sessionKeys === "boolean") return workspacePrefs.sessionKeys;
  try { return !Object.keys(AI_PROVIDERS).some((p) => localStorage.getItem("nitro_ai_key_" + p)); } catch (e) { return !0; }
}
function aiGetKey(p) {
  p = p || aiGetProvider();
  try {
    return sessionStorage.getItem("nitro_ai_key_" + p) || localStorage.getItem("nitro_ai_key_" + p) || "";
  } catch (e) {
    return "";
  }
}
function aiDropKey(p) {
  [sessionStorage, localStorage].forEach((s) => s.removeItem("nitro_ai_key_" + p));
}
function aiSetSessionKeys(on, quiet) {
  saveWorkspacePrefs({ sessionKeys: on });
  const from = on ? localStorage : sessionStorage,
    to = on ? sessionStorage : localStorage;
  Object.keys(AI_PROVIDERS).forEach((p) => {
    const k = from.getItem("nitro_ai_key_" + p);
    if (k) {
      to.setItem("nitro_ai_key_" + p, k);
      from.removeItem("nitro_ai_key_" + p);
    }
  });
  quiet || showToast(on ? "Keys are now forgotten when you close this tab." : "Keys are now kept in this browser.");
}
function aiGetModel(p) {
  p = p || aiGetProvider();
  try {
    return localStorage.getItem("nitro_ai_model_" + p) || AI_PROVIDERS[p].defaultModel;
  } catch (e) {
    return AI_PROVIDERS[p].defaultModel;
  }
}
var aiVerifiedKey = "";
// last key whose provider answered with a model list
function aiSetAll(p, key, model) {
  const set = [
    ["nitro_ai_provider", p],
    ["nitro_ai_model_" + p, (model || "").trim() || AI_PROVIDERS[p].defaultModel],
  ];
  if (key) {
    try {
      (aiSessionKeys() ? sessionStorage : localStorage).setItem("nitro_ai_key_" + p, key.trim());
    } catch (e) {
      return !1;
    }
  }
  return set.every(function (x) {
    return nitroTrySet(x[0], x[1]);
  });
}
function aiHasKey() {
  return !!aiGetKey();
}
function aiFriendlyError(err) {
  const m = String((err && err.message) || err);
  if (err && err.aiAllLimited) return "All your saved providers are rate-limited right now. Free tiers reset daily — try again later.";
  if (m === "NO_KEY") return "No API key saved yet.";
  if (m === "NETWORK" || err instanceof TypeError)
    return "Network blocked the request. Check your connection, or try another provider in AI Settings.";
  if (m === "HTTP_401" || m === "HTTP_403") return "Key rejected (401/403). Check the key in AI Key & Model — make sure it was copied fully.";
  if (m === "HTTP_429") return "Rate limit hit. Free tiers are limited per day — try again later or switch provider in AI Key & Model.";
  if (m === "HTTP_400") return "Bad request (400). The model name may be wrong — check it in AI Key & Model.";
  if (m === "HTTP_404")
    return "Model not found (404) — it was renamed or retired. Open AI Key & Model, paste your key again, and pick a model from the fresh list.";
  if (m === "EMPTY") return "The AI returned an empty response. Try again.";
  if (/^HTTP_/.test(m)) return "Request failed (" + m.slice(5) + "). Try again or check AI Settings.";
  return "Something went wrong. Try again.";
}
function aiActiveEditor() {
  try {
    if (typeof monaco !== "undefined" && monaco.editor && monaco.editor.getFocusedEditor) {
      const ed = monaco.editor.getFocusedEditor();
      if (ed) return ed;
    }
  } catch (e) {}
  if (typeof aiLastEditor !== "undefined" && aiLastEditor) return aiLastEditor;
  try {
    for (const ed of [htmlMonaco, cssMonaco, jsMonaco]) {
      if (ed && ed.getSelection && !ed.getSelection().isEmpty()) {
        aiLastEditor = ed;
        return ed;
      }
    }
  } catch (e) {}
  try {
    return (typeof jsMonaco !== "undefined" && jsMonaco) || (typeof htmlMonaco !== "undefined" && htmlMonaco) || null;
  } catch (e) {
    return null;
  }
}
/* ================= v30: One-click deploy ================= */
/* What gets published. A website goes out exactly as it is, folders and images included; a playground becomes a page that runs anywhere. */
async function deployGetFiles() {
  nitroSyncVfs();
  /* Names can come from a stranger's share link. What leaves here is always a plain path inside one folder. */
  const from = nitroIsSite() ? vfs : nitroBuildSite().files, out = {};
  const safe = (n) => { let p = nitroCleanPath(n) || n.replace(/\\/g, "/").split("/").map((s) => s.replace(/[\u0000-\u001f\u007f<>:"|?*]/g, "_").trim().slice(-100)).filter((s) => s && !/^\.+$/.test(s) && s !== "__proto__").join("/") || "file.txt"; while (nitroHas(out, p)) p = p.replace(/([^/]*)$/, "_$1"); return p; };
  Object.keys(from).sort((a, b) => !!nitroCleanPath(b) - !!nitroCleanPath(a)).forEach((n) => { out[safe(n)] = from[n]; });
  for (const [n, a] of assets) out[safe(n)] = new Uint8Array(await a.data.arrayBuffer());
  return out;
}
function deployB64(str) {
  const bytes = typeof str === "string" ? new TextEncoder().encode(str) : str;
  let bin = "";
  const CH = 0x8000;
  for (let i = 0; i < bytes.length; i += CH) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + CH));
  return btoa(bin);
}
function deployCrc32(bytes) {
  let table = deployCrc32._t;
  if (!table) {
    table = deployCrc32._t = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      table[n] = c;
    }
  }
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) crc = table[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}
function deployBuildZip(files) {
  const enc = new TextEncoder();
  const chunks = [];
  const central = [];
  let offset = 0;
  for (const name of Object.keys(files)) {
    const nameB = enc.encode(name);
    const dataB = typeof files[name] === "string" ? enc.encode(files[name]) : files[name];
    const crc = deployCrc32(dataB);
    const lh = new DataView(new ArrayBuffer(30));
    lh.setUint32(0, 0x04034b50, true);
    lh.setUint16(4, 20, true);
    lh.setUint16(6, 0x0800, true);
    lh.setUint16(8, 0, true);
    lh.setUint16(10, 0, true);
    lh.setUint16(12, 0x21, true);
    lh.setUint32(14, crc, true);
    lh.setUint32(18, dataB.length, true);
    lh.setUint32(22, dataB.length, true);
    lh.setUint16(26, nameB.length, true);
    lh.setUint16(28, 0, true);
    chunks.push(lh.buffer, nameB.buffer, dataB.buffer);
    const ch = new DataView(new ArrayBuffer(46));
    ch.setUint32(0, 0x02014b50, true);
    ch.setUint16(4, 20, true);
    ch.setUint16(6, 20, true);
    ch.setUint16(8, 0x0800, true);
    ch.setUint16(10, 0, true);
    ch.setUint16(12, 0, true);
    ch.setUint16(14, 0x21, true);
    ch.setUint32(16, crc, true);
    ch.setUint32(20, dataB.length, true);
    ch.setUint32(24, dataB.length, true);
    ch.setUint16(28, nameB.length, true);
    ch.setUint16(30, 0, true);
    ch.setUint16(32, 0, true);
    ch.setUint16(34, 0, true);
    ch.setUint16(36, 0, true);
    ch.setUint32(38, 0, true);
    ch.setUint32(42, offset, true);
    central.push(ch.buffer, nameB.buffer);
    offset += 30 + nameB.length + dataB.length;
  }
  const cdStart = offset;
  let cdSize = 0;
  for (const c of central) cdSize += c.byteLength;
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true);
  end.setUint16(8, central.length / 2, true);
  end.setUint16(10, central.length / 2, true);
  end.setUint32(12, cdSize, true);
  end.setUint32(16, cdStart, true);
  return new Blob(chunks.concat(central).concat([end.buffer]), { type: "application/zip" });
}
function deployLog(msg, isErr) {
  const el = document.getElementById("deployLog");
  if (!el) return;
  const d = document.createElement("div");
  d.style.cssText = "padding:3px 0;color:" + (isErr ? "var(--error)" : "var(--text-muted)") + ";font-size:.82rem;";
  d.textContent = msg;
  el.appendChild(d);
  el.scrollTop = el.scrollHeight;
}
function deployClearLog() {
  const el = document.getElementById("deployLog");
  if (el) el.innerHTML = "";
  const r = document.getElementById("deployResult");
  if (r) r.innerHTML = "";
}
function openDeployModal(tab) {
  deployClearLog();
  const m = document.getElementById("deployModal");
  if (m) m.classList.add("active");
  if (tab) deploySwitchTab(tab);
  const dd = document.getElementById("optionsMenu");
  if (dd) dd.classList.remove("active");
}
function deployCloseModal() {
  const m = document.getElementById("deployModal");
  if (m) m.classList.remove("active");
}
function deploySwitchTab(tab) {
  const gh = document.getElementById("deployTabGh");
  const nl = document.getElementById("deployTabNl");
  const ghBtn = document.getElementById("deployTabGhBtn");
  const nlBtn = document.getElementById("deployTabNlBtn");
  const isGh = tab !== "netlify";
  if (gh) gh.style.display = isGh ? "block" : "none";
  if (nl) nl.style.display = isGh ? "none" : "block";
  if (ghBtn) ghBtn.classList.toggle("active", isGh);
  if (nlBtn) nlBtn.classList.toggle("active", !isGh);
}
function deployShowResult(el, url, live) {
  const u = escapeTimeMachineHTML(url);
  el.innerHTML =
    '<div style="background:rgba(16,185,129,.1);border:1px solid rgba(16,185,129,.3);border-radius:10px;padding:14px;margin-top:12px;"><div style="font-weight:700;color:' +
    (live ? "var(--success)" : "var(--warning)") +
    ';margin-bottom:6px;">' +
    (live ? '<i class="ph-bold ph-check-circle"></i> Live!' : "Uploaded, but the build has not finished yet. Try this link again in a few minutes:") +
    '</div><a href="' +
    u +
    '" target="_blank" rel="noopener" style="color:var(--brand);word-break:break-all;">' +
    u +
    "</a></div>";
}
async function deployToGitHub() {
  const tokenEl = document.getElementById("ghToken");
  const nameEl = document.getElementById("ghRepo");
  const btn = document.getElementById("ghDeployBtn");
  const token = tokenEl ? tokenEl.value.trim() : "";
  let repo = nameEl
    ? nameEl.value
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9-_]/g, "-")
    : "";
  if (!token) {
    showToast("<i class='ph-bold ph-warning-circle' style='margin-right:6px;'></i> Paste your GitHub token first.");
    return;
  }
  if (!repo) {
    showToast("<i class='ph-bold ph-warning-circle' style='margin-right:6px;'></i> Give your site a name.");
    return;
  }
  const files = await deployGetFiles();
  if (!Object.keys(files).length) {
    showToast("<i class='ph-bold ph-warning-circle' style='margin-right:6px;'></i> Nothing to deploy.");
    return;
  }
  if (btn) btn.disabled = true;
  deployClearLog();
  const H = {
    Authorization: "Bearer " + token,
    Accept: "application/vnd.github+json",
    "X-GitHub-Api-Version": "2022-11-28",
    "Content-Type": "application/json",
  };
  try {
    deployLog("Validating token...");
    let res = await fetch("https://api.github.com/user", { headers: H });
    if (!res.ok) throw new Error("Token rejected (" + res.status + "). Check the token and the repo scope.");
    const user = await res.json();
    const owner = user.login;
    deployLog("Signed in as " + owner);
    /* A repository you made yourself is enough, so the token can be limited to that one. Only without it does NitroIDE need the right to create one. */
    const base = "https://api.github.com/repos/" + owner + "/" + repo;
    let branch = "main",
      has = {};
    res = await fetch(base, { headers: H });
    if (res.ok) {
      const info = await res.json();
      branch = info.default_branch || "main";
      const tree = await fetch(base + "/git/trees/" + encodeURIComponent(branch) + "?recursive=1", { headers: H });
      if (tree.ok) ((await tree.json()).tree || []).forEach((x) => x.type === "blob" && (has[x.path] = x.sha));
      const same = Object.keys(files).filter((n) => has[n]);
      if (Object.keys(has).length && !confirm("The repository “" + owner + "/" + repo + "” already has " + Object.keys(has).length + " file(s)." + (same.length ? " " + same.length + " of them will be replaced: " + same.slice(0, 8).join(", ") + (same.length > 8 ? " and more" : "") + "." : "") + "\n\nPublish into it?")) throw new Error("Cancelled. Nothing was uploaded.");
    } else {
      deployLog("Creating repo " + repo + "...");
      res = await fetch("https://api.github.com/user/repos", {
        method: "POST",
        headers: H,
        body: JSON.stringify({ name: repo, private: false, auto_init: true }),
      });
      if (res.status === 422) throw new Error('Repo name "' + repo + '" is taken. Pick another name.');
      if (res.status === 403 || res.status === 404) throw new Error("This token cannot create repositories. Make a public repository called “" + repo + "” on GitHub, give the token access to it, and try again.");
      if (!res.ok) throw new Error("Repo creation failed (" + res.status + ").");
    }
    const names = Object.keys(files);
    for (let i = 0; i < names.length; i++) {
      const path = names[i];
      deployLog("Uploading " + path + " (" + (i + 1) + "/" + names.length + ")...");
      res = await fetch(base + "/contents/" + path.split("/").map(encodeURIComponent).join("/"), {
        method: "PUT",
        headers: H,
        body: JSON.stringify({ message: "Deploy via NitroIDE", content: deployB64(files[path]), branch, ...(has[path] ? { sha: has[path] } : {}) }),
      });
      if (!res.ok) throw new Error("Upload failed for " + path + " (" + res.status + ").");
    }
    deployLog("Uploading .nojekyll...");
    await fetch(base + "/contents/.nojekyll", {
      method: "PUT",
      headers: H,
      body: JSON.stringify({ message: "Deploy via NitroIDE", content: deployB64(""), branch, ...(has[".nojekyll"] ? { sha: has[".nojekyll"] } : {}) }),
    });
    deployLog("Enabling GitHub Pages...");
    res = await fetch("https://api.github.com/repos/" + owner + "/" + repo + "/pages", {
      method: "POST",
      headers: H,
      body: JSON.stringify({ build_type: "legacy", source: { branch, path: "/" } }),
    });
    if (!res.ok && res.status !== 409) throw new Error("Pages enable failed (" + res.status + ").");
    const url = "https://" + owner + ".github.io/" + repo + "/";
    deployLog("Waiting for the first build (usually 1-2 min)...");
    let live = false;
    for (let i = 0; i < 30; i++) {
      await new Promise(function (r) {
        setTimeout(r, 10000);
      });
      res = await fetch("https://api.github.com/repos/" + owner + "/" + repo + "/pages/builds/latest", { headers: H });
      if (res.ok) {
        const b = await res.json();
        if (b.status === "built") {
          live = true;
          break;
        }
        if (b.status === "errored") throw new Error("Pages build errored. Check the repo on GitHub.");
      }
      deployLog("Still building...");
    }
    const rEl = document.getElementById("deployResult");
    if (rEl) deployShowResult(rEl, url, live);
    nitroTrack(live ? "site_deployed" : "site_deploy_pending", { target: "github" });
    deployLog("Done.");
    if (tokenEl) tokenEl.value = "";
  } catch (e) {
    deployLog("Error: " + (e.message || e), true);
  } finally {
    if (btn) btn.disabled = false;
  }
}
async function deployToNetlify() {
  const tokenEl = document.getElementById("nlToken");
  const nameEl = document.getElementById("nlSite");
  const btn = document.getElementById("nlDeployBtn");
  const token = tokenEl ? tokenEl.value.trim() : "";
  let name = nameEl
    ? nameEl.value
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9-]/g, "-")
    : "";
  if (!token) {
    showToast("<i class='ph-bold ph-warning-circle' style='margin-right:6px;'></i> Paste your Netlify token first.");
    return;
  }
  const files = await deployGetFiles();
  if (!Object.keys(files).length) {
    showToast("<i class='ph-bold ph-warning-circle' style='margin-right:6px;'></i> Nothing to deploy.");
    return;
  }
  if (btn) btn.disabled = true;
  deployClearLog();
  const H = { Authorization: "Bearer " + token };
  try {
    deployLog("Building zip...");
    const zip = deployBuildZip(files);
    let siteId, siteUrl;
    if (name) {
      deployLog('Creating site "' + name + '"...');
      let res = await fetch("https://api.netlify.com/api/v1/sites", {
        method: "POST",
        headers: Object.assign({ "Content-Type": "application/json" }, H),
        body: JSON.stringify({ name: name }),
      });
      if (res.status === 422) throw new Error('Site name "' + name + '" is taken. Pick another.');
      if (!res.ok) throw new Error("Site creation failed (" + res.status + ").");
      const site = await res.json();
      siteId = site.id;
    }
    deployLog("Uploading to Netlify...");
    const upUrl = siteId ? "https://api.netlify.com/api/v1/sites/" + siteId + "/deploys" : "https://api.netlify.com/api/v1/sites";
    let res = await fetch(upUrl, { method: "POST", headers: Object.assign({ "Content-Type": "application/zip" }, H), body: zip });
    if (!res.ok) throw new Error("Deploy failed (" + res.status + ").");
    const dep = await res.json();
    const deployId = dep.id || dep.deploy_id;
    siteUrl = dep.ssl_url || dep.url;
    let live = false;
    deployLog("Deploying... (usually under a minute)");
    for (let i = 0; i < 24; i++) {
      await new Promise(function (r) {
        setTimeout(r, 5000);
      });
      res = await fetch("https://api.netlify.com/api/v1/deploys/" + deployId, { headers: H });
      if (res.ok) {
        const d = await res.json();
        if (d.state === "ready") {
          siteUrl = d.ssl_url || d.url || siteUrl;
          live = true;
          break;
        }
        if (d.state === "error") throw new Error("Netlify deploy errored.");
      }
      deployLog("Still deploying...");
    }
    const rEl = document.getElementById("deployResult");
    if (rEl && siteUrl) deployShowResult(rEl, siteUrl, live);
    nitroTrack(live ? "site_deployed" : "site_deploy_pending", { target: "netlify" });
    deployLog("Done.");
    if (tokenEl) tokenEl.value = "";
  } catch (e) {
    deployLog("Error: " + (e.message || e), true);
  } finally {
    if (btn) btn.disabled = false;
  }
}
/* ================= v30.1: AI Chat panel ================= */
var aiSideW = 0;
function aiSideApplyW() {
  const sb = document.getElementById("aiSidebar");
  if (!sb) return;
  try {
    const saved = parseInt(localStorage.getItem("nitro_ai_side_w") || "0", 10);
    if (saved >= 260 && saved <= 600) aiSideW = saved;
  } catch (e) {}
  if (aiSideW) sb.style.setProperty("--ai-side-w", aiSideW + "px");
}
function aiSideInitResize() {
  const sb = document.getElementById("aiSidebar");
  const h = document.getElementById("aiSideResize");
  if (!sb || !h) return;
  aiSideApplyW();
  let dragging = false,
    startX = 0,
    startW = 0;
  h.addEventListener("pointerdown", function (e) {
    if (window.innerWidth <= 768) return;
    dragging = true;
    startX = e.clientX;
    startW = sb.getBoundingClientRect().width;
    h.classList.add("dragging");
    sb.classList.add("dragging");
    h.setPointerCapture(e.pointerId);
    e.preventDefault();
  });
  h.addEventListener("pointermove", function (e) {
    if (!dragging) return;
    const w = Math.min(600, Math.max(260, Math.round(startW + (startX - e.clientX))));
    sb.style.setProperty("--ai-side-w", w + "px");
    aiSideW = w;
  });
  const end = function () {
    if (!dragging) return;
    dragging = false;
    h.classList.remove("dragging");
    sb.classList.remove("dragging");
    try {
      localStorage.setItem("nitro_ai_side_w", String(aiSideW));
    } catch (e) {}
  };
  h.addEventListener("pointerup", end);
  h.addEventListener("pointercancel", end);
  h.addEventListener("dblclick", function () {
    aiSideW = 320;
    sb.style.setProperty("--ai-side-w", "320px");
    try {
      localStorage.setItem("nitro_ai_side_w", "320");
    } catch (e) {}
  });
}
try {
  document.addEventListener("DOMContentLoaded", aiSideInitResize);
} catch (e) {}
function aiToggleSidebar(force) {
  const sb = document.getElementById("aiSidebar");
  const bd = document.getElementById("aiSidebarBackdrop");
  if (!sb) return;
  const open = typeof force === "boolean" ? force : !sb.classList.contains("open");
  sb.classList.toggle("open", open);
  if (bd) bd.classList.toggle("open", open);
  const btn = document.getElementById("aiSidebarBtn");
  if (btn) {
    btn.classList.toggle("active", open);
  }
  if (open) {
    aiChatEnsureBoot();
    setTimeout(aiChatRenderContext, 100);
    setTimeout(function () {
      const t = document.getElementById("aiChatInput");
      if (t && window.innerWidth > 768) t.focus();
    }, 300);
  }
  try {
    localStorage.setItem("nitro_ai_sidebar", open ? "1" : "0");
  } catch (e) {}
}
try {
  if (localStorage.getItem("nitro_ai_sidebar") === "1") {
    setTimeout(function () {
      aiToggleSidebar(true);
    }, 800);
  }
} catch (e) {}
function aiChatSuggestions() {
  const box = document.getElementById("aiChatMessages");
  if (!box) return;
  const div = document.createElement("div");
  div.className = "ai-suggest-row";
  div.id = "aiSuggestRow";
  const items = ["Explain this file", "Find bugs", "Make it responsive", "Add comments"];
  div.innerHTML = items
    .map(function (s) {
      return "<button onclick=\"aiChatSuggest('" + s + "')\">" + s + "</button>";
    })
    .join("");
  box.appendChild(div);
  box.scrollTop = box.scrollHeight;
}
function aiChatSuggest(text) {
  const r = document.getElementById("aiSuggestRow");
  if (r && r.parentNode) r.parentNode.removeChild(r);
  aiChatSend(text);
}
function aiCodeToggle(btn) {
  const block = btn.closest(".ai-codeblock");
  if (!block) return;
  const isC = block.classList.toggle("collapsed");
  btn.textContent = isC ? "Expand" : "Collapse";
}
function aiExKey(label) {
  return currentProjectId + "|" + label;
}
function aiToggleCtx(label) {
  if (aiExcludedCtx[aiExKey(label)]) delete aiExcludedCtx[aiExKey(label)];
  else aiExcludedCtx[aiExKey(label)] = 1;
  aiChatRenderContext();
}
function aiChatEnsureBoot() {
  aiChatUpdateModelLabel();
  aiChatUpdateAutoBtn();
  if (aiChatBooted) return;
  aiChatBooted = true;
  if (!aiHasKey()) {
    // No key yet: say what is needed and offer the one action that helps.
    const box = document.getElementById("aiChatMessages");
    if (!box) return;
    const div = document.createElement("div");
    div.className = "ai-msg assistant";
    div.id = "aiNoKeyCard";
    div.innerHTML =
      '<p><b>The AI assistant runs on your own API key.</b></p><p>Groq, Gemini and OpenRouter offer free keys. Your key is used only to call the provider you pick.</p><p><button type="button" class="btn btn-compact primary-btn" onclick="openAiSetupModal()">Add a free key</button></p>';
    box.appendChild(div);
    return;
  }
  aiChatAddMsg(
    "assistant",
    "Hey! I can see your project files and console \u2014 just tell me what to fix or build, no need to paste code. What are we working on?",
  );
  aiChatSuggestions();
}
var aiChatHistory = [];
var aiChatBooted = false;
var aiLastEditor = null;
function aiTrackEditor(ed) {
  if (ed) {
    aiLastEditor = ed;
    try {
      const sb = document.getElementById("aiSidebar");
      if (sb && sb.classList.contains("open")) aiChatRenderContext();
    } catch (e) {}
  }
}
try {
  document.addEventListener("focusin", function () {
    try {
      if (typeof monaco !== "undefined" && monaco.editor && monaco.editor.getFocusedEditor) {
        aiTrackEditor(monaco.editor.getFocusedEditor());
      }
    } catch (e) {}
  });
} catch (e) {}
function aiEditorByKey(k) {
  try {
    if (k === "html") return typeof htmlMonaco !== "undefined" ? htmlMonaco : null;
    if (k === "css") return typeof cssMonaco !== "undefined" ? cssMonaco : null;
    if (k === "js") return typeof jsMonaco !== "undefined" ? jsMonaco : null;
  } catch (e) {}
  return null;
}
try {
  [
    ["htmlPanel", "html"],
    ["cssPanel", "css"],
    ["jsPanel", "js"],
  ].forEach(function (pair) {
    const p = document.getElementById(pair[0]);
    if (!p) return;
    p.addEventListener("pointerdown", function () {
      aiTrackEditor(aiEditorByKey(pair[1]));
    });
  });
} catch (e) {}
function aiDetectProvider(key) {
  key = (key || "").trim();
  if (/^gsk_/.test(key)) return "groq";
  if (/^sk-or-v1-/.test(key)) return "openrouter";
  if (/^AIza/.test(key) || /^AQ\./.test(key)) return "gemini";
  if (/^sk-proj-/.test(key) || /^sk-[A-Za-z0-9_\-]{20,}/.test(key)) return "openai";
  if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(key)) return "sambanova";
  return null;
}
async function aiFetchModels(provider, key) {
  if (provider === "gemini") {
    const res = await fetch("https://generativelanguage.googleapis.com/v1beta/models", { headers: { "x-goog-api-key": key } });
    if (!res.ok) throw new Error("HTTP_" + res.status);
    const d = await res.json();
    return (d.models || [])
      .filter(function (m) {
        return m.supportedGenerationMethods && m.supportedGenerationMethods.indexOf("generateContent") >= 0;
      })
      .map(function (m) {
        return String(m.name).replace(/^models\//, "");
      })
      .sort();
  }
  // OpenAI-compatible: groq, openai, openrouter, sambanova, ...
  const baseUrl = (AI_PROVIDERS[provider] && AI_PROVIDERS[provider].baseUrl) || "https://openrouter.ai/api/v1";
  const res = await fetch(baseUrl + "/models", { headers: { Authorization: "Bearer " + key } });
  if (!res.ok) throw new Error("HTTP_" + res.status);
  const d = await res.json();
  return (d.data || [])
    .map(function (m) {
      return m.id;
    })
    .filter(function (id) {
      return id && !/embed|whisper|tts|dall-e|moderation|transcribe|realtime|image|audio|sora|guard/i.test(id);
    })
    .sort();
}
var aiChatModelTimer = null;
function aiSetupKeyTyped() {
  const keyEl = document.getElementById("aiSetupKey");
  const detEl = document.getElementById("aiSetupDetected");
  const selEl = document.getElementById("aiSetupModel");
  const key = keyEl ? keyEl.value.trim() : "";
  if (aiChatModelTimer) clearTimeout(aiChatModelTimer);
  if (!key) {
    if (detEl) detEl.textContent = "";
    aiSetupLoadSaved();
    return;
  }
  const p = aiDetectProvider(key);
  if (!p) {
    if (detEl) {
      detEl.style.color = "var(--warning)";
      detEl.innerHTML =
        'Could not detect provider — key should start with gsk_ (Groq), AIza or AQ. (Gemini), sk-or-v1- (OpenRouter) or sk- (OpenAI). Check it was copied fully.<br><span style="font-size:.72rem;">Or pick the provider manually: </span><select id="aiSetupProviderPick" onchange="aiSetupManualProvider(this.value)" style="font-size:.72rem;margin-top:4px;">' +
        '<option value="">Select provider...</option>' +
        Object.keys(AI_PROVIDERS)
          .map(function (q) {
            return '<option value="' + q + '">' + escTxt(AI_PROVIDERS[q].label) + "</option>";
          })
          .join("") +
        "</select>";
    }
    return;
  }
  if (detEl) {
    detEl.style.color = "var(--text-muted)";
    detEl.textContent = "Detected: " + AI_PROVIDERS[p].label + " — fetching your models...";
  }
  if (selEl) selEl.innerHTML = '<option value="">Loading models...</option>';
  aiChatModelTimer = setTimeout(async function () {
    try {
      const models = await aiFetchModels(p, key);
      if ((document.getElementById("aiSetupKey").value.trim() || "") !== key) return;
      if (!models.length) throw new Error("EMPTY");
      aiVerifiedKey = key;
      if (detEl) {
        detEl.style.color = "var(--success)";
        detEl.textContent = "Detected: " + AI_PROVIDERS[p].label + " — " + models.length + " models available.";
      }
      if (selEl) {
        const cur = aiGetModel(p);
        // adaptive best-free pick: prefer *flash-lite*, then *flash*, then the hardcoded hint
        let freePick = AI_PROVIDERS[p].freePick;
        if (p === "gemini") {
          freePick =
            models.find(function (m) {
              return /flash-lite/i.test(m);
            }) ||
            models.find(function (m) {
              return /flash/i.test(m);
            }) ||
            freePick;
        }
        selEl.innerHTML = models
          .map(function (m) {
            const star = freePick && m === freePick ? " ★ best free" : "";
            return '<option value="' + escTxt(m) + '"' + (m === cur ? " selected" : "") + ">" + escTxt(m) + escTxt(star) + "</option>";
          })
          .join("");
        if (selEl.selectedIndex < 0) selEl.selectedIndex = 0;
        // auto-select the best free model when nothing was chosen before,
        // or when the saved model no longer exists (renamed/retired -> 404)
        try {
          const savedKey = "nitro_ai_model_" + p;
          const saved = localStorage.getItem(savedKey);
          if (freePick && models.indexOf(freePick) >= 0 && (!saved || models.indexOf(saved) < 0)) {
            selEl.value = freePick;
          } else if (saved && models.indexOf(saved) < 0 && models.length) {
            selEl.value = models[0];
            if (detEl) detEl.textContent += " Saved model no longer exists — picked " + models[0] + " instead.";
          }
        } catch (e) {}
      }
    } catch (e) {
      if (detEl) {
        detEl.style.color = "var(--error)";
        detEl.textContent = aiFriendlyError(e) + " — you can still type a model name manually.";
      }
      if (selEl) selEl.innerHTML = '<option value="' + escTxt(aiGetModel(p)) + '">' + escTxt(aiGetModel(p)) + " (default)</option>";
    }
  }, 600);
}
function aiSetupRenderKeysList() {
  const el = document.getElementById("aiSetupKeysList");
  if (!el) return;
  try {
    const active = aiGetProvider();
    el.innerHTML = Object.keys(AI_PROVIDERS)
      .map(function (p) {
        const has = !!aiGetKey(p);
        const model = has ? aiGetModel(p) : "";
        const label = AI_PROVIDERS[p].label;
        const isActive = has && p === active;
        return (
          '<div class="ai-key-row ' +
          (has ? "has" : "missing") +
          (isActive ? " active" : "") +
          '"' +
          (has ? " onclick=\"aiSetupSetActive('" + p + '\')" title="Set as active provider" style="cursor:pointer;"' : "") +
          ">" +
          '<span class="dot"></span>' +
          '<span class="pname">' +
          escTxt(label) +
          "</span>" +
          '<span class="pmodel">' +
          (has ? escTxt(model) : "no key saved") +
          "</span>" +
          (isActive ? '<span style="color:var(--brand);">Active</span>' : "") +
          (has
            ? "<button onclick=\"event.stopPropagation();aiSetupRemoveProviderKey('" +
              p +
              '\')" title="Remove ' +
              escTxt(label) +
              ' key"><i class="ph-bold ph-x"></i></button>'
            : "") +
          "</div>"
        );
      })
      .join("");
  } catch (e) {}
}
function aiSetupSetActive(p) {
  if (!p || !AI_PROVIDERS[p] || !aiGetKey(p)) return;
  try {
    localStorage.setItem("nitro_ai_provider", p);
  } catch (e) {}
  aiSetupRenderKeysList();
  aiSetupLoadSaved();
  aiChatUpdateModelLabel();
  showToast(
    "<i class='ph-bold ph-check-circle' style='color:var(--success);margin-right:6px;'></i> " +
      escTxt(AI_PROVIDERS[p].label) +
      " is now the active provider.",
  );
}
function aiSetupRemoveProviderKey(p) {
  try {
    aiDropKey(p);
    localStorage.removeItem("nitro_ai_model_" + p);
    if (aiGetProvider() === p) {
      // fall back to first provider that still has a key
      const next = Object.keys(AI_PROVIDERS).find(function (q) {
        return aiGetKey(q);
      });
      if (next) localStorage.setItem("nitro_ai_provider", next);
    }
  } catch (e) {}
  aiSetupRenderKeysList();
  aiChatUpdateModelLabel();
}
function aiSetupManualProvider(p) {
  if (!p || !AI_PROVIDERS[p]) return;
  const keyEl = document.getElementById("aiSetupKey");
  const detEl = document.getElementById("aiSetupDetected");
  const selEl = document.getElementById("aiSetupModel");
  const key = keyEl ? keyEl.value.trim() : "";
  if (!key) return;
  if (detEl) {
    detEl.style.color = "var(--text-muted)";
    detEl.textContent = "Using: " + AI_PROVIDERS[p].label + " (manual) — fetching your models...";
  }
  if (selEl) selEl.innerHTML = '<option value="">Loading models...</option>';
  // stash the manual choice so Save uses it
  try {
    keyEl.dataset.manualProvider = p;
  } catch (e) {}
  setTimeout(async function () {
    try {
      const models = await aiFetchModels(p, key);
      if (!models.length) throw new Error("EMPTY");
      aiVerifiedKey = key;
      if (detEl) {
        detEl.style.color = "var(--success)";
        detEl.textContent = "Using: " + AI_PROVIDERS[p].label + " (manual) — " + models.length + " models available.";
      }
      if (selEl) {
        selEl.innerHTML = models
          .map(function (m) {
            return '<option value="' + escTxt(m) + '">' + escTxt(m) + "</option>";
          })
          .join("");
        if (selEl.selectedIndex < 0) selEl.selectedIndex = 0;
      }
    } catch (e) {
      if (detEl) {
        detEl.style.color = "var(--error)";
        detEl.textContent = aiFriendlyError(e);
      }
      if (selEl)
        selEl.innerHTML =
          '<option value="' + escTxt(AI_PROVIDERS[p].defaultModel) + '">' + escTxt(AI_PROVIDERS[p].defaultModel) + " (default)</option>";
    }
  }, 300);
}
function openAiSetupModal() {
  const m = document.getElementById("aiSetupModal");
  if (m) m.classList.add("active");
  const keep = document.getElementById("aiSetupKeep"); if (keep) keep.checked = !aiSessionKeys();
  const det = document.getElementById("aiSetupDetected");
  if (det) det.textContent = "";
  const sel = document.getElementById("aiSetupModel");
  aiSetupLoadSaved();
  const keyEl = document.getElementById("aiSetupKey");
  if (keyEl) {
    keyEl.value = "";
    setTimeout(function () {
      keyEl.focus();
    }, 150);
  }
  aiSetupRenderKeysList();
}
try {
  document.addEventListener("click", function (e) {
    if (e.target && e.target.id === "aiSetupModal") closeAiSetupModal();
  });
} catch (e) {}
// A key is already saved: show its models so the model can be changed without re-pasting the key.
async function aiSetupLoadSaved() {
  const sel = document.getElementById("aiSetupModel"),
    det = document.getElementById("aiSetupDetected");
  if (!sel) return;
  if (!aiHasKey()) {
    sel.innerHTML = '<option value="">Paste a key first...</option>';
    return;
  }
  const p = aiGetProvider(),
    cur = aiGetModel(p);
  const opt = function (m) {
    return '<option value="' + escapeTimeMachineHTML(m) + '"' + (m === cur ? " selected" : "") + ">" + escTxt(m) + "</option>";
  };
  sel.innerHTML = opt(cur);
  if (det) {
    det.style.color = "var(--text-muted)";
    det.textContent = AI_PROVIDERS[p].label + " key saved. Change the model below, or paste a new key.";
  }
  try {
    const models = await aiFetchModels(p, aiGetKey(p));
    if (document.getElementById("aiSetupKey").value.trim() || aiGetProvider() !== p || !models.length) return;
    sel.innerHTML = (models.indexOf(cur) < 0 ? [cur] : []).concat(models).map(opt).join("");
  } catch (e) {
    if (det && !document.getElementById("aiSetupKey").value.trim()) {
      det.style.color = "var(--error)";
      det.textContent = aiFriendlyError(e);
    }
  }
}
function closeAiSetupModal() {
  const m = document.getElementById("aiSetupModal");
  if (m) m.classList.remove("active");
}
function aiSetupSave() {
  const keyEl = document.getElementById("aiSetupKey");
  const selEl = document.getElementById("aiSetupModel");
  const key = keyEl ? keyEl.value.trim() : "";
  if (!key && aiHasKey() && selEl && selEl.value) {
    aiSetAll(aiGetProvider(), "", selEl.value);
    closeAiSetupModal();
    aiChatUpdateModelLabel();
    showToast("<i class='ph-bold ph-check-circle' style='color:var(--success);margin-right:6px;'></i> Model set to " + escTxt(selEl.value) + ".");
    return;
  }
  if (!key) {
    showToast("<i class='ph-bold ph-warning-circle' style='margin-right:6px;'></i> Paste your API key first.");
    return;
  }
  let p = aiDetectProvider(key);
  try {
    if (!p && keyEl.dataset.manualProvider && AI_PROVIDERS[keyEl.dataset.manualProvider]) p = keyEl.dataset.manualProvider;
  } catch (e) {}
  if (!p) {
    showToast("<i class='ph-bold ph-warning-circle' style='margin-right:6px;'></i> Could not detect the provider from this key.");
    return;
  }
  const model = selEl && selEl.value ? selEl.value : AI_PROVIDERS[p].defaultModel;
  const keep = document.getElementById("aiSetupKeep"); keep && keep.checked === aiSessionKeys() && aiSetSessionKeys(!keep.checked, !0);
  if (!aiSetAll(p, key, model)) {
    showToast("<i class='ph-bold ph-warning-circle' style='margin-right:6px;'></i> Storage is full, so the key could not be saved.", 5000);
    return;
  }
  const checked = aiVerifiedKey === key;
  if (checked) nitroTrack("ai_key_saved", { provider: p });
  if (document.getElementById("aiNoKeyCard")) aiChatClear();
  if (keyEl) {
    keyEl.value = "";
    try {
      delete keyEl.dataset.manualProvider;
    } catch (e) {}
  }
  closeAiSetupModal();
  aiChatUpdateModelLabel();
  showToast(
    checked
      ? "<i class='ph-bold ph-check-circle' style='color:var(--success);margin-right:6px;'></i> Connected to " + AI_PROVIDERS[p].label + "."
      : "<i class='ph-bold ph-info' style='margin-right:6px;'></i> Key saved, but " +
          AI_PROVIDERS[p].label +
          " has not accepted it yet. If chat fails, check the key.",
    checked ? 2500 : 6000,
  );
  aiToggleSidebar(true);
}
function aiSetupClearKey() {
  try {
    const p = aiGetProvider();
    aiDropKey(p);
    localStorage.removeItem("nitro_ai_model_" + p);
  } catch (e) {}
  closeAiSetupModal();
  aiChatUpdateModelLabel();
  showToast("<i class='ph-bold ph-info' style='margin-right:6px;'></i> AI key removed.");
}
function aiChatUpdateModelLabel() {
  const el = document.getElementById("aiChatModelLabel");
  if (el) el.textContent = aiHasKey() ? AI_PROVIDERS[aiGetProvider()].label + " · " + aiGetModel() : "No key added yet";
}
function aiChatClear() {
  aiChatHistory = [];
  const box = document.getElementById("aiChatMessages");
  if (box) box.innerHTML = "";
  aiChatBooted = false;
  aiChatEnsureBoot();
}
function aiCurrentFile() {
  try {
    const ed = aiActiveEditor();
    if (!ed || !ed.getModel) return null;
    let fname = "file";
    try {
      if (typeof activeFiles !== "undefined" && activeFiles) {
        if (typeof htmlMonaco !== "undefined" && ed === htmlMonaco) fname = activeFiles.html || "index.html";
        else if (typeof cssMonaco !== "undefined" && ed === cssMonaco) fname = activeFiles.css || "style.css";
        else if (typeof jsMonaco !== "undefined" && ed === jsMonaco) fname = activeFiles.js || "script.js";
      }
    } catch (e) {}
    return { name: fname, editor: ed, content: ed.getModel().getValue() || "" };
  } catch (e) {
    return null;
  }
}
function aiAllFiles() {
  const out = [];
  try {
    const pairs = [
      ["html", typeof htmlMonaco !== "undefined" ? htmlMonaco : null],
      ["css", typeof cssMonaco !== "undefined" ? cssMonaco : null],
      ["js", typeof jsMonaco !== "undefined" ? jsMonaco : null],
    ];
    pairs.forEach(function (pr) {
      if (!pr[1] || !pr[1].getModel) return;
      let fname = pr[0] === "html" ? "index.html" : pr[0] === "css" ? "style.css" : "script.js";
      try {
        if (typeof activeFiles !== "undefined" && activeFiles) {
          fname = pr[0] === "html" ? activeFiles.html || fname : pr[0] === "css" ? activeFiles.css || fname : activeFiles.js || fname;
        }
      } catch (e) {}
      out.push({ key: pr[0], name: fname, editor: pr[1], content: pr[1].getModel().getValue() || "" });
    });
  } catch (e) {}
  return out;
}
var AI_FILE_LIMIT = 8000;
// characters of each file sent to the model
function aiProjectFiles() {
  // open files first, then the rest of the project
  const open = aiAllFiles().map(function (f) {
    return f.name;
  });
  return open
    .concat(
      Object.keys(vfs).filter(function (n) {
        return open.indexOf(n) < 0;
      }),
    )
    .filter(aiResolveFile);
}
function aiChatContext() {
  // every item carries .excluded so the chips can show it and Send can leave it out
  const ctx = [];
  try {
    const f = aiCurrentFile();
    aiProjectFiles().forEach(function (name) {
      const text = aiReadFile(name) || "";
      if (!text.trim()) return;
      const cut = text.length > AI_FILE_LIMIT;
      ctx.push({
        file: name,
        raw: text,
        label: "File: " + name,
        text: cut
          ? text.slice(0, AI_FILE_LIMIT) +
            "\n[TRUNCATED: first " +
            AI_FILE_LIMIT +
            " of " +
            text.length +
            " characters. You cannot see or edit the rest; say so if it matters.]"
          : text,
      });
    });
    if (f && f.content.trim()) {
      try {
        const sel = f.editor.getSelection && !f.editor.getSelection().isEmpty() ? f.editor.getModel().getValueInRange(f.editor.getSelection()) : "";
        if (sel && sel.trim() && sel.trim() !== f.content.trim()) ctx.push({ label: "Selected code (focus here)", text: sel.slice(0, 4000) });
      } catch (e2) {}
    }
  } catch (e) {}
  try {
    const errs = document.querySelectorAll("#consoleLogs .console-entry.con-err-line");
    if (errs.length) {
      const t = errs[errs.length - 1].textContent.trim().slice(0, 800);
      if (t) ctx.push({ label: "Last console error", text: t });
    }
  } catch (e) {}
  ctx.forEach(function (c) {
    c.excluded = !!aiExcludedCtx[aiExKey(c.label)];
  });
  return ctx;
}
var aiExcludedCtx = {};
/* Every answer is tied to the project and the exact file texts it was asked about. Before anything is applied, both are checked. */
var aiStamp = null,
  aiEditStamp = {},
  aiCodeStamp = {};
function aiMakeStamp(ctx) {
  const texts = {};
  ctx.forEach((c) => c.file && (texts[c.file] = c.raw));
  return { project: currentProjectId, name: currentProject.name, texts };
}
/* "" = safe. Otherwise a plain sentence saying why not. */
function aiStampProblem(stamp, names) {
  if (!stamp) return { text: "" };
  if (stamp.project !== currentProjectId) return { text: "This answer is about the project “" + stamp.name + "”. Open that project to use it.", stop: !0 };
  const changed = names.filter((n) => {
    const k = aiResolveFile(n);
    return k && nitroHas(stamp.texts, k) && stamp.texts[k] !== aiReadFile(k);
  });
  return { text: changed.length ? changed.join(", ") + (changed.length > 1 ? " have" : " has") + " changed since you asked." : "", changed };
}
/* Things that look like passwords or keys are taken out of what is sent. Your files are not changed. */
const AI_SECRETS = /\b(?:sk-[A-Za-z0-9_-]{16,}|gsk_[A-Za-z0-9]{20,}|gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{30,}|AIza[0-9A-Za-z_-]{30,}|AKIA[0-9A-Z]{16}|xox[abprs]-[A-Za-z0-9-]{10,}|glpat-[A-Za-z0-9_-]{18,}|(?:sk|rk|pk)_live_[A-Za-z0-9]{16,}|eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,})\b|-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z ]*PRIVATE KEY-----/g;
function aiRedact(text) {
  let n = 0;
  return { text: text.replace(AI_SECRETS, () => (n++, "[REMOVED: looks like a secret key]")), n };
}
/* Whether another saved provider may answer when the chosen one is busy. */
function aiFallbackOn() {
  return workspacePrefs.aiFallback !== !1;
}
/* Says, before you press Send, who will receive what. */
function aiRenderDisclosure(ctx) {
  const el = document.getElementById("aiDisclosure");
  if (!el) return;
  const p = aiGetProvider(),
    on = ctx.filter((c) => !c.excluded),
    n = on.filter((c) => c.file).length,
    others = aiFallbackOn() ? Object.keys(AI_PROVIDERS).filter((q) => q !== p && aiGetKey(q)) : [];
  el.hidden = !aiHasKey();
  el.textContent =
    "Sends " + (n ? n + " file" + (n > 1 ? "s" : "") + " (" + nitroBytes(on.reduce((a, c) => a + (c.text || "").length, 0)) + ")" : "no files") + " to " + AI_PROVIDERS[p].label +
    (others.length ? ", or " + others.map((q) => AI_PROVIDERS[q].label).join(" or ") + " if it is busy" : "") + ".";
}
function aiChatRenderContext() {
  const el = document.getElementById("aiChatContext");
  if (!el) return;
  const ctx = aiChatContext();
  try {
    const openF = aiCurrentFile();
    if (openF)
      ctx.forEach(function (c) {
        if (c.label === "File: " + openF.name) c.uiLabel = "Viewing: " + openF.name;
      });
  } catch (e) {}
  el.innerHTML = ctx
    .map(function (c) {
      const ex = aiExcludedCtx[aiExKey(c.label)] ? ' style="opacity:.35;text-decoration:line-through;"' : "";
      return (
        '<span class="ai-ctx-chip"' +
        ex +
        ' title="Click to ' +
        (aiExcludedCtx[aiExKey(c.label)] ? "include" : "exclude") +
        ' from next message">' +
        '<span role="button" tabindex="0" onkeydown="nitroKeyClick(event)" onclick="aiToggleCtx(' +
        nitroJsArg(c.label) +
        ')" style="cursor:pointer;">' +
        escTxt(c.uiLabel || c.label) +
        "</span>" +
        '<b aria-hidden="true" onclick="aiToggleCtx(' +
        nitroJsArg(c.label) +
        ')" style="cursor:pointer;margin-left:4px;">' +
        (c.excluded ? "+" : "\u00d7") +
        "</b></span>"
      );
    })
    .join("");
  aiRenderDisclosure(ctx);
}
function aiChatStripHtml(html) {
  try {
    /* A parsed document of its own never loads or runs anything. */
    return (new DOMParser().parseFromString(html, "text/html").body.textContent || "").trim();
  } catch (e) {
    return String(html).replace(/<[^>]+>/g, "");
  }
}
function aiChatAddMsg(role, text, isHtml) {
  aiChatHistory.push({ role: role, content: isHtml ? aiChatStripHtml(text) : text });
  const box = document.getElementById("aiChatMessages");
  if (!box) return;
  const div = document.createElement("div");
  div.className = "ai-msg " + role;
  div.innerHTML = role === "user" ? escTxt(text) : isHtml ? text : aiChatMd(text);
  box.appendChild(div);
  box.scrollTop = box.scrollHeight;
  return div;
}
function aiExtractBlocks(text) {
  const parts = String(text).split(/```/);
  const blocks = [];
  for (let i = 1; i < parts.length; i += 2) {
    const chunk = parts[i] || "";
    const lm = chunk.match(/^([a-zA-Z0-9+#-]+)\n/);
    const code = chunk.replace(/^[a-zA-Z0-9+#-]+\n/, "");
    if (code.trim()) blocks.push({ lang: lm ? lm[1].toLowerCase() : "", code: code });
  }
  return blocks;
}
function aiLangMatchesFile(lang, fname) {
  fname = (fname || "").toLowerCase();
  if (/\.html?$/.test(fname)) return ["html", "xml", "markup"].indexOf(lang) >= 0;
  if (/\.css$/.test(fname)) return lang === "css";
  if (/\.jsx?$/.test(fname)) return ["js", "javascript", "jsx", "ts", "typescript"].indexOf(lang) >= 0;
  return true;
}
function aiAutoApplyEnabled() {
  try {
    return localStorage.getItem("nitro_ai_autoapply") === "1";
  } catch (e) {
    return false;
  }
}
function aiEditCardHtml(editIdx) {
  const edits = aiEditStore[editIdx] || [];
  if (!edits.length) return "";
  const warns = aiEditWarnStore[editIdx] || [];
  const files = {};
  edits.forEach(function (e) {
    files[e.file] = (files[e.file] || 0) + 1;
  });
  const summary = Object.keys(files)
    .map(function (f) {
      return files[f] + " \u00d7 " + f;
    })
    .join(", ");
  const warnHtml = warns.length
    ? '<div class="ai-editcard-warns">' +
      warns
        .map(function (w) {
          return '<div class="ai-editcard-warn"><i class="ph-bold ph-warning"></i> ' + escTxt(w) + "</div>";
        })
        .join("") +
      "</div>"
    : "";
  const applyBtn = warns.length
    ? '<button class="apply" disabled style="opacity:.4;cursor:not-allowed;" title="Resolve the warnings above before applying">Apply</button>'
    : '<button class="apply" onclick="aiApplyEditSet(' + editIdx + ')" title="Apply these edits">Apply</button>';
  return (
    '<div class="ai-editcard"><div class="ai-editcard-head"><i class="ph-bold ph-magic-wand"></i>' +
    "<span><b>" +
    edits.length +
    " surgical edit" +
    (edits.length > 1 ? "s" : "") +
    '</b> <span style="opacity:.65;font-weight:400;">' +
    escTxt(summary) +
    "</span></span>" +
    '<span class="spacer"></span>' +
    '<button onclick="aiDiffOpenEdits(' +
    editIdx +
    ')" title="Preview changes">Diff</button>' +
    applyBtn +
    "</div>" +
    warnHtml +
    '<div class="ai-editcard-list">' +
    edits
      .map(function (e, i) {
        const preview = escTxt(e.replace.split("\n").slice(0, 4).join("\n"));
        return (
          '<div class="ai-editcard-item"><span class="n">' +
          (i + 1) +
          '</span><span class="f">' +
          escTxt(e.file) +
          "</span><code>" +
          preview +
          (e.replace.split("\n").length > 4 ? "\n\u2026" : "") +
          "</code></div>"
        );
      })
      .join("") +
    "</div></div>"
  );
}
function aiChatMd(text) {
  text = String(text);
  // surgical edit blocks -> edit cards
  const edits = aiParseEdits(text);
  let editCardHtml = "";
  aiLastEditIdx = -1;
  if (edits.length) {
    const editIdx = aiRegisterEdits(edits, aiValidateEdits(text, edits));
    aiLastEditIdx = editIdx;
    editCardHtml = aiEditCardHtml(editIdx);
    text = text.replace(/<<<EDIT:[^>]+>>>\s*<<<FIND>>>[\s\S]*?<<<REPLACE>>>[\s\S]*?<<<END>>>/g, "").trim();
  }
  const parts = text.split(/```/);
  let html = editCardHtml;
  for (let i = 0; i < parts.length; i++) {
    if (i % 2 === 1) {
      const chunk = parts[i] || "";
      const lm = chunk.match(/^([a-zA-Z0-9+#-]+)\n/);
      const lang = lm ? lm[1] : "";
      const code = chunk.replace(/^[a-zA-Z0-9+#-]+\n/, "");
      const idx = aiChatRegisterCode(code, lang);
      const langLabel = escTxt(lang || "code");
      const lineCount = code.split("\n").length;
      const isLong = lineCount > 15;
      const showNums = lineCount > 5;
      const lineNums = showNums
        ? '<span class="ln">' +
          Array.from({ length: lineCount }, function (_, i) {
            return i + 1;
          }).join("\n") +
          "</span>"
        : "";
      html +=
        '<div class="ai-codeblock' +
        (isLong ? " collapsed" : "") +
        '"><div class="ai-codeblock-head"><span class="lang">' +
        langLabel +
        "</span>" +
        (isLong ? '<button onclick="aiCodeToggle(this)">Expand</button>' : "") +
        '<span class="spacer"></span>' +
        '<button onclick="aiDiffOpen(' +
        idx +
        ')" title="Review changes side-by-side">Diff</button>' +
        '<button class="apply" onclick="aiChatReplaceFile(' +
        idx +
        ')" title="Replace ' +
        escTxt(aiChatCodeFile[idx] || "the open file").replace(/"/g, "&quot;") +
        ' with this code">Apply</button>' +
        '<button onclick="aiChatInsertCode(' +
        idx +
        ')" title="Insert at cursor">Insert</button>' +
        '<button onclick="aiChatCopyCode(' +
        idx +
        ', this)" title="Copy">Copy</button></div>' +
        '<div class="ai-codeblock-body"><pre>' +
        lineNums +
        "<code>" +
        escTxt(code) +
        "</code></pre></div></div>";
    } else {
      const t = parts[i].trim();
      if (t) html += "<p>" + escTxt(t).replace(/\n/g, "<br>") + "</p>";
    }
  }
  return html;
}
var aiChatCodeStore = [];
var aiChatCodeFile = [];
var aiCheckpoints = [];
function aiCheckpoint(label, names) {
  try {
    const snap = {};
    (
      names ||
      aiAllFiles().map(function (f) {
        return f.name;
      })
    ).forEach(function (n) {
      const k = aiResolveFile(n),
        v = k ? aiReadFile(k) : null;
      if (v !== null) snap[k] = v;
    });
    if (!Object.keys(snap).length) return -1;
    aiCheckpoints.push({ project: currentProjectId, files: snap, time: Date.now(), label: label || "AI edit" });
    return aiCheckpoints.length - 1; // index is stored in chat links, so entries are never shifted
  } catch (e) {
    return -1;
  }
}
function aiResolveFile(fname) {
  // exact project file (case-insensitive) or null — never a guess
  const f = String(fname || "")
    .toLowerCase()
    .trim()
    .replace(/^\.?\//, "");
  return (
    Object.keys(vfs).find(function (k) {
      return k.toLowerCase() === f;
    }) || null
  );
}
function aiEditorForFile(fname) {
  const k = aiResolveFile(fname), pane = k && nitroPane(k);
  return k && activeFiles[pane] === k ? nitroPaneEditor(pane) || null : null; // null = in the project but not open in a pane
}
function aiReadFile(fname) {
  const k = aiResolveFile(fname), ed = k && aiEditorForFile(k);
  return !k ? null : ed && ed._nitroFile === k ? ed.getValue() : vfs[k];
}
function aiWriteFile(fname, text, source) {
  const k = aiResolveFile(fname);
  return !!k && nitroWriteFile(k, text, source);
}
function aiRestoreCheckpoint(idx) {
  const cp = aiCheckpoints[idx];
  if (!cp || !cp.files) return;
  if (cp.project !== currentProjectId) return nitroWarn("That checkpoint belongs to another project. Open it first.", 5e3);
  try {
    let restored = 0;
    const gone = [];
    Object.keys(cp.files).forEach(function (n) {
      if (aiWriteFile(n, cp.files[n], "ai-restore")) restored++;
      else gone.push(n);
    });
    showToast(
      "<i class='ph-bold ph-check-circle' style='color:var(--success);margin-right:6px;'></i> Restored " +
        restored +
        " file" +
        (restored === 1 ? "" : "s") +
        (gone.length ? " (no longer in the project: " + escTxt(gone.join(", ")) + ")" : "") +
        ".",
    );
  } catch (e) {
    showToast("<i class='ph-bold ph-warning-circle' style='margin-right:6px;'></i> Could not restore.");
  }
}
function aiChatRegisterCode(code, lang) {
  // The code's language decides the target file; only unlabelled code falls back to the open file.
  aiChatCodeStore.push(code);
  aiCodeStamp[aiChatCodeStore.length - 1] = aiStamp;
  lang = String(lang || "").toLowerCase();
  let fname = "";
  try {
    if (["html", "xml", "markup"].indexOf(lang) >= 0) fname = activeFiles.html;
    else if (lang === "css") fname = activeFiles.css;
    else if (["js", "javascript", "jsx", "ts", "typescript"].indexOf(lang) >= 0) fname = activeFiles.js;
    else {
      const f = aiCurrentFile();
      if (f) fname = f.name;
    }
  } catch (e) {}
  aiChatCodeFile.push(fname);
  return aiChatCodeStore.length - 1;
}
function aiChatInsertCode(idx) {
  const code = aiChatCodeStore[idx];
  if (!code) return;
  const ed = aiActiveEditor();
  if (!ed) {
    showToast("<i class='ph-bold ph-warning-circle' style='margin-right:6px;'></i> No editor available.");
    return;
  }
  try {
    ed.executeEdits("ai-chat", [{ range: ed.getSelection(), text: code }]);
    ed.focus();
    showToast("<i class='ph-bold ph-check-circle' style='color:var(--success);margin-right:6px;'></i> Code inserted.");
  } catch (e) {
    showToast("<i class='ph-bold ph-warning-circle' style='margin-right:6px;'></i> Could not insert.");
  }
}
function aiChatReplaceFile(idx) {
  const code = aiChatCodeStore[idx];
  const fname = aiChatCodeFile[idx];
  if (!code) return;
  if (!aiResolveFile(fname)) {
    showToast("<i class='ph-bold ph-warning-circle' style='margin-right:6px;'></i> That file is no longer in this project.");
    return;
  }
  const stale = aiStampProblem(aiCodeStamp[idx], [fname]);
  if (stale.stop) return nitroWarn(escTxt(stale.text), 5e3);
  if (!confirm((stale.text ? stale.text + " Replacing it will drop what was typed in the meantime.\n\n" : "") + "Replace the entire content of " + fname + " with this code?\nYou can undo with Ctrl+Z while the file is open.")) return;
  try {
    aiCheckpoint("manual apply", [fname]);
    aiWriteFile(fname, code, "ai-chat-replace");
    showToast("<i class='ph-bold ph-check-circle' style='color:var(--success);margin-right:6px;'></i> " + escTxt(fname) + " updated.");
  } catch (e) {
    showToast("<i class='ph-bold ph-warning-circle' style='margin-right:6px;'></i> Could not replace file.");
  }
}
function aiChatCopyCode(idx, btn) {
  const code = aiChatCodeStore[idx] || "";
  const done = function () {
    if (btn) {
      const o = btn.textContent;
      btn.textContent = "Copied!";
      setTimeout(function () {
        btn.textContent = o;
      }, 1200);
    }
  };
  if (navigator.clipboard && navigator.clipboard.writeText)
    navigator.clipboard
      .writeText(code)
      .then(done)
      .catch(function () {});
}
function aiChatKeydown(e) {
  if (e.key === "Enter" && !e.shiftKey) {
    e.preventDefault();
    aiChatSend();
  }
}
function aiChatAutoresize() {
  const t = document.getElementById("aiChatInput");
  if (t) {
    t.style.height = "auto";
    t.style.height = Math.min(t.scrollHeight, 120) + "px";
  }
}
// ---- AI request lifecycle: timeout + in-flight guard + user cancellation ----
var aiSending = false;
// authoritative in-flight guard: one AI generation at a time
var aiAbortCtrl = null;
// AbortController for the in-flight AI request
var aiAbortReason = null;
// 'timeout' | 'user' | null — set just before aborting
var aiAbortTimer = null;
// timeout handle for the in-flight request
var AI_REQUEST_TIMEOUT_MS = 60000;
function aiChatSendOrStop() {
  if (aiSending) {
    aiChatStop();
    return;
  }
  aiChatSend();
}
function aiChatStop() {
  if (!aiSending || !aiAbortCtrl) return;
  aiAbortReason = "user";
  try {
    aiAbortCtrl.abort();
  } catch (e) {}
}
function aiSetSendState(sending) {
  const btn = document.querySelector(".ai-chat-send");
  if (!btn) return;
  if (sending) {
    if (!btn.dataset.origHtml) btn.dataset.origHtml = btn.innerHTML;
    btn.innerHTML = '<i class="ph-bold ph-x"></i>';
    btn.setAttribute("aria-label", "Stop");
    btn.title = "Stop generation";
    btn.classList.add("ai-stop-mode");
    btn.disabled = false;
  } else {
    if (btn.dataset.origHtml) btn.innerHTML = btn.dataset.origHtml;
    btn.setAttribute("aria-label", "Send");
    btn.title = "";
    btn.classList.remove("ai-stop-mode");
    btn.disabled = false;
  }
}
async function aiChatSend(prefill) {
  if (!aiHasKey()) {
    openAiSetupModal();
    return;
  }
  const input = document.getElementById("aiChatInput");
  const text = typeof prefill === "string" ? prefill : input ? input.value.trim() : "";
  if (!text) return;
  if (aiSending) return; // double-send guard: ignore while a generation is in flight
  aiSending = true;
  let typing = null;
  try {
    aiAbortReason = null;
    aiAbortCtrl = new AbortController();
    aiAbortTimer = setTimeout(function () {
      aiAbortReason = "timeout";
      try {
        if (aiAbortCtrl) aiAbortCtrl.abort();
      } catch (e2) {}
    }, AI_REQUEST_TIMEOUT_MS);
    aiToggleSidebar(true);
    aiLastUserText = text;
    aiChatAddMsg("user", text);
    if (input && typeof prefill !== "string") {
      input.value = "";
      aiChatAutoresize();
    }
    aiChatRenderContext();
    typing = document.createElement("div");
    typing.className = "ai-msg assistant";
    typing.innerHTML = '<div class="ai-typing"><span></span><span></span><span></span></div>';
    const box = document.getElementById("aiChatMessages");
    if (box) {
      box.appendChild(typing);
      box.scrollTop = box.scrollHeight;
    }
    aiSetSendState(true); // Send becomes Stop while generating
    const ctx = aiChatContext().filter(function (c) {
      return !c.excluded;
    });
    const hidden = Object.keys(vfs).filter((n) => aiExcludedCtx[aiExKey("File: " + n)]);
    const fileList = Object.keys(vfs).filter((n) => !hidden.includes(n)).join(", ") || "(none shared)";
    const stamp = aiMakeStamp(ctx);
    let secrets = 0;
    let ctxText = "";
    for (const c of ctx) {
      if (c.text) {
        const clean = aiRedact(c.text);
        secrets += clean.n;
        ctxText += "\n\n[" + c.label + "]\n" + clean.text;
      }
      else ctxText += "\n\n[" + c.label + "]";
    }
    const system =
      "You are an AI pair-programmer inside NitroIDE, a browser IDE. The project has these files: " +
      fileList +
      ". " + (nitroIsSite() ? "It is a real website: each page links its own CSS and JavaScript by relative path, folders matter, and ES modules (import/export between project files) work. npm packages are not installed." : "All .css files are joined, and all .js files run as one plain script (no import/export).") + " The files attached as context are the ones you can see. No file is marked as primary — you decide purely from the task. Rules: " +
      "1. NEVER ask the user to paste code or describe their project. Use the attached files. " +
      "2. If their message is vague (hi, hello, help), say in one line what their code does, then suggest 2-3 specific things you could do with it. " +
      "3. CHOOSE THE FILE FROM THE TASK YOURSELF \u2014 never default to any file. Read the request, decide which file it belongs to, edit exactly that one: colors, layout, fonts, spacing, responsive design \u2192 style.css ONLY. Page structure, elements, text content \u2192 index.html ONLY. Click handlers, logic, bugs in behavior \u2192 script.js ONLY. If a task spans files (e.g. add a button + style it), output edit blocks for EACH file. " +
      "4. When editing code, work SURGICALLY like a senior dev: change ONLY what is needed, in the right place. NEVER rewrite the whole file. Output each change as an edit block: <<<EDIT:filename>>> then <<<FIND>>> then exact lines copied from the attached file (enough to be unique) then <<<REPLACE>>> then the new code then <<<END>>>. Use one block per change; multiple blocks allowed. FIND must match the file EXACTLY or the edit fails. " +
      "5. Only output a full triple-backtick file when creating a brand-new file from scratch. " +
      "6. COMPLETENESS CHECK: before finishing, re-read the user's request and verify you output edit blocks for EVERY file the task touches. If the task needs HTML+CSS+JS changes, all three files must have blocks \u2014 never silently skip a file. " +
      "7. After the edit blocks, write one short line saying what changed. Keep every reply short. No markdown headings." +
      " NEVER create new files or documentation unless explicitly asked \u2014 only edit files that already exist. " +
      "8. EDGE CASES \u2014 handle every one: " +
      "(a) If a file is EMPTY and the task needs content in it, output a full triple-backtick file for it (the only exception to surgical edits). " +
      "(b) If a FIND target could appear in several places, include more surrounding lines until it is unique \u2014 never emit a FIND that matches twice. " +
      "(c) Always close every <<<END>>>. Unclosed blocks are discarded. " +
      "(d) Only these files exist: " +
      fileList +
      " \u2014 never invent other filenames. " +
      "(e) If the task is impossible with the code you see, say why in one line instead of guessing. " +
      "(f) If file chips were removed and you cannot see the code, say so in one line \u2014 never invent code you cannot see. " +
      "(g) Match the file's existing style (quotes, indentation, naming) \u2014 do not reformat untouched lines. " +
      "(h) If your response is getting long, finish the current edit block cleanly before stopping \u2014 never cut off mid-block. ";
    if (secrets) nitroWarn(secrets + " value" + (secrets > 1 ? "s" : "") + " that look" + (secrets > 1 ? "" : "s") + " like a secret key " + (secrets > 1 ? "were" : "was") + " not sent.", 5e3);
    const messages = [{ role: "system", content: system }];
    const hist = aiChatHistory.slice(0, -1).slice(-8);
    for (const m of hist) messages.push({ role: m.role, content: m.content });
    messages.push({ role: "user", content: text + (ctxText ? "\n\nContext:" + ctxText : "") });
    const out = await aiChatWithFallback(messages, aiAbortCtrl.signal);
    if (typing.parentNode) typing.parentNode.removeChild(typing);
    typing = null;
    if (out.fallback) {
      try {
        showToast(
          "<i class='ph-bold ph-info' style='margin-right:6px;'></i> " +
            escTxt(AI_PROVIDERS[out.fallback].label) +
            " was rate-limited — answered with " +
            escTxt(AI_PROVIDERS[out.provider].label) +
            ".",
        );
      } catch (e) {}
    }
    aiStamp = stamp;
    aiChatAddMsg("assistant", out.text);
    aiChatMaybeAutoApply(out.text);
    aiStamp = null;
  } catch (e) {
    if (typing && typing.parentNode) typing.parentNode.removeChild(typing);
    const m = String((e && e.message) || e);
    if (m === "ABORTED") {
      // timeout vs user cancellation: never show a raw AbortError, never fall back
      showToast(
        aiAbortReason === "timeout"
          ? "<i class='ph-bold ph-warning-circle' style='margin-right:6px;'></i> The AI request timed out after " +
              AI_REQUEST_TIMEOUT_MS / 1000 +
              " seconds. Please try again."
          : "<i class='ph-bold ph-info' style='margin-right:6px;'></i> Generation stopped.",
      );
    } else {
      aiChatAddMsg("assistant", "Sorry — " + aiFriendlyError(e));
    }
  } finally {
    if (aiAbortTimer) {
      clearTimeout(aiAbortTimer);
      aiAbortTimer = null;
    }
    aiAbortCtrl = null;
    aiAbortReason = null;
    aiSending = false;
    aiSetSendState(false); // Stop becomes Send again
  }
}
async function aiChatWithHistory(messages, providerOverride, signal) {
  const p = providerOverride || aiGetProvider();
  const key = aiGetKey(p);
  const model = aiGetModel(p);
  if (!key) throw new Error("NO_KEY");
  if (p === "gemini") {
    const sysMsg = messages.find(function (m) {
      return m.role === "system";
    });
    const rest = messages.filter(function (m) {
      return m.role !== "system";
    });
    while (rest.length && rest[0].role !== "user") rest.shift();
    if (!rest.length) throw new Error("EMPTY");
    const contents = rest.map(function (m) {
      return { role: m.role === "assistant" ? "model" : "user", parts: [{ text: m.content }] };
    });
    const url =
      "https://generativelanguage.googleapis.com/v1beta/models/" + encodeURIComponent(model) + ":generateContent";
    let res;
    try {
      res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": key },
        signal: signal,
        body: JSON.stringify({
          system_instruction: { parts: [{ text: sysMsg ? sysMsg.content : "" }] },
          contents: contents,
          generationConfig: { temperature: 0.3, maxOutputTokens: 8192 },
        }),
      });
    } catch (e) {
      if (e && e.name === "AbortError") throw new Error("ABORTED");
      throw new Error("NETWORK");
    }
    if (!res.ok) throw new Error("HTTP_" + res.status);
    const data = await res.json();
    const t =
      data &&
      data.candidates &&
      data.candidates[0] &&
      data.candidates[0].content &&
      data.candidates[0].content.parts &&
      data.candidates[0].content.parts[0] &&
      data.candidates[0].content.parts[0].text;
    if (!t) throw new Error("EMPTY");
    return t;
  }
  const baseUrl = (AI_PROVIDERS[p] && AI_PROVIDERS[p].baseUrl) || "https://openrouter.ai/api/v1";
  const url = baseUrl + "/chat/completions";
  const headers = { Authorization: "Bearer " + key, "Content-Type": "application/json" };
  if (p === "openrouter") {
    headers["HTTP-Referer"] = "https://nitroide.com";
    headers["X-OpenRouter-Title"] = "NitroIDE";
  }
  let res;
  try {
    res = await fetch(url, {
      method: "POST",
      headers: headers,
      signal: signal,
      body: JSON.stringify(
        p === "openai"
          ? Object.assign({ model: model, messages: messages, max_completion_tokens: 8192 }, /^(o\d|gpt-5)/.test(model) ? {} : { temperature: 0.3 })
          : { model: model, messages: messages, temperature: 0.3, max_tokens: 8192 },
      ),
    });
  } catch (e) {
    if (e && e.name === "AbortError") throw new Error("ABORTED");
    throw new Error("NETWORK");
  }
  if (!res.ok) throw new Error("HTTP_" + res.status);
  const data = await res.json();
  const t = data && data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content;
  if (!t) throw new Error("EMPTY");
  return t;
}
var aiLastUserText = "";
async function aiChatWithFallback(messages, signal) {
  // Try the selected provider first, then any other provider with a saved key.
  // Falls through on rate limits / server errors / network issues only.
  // ABORTED (user cancel or timeout) is never a fallback trigger — it is terminal.
  const order = [aiGetProvider()];
  try {
    aiFallbackOn() &&
      Object.keys(AI_PROVIDERS).forEach(function (p) {
        if (order.indexOf(p) === -1 && aiGetKey(p)) order.push(p);
      });
  } catch (e) {}
  let lastErr = null,
    usedFallback = null;
  for (let i = 0; i < order.length; i++) {
    try {
      const out = await aiChatWithHistory(messages, order[i], signal);
      return { text: out, provider: order[i], fallback: usedFallback };
    } catch (e) {
      const m = String((e && e.message) || e);
      if (m === "ABORTED") throw e;
      if (/^HTTP_429$|^HTTP_5\d\d$|^NETWORK$/.test(m)) {
        lastErr = e;
        usedFallback = order[i];
        continue;
      }
      throw e;
    }
  }
  const err = lastErr || new Error("HTTP_429");
  err.aiAllLimited = order.length > 1;
  throw err;
}
function aiEditIntent(text) {
  return /\b(fix|change|update|modify|replace|add|create|make|build|write|implement|refactor|remove|delete|improve|correct|adjust|set|turn into|convert)\b/i.test(
    text || "",
  );
}
function aiChatMaybeAutoApply(text) {
  if (aiStampProblem(aiStamp, Object.keys(aiStamp ? aiStamp.texts : {}).filter((n) => text.includes(n))).text) return; // changed while the AI was thinking: a person decides
  if (!aiAutoApplyEnabled()) return;
  if (!aiEditIntent(aiLastUserText)) return;
  // surgical edits auto-apply first (smarter path)
  const edits = aiParseEdits(text);
  if (edits.length) {
    const warns = aiValidateEdits(text, edits);
    // reuse the card's registration when this is the just-rendered response (avoids double registration)
    const editIdx = typeof aiLastEditIdx !== "undefined" && aiLastEditIdx >= 0 ? aiLastEditIdx : aiRegisterEdits(edits, warns);
    const previews = aiPreviewEdits(editIdx);
    if (warns.length) return; // never auto-apply suspicious output — user reviews via card
    if (
      previews &&
      previews.length &&
      previews.every(function (p) {
        return p.failCount === 0;
      })
    ) {
      try {
        const cpIdx = aiCheckpoint(
          "auto-apply edits",
          previews.map(function (p) {
            return p.file;
          }),
        );
        const names = [];
        let totalOk = 0;
        previews.forEach(function (prev) {
          if (!aiWriteFile(prev.file, prev.modified, "ai-chat-auto")) return; // never guess the target
          names.push(prev.file);
          totalOk += prev.okCount;
        });
        if (names.length) {
          aiChatAddMsg(
            "assistant",
            '<span class="ai-badge">\u2726 Checkpoint</span><p>Applied ' +
              totalOk +
              " surgical edit" +
              (totalOk > 1 ? "s" : "") +
              " to <b>" +
              escTxt(names.join(", ")) +
              "</b>." +
              (cpIdx >= 0
                ? ' <a href="#" onclick="aiRestoreCheckpoint(' + cpIdx + ');return false;" style="color:var(--brand);">Restore previous</a>'
                : "") +
              "</p>",
            true,
          );
          return;
        }
      } catch (e) {}
    }
    return; // edits present but some failed to match -> let user review manually
  }
  const fenceCount = (String(text).match(/```/g) || []).length;
  if (fenceCount % 2 !== 0) return;
  const blocks = aiExtractBlocks(text);
  if (!blocks.length) return;
  let big = blocks[0];
  for (const b of blocks) if (b.code.length > big.code.length) big = b;
  if (big.code.split("\n").length < 10 && big.code.length < 400) return;
  // A fenced block may be a snippet, so it only fills an EMPTY file by itself.
  // Replacing existing code always goes through the card's Diff / Apply buttons.
  const kind = { html: "html", xml: "html", markup: "html", css: "css", js: "js", javascript: "js", jsx: "js", ts: "js", typescript: "js" }[big.lang];
  const fname = kind && activeFiles[kind];
  if (!fname || (aiReadFile(fname) || "").trim()) return;
  try {
    const cpIdx = aiCheckpoint("auto-apply", [fname]);
    aiWriteFile(fname, big.code, "ai-chat-auto");
    aiChatAddMsg(
      "assistant",
      '<span class="ai-badge">\u2726 Checkpoint</span><p>Applied to <b>' +
        escTxt(fname) +
        "</b>." +
        (cpIdx >= 0
          ? ' <a href="#" onclick="aiRestoreCheckpoint(' + cpIdx + ');return false;" style="color:var(--brand);">Restore previous</a>'
          : "") +
        "</p>",
      true,
    );
  } catch (e) {}
}
function aiToggleAutoApply() {
  let on = true;
  try {
    on = !aiAutoApplyEnabled();
    localStorage.setItem("nitro_ai_autoapply", on ? "1" : "0");
  } catch (e) {}
  aiChatUpdateAutoBtn();
}
function aiChatUpdateAutoBtn() {
  const b = document.getElementById("aiAutoApplyBtn");
  if (!b) return;
  const on = aiAutoApplyEnabled();
  b.classList.toggle("on", on);
  b.style.opacity = on ? "1" : ".55";
  b.title = on ? "Auto-apply AI code: ON (click to disable)" : "Auto-apply AI code: OFF (click to enable)";
}
var aiDiffEditor = null;
var aiDiffIdx = -1;
var aiDiffModels = [];
// monaco text models owned by the diff modal — disposed on close/switch
function aiDiffDisposeModels() {
  try {
    aiDiffModels.forEach(function (m) {
      try {
        if (m && m.dispose) m.dispose();
      } catch (e) {}
    });
  } catch (e) {}
  aiDiffModels = [];
}
function aiDiffLang(fname) {
  fname = (fname || "").toLowerCase();
  if (/\.html?$/.test(fname)) return "html";
  if (/\.css$/.test(fname)) return "css";
  return "javascript";
}
function aiDiffOpen(codeIdx) {
  const code = aiChatCodeStore[codeIdx];
  const fname = aiChatCodeFile[codeIdx] || "file";
  if (!code) return;
  aiDiffIdx = codeIdx;
  const original = aiReadFile(fname) || "";
  const m = document.getElementById("aiDiffModal");
  if (m) m.classList.add("active");
  const fl = document.getElementById("aiDiffFile");
  if (fl) fl.textContent = fname;
  setTimeout(function () {
    try {
      const el = document.getElementById("aiDiffEditor");
      if (!el) return;
      if (aiDiffEditor) {
        aiDiffEditor.dispose();
        aiDiffEditor = null;
      }
      aiDiffDisposeModels();
      const lang = aiDiffLang(fname);
      const origModel = monaco.editor.createModel(
        original,
        lang,
        monaco.Uri.parse("inmemory://model/ai-diff-orig-" + String(fname).replace(/[^a-zA-Z0-9._-]/g, "_")),
      );
      const modModel = monaco.editor.createModel(
        code,
        lang,
        monaco.Uri.parse("inmemory://model/ai-diff-mod-" + String(fname).replace(/[^a-zA-Z0-9._-]/g, "_")),
      );
      aiDiffModels.push(origModel, modModel);
      aiDiffEditor = monaco.editor.createDiffEditor(el, {
        ariaLabel: "AI suggested changes diff editor",
        theme: document.documentElement.classList.contains("light-mode") ? "vs" : "vs-dark",
        renderSideBySide: window.innerWidth > 700,
        readOnly: true,
        automaticLayout: true,
        scrollBeyondLastLine: false,
        minimap: { enabled: false },
      });
      aiDiffEditor.setModel({ original: origModel, modified: modModel });
      // stats
      const st = document.getElementById("aiDiffStats");
      if (st) {
        const a = original.split("\n").length,
          b = code.split("\n").length;
        st.textContent = a + " \u2192 " + b + " lines. " + aiStampProblem(aiCodeStamp[codeIdx], [fname]).text;
      }
    } catch (e) {
      showToast("<i class='ph-bold ph-warning-circle' style='margin-right:6px;'></i> Could not open diff view.");
      aiDiffClose();
    }
  }, 80);
}
var aiDiffEditIdx = -1;
var aiDiffPreviews = [];
var aiDiffFileIdx = 0;
function aiDiffRenderFile(i) {
  const prev = aiDiffPreviews[i];
  if (!prev) return;
  aiDiffFileIdx = i;
  const fl = document.getElementById("aiDiffFile");
  if (fl) fl.textContent = prev.file + " (" + prev.okCount + "/" + prev.total + " edits match)";
  const tabs = document.getElementById("aiDiffTabs");
  if (tabs) {
    tabs.innerHTML = aiDiffPreviews
      .map(function (p, j) {
        return (
          '<span class="ai-diff-tab"><input type="checkbox" ' + (p.skip ? "" : "checked") + ' aria-label="Apply changes to ' + escTxt(p.file) + '" onchange="aiDiffPreviews[' + j + '].skip=!this.checked"><button class="' +
          (j === i ? "on" : "") + '" onclick="aiDiffRenderFile(' + j + ')">' + escTxt(p.file) + "</button></span>"
        );
      })
      .join("");
    tabs.style.display = aiDiffPreviews.length > 1 ? "flex" : "none";
  }
  try {
    const el = document.getElementById("aiDiffEditor");
    if (!el) return;
    if (aiDiffEditor) {
      aiDiffEditor.dispose();
      aiDiffEditor = null;
    }
    aiDiffDisposeModels();
    const lang = aiDiffLang(prev.file);
    const origModel = monaco.editor.createModel(
      prev.original,
      lang,
      monaco.Uri.parse("inmemory://model/ai-diff-orig-" + String(prev.file).replace(/[^a-zA-Z0-9._-]/g, "_")),
    );
    const modModel = monaco.editor.createModel(
      prev.modified,
      lang,
      monaco.Uri.parse("inmemory://model/ai-diff-mod-" + String(prev.file).replace(/[^a-zA-Z0-9._-]/g, "_")),
    );
    aiDiffModels.push(origModel, modModel);
    aiDiffEditor = monaco.editor.createDiffEditor(el, {
      ariaLabel: "AI suggested changes diff editor",
      theme: document.documentElement.classList.contains("light-mode") ? "vs" : "vs-dark",
      renderSideBySide: window.innerWidth > 700,
      readOnly: true,
      automaticLayout: true,
      scrollBeyondLastLine: false,
      minimap: { enabled: false },
    });
    aiDiffEditor.setModel({ original: origModel, modified: modModel });
    const st = document.getElementById("aiDiffStats");
    if (st)
      st.textContent =
        prev.okCount + " of " + prev.total + " edits found their target" + (prev.failCount ? " (" + prev.failCount + " not found)" : "") + ". " + aiStampProblem(aiEditStamp[aiDiffEditIdx], [prev.file]).text;
  } catch (e) {}
}
function aiDiffOpenEdits(editIdx) {
  const previews = aiPreviewEdits(editIdx);
  if (!previews || !previews.length) return;
  aiDiffPreviews = previews;
  aiDiffEditIdx = editIdx;
  aiDiffIdx = -1;
  const m = document.getElementById("aiDiffModal");
  if (m) m.classList.add("active");
  setTimeout(function () {
    aiDiffRenderFile(0);
  }, 80);
}
function aiDiffClose() {
  const m = document.getElementById("aiDiffModal");
  if (m) m.classList.remove("active");
  try {
    if (aiDiffEditor) {
      aiDiffEditor.dispose();
      aiDiffEditor = null;
    }
  } catch (e) {}
  aiDiffDisposeModels();
  aiDiffIdx = -1;
  aiDiffEditIdx = -1;
  aiDiffPreviews = [];
  aiDiffFileIdx = 0;
}
function aiDiffApply() {
  if (aiDiffEditIdx >= 0) {
    const e = aiDiffEditIdx,
      skip = aiDiffPreviews.filter((p) => p.skip).map((p) => p.file);
    if (skip.length === aiDiffPreviews.length) return nitroWarn("No file is ticked, so there is nothing to apply.", 4e3);
    aiDiffClose();
    aiApplyEditSet(e, skip);
    return;
  }
  const idx = aiDiffIdx;
  if (idx < 0) return;
  const code = aiChatCodeStore[idx];
  const fname = aiChatCodeFile[idx] || "file";
  const stale = aiStampProblem(aiCodeStamp[idx], [fname]);
  if (stale.stop) return (aiDiffClose(), nitroWarn(escTxt(stale.text), 5e3));
  if (stale.text && !confirm(stale.text + " Applying replaces the whole file, including what was typed in the meantime. Continue?")) return;
  const cpIdx = aiCheckpoint("diff apply", [fname]);
  if (!aiWriteFile(fname, code, "ai-diff-apply")) {
    aiDiffClose();
    showToast("<i class='ph-bold ph-warning-circle' style='margin-right:6px;'></i> That file is no longer in this project.");
    return;
  }
  aiDiffClose();
  aiChatAddMsg(
    "assistant",
    '<span class="ai-badge">\u2726 Checkpoint</span><p>Applied to <b>' +
      escTxt(fname) +
      "</b>." +
      (cpIdx >= 0 ? ' <a href="#" onclick="aiRestoreCheckpoint(' + cpIdx + ');return false;" style="color:var(--brand);">Restore previous</a>' : "") +
      "</p>",
    true,
  );
}
try {
  document.addEventListener("click", function (e) {
    if (e.target && e.target.id === "aiDiffModal") aiDiffClose();
  });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape") {
      const m = document.getElementById("aiDiffModal");
      if (m && m.classList.contains("active")) aiDiffClose();
    }
  });
} catch (e) {}
var aiEditStore = [];
var aiEditWarnStore = {};
var aiLastEditIdx = -1;
// index registered by the most recent aiChatMd render (reused by auto-apply)
function aiParseEdits(text) {
  const edits = [];
  const re = /<<<EDIT:([^>]+)>>>\s*<<<FIND>>>([\s\S]*?)<<<REPLACE>>>([\s\S]*?)<<<END>>>/g;
  let m;
  while ((m = re.exec(text)) !== null) {
    edits.push({ file: m[1].trim(), find: m[2].replace(/^\n+|\n+$/g, ""), replace: m[3].replace(/^\n+|\n+$/g, "") });
  }
  return edits;
}
function aiValidateEdits(text, edits) {
  // returns array of warning strings for malformed/conflicting AI output
  const warns = [];
  try {
    const opens = (text.match(/<<<EDIT:/g) || []).length;
    const closes = (text.match(/<<<END>>>/g) || []).length;
    if (opens > closes) warns.push(opens - closes + " edit block" + (opens - closes > 1 ? "s were" : " was") + " left unclosed and discarded");
    edits.forEach(function (e) {
      if (!aiResolveFile(e.file)) warns.push('unknown file "' + e.file + '" — this project has ' + Object.keys(vfs).join(", "));
      if (!e.find.trim()) warns.push("empty FIND target in " + e.file + " — skipped");
    });
    // conflicting: same file, identical FIND appearing twice
    const seen = {};
    edits.forEach(function (e) {
      const k = e.file.toLowerCase() + "::" + e.find;
      if (seen[k]) warns.push("duplicate edit targeting the same code in " + e.file);
      seen[k] = 1;
    });
  } catch (e) {}
  return warns;
}
function aiRegisterEdits(edits, warns) {
  const idx = aiEditStore.length;
  aiEditStore.push(edits);
  aiEditStamp[idx] = aiStamp;
  aiEditWarnStore[idx] = warns || [];
  return idx;
}
function aiCountOccurrences(haystack, needle) {
  if (!needle) return 0;
  let count = 0,
    pos = 0;
  while ((pos = haystack.indexOf(needle, pos)) !== -1) {
    count++;
    pos += needle.length || 1;
  }
  return count;
}
function aiApplyEditsToContent(content, edits) {
  // returns {content, applied:[bool], failedIdx:[n], failReason:{i:reason}}
  // Robust-Apply guard: exact match must be UNIQUE (refuse on 0 or 2+); fuzzy must have a single clear candidate
  let out = content;
  const applied = [],
    failedIdx = [],
    failReason = {};
  const normLine = function (l) {
    return l.replace(/\s+$/, "");
  };
  edits.forEach(function (e, i) {
    let done = false;
    const exactCount = aiCountOccurrences(out, e.find);
    if (exactCount === 1) {
      out = out.replace(e.find, function () {
        return e.replace;
      });
      done = true;
    } else if (exactCount > 1) {
      failReason[i] = "ambiguous (" + exactCount + " matches)";
    } else {
      // fuzzy: find all candidate start lines (trailing-whitespace-insensitive)
      const before = out.split("\n");
      const findLines = e.find.split("\n");
      const candidates = [];
      for (let li = 0; li + findLines.length <= before.length; li++) {
        let ok = true;
        for (let k = 0; k < findLines.length; k++) {
          if (normLine(before[li + k]) !== normLine(findLines[k])) {
            ok = false;
            break;
          }
        }
        if (ok) candidates.push(li);
      }
      if (candidates.length === 1) {
        before.splice(candidates[0], findLines.length, e.replace);
        out = before.join("\n");
        done = true;
      } else if (candidates.length > 1) {
        failReason[i] = "ambiguous (" + candidates.length + " matches)";
      } else {
        failReason[i] = "target not found";
      }
    }
    applied.push(done);
    if (!done) {
      failedIdx.push(i);
      if (!failReason[i]) failReason[i] = "target not found";
    }
  });
  return { content: out, applied: applied, failedIdx: failedIdx, failReason: failReason };
}
function aiPreviewEdits(editIdx) {
  // compute resulting file contents without applying; returns array of per-file {file, original, modified, okCount, failCount, total}
  const edits = aiEditStore[editIdx] || [];
  if (!edits.length) return null;
  const byFile = {};
  edits.forEach(function (e) {
    (byFile[e.file] = byFile[e.file] || []).push(e);
  });
  return Object.keys(byFile).map(function (fname) {
    const f = byFile[fname];
    const original = aiReadFile(fname) || "";
    const res = aiApplyEditsToContent(original, f);
    return {
      file: fname,
      original: original,
      modified: res.content,
      okCount: res.applied.filter(Boolean).length,
      failCount: res.failedIdx.length,
      total: f.length,
    };
  });
}
function aiApplyEditSet(editIdx, skip) {
  const edits = (aiEditStore[editIdx] || []).filter((e) => !skip || skip.indexOf(e.file) < 0);
  if (!edits.length) return;
  const stale = aiStampProblem(aiEditStamp[editIdx], edits.map((e) => e.file));
  if (stale.stop) return nitroWarn(escTxt(stale.text), 5e3);
  const warns = aiEditWarnStore[editIdx] || [];
  if (warns.length) {
    // same rule as auto-apply: never apply warned output — user must review/regenerate first
    aiChatAddMsg(
      "assistant",
      '<div class="ai-statuscard warn">' +
        '<div class="ai-statuscard-head"><i class="ph-bold ph-warning-circle"></i><b>Apply refused</b></div>' +
        '<div class="ai-statuscard-row"><span>' +
        escTxt(warns[0]) +
        (warns.length > 1 ? " (+" + (warns.length - 1) + " more)" : "") +
        " \u2014 resolve the warnings or ask the AI to regenerate before applying.</span></div></div>",
      true,
    );
    return;
  }
  const byFile = {};
  edits.forEach(function (e) {
    (byFile[e.file] = byFile[e.file] || []).push(e);
  });
  const cpIdx = aiCheckpoint("surgical edits", Object.keys(byFile));
  const rows = [];
  Object.keys(byFile).forEach(function (fname) {
    try {
      const before = aiReadFile(fname);
      if (before === null) {
        rows.push({
          file: fname,
          ok: 0,
          total: byFile[fname].length,
          fail: byFile[fname].length,
          err: "target file could not be resolved \u2014 refused to guess",
        });
        return;
      }
      const res = aiApplyEditsToContent(before, byFile[fname]);
      if (res.content !== before) aiWriteFile(fname, res.content, "ai-surgical");
      const okN = res.applied.filter(Boolean).length;
      const reasons = res.failReason
        ? Object.keys(res.failReason).map(function (k) {
            return res.failReason[k];
          })
        : [];
      rows.push({ file: fname, ok: okN, total: byFile[fname].length, fail: res.failedIdx.length, reasons: reasons });
    } catch (e) {
      rows.push({ file: fname, ok: 0, total: byFile[fname].length, fail: byFile[fname].length, err: "error" });
    }
  });
  const allOk = rows.every(function (r) {
    return r.fail === 0;
  });
  const cardHtml =
    '<div class="ai-statuscard ' +
    (allOk ? "ok" : "warn") +
    '">' +
    '<div class="ai-statuscard-head"><i class="ph-bold ' +
    (allOk ? "ph-check-circle" : "ph-warning-circle") +
    '"></i>' +
    "<b>" +
    (allOk ? "Applied" : "Partially applied") +
    "</b>" +
    (cpIdx >= 0 ? '<span class="spacer"></span><a href="#" onclick="aiRestoreCheckpoint(' + cpIdx + ');return false;">Restore previous</a>' : "") +
    "</div>" +
    rows
      .map(function (r) {
        const icon =
          r.fail === 0 ? '<i class="ph-bold ph-check" style="color:var(--success);"></i>' : '<i class="ph-bold ph-x" style="color:#f87171;"></i>';
        const r0 = (r.reasons && r.reasons[0]) || "";
        const detail = r.err
          ? " \u2014 " + r.err
          : r.fail
            ? " \u2014 " + escTxt(r0 || r.fail + " target" + (r.fail > 1 ? "s" : "") + " not found")
            : "";
        return (
          '<div class="ai-statuscard-row">' +
          icon +
          '<span class="f">' +
          escTxt(r.file) +
          "</span>" +
          "<span>" +
          r.ok +
          "/" +
          r.total +
          " edits" +
          escTxt(detail) +
          "</span></div>"
        );
      })
      .join("") +
    "</div>";
  // Save now rather than waiting for the auto-run delay.
  nitroCommitProject().then((saved) => saved && setWorkspaceStatus("Saved", "saved"));
  aiChatAddMsg("assistant", cardHtml, true);
}
function aiChatOpenWith(prompt) {
  if (!aiHasKey()) {
    openAiSetupModal();
    return;
  }
  aiToggleSidebar(true);
  aiChatSend(prompt);
}
