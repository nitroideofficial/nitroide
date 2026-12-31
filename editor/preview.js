/* NitroIDE preview: turns the project into a page, runs it in a sandboxed frame, and listens to it.
   The frame never gets allow-same-origin, so a page cannot read NitroIDE's storage, keys or other projects. */

/* ================= the small script inside every preview ================= */
function nitroBridge(cfg) {
  /* One private line to the editor. It ends with this document: a page that is left, or that goes to another website, takes nothing with it. */
  const line = new MessageChannel(), up = (m, t) => line.port1.postMessage(m, t || []), now = () => performance.now(), nested = !!cfg.nested;
  window.parent.postMessage({ type: "nitro-hello", key: cfg.key }, "*", [line.port2]);
  document.currentScript && document.currentScript.remove();
  /* console */
  const esc = (s) => String(s);
  function show(arg) {
    if (arg === null || arg === undefined) return '<span class="con-null">' + arg + "</span>";
    if (typeof arg === "function") return '<span class="con-func">ƒ</span> ' + (arg.name || "anonymous") + "()";
    if (arg instanceof Error) return '<span class="con-null">' + String(arg) + "</span>";
    if (arg instanceof Element) return '<span class="con-tag">' + arg.outerHTML.substring(0, 50) + (arg.outerHTML.length > 50 ? "..." : "") + "</span>";
    if (typeof arg === "string") return '<span class="con-str">' + arg + "</span>";
    if (typeof arg === "number" || typeof arg === "boolean") return '<span class="con-num">' + arg + "</span>";
    if (typeof arg === "bigint") return '<span class="con-num">' + arg + "n</span>";
    if (typeof arg === "symbol") return '<span class="con-func">' + String(arg) + "</span>";
    try { let j = json(arg, 2); const flat = j.length < 200 && j.replace(/\n\s*/g, " "); if (flat && flat.length <= 72) j = flat; return '<pre class="json-block">' + j.replace(/"(.*?)":/g, '<span class="con-key">"$1"</span>:') + "</pre>"; } catch (e) { return esc(arg); }
  }
  function json(v, gap) {
    const stack = [];
    const s = JSON.stringify(v, function (k, x) {
      if (typeof x === "bigint") return x + "n";
      if (x instanceof Error) return String(x);
      if (x instanceof Map) return { ["Map(" + x.size + ")"]: Array.from(x) };
      if (x instanceof Set) return { ["Set(" + x.size + ")"]: Array.from(x) };
      if (typeof x === "object" && x !== null) { while (stack.length && stack[stack.length - 1] !== this) stack.pop(); if (stack.indexOf(x) !== -1) return "[Circular]"; stack.push(x); }
      return x;
    }, gap);
    return s && s.length > 60000 ? s.slice(0, 60000) + "\n… cut" : s;
  }
  /* A page that logs without end must not drown the editor. */
  let sent = 0, weight = 0, dropped = 0, tick = 0;
  function log(type, args, where) { const t = Math.floor(now() / 1000); if (t !== tick) { if (dropped) up({ type: "warn", msg: dropped + " more messages were skipped." }); tick = t; sent = weight = dropped = 0; } if (++sent > 6000 || weight > 4e6) return void dropped++; const msg = args.map(show).join(" ").slice(0, 100000); weight += msg.length; up(Object.assign({ type, msg }, where)); }
  const og = {};
  ["log", "info", "debug", "table", "warn", "error", "clear"].forEach((k) => { og[k] = console[k]; });
  ["log", "info", "debug", "table"].forEach((k) => { console[k] = (...a) => { log("log", a); og[k].apply(console, a); }; });
  console.warn = (...a) => { if (a.some((x) => /should not be used in production|in-browser Babel transformer/.test(String(x)))) return; log("warn", a); og.warn.apply(console, a); };
  console.error = (...a) => { log("error", a); og.error.apply(console, a); };
  console.clear = () => { up({ type: "clear" }); og.clear.apply(console); };
  /* errors, with the file and line they came from */
  const named = (u) => { const m = /sourceURL(?:=|%3D)([^\s:)]+)/.exec(u); if (!m) return null; try { return decodeURIComponent(decodeURIComponent(m[1])); } catch (e) { return m[1]; } };
  const place = (url, line, col) => { const u = String(url || ""), own = /^data:/.test(u) && named(u); if (own) return own === "(page)" ? { line: line - 2, col, page: !0 } : { file: own, line, col }; const m = /^(?:nitro:)?\/?((?:[^:?#]+\/)*[^:?#\/]+\.[a-z]+)$/i.exec(u.replace(/^nitro:\/*/, "")); return m && !/^(https?|data|blob|about):/i.test(u) ? { file: decodeURIComponent(m[1]), line, col } : /^about:srcdoc|^$/.test(u) || u === location.href ? { line: line - cfg.offset > 0 ? line - cfg.offset : null, col, page: !0 } : {}; };
  const trace = (e) => { const far = e && e.stack && /sourceURL(?:=|%3D)[^\s:)]+:(\d+):(\d+)/.exec(e.stack); if (far) return place("data:" + far[0], +far[1], +far[2]); const m = e && e.stack && /(?:nitro:\/|\(|@|at )\/?((?:[\w .-]+\/)*[\w .-]+\.(?:m?js|html)):(\d+):(\d+)/.exec(String(e.stack).replace(/nitro:\/*/g, "")); return m ? { file: m[1], line: +m[2], col: +m[3] } : {}; };
  window.onerror = (m, u, l, c, err) => { if (told && /Stopped: this loop|^Script error/.test(m)) return (told = !1), !0; up(Object.assign({ type: "error", msg: String(m), tab: "jsEditor" }, (err && err.nitroAt) || (l && place(u, l, c)) || trace(err))); return !0; };
  window.addEventListener("unhandledrejection", (e) => { if (told && e.reason && e.reason.nitroAt) return void (told = !1); up(Object.assign({ type: "error", msg: "Promise Rejection: " + (e.reason ? e.reason : "Unknown") }, (e.reason && e.reason.nitroAt) || trace(e.reason))); });
  window.addEventListener("error", (e) => { const t = e.target; if (t && t.tagName) { const u = t.getAttribute("data-nitro-from") || t.src || t.href || ""; up({ type: "error", kind: "load", msg: "Failed to load " + t.tagName.toLowerCase() + ": " + (/^data:/.test(u) ? "(inlined file)" : u) }); } }, !0);
  /* A sandboxed page has no storage of its own. This one is kept by the editor, for this project only. */
  function storage(start, keep) {
    const m = new Map(Object.entries(start)), LIMIT = 262144; let size = 0, due = !1; m.forEach((v, k) => { size += k.length + v.length; });
    /* Reported as soon as the current code has finished, so even a run started right after it sees the value. */
    const save = () => { if (keep && !due) { due = !0; Promise.resolve().then(() => { due = !1; up({ type: "storage", data: Object.fromEntries(m) }); }); } };
    const api = { getItem: (k) => (m.has(String(k)) ? m.get(String(k)) : null), setItem(k, v) { if (arguments.length < 2) throw new TypeError("2 arguments required"); k = String(k); v = String(v); const n = size - (m.has(k) ? k.length + m.get(k).length : 0) + k.length + v.length; if (n > LIMIT) throw new DOMException("The preview keeps up to 256 KB per project.", "QuotaExceededError"); size = n; m.set(k, v); save(); }, removeItem(k) { k = String(k); if (m.has(k)) { size -= k.length + m.get(k).length; m.delete(k); save(); } }, clear() { m.clear(); size = 0; save(); }, key: (i) => [...m.keys()][i] ?? null };
    return new Proxy(api, { get: (t, k) => (k === "length" ? m.size : k in t ? t[k] : typeof k === "string" && m.has(k) ? m.get(k) : void 0), set: (t, k, v) => (t.setItem(k, v), !0), deleteProperty: (t, k) => (t.removeItem(k), !0), has: (t, k) => k in t || m.has(k), ownKeys: () => [...m.keys()], getOwnPropertyDescriptor: (t, k) => (m.has(k) ? { value: m.get(k), writable: !0, enumerable: !0, configurable: !0 } : void 0) });
  }
  try { window.localStorage; } catch (e) { try { Object.defineProperty(window, "localStorage", { value: storage(cfg.local, !0), configurable: !0 }); Object.defineProperty(window, "sessionStorage", { value: storage({}, !1), configurable: !0 }); } catch (_) {} }
  /* Loop protection: one stretch of work may not hold the page longer than cfg.loop ms. Waiting (timers, await, dialogs) starts a new stretch. */
  let c = 0, t0 = 0, over = !1, told = !1; /* told: the message is already in the console, whatever the page does with the error */ const ch = new MessageChannel(); ch.port1.onmessage = () => { t0 = 0; over = !1; };
  window.__nitroLoop = (line, file) => { if (++c & 63 && !over) return; const t = now(); if (!t0) { t0 = t; ch.port2.postMessage(0); } else if (over || t - t0 > cfg.loop) { over = !0; /* stays on until this task ends, so a catch inside the loop cannot restart it */ const e = Object.assign(new Error("Stopped: this loop ran for " + cfg.loop / 1000 + " seconds without a pause. If that is on purpose, turn off Loop Protection in Settings."), line ? { nitroAt: { line, file } } : {}); if (!told) { told = !0; up(Object.assign({ type: "error", msg: "Uncaught " + e, tab: "jsEditor" }, e.nitroAt)); } throw e; } };
  ["alert", "confirm", "prompt"].forEach((k) => { const f = window[k]; window[k] = function () { try { return f.apply(window, arguments); } finally { t0 = 0; over = !1; } }; });
  /* values shown in the State tab */
  window.Nitro = { watch(name, data) { let s; try { s = json(data); } catch (e) { s = JSON.stringify(String(data)); } up({ type: "state-watch", name: String(name).slice(0, 200), data: s === void 0 ? "null" : s }); return data; } };
  window.addEventListener("keydown", (e) => { if ((e.ctrlKey || e.metaKey) && /^[sk]$/i.test(e.key)) { e.preventDefault(); up({ type: "ide-key", key: e.key.toLowerCase() }); } });
  /* the project's own files, for pages that load them with fetch() or set an image from code */
  const jobs = {}; let job = 0;
  const local = (u) => { const s = String(u); return /^nitro:/.test(s) ? s.replace(/^nitro:\/*/, "") : /^([a-z][a-z0-9+.-]*:|\/\/|#|$)/i.test(s) ? null : s; };
  const ask = (path) => new Promise((ok) => { jobs[++job] = ok; up({ type: "file", id: job, path: String(path).slice(0, 500), page: cfg.page }); });
  if (cfg.site) {
    const real = window.fetch;
    window.fetch = function (r, o) { const p = local(r && r.url ? r.url.replace(location.href, "") : r); if (p === null) return real.apply(window, arguments); return ask(p).then((f) => (f ? new Response(f.body, { status: 200, headers: { "Content-Type": f.mime } }) : new Response("Not found", { status: 404, statusText: "Not Found" }))); };
    [["HTMLImageElement"], ["HTMLMediaElement"], ["HTMLSourceElement"]].forEach(([n]) => { const P = window[n].prototype, d = Object.getOwnPropertyDescriptor(P, "src"); Object.defineProperty(P, "src", { ...d, set(v) { const p = local(v); if (p === null) return d.set.call(this, v); ask(p).then((f) => { this.setAttribute("data-nitro-from", p); d.set.call(this, f ? URL.createObjectURL(f.blob) : v); }); } }); });
    /* Large pictures and sounds are not written into the page. They come as files over the line while the page is read,
       and the page's own "load" waits for them, as it would on a web server. */
    if (cfg.later) {
      let open = 0, held = !1, let_ = !1; const settle = () => { if (held && !open && !let_) { let_ = !0; watch.disconnect(); window.dispatchEvent(new Event("load")); } };
      const fetchLater = (n) => { const to = n.getAttribute("data-nitro-later"); if (!to) return; n.removeAttribute("data-nitro-later"); open++; let over = !1; const done = () => { if (over) return; over = !0; open--; setTimeout(settle); };
        ask("/" + to).then((f) => { if (!f) return done(); const img = n.localName === "img"; if (img) { n.addEventListener("load", done, { once: !0 }); n.addEventListener("error", done, { once: !0 }); } n.setAttribute("src", URL.createObjectURL(f.blob)); if (n.localName === "source" && n.parentNode && n.parentNode.load) n.parentNode.load(); if (!img || n.loading === "lazy") done(); }); };
      const watch = new MutationObserver((l) => l.forEach((m) => m.addedNodes.forEach((n) => { if (n.nodeType !== 1) return; n.hasAttribute("data-nitro-later") && fetchLater(n); n.firstElementChild && n.querySelectorAll("[data-nitro-later]").forEach(fetchLater); })));
      watch.observe(document, { childList: !0, subtree: !0 });
      window.addEventListener("load", (e) => { if (let_ || !open) { let_ = !0; return; } e.stopImmediatePropagation(); held = !0; setTimeout(() => { open = 0; settle(); }, 6000); }, !0);
    }
    document.addEventListener("click", (e) => {
      const a = e.target.closest && e.target.closest("a[href]"); if (!a || e.defaultPrevented || a.hasAttribute("download")) return;
      const h = a.getAttribute("href"); if (h[0] === "#") { e.preventDefault(); if (h.length > 1) { const t = document.getElementById(decodeURIComponent(h.slice(1))); t && t.scrollIntoView(); } else scrollTo(0, 0); return; }
      const p = local(h); if (p !== null) { e.preventDefault(); up({ type: "navigate", href: p, page: cfg.page }); }
      else if (/^https?:/i.test(h) && !a.target) { e.preventDefault(); window.open(h, "_blank", "noopener"); }
    });
    if (cfg.hash) addEventListener("load", () => { const t = document.getElementById(cfg.hash); t && t.scrollIntoView(); });
  }
  /* A page inside this page asks through it. It gets the project's files and the console, nothing else. */
  window.addEventListener("message", (e) => {
    const d = e.data; if (!cfg.site || !d || d.type !== "nitro-hello" || d.key !== cfg.key || !e.ports[0] || ![...document.querySelectorAll("iframe")].some((f) => f.contentWindow === e.source)) return; const inner = e.ports[0];
    inner.onmessage = (x) => { const q = x.data || {}; if (q.type === "file") { jobs[++job] = (f) => inner.postMessage({ type: "file", id: q.id, file: f && f.raw }); up({ type: "file", id: job, path: String(q.path).slice(0, 500), page: String(q.page || cfg.page) }); } else if (/^(log|warn|error)$/.test(q.type)) up(q); };
  });
  line.port1.onmessage = (e) => { const d = e.data || {};
    if (d.type === "eval") { try { up({ type: "return", msg: show((0, eval)(d.cmd)) }); } catch (err) { console.error(err.message); } }
    if (d.type === "update-css") { const s = d.path ? document.querySelectorAll('style[data-nitro-css="' + CSS.escape(d.path) + '"]') : [document.getElementById("live-css-inject")]; s.forEach((x) => { x && (x.textContent = d.css); }); up({ type: "css-applied" }); }
    if (d.type === "file" && jobs[d.id]) { jobs[d.id](d.file ? { body: d.file.text !== void 0 ? d.file.text : d.file.blob, blob: d.file.blob || new Blob([d.file.text], { type: d.file.mime }), mime: d.file.mime, raw: d.file } : null); delete jobs[d.id]; }
    if (d.type === "lens" && window.__nitroLens) window.__nitroLens(d); else if (d.type === "lens" && d.code && !nested) { window.__nitroUp = up; (0, eval)(d.code); delete window.__nitroUp; window.__nitroLens(d); }
  };
  const painted = () => requestAnimationFrame(() => requestAnimationFrame(() => up({ type: "preview-painted" })));
  document.readyState === "loading" ? document.addEventListener("DOMContentLoaded", painted) : painted();
}

/* ================= reading JavaScript ================= */
let _acornPromise = null;
function nitroAcorn() { return window.acorn ? Promise.resolve(window.acorn) : (_acornPromise = _acornPromise || new Promise((ok, no) => { const s = document.createElement("script"); s.src = "/vendor/acorn/acorn.min.js"; s.onload = () => ok(window.acorn); s.onerror = () => { _acornPromise = null; no(new Error("acorn")); }; document.head.appendChild(s); })); }
function nitroParse(code, module) { return acorn.parse(code, { ecmaVersion: "latest", sourceType: module ? "module" : "script", allowReturnOutsideFunction: !0, allowAwaitOutsideFunction: !0, allowHashBang: !0, locations: !0 }); }
function nitroWalk(n, f) { if (!n || typeof n !== "object") return; if (Array.isArray(n)) { for (const x of n) nitroWalk(x, f); return; } if (n.type) f(n); for (const k in n) if (k !== "type" && k !== "loc" && n[k] && typeof n[k] === "object") nitroWalk(n[k], f); }
const NITRO_LOOP = /\b(while|for|do)\b/;
/* Same code, same lines. Loops ask permission to go on; in modules, local imports get names the page can find.
   Code acorn cannot read (JSX, TypeScript, a typing mistake) is returned as it is, and the browser reports it. */
function nitroPrepare(code, o) {
  const cuts = [], need = [];
  if (!window.acorn || !(o.module || (o.guard && NITRO_LOOP.test(code)))) return { code, need };
  let tree; try { tree = nitroParse(code, o.module); } catch (e) { return { code, need, bad: !0 }; }
  nitroWalk(tree, (n) => {
    if (o.guard && /^(While|DoWhile|For|ForIn|ForOf)Statement$/.test(n.type)) { const b = n.body, call = "__nitroLoop(" + (o.path ? n.loc.start.line + (o.line || 0) + "," + JSON.stringify(o.path) : o.base ? n.loc.start.line - o.base : "") + ");"; if (b.type === "BlockStatement") cuts.push([b.start + 1, b.start + 1, call]); else cuts.push([b.start, b.start, "{" + call], [b.end, b.end, "}"]); }
    if (!o.module) return;
    const src = /^(ImportDeclaration|ExportNamedDeclaration|ExportAllDeclaration|ImportExpression)$/.test(n.type) && n.source;
    if (src && src.type === "Literal" && typeof src.value === "string") { const to = o.resolve(src.value, n.loc.start.line); if (to) { need.push(to); cuts.push([src.start, src.end, JSON.stringify("nitro:/" + to)]);
      /* JSON arrives as a module here, so "with { type: 'json' }" has to go. */
      const at = n.attributes && n.attributes.length ? code.indexOf("}", n.attributes[n.attributes.length - 1].end) + 1 : n.options ? n.options.end : 0; at && nitroExt(to) === "json" && cuts.push([src.end, at, ""]); } }
    if (n.type === "MetaProperty" && n.meta.name === "import") cuts.push([n.start, n.end, '({url:"nitro:/' + o.path + '"})']);
  });
  cuts.sort((a, b) => b[0] - a[0] || b[1] - a[1]);
  let out = code; for (const [a, b, t] of cuts) out = out.slice(0, a) + t + out.slice(b);
  return { code: out, need };
}
let nitroGuardOn = workspacePrefs.loopGuard !== !1;
function nitroToggleGuard(on) { nitroGuardOn = on; saveWorkspacePrefs({ loopGuard: on }); smartRun(); }

/* ================= building a page ================= */
/* Safari hides what went wrong in a script written inside a sandboxed page, but not in one loaded from an address. */
const NITRO_WEBKIT = /AppleWebKit/.test(navigator.userAgent) && !/Chrom(e|ium)\//.test(navigator.userAgent);
const nitroJson = (o) => JSON.stringify(o).replace(/</g, "\\u003c").replace(/\u2028|\u2029/g, " ");
function nitroBridgeTag(cfg) { return "<script>(" + nitroBridge.toString().replace(/<\/script/gi, "<\\/script") + ")(" + nitroJson({ loop: 4000, offset: 0, site: !1, page: "", local: _nitroLocal, key: _nitroKey, ...cfg }) + ")</" + "script>"; }
/* Each build gets a random key that only its own page knows. It is written once per mounted frame. */
let _nitroKey = "";
const nitroNewKey = () => { const a = new Uint32Array(4); crypto.getRandomValues(a); return "nk" + [...a].map((n) => n.toString(36)).join(""); };
const NITRO_PREVIEW_CSS = "::-webkit-scrollbar { width: 6px; height: 6px; } ::-webkit-scrollbar-track { background: transparent; } ::-webkit-scrollbar-thumb { background: rgba(161, 161, 170, 0.4); border-radius: 10px; } ::-webkit-scrollbar-thumb:hover { background: rgba(161, 161, 170, 0.6); }";
const nitroLocalUrl = (u) => u && !/^([a-z][a-z0-9+.-]*:|\/\/|#)/i.test(u.trim());
/* "../img/a.png" seen from "pages/about.html" is "img/a.png". */
function nitroResolve(from, u, files = vfs, media = assets) {
  let p = u.trim().split(/[?#]/)[0]; try { p = decodeURIComponent(p); } catch (e) {}
  const parts = p[0] === "/" ? [] : from.split("/").slice(0, -1);
  for (const s of p.split("/")) { if (!s || s === ".") continue; if (s === "..") parts.pop(); else parts.push(s); }
  let to = parts.join("/"); if (!to || /\/$/.test(p)) to = to ? to + "/index.html" : "index.html";
  const has = (n) => nitroHas(files, n);
  return has(to) || media.has(to) ? to : has(to + "/index.html") ? to + "/index.html" : has(to + ".html") ? to + ".html" : null;
}
async function nitroAssetUrl(path) {
  const a = assets.get(path);
  if (!a) return "data:" + (nitroExt(path) === "svg" ? "image/svg+xml" : nitroExt(path) === "json" ? "application/json" : "text/plain") + ";charset=utf-8," + encodeURIComponent(vfs[path]);
  return a.url || (a.url = await new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = () => no(r.error); r.readAsDataURL(a.data); }));
}
async function nitroReplaceAsync(text, re, f) { const jobs = []; text.replace(re, (...m) => { jobs.push(f(...m)); return ""; }); const out = await Promise.all(jobs); let i = 0; return text.replace(re, () => out[i++]); }
/* CSS with its images, fonts and @imports brought in, so it works inside one page. */
async function nitroCss(path, miss, seen = [], text = vfs[path]) {
  if (seen.includes(path)) return "";
  text = await nitroReplaceAsync(text, /@import\s+(?:url\(\s*)?["']?([^"')\s;]+)["']?\s*\)?\s*([^;]*);/g, async (all, u, media) => { if (!nitroLocalUrl(u)) return all; const to = nitroResolve(path, u); if (!to) { miss(path, u); return ""; } const css = await nitroCss(to, miss, seen.concat(path)); return media.trim() ? "@media " + media + "{" + css + "}" : css; });
  return nitroReplaceAsync(text, /url\(\s*(["']?)([^"')]+)\1\s*\)/g, async (all, q, u) => { if (!nitroLocalUrl(u)) return all; const to = nitroResolve(path, u); if (!to) { miss(path, u); return all; } return 'url("' + (await nitroAssetUrl(to)) + '")'; });
}
/* A website page, exactly as written, with links to the project's own files pointed at those files. */
async function nitroBuildPage(page, o = {}) {
  const missing = [], miss = (from, u, line) => { missing.some((m) => m.u === u && m.from === from) || missing.push({ from, u, line }); }, cssFiles = new Set(), lens = !o.plain && window.NitroLens && NitroLens.on, source = vfs[page], d = new DOMParser().parseFromString(lens ? NitroLens.mark(source, page) : source, "text/html"), jobs = [], modules = new Map(), all = (q, f) => d.querySelectorAll(q).forEach(f);
  /* A project's own <base> would point its local files at another site. */
  const guard = !o.plain && nitroGuardOn, scripts = [...d.querySelectorAll("script")], kind = (s) => (s.getAttribute("type") || "").trim().toLowerCase(), isJs = (s) => !kind(s) || kind(s) === "module" || /javascript|ecmascript/.test(kind(s));
  if (scripts.some((s) => kind(s) === "module") || guard) await nitroAcorn().catch(() => {});
  let later = !1, map = {}; const own = d.querySelector('script[type="importmap"]'); if (own) { try { map = JSON.parse(own.textContent) || {}; } catch (e) { logToConsole("The import map in " + escTxt(page) + " is not valid JSON.", "error"); } own.remove(); }
  const bare = new Set(), findImport = (from) => (spec, line) => { if (/^(\.{0,2}\/)/.test(spec)) { const to = nitroResolve(from, spec) || nitroResolve(from, spec + ".js"); if (!to || nitroPane(to) !== "js") return miss(from, spec, line), null; addModule(to); return to; } if (!/^[a-z][a-z0-9+.-]*:/i.test(spec) && !(map.imports && Object.keys(map.imports).some((k) => k === spec || (k.endsWith("/") && spec.startsWith(k))))) bare.add(spec); if (map.imports && nitroHas(map.imports, spec) && /^(\.{0,2}\/)/.test(map.imports[spec])) { const to = nitroResolve(page, map.imports[spec]); if (to) { addModule(to); return to; } } return null; };
  const addModule = (path) => { if (modules.has(path)) return; modules.set(path, ""); const json = nitroExt(path) === "json", r = json ? { code: "export default " + vfs[path] } : nitroPrepare(vfs[path], { module: !0, guard, path, resolve: findImport(path) }); modules.set(path, r.code + "\n//# sourceURL=" + encodeURI(path)); };
  const js = (code) => "data:text/javascript;charset=utf-8," + encodeURIComponent(code);
  /* scripts */
  let at = 0;
  scripts.forEach((s, i) => {
    if (s === own) return; const u = s.getAttribute("src");
    if (u === null) {
      if (!isJs(s) || !s.textContent.trim()) return;
      const found = source.indexOf(s.textContent, at), line = found < 0 ? 0 : source.slice(0, found).split("\n").length - 1; found >= 0 && (at = found + 1);
      const r = nitroPrepare(s.textContent, { module: kind(s) === "module", guard, path: page, line, resolve: findImport(page) });
      /* Blank lines first, so an error names the line in the file. */
      const text = "\n".repeat(line) + r.code;
      if (NITRO_WEBKIT && !o.plain && kind(s) !== "module") { s.textContent = ""; s.setAttribute("src", js(text + "\n//# sourceURL=" + encodeURI(page))); }
      else s.textContent = text.replace(/<\/script/gi, "<\\/script") + "\n//# sourceURL=" + encodeURI(page);
      return;
    }
    if (!nitroLocalUrl(u)) return;
    const to = nitroResolve(page, u); if (!to || nitroPane(to) !== "js") return miss(page, u);
    s.setAttribute("data-nitro-from", to);
    if (kind(s) === "module") { addModule(to); s.removeAttribute("src"); s.textContent = "import " + JSON.stringify("nitro:/" + to) + ";"; }
    else if (!isJs(s)) { s.removeAttribute("src"); s.textContent = vfs[to].replace(/<\/script/gi, "<\\/script"); }
    else { s.setAttribute("src", js(nitroPrepare(vfs[to], { guard, path: to }).code + "\n//# sourceURL=" + encodeURI(to))); o.plain || s.setAttribute("crossorigin", "anonymous"); /* or Firefox hides its errors */ }
  });
  /* styles, icons, images, media */
  all('link[href]', (l) => { const u = l.getAttribute("href"), rel = (l.rel || "").toLowerCase(); if (!nitroLocalUrl(u)) return; if (/preload|prefetch|manifest|canonical|alternate(?! stylesheet)/.test(rel)) return void (rel.includes("canonical") || l.remove()); const to = nitroResolve(page, u); if (!to) return miss(page, u); if (rel.includes("stylesheet")) { const st = d.createElement("style"); st.setAttribute("data-nitro-css", to); l.media && (st.media = l.media); cssFiles.add(to); l.replaceWith(st); jobs.push(nitroCss(to, miss).then((c) => { st.textContent = c.replace(/<\/style/gi, "<\\/style"); })); } else jobs.push(nitroAssetUrl(to).then((x) => l.setAttribute("href", x))); });
  all("style:not([data-nitro-css])", (s) => { jobs.push(nitroCss(page, miss, [], s.textContent).then((c) => { s.textContent = c; })); });
  all("[style*='url(']", (n) => { jobs.push(nitroCss(page, miss, [], n.getAttribute("style")).then((c) => n.setAttribute("style", c))); });
  all("img[src],source[src],audio[src],video[src],track[src],input[src],embed[src],image[href],use[href],object[data],video[poster]", (n) => ["src", "href", "data", "poster"].forEach((k) => { const u = n.getAttribute(k); if (!u || !nitroLocalUrl(u) || (k === "href" && u[0] === "#")) return; const to = nitroResolve(page, u); if (!to) return miss(page, u); n.setAttribute("data-nitro-from", to); if (!o.plain && k === "src" && /^(IMG|AUDIO|VIDEO|SOURCE)$/.test(n.tagName) && assets.has(to) && assets.get(to).data.size > 1e5) { later = !0; n.removeAttribute("src"); n.setAttribute("data-nitro-later", to); return; } jobs.push(nitroAssetUrl(to).then((x) => n.setAttribute(k, x))); }));
  all("img[srcset],source[srcset]", (n) => { jobs.push(Promise.all(n.getAttribute("srcset").split(",").map(async (x) => { const [u, ...r] = x.trim().split(/\s+/); if (!nitroLocalUrl(u)) return x; const to = nitroResolve(page, u); if (!to) { miss(page, u); return x; } return [await nitroAssetUrl(to), ...r].join(" "); })).then((x) => n.setAttribute("srcset", x.join(", ")))); });
  /* Another page of the project inside this one would need its own copy of everything; say so instead of showing NitroIDE's 404. */
  all("iframe[src]", (n) => { const u = n.getAttribute("src"); if (!nitroLocalUrl(u) || u === "") return; const to = nitroResolve(page, u); if (!to || !vfs[to]) return miss(page, u); if ((o.depth || 0) > 2) return; n.removeAttribute("src"); jobs.push(nitroBuildPage(to, { ...o, depth: (o.depth || 0) + 1, quiet: !0 }).then((r) => n.setAttribute("srcdoc", r.html))); });
  await Promise.all(jobs);
  const cdn = cdnLinks.map((u) => (isCssLink(u) ? `<link rel="stylesheet" href="${escTxt(u)}">` : `<script src="${escTxt(u)}"></` + "script>")).join("");
  const imports = { ...(map.imports || {}) }; modules.forEach((code, path) => { imports["nitro:/" + path] = js(code); });
  const mapTag = Object.keys(imports).length || map.scopes ? '<script type="importmap">' + nitroJson({ ...map, imports }) + "</" + "script>" : "";
  const tpl = d.createElement("template"); tpl.innerHTML = (o.plain ? "" : nitroBridgeTag({ site: !0, page, hash: o.hash || "", nested: (o.depth || 0) > 0, later }) + "<style data-nitro-scroll>" + NITRO_PREVIEW_CSS + "</style>") + cdn + mapTag; d.head.prepend(tpl.content);
  if (o.plain) all("[data-nitro-from],[data-nitro-css]", (n) => { n.removeAttribute("data-nitro-from"); n.removeAttribute("data-nitro-css"); });
  const doctype = d.doctype ? "<!DOCTYPE " + d.doctype.name + (d.doctype.publicId ? ' PUBLIC "' + d.doctype.publicId + '" "' + d.doctype.systemId + '"' : "") + ">\n" : "";
  if (!o.quiet) bare.forEach((b) => missing.push({ from: page, u: b, bare: !0 }));
  return { html: doctype + d.documentElement.outerHTML, missing, cssFiles };
}
/* The three-pane playground: every HTML file, then all CSS, then all JavaScript as one script. */
function collectHTML() { const page = (n) => (window.NitroLens && NitroLens.on ? NitroLens.mark(vfs[n], n) : vfs[n]); let e = page("index.html") || ""; Object.keys(vfs).forEach((t) => { "index.html" !== t && t.endsWith(".html") && (e += "\n\n" + page(t) + "\n"); }); return nitroStripLocalRefs(e); }
function collectCSS() { let e = ""; Object.keys(vfs).forEach((t) => { t.endsWith(".css") && (e += `\n/* --- MODULE: ${nitroPlainName(t)} --- */\n` + vfs[t] + "\n"); }); return e; }
function collectJS() { let e = "", line = 1, base = 0; _nitroJsMap = []; Object.keys(vfs).forEach((t) => { if (!t.endsWith(".js")) return; const c = `\n// --- MODULE: ${nitroPlainName(t)} ---\n` + vfs[t] + "\n", at = line + 2; base || (base = at); _nitroJsMap.push({ file: t, start: at - base + 1 }); line += c.split("\n").length - 1; e += c; }); return e; }
/* The preview runs all JS files as one script; turn its line numbers back into file + line. */
var _nitroJsMap = [];
function nitroMapJsLine(n) { let hit = null; _nitroJsMap.forEach((m) => { n >= m.start && (hit = m); }); return hit ? { file: _nitroJsMap.length > 1 ? hit.file : "", line: n - hit.start + 1 } : { file: "", line: n }; }
/* Images dropped into a playground are used by name. */
async function nitroInlineAssets(text) { for (const [path] of assets) { const e = path.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), re = new RegExp("([\"'(=]\\s*)(?:\\.?/)?" + e + "(?=\\s*[\"')])", "g"); if (re.test(text)) { const u = await nitroAssetUrl(path); text = text.replace(re, (m, a) => a + u); } } return text; }
async function nitroBuildPlayground() {
  let html = collectHTML(), css = collectCSS(), js = collectJS();
  if (assets.size) [html, css, js] = await Promise.all([html, css, js].map(nitroInlineAssets));
  const babel = cdnLinks.some((u) => !isCssLink(u) && /babel/i.test(u));
  if (nitroGuardOn && !babel && NITRO_LOOP.test(js + html)) { await nitroAcorn().catch(() => {}); js = nitroPrepare(js, { guard: !0, base: 2 }).code; html = html.replace(/(<script\b(?![^>]*\b(?:src|type)\s*=)[^>]*>)([\s\S]*?)(<\/script>)/gi, (m, a, code, z) => a + nitroPrepare(code, { guard: !0 }).code + z); }
  const head = `<!DOCTYPE html>\n<html>\n<head>\n<!--bridge-->\n${cdnLinks.map((u) => (isCssLink(u) ? `<link rel="stylesheet" href="${escTxt(u)}">` : `<script src="${escTxt(u)}"></` + "script>")).join("\n")}\n<style id="live-css-inject">\n${NITRO_PREVIEW_CSS}\n${css.replace(/<\/style/gi, "<\\/style")}\n</style>\n</head>\n<body>\n${html}\n<script${babel ? ' type="text/babel"' : ""}>\n`;
  const bridge = nitroBridgeTag({ offset: 0 }), offset = head.replace("<!--bridge-->", () => bridge).split("\n").length + 1;
  if (NITRO_WEBKIT && !babel) return { html: head.replace("<!--bridge-->", () => nitroBridgeTag({ offset })).replace(/<script>\n$/, () => '<script src="data:text/javascript;charset=utf-8,' + encodeURIComponent(js + "\n//# sourceURL=(page)") + '">') + "</" + "script>\n</body>\n</html>", missing: [], cssFiles: null };
  return { html: head.replace("<!--bridge-->", () => nitroBridgeTag({ offset })) + js.replace(/<\/script/gi, "<\\/script") + "\n</" + "script>\n</body>\n</html>", missing: [], cssFiles: null };
}
let nitroPage = "index.html", nitroTrail = [], nitroTrailAt = -1;
function nitroPreviewHome() { nitroPage = nitroHasFile("index.html") ? "index.html" : Object.keys(vfs).find((n) => /\.html?$/.test(n)) || ""; nitroTrail = [nitroPage]; nitroTrailAt = 0; }
async function nitroBuild(o = {}) {
  if (!nitroIsSite()) return nitroBuildPlayground();
  if (!nitroHasFile(nitroPage)) nitroPreviewHome();
  if (!nitroPage) return { html: "<!DOCTYPE html>" + nitroBridgeTag({}) + '<body style="font:16px system-ui;color:#888;display:grid;place-items:center;height:90vh">This project has no HTML page yet.</body>', missing: [], cssFiles: new Set() };
  return nitroBuildPage(nitroPage, o);
}

/* ================= running it ================= */
let runTimeout, _nitroRunGen = 0, _nitroLocal = {}, _nitroFrames = [], _nitroCssFiles = null, _nitroPaused = !1, nitroLastDoc = null;
const nitroRunKey = () => "nitro_run_" + currentProjectId;
/* Set before a page runs, cleared when it has painted or the tab closes normally. Still there at the next start = that page froze the tab. */
const _nitroOwnMarks = new Set();
function nitroRunMark(on) { if (isEmbedMode || !currentProjectId) return; try { on ? _nitroOwnMarks.add(currentProjectId) : _nitroOwnMarks.delete(currentProjectId); on ? localStorage.setItem(nitroRunKey(), Date.now()) : localStorage.removeItem(nitroRunKey()); } catch (e) {} }
window.addEventListener("pagehide", () => nitroRunMark(!1));
function nitroFroze() { try { return !isEmbedMode && !_nitroOwnMarks.has(currentProjectId) && !!localStorage.getItem(nitroRunKey()); } catch (e) { return !1; } }
async function nitroRun(o = {}) {
  const frame = document.getElementById("liveIframe"); if (!frame) return;
  const gen = ++_nitroRunGen, project = currentProjectId, stale = () => gen !== _nitroRunGen || project !== currentProjectId;
  if (!isEmbedMode && !o.force && nitroFroze()) { _nitroPaused = !0; nitroShowPaused(!0); setWorkspaceStatus("Preview paused", "error"); return; }
  _nitroPaused = !1; nitroShowPaused(!1);
  if (_nitroLocalFor !== project) { const saved = isEmbedMode ? {} : await NitroStore.previewData(project).catch(() => ({})); if (stale()) return; _nitroLocal = saved; _nitroLocalFor = project; }
  const key = (_nitroKey = nitroNewKey()); let built; try { built = await nitroBuild({ hash: o.hash }); } catch (e) { if (stale()) return; console.error("NitroIDE: preview build failed", e); setWorkspaceStatus("Preview could not be built", "error"); return; }
  if (stale()) return;
  o.clear && clearConsole(); _nitroCssFiles = built.cssFiles; nitroLastDoc = { html: built.html, key, project }; nitroMissing(built.missing); nitroRunMark(!0);
  if (await nitroSwap(built.html, key)) { nitroPreviewBar(); nitroCompareRun(); }
}
let _nitroLocalFor = null, _nitroEarly = "";
/* Your page does not need the code editor, so it is shown while the editor is still loading. */
function nitroEarlyRun() { if (isEmbedMode || isIdeInitialized || document.hidden || _nitroEarly === currentProjectId + _nitroBase) return; _nitroEarly = currentProjectId + _nitroBase; nitroPreviewHome(); nitroRun({ clear: !0 }); }
function nitroMissing(list) {
  list.slice(0, 20).forEach((m) => logToConsole(m.bare ? `<b>${escTxt(m.u)}</b> is a package name. NitroIDE does not install npm packages: import it from a full address (for example https://esm.sh/${escTxt(m.u)}) or add an import map.` : `${escTxt(m.from)} uses <b>${escTxt(m.u)}</b>, which is not in this project.`, m.bare ? "error" : "warn", m.line || null, "jsEditor", m.line ? m.from : ""));
}
/* The new page loads behind the old one and replaces it once it has painted, so the preview never flashes empty. */
let pendingPreview = null;
function nitroSwap(html, key) {
  const old = document.getElementById("liveIframe"), box = old.parentElement, first = !_nitroFrames.length, next = first ? old : document.createElement("iframe");
  pendingPreview && pendingPreview.drop(); next.inert = !1; next.style.pointerEvents = "";
  return new Promise((done) => {
    nitroAdmit(next, key, "live"); const p = { frame: next, loaded: !1, painted: !1, over: !1, timer: 0 };
    p.drop = () => { if (p.over) return; p.over = !0; clearTimeout(p.timer); if (next !== old) { nitroDismiss(next); next.remove(); } pendingPreview === p && (pendingPreview = null); done(!1); };
    p.finish = () => {
      if (p.over || !p.loaded || !p.painted) return; p.over = !0; clearTimeout(p.timer); pendingPreview = null; nitroRunMark(!1);
      if (next !== old) { box.querySelectorAll("iframe:not(.nitro-compare)").forEach((f) => { if (f !== next) { nitroDismiss(f); f.remove(); } }); next.id = "liveIframe"; next.removeAttribute("aria-hidden"); next.classList.remove("nitro-incoming"); }
      _nitroFrames = [next]; setWorkspaceStatus("Preview updated", "saved"); nitroPreviewShown(); nitroSizePreview(); nitroLensReady(); done(!0);
    };
    pendingPreview = p;
    if (!first) { next.setAttribute("sandbox", old.getAttribute("sandbox") || ""); next.title = old.title; next.className = "nitro-incoming"; next.setAttribute("aria-hidden", "true"); }
    /* A page that never paints (hidden tab, very slow script) is shown anyway shortly after it has loaded. */
    next.addEventListener("load", () => { p.loaded = !0; p.timer = setTimeout(() => { p.painted = !0; p.finish(); }, 1500); p.finish(); }, { once: !0 });
    first || box.appendChild(next); next.srcdoc = html; first && (_nitroFrames = [next]);
  });
}
function onPreviewPainted(frame) { const p = pendingPreview; p && p.frame === frame && ((p.painted = !0), p.finish()); }
/* To the page that is showing now, if it is this project's. Never a broadcast: the frame may have gone to another website. */
function nitroPost(m) { const e = nitroLines.get(document.getElementById("liveIframe")); e && e.port && e.project === currentProjectId && e.port.postMessage(m); }
/* Throws the current page away and starts again from the files. */
function nitroRestartPreview(force) { nitroRunMark(!1); smartRun(!1, { force: force !== !1 }); }

function smartRun(manual = !1, o = {}) {
  if (!isIdeInitialized) return Promise.resolve(!1);
  manual && (nitroSignal.manual = !0); clearTimeout(runTimeout);
  setWorkspaceStatus(manual ? "Compiling..." : "Running...", "running");
  nitroSyncVfs(); nitroTrackFirstRun(manual ? "manual" : "auto");
  const saved = nitroCommitProject(), snap = manual && !isEmbedMode ? saveTimeSnapshot("compile") : null;
  nitroRun({ clear: !0, ...o }).then(() => snap && snap.then((id) => id && setTimeout(() => finalizeTimeSnapshot(id), 900)));
  return saved;
}
/* Ctrl+S, here or inside the preview: only claim "Saved" when it is true. */
async function nitroSaveAndRun() { const ok = await smartRun(!0); if (isIdeInitialized) ok ? showToast("<i class='ph-fill ph-play' style='margin-right:6px;'></i> Saved & Ran!") : nitroWarn("Ran, but NOT saved: storage is full.", 5e3); }
function nitroDelay() { return workspacePrefs.runDelay || (nitroLite() ? 900 : 500); }
function queueUpdate(pane = "all") {
  if (isRestoringSnapshot) return;
  nitroSignal.edit(pane); nitroNoteEdit(); clearTimeout(runTimeout);
  if (!document.getElementById("autoRunToggle").checked) { runTimeout = setTimeout(() => { nitroSyncVfs(); scheduleProjectSave(); }, 500); return; }
  runTimeout = setTimeout(() => { if ("css" === pane && nitroPushCss()) return; smartRun(!1); }, "css" === pane ? 150 : "all" === pane ? 200 : nitroDelay());
}
/* A CSS edit changes the styles of the running page and nothing else: no reload, no lost state. */
function nitroPushCss() {
  const f = document.getElementById("liveIframe"), name = activeFiles.css; if (!f || !f.contentWindow || !name || _nitroPaused || pendingPreview) return !1;
  nitroSyncVfs(); const gen = _nitroRunGen, project = currentProjectId;
  const done = (m) => { if (gen !== _nitroRunGen || project !== currentProjectId) return; nitroPost(m); setWorkspaceStatus("Styles updated", "saved"); nitroTrackFirstRun("auto"); nitroPreviewShown(); scheduleProjectSave(); nitroCompareCss(m); };
  if (nitroIsSite()) { if (!_nitroCssFiles || !_nitroCssFiles.has(name)) return !1; nitroCss(name, () => {}).then((css) => done({ type: "update-css", path: name, css })); return !0; }
  nitroInlineAssets(collectCSS()).then((css) => done({ type: "update-css", css: NITRO_PREVIEW_CSS + "\n" + css }));
  return !0;
}
function scheduleProjectSave() { clearTimeout(scheduleProjectSave.timer); scheduleProjectSave.timer = setTimeout(async () => { if (isEmbedMode) return; (await nitroCommitProject()) && nitroShowDirty(); }, 500); }

/* ================= listening to it =================
   A frame is trusted with exactly one project: the one it was built from. Its entry is made when it is mounted and
   thrown away, with its line, when the project is left or a newer page replaces it. Nothing here asks "which project is open?". */
let _nitroKeyAt = 0;
const nitroLines = new Map();
function nitroAdmit(frame, key, role) { const e = { frame, key, role, project: currentProjectId, site: nitroIsSite(), page: nitroPage, files: vfs, assets, port: null, asks: 0 }; nitroLines.set(frame, e); return e; }
function nitroDismiss(frame) { const e = nitroLines.get(frame); if (!e) return; nitroLines.delete(frame); e.gone = !0; if (e.port) { e.port.onmessage = null; e.port.close(); e.port = null; } }
/* Called before another project becomes the open one: every page of the old project loses its line at once, whether or not it is still visible. */
function nitroRevokePreviews() {
  _nitroRunGen++; nitroRunMark(!1); pendingPreview && pendingPreview.drop(); isIdeInitialized && (clearConsole(), clearState(!0)); [...nitroLines.keys()].forEach(nitroDismiss); nitroLastDoc = null; _nitroCssFiles = null;
  document.querySelectorAll("#outPreview iframe").forEach((f) => { if (f.classList.contains("nitro-compare")) return f.remove(); f.inert = !0; f.style.pointerEvents = "none"; });
}
window.addEventListener("message", (e) => {
  const d = e.data; if (!d || d.type !== "nitro-hello" || typeof d.key !== "string" || !e.ports || !e.ports[0]) return;
  /* The frame's origin is "null", so the window itself and the key are what is compared. A page that reloads itself may introduce itself again. */
  const who = [...nitroLines.values()].find((x) => x.key === d.key && x.frame.contentWindow === e.source); if (!who) return void e.ports[0].close();
  if (who.port) { who.port.onmessage = null; who.port.close(); }
  who.port = e.ports[0]; who.port.onmessage = (m) => { who.gone || nitroHear(who, m.data); };
});
function nitroHear(who, d) {
  if (!d || typeof d !== "object" || typeof d.type !== "string") return;
  /* Our own bridge never sends this much. A page that goes around it is cut off, so the editor stays usable. */
  const sec = Math.floor(Date.now() / 1000); if (who.sec !== sec) { who.sec = sec; who.load = 0; }
  who.load += 1e3 + (typeof d.msg === "string" ? d.msg.length : 0) + (typeof d.data === "string" ? d.data.length : 0);
  if (who.load > 4e7) { nitroDismiss(who.frame); if (who.project === currentProjectId && who.role === "live") nitroShowProblem("This page sent the editor too much at once, so its console and storage were disconnected. Compile to run it again.", { file: "", line: null }, {}); return; }
  if ("file" === d.type) return nitroAnswerFile(who, d);
  if (who.role !== "live") return;
  if ("preview-painted" === d.type) return onPreviewPainted(who.frame);
  if (who.project !== currentProjectId) return;
  if ("clear" === d.type) return clearConsole(!0);
  if ("state-watch" === d.type) return handleStateWatch(d);
  if ("storage" === d.type) return nitroKeepLocal(who, d.data);
  if ("navigate" === d.type) return nitroNavigate(d);
  if ("css-applied" === d.type) return void (window.NitroLens && NitroLens.on && NitroLens.refresh());
  if ("lens" === d.type) return void (window.NitroLens && NitroLens.receive(d));
  if ("ide-key" === d.type) {
    /* The preview may be a stranger's code: limit how often it can press keys, and never let it push out real restore points. */
    if (Date.now() - _nitroKeyAt < 700) return; _nitroKeyAt = Date.now();
    "s" === d.key && (nitroSyncVfs(), nitroSameAsLatestSnapshot() ? smartRun(!1).then((ok) => { ok ? showToast("<i class='ph-fill ph-play' style='margin-right:6px;'></i> Saved & Ran!") : nitroWarn("Ran, but NOT saved: storage is full."); }) : nitroSaveAndRun());
    "k" === d.key && toggleCmdK(); return;
  }
  if (["log", "warn", "error", "return"].includes(d.type)) {
    const n = Number.isInteger(d.line) && d.line > 0 ? d.line : null, own = "string" == typeof d.file && nitroHasFile(d.file), m = own ? { file: d.file, line: n } : n && !nitroIsSite() ? nitroMapJsLine(n) : { file: "", line: null };
    logToConsole(sanitizeConsoleHTML(String(d.msg).slice(0, 2e5)), d.type, m.line, own ? { html: "htmlEditor", css: "cssEditor", js: "jsEditor" }[nitroPane(d.file)] : /^[A-Za-z]+$/.test(d.tab || "") ? d.tab : "jsEditor", m.file);
    "error" === d.type && nitroShowProblem(String(d.msg).replace(/<[^>]*>/g, ""), m, d);
  }
}
/* What the page saved in its own localStorage. Checked again here: the page decides what it sends. */
const _nitroKeepTimers = new Map();
function nitroKeepLocal(who, data) {
  if (!data || typeof data !== "object" || Array.isArray(data)) return;
  const out = {}; let n = 0; for (const k of Object.keys(data).slice(0, 2000)) { if (typeof data[k] !== "string" || k === "__proto__") continue; n += k.length + data[k].length; if (n > 3e5) return; out[k] = data[k]; }
  _nitroLocal = out; if (isEmbedMode) return;
  const id = who.project; clearTimeout(_nitroKeepTimers.get(id)); _nitroKeepTimers.set(id, setTimeout(() => { _nitroKeepTimers.delete(id); NitroStore.setPreviewData(id, out).catch(() => {}); }, 300));
}
async function nitroClearPreviewData() { _nitroLocal = {}; await NitroStore.setPreviewData(currentProjectId, {}).catch(() => {}); smartRun(!1); showToast("The preview's saved data was cleared."); }
/* A page may ask for files of its own project, and only by a path inside it. The answer goes down its own line, so nobody else can receive it. */
function nitroAnswerFile(who, d) {
  if (!who.site || !who.port || !Number.isInteger(d.id) || typeof d.path !== "string" || d.path.length > 500) return;
  /* An endless stream of requests is not answered endlessly. */
  const t = Math.floor(Date.now() / 1000); if (who.second !== t) { who.second = t; who.asks = 0; } if (++who.asks > 400) return;
  const own = who.project === currentProjectId, files = own ? vfs : who.files, media = own ? assets : who.assets, p = nitroResolve(typeof d.page === "string" ? d.page.slice(0, 500) : who.page, d.path, files, media), a = p && media.get(p);
  p || (own && who.role === "live" && (who.missed = (who.missed || 0) + 1) < 50 && nitroMissing([{ from: who.page, u: d.path }]));
  who.port.postMessage({ type: "file", id: d.id, file: !p ? null : a ? { blob: a.data, mime: a.type } : { text: files[p], mime: { html: "text/html", json: "application/json", css: "text/css", js: "text/javascript", mjs: "text/javascript", svg: "image/svg+xml", xml: "application/xml" }[nitroExt(p)] || "text/plain" } });
}
/* A click on a link to another page of the project. */
function nitroNavigate(d) {
  if (!nitroIsSite() || typeof d.href !== "string") return;
  const to = nitroResolve(typeof d.page === "string" ? d.page : nitroPage, d.href.slice(0, 500)), hash = (d.href.split("#")[1] || "").slice(0, 200);
  if (!to || nitroPane(to) !== "html") return nitroMissing([{ from: nitroPage, u: d.href }]);
  nitroGoTo(to, hash);
}
function nitroGoTo(page, hash, step) {
  if (step) nitroTrailAt += step; else { nitroTrail = nitroTrail.slice(0, nitroTrailAt + 1).concat(page).slice(-50); nitroTrailAt = nitroTrail.length - 1; }
  nitroPage = page; nitroSyncVfs(); nitroRun({ clear: !0, hash });
}
