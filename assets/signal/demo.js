/* "Code takes shape", the demonstration on the homepage. Loaded when the section comes near.
   What is shown is what draws the picture: the stylesheet in the panel is the stylesheet in use, and the function in script.js is the one
   that moves the bolt. Visitors choose values, they do not type code here: that is what the editor is for. */
(() => {
  const root = document.getElementById("try"), $ = (s) => root.querySelector(s), $$ = (s) => [...root.querySelectorAll(s)];
  const lab = $(".lab"), view = $(".lab-view"), host = $(".lab-host"), panel = $(".lab-code"), tag = $(".lab-tag"), note = $(".lab-note"), tip = $(".lab-tip"), lens = $(".lab-lens"), replay = $(".lab-replay"), depth = $(".lab-depth input"), open = $(".lab-open");
  const VERSION = window.NITRO_SCRIPT_VERSION || "320", EDITOR = open.getAttribute("href"), NAME = { html: "index.html", css: "style.css", js: "script.js" };
  const button = (text, act) => { const b = document.createElement("button"); b.type = "button"; b.textContent = text; b.addEventListener("click", act); return b; };
  const say = (...parts) => { note.replaceChildren(...parts); note.hidden = !parts.length; };
  const script = (src) => new Promise((ok, no) => { const s = document.createElement("script"); s.src = src; s.onload = ok; s.onerror = () => no(new Error(src)); document.head.append(s); });
  const within = (ms, test) => new Promise((ok, no) => { const end = performance.now() + ms, look = () => (test() ? ok() : performance.now() > end ? no(new Error("late")) : setTimeout(look, 50)); look(); });

  /* ---------- the project ---------- */
  const PAGE = `
/* The page around it */
:root {
  --size: min(200px, 48vmin); /* fits into small windows */
}

body {
  margin: 0;
}

.scene {
  --paper: #07090c;
  --floor: #182b35;
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  overflow: hidden;
  background: radial-gradient(46% 15% at 50% 84%, var(--floor), transparent), var(--paper);
  touch-action: pan-y;
}

.bolt {
  cursor: grab;
}

.bolt:focus-visible {
  outline: 2px solid #35dcf2;
  outline-offset: 10px;
}
`;
  /* On a light page the paper is light, and the brightest metal is a little darker, or its edge would be lost. */
  const LIGHT = [["--paper: #07090c", "--paper: #eef1f4"], ["--floor: #182b35", "--floor: #c3d2da"], ["--frame: #2c343b, #56616a, #a5b0b8, #ffffff, #6b7780, #323b42, #8b969f, #dde4e8, #ffffff", "--frame: #2c343b, #56616a, #94a0a9, #d3dae0, #626e77, #323b42, #7f8b94, #bfc8ce, #d3dae0"], ["--frame: #353c43, #66707a, #bac3ca, #ffffff, #7c8790, #3d464d, #9ba5ae, #eef2f4, #ffffff", "--frame: #353c43, #66707a, #a0aab2, #d5dbe0, #707b84, #3d464d, #8b959e, #c4ccd2, #d5dbe0"], ["--light: #4fe3f7", "--light: #007f9c"]];
  const MATERIALS = { crystal: ["Crystal", "linear-gradient(135deg,#d3dae0 22%,#0878a0 24% 50%,#2fd0ee 52% 76%,#6b7780 78%)"], titanium: ["Titanium", "linear-gradient(135deg,#fff,#66707a 48%,#3d464d 52%,#bac3ca)"], ceramic: ["Ceramic", "linear-gradient(135deg,#cd9433 22%,#fffdf8 24% 76%,#94641a 78%)"], wireframe: ["Wireframe", "linear-gradient(135deg,transparent 44%,#35bcd2 46% 54%,transparent 56%)"] };
  const PARTS = { frame: "Frame", body: "Crystal", core: "Light" };

  async function start() {
    const got = await fetch("/assets/signal/bolt.css?v=" + VERSION); if (!got.ok) throw new Error("style"); const LOOK = await got.text(); if (!/--depth: 1;/.test(LOOK)) throw new Error("style");
    const there = () => typeof NitroBolt !== "undefined"; await within(4000, there).catch(() => script("/assets/signal/bolt.js?v=" + VERSION + "&again").then(() => within(1000, there)));
    const B = NitroBolt; let stage = "html", material = "crystal", inspecting = false, light = document.documentElement.classList.contains("light-mode"), chosen = null;

    const deep = () => Math.max(0, Math.min(1.8, +depth.value || 0));
    /* seen: with the outlines or the opened layers of the moment. The files for the editor are without them. */
    function files(seen) {
      const bare = seen && stage === "html" && !inspecting, inner = B.html.trim().replace("bolt crystal", "bolt " + material + (bare ? " edges" : "")).split("\n").map((l) => "  " + l).join("\n");
      let css = LOOK.replace(/--depth: 1;( +)/, (m, gap) => "--depth: " + deep() + ";" + gap.slice(String(deep()).length - 1)) + PAGE; if (light) for (const [a, b] of LIGHT) css = css.replace(a, b);
      if (inspecting && seen) css = css.replace("--spread: 0;", "--spread: 1;"); else if (bare) css = css.replace("--spread: 0;  ", "--spread: 0.5;");
      return { html: '<main class="scene">\n' + inner + "\n</main>\n", css, js: B.live.toString() + '\n\nlive(document.querySelector(".scene"), {\n  turn: 46,  // degrees to each side\n  tilt: 24,  // degrees up and down\n  pull: 46,  // a strong spring is quick\n  drag: 9,   // little drag lets it swing\n});\n' };
    }

    /* ---------- the picture ---------- */
    const shadow = host.shadowRoot || host.attachShadow({ mode: "open" }), sheet = document.createElement("style"), extra = document.createElement("style"), holder = document.createElement("div");
    extra.textContent = ".picking .facet:not(.on){opacity:.24}.facet{transition:--body .01s var(--late),--frame .01s var(--late),opacity .25s}.inspect .bolt,.inspect .facet{cursor:crosshair}.drag .bolt{transition:none}@media (prefers-reduced-motion:reduce){.facet{transition:none}}";
    let now = files(true); sheet.textContent = now.css; holder.innerHTML = now.html; const scene = holder.firstElementChild; shadow.replaceChildren(sheet, extra, scene);
    const bolt = scene.querySelector(".bolt"), live = B.live(scene, { turn: 46, tilt: 24, pull: 46, drag: 9 }), parts = live.facets.map((f) => f.el);
    function refresh() { now = files(true); if (sheet.textContent !== now.css) sheet.textContent = now.css; for (const k in MATERIALS) bolt.classList.toggle(k, k === material); bolt.classList.toggle("edges", stage === "html" && !inspecting); if (B.calm.matches) live.draw(); pack.soon && pack.soon(); }

    /* ---------- the code: only the lines that matter now, with their real numbers ---------- */
    const esc = (s) => s.replace(/[&<]/g, (c) => (c === "&" ? "&amp;" : "&lt;")), TOKENS = {
      html: [/(<!--.*?-->)|(<\/?[\w-]+|\/?>)|([\w-]+)(?==)|("[^"]*")/g, ["c", "s", "p", "n"]],
      css: [/(\/\*.*?\*\/|\/\*.*$|^.*\*\/)|(^[^\s{}:;][^{}:;]*(?=[:\s]*[\w()-]*\s*\{)|^@[\w-]+)|(^\s+(?:--)?[\w-]+(?=:))|(#[\da-f]{3,8}\b|-?\b\d*\.?\d+(?:[a-z%]+)?)/gi, ["c", "s", "p", "n"]],
      js: [/(\/\/.*|\/\*.*?\*\/)|(\b(?:const|let|of|function|return|if|else|for|new|true|false|null)\b)|(\b[\w$]+(?=\())|("[^"]*"|\b\d+(?:\.\d+)?\b)/g, ["c", "s", "f", "n"]],
    };
    const colour = (f, l) => { const [re, kinds] = TOKENS[f]; let at = 0, h = ""; l.replace(re, (m, a, b, c, d, i) => { h += esc(l.slice(at, i)) + `<i class="${kinds[[a, b, c, d].findIndex((x) => x !== undefined)]}">${esc(m)}</i>`; at = i + m.length; return m; }); return h + esc(l.slice(at)) || " "; };
    const lines = (f) => now[f].replace(/\n$/, "").split("\n"), one = (n) => [n, n];
    /* from a line to the end of what it opens */
    const block = (f, test) => { const l = lines(f), a = l.findIndex(test), pad = a < 0 ? "" : /^\s*/.exec(l[a])[0]; return a < 0 ? [0, 0] : [a, a + l.slice(a).findIndex((x) => x.startsWith(pad + "}"))]; };
    let shown = [];
    function print(list) {
      shown = list; panel.replaceChildren();
      for (const { f, on, also = [] } of list) {
        const l = lines(f), keep = [...on, ...also].map((r) => [...r]).sort((a, b) => a[0] - b[0]), join = []; for (const r of keep) { const z = join[join.length - 1]; z && r[0] <= z[1] + 3 ? (z[1] = Math.max(z[1], r[1])) : join.push(r); }
        if (list.length > 1) { const p = document.createElement("p"); p.textContent = NAME[f]; panel.append(p); }
        const row = (i) => { const c = document.createElement("code"); c.dataset.n = i + 1; c.dataset.f = f; c.innerHTML = colour(f, l[i]); c.classList.toggle("on", on.some((r) => i >= r[0] && i <= r[1])); return c; };
        const fold = (a, b) => { if (a > b) return; if (b - a < 1) return panel.append(row(a)); const x = button("⋯ " + (b - a + 1) + " lines", () => { take(); const first = row(a); x.replaceWith(first, ...Array.from({ length: b - a }, (_, i) => row(a + 1 + i))); panel.focus({ preventScroll: true }); }); x.className = "fold"; panel.append(x); };
        let at = 0; for (const [a, b] of join) { fold(at, a - 1); for (let i = a; i <= b; i++) panel.append(row(i)); at = b + 1; } fold(at, l.length - 1);
      }
      panel.scrollLeft = 0; const first = panel.querySelector(".on"); panel.scrollTop = first ? Math.max(0, first.offsetTop - panel.offsetTop - 60) : 0;
    }
    /* what each moment is about */
    const SHOW = {
      html: () => { const l = lines("html"), marks = l.flatMap((x, i) => (/<!--/.test(x) ? [[i, i + 1]] : [])); return [{ f: "html", on: [one(1)], also: [[0, 1], ...marks, [l.length - 2, l.length - 1]] }]; },
      material: () => [{ f: "css", on: [block("css", (l) => l === "." + material + " {")], also: [block("css", (l) => l === ".bolt {")] }],
      depth: () => { const n = lines("css").findIndex((l) => /^ {2}--depth:/.test(l)); return [{ f: "css", on: [one(n)], also: [block("css", (l) => l === ".bolt {"), block("css", (l) => l === "." + material + " {")] }]; },
      move: () => { const s = block("js", (l) => /function step\(/.test(l)); return [{ f: "js", on: [[s[0] + 5, s[0] + 9]], also: [one(0), block("js", (l) => /^live\(/.test(l))] }]; },
      hand: () => [{ f: "js", on: [block("js", (l) => /if \(held\) \{/.test(l))], also: [block("js", (l) => /function release\(/.test(l))] }],
      charge: () => [{ f: "js", on: [block("js", (l) => /function charge\(/.test(l))], also: [block("js", (l) => /function pulse\(/.test(l))] }],
    };

    /* ---------- a part: which line made it, which rules draw it ----------
       Lines are counted in the file on show, rules are asked from the browser, so both are right after every change. */
    const names = (e) => [...e.classList].filter((c) => c !== "facet" && c !== "on" && c !== "back"), kind = (e) => names(e)[0];
    const lineOf = (e) => { let n = -1; return lines("html").findIndex((l) => /<i class=/.test(l) && ++n === parts.indexOf(e)); };
    const rulesOf = (e) => names(e).reverse().map((n) => "." + n).filter((s) => [...sheet.sheet.cssRules].some((r) => r.selectorText === s && e.matches(s))).map((s) => block("css", (l) => l === s + " {"));
    function choose(e, quiet) {
      parts.forEach((p) => p.classList.toggle("on", p === e)); chosen = e; bolt.classList.toggle("picking", !!e); tag.hidden = true; $$(".lab-parts button").forEach((b) => b.setAttribute("aria-pressed", !!e && kind(e) === b.dataset.part));
      if (!e) { tip.hidden = true; return; }
      const f = live.facets[parts.indexOf(e)], l = lineOf(e), rules = rulesOf(e), own = document.createElement("b"); own.textContent = "." + names(e).join(".");
      if (!quiet) print(inspecting ? [{ f: "html", on: [one(l)], also: [one(Math.max(0, l - 1)), one(l + 1)] }, { f: "css", on: rules.slice(0, 1), also: rules.slice(1) }] : [{ f: "html", on: [one(l)], also: SHOW.html()[0].also }]);
      if (!inspecting) return;
      const slope = Math.round((Math.atan(Math.hypot(f.sx, f.sy) * deep()) * 180) / Math.PI), sees = Math.round((parseFloat(getComputedStyle(e).getPropertyValue("--u")) || 0) * 100);
      tip.replaceChildren(own, document.createTextNode(" " + NAME.html + ":" + (l + 1) + ", " + NAME.css + ":" + (rules[0][0] + 1) + ". " + (f.core ? "The light between both halves, in --light." : "Slopes " + slope + "°, so it mirrors --" + kind(e) + " at " + sees + "%."))); tip.hidden = false;
      point();
    }
    /* A line from the part to its name. The part itself tells where it is on the screen. */
    function point() {
      clearTimeout(point.t); if (!chosen || !inspecting) return;
      const wait = bolt.getAnimations().length || speedy() ? 120 : 0; if (wait) return void (point.t = setTimeout(point, wait));
      const f = live.facets[parts.indexOf(chosen)], dot = document.createElement("b"), s = getComputedStyle(chosen), o = s.transformOrigin.split(" "), k = bolt.offsetWidth / 190; dot.style.cssText = `position:absolute;left:${parseFloat(o[0]) + (f.core ? 20 : f.mx * f.side) * k}px;top:${parseFloat(o[1]) + (f.core ? 20 : f.my) * k}px;width:0;height:0`; chosen.append(dot);
      const d = dot.getBoundingClientRect(), v = view.getBoundingClientRect(); dot.remove(); const px = d.left - v.left, py = d.top - v.top;
      tag.innerHTML = '<svg aria-hidden="true"><path/><circle r="3.5"/></svg><span></span>'; const name = tag.querySelector("span"); name.textContent = "." + names(chosen).slice(-1)[0]; tag.hidden = false;
      const right = px > v.width / 2, w = name.offsetWidth, ly = Math.max(24, Math.min(v.height - 150, py - 54)), lx = right ? v.width - w - 14 : 14, end = right ? lx : lx + w, bend = right ? end - 22 : end + 22; name.style.left = lx + "px"; name.style.top = ly - 14 + "px";
      const c = tag.querySelector("circle"); c.setAttribute("cx", px); c.setAttribute("cy", py); tag.querySelector("path").setAttribute("d", `M${px} ${py}L${bend} ${ly}H${end}`);
    }
    let pose = ""; const speedy = () => { const t = parts[parts.length - 1].style.transform, moved = t !== pose; pose = t; return moved; };
    addEventListener("resize", () => { tag.hidden = true; point(); }, { passive: true });

    /* ---------- the stage on show ---------- */
    function show(name, what) {
      if (chosen) choose(null); say(); stage = name; lab.dataset.stage = name; $$("[role=tab]").forEach((b) => { const on = b.dataset.stage === name; b.setAttribute("aria-selected", on); b.tabIndex = on ? 0 : -1; on && panel.setAttribute("aria-labelledby", b.id); });
      refresh(); print(SHOW[what || { html: "html", css: "material", js: "move" }[name]]());
    }
    const calmDown = () => { bolt.classList.remove("charged"); bolt.setAttribute("aria-pressed", "false"); };
    function inspect(want) {
      if (want === inspecting) return; choose(null); inspecting = want; live.free = !want; lens.setAttribute("aria-pressed", want); scene.classList.toggle("inspect", want); $(".lab-materials").hidden = want; $(".lab-depth").hidden = want; $(".lab-parts").hidden = !want; calmDown();
      if (!want) { show(stage === "html" ? "css" : stage); live.home(); return; }
      refresh(); live.aim(-10, -30); print(SHOW.html()); const first = () => inspecting && !chosen && choose(parts.find((p) => p.matches(".body.tail"))); B.calm.matches ? first() : setTimeout(first, 700);
    }

    /* ---------- playing by itself: a small state machine ----------
       at: the step, left: what remains of it. Out of sight or in a hidden tab it stops the clock and later goes on from there.
       Whoever touches anything takes over: then it never moves by itself again, until Replay. */
    const STEPS = [
      ["html", 1500, () => { calmDown(); show("html"); }],
      ["css", 1800, () => { show("css"); live.pulse(); }],
      ["js", 700, () => { show("js"); live.push(0, 520); }],
      ["js", 1000, () => { live.charge(); }],
      ["js", 500, () => { calmDown(); live.push(0, -160); }],
    ];
    const film = { at: -1, left: 0, since: 0, timer: 0, on: false, bar: null };
    const seen = { view: false }, bars = Object.fromEntries($$("[role=tab]").map((b) => [b.dataset.stage, b.querySelector("i")]));
    function enter(i) {
      film.at = i; if (i >= STEPS.length) return end(); const [name, ms, act] = STEPS[i]; film.left = ms; act();
      if (i === 0 || STEPS[i - 1][0] !== name) { film.bar && film.bar.cancel(); const all = STEPS.filter((s) => s[0] === name).reduce((n, s) => n + s[1], 0); film.bar = bars[name].animate([{ transform: "scaleX(0)" }, { transform: "none" }], { duration: all, fill: "both" }); film.bar.pause(); }
      go();
    }
    const playing = () => film.at >= 0 && film.at < STEPS.length;
    function go() { if (film.on || !playing() || !seen.view || document.hidden) return; film.on = true; film.since = performance.now(); film.bar && film.bar.play(); film.timer = setTimeout(() => { film.on = false; enter(film.at + 1); }, film.left); }
    function hold() { if (!film.on) return; film.on = false; clearTimeout(film.timer); film.bar && film.bar.pause(); film.left = Math.max(80, film.left - (performance.now() - film.since)); }
    function end() { clearTimeout(film.timer); film.on = false; film.at = STEPS.length; film.bar && film.bar.cancel(); film.bar = null; }
    function take() { end(); }
    document.addEventListener("visibilitychange", () => (document.hidden ? hold() : go()));
    new IntersectionObserver((x) => { seen.view = x[x.length - 1].isIntersecting; if (!seen.view) return hold(); if (film.at < 0 && !B.calm.matches) enter(0); else go(); }, { threshold: 0.35 }).observe(view);

    /* ---------- by hand ---------- */
    $$("[role=tab]").forEach((b) => { b.addEventListener("click", () => { take(); if (inspecting) inspect(false); calmDown(); show(b.dataset.stage); if (b.dataset.stage === "css") live.pulse(); }); b.addEventListener("keydown", (e) => { const all = $$("[role=tab]"), d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!d) return; e.preventDefault(); const t = all[(all.indexOf(b) + d + 3) % 3]; t.click(); t.focus(); }); });
    $(".lab-materials").replaceChildren(...Object.entries(MATERIALS).map(([k, [label, look]]) => { const b = button(label, () => { take(); material = k; $$(".lab-materials button").forEach((x) => x.setAttribute("aria-pressed", x === b)); show("css"); live.pulse(); }); b.dataset.material = k; b.setAttribute("aria-pressed", k === material); b.style.setProperty("--swatch", look); return b; }));
    $(".lab-parts").replaceChildren(...Object.entries(PARTS).map(([k, label]) => { const b = button(label, () => { take(); const all = parts.filter((p) => kind(p) === k).sort((x, y) => x.classList.contains("back") - y.classList.contains("back")); choose(all[(all.indexOf(chosen) + 1) % all.length]); }); b.dataset.part = k; return b; }));
    depth.addEventListener("input", () => { take(); scene.classList.add("drag"); if (stage !== "css") show("css", "depth"); else { refresh(); print(SHOW.depth()); } live.draw(); depth.setAttribute("aria-valuetext", "Depth " + deep()); });
    depth.addEventListener("change", () => scene.classList.remove("drag"));
    lens.addEventListener("click", () => { take(); inspect(!inspecting); });
    root.addEventListener("keydown", (e) => { if (e.key === "Escape" && inspecting) { inspect(false); lens.focus(); } });
    replay.addEventListener("click", () => { end(); if (inspecting) inspect(false); live.home(); if (seen.view) enter(0); else film.at = -1; });
    const at = (ev) => { const e = ev.composedPath().find((x) => parts.includes(x)); return e || null; };
    scene.addEventListener("pointermove", (ev) => { if (ev.pointerType === "touch" || playing()) return; const e = at(ev); if (e && e !== chosen && (inspecting || (stage === "html" && !ev.buttons))) choose(e); });
    scene.addEventListener("click", (ev) => { const e = at(ev); if (inspecting && e) choose(e); });
    let from = null; scene.addEventListener("pointerdown", (ev) => { take(); from = [ev.clientX, ev.clientY]; });
    scene.addEventListener("pointermove", (ev) => { if (from && !inspecting && Math.hypot(ev.clientX - from[0], ev.clientY - from[1]) > 6) { from = null; show("js", "hand"); } });
    scene.addEventListener("pointerup", () => { from = null; });
    bolt.addEventListener("keydown", (e) => { if (/^(Arrow|Enter| )/.test(e.key)) { take(); if (!inspecting && /^Arrow/.test(e.key)) show("js", "move"); } }, true);
    new MutationObserver(() => { if (!inspecting && bolt.classList.contains("charged") !== lit) { lit = !lit; if (!lit) return; if (stage !== "js") show("js", "charge"); else print(SHOW.charge()); } }).observe(bolt, { attributes: true, attributeFilter: ["class"] }); let lit = false;
    new MutationObserver(() => { const l = document.documentElement.classList.contains("light-mode"); if (l !== light) { light = l; refresh(); if (!chosen) print(shown); } }).observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });

    /* ---------- on to the real thing ----------
       The link always carries the project as it is now, so a new tab, a middle click and "copy link" work like a normal click. */
    function pack() {
      clearTimeout(pack.t); if (!window.LZString) return false; const f = files(false), text = JSON.stringify({ name: "The Living Signal", vfs: Object.fromEntries(Object.keys(NAME).map((k) => [NAME[k], f[k]])), activeFiles: {}, cdnLinks: [] });
      try { const code = LZString.compressToEncodedURIComponent(text); if (LZString.decompressFromEncodedURIComponent(code) !== text) throw 0; open.href = EDITOR + "#code=" + code; return true; } catch (e) { open.removeAttribute("href"); return false; }
    }
    pack.soon = () => { clearTimeout(pack.t); pack.t = setTimeout(pack, 200); };
    function lost() {
      say(document.createTextNode("Your version could not be put into a link."), button("Try again", () => ready(true)), button("Download it", () => { const f = files(false), a = document.createElement("a"); a.href = URL.createObjectURL(new Blob(["<!DOCTYPE html>\n<html lang=\"en\">\n<head>\n<meta charset=\"utf-8\">\n<title>The Living Signal</title>\n<style>\n" + f.css + "</style>\n</head>\n<body>\n" + f.html + "<script>\n" + f.js + "<\/script>\n</body>\n</html>\n"], { type: "text/html" })); a.download = "living-signal.html"; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); }), button("Open the editor without it", () => { location.href = EDITOR; }));
    }
    const ready = async (loud) => { try { if (!window.LZString) await script("/vendor/lz-string/lz-string.min.js"); } catch (e) {} const ok = pack(); if (loud) ok ? say() : lost(); return ok; };
    for (const ev of ["pointerdown", "focus", "contextmenu"]) open.addEventListener(ev, () => { pack(); });
    open.addEventListener("click", (e) => { if (pack()) return; e.preventDefault(); lost(); });
    open.removeAttribute("href"); open.setAttribute("role", "link"); open.tabIndex = 0; open.addEventListener("keydown", (e) => { if (e.key === "Enter" && !open.hasAttribute("href")) open.click(); });

    show(B.calm.matches ? "js" : "html"); if (B.calm.matches) end(); lab.classList.add("ready"); lab.classList.remove("failed"); ready();
  }
  /* ---------- if something is missing ---------- */
  function broken() {
    lab.classList.add("failed"); const hero = document.querySelector(".hero-bolt .bolt"); if (!host.shadowRoot && hero && !host.firstChild) { const copy = hero.cloneNode(true); ["role", "tabindex", "aria-label", "aria-pressed"].forEach((a) => copy.removeAttribute(a)); copy.setAttribute("aria-hidden", "true"); host.append(copy); }
    say(document.createTextNode("This example could not be started."), button("Try again", () => { say(); host.replaceChildren(); start().catch(broken); }));
  }
  start().catch(broken);
})();
