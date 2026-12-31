/* NitroIDE storage. Projects, their files, images, restore points and the Trash live in IndexedDB.
   Small preferences stay in localStorage. If IndexedDB is not available, the same interface works
   on localStorage alone, so nothing above this file needs to know which one is used.

   Rules
   - A save is one transaction: it checks that nobody else saved in between, then writes. Two tabs can never silently overwrite each other.
   - The old v31 data is copied, read back and compared before the new data counts. It is not deleted.
   - A page that is closing cannot wait for IndexedDB, so unsaved typing also goes to a recovery record in localStorage.
     Every tab has its own. A record is only removed by its own tab once saved, or by a later start once its content is stored.
   - Projects are mirrored to the old key while they fit, so going back to v31.2 still finds your work. */
const NitroStore = (() => {
  const DB = "nitroide", VERSION = 1, OLD = "nitro_projects", HISTORY = "nitro_time_machine_", JOURNAL = "nitro_journal", MIRROR_LIMIT = 24e5, HISTORY_LIMIT = 12, TRASH_DAYS = 30,
    TAB = JOURNAL + "_" + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  let db = null, backend = "indexeddb", channel = null;

  const wait = (req) => new Promise((ok, no) => { req.onsuccess = () => ok(req.result); req.onerror = () => no(req.error); });
  /* Resolves when the data is really committed, with whatever fn returned. */
  const tx = async (names, mode, fn) => {
    try { return await run(names, mode, fn); }
    catch (e) {
      /* The browser closed the connection by itself (it does that when it is short of memory). Nothing was written, so open it again and repeat. */
      if (!e || e.name !== "InvalidStateError" || upgraded) throw e;
      await open(); return run(names, mode, fn);
    }
  };
  let upgraded = false;
  const run = (names, mode, fn) => new Promise((ok, no) => {
    let out, t;
    try { t = db.transaction(names, mode, mode === "readwrite" ? { durability: "strict" } : undefined); } catch (e) { return no(e); }
    t.oncomplete = () => ok(out);
    t.onabort = () => no(t.error || new Error("The save was interrupted"));
    const stores = {};
    names.forEach((n) => { stores[n] = t.objectStore(n); });
    Promise.resolve(fn(stores)).then((v) => { out = v; }, (e) => { try { t.abort(); } catch (_) {} no(e); });
  });
  const hash = (s) => { let a = 5381, b = 52711; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = (a * 33) ^ c; b = (b * 31) ^ c; } return (a >>> 0).toString(36) + (b >>> 0).toString(36) + s.length.toString(36); };
  /* What a project says, whatever order its files are stored in. */
  /* A file that has not changed is the very same string, so its own fingerprint is remembered. Saving a large project then costs only the edited file. */
  const marks = new Map(), mark = (name, text) => { const m = marks.get(name); if (m && m.text === text) return m.mark; const x = hash(text); marks.size > 4000 && marks.clear(); marks.set(name, { text, mark: x }); return x; };
  const print = (p) => hash(JSON.stringify([Object.keys(p.vfs || {}).sort().map((k) => [k, mark(k, p.vfs[k])]), p.cdnLinks || [], p.kind || "playground"]));
  const equal = (a, b) => { const k = Object.keys(a.vfs); return k.length === Object.keys(b.vfs).length && k.every((n) => a.vfs[n] === b.vfs[n]) && String(a.cdnLinks || []) === String(b.cdnLinks || []); };
  const size = (vfs) => Object.values(vfs || {}).reduce((n, t) => n + t.length, 0);
  /* Everything about a project except its text: this is what the project list reads. */
  const card = (p) => ({
    id: p.id, name: p.name, kind: p.kind === "site" ? "site" : "playground", activeFiles: p.activeFiles, openFiles: p.openFiles || null, cdnLinks: p.cdnLinks || [],
    created: p.created || p.lastModified || Date.now(), lastModified: p.lastModified || Date.now(), opened: p.opened || 0, pinned: !!p.pinned, rev: p.rev || 1,
    files: Object.keys(p.vfs || {}).length, chars: size(p.vfs), print: print(p),
  });

  function open() {
    return new Promise((ok, no) => {
      let req;
      try { req = indexedDB.open(DB, VERSION); } catch (e) { return no(e); }
      const slow = setTimeout(() => no(new Error("IndexedDB did not answer")), 8000);
      req.onupgradeneeded = () => {
        const d = req.result;
        d.createObjectStore("projects", { keyPath: "id" });
        d.createObjectStore("content", { keyPath: "id" });
        d.createObjectStore("assets", { keyPath: ["project", "path"] }).createIndex("project", "project");
        d.createObjectStore("history", { keyPath: "id" }).createIndex("project", "projectId");
        d.createObjectStore("trash", { keyPath: "id" });
        d.createObjectStore("preview", { keyPath: "project" });
        d.createObjectStore("meta", { keyPath: "key" });
      };
      req.onblocked = () => {};
      req.onerror = () => { clearTimeout(slow); no(req.error); };
      req.onsuccess = () => {
        clearTimeout(slow);
        db = req.result;
        /* A newer NitroIDE in another tab needs the database: let go of it instead of blocking it. */
        db.onversionchange = () => { upgraded = true; db.close(); emit({ type: "upgrade" }, true); };
        ok(db);
      };
    });
  }

  /* ---------- from v31 to v32 ---------- */
  const readOld = () => { try { const raw = localStorage.getItem(OLD), list = JSON.parse(raw); return { raw, list: Array.isArray(list) ? list.map(normalizeProject).filter(Boolean) : [] }; } catch (e) { return { raw: null, list: [] }; } };
  const readOldHistory = (id) => { try { const h = JSON.parse(localStorage.getItem(HISTORY + id)); return Array.isArray(h) ? h.filter((x) => x && x.id && x.vfs) : []; } catch (e) { return []; } };

  async function migrate() {
    const done = await tx(["meta"], "readonly", (s) => wait(s.meta.get("migration")));
    if (done && done.verified) return { done: false };
    let { raw, list } = readOld();
    if (!list.length) {
      /* Before projects existed there was one workspace. */
      try {
        const vfs = JSON.parse(localStorage.getItem("nitro_vfs"));
        if (vfs && typeof vfs === "object") list = [normalizeProject({ id: "proj_" + Date.now(), name: "Default Workspace", vfs, activeFiles: JSON.parse(localStorage.getItem("nitro_active_files") || "null") })];
      } catch (e) {}
    }
    const seen = {};
    list = list.filter((p) => !seen[p.id] && (seen[p.id] = 1));
    /* All or nothing. The check inside the transaction makes a second tab, or a second try, a no-op. */
    const wrote = await tx(["projects", "content", "history", "meta"], "readwrite", async (s) => {
      const m = await wait(s.meta.get("migration"));
      if (m && m.verified) return false;
      for (const p of list) {
        /* A first try that was cut off may have left an older copy. Anything saved here since then has a higher number. */
        const there = await wait(s.projects.get(p.id)); if (there && there.rev > 1) continue;
        s.projects.put({ ...card({ ...p, rev: 1 }) });
        s.content.put({ id: p.id, vfs: p.vfs });
        readOldHistory(p.id).slice(0, HISTORY_LIMIT).forEach((h) => s.history.put({ ...h, projectId: p.id }));
      }
      s.meta.put({ key: "migration", from: "localStorage", at: Date.now(), count: list.length, prints: Object.fromEntries(list.map((p) => [p.id, print(p)])), verified: false });
      return true;
    });
    if (!wrote) return { done: false };
    /* Read it back from disk and compare every file before relying on it. */
    for (const p of list) {
      const got = await load(p.id);
      if (!got || (got.rev === 1 && !equal(got, p))) throw new Error("The copy of a project did not match the original");
    }
    await tx(["meta"], "readwrite", async (s) => { const m = await wait(s.meta.get("migration")); m.verified = true; s.meta.put(m); s.meta.put({ key: "mirror", print: raw ? hash(raw) : "" }); });
    return { done: list.length > 0, count: list.length };
  }

  /* Picks up work that reached only localStorage: the last seconds before a tab closed, a v31 tab that was still open,
     a stay on v31.2 after going back, or a session in which the database could not be opened.
     Nothing is ever dropped because it is older: a second version becomes a project of its own. */
  const records = () => { const out = []; try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k === JOURNAL || k.startsWith(JOURNAL + "_")) out.push([k, localStorage.getItem(k)]); } } catch (e) {} return out; };
  const readRecord = (raw) => { try { const j = JSON.parse(raw); return j && j.id && j.vfs ? { ...normalizeProject(j), rev: j.rev, record: true } : null; } catch (e) { return null; } };
  async function reconcile() {
    let raw = null; try { raw = localStorage.getItem(OLD); } catch (e) {}
    const list = [], known = await tx(["meta"], "readonly", (s) => wait(s.meta.get("mirror"))), found = records();
    if (raw && !(known && known.print === hash(raw))) list.push(...readOld().list);
    list.push(...found.map((x) => readRecord(x[1])).filter(Boolean).sort((a, b) => a.lastModified - b.lastModified));
    let changed = 0;
    if (list.length) await tx(["projects", "content", "assets", "trash", "meta"], "readwrite", async (s) => {
      const gone = (await wait(s.meta.get("deleted"))) || { ids: {} };
      const twin = async (p, name) => {
        const id = newId(); s.projects.put(card({ ...p, id, name: p.name + name, pinned: false, rev: 1 })); s.content.put({ id, vfs: p.vfs });
        const binned = await wait(s.trash.get(p.id)); (binned ? binned.assets : await wait(s.assets.index("project").getAll(p.id))).forEach((a) => s.assets.put({ ...a, project: id })); changed++;
      };
      for (const p of list) {
        const cur = await wait(s.projects.get(p.id)), base = p.base || p.rev || 1;
        if (!cur) {
          const binned = await wait(s.trash.get(p.id));
          if (gone.ids[p.id] || binned) { if (p.record && !(binned && print({ ...binned.project }) === print(p))) await twin(p, " (recovered)"); continue; }
          s.projects.put(card({ ...p, rev: base + 1 })); s.content.put({ id: p.id, vfs: p.vfs }); changed++;
          continue;
        }
        if (cur.print === print(p) || (!p.record && p.lastModified <= cur.lastModified)) continue;
        if (base === cur.rev) { s.projects.put({ ...cur, ...card({ ...p, created: cur.created, opened: cur.opened, pinned: cur.pinned, rev: cur.rev + 1 }) }); s.content.put({ id: p.id, vfs: p.vfs }); changed++; }
        else await twin(p, p.record ? " (recovered)" : " (copy)");
      }
      s.meta.put({ key: "mirror", print: raw ? hash(raw) : "" });
    });
    /* Stored for certain now. A record that changed meanwhile belongs to a tab that is still working: leave it. */
    found.forEach(([k, v]) => { try { localStorage.getItem(k) === v && localStorage.removeItem(k); } catch (e) {} });
    return changed;
  }
  /* What could not be stored because the disk is full: shown on screen instead, still unsaved. */
  const unsaved = () => records().map((x) => readRecord(x[1])).filter(Boolean).sort((a, b) => b.lastModified - a.lastModified);

  /* ---------- reading ---------- */
  const list = () => (db ? tx(["projects"], "readonly", (s) => wait(s.projects.getAll())) : Promise.resolve(local.list()));
  async function load(id) {
    marks.clear(); if (!db) return local.load(id);
    return tx(["projects", "content"], "readonly", async (s) => {
      const [p, c] = await Promise.all([wait(s.projects.get(id)), wait(s.content.get(id))]);
      return p && c ? { ...p, vfs: c.vfs } : null;
    });
  }

  /* ---------- writing ----------
     Returns {ok, rev} or {conflict: theirs} or {gone: true}. Throws when the browser refuses to store it. */
  async function save(p) {
    if (!db) return local.save(p);
    const out = await tx(["projects", "content"], "readwrite", async (s) => {
      const cur = await wait(s.projects.get(p.id));
      if (!cur && p.rev) return { gone: true };
      if (cur && cur.rev !== p.rev) { const c = await wait(s.content.get(p.id)); return { conflict: { ...cur, vfs: c.vfs } }; }
      const next = { ...card(p), rev: (cur ? cur.rev : 0) + 1 };
      s.projects.put(next);
      if (!cur || cur.print !== next.print) s.content.put({ id: p.id, vfs: p.vfs });
      return { ok: true, rev: next.rev, print: next.print };
    });
    if (out.ok) { emit({ type: "saved", id: p.id, rev: out.rev }); mirrorLater(); }
    return out;
  }
  /* Name, pin and last-opened changes do not touch the files or the revision other tabs compare. */
  const patch = async (id, fields) => {
    if (!db) return local.patch(id, fields);
    const p = await tx(["projects"], "readwrite", async (s) => { const cur = await wait(s.projects.get(id)); if (cur) { Object.assign(cur, fields); s.projects.put(cur); } return cur; });
    emit({ type: "patched", id, fields }); fields.name && mirrorLater();
    return p;
  };
  /* Adds several projects, with their images, in one transaction: a restore is complete or did not happen. */
  const addMany = async (many) => {
    if (!db) return local.addMany(many);
    const media = await Promise.all(many.map((p) => pack(p.id, p.assets || [])));
    await tx(["projects", "content", "assets"], "readwrite", (s) => {
      media.flat().forEach((a) => s.assets.put(a));
      many.forEach((p) => { s.projects.put(card({ ...p, rev: 1 })); s.content.put({ id: p.id, vfs: p.vfs }); });
    });
    emit({ type: "saved", id: null }); mirrorLater();
  };

  /* ---------- Trash ---------- */
  const trash = async (id) => {
    if (!db) return local.remove(id);
    await tx(["projects", "content", "assets", "trash", "meta"], "readwrite", async (s) => {
      const [p, c, a, gone] = await Promise.all([wait(s.projects.get(id)), wait(s.content.get(id)), wait(s.assets.index("project").getAll(id)), wait(s.meta.get("deleted"))]);
      if (!p) return;
      s.trash.put({ id, project: { ...p, vfs: c.vfs }, assets: a, deletedAt: Date.now() });
      s.projects.delete(id); s.content.delete(id); a.forEach((x) => s.assets.delete([id, x.path]));
      const g = gone || { key: "deleted", ids: {} }; g.ids[id] = Date.now(); s.meta.put(g);
    });
    emit({ type: "removed", id }); mirrorLater();
  };
  const untrash = async (id) => {
    await tx(["projects", "content", "assets", "trash", "meta"], "readwrite", async (s) => {
      const [t, gone] = await Promise.all([wait(s.trash.get(id)), wait(s.meta.get("deleted"))]);
      if (!t) return;
      const { vfs, ...meta } = t.project, taken = await wait(s.projects.getKey(id)), to = taken ? newId() : id;
      s.projects.put({ ...meta, id: to, name: meta.name + (taken ? " (restored)" : ""), rev: meta.rev + 1 }); s.content.put({ id: to, vfs }); t.assets.forEach((x) => s.assets.put({ ...x, project: to })); s.trash.delete(id);
      if (gone) { delete gone.ids[id]; s.meta.put(gone); }
    });
    emit({ type: "saved", id }); mirrorLater();
  };
  const listTrash = async () => (db ? (await tx(["trash"], "readonly", (s) => wait(s.trash.getAll()))).map((t) => ({ id: t.id, name: t.project.name, files: t.project.files + t.assets.length, deletedAt: t.deletedAt })).sort((a, b) => b.deletedAt - a.deletedAt) : []);
  const purge = async (ids) => {
    if (!db) return;
    await tx(["trash", "history", "preview"], "readwrite", async (s) => {
      for (const id of ids) { s.trash.delete(id); s.preview.delete(id); (await wait(s.history.index("project").getAllKeys(id))).forEach((k) => s.history.delete(k)); }
    });
    ids.forEach((id) => { try { localStorage.removeItem(HISTORY + id); } catch (e) {} });
  };
  const emptyOldTrash = async () => { const old = (await listTrash()).filter((t) => Date.now() - t.deletedAt > TRASH_DAYS * 864e5); if (old.length) await purge(old.map((t) => t.id)); };

  /* ---------- restore points ---------- */
  const history = async (id) => {
    if (!db) return readOldHistory(id);
    return (await tx(["history"], "readonly", (s) => wait(s.history.index("project").getAll(id)))).sort((a, b) => b.createdAt - a.createdAt);
  };
  const addSnapshot = async (snap) => {
    if (!db) return local.addSnapshot(snap);
    await tx(["history"], "readwrite", async (s) => {
      s.history.put(snap);
      const all = (await wait(s.history.index("project").getAll(snap.projectId))).sort((a, b) => b.createdAt - a.createdAt);
      all.slice(HISTORY_LIMIT).forEach((x) => s.history.delete(x.id));
    });
  };
  const clearHistory = async (id) => { if (db) await tx(["history"], "readwrite", async (s) => { (await wait(s.history.index("project").getAllKeys(id))).forEach((k) => s.history.delete(k)); }); try { localStorage.removeItem(HISTORY + id); } catch (e) {} };

  /* ---------- images, fonts and other files that are not text ---------- */
  /* Kept as plain bytes: Safari has a history of trouble with Blobs inside IndexedDB. */
  const pack = (id, many) => Promise.all(many.map(async (a) => ({ project: id, path: a.path, type: a.type, size: a.data.size, data: await a.data.arrayBuffer() })));
  const assets = async (id) => (db ? (await tx(["assets"], "readonly", (s) => wait(s.assets.index("project").getAll(id)))).map((a) => ({ path: a.path, type: a.type, data: new Blob([a.data], { type: a.type }) })) : []);
  const putAssets = async (id, many) => { if (!db) throw new Error("This browser cannot store images"); const rows = await pack(id, many); await tx(["assets"], "readwrite", (s) => { rows.forEach((a) => s.assets.put(a)); }); emit({ type: "assets", id }); };
  const removeAsset = (id, path) => (db ? tx(["assets"], "readwrite", (s) => { s.assets.delete([id, path]); }).then(() => emit({ type: "assets", id })) : Promise.resolve());

  /* ---------- what a previewed page keeps in its own localStorage ---------- */
  const previewData = async (id) => (db ? ((await tx(["preview"], "readonly", (s) => wait(s.preview.get(id)))) || {}).local || {} : {});
  const setPreviewData = async (id, local) => { if (db) await tx(["preview"], "readwrite", (s) => { Object.keys(local).length ? s.preview.put({ project: id, local }) : s.preview.delete(id); }); };

  /* ---------- going back, and closing in a hurry ----------
     mirror: a copy under the old key in the old format, a few seconds after the last save, while it fits.
     journal: the open project, written at once when the tab closes with unsaved typing. */
  let mirrorTimer = 0, mirrored = "";
  const mirrorLater = () => { clearTimeout(mirrorTimer); mirrorTimer = setTimeout(() => mirror().catch(() => {}), 4000); };
  async function mirror() {
    if (!db) return false;
    clearTimeout(mirrorTimer);
    const cards = await list();
    if (cards.reduce((n, p) => n + p.chars, 0) > MIRROR_LIMIT) return false;
    const text = JSON.stringify((await Promise.all(cards.map((p) => load(p.id)))).filter(Boolean).map((p) => ({ id: p.id, name: p.name, kind: p.kind, vfs: p.vfs, activeFiles: p.activeFiles, cdnLinks: p.cdnLinks, lastModified: p.lastModified, rev: p.rev, base: p.rev })));
    if (localStorage.getItem(OLD) !== text) localStorage.setItem(OLD, text);
    mirrored = hash(text);
    await tx(["meta"], "readwrite", (s) => { s.meta.put({ key: "mirror", print: hash(text) }); });
    return true;
  }
  const journal = (p) => {
    const text = JSON.stringify(p), write = () => { localStorage.setItem(TAB, text); return true; };
    try { return write(); } catch (e) {}
    /* No room. The copy for v31.2 is only a convenience and is made again after the next save; unsaved work comes first. */
    try { const old = localStorage.getItem(OLD); if (db && old && mirrored && hash(old) === mirrored) { localStorage.removeItem(OLD); return write(); } } catch (e) {}
    return false;
  };
  const clearJournal = () => { try { localStorage.removeItem(TAB); } catch (e) {} };

  /* ---------- other tabs ---------- */
  const listeners = [];
  function emit(m, here) { if (here) listeners.forEach((f) => f(m)); else if (channel) channel.postMessage(m); }

  /* ---------- the same thing on localStorage, for browsers that refuse IndexedDB ---------- */
  const local = {
    all: () => readOld().list,
    write(list) { localStorage.setItem(OLD, JSON.stringify(list)); },
    list() { return local.all().map((p) => ({ ...p, ...card(p) })); },
    load(id) { const p = local.all().find((x) => x.id === id); return p ? { ...p, ...card(p), vfs: p.vfs } : null; },
    save(p) {
      const all = local.all(), i = all.findIndex((x) => x.id === p.id), cur = all[i];
      if (cur && (cur.rev || 1) !== (p.rev || 1)) return { conflict: { ...cur, ...card(cur), vfs: cur.vfs } };
      const next = { ...card(p), vfs: p.vfs, rev: cur ? (cur.rev || 1) + 1 : 1, base: cur && cur.base };
      i < 0 ? all.push(next) : (all[i] = next);
      local.write(all);
      return { ok: true, rev: next.rev, print: next.print };
    },
    patch(id, f) { const all = local.all(), p = all.find((x) => x.id === id); if (p) { Object.assign(p, f); local.write(all); } return p; },
    addMany(many) { local.write(local.all().concat(many.map((p) => ({ ...card({ ...p, rev: 1 }), vfs: p.vfs })))); },
    remove(id) { local.write(local.all().filter((p) => p.id !== id)); },
    addSnapshot(s) { localStorage.setItem(HISTORY + s.projectId, JSON.stringify([s, ...readOldHistory(s.projectId)].slice(0, HISTORY_LIMIT))); },
  };

  const newId = () => "proj_" + Date.now() + "_" + Math.random().toString(36).slice(2, 10);

  async function start() {
    let moved = { done: false };
    try {
      await open().catch(() => open());
      moved = await migrate();
      /* Failing here must not cost us the database: the records stay, and the newest is shown on screen. */
      try { moved.recovered = await reconcile(); } catch (e) { console.warn("NitroIDE: recovered work could not be stored yet", e); moved.unsaved = unsaved(); }
      localStorage.setItem("nitro_store", "indexeddb");
      emptyOldTrash().catch(() => {});
      /* Firefox would ask the visitor a question here, so it is left alone. */
      if (!("mozInnerScreenX" in window) && navigator.storage && navigator.storage.persist && !localStorage.getItem("nitro_persist_asked")) { localStorage.setItem("nitro_persist_asked", "1"); navigator.storage.persist().catch(() => {}); }
    } catch (e) {
      /* Nothing was deleted, so the old data is still there and still works. */
      console.warn("NitroIDE: IndexedDB is not available, using localStorage.", e);
      try { db && db.close(); } catch (_) {}
      db = null; backend = "localstorage"; moved.failed = String((e && e.message) || e);
      /* Projects were in the database last time, so they still are. What is shown now is at best an older copy. */
      try { moved.away = localStorage.getItem("nitro_store") === "indexeddb"; } catch (_) {}
    }
    if ("BroadcastChannel" in window) { channel = new BroadcastChannel("nitroide"); channel.onmessage = (e) => listeners.forEach((f) => f(e.data || {})); }
    return moved;
  }

  return { start, list, load, save, patch, addMany, trash, untrash, listTrash, purge, history, addSnapshot, clearHistory, assets, putAssets, removeAsset, previewData, setPreviewData, mirror, journal, clearJournal, reconcile,
    on: (f) => listeners.push(f), print, newId, get backend() { return backend; }, HISTORY_LIMIT, TRASH_DAYS };
})();
