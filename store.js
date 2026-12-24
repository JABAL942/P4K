// Where cars and requests are kept. Two back ends with the same calls:
// the shared database of the hosted preview, or this browser when there is none.
// A real launch replaces this file with the dealer's own server.
const store = (() => {
  const watchers = { cars: [], leads: [] };
  let db = null, assets = null, stop = [];
  const local = {
    read(kind) { try { return JSON.parse(localStorage.getItem("km-" + kind)) || {}; } catch { return {}; } },
    write(kind, all) { localStorage.setItem("km-" + kind, JSON.stringify(all)); }
  };
  const tell = (kind, rows, problem) => watchers[kind].forEach(f => f(rows, problem));
  const connect = async () => {
    if (!window.claude?.use) return;
    db = await window.claude.use("db").catch(() => null);
    if (!db) return;
    assets = await window.claude.use("assets").catch(() => null);
    stop = ["cars", "leads"].map(kind => db.collection(kind).onSnapshot(
      snap => tell(kind, Object.fromEntries(snap.docs.map(d => [d.id, d.data()]))),
      () => tell(kind, {}, true)));
  };
  const ready = Promise.race([connect().catch(() => {}), new Promise(r => setTimeout(r, 8000))]);
  return {
    ready,
    shared: () => !!db,
    watch(kind, f) { watchers[kind].push(f); if (!db) f(local.read(kind)); },
    async put(kind, id, row) {
      await ready;
      if (db) return db.doc(`${kind}/${id}`).set(row);
      const all = local.read(kind); all[id] = row; local.write(kind, all); tell(kind, all);
    },
    async drop(kind, id) {
      await ready;
      if (db) return db.doc(`${kind}/${id}`).delete();
      const all = local.read(kind); delete all[id]; local.write(kind, all); tell(kind, all);
    },
    // Shrinks a phone photo, then returns an address the page can show
    async photo(file) {
      await ready;
      const bmp = await createImageBitmap(file), k = Math.min(1, (assets ? 1800 : 900) / bmp.width);
      const c = Object.assign(document.createElement("canvas"), { width: bmp.width * k, height: bmp.height * k });
      c.getContext("2d").drawImage(bmp, 0, 0, c.width, c.height);
      if (!assets) { if (db) throw Error("no uploads"); return c.toDataURL("image/jpeg", .75); }
      const up = await assets.upload(await new Promise(r => c.toBlob(r, "image/jpeg", .85)));
      return "/_blob/" + up.id;
    }
  };
})();
