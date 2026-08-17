const getStyles = (dark) => {
      const bg = dark ? "#141619" : "#F2EFE9";
      const surface = dark ? "#1E2024" : "#FDFBF7";
      const card = dark ? "#2C2D32" : "#FFF6E4";
      const text = dark ? "#E4E5E9" : "#1E2430";
      const muted = dark ? "#8B8F96" : "#9AA1AC";
      const border = dark ? "#3A3B40" : "#EEE9DE";
      const cardBorder = dark ? "#4A3F28" : "#F2DFA8";
      const cardText = dark ? "#E8C567" : "#8A6D3B";
      const cardValue = dark ? "#E8C567" : "#5C4319";
      const cardDivider = dark ? "#5A4D2E" : "#E9CE87";
      const navBg = dark ? "#1E2024" : "#FFFDF9";

      return {
        page: { minHeight: "100vh", background: bg, fontFamily: "'Heebo', sans-serif", color: text, display: "flex", justifyContent: "center", padding: "0" },
        phone: { width: "100%", maxWidth: 460, minHeight: "100vh", background: surface, position: "relative", display: "flex", flexDirection: "column" },
        topbar: { display: "flex", alignItems: "center", justifyContent: "space-between", padding: "14px 18px", position: "sticky", top: 0, background: dark ? "rgba(30,32,36,0.92)" : "rgba(253,251,247,0.92)", backdropFilter: "blur(6px)", zIndex: 20, borderBottom: `1px solid ${border}` },
        brandRow: { display: "flex", alignItems: "center", gap: 8 },
        brandDot: { width: 8, height: 8, borderRadius: "50%", background: "#E8952E" },
        brandText: { fontWeight: 800, fontSize: 16, color: text },
        body: { flex: 1, padding: "16px 18px 0", overflowY: "auto" },
        earningsCard: { background: dark ? "linear-gradient(135deg, #332B1A 0%, #3D3220 100%)" : "linear-gradient(135deg, #FFF6E4 0%, #FDECC8 100%)", border: `1px solid ${cardBorder}`, borderRadius: 20, padding: "20px 20px 14px", position: "relative", marginBottom: 22 },
        earningsCardTop: { display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 16 },
        earningsLabel: { fontSize: 12.5, color: cardText, marginBottom: 4, fontWeight: 500 },
        earningsValue: { fontFamily: "'Roboto Mono', monospace", fontSize: 34, fontWeight: 700, color: cardValue, lineHeight: 1.1 },
        netLine: { fontSize: 12, color: cardText, marginTop: 4 },
        earningsBreakdown: { display: "grid", gridTemplateColumns: "1fr 1px 1fr", gap: 12, alignItems: "center", borderTop: `1px dashed ${cardDivider}`, paddingTop: 14, marginBottom: 14 },
        breakdownItem: { display: "flex", flexDirection: "column", gap: 3 },
        breakdownLabel: { fontSize: 11.5, color: cardText, fontWeight: 500 },
        breakdownValue: { fontFamily: "'Roboto Mono', monospace", fontSize: 17, fontWeight: 700, color: cardValue },
        breakdownDivider: { width: 1, height: 34, background: cardDivider, justifySelf: "center" },
        earningsStats: { display: "flex", alignItems: "center", gap: 14, borderTop: `1px dashed ${cardDivider}`, paddingTop: 14 },
        statItem: { display: "flex", alignItems: "center", gap: 6 },
        statValue: { fontFamily: "'Roboto Mono', monospace", fontWeight: 700, fontSize: 14.5, color: cardValue },
        statLabel: { fontSize: 12, color: cardText },
        statDivider: { width: 1, height: 16, background: cardDivider },
        predictionLine: { display: "flex", alignItems: "center", fontSize: 12, color: cardText, marginTop: 12, paddingTop: 12, borderTop: `1px dashed ${cardDivider}`, fontWeight: 500 },
        goalWrap: { marginTop: 14, paddingTop: 14, borderTop: `1px dashed ${cardDivider}` },
        goalTop: { display: "flex", justifyContent: "space-between", marginBottom: 6 },
        goalLabel: { fontSize: 12, color: cardText, fontWeight: 600 },
        goalNums: { fontSize: 12, fontFamily: "'Roboto Mono', monospace", color: cardValue },
        goalTrack: { height: 8, borderRadius: 6, background: cardBorder, overflow: "hidden" },
        goalFill: { height: "100%", background: "#E8952E", borderRadius: 6, transition: "width .3s ease" },
        perforation: { position: "absolute", bottom: -8, left: 0, right: 0, display: "flex", justifyContent: "space-evenly", padding: "0 8px" },
        perfDot: { width: 8, height: 8, borderRadius: "50%", background: surface },
        chipActive: { background: dark ? "#3D3220" : "#FDECC8", borderColor: "#E8952E", color: dark ? "#E8C567" : "#5C4319" },
        monthChip: { background: dark ? "rgba(255,255,255,0.05)" : "#FFFFFF", borderColor: dark ? "rgba(255,255,255,0.1)" : "#E4E0D6", color: dark ? "#E4E5E9" : "#1E2430" },
        listSection: { marginBottom: 8 },
        listTitle: { fontWeight: 700, fontSize: 15, marginBottom: 10, color: text },
        rowDate: { fontWeight: 600, fontSize: 14.5, color: text },
        rowTime: { fontFamily: "'Roboto Mono', monospace", fontSize: 12.5, color: muted, marginTop: 2 },
        rowRight: { textAlign: "left" },
        rowPay: { fontFamily: "'Roboto Mono', monospace", fontWeight: 700, fontSize: 15, color: "#E8952E" },
        rowHours: { fontFamily: "'Roboto Mono', monospace", fontSize: 11.5, color: dark ? "#6B7280" : "#B8BCC4", marginTop: 2 },
        empty: { color: muted, fontSize: 13.5, padding: "30px 10px", textAlign: "center", lineHeight: 1.7 },
        footer: { display: "flex", alignItems: "center", gap: 6, fontSize: 12.5, color: muted, padding: "12px 4px", borderTop: `1px solid ${dark ? '#333438' : '#F0ECE1'}`, marginTop: 6 },
        bottomNav: { position: "sticky", bottom: 0, display: "flex", background: navBg, borderTop: `1px solid ${border}`, zIndex: 15 },
        sheetHandle: { width: 38, height: 4, borderRadius: 4, background: dark ? "#3A3B40" : "#E4E0D6", margin: "6px auto 12px" },
        sheetHeader: { display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 },
        sheetTitle: { fontWeight: 800, fontSize: 17, color: text },
        sheetField: { marginBottom: 12 },
        sheetRow2: { display: "flex", gap: 10, marginBottom: 12 },
        fieldLabel: { display: "block", fontSize: 12, color: muted, marginBottom: 5, fontWeight: 500 },
        calendarWeekHeader: { display: "grid", gridTemplateColumns: "repeat(7, 1fr)", marginBottom: 6 },
        calendarWeekDay: { textAlign: "center", fontSize: 11.5, color: muted, fontWeight: 600, padding: "4px 0" },
        calendarGrid: { display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gap: 4 },
        calendarDot: { width: 4, height: 4, borderRadius: "50%", background: "#E8952E", marginTop: 3 },
        calendarDetailTitle: { fontWeight: 700, fontSize: 14.5, marginBottom: 6, color: text },
        cardMuted: dark ? "#C4A254" : "#8A6D3B"
      };
    };