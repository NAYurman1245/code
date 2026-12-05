const AuthContext = createContext({ user: null, isAdmin: false, cloudEnabled: false, cfgVersion: 0, signOut: () => {} });

function GateScreen({ dark, children }) {
  return (
    <div dir="rtl" style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", padding: 20, background: dark ? "#0A0F1D" : "#F0F4F8", fontFamily: "'Heebo', sans-serif" }}>
      <div style={{ width: "100%", maxWidth: 400, background: dark ? "#111827" : "#FFFFFF", border: `1.5px solid ${dark ? "#22314E" : "#E2E8F0"}`, borderRadius: 24, padding: "28px 22px", textAlign: "center", color: dark ? "#F8FAFC" : "#0F172A" }}>
        <img src="logo.png" alt="" style={{ width: 96, height: 96, objectFit: "contain", marginBottom: 8 }} />
        {children}
      </div>
    </div>
  );
}

function AuthGate({ children }) {
  const dark = (() => { try { return localStorage.getItem(DARK_MODE_KEY) === "true"; } catch (e) { return false; } })();
  const [session, setSession] = useState({ status: Cloud.enabled ? "loading" : "local" });
  const [cfgVersion, setCfgVersion] = useState(0);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const seq = useRef(0);

  useEffect(() => {
    const h = () => setCfgVersion(v => v + 1);
    window.addEventListener("appconfig", h);
    return () => window.removeEventListener("appconfig", h);
  }, []);

  useEffect(() => {
    if (!Cloud.enabled) return;
    return Cloud.onAuthChange(async (fbUser) => {
      const my = ++seq.current;
      if (!fbUser) { Cloud.detach(); setSession({ status: "signedout" }); return; }
      setSession({ status: "loading" });
      try {
        const res = await Cloud.startSession(fbUser);
        if (my !== seq.current) return;
        const user = { uid: fbUser.uid, email: fbUser.email, name: fbUser.displayName || fbUser.email, photo: fbUser.photoURL || "" };
        if (res.disabled) setSession({ status: "blocked", user });
        else setSession({ status: "ready", user, isAdmin: res.isAdmin });
      } catch (e) {
        if (my !== seq.current) return;
        setError(e && e.message ? e.message : String(e));
        setSession({ status: "error" });
      }
    });
  }, []);

  const signIn = async () => {
    setBusy(true); setError("");
    try { await Cloud.signIn(); }
    catch (e) { if (!e || e.code !== "auth/popup-closed-by-user") setError("ההתחברות נכשלה: " + (e && e.message ? e.message : e)); }
    setBusy(false);
  };
  const signOut = async () => {
    try { await Cloud.signOut(); }
    catch (e) {
      if (e && e.code === "unsynced") alert("יש שינויים שעדיין לא נשמרו בענן, ולכן ההתנתקות נעצרה כדי לא לאבד אותם. בדוק חיבור לאינטרנט ונסה שוב בעוד רגע.");
    }
  };

  const btn = { background: "#1435A9", color: "#fff", border: "none", borderRadius: 12, padding: "13px 16px", fontFamily: "inherit", fontWeight: 700, fontSize: 15, cursor: "pointer", width: "100%" };
  const muted = dark ? "#94A3B8" : "#64748B";

  if (session.status === "loading") {
    return <GateScreen dark={dark}><div style={{ color: muted, padding: "16px 0" }}>טוען…</div></GateScreen>;
  }
  if (session.status === "signedout") {
    return (
      <GateScreen dark={dark}>
        <h1 style={{ margin: "4px 0 6px", fontSize: 22, fontWeight: 900 }}>המרכז הפיננסי</h1>
        <p style={{ margin: "0 0 18px", fontSize: 13.5, color: muted, lineHeight: 1.6 }}>התחבר עם חשבון Google כדי לשמור את הנתונים שלך בענן ולגשת אליהם מכל מכשיר.</p>
        <button style={{ ...btn, opacity: busy ? 0.6 : 1 }} disabled={busy} onClick={signIn}>
          {busy ? "מתחבר…" : "התחברות עם Google"}
        </button>
        {error && <div style={{ color: "#D9534F", fontSize: 13, marginTop: 12 }}>{error}</div>}
        <p style={{ margin: "18px 0 0", fontSize: 11.5, color: muted, lineHeight: 1.6 }}>
          בהתחברות הנתונים שלך (משמרות, חובות, חשבונות, קופות חיסכון ותיק השקעות) נשמרים בענן, ונגישים למנהל המערכת לצורכי תחזוקה ותמיכה בלבד.
          מפתחות API אישיים נשארים במכשיר ואינם נשמרים בענן.
        </p>
      </GateScreen>
    );
  }
  if (session.status === "error") {
    return (
      <GateScreen dark={dark}>
        <h2 style={{ margin: "4px 0 8px", fontSize: 18 }}>אירעה שגיאה</h2>
        <p style={{ fontSize: 13, color: "#D9534F", wordBreak: "break-word" }}>{error}</p>
        <button style={btn} onClick={() => location.reload()}>נסה שוב</button>
        <button style={{ ...btn, background: "transparent", color: muted, marginTop: 8 }} onClick={signOut}>התנתק</button>
      </GateScreen>
    );
  }
  if (session.status === "blocked") {
    return (
      <GateScreen dark={dark}>
        <h2 style={{ margin: "4px 0 8px", fontSize: 18 }}>החשבון הושעה</h2>
        <p style={{ fontSize: 13.5, color: muted }}>הגישה לחשבון {session.user.email} הושעתה על ידי מנהל המערכת.</p>
        <button style={{ ...btn, background: "transparent", color: muted }} onClick={signOut}>התנתק</button>
      </GateScreen>
    );
  }

  const isAdmin = !!session.isAdmin;
  if (APP_CONFIG.maintenance.on && !isAdmin) {
    return (
      <GateScreen dark={dark}>
        <h2 style={{ margin: "4px 0 8px", fontSize: 18 }}>🛠️ האתר בתחזוקה</h2>
        <p style={{ fontSize: 14, color: muted, lineHeight: 1.6 }}>{APP_CONFIG.maintenance.message || "נחזור בקרוב."}</p>
        {session.user && <button style={{ ...btn, background: "transparent", color: muted }} onClick={signOut}>התנתק</button>}
      </GateScreen>
    );
  }

  const value = { user: session.user || null, isAdmin, cloudEnabled: Cloud.enabled, cfgVersion, signOut };
  return (
    <AuthContext.Provider value={value}>
      <React.Fragment key={session.user ? session.user.uid : "local"}>{children}</React.Fragment>
    </AuthContext.Provider>
  );
}
