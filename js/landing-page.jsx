function LandingPage({ onNavigate, darkMode, setDarkMode, shifts = [], debts = [], accounts = [], savingsGoals = [], liveShift, setLiveShift }) {
      const monthShifts = useMemo(() => {
        const currentYM = `${new Date().getFullYear()}-${pad(new Date().getMonth() + 1)}`;
        return (shifts || []).filter(s => s && s.date && String(s.date).startsWith(currentYM));
      }, [shifts]);

      const monthlyEarnings = useMemo(() => {
        return monthShifts.reduce((sum, s) => {
          const travel = Math.min(Number(s.travel) || 0, 22.6);
          const mins = Number(s.mins) || 0;
          const rate = Number(s.rate) || 0;
          return sum + ((mins / 60) * rate) + travel;
        }, 0);
      }, [monthShifts]);

      const totalOwedByMe = useMemo(() => {
        return (debts || []).filter(d => d && !d.isPaid && d.type === "i_owe").reduce((sum, d) => sum + (Number(d.amount) || 0), 0);
      }, [debts]);

      const totalSavings = useMemo(() => {
        return (savingsGoals || []).reduce((sum, g) => sum + (Number(g.currentAmount) || 0), 0);
      }, [savingsGoals]);

      return (
        <div style={{ minHeight: "100vh", display: "flex", justifyContent: "center", padding: "0 12px", background: darkMode ? "#141619" : "#F2EFE9" }}>
          <div style={{ width: "100%", maxWidth: 480, minHeight: "100vh", display: "flex", flexDirection: "column", padding: "20px 8px 40px" }}>
            
            {/* Top Bar */}
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 28 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <img src="logo.png" alt="PFH Logo" style={{ width: 42, height: 42, borderRadius: 12, objectFit: "contain" }} />
                <div>
                  <div style={{ fontWeight: 800, fontSize: 18, color: darkMode ? '#E4E5E9' : '#1E2430', lineHeight: 1.2 }}>המרכז הפיננסי</div>
                  <div style={{ fontSize: 12, color: darkMode ? '#8B8F96' : '#9AA1AC' }}>ניהול משכורות, חסכונות וחובות</div>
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

            <LiveTimerWidget liveShift={liveShift} darkMode={darkMode} navigateToSalaries={onNavigate} />

            {/* Quick Hero Banner */}
            <div style={{
              background: darkMode ? "linear-gradient(135deg, #2A251B 0%, #1F2024 100%)" : "linear-gradient(135deg, #FFF6E4 0%, #F8E8C9 100%)",
              border: `1.5px solid ${darkMode ? '#4A3F28' : '#F2DFA8'}`,
              borderRadius: 22,
              padding: "22px 20px",
              marginBottom: 28,
              position: "relative",
              overflow: "hidden"
            }}>
              <div style={{ position: "absolute", top: -20, left: -20, width: 100, height: 100, background: "rgba(232,149,46,0.12)", borderRadius: "50%", pointerEvents: "none" }} />
              
              <div style={{ display: "flex", justifyContent: "center", marginBottom: 12 }}>
                <img src="logo.png" alt="PFH Logo" style={{ width: 120, height: 120, objectFit: "contain", filter: darkMode ? 'brightness(1.1)' : 'none' }} />
              </div>
              <div style={{ fontSize: 13, fontWeight: 600, color: darkMode ? '#E8C567' : '#8A6D3B', marginBottom: 4, textAlign: 'center' }}>ברוכים הבאים</div>
              <h1 style={{ margin: "0 0 12px 0", fontSize: 24, fontWeight: 900, color: darkMode ? '#FFFFFF' : '#1E2430', letterSpacing: "-0.5px", textAlign: 'center' }}>
                מה תרצה לנהל היום?
              </h1>
              <p style={{ margin: 0, fontSize: 13.5, color: darkMode ? '#A5A9B2' : '#6B7280', lineHeight: 1.5, textAlign: 'center' }}>
                בחר באחת המערכות למעקב מסודר אחר שעות העבודה, המשכורות, החסכונות והכסף האישי שלך.
              </p>

              {/* Quick glance metrics */}
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 8, marginTop: 18, paddingTop: 16, borderTop: `1px dashed ${darkMode ? '#5A4D2E' : '#E9CE87'}` }}>
                <div>
                  <div style={{ fontSize: 11, color: darkMode ? '#C4A254' : '#8A6D3B' }}>משכורת החודש</div>
                  <div style={{ fontFamily: "'Roboto Mono', monospace", fontWeight: 700, fontSize: 15, color: darkMode ? '#E8C567' : '#5C4319' }}>
                    {fmtMoney(monthlyEarnings)}
                  </div>
                </div>
                <div>
                  <div style={{ fontSize: 11, color: darkMode ? '#C4A254' : '#8A6D3B' }}>חובות לאנשים</div>
                  <div style={{ fontFamily: "'Roboto Mono', monospace", fontWeight: 700, fontSize: 15, color: totalOwedByMe > 0 ? "#D9534F" : (darkMode ? '#E8C567' : '#5C4319') }}>
                    {fmtMoney(totalOwedByMe)}
                  </div>
                </div>
                <div>
                  <div style={{ fontSize: 11, color: darkMode ? '#C4A254' : '#8A6D3B' }}>בתוך קופות חיסכון</div>
                  <div style={{ fontFamily: "'Roboto Mono', monospace", fontWeight: 700, fontSize: 15, color: "#00897B" }}>
                    {fmtMoney(totalSavings)}
                  </div>
                </div>
              </div>
            </div>

            {/* Main Action Buttons / Cards */}
            <div style={{ display: "flex", flexDirection: "column", gap: 16, flex: 1 }}>
              
              {/* BUTTON 1: ניהול משכורות */}
              <div 
                onClick={() => onNavigate("salaries")}
                className="st-landing-card"
                style={{
                  background: darkMode ? "#25262B" : "#FFFFFF",
                  border: `2px solid ${darkMode ? '#3A3B40' : '#EEE9DE'}`,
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
                    <div style={{ width: 46, height: 46, borderRadius: 14, background: "rgba(232,149,46,0.15)", color: "#E8952E", display: "flex", alignItems: "center", justifyContent: "center" }}>
                      <Briefcase size={24} />
                    </div>
                    <div>
                      <div style={{ fontSize: 19, fontWeight: 800, color: darkMode ? '#E4E5E9' : '#1E2430' }}>
                        ניהול משכורות
                      </div>
                      <div style={{ fontSize: 12.5, color: darkMode ? '#8B8F96' : '#9AA1AC' }}>
                        יומן משמרות, שעות ותעריפים
                      </div>
                    </div>
                  </div>
                  <div style={{ width: 32, height: 32, borderRadius: "50%", background: darkMode ? '#333438' : '#F7F4EE', display: "flex", alignItems: "center", justifyContent: "center", color: "#E8952E" }}>
                    <ArrowLeft size={18} />
                  </div>
                </div>

                <p style={{ margin: 0, fontSize: 13.5, color: darkMode ? '#A5A9B2' : '#6B7280', lineHeight: 1.5 }}>
                  מעקב מלא אחר משמרות עבודה, חישוב שכר שעות ונסיעות אוטומטי, טיימר חי, לוח שנה חודשי וייצוא דוחות PDF למעסיק.
                </p>

                <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 4 }}>
                  <span className="st-tag">⏱️ טיימר חי</span>
                  <span className="st-tag">📅 לוח שנה</span>
                  <span className="st-tag">📄 דוחות PDF</span>
                  <span className="st-tag">🎯 יעדים ומס</span>
                </div>
              </div>

              {/* BUTTON 2: ניהול כספים */}
              <div 
                onClick={() => onNavigate("finances")}
                className="st-landing-card"
                style={{
                  background: darkMode ? "#25262B" : "#FFFFFF",
                  border: `2px solid ${darkMode ? '#3A3B40' : '#EEE9DE'}`,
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
                    <div style={{ width: 46, height: 46, borderRadius: 14, background: "rgba(76,122,146,0.15)", color: "#4C7A92", display: "flex", alignItems: "center", justifyContent: "center" }}>
                      <Wallet size={24} />
                    </div>
                    <div>
                      <div style={{ fontSize: 19, fontWeight: 800, color: darkMode ? '#E4E5E9' : '#1E2430' }}>
                        ניהול כספים
                      </div>
                      <div style={{ fontSize: 12.5, color: darkMode ? '#8B8F96' : '#9AA1AC' }}>
                        חובות, קופות חיסכון, יתרות ותנועות
                      </div>
                    </div>
                  </div>
                  <div style={{ width: 32, height: 32, borderRadius: "50%", background: darkMode ? '#333438' : '#F7F4EE', display: "flex", alignItems: "center", justifyContent: "center", color: "#4C7A92" }}>
                    <ArrowLeft size={18} />
                  </div>
                </div>

                <p style={{ margin: 0, fontSize: 13.5, color: darkMode ? '#A5A9B2' : '#6B7280', lineHeight: 1.5 }}>
                  ניהול כל הכספים האישיים שלך: רישום חובות לאנשים עם הערות ושיתוף WhatsApp, קופות חיסכון עם יעדים גרפיים, חשבונות והוצאות.
                </p>

                <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 4 }}>
                  <span className="st-tag" style={{ color: "#4C7A92" }}>🤝 חובות והלוואות</span>
                  <span className="st-tag" style={{ color: "#25D366" }}>💬 שיתוף WhatsApp</span>
                  <span className="st-tag" style={{ color: "#E8952E" }}>🎯 קופות חיסכון</span>
                  <span className="st-tag" style={{ color: "#00897B" }}>🏦 יתרות ושווי</span>
                </div>
              </div>

            </div>

            {/* Footer info */}
            <div style={{ textAlign: "center", marginTop: 32, fontSize: 12, color: darkMode ? '#6B7280' : '#B8BCC4' }}>
              הנתונים נשמרים מקומית באופן מאובטח במכשיר שלך
            </div>

          </div>
        </div>
      );
    }