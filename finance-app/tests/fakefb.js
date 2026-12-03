// Minimal in-memory fake of the firebase compat API used by cloud.js (auth + firestore)
module.exports = function makeFirebase(initialUser) {
  const store = new Map();            // path -> data
  const listeners = [];               // config snapshot listeners
  let authCb = null; let current = initialUser || null;
  const SERVER_TS = { __ts: true, toMillis: () => Date.now(), toDate: () => new Date() };
  const norm = (d) => JSON.parse(JSON.stringify(d, (k, v) => (v && v.__ts ? { __ts: Date.now() } : v)));
  const rev = (d) => JSON.parse(JSON.stringify(d), (k, v) => (v && v.__ts ? { toMillis: () => v.__ts, toDate: () => new Date(v.__ts) } : v));
  const log = [];
  function docRef(path) {
    return {
      path, id: path.split('/').pop(),
      collection: (n) => colRef(path + '/' + n),
      async get() { const has = store.has(path); return { exists: has, id: this.id, ref: this, data: () => rev(store.get(path)) }; },
      async set(d, o) { log.push(['set', path]); store.set(path, o && o.merge ? { ...(store.get(path) || {}), ...norm(d) } : norm(d)); notify(path); },
      async update(d) { log.push(['update', path]); if (!store.has(path)) throw new Error('not found'); store.set(path, { ...store.get(path), ...norm(d) }); notify(path); },
      async delete() { log.push(['delete', path]); store.delete(path); },
      onSnapshot(cb) { const l = { path, cb }; listeners.push(l); this.get().then(cb); return () => listeners.splice(listeners.indexOf(l), 1); }
    };
  }
  function notify(path) { listeners.filter(l => l.path === path).forEach(l => docRef(path).get().then(l.cb)); }
  function colRef(path) {
    return {
      doc: (id) => docRef(path + '/' + id),
      async get() {
        const docs = [...store.keys()].filter(k => k.startsWith(path + '/') && !k.slice(path.length + 1).includes('/')).map(k => ({ id: k.split('/').pop(), ref: docRef(k), data: () => rev(store.get(k)) }));
        return { empty: docs.length === 0, docs };
      }
    };
  }
  const db = {
    collection: (n) => colRef(n),
    batch() { const ops = []; return { set: (r, d) => ops.push(['set', r, d]), delete: (r) => ops.push(['delete', r]), async commit() { for (const [t, r, d] of ops) { if (t === 'set') await r.set(d); else await r.delete(); } } }; }
  };
  const auth = {
    onAuthStateChanged(cb) { authCb = cb; setTimeout(() => cb(current), 0); return () => {}; },
    getRedirectResult: async () => null,
    async signInWithPopup() { current = auth.__nextUser; authCb && authCb(current); },
    async signOut() { current = null; authCb && authCb(null); }
  };
  const fb = {
    apps: [], initializeApp() { fb.apps.push(1); },
    auth: Object.assign(() => auth, { GoogleAuthProvider: function () { this.setCustomParameters = () => {}; } }),
    firestore: Object.assign(() => db, { FieldValue: { serverTimestamp: () => SERVER_TS } })
  };
  return { fb, store, auth, log, setUser: (u) => { current = u; } };
};
