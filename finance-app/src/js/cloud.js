// ============================================================================
//  Cloud layer: Google sign-in (Firebase Auth) + per-user sync (Firestore) + remote config + admin API.
//  localStorage stays the working store; every change to an app key is mirrored to
//  users/{uid}/kv/{key}. Everything is a no-op when FIREBASE_CONFIG is empty (local mode).
// ============================================================================
const CLOUD_PREFIXES = ["shift-tracker:", "finance-app:", "portfolio-tracker:", "pfh_"];
// per-device UI state and secrets are never uploaded
const CLOUD_EXCLUDED = ["finance-app:currentPage", "portfolio-tracker:apiKey", "portfolio-tracker:priceCache"];
const CLOUD_OWNER_KEY = "cloud:owner";

function isCloudKey(k) {
  return typeof k === "string" && CLOUD_PREFIXES.some(p => k.startsWith(p)) && !CLOUD_EXCLUDED.includes(k);
}
function listLocalCloudKeys() {
  const out = [];
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (isCloudKey(k)) out.push(k);
  }
  return out;
}

const Cloud = (() => {
  const cfg = window.FIREBASE_CONFIG || {};
  const enabled = !!(cfg.apiKey && window.firebase);
  const adminEmails = (window.ADMIN_EMAILS || []).map(e => String(e).toLowerCase());
  const api = { enabled };
  if (!enabled) {
    api.isAdminUser = () => false;
    return api;
  }

  if (!firebase.apps.length) firebase.initializeApp(cfg);
  const auth = firebase.auth();
  const db = firebase.firestore();
  const ts = () => firebase.firestore.FieldValue.serverTimestamp();

  let uid = null;
  let suspended = false;           // true while we write to localStorage ourselves (pull/clear)
  let queue = new Map();           // key -> string | null (null = delete)
  let timer = null;
  let unsubConfig = null;
  let lastError = null;

  const kvCol = (id) => db.collection("users").doc(id).collection("kv");

  // ---- mirror localStorage writes of app keys to the cloud ----
  const nativeSet = Storage.prototype.setItem;
  const nativeRemove = Storage.prototype.removeItem;
  Storage.prototype.setItem = function (k, v) {
    nativeSet.call(this, k, v);
    if (this === window.localStorage && uid && !suspended && isCloudKey(k)) enqueue(k, String(v));
  };
  Storage.prototype.removeItem = function (k) {
    nativeRemove.call(this, k);
    if (this === window.localStorage && uid && !suspended && isCloudKey(k)) enqueue(k, null);
  };

  function enqueue(k, v) {
    queue.set(k, v);
    clearTimeout(timer);
    timer = setTimeout(flush, 1500);
  }

  async function flush() {
    clearTimeout(timer);
    if (!uid || !queue.size) return;
    const items = [...queue];
    queue = new Map();
    try {
      let batch = db.batch();
      let n = 0;
      for (const [k, v] of items) {
        const ref = kvCol(uid).doc(k);
        if (v === null) batch.delete(ref);
        else batch.set(ref, { key: k, value: v, updatedAt: ts() });
        if (++n >= 400) { await batch.commit(); batch = db.batch(); n = 0; }
      }
      if (n) await batch.commit();
      lastError = null;
    } catch (e) {
      lastError = e;
      items.forEach(([k, v]) => { if (!queue.has(k)) queue.set(k, v); }); // retry later
      timer = setTimeout(flush, 10000);
    }
  }
  api.flush = flush;
  api.lastError = () => lastError;
  window.addEventListener("pagehide", () => { flush(); });
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") flush(); });

  api.isAdminUser = (u) => !!(u && u.email && u.emailVerified && adminEmails.includes(u.email.toLowerCase()));

  api.onAuthChange = (cb) => {
    auth.getRedirectResult().catch(() => {});
    return auth.onAuthStateChanged(cb);
  };

  api.signIn = async () => {
    const provider = new firebase.auth.GoogleAuthProvider();
    provider.setCustomParameters({ prompt: "select_account" });
    try {
      await auth.signInWithPopup(provider);
    } catch (e) {
      if (e && (e.code === "auth/popup-blocked" || e.code === "auth/operation-not-supported-in-this-environment")) {
        await auth.signInWithRedirect(provider);
      } else throw e;
    }
  };

  function clearLocalAppKeys() {
    suspended = true;
    try { listLocalCloudKeys().forEach(k => nativeRemove.call(localStorage, k)); }
    finally { suspended = false; }
  }

  api.signOut = async () => {
    await flush();
    uid = null;
    if (unsubConfig) { unsubConfig(); unsubConfig = null; }
    clearLocalAppKeys();                  // the next person on this device must not see this data
    nativeRemove.call(localStorage, CLOUD_OWNER_KEY);
    await auth.signOut();
  };

  api.detach = () => { uid = null; queue = new Map(); if (unsubConfig) { unsubConfig(); unsubConfig = null; } };

  // Creates/updates the profile, pulls the user's data into localStorage and starts the config listener.
  api.startSession = async (fbUser) => {
    const ref = db.collection("users").doc(fbUser.uid);
    const snap = await ref.get();
    const base = { email: (fbUser.email || "").toLowerCase(), name: fbUser.displayName || "", photo: fbUser.photoURL || "", lastSeen: ts() };
    let profile;
    if (!snap.exists) {
      profile = { uid: fbUser.uid, ...base, createdAt: ts(), disabled: false };
      await ref.set(profile);
    } else {
      profile = snap.data();
      await ref.update(base);
    }
    const isAdmin = api.isAdminUser(fbUser);
    if (profile.disabled && !isAdmin) return { profile, isAdmin, disabled: true };

    // --- pull cloud data into localStorage ---
    const owner = localStorage.getItem(CLOUD_OWNER_KEY);
    const localEntries = listLocalCloudKeys().map(k => [k, localStorage.getItem(k)]);
    const cloudSnap = await kvCol(fbUser.uid).get();
    suspended = true;
    try {
      listLocalCloudKeys().forEach(k => nativeRemove.call(localStorage, k));
      if (cloudSnap.empty && localEntries.length && (!owner || owner === fbUser.uid)) {
        // first sign-in on a device that already had local data: adopt it into this account
        localEntries.forEach(([k, v]) => nativeSet.call(localStorage, k, v));
        localEntries.forEach(([k, v]) => queue.set(k, v));
      } else {
        cloudSnap.docs.forEach(d => { const x = d.data(); const k = x.key || d.id; if (isCloudKey(k)) nativeSet.call(localStorage, k, String(x.value)); });
      }
      nativeSet.call(localStorage, CLOUD_OWNER_KEY, fbUser.uid);
    } finally { suspended = false; }
    uid = fbUser.uid;
    if (queue.size) timer = setTimeout(flush, 500);

    if (unsubConfig) unsubConfig();
    unsubConfig = db.collection("config").doc("app").onSnapshot(
      (s) => { if (s.exists) applyRemoteConfig(s.data()); window.dispatchEvent(new Event("appconfig")); },
      () => {}
    );
    return { profile, isAdmin, disabled: false };
  };

  // ---------------- admin API (enforced again by firestore.rules) ----------------
  api.listUsers = async () => (await db.collection("users").get()).docs.map(d => ({ id: d.id, ...d.data() }));
  api.getUserData = async (id) => {
    const out = {};
    (await kvCol(id).get()).docs.forEach(d => { const x = d.data(); out[x.key || d.id] = x.value; });
    return out;
  };
  api.setUserDisabled = (id, disabled) => db.collection("users").doc(id).update({ disabled: !!disabled });
  api.deleteUserData = async (id) => {
    const docs = (await kvCol(id).get()).docs;
    for (let i = 0; i < docs.length; i += 400) {
      const batch = db.batch();
      docs.slice(i, i + 400).forEach(d => batch.delete(d.ref));
      await batch.commit();
    }
    return docs.length;
  };
  api.getConfig = async () => { const s = await db.collection("config").doc("app").get(); return s.exists ? s.data() : {}; };
  api.saveConfig = (obj, email) => db.collection("config").doc("app").set({ ...obj, updatedAt: ts(), updatedBy: email || "" });
  api.ping = async () => { const t0 = Date.now(); await db.collection("config").doc("app").get(); return Date.now() - t0; };

  return api;
})();

// Pure helper (unit-tested): builds the human-readable summary the admin sees for one user.
function summarizeUserData(data) {
  const j = (k, d) => { try { return data[k] ? JSON.parse(data[k]) : d; } catch (e) { return d; } };
  const shifts = j(STORAGE_KEY, []);
  const debts = j(DEBTS_KEY, []);
  const accounts = j(ACCOUNTS_KEY, []);
  const goals = j(SAVINGS_GOALS_KEY, []);
  const txs = j(FINANCE_TRANSACTIONS_KEY, []);
  const holdings = j("portfolio-tracker:holdings", []);
  const ym = todayISO().slice(0, 7);
  const monthShifts = shifts.filter(s => s && String(s.date || "").startsWith(ym));
  const tm = effectiveTravelMap(monthShifts);
  const monthGross = monthShifts.reduce((sum, s) => sum + ((Number(s.mins) || 0) / 60) * (Number(s.rate) || 0) + (tm.get(s) || 0), 0);
  const open = debts.filter(d => d && !d.isPaid);
  return {
    shifts: shifts.length,
    monthShifts: monthShifts.length,
    monthGross: Math.round(monthGross),
    debtsOpen: open.length,
    iOwe: open.filter(d => d.type === "i_owe").reduce((s, d) => s + (Number(d.amount) || 0), 0),
    theyOweMe: open.filter(d => d.type === "they_owe_me").reduce((s, d) => s + (Number(d.amount) || 0), 0),
    accounts: accounts.length,
    accountsTotal: accounts.filter(a => a.type !== "voucher").reduce((s, a) => s + (Number(a.balance) || 0), 0),
    savingsGoals: goals.length,
    savingsTotal: goals.reduce((s, g) => s + (Number(g.currentAmount) || 0), 0),
    transactions: txs.length,
    holdings: holdings.length,
    keys: Object.keys(data).length
  };
}
