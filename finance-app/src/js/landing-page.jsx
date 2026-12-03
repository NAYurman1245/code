function LandingPage({ onNavigate, darkMode, setDarkMode, shifts = [], debts = [], accounts = [], savingsGoals = [], taxPercent = 0, liveShift, setLiveShift, announcement, user, isAdmin, onSignOut }) {
      const monthShifts = useMemo(() => {
        const currentYM = `${new Date().getFullYear()}-${pad(new Date().getMonth() + 1)}`;
        return (shifts || []).filter(s => s && s.date && String(s.date).startsWith(currentYM));
      }, [shifts]);

      const { cfgVersion } = useContext(AuthContext);
      const monthlyEarnings = useMemo(() => {
        const tm = effectiveTravelMap(monthShifts);
        const gross = monthShifts.reduce((sum, s) => {
          const travel = tm.has(s) ? tm.get(s) : Math.min(Number(s.travel) || 0, APP_CONFIG.travelCap);
          return sum + (((Number(s.mins) || 0) / 60) * (Number(s.rate) || 0)) + travel;
        }, 0);
        return taxPercent > 0 ? gross * (1 - taxPercent / 100) : gross;
      }, [monthShifts, taxPercent, cfgVersion]);

      const totalOwedByMe = useMemo(() => {
        return (debts || []).filter(d => d && !d.isPaid && d.type === "i_owe").reduce((sum, d) => sum + (Number(d.amount) || 0), 0);
      }, [debts]);

      const totalSavings = useMemo(() => {
        return (savingsGoals || []).reduce((sum, g) => sum + (Number(g.currentAmount) || 0), 0);
      }, [savingsGoals]);

      // Portfolio KPIs (read directly from localStorage for landing page summary)
      const portfolioKPI = useMemo(() => {
        try {
          const raw = localStorage.getItem("portfolio-tracker:holdings");
          if (!raw) return null;
          const holdings = JSON.parse(raw);
          if (!Array.isArray(holdings) || !holdings.length) return null;

          const displayCur = localStorage.getItem("portfolio-tracker:displayCurrency") || "USD";
          const rate = Number(localStorage.getItem("portfolio-tracker:usdIlsRate")) || APP_CONFIG.fallbackUsdIls;

          // single source of truth: same calculation engine as the portfolio page
          const { totalValue, totalPL, totalPLPct } = calcPortfolio(holdings, displayCur, rate);
          return { totalValue, totalPL, plPct: totalPLPct, count: holdings.length, displayCur };
        } catch { return null; }
      }, []);

      const fmtCurShort = (n, cur = "USD") => {
        const v = Number(n || 0);
        const sym = cur === "ILS" ? "₪" : "$";
        if (Math.abs(v) >= 1000) return (v >= 0 ? `+${sym}` : `-${sym}`) + (Math.abs(v)/1000).toFixed(1) + "K";
        return (v >= 0 ? sym : `-${sym}`) + Math.abs(v).toFixed(0);
      };

      return (
        <div style={{ minHeight: "100vh", display: "flex", justifyContent: "center", padding: "0 12px", background: darkMode ? "#0A0F1D" : "#F0F4F8" }}>
          <div style={{ width: "100%", maxWidth: 480, minHeight: "100vh", display: "flex", flexDirection: "column", padding: "20px 8px 40px" }}>
            
            {/* Top Bar */}
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 28 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <img src="logo.png" alt="PFH Logo" style={{ width: 42, height: 42, borderRadius: 12, objectFit: "contain" }} />
                <div>
                  <div style={{ fontWeight: 800, fontSize: 18, color: darkMode ? '#F8FAFC' : '#0F172A', lineHeight: 1.2 }}>המרכז הפיננסי</div>
                  <div style={{ fontSize: 12, color: darkMode ? '#94A3B8' : '#64748B' }}>ניהול משכורות, חסכונות וחובות</div>
                </div>
              </div>
              <button 
                className="st-icon-btn" 
                onClick={() => setDarkMode(!darkMode)}
                title={darkMode ? "מצב יום" : "מצב לילה"}
              >
                {darkMode ? <Sun size={18} /> : <Moon size={18} />}
              </button>
            </div>

            {/* Admin announcement */}
            {announcement && announcement.text && (
              <div style={{ background: announcement.level === "warn" ? (darkMode ? "#4A3410" : "#FFF5E6") : announcement.level === "success" ? (darkMode ? "#12372F" : "#E8F8F2") : (darkMode ? "#172B54" : "#EEF4FF"), border: `1px solid ${announcement.level === "warn" ? "#F59E0B" : announcement.level === "success" ? "#059669" : "#3B82F6"}`, color: darkMode ? "#F8FAFC" : "#0F172A", borderRadius: 14, padding: "10px 14px", fontSize: 13.5, marginBottom: 16, lineHeight: 1.5 }}>
                📢 {announcement.text}
              </div>
            )}

            {/* Signed-in user row */}
            {user && (
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, marginBottom: 16, fontSize: 12.5, color: darkMode ? "#94A3B8" : "#64748B" }}>
                <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>מחובר: {user.email}</span>
                <span style={{ display: "flex", gap: 6, flexShrink: 0 }}>
                  {isAdmin && <button className="st-chip" style={{ padding: "4px 10px", fontSize: 12 }} onClick={() => onNavigate("admin")}>⚙️ ניהול</button>}
                  <button className="st-chip" style={{ padding: "4px 10px", fontSize: 12 }} onClick={onSignOut}>התנתק</button>
                </span>
              </div>
            )}

            <LiveTimerWidget liveShift={liveShift} darkMode={darkMode} navigateToSalaries={onNavigate} />

            {/* Quick Hero Banner */}
            <div style={{
              background: darkMode ? "linear-gradient(135deg, #0F1E3D 0%, #172B54 100%)" : "linear-gradient(135deg, #EEF4FF 0%, #E0EDFF 100%)",
              border: `1.5px solid ${darkMode ? '#254179' : '#BFDBFE'}`,
              borderRadius: 22,
              padding: "22px 20px",
              marginBottom: 28,
              position: "relative",
              overflow: "hidden"
            }}>
              <div style={{ position: "absolute", top: -20, left: -20, width: 100, height: 100, background: "rgba(20,53,169,0.12)", borderRadius: "50%", pointerEvents: "none" }} />
              
              <div style={{ display: "flex", justifyContent: "center", marginBottom: 12 }}>
                <img src="logo.png" alt="PFH Logo" style={{ width: 120, height: 120, objectFit: "contain", filter: darkMode ? 'brightness(1.1)' : 'none' }} />
              </div>
              <div style={{ fontSize: 13, fontWeight: 600, color: darkMode ? '#93C5FD' : '#1E40AF', marginBottom: 4, textAlign: 'center' }}>ברוכים הבאים</div>
              <h1 style={{ margin: "0 0 12px 0", fontSize: 24, fontWeight: 900, color: darkMode ? '#FFFFFF' : '#0F172A', letterSpacing: "-0.5px", textAlign: 'center' }}>
                מה תרצה לנהל היום?
              </h1>
              <p style={{ margin: 0, fontSize: 13.5, color: darkMode ? '#CBD5E1' : '#475569', lineHeight: 1.5, textAlign: 'center' }}>
                בחר באחת המערכות למעקב מסודר אחר שעות העבודה, המשכורות, החסכונות והכסף האישי שלך.
              </p>

              {/* Quick glance metrics */}
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 8, marginTop: 18, paddingTop: 16, borderTop: `1px dashed ${darkMode ? '#254179' : '#C7D8FD'}` }}>
                <div>
                  <div style={{ fontSize: 11, color: darkMode ? '#93C5FD' : '#1E40AF' }}>{taxPercent > 0 ? "משכורת החודש (נטו משוער)" : "משכורת החודש (ברוטו)"}</div>
                  <div style={{ fontFamily: "'Roboto Mono', monospace", fontWeight: 700, fontSize: 15, color: darkMode ? '#FBBF24' : '#0D2C8A' }}>
                    {fmtMoney(monthlyEarnings)}
                  </div>
                </div>
                <div>
                  <div style={{ fontSize: 11, color: darkMode ? '#93C5FD' : '#1E40AF' }}>חובות לאנשים</div>
                  <div style={{ fontFamily: "'Roboto Mono', monospace", fontWeight: 700, fontSize: 15, color: totalOwedByMe > 0 ? "#D9534F" : (darkMode ? '#FBBF24' : '#0D2C8A') }}>
                    {fmtMoney(totalOwedByMe)}
                  </div>
                </div>
                <div>
                  <div style={{ fontSize: 11, color: darkMode ? '#93C5FD' : '#1E40AF' }}>בתוך קופות חיסכון</div>
                  <div style={{ fontFamily: "'Roboto Mono', monospace", fontWeight: 700, fontSize: 15, color: darkMode ? '#34D399' : '#059669' }}>
                    {fmtMoney(totalSavings)}
                  </div>
                </div>
              </div>
            </div>

            {/* Main Action Buttons / Cards */}
            <div style={{ display: "flex", flexDirection: "column", gap: 16, flex: 1 }}>
              
              {/* BUTTON 1: ניהול משכורות */}
              {(APP_CONFIG.features.salaries !== false || isAdmin) && (
              <div 
                onClick={() => onNavigate("salaries")}
                className="st-landing-card"
                style={{
                  background: darkMode ? "#111827" : "#FFFFFF",
                  border: `2px solid ${darkMode ? '#1E293B' : '#E2E8F0'}`,
                  borderRadius: 20,
                  padding: "22px 20px",
                  cursor: "pointer",
                  transition: "all 0.2s ease",
                  display: "flex",
                  flexDirection: "column",
                  gap: 12,
                  boxShadow: "0 8px 24px rgba(0,0,0,0.04)"
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                    <div style={{ width: 46, height: 46, borderRadius: 14, background: "rgba(20,53,169,0.12)", color: "#1435A9", display: "flex", alignItems: "center", justifyContent: "center" }}>
                      <Briefcase size={24} />
                    </div>
                    <div>
                      <div style={{ fontSize: 19, fontWeight: 800, color: darkMode ? '#F8FAFC' : '#0F172A' }}>
                        ניהול משכורות
                      </div>
                      <div style={{ fontSize: 12.5, color: darkMode ? '#94A3B8' : '#64748B' }}>
                        יומן משמרות, שעות ותעריפים
                      </div>
                    </div>
                  </div>
                  <div style={{ width: 32, height: 32, borderRadius: "50%", background: darkMode ? '#1E293B' : '#F1F5F9', display: "flex", alignItems: "center", justifyContent: "center", color: "#1435A9" }}>
                    <ArrowLeft size={18} />
                  </div>
                </div>

                <p style={{ margin: 0, fontSize: 13.5, color: darkMode ? '#94A3B8' : '#64748B', lineHeight: 1.5 }}>
                  מעקב מלא אחר משמרות עבודה, חישוב שכר שעות ונסיעות אוטומטי, טיימר חי, לוח שנה חודשי וייצוא דוחות PDF למעסיק.
                </p>

                <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 4 }}>
                  <span className="st-tag">⏱️ טיימר חי</span>
                  <span className="st-tag">📅 לוח שנה</span>
                  <span className="st-tag">📄 דוחות PDF</span>
                  <span className="st-tag">🎯 יעדים ומס</span>
                </div>
              </div>
              )}

              {/* BUTTON 2: ניהול כספים */}
              {(APP_CONFIG.features.finances !== false || isAdmin) && (
              <div 
                onClick={() => onNavigate("finances")}
                className="st-landing-card"
                style={{
                  background: darkMode ? "#111827" : "#FFFFFF",
                  border: `2px solid ${darkMode ? '#1E293B' : '#E2E8F0'}`,
                  borderRadius: 20,
                  padding: "22px 20px",
                  cursor: "pointer",
                  transition: "all 0.2s ease",
                  display: "flex",
                  flexDirection: "column",
                  gap: 12,
                  boxShadow: "0 8px 24px rgba(0,0,0,0.04)"
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                    <div style={{ width: 46, height: 46, borderRadius: 14, background: "rgba(245,158,11,0.15)", color: "#D97706", display: "flex", alignItems: "center", justifyContent: "center" }}>
                      <Wallet size={24} />
                    </div>
                    <div>
                      <div style={{ fontSize: 19, fontWeight: 800, color: darkMode ? '#F8FAFC' : '#0F172A' }}>
                        ניהול כספים
                      </div>
                      <div style={{ fontSize: 12.5, color: darkMode ? '#94A3B8' : '#64748B' }}>
                        חובות, קופות חיסכון, יתרות ותנועות
                      </div>
                    </div>
                  </div>
                  <div style={{ width: 32, height: 32, borderRadius: "50%", background: darkMode ? '#1E293B' : '#F1F5F9', display: "flex", alignItems: "center", justifyContent: "center", color: "#D97706" }}>
                    <ArrowLeft size={18} />
                  </div>
                </div>

                <p style={{ margin: 0, fontSize: 13.5, color: darkMode ? '#94A3B8' : '#64748B', lineHeight: 1.5 }}>
                  ניהול כל הכספים האישיים שלך: רישום חובות לאנשים עם הערות ושיתוף WhatsApp, קופות חיסכון עם יעדים גרפיים, חשבונות והוצאות.
                </p>

                <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 4 }}>
                  <span className="st-tag" style={{ color: "#1435A9" }}>🤝 חובות והלוואות</span>
                  <span className="st-tag" style={{ color: "#25D366" }}>💬 שיתוף WhatsApp</span>
                  <span className="st-tag" style={{ color: "#D97706" }}>🎯 קופות חיסכון</span>
                  <span className="st-tag" style={{ color: "#059669" }}>🏦 יתרות ושווי</span>
                </div>
              </div>
              )}

              {/* BUTTON 3: ניהול תיק השקעות */}
              {(APP_CONFIG.features.portfolio !== false || isAdmin) && (
              <div 
                onClick={() => onNavigate("portfolio")}
                className="st-landing-card"
                style={{
                  background: darkMode ? "#111827" : "#FFFFFF",
                  border: `2px solid ${darkMode ? '#1E293B' : '#E2E8F0'}`,
                  borderRadius: 20,
                  padding: "22px 20px",
                  cursor: "pointer",
                  transition: "all 0.2s ease",
                  display: "flex",
                  flexDirection: "column",
                  gap: 12,
                  boxShadow: "0 8px 24px rgba(0,0,0,0.04)"
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                    <div style={{ width: 46, height: 46, borderRadius: 14, background: "rgba(34,197,94,0.15)", color: "#16A34A", display: "flex", alignItems: "center", justifyContent: "center" }}>
                      <TrendingUp size={24} />
                    </div>
                    <div>
                      <div style={{ fontSize: 19, fontWeight: 800, color: darkMode ? '#F8FAFC' : '#0F172A' }}>
                        תיק השקעות
                      </div>
                      <div style={{ fontSize: 12.5, color: darkMode ? '#94A3B8' : '#64748B' }}>
                        מניות, מחירים ורווחים בזמן אמת
                      </div>
                    </div>
                  </div>
                  <div style={{ width: 32, height: 32, borderRadius: "50%", background: darkMode ? '#1E293B' : '#F1F5F9', display: "flex", alignItems: "center", justifyContent: "center", color: "#16A34A" }}>
                    <ArrowLeft size={18} />
                  </div>
                </div>

                <p style={{ margin: 0, fontSize: 13.5, color: darkMode ? '#94A3B8' : '#64748B', lineHeight: 1.5 }}>
                  מעקב אחר אחזקות מניות עם עדכוני מחיר אוטומטיים, חישוב רווח/הפסד, גרף פיזור, וייצוא דוחות CSV ו-PDF.
                </p>

                {/* Portfolio mini-KPI strip (shown only if holdings exist) */}
                {portfolioKPI && (
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 6, paddingTop: 10, borderTop: `1px dashed ${darkMode ? '#1E293B' : '#E2E8F0'}` }}>
                    <div>
                      <div style={{ fontSize: 10, color: darkMode ? '#94A3B8' : '#64748B' }}>שווי תיק</div>
                      <div style={{ fontFamily: "'Roboto Mono', monospace", fontWeight: 700, fontSize: 13, color: darkMode ? '#34D399' : '#16A34A' }}>
                        {(portfolioKPI.displayCur === "ILS" ? "₪" : "$") + Math.round(portfolioKPI.totalValue).toLocaleString()}
                      </div>
                    </div>
                    <div>
                      <div style={{ fontSize: 10, color: darkMode ? '#94A3B8' : '#64748B' }}>רווח/הפסד</div>
                      <div style={{ fontFamily: "'Roboto Mono', monospace", fontWeight: 700, fontSize: 13, color: portfolioKPI.totalPL >= 0 ? "#22C55E" : "#EF4444" }}>
                        {portfolioKPI.totalPL >= 0 ? "▲" : "▼"} {fmtCurShort(portfolioKPI.totalPL, portfolioKPI.displayCur)}
                      </div>
                    </div>
                    <div>
                      <div style={{ fontSize: 10, color: darkMode ? '#94A3B8' : '#64748B' }}>מניות</div>
                      <div style={{ fontFamily: "'Roboto Mono', monospace", fontWeight: 700, fontSize: 13, color: darkMode ? '#F8FAFC' : '#0F172A' }}>
                        {portfolioKPI.count}
                      </div>
                    </div>
                  </div>
                )}

                <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 4 }}>
                  <span className="st-tag" style={{ color: "#16A34A" }}>📈 מחירים חיים</span>
                  <span className="st-tag" style={{ color: "#7C3AED" }}>🥧 גרף פיזור</span>
                  <span className="st-tag" style={{ color: "#0D9488" }}>📊 ייצוא דוחות</span>
                  <span className="st-tag" style={{ color: "#1435A9" }}>💰 ר/ה אוטומטי</span>
                </div>
              </div>
              )}
            </div>

            {/* Footer info */}
            <div style={{ textAlign: "center", marginTop: 32, fontSize: 12, color: darkMode ? '#64748B' : '#94A3B8' }}>
              הנתונים נשמרים מקומית באופן מאובטח במכשיר שלך
            </div>

          </div>
        </div>
      );
    }