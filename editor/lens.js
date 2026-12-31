/* NitroLens: point at something in the preview and see the code behind it. Loaded only when it is switched on.
   It shows what can be known for certain. HTML positions come from marks added to a copy of the page, CSS positions
   from matching the browser's own rule list to your files; when the two do not agree, it says so instead of guessing. */
const NitroLens = (() => {
  /* ---- the part that runs inside the preview ---- */
  function agent() {
    const send = window.__nitroUp, up = (m) => send(Object.assign({ type: "lens" }, m)), box = document.createElement("div"), tag = document.createElement("span"), many = document.createElement("div");
    box.style.cssText = "all:initial;position:fixed;z-index:2147483646;pointer-events:none;border:1px solid #00e5ff;background:rgba(0,229,255,.12);display:none;box-sizing:border-box"; tag.style.cssText = "all:initial;position:absolute;left:-1px;top:-19px;font:11px/18px monospace;background:#00e5ff;color:#001318;padding:0 6px;white-space:nowrap"; many.style.cssText = "all:initial;position:fixed;inset:0;z-index:2147483645;pointer-events:none"; box.appendChild(tag);
    const own = (e) => e === box || e === tag || many.contains(e), label = (e) => e.tagName.toLowerCase() + (e.id ? "#" + e.id : "") + (typeof e.className === "string" && e.className.trim() ? "." + e.className.trim().split(/\s+/).slice(0, 2).join(".") : "");
    let on = !1, picked = null, sel = "";
    const place = (e) => { if (!e || !e.isConnected) return void (box.style.display = "none"); const r = e.getBoundingClientRect(); Object.assign(box.style, { display: "block", left: r.left + "px", top: r.top + "px", width: r.width + "px", height: r.height + "px" }); tag.textContent = label(e) + "  " + Math.round(r.width) + " × " + Math.round(r.height); tag.style.top = r.top < 20 ? "-1px" : "-19px"; };
    const marks = (q) => { many.textContent = ""; sel = q; if (!q) return 0; let l = []; try { l = [...document.querySelectorAll(q)].filter((e) => !own(e)); } catch (e) { return -1; } l.slice(0, 200).forEach((e) => { const r = e.getBoundingClientRect(), d = document.createElement("div"); d.style.cssText = `all:initial;position:fixed;box-sizing:border-box;border:1px dashed #00e5ff;left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px`; many.appendChild(d); }); return l.length; };
    /* Style rules in the order the browser keeps them, with a number the editor can look up. */
    const rules = (el) => { const out = []; for (const sheet of document.styleSheets) { const node = sheet.ownerNode; let list; try { list = sheet.cssRules; } catch (e) { continue; } let n = -1; const from = node && node.getAttribute ? { css: node.getAttribute("data-nitro-css"), live: node.id === "live-css-inject", inline: node.tagName === "STYLE" } : {}; if (node && node.hasAttribute && node.hasAttribute("data-nitro-scroll")) continue; const walk = (rs, ctx) => { for (const r of rs) { if (r.type === 1) { n++; let hit = !1; try { hit = el.matches(r.selectorText); } catch (e) {} if (hit) out.push({ selector: r.selectorText, body: r.style.cssText.slice(0, 1500), n, ctx, ...from }); if (r.cssRules && r.cssRules.length) walk(r.cssRules, ctx); } else if (r.cssRules) walk(r.cssRules, (r.conditionText || r.name || "").slice(0, 100)); } }; walk(list, ""); } return out.slice(-40).reverse(); };
    const WANT = ["display", "position", "width", "height", "margin", "padding", "color", "background-color", "font-family", "font-size", "font-weight", "line-height", "border", "border-radius", "gap", "flex", "grid-template-columns", "z-index", "opacity", "overflow"];
    const tell = (e) => { const c = getComputedStyle(e), r = e.getBoundingClientRect(), path = []; for (let x = e; x && x.nodeType === 1 && path.length < 12; x = x.parentElement) path.unshift(label(x)); let src = null, via = 0; for (let x = e; x && !src; x = x.parentElement, via++) src = x.getAttribute("data-nitro-at"); up({ what: "picked", name: label(e), path, at: src, own: via === 1, size: [Math.round(r.width), Math.round(r.height)], style: WANT.map((k) => [k, c.getPropertyValue(k)]), rules: rules(e), text: (e.textContent || "").trim().slice(0, 80), attrs: [...e.attributes].filter((a) => !/^data-nitro/.test(a.name)).slice(0, 12).map((a) => [a.name, a.value.slice(0, 120)]) }); };
    addEventListener("mousemove", (e) => { if (on && !picked && !own(e.target)) place(e.target); }, !0);
    addEventListener("scroll", () => { on && picked && place(picked); sel && marks(sel); }, !0); addEventListener("resize", () => { on && picked && place(picked); sel && marks(sel); });
    ["click", "mousedown", "mouseup", "pointerdown", "pointerup", "touchstart", "submit"].forEach((k) => addEventListener(k, (e) => { if (!on) return; e.preventDefault(); e.stopImmediatePropagation(); if (k === "click") { picked = e.target; place(picked); tell(picked); } }, { capture: !0, passive: !1 }));
    addEventListener("keydown", (e) => { if (!on) return; if (e.key === "Escape") { picked ? ((picked = null), place(null), up({ what: "cleared" })) : up({ what: "off" }); } if (picked && e.key === "ArrowUp" && picked.parentElement && picked !== document.documentElement) { e.preventDefault(); picked = picked.parentElement; place(picked); tell(picked); } if (picked && e.key === "ArrowDown" && picked.firstElementChild) { e.preventDefault(); picked = picked.firstElementChild; place(picked); tell(picked); } }, !0);
    window.__nitroLens = (d) => { if (d.what === "on") { on = !0; document.body.append(many, box); document.documentElement.style.cursor = "crosshair"; } if (d.what === "off") { on = !1; picked = null; box.remove(); many.remove(); document.documentElement.style.cursor = ""; } if (d.what === "again") { picked = null; place(null); } if (d.what === "match") up({ what: "matched", selector: d.selector, count: marks(d.selector) }); if (d.what === "refresh" && picked) { place(picked); tell(picked); sel && marks(sel); } };
  }

  /* ---- where start tags are, in your HTML ---- */
  /* Adds data-nitro-at="line:column" to every start tag of a copy of the page. Comments, scripts, styles and templates are left alone. */
  function mark(html, file) {
    let out = "", i = 0, line = 1, last = 0; const count = (to) => { for (let p = html.indexOf("\n", last); p >= 0 && p < to; p = html.indexOf("\n", p + 1)) { line++; last = p + 1; } };
    const re = /<!--[\s\S]*?(?:-->|$)|<(script|style|textarea|title)\b(?:"[^"]*"|'[^']*'|[^'">])*>[\s\S]*?(?:<\/\1\s*>|$)|<([a-z][a-z0-9-]*)((?:"[^"]*"|'[^']*'|[^'">])*)>/gi; let m;
    while ((m = re.exec(html))) { if (!m[2]) continue; count(m.index); const cut = m.index + 1 + m[2].length; out += html.slice(i, cut) + ` data-nitro-at="${escTxt(file)}|${line}:${m.index - last + 1}"`; i = cut; }
    return out + html.slice(i);
  }
  /* ---- where rules are, in your CSS ---- */
  const flat = (s) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\s+/g, "").replace(/::?(before|after|first-line|first-letter)/g, "::$1").replace(/["']/g, '"').toLowerCase();
  /* Style rules in source order with their line, the same order the browser lists them. */
  function rulesOf(css) {
    const out = [], stack = []; let i = 0, start = 0, line = 1, startLine = 1, fresh = !0;
    while (i < css.length) {
      const c = css[i];
      if (c === "/" && css[i + 1] === "*") { const e = css.indexOf("*/", i + 2), end = e < 0 ? css.length : e + 2; line += css.slice(i, end).split("\n").length - 1; i = end; continue; }
      if (c === '"' || c === "'") { let j = i + 1; while (j < css.length && css[j] !== c && css[j] !== "\n") j += css[j] === "\\" ? 2 : 1; i = j + 1; fresh = !1; continue; }
      if (c === "\n") line++;
      if (fresh && !/\s/.test(c)) { start = i; startLine = line; fresh = !1; }
      if (c === "{") { const head = css.slice(start, i).trim(), at = head[0] === "@", inKeys = stack.some((s) => /^@(-\w+-)?keyframes|^@font-face|^@page/i.test(s)); if (!at && head && !inKeys) out.push({ selector: head, line: startLine }); stack.push(head); fresh = !0; }
      else if (c === "}") { stack.pop(); fresh = !0; } else if (c === ";") fresh = !0;
      i++;
    }
    return out;
  }
  function findRule(r) {
    const want = flat(r.selector), look = (file, n) => { const l = rulesOf(vfs[file]), hit = l[n]; if (hit && flat(hit.selector) === want) return { file, line: hit.line, sure: !0 }; const same = l.filter((x) => flat(x.selector) === want); return same.length === 1 ? { file, line: same[0].line, sure: !0 } : same.length ? { file, line: same[0].line, sure: !1 } : null; };
    if (r.css && nitroHasFile(r.css)) return look(r.css, r.n);
    if (!r.live) return null;
    /* The playground joins its CSS files; the first rules are the preview's own scrollbar. */
    let n = r.n - 4; for (const f of Object.keys(vfs).filter((x) => x.endsWith(".css"))) { const k = rulesOf(vfs[f]).length; if (n < k) return look(f, n); n -= k; } return null;
  }

  /* ---- the panel ---- */
  let live = !1, now = null, cssTimer = 0, watching = !1;
  const panel = () => $id("lensPanel"), hint = '<p class="lens-hint">Click anything in the preview. <kbd>↑</kbd> and <kbd>↓</kbd> move to its parent or first child, <kbd>Esc</kbd> lets go.</p>';
  function show(d) {
    now = d; const m = /^(.*)\|(\d+):(\d+)$/.exec(d.at || ""), file = m && nitroHasFile(m[1]) ? m[1] : null, go = (f, l, c, t) => `<button type="button" class="lens-link" onclick="nitroGoToProblem(${nitroJsArg(f)},${l},${c})">${escTxt(t || f + ":" + l)}</button>`;
    const html = file ? (d.own ? go(file, +m[2], +m[3]) : `Made by JavaScript, inside ${go(file, +m[2], +m[3])}`) : "Made by JavaScript";
    panel().innerHTML = `<header><b>${escTxt(d.name)}</b><span>${d.size[0]} × ${d.size[1]}</span><button type="button" class="ws-btn ws-icon-btn" aria-label="Choose another element" title="Choose another element" onclick="NitroLens.again()"><i class="ph-bold ph-cursor-click"></i></button></header>
      <div class="lens-body"><p class="lens-path">${d.path.map(escTxt).join(" › ")}</p><h3>HTML</h3><p>${html}</p>
      <h3>CSS rules that match, strongest last written first</h3>${d.rules.length ? d.rules.map((r) => { const at = findRule(r); return `<div class="lens-rule"><div><code>${escTxt(r.selector)}</code>${at ? go(at.file, at.line, 1, at.file + ":" + at.line + (at.sure ? "" : " (one of several)")) : `<em>${r.inline && !r.live && !r.css ? "in the page's own &lt;style&gt;" : "from a library"}</em>`}</div>${r.ctx ? `<em>${escTxt(r.ctx)}</em>` : ""}<pre>${escTxt(r.body.replace(/;\s*/g, ";\n").trim())}</pre></div>`; }).join("") : "<p>No rule matches it. It uses the browser's defaults and what it inherits.</p>"}
      <h3>Result</h3><dl>${d.style.filter((s) => s[1] && !/^(auto|normal|none|0px|visible|static|0 1 auto|1)$/.test(s[1])).map((s) => `<dt>${escTxt(s[0])}</dt><dd>${/color/.test(s[0]) ? `<i class="lens-dot" style="background:${escTxt(s[1])}"></i>` : ""}${escTxt(s[1])}</dd>`).join("")}</dl></div>`;
  }
  /* The rule under the cursor in the CSS editor lights up everything it styles. */
  function followCss() {
    if (watching) return; watching = !0;
    cssMonaco.onDidChangeCursorPosition(() => { if (!live) return; clearTimeout(cssTimer); cssTimer = setTimeout(() => { if (!activeFiles.css || !cssMonaco.hasTextFocus()) return; const l = cssMonaco.getPosition().lineNumber, r = rulesOf(cssMonaco.getValue()).filter((x) => x.line <= l).pop(); nitroPost({ type: "lens", what: "match", selector: r ? r.selector.replace(/::?(before|after|placeholder|selection|marker|first-line|first-letter)|:(hover|focus|active|focus-visible|focus-within|visited)/g, "") : "" }); }, 120); });
  }
  return {
    get on() { return live; }, mark, rulesOf,
    start(again) { live = !0; panel().hidden = !1; $id("outPreview").classList.add("lens-on"); nitroSizePreview(); if (!again || !now) panel().innerHTML = hint; if (!again) { smartRun(!1); return; } nitroPost({ type: "lens", what: "on", code: "(" + agent.toString() + ")()" }); followCss(); },
    stop() { live = !1; now = null; panel().hidden = !0; $id("outPreview").classList.remove("lens-on"); nitroSizePreview(); nitroPost({ type: "lens", what: "off" }); smartRun(!1); },
    again() { now = null; panel().innerHTML = hint; nitroPost({ type: "lens", what: "again" }); },
    receive(d) { if (!live) return; if (d.what === "picked" && Array.isArray(d.path) && Array.isArray(d.rules) && Array.isArray(d.style) && Array.isArray(d.size)) show(d); if (d.what === "cleared") this.again(); if (d.what === "off") nitroToggleLens(!1); if (d.what === "matched") setWorkspaceStatus(d.count < 0 ? "Selector not finished" : (+d.count || 0) + (d.count === 1 ? " element matches" : " elements match"), "saved"); },
    refresh() { nitroPost({ type: "lens", what: "refresh" }); },
  };
})();
window.NitroLens = NitroLens;
