/* Usage counts and error reports of the editor. No script of another company runs on this page: they live in editor/measure.html,
   a frame without an origin. This list is everything that can ever be sent: whatever is not on it stays here. No text of an error, no name,
   no address and no code is passed on, not even shortened. measure.html holds the same list and checks again (suite 36 compares them). */
const NitroMonitor = (() => {
const ALLOW = {
  events: {
    editor_open: { entry: ["direct", "share", "template", "gist", "url", "import_failed", "react_starter", "tailwind_starter"] },
    first_preview_run: { trigger: ["manual", "auto"] },
    template_loaded: { template: ["portfolio", "landing-page", "css-art", "mini-game", "tailwind-demo", "react-counter", "todo-app", "clock", "gradient-generator", "markdown-preview", "countdown", "link-in-bio"] },
    share_created: { method: ["link", "native", "embed"] }, share_opened: { method: ["x", "whatsapp", "telegram"] },
    zip_exported: {}, html_exported: {}, lens_opened: {},
    site_deployed: { target: ["github", "netlify"] }, site_deploy_pending: { target: ["github", "netlify"] },
    ai_key_saved: { provider: ["groq", "gemini", "openrouter", "openai", "sambanova"] },
    project_created: { kind: ["blank", "site", "paste"] }, project_imported: { kind: ["site"] },
  },
  errors: ["uncaught", "unhandled-rejection", "monaco-module-failed", "monaco-worker-failed", "monaco-loader-failed", "monaco-start-failed"],
  kinds: ["Error", "TypeError", "ReferenceError", "RangeError", "SyntaxError", "URIError", "EvalError", "AggregateError", "QuotaExceededError", "InvalidStateError", "NotFoundError", "NotAllowedError", "SecurityError", "NetworkError", "DataCloneError", "DataError", "ConstraintError", "VersionError", "TransactionInactiveError", "ReadOnlyError", "UnknownError", "TimeoutError", "OperationError"],
  hints: ["none", "null-access", "not-a-function", "not-defined", "not-an-object", "redeclared", "fetch-failed", "storage-full", "stack-overflow", "out-of-memory", "bad-syntax", "bad-json", "worker-script"],
  files: ["/script.js", "/sw.js", "/tools/codebox.html", "/editor/monitor.js", "/editor/store.js", "/editor/core.js", "/editor/project.js", "/editor/preview.js", "/editor/ui.js", "/editor/lens.js", "/editor/picture.js", "monaco", "vendor"],
  modules: ["editor", "editor-worker", "html-worker", "css-worker", "ts-worker", "json-worker", "language", "other"],
  phases: ["loading", "factory", "configuration", "resolving"], flags: ["worker", "sw", "online", "visible"],
};
  const seen = new Set(); let line = null, frame = null, early = [];
  /* What happens before the frame is there waits here with its time. If the yes came later than that, it is thrown away and never sent. */
  const send = (m) => { try { line ? line.postMessage(m) : early.length < 60 && early.push([Date.now(), m]); } catch (e) {} }, own = (o, k) => typeof k === "string" && Object.prototype.hasOwnProperty.call(o, k), one = (list, v, or) => (typeof v === "string" && list.includes(v) ? v : or);
  /* ---------- counting ---------- */
  function track(name, params) { if (!own(ALLOW.events, name)) return; const out = {}; for (const [k, words] of Object.entries(ALLOW.events[name])) { const v = params && own(params, k) ? one(words, params[k]) : undefined; if (v !== undefined) out[k] = v; } send({ type: "event", name, params: out }); }
  /* ---------- errors ----------
     The browser's sentence is only used to choose one of our own words for it. */
  const HINTS = [[/importScripts|worker/i, "worker-script"], [/quota|exceeded the quota/i, "storage-full"], [/call stack|too much recursion/i, "stack-overflow"], [/out of memory|allocation failed/i, "out-of-memory"], [/failed to fetch|networkerror|load failed/i, "fetch-failed"], [/JSON/, "bad-json"],
    [/is not a function/, "not-a-function"], [/is not defined|can't find variable/i, "not-defined"], [/of (?:null|undefined)|(?:null|undefined) is not|is (?:null|undefined)\b/i, "null-access"], [/not an object|not iterable/i, "not-an-object"], [/already been declared/, "redeclared"], [/unexpected|invalid or/i, "bad-syntax"]];
  const hint = (e) => { const s = String((e && e.message) || e || "").slice(0, 400), h = HINTS.find(([re]) => re.test(s)); return h ? h[1] : "none"; };
  const place = (path) => (/^\/vendor\/monaco\//.test(path) ? "monaco" : /^\/vendor\//.test(path) ? "vendor" : one(ALLOW.files, path));
  function frames(stack) { const out = []; for (const l of String(stack || "").split("\n").slice(0, 40)) { const m = /(https?:\/\/[^\s)]+?):(\d+):\d+\)?\s*$/.exec(l); if (!m) continue; let u; try { u = new URL(m[1]); } catch (e) { continue; } const file = u.origin === location.origin && place(u.pathname); if (file) out.push({ file, line: Math.min(99999, +m[2]) }); } return out.slice(0, 20).reverse(); }
  const module = (id) => { const s = String(id || ""), w = /(editor|html|css|ts|json)\.worker/.exec(s); return w ? w[1] + "-worker" : /^vs\/editor\//.test(s) ? "editor" : /^vs\/(?:basic-languages|language)\//.test(s) ? "language" : "other"; };
  /* Without a yes nothing is kept either, not even in memory. */
  const may = () => !!line || typeof nitroChoice === "undefined" || nitroChoice.yes();
  function report(id, more, err) {
    if (!may()) return;
    if (!ALLOW.errors.includes(id)) id = "uncaught"; const x = (more && more.extra) || {}, m = { type: "error", id, kind: one(ALLOW.kinds, err && err.name, "Error"), hint: hint(err || x.detail), frames: frames(err && err.stack), flags: { online: navigator.onLine !== false, visible: document.visibilityState === "visible", sw: !!(navigator.serviceWorker && navigator.serviceWorker.controller), worker: x.workerError === true } };
    if (x.moduleId) m.module = module(x.moduleId); const phase = one(ALLOW.phases, x.phase); if (phase) m.phase = phase;
    const key = JSON.stringify([m.id, m.kind, m.hint, m.frames, m.module]); if (seen.has(key) || seen.size > 9) return; seen.add(key); send(m);
  }
  /* The editor's own calls keep their old names. */
  window.Sentry = { addBreadcrumb() {}, flush: () => Promise.resolve(true), captureMessage: (id, o) => report(id, o), captureException: (e, o) => report("monaco-loader-failed", o, e instanceof Error ? e : null) };
  const skip = (e) => !e || (typeof e === "object" && (e.__nitroCaptured || e.name === "Canceled" || e.message === "Canceled" || e.name === "AbortError")) || /^(Script error\.?|ResizeObserver loop|\[object Object\]$)/.test(String((e && e.message) || e));
  addEventListener("error", (e) => { if (e.target && e.target !== window) return; if (e.filename && !e.filename.startsWith(location.origin)) return; const x = e.error || e.message; setTimeout(() => skip(x) || report("uncaught", null, x instanceof Error ? x : { message: x })); });
  addEventListener("unhandledrejection", (e) => { const x = e.reason; setTimeout(() => skip(x) || report("unhandled-rejection", null, x instanceof Error ? x : { message: x && x.message })); });
  /* ---------- who and where ----------
     The visitor number is Google's own cookie, read here and passed on. Without one we write it in the same form, so the rest of the site goes on with it. */
  function visitor() {
    const m = /(?:^|; )_ga=GA\d\.\d+\.(\d+\.\d+)/.exec(document.cookie); if (m) return m[1];
    const id = crypto.getRandomValues(new Uint32Array(1))[0] + "." + Math.floor(Date.now() / 1000);
    document.cookie = "_ga=GA1.1." + id + "; path=/; max-age=63072000; SameSite=Lax" + (location.protocol === "https:" ? "; Secure" : "") + (/(^|\.)nitroide\.com$/.test(location.hostname) ? "; domain=nitroide.com" : ""); return id;
  }
  function visit() {
    const m = /(?:^|; )_ga_SH02J5Q7MB=GS\d\.\d+\.s?(\d+)/.exec(document.cookie); if (m) return m[1];
    try { const [id, at] = (sessionStorage.getItem("nitro_visit") || "").split(" "), now = Date.now(), keep = id && now - at < 18e5 ? id : String(Math.floor(now / 1000)); sessionStorage.setItem("nitro_visit", keep + " " + now); return keep; } catch (e) { return ""; }
  }
  /* The page address without anything that could hold code, and campaign words only if they look like words. */
  /* Campaign words are written by whoever made the link, so anything that looks like a key or a number of somebody is left out. */
  const word = (v) => /^[a-z][a-z0-9 _.+-]{0,39}$/i.test(v) && v.split(/[ _.+-]/).every((s) => s.length < 17 && (s.match(/\d/g) || []).length < 7);
  function address() { const out = new URLSearchParams(); new URLSearchParams(location.search).forEach((v, k) => { k = k.toLowerCase(); /^utm_(source|medium|campaign|term|content|id)$/.test(k) && word(v) && !out.has(k) && out.set(k, v); }); const q = out.toString(); return location.origin + location.pathname + (q ? "?" + q : ""); }
  function start() {
    if (frame) return; const f = frame = document.createElement("iframe"), pipe = new MessageChannel(), since = typeof nitroChoice === "undefined" ? Infinity : nitroChoice.since();
    line = pipe.port1; early.forEach(([at, m]) => at >= since && line.postMessage(m)); early = [];
    f.setAttribute("sandbox", "allow-scripts"); f.referrerPolicy = "no-referrer"; f.setAttribute("aria-hidden", "true"); f.tabIndex = -1; f.title = "Usage counter"; f.style.display = "none";
    f.addEventListener("load", () => { let from = ""; try { const u = document.referrer && new URL(document.referrer); if (u && u.protocol === "https:" && /\.[a-z]{2,}$/.test(u.hostname) && !/\.(?:local|lan|internal|intranet|corp|home|test|localhost)$/.test(u.hostname)) from = u.origin; } catch (e) {} f.contentWindow.postMessage({ type: "nitro-measure", version: String(NITRO_SCRIPT_VERSION), page: address(), from, visitor: visitor(), visit: visit(), count: true }, "*", [pipe.port2]); }, { once: true });
    f.src = "/editor/measure.html?v=" + NITRO_SCRIPT_VERSION;
    /* Counting waits until the code editor is there: it must not cost anybody a slower start. What happens until then is queued. */
    const put = () => { if (frame === f && !f.isConnected) document.body.append(f); }, calm = () => (window.requestIdleCallback ? requestIdleCallback(put, { timeout: 3000 }) : setTimeout(put, 800));
    if (typeof isIdeInitialized !== "undefined" && isIdeInitialized) calm(); else { addEventListener("nitro-ready", calm, { once: true }); setTimeout(calm, 12000); }
  }
  /* Taken back: the frame goes, and with it everything that runs in it. A new yes starts a new one. */
  function stop() { if (frame) frame.remove(); if (line) line.close(); frame = line = null; early = []; seen.clear(); try { sessionStorage.removeItem("nitro_visit"); } catch (e) {} }
  return { start, stop, track: (name, params) => may() && track(name, params) };
})();
