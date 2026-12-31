/* The lightning bolt of the homepage. Its look is in bolt.css. The hero uses it, the demonstration below uses it,
   and "Open in NitroIDE" hands out the same stylesheet and the function below word for word. */
const NitroBolt = (() => {
const calm = matchMedia("(prefers-reduced-motion: reduce)");

function live(scene, feel, area = scene) {
  const bolt = scene.querySelector(".bolt"), look = getComputedStyle(bolt);
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  const rest = { x: -12, y: -28 };
  const now = { ...rest }, goal = { ...rest }, speed = { x: 0, y: 0 };
  let frame = 0, last = 0, held = null, dragged = false, slow = 0;

  // What the stylesheet says about each facet. Read once, not in every picture.
  const facets = [...bolt.querySelectorAll(".facet")].map((el) => {
    const css = getComputedStyle(el), n = (name) => +css.getPropertyValue("--" + name);
    return { el, core: el.matches(".core"), side: n("side"), sx: n("sx"), sy: n("sy"), z: n("z"),
      ex: n("ex"), ey: n("ey"), ez: n("ez"), mx: n("mx"), my: n("my"), mz: n("mz"), light: -1, order: 0, shown: null };
  });

  // Turns every facet with the bolt, hides what looks away, and moves the light.
  function draw() {
    const depth = +look.getPropertyValue("--depth"), spread = +look.getPropertyValue("--spread");
    const unit = bolt.offsetWidth / 190, far = 893 * unit, through = spread > 0.01 || bolt.matches(".edges, .wireframe");
    const cx = Math.cos(now.x * Math.PI / 180), sx = Math.sin(now.x * Math.PI / 180);
    const cy = Math.cos(now.y * Math.PI / 180), sy = Math.sin(now.y * Math.PI / 180);
    const turn = (x, y, z) => {
      const deep = z * cy - x * sy;
      return [x * cy + z * sy, y * cx - deep * sx, y * sx + deep * cx];
    };
    for (const f of facets) {
      const a = f.sx * depth, b = f.sy * depth, long = f.side / Math.hypot(1, a, b);
      const way = turn(-a * long, -b * long, long);
      const mid = turn((f.mx + f.ex * spread) * unit, (f.my + f.ey * spread) * unit, (f.mz * depth + f.ez * spread) * unit);
      const shown = f.core ? spread > 0.01 : through || way[2] * (far - mid[2]) > way[0] * mid[0] + way[1] * mid[1];
      if (shown !== f.shown) f.el.style.visibility = (f.shown = shown) ? "visible" : "hidden";
      if (!shown) continue;
      if (f.core) f.el.style.opacity = 0.45 + 0.55 * look.getPropertyValue("--glow");
      const move = turn(f.ex * spread * unit, f.ey * spread * unit, (f.z * depth + f.ez * spread) * unit);
      f.el.style.transform = matrix([turn(f.side, 0, a * f.side), turn(0, 1, b), turn(0, 0, 1), move], far);
      const order = Math.round(mid[2] / unit) + 300;
      if (order !== f.order) f.el.style.zIndex = f.order = order;
      const light = Math.max(0, Math.min(1, 0.5 - way[1] * 0.55 - way[0] * 0.42));
      if (!f.core && Math.abs(light - f.light) > (slow > 8 ? 0.05 : 0.012)) f.el.style.setProperty("--u", (f.light = light).toFixed(3));
    }
  }

  function matrix(columns, far) {
    return "matrix3d(" + columns.map((c, i) => [c[0].toFixed(4), c[1].toFixed(4), c[2].toFixed(4), ((i > 2) - c[2] / far).toFixed(7)]) + ")";
  }

  // A spring pulls the bolt towards the goal, drag slows it down.
  // Small equal steps keep it right on a slow computer too. Nothing runs while it rests.
  function step(time) {
    const passed = Math.max(0, Math.min((time - last) / 1000, 0.15));
    let moving = bolt.getAnimations().length > 0;
    slow = passed > 0.034 ? Math.min(20, slow + 1) : Math.max(0, slow - 1);
    last = Math.max(last, time);
    for (const axis of ["x", "y"]) {
      for (let left = passed; left > 0; left -= 0.016) {
        const t = Math.min(left, 0.016);
        speed[axis] += ((goal[axis] - now[axis]) * feel.pull - speed[axis] * feel.drag) * t;
        now[axis] += speed[axis] * t;
      }
      if (Math.abs(goal[axis] - now[axis]) + Math.abs(speed[axis]) > 0.05) moving = true;
    }
    if (!moving) settle();
    draw();
    frame = moving ? requestAnimationFrame(step) : 0;
  }

  function settle() {
    speed.x = speed.y = 0;
    goal.y -= laps();
    Object.assign(now, goal);
  }

  // Whole turns, so that the way back is never the long way.
  function laps() {
    return 360 * Math.round(goal.y / 360);
  }

  function wake() {
    if (calm.matches) {
      settle();
      draw();
    } else if (!frame) {
      last = performance.now();
      frame = requestAnimationFrame(step);
    }
  }

  function aim(x, y) {
    goal.x = x;
    goal.y = y;
    wake();
  }

  function push(x, y) {
    if (calm.matches) return;
    speed.x += x;
    speed.y += y;
    wake();
  }

  // Hold it and it follows the hand. Otherwise it looks at the pointer.
  function follow(event) {
    if (!api.free) return;
    if (held) {
      const x = event.clientX - held.x, y = event.clientY - held.y;
      if (Math.hypot(x, y) > 6) dragged = true;
      return aim(limit((held.tilt - y * 0.4) / 60) * 60, held.turn + x * 0.7);
    }
    if (calm.matches || !feel.turn || event.pointerType === "touch") return;
    const box = scene.getBoundingClientRect();
    const x = (event.clientX - box.left - box.width / 2) / (area.clientWidth / 2);
    const y = (event.clientY - box.top - box.height / 2) / (area.clientHeight / 2);
    aim(-limit(y) * feel.tilt, laps() + limit(x) * feel.turn);
  }

  function limit(n) {
    return Math.max(-1, Math.min(1, n));
  }

  function grab(event) {
    dragged = false;
    if (!api.free || event.button) return;
    held = { x: event.clientX, y: event.clientY, tilt: now.x, turn: now.y };
    if (event.isTrusted) scene.setPointerCapture(event.pointerId);
  }

  // Let go: a fast hand sends it round, then it comes to rest facing you.
  function release() {
    if (!held) return;
    held = null;
    aim(rest.x, rest.y + 360 * Math.round((now.y + speed.y * 0.3 - rest.y) / 360));
  }

  function home() {
    if (api.free && !held) aim(rest.x, laps() + rest.y);
  }

  // A press charges the bolt: it opens a gap and the light comes out.
  function charge() {
    if (!api.free || dragged) return;
    const on = bolt.classList.toggle("charged");
    bolt.setAttribute("aria-pressed", on);
    pulse();
    push(0, on ? 260 : -160);
    wake();
  }

  // One highlight travels through.
  function pulse() {
    bolt.classList.remove("signal");
    void bolt.offsetWidth;
    bolt.classList.add("signal");
    clearTimeout(pulse.end);
    pulse.end = setTimeout(() => bolt.classList.remove("signal"), 1100);
  }

  function keys(event) {
    const way = { ArrowLeft: [0, -30], ArrowRight: [0, 30], ArrowUp: [12, 0], ArrowDown: [-12, 0] }[event.key];
    dragged = false;
    if (event.key === "Enter" || event.key === " ") charge();
    else if (way && api.free) aim(limit((goal.x + way[0]) / 60) * 60, goal.y + way[1]);
    else return;
    event.preventDefault();
  }

  const api = { free: true, feel, aim, push, pulse, home, charge, draw, facets };
  area.addEventListener("pointermove", follow, { passive: true });
  area.addEventListener("pointerleave", home);
  scene.addEventListener("pointerdown", grab);
  scene.addEventListener("pointerup", release);
  scene.addEventListener("pointercancel", release);
  scene.addEventListener("click", charge);
  bolt.addEventListener("transitionrun", (event) => event.target === bolt && wake());
  bolt.addEventListener("keydown", keys);
  bolt.addEventListener("blur", home);
  bolt.tabIndex = 0;
  bolt.setAttribute("role", "button");
  bolt.setAttribute("aria-label", "Lightning bolt. Press to charge it, turn it with the arrow keys");
  bolt.setAttribute("aria-pressed", "false");
  if (window.ResizeObserver) new ResizeObserver(draw).observe(bolt);
  draw();
  return api;
}

/* ---------- the arrival, homepage hero only ----------
   First the twelve parts of the frame fly in from outside the window and lock into one. Then the crystal comes, waits a moment in front of
   and behind its frame, and is pressed in. It is a copy above the page that takes no clicks. The real bolt lies under it, hidden, and
   appears when the copy goes. */
const FAR = 893;
function assemble(scene) {
  const bolt = scene.querySelector(".bolt"), sky = document.createElement("div"), box = scene.getBoundingClientRect(), k = bolt.offsetWidth / 190, far = FAR * k;
  const VW = document.documentElement.clientWidth, VH = innerHeight, reach = Math.hypot(bolt.offsetWidth, bolt.offsetHeight) * 0.75, mid = [box.left + box.width / 2, box.top + box.height / 2];
  const copy = scene.cloneNode(true); copy.style.cssText = `position:absolute;left:${box.left}px;top:${box.top + scrollY}px;width:${box.width}px;height:${box.height}px;margin:0`; copy.inert = true;
  sky.className = "bolt-flight"; sky.setAttribute("aria-hidden", "true"); sky.style.height = Math.max(VH, box.bottom + scrollY) + "px"; sky.append(copy); document.body.append(sky);
  const END = 2300, runs = [];
  /* where a facet stands, without the perspective: closed, or moved out of the bolt by so many units */
  const stand = (f, out) => { const m = new DOMMatrix().rotateSelf(-12, 0, 0).rotateSelf(0, -28, 0).translateSelf(0, 0, (f.z + out) * k); return m.multiplySelf(new DOMMatrix([f.side, 0, f.sx * f.side, 0, 0, 1, f.sy, 0, 0, 0, 1, 0, 0, 0, 0, 1])).toString(); };
  const css = (e, n) => +getComputedStyle(e).getPropertyValue("--" + n);
  [...copy.querySelectorAll(".facet:not(.core)")].forEach((e, n) => {
    e.style.visibility = "visible"; const frame = e.classList.contains("frame"), f = { side: css(e, "side"), sx: css(e, "sx"), sy: css(e, "sy"), z: css(e, "z") }, i = n % 14, j = frame ? i : i - 6;
    /* each part comes from the side of the window it belongs to, the ones behind from the opposite side */
    const a = Math.atan2(css(e, "my") || 1, css(e, "mx")) + (f.side < 0 ? Math.PI : 0) + ((j % 3) - 1) * 0.4, ux = Math.cos(a), uy = Math.sin(a);
    const deep = (frame ? -150 : 230) * k, size = reach * (far / (far - Math.max(deep, 0) - reach)), side = (u, from, to) => (u > 0.05 ? (to - from + size) / u : u < -0.05 ? (from + size) / -u : 1e6);
    const way = Math.min(side(ux, mid[0], VW), side(uy, mid[1], VH)) * ((far - deep) / far) + 40, axis = `${uy.toFixed(2)},${(-ux).toFixed(2)},${j % 2 ? 0.4 : -0.4}`, spin = frame ? 130 : 95;
    const at = (d, z, deg, m) => `perspective(${far}px) translate3d(${(ux * d).toFixed(1)}px,${(uy * d).toFixed(1)}px,${z}px) rotate3d(${axis},${deg}deg) ${m}`;
    const wait = f.side * (frame ? 16 : 74), start = frame ? j * 45 + (f.side < 0 ? 0 : 70) : 620 + j * 38 + (f.side < 0 ? 0 : 60), land = start + (frame ? 700 : 720), close = frame ? 1010 : 1690, shut = close + (frame ? 240 : 300);
    runs.push(e.animate([
      { transform: at(way, deep, spin, stand(f, wait)), offset: 0 },
      { transform: at(way, deep, spin, stand(f, wait)), offset: start / END, easing: "cubic-bezier(.2,.75,.2,1)" },
      { transform: at(0, 0, 0, stand(f, wait)), offset: land / END },
      { transform: at(0, 0, 0, stand(f, wait)), offset: Math.max(close, land + 5) / END, easing: "cubic-bezier(.65,0,.25,1)" },
      { transform: at(0, 0, 0, stand(f, frame ? 0 : -1.5 * f.side)), offset: shut / END, easing: "ease-out" },
      { transform: at(0, 0, 0, stand(f, 0)), offset: Math.min(1, (shut + 130) / END) },
      { transform: at(0, 0, 0, stand(f, 0)), offset: 1 },
    ], { duration: END, fill: "both" }));
  });
  const finish = () => runs.forEach((r) => r.finish());
  /* A computer that cannot keep up gets the finished bolt instead of a slide show. */
  let n = 0, t0 = 0, raf = requestAnimationFrame(function look(t) { if (!t0) t0 = t; else if (++n === 12) { if ((t - t0) / 12 > 45) finish(); return; } raf = requestAnimationFrame(look); });
  const hide = () => document.hidden && finish(); document.addEventListener("visibilitychange", hide); addEventListener("resize", finish);
  return Promise.all(runs.map((r) => r.finished)).catch(() => {}).then(() => { cancelAnimationFrame(raf); document.removeEventListener("visibilitychange", hide); removeEventListener("resize", finish); scene.classList.remove("waiting"); sky.remove(); });
}

/* ---------- the hero ---------- */
const scene = document.querySelector(".hero-bolt"), html = scene.innerHTML, hero = live(scene, { turn: 46, tilt: 24, pull: 46, drag: 9 }, document.getElementById("heroSection"));
hero.free = false;
/* If turning it is slow going (fewer than 12 pictures a second), it stops looking at the pointer. Pressing, dragging and keys still work. */
let before = 0, all = 0, late = 0; const first = hero.facets.find((f) => f.shown).el;
const pace = new MutationObserver(() => { const now = performance.now(), d = now - before; before = now; if (d > 1000) return; late += d > 83; if (++all === 24) { pace.disconnect(); if (late > 16) { hero.feel.turn = 0; hero.home(); } } });
pace.observe(first, { attributes: true, attributeFilter: ["style"] });
const ready = () => { hero.free = true; };
if (!scene.classList.contains("waiting")) ready();
else {
  const show = () => { scene.classList.remove("waiting"); ready(); };
  const go = () => {
    if (document.hidden) return;
    document.removeEventListener("visibilitychange", go);
    try { sessionStorage.setItem("nitro_bolt", "1"); } catch (e) {}
    try { assemble(scene).then(() => { ready(); hero.pulse(); hero.push(-26, 130); }); } catch (e) { document.querySelectorAll(".bolt-flight").forEach((x) => x.remove()); show(); }
  };
  document.hidden ? document.addEventListener("visibilitychange", go) : go();
}
return { live, html, calm, hero, assemble };
})();
