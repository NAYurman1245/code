function fmtTs(t) {
  try {
    const d = t && t.toDate ? t.toDate() : (t ? new Date(t) : null);
    return d && !isNaN(d) ? d.toLocaleString("he-IL") : "—";
  } catch (e) { return "—"; }
}

function AdminPage({ onBackToHome, darkMode, setDarkMode }) {
  const s = getStyles(darkMode);
  const { user } = useContext(AuthContext);
  const [tab, setTab] = useState("users");
  const muted = darkMode ? "#94A3B8" : "#64748B";
  const txt = darkMode ? "#F8FAFC" : "#0F172A";
  const card = { background: darkMode ? "#17233D" : "#FFFFFF", border: `1.5px solid ${darkMode ? "#22314E" : "#E2E8F0"}`, borderRadius: 16, padding: 14, marginBottom: 10 };
  const tabs = [["users", "👥 משתמשים"], ["config", "⚙️ הגדרות אתר"], ["diag", "🔧 בדיקות מערכת"]];

  return (
    <div dir="rtl" style={s.page}>
      <div style={s.phone}>
        <div style={s.topbar}>
          <button className="st-chip" style={{ padding: "6px 10px", gap: 6, fontSize: 13 }} onClick={() => onBackToHome("landing")}><Home size={15} /><span>דף הבית</span></button>
          <div style={s.brandRow}><div style={s.brandDot} /><span style={s.brandText}>ניהול מערכת</span></div>
          <button className="st-icon-btn" onClick={() => setDarkMode(!darkMode)}>{darkMode ? <Sun size={17} /> : <Moon size={17} />}</button>
        </div>
        <div style={{ display: "flex", gap: 6, padding: "10px 18px 0", overflowX: "auto" }}>
          {tabs.map(([k, label]) => (
            <button key={k} className="st-chip" style={tab === k ? s.chipActive : undefined} onClick={() => setTab(k)}>{label}</button>
          ))}
        </div>
        <div style={{ ...s.body, color: txt }}>
          {tab === "users" && <AdminUsers darkMode={darkMode} card={card} muted={muted} txt={txt} meEmail={user && user.email} />}
          {tab === "config" && <AdminConfig darkMode={darkMode} card={card} muted={muted} meEmail={user && user.email} />}
          {tab === "diag" && <AdminDiagnostics darkMode={darkMode} card={card} muted={muted} />}
          <div style={{ height: 60 }} />
        </div>
      </div>
    </div>
  );
}

function AdminUsers({ darkMode, card, muted, txt, meEmail }) {
  const [users, setUsers] = useState(null);
  const [err, setErr] = useState("");
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(null);   // { user, data, summary }
  const [busy, setBusy] = useState(false);
  const [showRaw, setShowRaw] = useState(false);

  const load = async () => {
    setErr(""); setUsers(null);
    try {
      const list = await Cloud.listUsers();
      const t = (u) => (u.lastSeen && u.lastSeen.toMillis ? u.lastSeen.toMillis() : 0);
      setUsers(list.sort((a, b) => t(b) - t(a)));
    } catch (e) { setErr(e.message || String(e)); setUsers([]); }
  };
  useEffect(() => { load(); }, []);

  const openUser = async (u) => {
    setBusy(true); setShowRaw(false);
    try {
      const data = await Cloud.getUserData(u.id);
      setOpen({ user: u, data, summary: summarizeUserData(data) });
    } catch (e) { alert("טעינת נתוני המשתמש נכשלה: " + (e.message || e)); }
    setBusy(false);
  };
  const toggleDisabled = async () => {
    const u = open.user;
    const next = !u.disabled;
    if (!window.confirm(next ? `להשעות את ${u.email}?` : `לשחרר את ${u.email}?`)) return;
    await Cloud.setUserDisabled(u.id, next);
    const updated = { ...u, disabled: next };
    setOpen({ ...open, user: updated });
    setUsers(users.map(x => x.id === u.id ? updated : x));
  };
  const removeData = async () => {
    const u = open.user;
    if (!window.confirm(`למחוק לצמיתות את כל הנתונים של ${u.email}? אי אפשר לשחזר.`)) return;
    const n = await Cloud.deleteUserData(u.id);
    alert(`נמחקו ${n} רשומות.`);
    openUser(u);
  };
  const download = () => {
    const blob = new Blob(["\uFEFF" + JSON.stringify(open.data, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `data-${open.user.email}.json`;
    document.body.appendChild(a); a.click(); a.remove();
  };

  if (open) {
    const m = open.summary; const u = open.user;
    const rows = [
      ["משמרות (סה״כ / החודש)", `${m.shifts} / ${m.monthShifts}`],
      ["הכנסה החודש (ברוטו)", fmtMoney(m.monthGross)],
      ["חובות פתוחים", `${m.debtsOpen} (אני חייב ${fmtMoney(m.iOwe)} · חייבים לי ${fmtMoney(m.theyOweMe)})`],
      ["חשבונות", `${m.accounts} · סה״כ ${fmtMoney(m.accountsTotal)}`],
      ["קופות חיסכון", `${m.savingsGoals} · סה״כ ${fmtMoney(m.savingsTotal)}`],
      ["תנועות", m.transactions],
      ["מניות בתיק", m.holdings]
    ];
    return (
      <div>
        <button className="st-chip" onClick={() => setOpen(null)} style={{ marginBottom: 12 }}>→ חזרה לרשימה</button>
        <div style={card}>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            {u.photo ? <img src={u.photo} alt="" style={{ width: 44, height: 44, borderRadius: "50%" }} /> : <div style={{ width: 44, height: 44, borderRadius: "50%", background: "#1435A9" }} />}
            <div>
              <div style={{ fontWeight: 800 }}>{u.name || u.email}</div>
              <div style={{ fontSize: 12.5, color: muted }}>{u.email}</div>
              <div style={{ fontSize: 11.5, color: muted }}>נרשם: {fmtTs(u.createdAt)} · נראה לאחרונה: {fmtTs(u.lastSeen)}</div>
            </div>
          </div>
          {u.disabled && <div style={{ color: "#D9534F", fontWeight: 700, marginTop: 8 }}>⛔ החשבון מושעה</div>}
        </div>
        <div style={card}>
          {rows.map(([k, v]) => (
            <div key={k} style={{ display: "flex", justifyContent: "space-between", gap: 10, padding: "6px 0", borderBottom: `1px dashed ${darkMode ? "#22314E" : "#E2E8F0"}`, fontSize: 13.5 }}>
              <span style={{ color: muted }}>{k}</span><b style={{ textAlign: "left" }}>{v}</b>
            </div>
          ))}
        </div>
        <button className="st-export-btn" onClick={() => setShowRaw(!showRaw)}>{showRaw ? "הסתר" : "הצג"} נתונים גולמיים (JSON)</button>
        {showRaw && <pre dir="ltr" style={{ ...card, fontSize: 11, maxHeight: 320, overflow: "auto", whiteSpace: "pre-wrap", wordBreak: "break-all", marginTop: 10 }}>{JSON.stringify(open.data, null, 2)}</pre>}
        <button className="st-export-btn" onClick={download}><Download size={16} /> הורד JSON</button>
        <button className="st-export-btn" onClick={toggleDisabled} style={{ color: u.disabled ? "#059669" : "#D97706" }}>{u.disabled ? "שחרר משתמש" : "השעה משתמש"}</button>
        <button className="st-ghost-btn" onClick={removeData}><Trash2 size={16} /> מחק את כל נתוני המשתמש</button>
        <div style={{ fontSize: 11.5, color: muted, marginTop: 12 }}>הצפייה היא לקריאה בלבד – כדי שלא ייווצרו שינויים בנתוני משתמשים בטעות.</div>
      </div>
    );
  }

  const list = (users || []).filter(u => !q.trim() || `${u.email} ${u.name}`.toLowerCase().includes(q.trim().toLowerCase()));
  return (
    <div>
      <div style={{ display: "flex", gap: 8, marginBottom: 12 }}>
        <input className="st-input" placeholder="חיפוש לפי שם / מייל" value={q} onChange={e => setQ(e.target.value)} />
        <button className="st-icon-btn" onClick={load} title="רענן">⟳</button>
      </div>
      {err && <div style={{ color: "#D9534F", fontSize: 13, marginBottom: 10 }}>שגיאה: {err}<br />בדוק שהאימייל שלך מופיע ב-firestore.rules וש-Rules פורסמו.</div>}
      {users === null && <div style={{ color: muted }}>טוען…</div>}
      {users !== null && <div style={{ fontSize: 12.5, color: muted, marginBottom: 8 }}>{users.length} משתמשים רשומים</div>}
      {list.map(u => (
        <div key={u.id} style={{ ...card, cursor: "pointer", display: "flex", alignItems: "center", gap: 10 }} onClick={() => !busy && openUser(u)}>
          {u.photo ? <img src={u.photo} alt="" style={{ width: 38, height: 38, borderRadius: "50%" }} /> : <div style={{ width: 38, height: 38, borderRadius: "50%", background: "#1435A9" }} />}
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontWeight: 700, fontSize: 14 }}>{u.name || u.email} {u.disabled && "⛔"}</div>
            <div style={{ fontSize: 12, color: muted, overflow: "hidden", textOverflow: "ellipsis" }}>{u.email}</div>
          </div>
          <div style={{ fontSize: 11, color: muted, textAlign: "left" }}>{fmtTs(u.lastSeen)}</div>
        </div>
      ))}
    </div>
  );
}

function AdminRow({ label, children, muted }) {
  return (<div style={{ marginBottom: 12 }}><label style={{ display: "block", fontSize: 12, color: muted, marginBottom: 5, fontWeight: 600 }}>{label}</label>{children}</div>);
}
function AdminCheck({ checked, onChange, label }) {
  return (
    <label style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8, fontSize: 14, cursor: "pointer" }}>
      <input type="checkbox" checked={!!checked} onChange={e => onChange(e.target.checked)} /> {label}
    </label>
  );
}

function AdminConfig({ darkMode, card, muted, meEmail }) {
  const [f, setF] = useState(null);
  const [msg, setMsg] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    (async () => {
      let remote = {};
      try { remote = await Cloud.getConfig(); } catch (e) {}
      setF({
        maintOn: APP_CONFIG.maintenance.on, maintMsg: APP_CONFIG.maintenance.message,
        annText: APP_CONFIG.announcement.text, annLevel: APP_CONFIG.announcement.level,
        fSalaries: APP_CONFIG.features.salaries, fFinances: APP_CONFIG.features.finances, fPortfolio: APP_CONFIG.features.portfolio,
        travelCap: String(APP_CONFIG.travelCap), perDay: APP_CONFIG.travelCapPerDay,
        fallbackUsdIls: String(APP_CONFIG.fallbackUsdIls),
        finnhub: APP_CONFIG.sharedFinnhubKey, proxies: (APP_CONFIG.quoteProxies || []).join("\n")
      });
    })();
  }, []);
  if (!f) return <div style={{ color: muted }}>טוען…</div>;
  const set = (k, v) => setF(p => ({ ...p, [k]: v }));

  const save = async () => {
    const cap = Number(f.travelCap);
    if (!(cap >= 0)) { setMsg("תקרת נסיעות לא תקינה"); return; }
    const proxies = f.proxies.split("\n").map(x => x.trim()).filter(Boolean);
    if (proxies.some(p => !p.startsWith("https://") || !p.includes("{url}"))) { setMsg("כל פרוקסי חייב להתחיל ב-https:// ולכלול {url}"); return; }
    const obj = {
      maintenance: { on: f.maintOn, message: f.maintMsg },
      announcement: { text: f.annText, level: f.annLevel },
      features: { salaries: f.fSalaries, finances: f.fFinances, portfolio: f.fPortfolio },
      travelCap: cap, travelCapPerDay: f.perDay,
      fallbackUsdIls: Number(f.fallbackUsdIls) || 3.7,
      sharedFinnhubKey: f.finnhub.trim(), quoteProxies: proxies
    };
    setSaving(true); setMsg("");
    try { await Cloud.saveConfig(obj, meEmail); applyRemoteConfig(obj); window.dispatchEvent(new Event("appconfig")); setMsg("✅ נשמר. המשתמשים יקבלו את השינוי מיד."); }
    catch (e) { setMsg("❌ השמירה נכשלה: " + (e.message || e)); }
    setSaving(false);
  };

  return (
    <div>
      <div style={card}>
        <b>🛠️ מצב תחזוקה</b>
        <div style={{ height: 8 }} />
        <AdminCheck checked={f.maintOn} onChange={v => set("maintOn", v)} label="הפעל (משתמשים רגילים יראו הודעה; אתה ממשיך לעבוד)" />
        <input className="st-input" placeholder="הודעה למשתמשים" value={f.maintMsg} onChange={e => set("maintMsg", e.target.value)} />
      </div>
      <div style={card}>
        <b>📢 הודעה בדף הבית</b>
        <div style={{ height: 8 }} />
        <input className="st-input" placeholder="טקסט ההודעה (ריק = ללא הודעה)" value={f.annText} onChange={e => set("annText", e.target.value)} style={{ marginBottom: 8 }} />
        <select className="st-input" value={f.annLevel} onChange={e => set("annLevel", e.target.value)}>
          <option value="info">מידע (כחול)</option><option value="warn">אזהרה (כתום)</option><option value="success">חדשות טובות (ירוק)</option>
        </select>
      </div>
      <div style={card}>
        <b>🧩 מודולים פעילים</b>
        <div style={{ height: 8 }} />
        <AdminCheck checked={f.fSalaries} onChange={v => set("fSalaries", v)} label="ניהול משכורות" /><AdminCheck checked={f.fFinances} onChange={v => set("fFinances", v)} label="ניהול כספים" /><AdminCheck checked={f.fPortfolio} onChange={v => set("fPortfolio", v)} label="תיק השקעות" />
        <div style={{ fontSize: 11.5, color: muted }}>מודול כבוי מוסתר ממשתמשים רגילים. אתה (מנהל) ממשיך לראות אותו.</div>
      </div>
      <div style={card}>
        <b>🚗 נסיעות</b>
        <div style={{ height: 8 }} />
        <AdminRow muted={muted} label="תקרת החזר נסיעות (₪)"><input type="number" step="0.1" className="st-input" value={f.travelCap} onChange={e => set("travelCap", e.target.value)} /></AdminRow>
        <AdminCheck checked={f.perDay} onChange={v => set("perDay", v)} label="התקרה לכל יום עבודה (לא לכל משמרת)" />
      </div>
      <div style={card}>
        <b>📈 תיק השקעות</b>
        <div style={{ height: 8 }} />
        <AdminRow muted={muted} label="שער דולר/שקל ברירת מחדל (כשאין חיבור)"><input type="number" step="0.01" className="st-input" value={f.fallbackUsdIls} onChange={e => set("fallbackUsdIls", e.target.value)} /></AdminRow>
        <AdminRow muted={muted} label="מפתח Finnhub משותף (אופציונלי – גלוי לכל משתמש מחובר!)"><input className="st-input" dir="ltr" value={f.finnhub} onChange={e => set("finnhub", e.target.value)} /></AdminRow>
        <AdminRow muted={muted} label="פרוקסי נוספים לנתוני Yahoo (שורה לכל פרוקסי, עם {url})"><textarea className="st-input" dir="ltr" rows={3} placeholder="https://my-proxy.example/?u={url}" value={f.proxies} onChange={e => set("proxies", e.target.value)} /></AdminRow>
      </div>
      <button className="st-primary-btn" disabled={saving} onClick={save}>{saving ? "שומר…" : "שמור והחל על כולם"}</button>
      {msg && <div style={{ marginTop: 10, fontSize: 13 }}>{msg}</div>}
    </div>
  );
}

function AdminDiagnostics({ darkMode, card, muted }) {
  const [symbol, setSymbol] = useState("AAPL");
  const [rows, setRows] = useState(null);
  const [running, setRunning] = useState(false);
  const [fb, setFb] = useState(null);

  const run = async () => {
    setRunning(true); setRows(null); setFb(null);
    try { setFb({ ok: true, ms: await Cloud.ping() }); } catch (e) { setFb({ ok: false, err: e.message || String(e) }); }
    setRows(await diagnoseQuoteSources(symbol.trim().toUpperCase() || "AAPL"));
    setRunning(false);
  };
  const Dot = ({ ok }) => <span style={{ color: ok ? "#22C55E" : "#EF4444", fontWeight: 800 }}>{ok ? "✔" : "✘"}</span>;

  return (
    <div>
      <div style={card}>
        <b>בדיקת מקורות נתונים של תיק ההשקעות</b>
        <div style={{ fontSize: 12.5, color: muted, margin: "6px 0 10px" }}>בודק בנפרד את שער הדולר, כל פרוקסי של Yahoo ואת מפתח ה-API, ומציג זמן תגובה ומחיר.</div>
        <div style={{ display: "flex", gap: 8 }}>
          <input className="st-input" dir="ltr" value={symbol} onChange={e => setSymbol(e.target.value)} placeholder="AAPL / TEVA.TA" />
          <button className="st-primary-btn" style={{ width: "auto", padding: "0 18px" }} disabled={running} onClick={run}>{running ? "בודק…" : "הרץ"}</button>
        </div>
      </div>
      {fb && <div style={card}><Dot ok={fb.ok} /> Firebase: {fb.ok ? `מחובר (${fb.ms}ms)` : fb.err}</div>}
      {rows && rows.map((r, i) => (
        <div key={i} style={card}>
          <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}><span><Dot ok={r.ok} /> {r.name}</span><span style={{ color: muted, fontSize: 12 }}>{r.ms}ms</span></div>
          <div style={{ fontSize: 12.5, color: r.ok ? muted : "#EF4444", marginTop: 4, wordBreak: "break-word" }}>{r.detail}</div>
        </div>
      ))}
      {rows && <div style={{ fontSize: 12, color: muted }}>מספיק שמקור אחד יעבוד כדי שהמחירים יתעדכנו. אם כולם נכשלו – הגדר מפתח Finnhub או פרוקסי משלך בלשונית "הגדרות אתר".</div>}
    </div>
  );
}
