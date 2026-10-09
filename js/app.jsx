function App() {
      const [currentPage, setCurrentPage] = useState("landing"); // 'landing' | 'salaries' | 'finances' | 'portfolio'
      const [darkMode, setDarkMode] = useState(false);
      const [shifts, setShifts] = useState([]);
      const [debts, setDebts] = useState([]);
      const [accounts, setAccounts] = useState([]);
      const [savingsGoals, setSavingsGoals] = useState([]);
      const [events, setEvents] = useState([]);
      const [liveShift, setLiveShift] = useState(null);
      const [loaded, setLoaded] = useState(false);

      useEffect(() => {
        (async () => {
          try {
            const pageRes = await windowStorage.get(CURRENT_PAGE_KEY);
            if (pageRes && pageRes.value) setCurrentPage(pageRes.value);
          } catch(e) {}
          try {
            const darkRes = await windowStorage.get(DARK_MODE_KEY);
            if (darkRes && darkRes.value === "true") setDarkMode(true);
          } catch(e) {}
          try {
            const sRes = await windowStorage.get(STORAGE_KEY);
            if (sRes && sRes.value) setShifts(JSON.parse(sRes.value));
          } catch(e) {}
          try {
            const dRes = await windowStorage.get(DEBTS_KEY);
            if (dRes && dRes.value) setDebts(JSON.parse(dRes.value));
          } catch(e) {}
          try {
            const aRes = await windowStorage.get(ACCOUNTS_KEY);
            if (aRes && aRes.value) setAccounts(JSON.parse(aRes.value));
          } catch(e) {}
          try {
            const sgRes = await windowStorage.get(SAVINGS_GOALS_KEY);
            if (sgRes && sgRes.value) setSavingsGoals(JSON.parse(sgRes.value));
          } catch(e) {}
          try {
            const evRes = await windowStorage.get("pfh_events");
            if (evRes && evRes.value) setEvents(JSON.parse(evRes.value));
          } catch(e) {}
          try {
            const lsRes = await windowStorage.get("pfh_liveshift");
            if (lsRes && lsRes.value) setLiveShift(JSON.parse(lsRes.value));
          } catch(e) {}
          setLoaded(true);
        })();
      }, []);

      useEffect(() => {
        if (loaded) windowStorage.set("pfh_events", JSON.stringify(events)).catch(()=>{});
      }, [events, loaded]);
      useEffect(() => {
        if (loaded) {
          if (liveShift) windowStorage.set("pfh_liveshift", JSON.stringify(liveShift)).catch(()=>{});
          else windowStorage.remove("pfh_liveshift").catch(()=>{});
        }
      }, [liveShift, loaded]);

      useEffect(() => {
        if (loaded) {
          windowStorage.set(CURRENT_PAGE_KEY, currentPage).catch(() => {});
        }
      }, [currentPage, loaded]);

      useEffect(() => {
        if (loaded) {
          windowStorage.set(DARK_MODE_KEY, String(darkMode)).catch(() => {});
          if (darkMode) document.body.classList.add("dark-mode");
          else document.body.classList.remove("dark-mode");
        }
      }, [darkMode, loaded]);

      return (
        <>
          <style>{`
            * { box-sizing: border-box; }
            .st-input {
              background: ${darkMode ? '#111827' : '#FFFFFF'}; border: 1.5px solid ${darkMode ? '#22314E' : '#E2E8F0'}; color: ${darkMode ? '#F8FAFC' : '#0F172A'}; border-radius: 10px;
              padding: 11px 12px; font-family: 'Heebo', sans-serif; font-size: 15px; width: 100%;
              outline: none; transition: border-color .15s ease, box-shadow .15s ease; -webkit-appearance: none; appearance: none;
            }
            .st-input:focus { border-color: #1435A9; box-shadow: 0 0 0 3px rgba(20,53,169,0.15); }
            .st-input::-webkit-calendar-picker-indicator { cursor: pointer; opacity: 0.6; ${darkMode ? 'filter: invert(1);' : ''} }
            textarea.st-input { font-family: 'Heebo', sans-serif; }
            .st-fab {
              background: #1435A9; color: #FFFFFF; border: none; border-radius: 50%; width: 56px; height: 56px;
              display: flex; align-items: center; justify-content: center; cursor: pointer;
              box-shadow: 0 8px 20px rgba(20,53,169,0.35); transition: transform .15s ease;
              z-index: 25;
            }
            .st-fab:active { transform: scale(0.94); }
            .st-fab-timer {
              position: absolute; bottom: 188px; left: 20px;
              background: #F59E0B; color: #FFFFFF; border: none; border-radius: 50%; width: 44px; height: 44px;
              display: flex; align-items: center; justify-content: center; cursor: pointer;
              box-shadow: 0 4px 12px rgba(245,158,11,0.4); transition: transform .15s ease;
              z-index: 25;
            }
            .st-fab-timer:active { transform: scale(0.94); }
            .st-fab-stop {
              background: #D9534F; color: #FFFFFF; border: none; border-radius: 50%; width: 56px; height: 56px;
              display: flex; align-items: center; justify-content: center; cursor: pointer;
              box-shadow: 0 8px 20px rgba(217,83,79,0.4); transition: transform .15s ease;
              animation: st-pulse 2s infinite; position: absolute; bottom: 124px; left: 20px;
              z-index: 25;
            }
            @keyframes st-pulse {
              0% { box-shadow: 0 0 0 0 rgba(217,83,79, 0.7); }
              70% { box-shadow: 0 0 0 15px rgba(217,83,79, 0); }
              100% { box-shadow: 0 0 0 0 rgba(217,83,79, 0); }
            }
            @keyframes pulse {
              0% { box-shadow: 0 0 0 0 rgba(20,53,169, 0.7); }
              70% { box-shadow: 0 0 0 15px rgba(20,53,169, 0); }
              100% { box-shadow: 0 0 0 0 rgba(20,53,169, 0); }
            }
            .st-primary-btn {
              background: #1435A9; color: #FFFFFF; border: none; border-radius: 12px; padding: 14px 16px;
              font-family: 'Heebo', sans-serif; font-weight: 700; font-size: 15px; cursor: pointer; width: 100%;
              display: flex; align-items: center; justify-content: center; gap: 6px; transition: transform .15s ease, background .15s ease;
            }
            .st-primary-btn:active { transform: scale(0.98); background: #0D2C8A; }
            .st-ghost-btn {
              background: transparent; color: #D9534F; border: 1.5px solid ${darkMode ? '#4A2A2A' : '#F0D2D0'}; border-radius: 12px;
              padding: 13px 16px; font-family: 'Heebo', sans-serif; font-weight: 600; font-size: 14px; cursor: pointer;
              width: 100%; display: flex; align-items: center; justify-content: center; gap: 6px; margin-top: 8px;
            }
            .st-export-btn {
              background: ${darkMode ? '#1E293B' : '#FFFFFF'}; color: ${darkMode ? '#F8FAFC' : '#0F172A'}; border: 1.5px solid ${darkMode ? '#334155' : '#E2E8F0'}; border-radius: 12px;
              padding: 12px 16px; font-family: 'Heebo', sans-serif; font-weight: 600; font-size: 14px; cursor: pointer;
              width: 100%; display: flex; align-items: center; justify-content: center; gap: 6px; margin-top: 14px; transition: background .2s ease;
            }
            .st-export-btn:active { background: ${darkMode ? '#24324D' : '#F1F5F9'}; }
            .st-row { 
              display: flex; align-items: center; gap: 10px; padding: 13px 4px; border-bottom: 1px solid ${darkMode ? '#1E293B' : '#E2E8F0'}; cursor: pointer; 
            }
            .st-row:active { background: ${darkMode ? '#1E293B' : '#F1F5F9'}; }
            .st-del { background: transparent; border: none; color: ${darkMode ? '#64748B' : '#94A3B8'}; cursor: pointer; padding: 8px; border-radius: 8px; display: flex; }
            .st-del:active { color: #D9534F; background: ${darkMode ? '#4A2A2A' : '#FBEAEA'}; }
            .st-chip {
              background: ${darkMode ? '#1E293B' : '#FFFFFF'}; border: 1.5px solid ${darkMode ? '#334155' : '#E2E8F0'}; border-radius: 20px; padding: 6px 12px;
              font-family: 'Heebo', sans-serif; font-size: 13px; font-weight: 600; color: ${darkMode ? '#F8FAFC' : '#0F172A'};
              display: flex; align-items: center; gap: 5px; cursor: pointer; white-space: nowrap; transition: all .15s ease;
            }
            .st-tag {
              background: ${darkMode ? '#1E293B' : '#EEF2FF'}; color: ${darkMode ? '#93C5FD' : '#1E40AF'};
              border-radius: 8px; padding: 4px 8px; font-size: 11.5px; font-weight: 600;
            }
            .st-landing-card:hover {
              transform: translateY(-2px);
              border-color: #1435A9 !important;
            }
            .st-icon-btn {
              background: ${darkMode ? '#1E293B' : '#FFFFFF'}; border: 1.5px solid ${darkMode ? '#334155' : '#E2E8F0'}; border-radius: 10px; width: 38px; height: 38px;
              display: flex; align-items: center; justify-content: center; cursor: pointer; color: ${darkMode ? '#94A3B8' : '#64748B'};
            }
            .st-sheet-backdrop { position: fixed; inset: 0; background: rgba(0,0,0,0.6); z-index: 40; animation: st-fade .18s ease; }
            .st-sheet {
              position: fixed; bottom: 0; left: 0; right: 0; z-index: 41; background: ${darkMode ? '#111827' : '#FFFFFF'}; border-radius: 22px 22px 0 0;
              padding: 10px 18px 22px; max-width: 460px; margin: 0 auto; animation: st-slideup .22s cubic-bezier(.2,.9,.3,1);
              box-shadow: 0 -10px 30px rgba(0,0,0,0.4); max-height: 88vh; overflow-y: auto;
            }
            @keyframes st-fade { from { opacity: 0; } to { opacity: 1; } }
            @keyframes st-slideup { from { transform: translateY(100%); } to { transform: translateY(0); } }
            .st-menu {
              position: absolute; top: 46px; background: ${darkMode ? '#1E293B' : '#FFFFFF'}; border: 1.5px solid ${darkMode ? '#334155' : '#E2E8F0'}; border-radius: 12px;
              box-shadow: 0 8px 24px rgba(0,0,0,0.2); z-index: 30; overflow: hidden;
            }
            .st-menu-item { padding: 11px 14px; font-size: 14px; font-family: 'Heebo', sans-serif; cursor: pointer; color: ${darkMode ? '#F8FAFC' : '#0F172A'}; }
            .st-menu-item:active { background: ${darkMode ? '#24324D' : '#F1F5F9'}; }
            .st-tab {
              flex: 1; display: flex; flex-direction: column; align-items: center; gap: 3px; padding: 9px 0 6px;
              background: none; border: none; cursor: pointer; font-family: 'Heebo', sans-serif; font-size: 11.5px; font-weight: 600;
            }
            .st-day-cell {
              aspect-ratio: 1; display: flex; flex-direction: column; align-items: center; justify-content: center;
              border-radius: 10px; cursor: pointer; border: 1.5px solid transparent;
            }
            .st-day-cell:active { transform: scale(0.95); }
            .st-jobrow { border: 1.5px solid ${darkMode ? '#1E293B' : '#E2E8F0'}; border-radius: 12px; padding: 10px; margin-bottom: 8px; }
            .st-scrollrow { display: flex; gap: 8px; overflow-x: auto; padding-bottom: 4px; margin-bottom: 16px; }
            .st-scrollrow::-webkit-scrollbar { display: none; }
            
            /* Toggle Switch */
            .st-toggle {
              position: relative; width: 44px; height: 24px; background: ${darkMode ? '#334155' : '#CBD5E1'}; border-radius: 12px; cursor: pointer;
              transition: background 0.3s ease; display: inline-block;
            }
            .st-toggle-on { background: #1435A9; }
            .st-toggle::after {
              content: ''; position: absolute; top: 2px; left: 2px; width: 20px; height: 20px;
              background: #fff; border-radius: 50%; transition: transform 0.3s ease; box-shadow: 0 2px 4px rgba(0,0,0,0.2);
            }
            .st-toggle-on::after { transform: translateX(20px); }

            /* Animations */
            @keyframes st-viewenter {
              from { opacity: 0; transform: translateY(12px); }
              to { opacity: 1; transform: translateY(0); }
            }
            @keyframes st-stagger {
              from { opacity: 0; transform: translateY(8px); }
              to { opacity: 1; transform: translateY(0); }
            }
            @keyframes st-scaleIn {
              from { opacity: 0; transform: scale(0.96); }
              to { opacity: 1; transform: scale(1); }
            }
            @keyframes st-livepulse {
              0% { transform: scale(1); opacity: 1; }
              50% { transform: scale(1.5); opacity: 0.5; }
              100% { transform: scale(1); opacity: 1; }
            }
            .st-view-animate { animation: st-viewenter 0.3s ease-out forwards; }
            .st-stagger-item { opacity: 0; animation: st-stagger 0.3s ease-out forwards; }
            .st-scale-animate { animation: st-scaleIn 0.3s ease-out forwards; }
          `}</style>

          {currentPage === "landing" && (
            <LandingPage 
              onNavigate={(page) => setCurrentPage(page)} 
              darkMode={darkMode} 
              setDarkMode={setDarkMode}
              shifts={shifts}
              debts={debts}
              accounts={accounts}
              savingsGoals={savingsGoals}
              liveShift={liveShift}
              setLiveShift={setLiveShift}
            />
          )}

          {currentPage === "salaries" && (
            <ShiftTracker 
              onBackToHome={(page) => setCurrentPage(page || "landing")} 
              darkMode={darkMode} 
              setDarkMode={setDarkMode}
              events={events}
              setEvents={setEvents}
              liveShift={liveShift}
              setLiveShift={setLiveShift}
            />
          )}

          {currentPage === "finances" && (
            <FinanceTracker 
              onBackToHome={(dest) => setCurrentPage(typeof dest === "string" ? dest : "landing")} 
              darkMode={darkMode} 
              setDarkMode={setDarkMode}
            />
          )}

          {currentPage === "portfolio" && (
            <PortfolioTrackerPage
              onBackToHome={(dest) => setCurrentPage(typeof dest === "string" ? dest : "landing")}
              darkMode={darkMode}
              setDarkMode={setDarkMode}
            />
          )}
        </>
      );
    }
const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(<App />);
