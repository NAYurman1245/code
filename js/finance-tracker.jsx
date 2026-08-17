function FinanceTracker({ onBackToHome, darkMode, setDarkMode }) {
      const [debts, setDebts] = useState([]);
      const [accounts, setAccounts] = useState([]);
      const [savingsGoals, setSavingsGoals] = useState([]);
      const [transactions, setTransactions] = useState([]);
      const [shifts, setShifts] = useState([]);
      const [taxPercent, setTaxPercent] = useState(0);
      const [loaded, setLoaded] = useState(false);
      const [subView, setSubView] = useState("debts"); // 'debts' | 'savings' | 'accounts' | 'transactions'
      const [debtFilter, setDebtFilter] = useState("all"); // 'all' | 'i_owe' | 'they_owe_me' | 'open' | 'paid' | 'remind'
      
      // Modals
      const [debtModalOpen, setDebtModalOpen] = useState(false);
      const [debtForm, setDebtForm] = useState(emptyDebtForm());
      const [reminderModalOpen, setReminderModalOpen] = useState(false);
      const [activeDebtForReminder, setActiveDebtForReminder] = useState(null);
      const [reminderTemplate, setReminderTemplate] = useState("reminder");
      const [splitBillModalOpen, setSplitBillModalOpen] = useState(false);
      const [splitBillForm, setSplitBillForm] = useState({ amount: "", peopleCount: "2", names: "", reason: "" });
      
      const [accountModalOpen, setAccountModalOpen] = useState(false);
      const [accountForm, setAccountForm] = useState(emptyAccountForm());

      const [savingsModalOpen, setSavingsModalOpen] = useState(false);
      const [savingsForm, setSavingsForm] = useState(emptySavingsGoalForm());

      const [depositModalOpen, setDepositModalOpen] = useState(false);
      const [activeGoalForDeposit, setActiveGoalForDeposit] = useState(null);
      const [depositAmount, setDepositAmount] = useState("");
      const [depositType, setDepositType] = useState("deposit"); // 'deposit' | 'withdraw'

      const [txModalOpen, setTxModalOpen] = useState(false);
      const [txForm, setTxForm] = useState(emptyTransactionForm());

      // Voucher redeem modal
      const [redeemModalOpen, setRedeemModalOpen] = useState(false);
      const [activeVoucherForRedeem, setActiveVoucherForRedeem] = useState(null);
      const [redeemAmount, setRedeemAmount] = useState("");
      const [redeemNotes, setRedeemNotes] = useState("");
      const [redeemLogTx, setRedeemLogTx] = useState(true);

      // Salary deposit modal
      const [salaryDepositModalOpen, setSalaryDepositModalOpen] = useState(false);
      const [salaryDepositMonth, setSalaryDepositMonth] = useState("");
      const [salaryDepositAmount, setSalaryDepositAmount] = useState("");
      const [salaryDepositAccountId, setSalaryDepositAccountId] = useState("");
      const [salaryDepositDate, setSalaryDepositDate] = useState(todayISO());
      const [salaryDepositNotes, setSalaryDepositNotes] = useState("");
      const [depositSuccessMsg, setDepositSuccessMsg] = useState("");

      // Load data
      useEffect(() => {
        (async () => {
          try {
            const dRes = await windowStorage.get(DEBTS_KEY);
            if (dRes && dRes.value) {
              const loadedDebts = JSON.parse(dRes.value);
              setDebts(loadedDebts.map((d, idx) => ({ ...d, id: d.id || `debt_${Date.now().toString(36)}_${idx}_${Math.random().toString(36).slice(2, 5)}` })));
            }
          } catch(e) {}
          try {
            const aRes = await windowStorage.get(ACCOUNTS_KEY);
            if (aRes && aRes.value) {
              const loadedAccs = JSON.parse(aRes.value);
              setAccounts(loadedAccs.map((a, idx) => ({ ...a, id: a.id || `acc_${Date.now().toString(36)}_${idx}_${Math.random().toString(36).slice(2, 5)}` })));
            } else {
              setAccounts([
                { id: "acc1", name: "חשבון עו״ש", type: "bank", balance: 5000, notes: "בנק עיקרי" },
                { id: "acc2", name: "ארנק מזומן", type: "cash", balance: 350, notes: "מזומן בארנק" }
              ]);
            }
          } catch(e) {}
          try {
            const sRes = await windowStorage.get(SAVINGS_GOALS_KEY);
            if (sRes && sRes.value) {
              const loadedGoals = JSON.parse(sRes.value);
              setSavingsGoals(loadedGoals.map((g, idx) => ({ ...g, id: g.id || `goal_${Date.now().toString(36)}_${idx}_${Math.random().toString(36).slice(2, 5)}` })));
            } else {
              setSavingsGoals([
                { id: "sg1", name: "חופשה בחו״ל", targetAmount: 8000, currentAmount: 3500, icon: "✈️", color: "#E8952E", targetDate: "2026-10-01", notes: "כרטיסי טיסה ומלון" },
                { id: "sg2", name: "קרן ביטחון", targetAmount: 15000, currentAmount: 9000, icon: "🛡️", color: "#00897B", targetDate: "", notes: "חיסכון לביטחון אישי" }
              ]);
            }
          } catch(e) {}
          try {
            const tRes = await windowStorage.get(FINANCE_TRANSACTIONS_KEY);
            if (tRes && tRes.value) {
              const loadedTxs = JSON.parse(tRes.value);
              setTransactions(loadedTxs.map((t, idx) => ({ ...t, id: t.id || `tx_${Date.now().toString(36)}_${idx}_${Math.random().toString(36).slice(2, 5)}` })));
            }
          } catch(e) {}
          try {
            const shRes = await windowStorage.get(STORAGE_KEY);
            if (shRes && shRes.value) setShifts(JSON.parse(shRes.value));
          } catch(e) {}
          try {
            const txRes = await windowStorage.get(TAX_KEY);
            if (txRes && txRes.value) setTaxPercent(Number(txRes.value) || 0);
          } catch(e) {}
          setLoaded(true);
        })();
      }, []);

      // Persist data
      useEffect(() => { if (loaded) windowStorage.set(DEBTS_KEY, JSON.stringify(debts)).catch(() => {}); }, [debts, loaded]);
      useEffect(() => { if (loaded) windowStorage.set(ACCOUNTS_KEY, JSON.stringify(accounts)).catch(() => {}); }, [accounts, loaded]);
      useEffect(() => { if (loaded) windowStorage.set(SAVINGS_GOALS_KEY, JSON.stringify(savingsGoals)).catch(() => {}); }, [savingsGoals, loaded]);
      useEffect(() => { if (loaded) windowStorage.set(FINANCE_TRANSACTIONS_KEY, JSON.stringify(transactions)).catch(() => {}); }, [transactions, loaded]);

      // Debt calculations
      const totalIOwe = useMemo(() => {
        return (debts || []).filter(d => d && !d.isPaid && d.type === "i_owe").reduce((s, d) => s + (Number(d.amount) || 0), 0);
      }, [debts]);

      const totalTheyOweMe = useMemo(() => {
        return (debts || []).filter(d => d && !d.isPaid && d.type === "they_owe_me").reduce((s, d) => s + (Number(d.amount) || 0), 0);
      }, [debts]);

      const totalAccountsBalance = useMemo(() => {
        return (accounts || []).filter(a => a && a.type !== "voucher").reduce((s, a) => s + (Number(a.balance) || 0), 0);
      }, [accounts]);

      const totalSavings = useMemo(() => {
        return (savingsGoals || []).reduce((s, g) => s + (Number(g.currentAmount) || 0), 0);
      }, [savingsGoals]);

      const netWorth = useMemo(() => {
        return totalAccountsBalance + totalSavings + totalTheyOweMe - totalIOwe;
      }, [totalAccountsBalance, totalSavings, totalTheyOweMe, totalIOwe]);

      const debtsNeedingReminder = useMemo(() => {
        return (debts || []).filter(d => needsDebtReminder(d));
      }, [debts]);

      // Filtered debts
      const filteredDebts = useMemo(() => {
        return [...(debts || [])].sort((a, b) => (b.date || "").localeCompare(a.date || "")).filter(d => {
          if (!d) return false;
          if (debtFilter === "i_owe") return d.type === "i_owe" && !d.isPaid;
          if (debtFilter === "they_owe_me") return d.type === "they_owe_me" && !d.isPaid;
          if (debtFilter === "open") return !d.isPaid;
          if (debtFilter === "paid") return d.isPaid;
          if (debtFilter === "remind") return needsDebtReminder(d);
          return true;
        });
      }, [debts, debtFilter]);

      // Handlers for Debts
      function openAddDebt(type = "i_owe") {
        setDebtForm({ ...emptyDebtForm(), type });
        setDebtModalOpen(true);
      }

      function openEditDebt(d) {
        setDebtForm({ ...d, phone: d.phone || "", amountMode: "relative" });
        setDebtModalOpen(true);
      }

      function saveDebt() {
        if (!debtForm.person.trim() || !debtForm.amount) return;

        const existingDebt = debtForm.id ? (debts.find(d => d.id === debtForm.id) || null) : null;
        const startingAmount = existingDebt ? (Number(existingDebt.amount) || 0) : 0;
        const shouldUseRelativeMode = (debtForm.amountMode === "relative") || Boolean(debtForm.id);
        const finalAmount = shouldUseRelativeMode ? resolveDebtAmountInput(debtForm.amount, startingAmount) : (Number(debtForm.amount) || 0);

        const payload = {
          ...debtForm,
          person: debtForm.person.trim(),
          phone: (debtForm.phone || "").trim(),
          amountMode: shouldUseRelativeMode ? "relative" : "absolute",
          amount: finalAmount,
          date: debtForm.date || todayISO()
        };

        if (debtForm.id) {
          setDebts(prev => prev.map(d => d.id === debtForm.id ? payload : d));
        } else {
          setDebts(prev => [{ ...payload, id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6) }, ...prev]);
        }
        setDebtModalOpen(false);
      }

      function submitSplitBill() {
        if (!splitBillForm.amount || !splitBillForm.names.trim()) return;
        const total = Number(splitBillForm.amount);
        const peopleCount = Number(splitBillForm.peopleCount);
        if (total <= 0 || peopleCount <= 1) return;
        
        const eachPays = total / peopleCount;
        const names = splitBillForm.names.split(',').map(n => n.trim()).filter(Boolean);
        
        const newDebts = names.map(name => ({
          id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
          type: "they_owe_me",
          person: name,
          amount: eachPays,
          date: todayISO(),
          notes: splitBillForm.reason || "פיצול חשבון",
          isPaid: false
        }));

        setDebts(prev => [...newDebts, ...prev]);
        setSplitBillModalOpen(false);
        setSplitBillForm({ amount: "", peopleCount: "2", names: "", reason: "" });
      }

      function toggleDebtPaid(id) {
        setDebts(prev => prev.map(d => {
          if (d.id === id) {
            const nextPaid = !d.isPaid;
            return { ...d, isPaid: nextPaid, paidDate: nextPaid ? todayISO() : null };
          }
          return d;
        }));
      }

      function deleteDebt(id, index) {
        setDebts(prev => {
          if (id) return prev.filter(d => d.id !== id);
          return prev.filter((_, idx) => idx !== index);
        });
      }

      // WhatsApp debt reminder
      function openDebtReminderModal(d) {
        const dueStatus = getDebtDueStatus(d.dueDate);
        setActiveDebtForReminder(d);
        setReminderTemplate(
          dueStatus && ["overdue", "today"].includes(dueStatus.status) ? "urgent" : "reminder"
        );
        setReminderModalOpen(true);
      }

      function sendDebtReminder() {
        if (!activeDebtForReminder) return;
        openDebtWhatsApp(activeDebtForReminder, reminderTemplate);
        const remindedAt = todayISO();
        setDebts(prev => prev.map(d => (
          d.id === activeDebtForReminder.id ? { ...d, lastRemindedAt: remindedAt } : d
        )));
        setReminderModalOpen(false);
        setActiveDebtForReminder(null);
      }

      // Handlers for Savings Goals (Feature 4)
      function openAddSavingsGoal() {
        setSavingsForm(emptySavingsGoalForm());
        setSavingsModalOpen(true);
      }

      function openEditSavingsGoal(g) {
        setSavingsForm({ ...g });
        setSavingsModalOpen(true);
      }

      function saveSavingsGoal() {
        if (!savingsForm.name.trim() || !savingsForm.targetAmount) return;
        const payload = {
          ...savingsForm,
          name: savingsForm.name.trim(),
          targetAmount: Number(savingsForm.targetAmount) || 0,
          currentAmount: Number(savingsForm.currentAmount) || 0,
          icon: savingsForm.icon || "🎯",
          color: savingsForm.color || "#E8952E"
        };

        if (savingsForm.id) {
          setSavingsGoals(prev => prev.map(g => g.id === savingsForm.id ? payload : g));
        } else {
          setSavingsGoals(prev => [...prev, { ...payload, id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6) }]);
        }
        setSavingsModalOpen(false);
      }

      function deleteSavingsGoal(id, index) {
        setSavingsGoals(prev => {
          if (id) return prev.filter(g => g.id !== id);
          return prev.filter((_, idx) => idx !== index);
        });
      }

      function openDepositModal(g, type = "deposit") {
        setActiveGoalForDeposit(g);
        setDepositType(type);
        setDepositAmount("");
        setDepositModalOpen(true);
      }

      function submitDepositWithdraw() {
        if (!activeGoalForDeposit || !depositAmount) return;
        const amt = Number(depositAmount) || 0;
        if (amt <= 0) return;

        setSavingsGoals(prev => prev.map(g => {
          if (g.id === activeGoalForDeposit.id) {
            const current = Number(g.currentAmount) || 0;
            const newAmount = depositType === "deposit" ? (current + amt) : Math.max(0, current - amt);
            return { ...g, currentAmount: newAmount };
          }
          return g;
        }));
        setDepositModalOpen(false);
      }

      // Handlers for Accounts
      function openAddAccount() {
        setAccountForm(emptyAccountForm());
        setAccountModalOpen(true);
      }

      function openEditAccount(a) {
        setAccountForm({
          ...emptyAccountForm(),
          ...a,
          interestRate: a.interestRate !== undefined ? a.interestRate : "",
          interestPeriod: a.interestPeriod || "year",
          expiryDate: a.expiryDate || "",
          originalAmount: a.originalAmount !== undefined ? a.originalAmount : "",
          code: a.code || ""
        });
        setAccountModalOpen(true);
      }

      function saveAccount() {
        if (!accountForm.name.trim()) return;
        const isSavings = accountForm.type === "savings";
        const isVoucher = accountForm.type === "voucher";
        const payload = {
          ...accountForm,
          name: accountForm.name.trim(),
          balance: Number(accountForm.balance) || 0,
          interestRate: isSavings && accountForm.interestRate !== "" ? (Number(accountForm.interestRate) || 0) : "",
          interestPeriod: isSavings ? (accountForm.interestPeriod || "year") : "year",
          expiryDate: isVoucher ? (accountForm.expiryDate || "") : "",
          originalAmount: isVoucher && accountForm.originalAmount !== "" ? (Number(accountForm.originalAmount) || 0) : (isVoucher ? (Number(accountForm.balance) || 0) : ""),
          code: isVoucher ? (accountForm.code || "").trim() : ""
        };

        if (accountForm.id) {
          setAccounts(prev => prev.map(a => a.id === accountForm.id ? payload : a));
        } else {
          setAccounts(prev => [...prev, { ...payload, id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6) }]);
        }
        setAccountModalOpen(false);
      }

      function deleteAccount(id, index) {
        setAccounts(prev => {
          if (id) return prev.filter(a => a.id !== id);
          return prev.filter((_, idx) => idx !== index);
        });
      }

      // Handlers for Voucher Redeem
      function openRedeemVoucher(v) {
        setActiveVoucherForRedeem(v);
        setRedeemAmount("");
        setRedeemNotes("");
        setRedeemLogTx(true);
        setRedeemModalOpen(true);
      }

      function submitRedeemVoucher() {
        if (!activeVoucherForRedeem || !redeemAmount) return;
        const amt = Number(redeemAmount) || 0;
        if (amt <= 0) return;

        const currentBal = Number(activeVoucherForRedeem.balance) || 0;
        const newBal = Math.max(0, currentBal - amt);

        setAccounts(prev => prev.map(a => {
          if (a.id === activeVoucherForRedeem.id) {
            return {
              ...a,
              balance: newBal,
              originalAmount: a.originalAmount || currentBal
            };
          }
          return a;
        }));

        if (redeemLogTx) {
          const newTx = {
            id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
            title: `מימוש שובר: ${activeVoucherForRedeem.name}`,
            amount: amt,
            type: "expense",
            category: "קניות / שוברים",
            date: todayISO(),
            notes: redeemNotes || `מימוש מתוך שובר (${activeVoucherForRedeem.name})`
          };
          setTransactions(prev => [newTx, ...prev]);
        }

        setDepositSuccessMsg(`מומש בהצלחה בסך ${fmtMoney(amt)}`);
        setTimeout(() => setDepositSuccessMsg(""), 3000);
        setRedeemModalOpen(false);
      }

      // Handlers for Salary Deposit
      function calculateMonthNetEarnings(ym, shiftsList, taxPct = 0) {
        const list = (shiftsList || []).filter(s => s && s.date && String(s.date).startsWith(ym));
        const gross = list.reduce((sum, s) => {
          const travel = Math.min(Number(s.travel) || 0, 22.6);
          const mins = Number(s.mins) || 0;
          const rate = Number(s.rate) || 0;
          return sum + ((mins / 60) * rate) + travel;
        }, 0);
        const net = taxPct > 0 ? gross * (1 - taxPct / 100) : gross;
        return Math.round(net);
      }

      function openSalaryDepositModal() {
        const currentYM = `${new Date().getFullYear()}-${pad(new Date().getMonth() + 1)}`;
        const autoAmt = calculateMonthNetEarnings(currentYM, shifts, taxPercent);
        setSalaryDepositMonth(currentYM);
        setSalaryDepositAmount(autoAmt > 0 ? String(autoAmt) : "");
        const defaultAcc = accounts.find(a => a.type === "bank") || accounts[0];
        setSalaryDepositAccountId(defaultAcc ? defaultAcc.id : "");
        setSalaryDepositDate(todayISO());
        setSalaryDepositNotes("");
        setSalaryDepositModalOpen(true);
      }

      function onSalaryMonthChange(ym) {
        setSalaryDepositMonth(ym);
        const autoAmt = calculateMonthNetEarnings(ym, shifts, taxPercent);
        setSalaryDepositAmount(autoAmt > 0 ? String(autoAmt) : "");
      }

      function submitSalaryDeposit() {
        if (!salaryDepositAmount || !salaryDepositAccountId) return;
        const amt = Number(salaryDepositAmount) || 0;
        if (amt <= 0) return;

        const targetAcc = accounts.find(a => a.id === salaryDepositAccountId);
        if (!targetAcc) return;

        setAccounts(prev => prev.map(a => {
          if (a.id === salaryDepositAccountId) {
            return { ...a, balance: (Number(a.balance) || 0) + amt };
          }
          return a;
        }));

        const [y, m] = salaryDepositMonth.split("-").map(Number);
        const monthName = HE_MONTHS[m - 1] || salaryDepositMonth;
        const newTx = {
          id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
          title: `משכורת ${monthName} ${y}`,
          amount: amt,
          type: "income",
          category: "משכורת",
          date: salaryDepositDate || todayISO(),
          notes: salaryDepositNotes || `הפקדת שכר ממשמרות ל${targetAcc.name}`
        };
        setTransactions(prev => [newTx, ...prev]);

        setDepositSuccessMsg(`שכר בסך ${fmtMoney(amt)} הופקד בהצלחה ל${targetAcc.name}! 🎉`);
        setTimeout(() => setDepositSuccessMsg(""), 4000);
        setSalaryDepositModalOpen(false);
      }

      // Handlers for Transactions
      function openAddTransaction(type = "expense") {
        setTxForm({ ...emptyTransactionForm(), type });
        setTxModalOpen(true);
      }

      function saveTransaction() {
        if (!txForm.title.trim() || !txForm.amount) return;
        const payload = {
          ...txForm,
          title: txForm.title.trim(),
          amount: Number(txForm.amount) || 0
        };

        if (txForm.id) {
          setTransactions(prev => prev.map(t => t.id === txForm.id ? payload : t));
        } else {
          setTransactions(prev => [{ ...payload, id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6) }, ...prev]);
        }
        setTxModalOpen(false);
      }

      function deleteTransaction(id, index) {
        setTransactions(prev => {
          if (id) return prev.filter(t => t.id !== id);
          return prev.filter((_, idx) => idx !== index);
        });
      }

      const st = getStyles(darkMode);

      return (
        <div dir="rtl" style={st.page}>
          <div style={st.phone}>
            
            {/* Topbar */}
            <div style={st.topbar}>
              <button 
                className="st-chip" 
                style={{ padding: "6px 10px", gap: 6, fontSize: 13 }}
                onClick={() => onBackToHome("landing")}
              >
                <Home size={15} />
                <span>דף הבית</span>
              </button>

              <div style={st.brandRow}>
                <div style={{ ...st.brandDot, background: "#4C7A92" }} />
                <span style={st.brandText}>ניהול כספים</span>
              </div>

              <button className="st-icon-btn" onClick={() => setDarkMode(!darkMode)}>
                {darkMode ? <Sun size={17} /> : <Moon size={17} />}
              </button>
            </div>

            <div style={st.body}>
              {depositSuccessMsg && (
                <div style={{
                  background: "#00897B",
                  color: "#FFFFFF",
                  padding: "10px 14px",
                  borderRadius: 12,
                  fontSize: 13,
                  fontWeight: 600,
                  marginBottom: 14,
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                  animation: "st-viewenter 0.25s ease"
                }}>
                  <Check size={16} />
                  <span>{depositSuccessMsg}</span>
                </div>
              )}
              
              {/* Financial KPI Overview Card */}
              <div style={{
                ...st.earningsCard,
                background: darkMode ? "linear-gradient(135deg, #1B2930 0%, #203642 100%)" : "linear-gradient(135deg, #E6F3F8 0%, #D0E7F0 100%)",
                borderColor: darkMode ? "#2A4B5C" : "#B8DCE8"
              }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 14 }}>
                  <div>
                    <div style={{ fontSize: 12.5, color: darkMode ? '#8EBDD0' : '#356377', fontWeight: 600 }}>שווי כספי נטו (חשבונות + חסכונות + חובות)</div>
                    <div style={{ fontFamily: "'Roboto Mono', monospace", fontSize: 32, fontWeight: 800, color: netWorth >= 0 ? (darkMode ? '#B5E2F2' : '#1D4556') : "#D9534F" }}>
                      {fmtMoney(netWorth)}
                    </div>
                  </div>
                  <div style={{ background: darkMode ? 'rgba(76,122,146,0.3)' : '#FFFFFF', padding: "6px 12px", borderRadius: 14, fontSize: 12, fontWeight: 700, color: darkMode ? '#8EBDD0' : '#356377' }}>
                    יתרה כוללת
                  </div>
                </div>

                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 8, borderTop: `1px dashed ${darkMode ? '#2A4B5C' : '#B8DCE8'}`, paddingTop: 12 }}>
                  <div style={{ background: darkMode ? 'rgba(217,83,79,0.15)' : '#FFF0F0', padding: "8px 10px", borderRadius: 12, border: `1px solid ${darkMode ? '#5C2828' : '#FCD8D8'}` }}>
                    <div style={{ fontSize: 10.5, color: darkMode ? '#F29B9B' : '#C93B3B', fontWeight: 600, display: "flex", alignItems: "center", gap: 3 }}>
                      <ArrowUpRight size={12} /> אני חייב
                    </div>
                    <div style={{ fontFamily: "'Roboto Mono', monospace", fontWeight: 700, fontSize: 15, color: "#D9534F", marginTop: 2 }}>
                      {fmtMoney(totalIOwe)}
                    </div>
                  </div>
                  
                  <div style={{ background: darkMode ? 'rgba(0,137,123,0.15)' : '#EBF8F6', padding: "8px 10px", borderRadius: 12, border: `1px solid ${darkMode ? '#1B4742' : '#C5EDE7'}` }}>
                    <div style={{ fontSize: 10.5, color: darkMode ? '#68D3C6' : '#00796B', fontWeight: 600, display: "flex", alignItems: "center", gap: 3 }}>
                      <ArrowDownLeft size={12} /> חייבים לי
                    </div>
                    <div style={{ fontFamily: "'Roboto Mono', monospace", fontWeight: 700, fontSize: 15, color: darkMode ? '#68D3C6' : '#00796B', marginTop: 2 }}>
                      {fmtMoney(totalTheyOweMe)}
                    </div>
                  </div>

                  <div style={{ background: darkMode ? 'rgba(232,149,46,0.15)' : '#FFF8EB', padding: "8px 10px", borderRadius: 12, border: `1px solid ${darkMode ? '#66451B' : '#FCE2B6'}` }}>
                    <div style={{ fontSize: 10.5, color: darkMode ? '#E8C567' : '#B87214', fontWeight: 600, display: "flex", alignItems: "center", gap: 3 }}>
                      <Target size={12} /> קופות חיסכון
                    </div>
                    <div style={{ fontFamily: "'Roboto Mono', monospace", fontWeight: 700, fontSize: 15, color: "#E8952E", marginTop: 2 }}>
                      {fmtMoney(totalSavings)}
                    </div>
                  </div>
                </div>
              </div>

              {/* Sub Navigation Tabs */}
              <div className="st-scrollrow" style={{ marginBottom: 18 }}>
                <button
                  className="st-chip"
                  style={subView === "debts" ? { background: "#4C7A92", color: "#FFFFFF", borderColor: "#4C7A92" } : undefined}
                  onClick={() => setSubView("debts")}
                >
                  <Users size={15} />
                  <span>חובות והלוואות ({(debts || []).filter(d => !d.isPaid).length})</span>
                </button>
                <button
                  className="st-chip"
                  style={subView === "savings" ? { background: "#4C7A92", color: "#FFFFFF", borderColor: "#4C7A92" } : undefined}
                  onClick={() => setSubView("savings")}
                >
                  <Target size={15} />
                  <span>קופות חיסכון ({(savingsGoals || []).length})</span>
                </button>
                <button
                  className="st-chip"
                  style={subView === "accounts" ? { background: "#4C7A92", color: "#FFFFFF", borderColor: "#4C7A92" } : undefined}
                  onClick={() => setSubView("accounts")}
                >
                  <CreditCard size={15} />
                  <span>חשבונות ויתרות ({(accounts || []).length})</span>
                </button>
                <button
                  className="st-chip"
                  style={subView === "transactions" ? { background: "#4C7A92", color: "#FFFFFF", borderColor: "#4C7A92" } : undefined}
                  onClick={() => setSubView("transactions")}
                >
                  <List size={15} />
                  <span>הוצאות והכנסות ({(transactions || []).length})</span>
                </button>
              </div>

              {/* TAB 1: DEBTS */}
              {subView === "debts" && (
                <div className="st-view-animate" key="debts-tab">
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
                    <div style={{ fontSize: 16, fontWeight: 800, color: darkMode ? '#E4E5E9' : '#1E2430' }}>
                      חובות לאנשים והלוואות
                    </div>
                    <div style={{ display: "flex", gap: 6 }}>
                      <button 
                        className="st-primary-btn" 
                        style={{ width: "auto", padding: "8px 10px", fontSize: 13, background: darkMode ? "#2D1A10" : "#FDF0D5", color: "#E8952E", border: "1px solid #E8952E" }}
                        onClick={() => setSplitBillModalOpen(true)}
                      >
                        <Scissors size={16} /> פיצול חשבון
                      </button>
                      <button 
                        className="st-primary-btn" 
                        style={{ width: "auto", padding: "8px 10px", fontSize: 13, background: "#4C7A92" }}
                        onClick={() => openAddDebt("i_owe")}
                      >
                        <Plus size={16} /> הוסף חוב
                      </button>
                    </div>
                  </div>

                  {debtsNeedingReminder.length > 0 && (
                    <div style={{
                      background: darkMode ? "linear-gradient(135deg, #183324 0%, #1F2A24 100%)" : "linear-gradient(135deg, #E8F9EE 0%, #F0FFF4 100%)",
                      border: `1.5px solid ${darkMode ? '#245237' : '#C7F2D6'}`,
                      borderRadius: 14,
                      padding: "12px 14px",
                      marginBottom: 14,
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      gap: 10
                    }}>
                      <div>
                        <div style={{ fontSize: 13, fontWeight: 800, color: "#25D366", marginBottom: 2 }}>
                          💬 {debtsNeedingReminder.length} חובות ממתינים לתזכורת
                        </div>
                        <div style={{ fontSize: 12, color: darkMode ? '#8B8F96' : '#6B7280' }}>
                          באיחור, יעד קרוב, או לא נשלחה תזכורת זמן רב
                        </div>
                      </div>
                      <button
                        onClick={() => setDebtFilter("remind")}
                        style={{
                          background: "#25D366",
                          color: "#FFFFFF",
                          border: "none",
                          borderRadius: 10,
                          padding: "8px 12px",
                          fontSize: 12,
                          fontWeight: 800,
                          cursor: "pointer",
                          whiteSpace: "nowrap"
                        }}
                      >
                        הצג
                      </button>
                    </div>
                  )}

                  {/* Filter Chips */}
                  <div className="st-scrollrow" style={{ gap: 6, marginBottom: 14 }}>
                    <button 
                      className="st-chip" 
                      style={debtFilter === "all" ? st.chipActive : undefined} 
                      onClick={() => setDebtFilter("all")}
                    >
                      הכל ({(debts || []).length})
                    </button>
                    <button 
                      className="st-chip" 
                      style={debtFilter === "open" ? st.chipActive : undefined} 
                      onClick={() => setDebtFilter("open")}
                    >
                      פתוחים ({(debts || []).filter(d => !d.isPaid).length})
                    </button>
                    <button 
                      className="st-chip" 
                      style={debtFilter === "i_owe" ? st.chipActive : undefined} 
                      onClick={() => setDebtFilter("i_owe")}
                    >
                      🔴 אני חייב ({(debts || []).filter(d => !d.isPaid && d.type === "i_owe").length})
                    </button>
                    <button 
                      className="st-chip" 
                      style={debtFilter === "they_owe_me" ? st.chipActive : undefined} 
                      onClick={() => setDebtFilter("they_owe_me")}
                    >
                      🟢 חייבים לי ({(debts || []).filter(d => !d.isPaid && d.type === "they_owe_me").length})
                    </button>
                    <button 
                      className="st-chip" 
                      style={debtFilter === "paid" ? st.chipActive : undefined} 
                      onClick={() => setDebtFilter("paid")}
                    >
                      שולמו ({(debts || []).filter(d => d.isPaid).length})
                    </button>
                    {debtsNeedingReminder.length > 0 && (
                      <button 
                        className="st-chip" 
                        style={debtFilter === "remind" ? { background: darkMode ? "#183324" : "#E8F9EE", borderColor: "#25D366", color: "#25D366" } : undefined} 
                        onClick={() => setDebtFilter("remind")}
                      >
                        💬 לתזכורת ({debtsNeedingReminder.length})
                      </button>
                    )}
                  </div>

                  {filteredDebts.length === 0 ? (
                    <div style={st.empty}>
                      אין חובות להצגה בקטגוריה זו.<br />
                      לחצו על "הוסף חוב" כדי לרשום חוב לאדם או הלוואה עם הערה.
                    </div>
                  ) : (
                    <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                      {filteredDebts.map((d, index) => {
                        const isIOwe = d.type === "i_owe";
                        const dueStatus = getDebtDueStatus(d.dueDate);
                        const showReminderBadge = needsDebtReminder(d);
                        return (
                          <div 
                            key={d.id || index}
                            style={{
                              background: darkMode ? "#25262B" : "#FFFFFF",
                              border: `1.5px solid ${d.isPaid ? (darkMode ? '#333438' : '#EEE9DE') : (isIOwe ? (darkMode ? '#5C2828' : '#FCD8D8') : (darkMode ? '#1B4742' : '#C5EDE7'))}`,
                              borderRadius: 16,
                              padding: "14px 16px",
                              opacity: d.isPaid ? 0.65 : 1,
                              display: "flex",
                              flexDirection: "column",
                              gap: 8,
                              boxShadow: "0 2px 8px rgba(0,0,0,0.03)"
                            }}
                          >
                            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
                              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                                <div style={{
                                  width: 36,
                                  height: 36,
                                  borderRadius: 10,
                                  background: d.isPaid ? (darkMode ? '#333438' : '#F0ECE1') : (isIOwe ? 'rgba(217,83,79,0.15)' : 'rgba(0,137,123,0.15)'),
                                  color: d.isPaid ? (darkMode ? '#8B8F96' : '#9AA1AC') : (isIOwe ? '#D9534F' : '#00897B'),
                                  display: "flex",
                                  alignItems: "center",
                                  justifyContent: "center"
                                }}>
                                  {isIOwe ? <ArrowUpRight size={18} /> : <ArrowDownLeft size={18} />}
                                </div>
                                <div>
                                  <div style={{ fontWeight: 800, fontSize: 16, color: darkMode ? '#E4E5E9' : '#1E2430' }}>
                                    {d.person}
                                  </div>
                                  <div style={{ fontSize: 12, color: darkMode ? '#8B8F96' : '#9AA1AC' }}>
                                    {isIOwe ? "אני חייב לו/לה" : "חייב/ת לי"} · {d.date ? dateLabel(d.date) : ""}
                                    {d.phone ? ` · 📱 ${d.phone}` : ""}
                                  </div>
                                  {dueStatus && (
                                    <div style={{ fontSize: 11, fontWeight: 700, color: dueStatus.color, marginTop: 2 }}>
                                      {dueStatus.label}
                                    </div>
                                  )}
                                  {d.lastRemindedAt && (
                                    <div style={{ fontSize: 11, color: darkMode ? '#6B7280' : '#9AA1AC', marginTop: 2 }}>
                                      תזכורת אחרונה: {formatDueDateHebrew(d.lastRemindedAt)}
                                    </div>
                                  )}
                                  {showReminderBadge && !d.isPaid && (
                                    <div style={{ fontSize: 11, fontWeight: 700, color: "#25D366", marginTop: 2 }}>
                                      💬 מומלץ לשלוח תזכורת
                                    </div>
                                  )}
                                </div>
                              </div>

                              <div style={{ textAlign: "left" }}>
                                <div style={{
                                  fontFamily: "'Roboto Mono', monospace",
                                  fontWeight: 800,
                                  fontSize: 18,
                                  color: d.isPaid ? (darkMode ? '#8B8F96' : '#9AA1AC') : (isIOwe ? '#D9534F' : '#00897B')
                                }}>
                                  {fmtMoney(d.amount)}
                                </div>
                                {d.isPaid && (
                                  <span style={{ fontSize: 11, color: "#00897B", fontWeight: 700 }}>
                                    ✓ נסגר ושולם
                                  </span>
                                )}
                              </div>
                            </div>

                            {d.notes && (
                              <div style={{
                                background: darkMode ? "#1F2024" : "#F9F8F5",
                                padding: "8px 12px",
                                borderRadius: 10,
                                fontSize: 13,
                                color: darkMode ? '#C4C7CF' : '#4B5563',
                                lineHeight: 1.4,
                                borderRight: `3px solid ${isIOwe ? '#D9534F' : '#00897B'}`
                              }}>
                                📝 {d.notes}
                              </div>
                            )}

                            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 4, paddingTop: 8, borderTop: `1px solid ${darkMode ? '#333438' : '#F0ECE1'}` }}>
                              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                                <button
                                  onClick={() => toggleDebtPaid(d.id)}
                                  style={{
                                    background: d.isPaid ? (darkMode ? "#333438" : "#E4E0D6") : (darkMode ? "#1B4742" : "#E6F6F4"),
                                    color: d.isPaid ? (darkMode ? "#E4E5E9" : "#1E2430") : "#00897B",
                                    border: "none",
                                    borderRadius: 8,
                                    padding: "6px 10px",
                                    fontSize: 12,
                                    fontWeight: 700,
                                    cursor: "pointer",
                                    display: "flex",
                                    alignItems: "center",
                                    gap: 5
                                  }}
                                >
                                  <CheckCircle2 size={14} />
                                  {d.isPaid ? "פתח חוב מחדש" : "סמן כשולם"}
                                </button>

                                {/* WhatsApp Reminder Button */}
                                {!d.isPaid && (
                                  <button
                                    onClick={() => openDebtReminderModal(d)}
                                    style={{
                                      background: showReminderBadge ? (darkMode ? "#1B4D32" : "#D4F5E0") : (darkMode ? "#183324" : "#E8F9EE"),
                                      color: "#25D366",
                                      border: `1px solid ${showReminderBadge ? "#25D366" : (darkMode ? '#245237' : '#C7F2D6')}`,
                                      borderRadius: 8,
                                      padding: "6px 10px",
                                      fontSize: 12,
                                      fontWeight: 700,
                                      cursor: "pointer",
                                      display: "flex",
                                      alignItems: "center",
                                      gap: 5
                                    }}
                                    title="שלח תזכורת בוואטסאפ"
                                  >
                                    <WhatsAppIcon size={15} />
                                    <span>תזכורת</span>
                                  </button>
                                )}
                              </div>

                              <div style={{ display: "flex", gap: 4 }}>
                                <button className="st-del" onClick={() => openEditDebt(d)} title="ערוך חוב">
                                  <Edit3 size={16} />
                                </button>
                                <button className="st-del" onClick={() => deleteDebt(d.id, index)} title="מחק חוב">
                                  <Trash2 size={16} />
                                </button>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* TAB 2: SAVINGS GOALS (קופות חיסכון ויזואליות - Feature 4) */}
              {subView === "savings" && (
                <div className="st-view-animate" key="savings-tab">
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
                    <div>
                      <div style={{ fontSize: 16, fontWeight: 800, color: darkMode ? '#E4E5E9' : '#1E2430' }}>
                        קופות חיסכון ויעדים
                      </div>
                      <div style={{ fontSize: 12, color: darkMode ? '#8B8F96' : '#9AA1AC' }}>
                        מעקב יעדים אישיים, הפקדות וחיסכון עתידי
                      </div>
                    </div>
                    <button 
                      className="st-primary-btn" 
                      style={{ width: "auto", padding: "8px 14px", fontSize: 13, background: "#E8952E" }}
                      onClick={openAddSavingsGoal}
                    >
                      <Plus size={16} /> יעד חדש
                    </button>
                  </div>

                  {savingsGoals.length === 0 ? (
                    <div style={st.empty}>
                      אין עדיין קופות חיסכון פעילות.<br />
                      לחצו על "יעד חדש" כדי להגדיר מטרה כספית, חופשה, רכב או קרן ביטחון!
                    </div>
                  ) : (
                    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                      {savingsGoals.map((g, index) => {
                        const target = Number(g.targetAmount) || 1;
                        const current = Number(g.currentAmount) || 0;
                        const pct = Math.min(100, Math.round((current / target) * 100));
                        const isCompleted = current >= target;
                        const remaining = Math.max(0, target - current);
                        const goalColor = g.color || "#E8952E";

                        return (
                          <div 
                            key={g.id || index}
                            style={{
                              background: darkMode ? "#25262B" : "#FFFFFF",
                              border: `2px solid ${isCompleted ? '#00897B' : (darkMode ? '#3A3B40' : '#EEE9DE')}`,
                              borderRadius: 18,
                              padding: "16px 18px",
                              display: "flex",
                              flexDirection: "column",
                              gap: 12,
                              boxShadow: "0 4px 16px rgba(0,0,0,0.03)",
                              position: "relative",
                              overflow: "hidden"
                            }}
                          >
                            {isCompleted && (
                              <div style={{
                                position: "absolute",
                                top: 0,
                                left: 0,
                                background: "#00897B",
                                color: "#fff",
                                fontSize: 11,
                                fontWeight: 800,
                                padding: "3px 12px",
                                borderBottomRightRadius: 10
                              }}>
                                🎉 היעד הושלם!
                              </div>
                            )}

                            {/* Goal Header */}
                            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginTop: isCompleted ? 6 : 0 }}>
                              <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                                <div style={{
                                  width: 44,
                                  height: 44,
                                  borderRadius: 14,
                                  background: `${goalColor}20`,
                                  display: "flex",
                                  alignItems: "center",
                                  justifyContent: "center",
                                  fontSize: 22,
                                  border: `1.5px solid ${goalColor}40`
                                }}>
                                  {g.icon || "🎯"}
                                </div>
                                <div>
                                  <div style={{ fontWeight: 800, fontSize: 17, color: darkMode ? '#E4E5E9' : '#1E2430' }}>
                                    {g.name}
                                  </div>
                                  <div style={{ fontSize: 12, color: darkMode ? '#8B8F96' : '#9AA1AC' }}>
                                    {g.targetDate ? `מועד יעד: ${g.targetDate}` : "ללא הגבלת זמן"}
                                  </div>
                                </div>
                              </div>

                              <div style={{ textAlign: "left" }}>
                                <span style={{
                                  background: `${goalColor}18`,
                                  color: goalColor,
                                  padding: "4px 10px",
                                  borderRadius: 20,
                                  fontSize: 13,
                                  fontWeight: 800,
                                  fontFamily: "'Roboto Mono', monospace"
                                }}>
                                  {pct}%
                                </span>
                              </div>
                            </div>

                            {/* Progress bar */}
                            <div>
                              <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12.5, marginBottom: 6 }}>
                                <span style={{ color: darkMode ? '#8B8F96' : '#6B7280' }}>
                                  נצבר: <b style={{ fontFamily: "'Roboto Mono', monospace", color: darkMode ? '#E4E5E9' : '#1E2430' }}>{fmtMoney(current)}</b>
                                </span>
                                <span style={{ color: darkMode ? '#8B8F96' : '#6B7280' }}>
                                  יעד: <b style={{ fontFamily: "'Roboto Mono', monospace", color: goalColor }}>{fmtMoney(target)}</b>
                                </span>
                              </div>

                              <div style={{
                                height: 10,
                                width: "100%",
                                background: darkMode ? "#333438" : "#EBE7DD",
                                borderRadius: 8,
                                overflow: "hidden"
                              }}>
                                <div style={{
                                  height: "100%",
                                  width: `${pct}%`,
                                  background: isCompleted ? "#00897B" : goalColor,
                                  borderRadius: 8,
                                  transition: "width 0.4s ease"
                                }} />
                              </div>

                              {!isCompleted && (
                                <div style={{ fontSize: 11.5, color: darkMode ? '#8B8F96' : '#9AA1AC', marginTop: 4, textAlign: "left" }}>
                                  נשאר לחסוך: <b style={{ color: darkMode ? '#E4E5E9' : '#1E2430' }}>{fmtMoney(remaining)}</b>
                                </div>
                              )}
                            </div>

                            {g.notes && (
                              <div style={{
                                background: darkMode ? "#1F2024" : "#F9F8F5",
                                padding: "6px 10px",
                                borderRadius: 8,
                                fontSize: 12,
                                color: darkMode ? '#A5A9B2' : '#6B7280'
                              }}>
                                💡 {g.notes}
                              </div>
                            )}

                            {/* Goal Action Buttons */}
                            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", paddingTop: 8, borderTop: `1px solid ${darkMode ? '#333438' : '#F0ECE1'}` }}>
                              <div style={{ display: "flex", gap: 6 }}>
                                <button
                                  onClick={() => openDepositModal(g, "deposit")}
                                  style={{
                                    background: "#00897B",
                                    color: "#FFFFFF",
                                    border: "none",
                                    borderRadius: 8,
                                    padding: "6px 12px",
                                    fontSize: 12,
                                    fontWeight: 700,
                                    cursor: "pointer",
                                    display: "flex",
                                    alignItems: "center",
                                    gap: 4
                                  }}
                                >
                                  <Plus size={14} /> הפקד
                                </button>
                                <button
                                  onClick={() => openDepositModal(g, "withdraw")}
                                  style={{
                                    background: darkMode ? "#333438" : "#EBE7DD",
                                    color: darkMode ? "#E4E5E9" : "#1E2430",
                                    border: "none",
                                    borderRadius: 8,
                                    padding: "6px 10px",
                                    fontSize: 12,
                                    fontWeight: 600,
                                    cursor: "pointer"
                                  }}
                                >
                                  משוך
                                </button>
                              </div>

                              <div style={{ display: "flex", gap: 4 }}>
                                <button className="st-del" onClick={() => openEditSavingsGoal(g)} title="ערוך יעד">
                                  <Edit3 size={16} />
                                </button>
                                <button className="st-del" onClick={() => deleteSavingsGoal(g.id, index)} title="מחק יעד">
                                  <Trash2 size={16} />
                                </button>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* TAB 3: ACCOUNTS */}
              {subView === "accounts" && (
                <div className="st-view-animate" key="accounts-tab">
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14, flexWrap: "wrap", gap: 8 }}>
                    <div style={{ fontSize: 16, fontWeight: 800, color: darkMode ? '#E4E5E9' : '#1E2430' }}>
                      חשבונות, ארנקים ושוברים
                    </div>
                    <div style={{ display: "flex", gap: 6 }}>
                      <button 
                        className="st-primary-btn" 
                        style={{ width: "auto", padding: "8px 12px", fontSize: 12.5, background: "#E8952E" }}
                        onClick={openSalaryDepositModal}
                        title="העבר שכר חודשי מחושב מהמשמרות ישירות לחשבון"
                      >
                        <Briefcase size={14} /> הפקדת שכר
                      </button>
                      <button 
                        className="st-primary-btn" 
                        style={{ width: "auto", padding: "8px 12px", fontSize: 12.5, background: "#4C7A92" }}
                        onClick={openAddAccount}
                      >
                        <Plus size={14} /> הוסף חשבון
                      </button>
                    </div>
                  </div>

                  <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                    {accounts.map((a, index) => {
                      const isVoucher = a.type === "voucher";
                      const expStatus = isVoucher ? getExpiryStatus(a.expiryDate) : null;
                      const hasOrig = isVoucher && a.originalAmount && Number(a.originalAmount) > Number(a.balance);
                      const usedAmt = hasOrig ? (Number(a.originalAmount) - Number(a.balance)) : 0;
                      const usedPct = hasOrig ? Math.min(100, Math.round((usedAmt / Number(a.originalAmount)) * 100)) : 0;

                      return (
                        <div 
                          key={a.id || index}
                          style={{
                            background: darkMode ? "#25262B" : "#FFFFFF",
                            border: `1.5px solid ${isVoucher ? (darkMode ? '#5C4422' : '#F4D9B0') : (darkMode ? '#3A3B40' : '#EEE9DE')}`,
                            borderRadius: 16,
                            padding: "14px 16px",
                            display: "flex",
                            flexDirection: "column",
                            gap: 8
                          }}
                        >
                          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                            <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                              <div style={{ 
                                width: 40, 
                                height: 40, 
                                borderRadius: 12, 
                                background: isVoucher ? "rgba(232,149,46,0.15)" : "rgba(76,122,146,0.15)", 
                                color: isVoucher ? "#E8952E" : "#4C7A92", 
                                display: "flex", 
                                alignItems: "center", 
                                justifyContent: "center" 
                              }}>
                                {a.type === "bank" ? <Briefcase size={20} /> : a.type === "cash" ? <Coins size={20} /> : isVoucher ? <Gift size={20} /> : <PiggyBank size={20} />}
                              </div>
                              <div>
                                <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                                  <span style={{ fontWeight: 700, fontSize: 15, color: darkMode ? '#E4E5E9' : '#1E2430' }}>{a.name}</span>
                                  {a.type === "savings" && Number(a.interestRate) > 0 && (
                                    <span style={{
                                      fontSize: 11,
                                      fontWeight: 700,
                                      padding: "2px 7px",
                                      borderRadius: 8,
                                      background: darkMode ? "rgba(0,137,123,0.25)" : "#E6F6F4",
                                      color: "#00897B",
                                      border: `1px solid ${darkMode ? '#00897B' : '#A3E2DA'}`
                                    }}>
                                      +{a.interestRate}% {a.interestPeriod === "month" ? "לחודש" : "לשנה"}
                                    </span>
                                  )}
                                  {isVoucher && expStatus && (
                                    <span style={{
                                      fontSize: 11,
                                      fontWeight: 700,
                                      padding: "2px 7px",
                                      borderRadius: 8,
                                      background: expStatus.status === "expired" || expStatus.status === "today" 
                                        ? (darkMode ? "rgba(217,83,79,0.25)" : "#FDE8E8")
                                        : expStatus.status === "expiring_soon"
                                        ? (darkMode ? "rgba(232,149,46,0.25)" : "#FFF3DC")
                                        : (darkMode ? "rgba(0,137,123,0.25)" : "#E6F6F4"),
                                      color: expStatus.color,
                                      border: `1px solid ${expStatus.color}`
                                    }}>
                                      {expStatus.label}
                                    </span>
                                  )}
                                </div>
                                {a.code && (
                                  <div style={{ fontSize: 11.5, fontFamily: "'Roboto Mono', monospace", color: darkMode ? '#A5A9B2' : '#707784', marginTop: 2 }}>
                                    קוד: <b>{a.code}</b>
                                  </div>
                                )}
                                {a.notes && <div style={{ fontSize: 12, color: darkMode ? '#8B8F96' : '#9AA1AC', marginTop: 1 }}>{a.notes}</div>}
                              </div>
                            </div>

                            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                              <div style={{ textAlign: "left" }}>
                                <div style={{ fontFamily: "'Roboto Mono', monospace", fontWeight: 700, fontSize: 17, color: isVoucher ? "#E8952E" : "#4C7A92" }}>
                                  {fmtMoney(a.balance)}
                                </div>
                                {isVoucher && (
                                  <div style={{ fontSize: 10.5, color: darkMode ? '#8B8F96' : '#9AA1AC' }}>
                                    שובר
                                  </div>
                                )}
                              </div>
                              {isVoucher && Number(a.balance) > 0 && (
                                <button 
                                  className="st-chip" 
                                  style={{ padding: "5px 9px", fontSize: 12, background: darkMode ? "#3D3220" : "#FFF6E4", color: "#E8952E", borderColor: "#E8952E", gap: 4 }}
                                  onClick={() => openRedeemVoucher(a)}
                                  title="מימוש חלקי או מלא של השובר"
                                >
                                  <Scissors size={13} /> מימוש
                                </button>
                              )}
                              <button className="st-del" onClick={() => openEditAccount(a)} title="ערוך">
                                <Edit3 size={15} />
                              </button>
                              <button className="st-del" onClick={() => deleteAccount(a.id, index)} title="מחק">
                                <Trash2 size={15} />
                              </button>
                            </div>
                          </div>

                          {/* Progress bar if originalAmount is known */}
                          {hasOrig && (
                            <div style={{ marginTop: 4, paddingTop: 6, borderTop: `1px dashed ${darkMode ? '#3A3B40' : '#F0EBE1'}` }}>
                              <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11, color: darkMode ? '#8B8F96' : '#888', marginBottom: 3 }}>
                                <span>נוצלו {fmtMoney(usedAmt)} מתוך {fmtMoney(a.originalAmount)}</span>
                                <span>{usedPct}% נוצל</span>
                              </div>
                              <div style={{ height: 5, background: darkMode ? '#333438' : '#EEE9DE', borderRadius: 3, overflow: 'hidden' }}>
                                <div style={{ height: '100%', width: `${usedPct}%`, background: '#E8952E', borderRadius: 3 }} />
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* TAB 4: TRANSACTIONS */}
              {subView === "transactions" && (
                <div className="st-view-animate" key="transactions-tab">
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14, flexWrap: "wrap", gap: 8 }}>
                    <div style={{ fontSize: 16, fontWeight: 800, color: darkMode ? '#E4E5E9' : '#1E2430' }}>
                      תנועות נוספות (חוץ ממשכורת)
                    </div>
                    <div style={{ display: "flex", gap: 6 }}>
                      <button 
                        className="st-primary-btn" 
                        style={{ width: "auto", padding: "8px 12px", fontSize: 12, background: "#E8952E" }}
                        onClick={openSalaryDepositModal}
                        title="העבר שכר חודשי מהמשמרות ישירות להכנסות"
                      >
                        <Briefcase size={14} /> הפקדת שכר
                      </button>
                      <button 
                        className="st-primary-btn" 
                        style={{ width: "auto", padding: "8px 12px", fontSize: 12, background: "#00897B" }}
                        onClick={() => openAddTransaction("income")}
                      >
                        <Plus size={14} /> הכנסה
                      </button>
                      <button 
                        className="st-primary-btn" 
                        style={{ width: "auto", padding: "8px 12px", fontSize: 12, background: "#D9534F" }}
                        onClick={() => openAddTransaction("expense")}
                      >
                        <Plus size={14} /> הוצאה
                      </button>
                    </div>
                  </div>

                  {transactions.length === 0 ? (
                    <div style={st.empty}>
                      אין עדיין תנועות כלליות שנרשמו.<br />
                      ניתן להזין הוצאות שונות או הכנסות פסיביות/עצמאיות.
                    </div>
                  ) : (
                    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                      {transactions.map((t, index) => {
                        const isIncome = t.type === "income";
                        return (
                          <div 
                            key={t.id || index}
                            style={{
                              background: darkMode ? "#25262B" : "#FFFFFF",
                              border: `1px solid ${darkMode ? '#3A3B40' : '#EEE9DE'}`,
                              borderRadius: 14,
                              padding: "12px 14px",
                              display: "flex",
                              justifyContent: "space-between",
                              alignItems: "center"
                            }}
                          >
                            <div>
                              <div style={{ fontWeight: 700, fontSize: 14.5, color: darkMode ? '#E4E5E9' : '#1E2430' }}>{t.title}</div>
                              <div style={{ fontSize: 12, color: darkMode ? '#8B8F96' : '#9AA1AC' }}>
                                {t.date} {t.category ? `· ${t.category}` : ""} {t.notes ? `· 📝 ${t.notes}` : ""}
                              </div>
                            </div>
                            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                              <div style={{
                                fontFamily: "'Roboto Mono', monospace",
                                fontWeight: 700,
                                fontSize: 15,
                                color: isIncome ? "#00897B" : "#D9534F"
                              }}>
                                {isIncome ? "+" : "-"}{fmtMoney(t.amount)}
                              </div>
                              <button className="st-del" onClick={() => deleteTransaction(t.id, index)}>
                                <Trash2 size={15} />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              <div style={{ height: 90 }} />
            </div>

            {/* Bottom Bar */}
            <div style={st.bottomNav}>
              <button 
                className="st-tab" 
                style={{ color: "#E8952E", fontWeight: 700 }}
                onClick={() => onBackToHome("salaries")}
              >
                <Briefcase size={20} />
                <span>מעבר לניהול משכורות</span>
              </button>
              <button 
                className="st-tab" 
                style={{ color: darkMode ? '#8B8F96' : '#9AA1AC' }}
                onClick={() => onBackToHome("landing")}
              >
                <Home size={20} />
                <span>תפריט ראשי</span>
              </button>
            </div>

            {/* MODAL: SPLIT BILL */}
            {splitBillModalOpen && (
              <>
                <div className="st-sheet-backdrop" onClick={() => setSplitBillModalOpen(false)} />
                <div className="st-sheet">
                  <div style={st.sheetHandle} />
                  <div style={st.sheetHeader}>
                    <div style={st.sheetTitle}>✂️ פיצול חשבון מול חברים</div>
                    <button className="st-icon-btn" onClick={() => setSplitBillModalOpen(false)}><X size={17} /></button>
                  </div>
                  
                  <div style={st.sheetField}>
                    <label style={st.fieldLabel}>סכום כולל ששילמת (₪)</label>
                    <input type="number" className="st-input" placeholder="למשל 180" value={splitBillForm.amount} onChange={(e) => setSplitBillForm({ ...splitBillForm, amount: e.target.value })} />
                  </div>
                  
                  <div style={st.sheetRow2}>
                    <div style={{ flex: 1 }}>
                      <label style={st.fieldLabel}>מספר אנשים (כולל אותך)</label>
                      <input type="number" min="2" className="st-input" value={splitBillForm.peopleCount} onChange={(e) => setSplitBillForm({ ...splitBillForm, peopleCount: e.target.value })} />
                    </div>
                  </div>
                  
                  <div style={st.sheetField}>
                    <label style={st.fieldLabel}>שמות החברים (מופרדים בפסיק)</label>
                    <input type="text" className="st-input" placeholder="למשל: יואב, איתי, דניאל" value={splitBillForm.names} onChange={(e) => setSplitBillForm({ ...splitBillForm, names: e.target.value })} />
                  </div>

                  <div style={st.sheetField}>
                    <label style={st.fieldLabel}>על מה שילמתם?</label>
                    <input type="text" className="st-input" placeholder="פיצה בשישי, מונית..." value={splitBillForm.reason} onChange={(e) => setSplitBillForm({ ...splitBillForm, reason: e.target.value })} />
                  </div>

                  {Number(splitBillForm.amount) > 0 && Number(splitBillForm.peopleCount) > 1 && (
                    <div style={{ padding: "10px 14px", background: darkMode ? "#3A2B14" : "#FDECC8", borderRadius: 12, marginBottom: 16, fontSize: 13, color: darkMode ? "#F2CE8A" : "#945814" }}>
                      💡 כל אחד מהחברים יחויב ב- <b>₪{(Number(splitBillForm.amount) / Number(splitBillForm.peopleCount)).toFixed(2)}</b>.
                    </div>
                  )}

                  <button className="st-primary-btn" style={{ background: "#E8952E" }} onClick={() => {
                    if (!splitBillForm.amount || !splitBillForm.names.trim()) return;
                    const total = Number(splitBillForm.amount);
                    const peopleCount = Number(splitBillForm.peopleCount);
                    if (total <= 0 || peopleCount <= 1) return;
                    
                    const eachPays = total / peopleCount;
                    const names = splitBillForm.names.split(',').map(n => n.trim()).filter(Boolean);
                    
                    const newDebts = names.map(name => ({
                      id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
                      type: "they_owe_me",
                      person: name,
                      amount: eachPays,
                      date: todayISO(),
                      notes: splitBillForm.reason || "פיצול חשבון",
                      isPaid: false
                    }));
            
                    setDebts(prev => [...newDebts, ...prev]);
                    setSplitBillModalOpen(false);
                    setSplitBillForm({ amount: "", peopleCount: "2", names: "", reason: "" });
                  }}>
                    <Check size={18} /> פצל חשבון וצור חובות
                  </button>
                </div>
              </>
            )}

            {/* MODAL: WhatsApp Debt Reminder */}
            {reminderModalOpen && activeDebtForReminder && (
              <>
                <div className="st-sheet-backdrop" onClick={() => setReminderModalOpen(false)} />
                <div className="st-sheet">
                  <div style={st.sheetHandle} />
                  <div style={st.sheetHeader}>
                    <div style={st.sheetTitle}>תזכורת בוואטסאפ</div>
                    <button className="st-icon-btn" onClick={() => setReminderModalOpen(false)}><X size={17} /></button>
                  </div>

                  <div style={{
                    background: darkMode ? "#183324" : "#E8F9EE",
                    border: `1px solid ${darkMode ? '#245237' : '#C7F2D6'}`,
                    borderRadius: 12,
                    padding: "12px 14px",
                    marginBottom: 14
                  }}>
                    <div style={{ fontWeight: 800, fontSize: 15, color: darkMode ? '#E4E5E9' : '#1E2430' }}>
                      {activeDebtForReminder.person} · {fmtMoney(activeDebtForReminder.amount)}
                    </div>
                    <div style={{ fontSize: 12, color: darkMode ? '#8B8F96' : '#6B7280', marginTop: 4 }}>
                      {activeDebtForReminder.type === "i_owe" ? "אני חייב/ת" : "חייב/ת לי"}
                      {activeDebtForReminder.phone ? ` · ${activeDebtForReminder.phone}` : " · ללא מספר (תבחר איש קשר בוואטסאפ)"}
                    </div>
                  </div>

                  <div style={st.sheetField}>
                    <label style={st.fieldLabel}>סוג ההודעה</label>
                    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                      {[
                        { id: "friendly", label: "😊 ידידותי", desc: "טון רך ולא לוחץ" },
                        { id: "reminder", label: "👋 תזכורת רגילה", desc: "ברור ומנומס" },
                        { id: "urgent", label: "⚠️ דחוף", desc: "כשהיעד עבר או קרוב" }
                      ].map(opt => (
                        <button
                          key={opt.id}
                          onClick={() => setReminderTemplate(opt.id)}
                          style={{
                            textAlign: "right",
                            background: reminderTemplate === opt.id ? (darkMode ? "#1B4D32" : "#D4F5E0") : (darkMode ? "#25262B" : "#FFFFFF"),
                            border: `2px solid ${reminderTemplate === opt.id ? "#25D366" : (darkMode ? '#3A3B40' : '#E4E0D6')}`,
                            borderRadius: 12,
                            padding: "10px 12px",
                            cursor: "pointer",
                            color: darkMode ? '#E4E5E9' : '#1E2430'
                          }}
                        >
                          <div style={{ fontWeight: 800, fontSize: 14 }}>{opt.label}</div>
                          <div style={{ fontSize: 12, color: darkMode ? '#8B8F96' : '#9AA1AC', marginTop: 2 }}>{opt.desc}</div>
                        </button>
                      ))}
                    </div>
                  </div>

                  <div style={st.sheetField}>
                    <label style={st.fieldLabel}>תצוגה מקדימה</label>
                    <div style={{
                      background: darkMode ? "#1F2024" : "#F9F8F5",
                      border: `1px solid ${darkMode ? '#333438' : '#EEE9DE'}`,
                      borderRadius: 12,
                      padding: "12px 14px",
                      fontSize: 13.5,
                      lineHeight: 1.5,
                      color: darkMode ? '#C4C7CF' : '#4B5563',
                      whiteSpace: "pre-wrap"
                    }}>
                      {buildDebtReminderMessage(activeDebtForReminder, reminderTemplate)}
                    </div>
                  </div>

                  <button
                    className="st-primary-btn"
                    style={{ background: "#25D366" }}
                    onClick={sendDebtReminder}
                  >
                    <WhatsAppIcon size={17} /> שלח בוואטסאפ
                  </button>
                </div>
              </>
            )}

            {/* MODAL: ADD / EDIT DEBT (with Feature 3 Phone support) */}
            {debtModalOpen && (
              <>
                <div className="st-sheet-backdrop" onClick={() => setDebtModalOpen(false)} />
                <div className="st-sheet">
                  <div style={st.sheetHandle} />
                  <div style={st.sheetHeader}>
                    <div style={st.sheetTitle}>{debtForm.id ? "עריכת חוב / הלוואה" : "הוספת חוב לאדם / הלוואה"}</div>
                    <button className="st-icon-btn" onClick={() => setDebtModalOpen(false)}><X size={17} /></button>
                  </div>

                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 14 }}>
                    <button
                      type="button"
                      onClick={() => setDebtForm({ ...debtForm, type: "i_owe" })}
                      style={{
                        padding: "10px",
                        borderRadius: 10,
                        border: `2px solid ${debtForm.type === "i_owe" ? "#D9534F" : (darkMode ? '#3A3B40' : '#E4E0D6')}`,
                        background: debtForm.type === "i_owe" ? (darkMode ? "#4A2A2A" : "#FFF0F0") : "transparent",
                        color: debtForm.type === "i_owe" ? "#D9534F" : (darkMode ? '#E4E5E9' : '#1E2430'),
                        fontWeight: 700,
                        fontSize: 13,
                        cursor: "pointer",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        gap: 6
                      }}
                    >
                      <ArrowUpRight size={16} /> אני חייב לו/לה
                    </button>
                    <button
                      type="button"
                      onClick={() => setDebtForm({ ...debtForm, type: "they_owe_me" })}
                      style={{
                        padding: "10px",
                        borderRadius: 10,
                        border: `2px solid ${debtForm.type === "they_owe_me" ? "#00897B" : (darkMode ? '#3A3B40' : '#E4E0D6')}`,
                        background: debtForm.type === "they_owe_me" ? (darkMode ? "#1B4742" : "#EBF8F6") : "transparent",
                        color: debtForm.type === "they_owe_me" ? "#00897B" : (darkMode ? '#E4E5E9' : '#1E2430'),
                        fontWeight: 700,
                        fontSize: 13,
                        cursor: "pointer",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        gap: 6
                      }}
                    >
                      <ArrowDownLeft size={16} /> הוא/היא חייב/ת לי
                    </button>
                  </div>

                  <div style={st.sheetRow2}>
                    <div style={{ flex: 1.2 }}>
                      <label style={st.fieldLabel}>שם האדם / הגוף</label>
                      <input 
                        type="text" 
                        className="st-input" 
                        placeholder="לדוגמה: דני, אבא, שותף..." 
                        value={debtForm.person} 
                        onChange={(e) => setDebtForm({ ...debtForm, person: e.target.value })} 
                      />
                    </div>
                    <div style={{ flex: 1 }}>
                      <label style={st.fieldLabel}>טלפון (לוואטסאפ)</label>
                      <input 
                        type="tel" 
                        className="st-input" 
                        placeholder="050-1234567" 
                        value={debtForm.phone || ""} 
                        onChange={(e) => setDebtForm({ ...debtForm, phone: e.target.value })} 
                      />
                    </div>
                  </div>

                  <div style={st.sheetRow2}>
                    <div style={{ flex: 1 }}>
                      <label style={st.fieldLabel}>סכום (₪)</label>
                      <input 
                        type="text" 
                        inputMode="decimal" 
                        className="st-input" 
                        placeholder={debtForm.id ? "למשל +50 או -100" : "0"} 
                        value={debtForm.amount} 
                        onChange={(e) => setDebtForm({ ...debtForm, amount: e.target.value })} 
                      />
                      <div style={{ display: "flex", gap: 6, marginTop: 8, flexWrap: "wrap" }}>
                        <button
                          type="button"
                          onClick={() => setDebtForm({ ...debtForm, amountMode: "relative" })}
                          style={{
                            border: "1px solid",
                            borderColor: debtForm.amountMode === "relative" ? "#4C7A92" : (darkMode ? '#3A3B40' : '#D7D1C5'),
                            background: debtForm.amountMode === "relative" ? (darkMode ? '#1E2F39' : '#EAF4F8') : 'transparent',
                            color: darkMode ? '#E4E5E9' : '#1E2430',
                            borderRadius: 8,
                            padding: "5px 9px",
                            fontSize: 11,
                            fontWeight: 700,
                            cursor: "pointer"
                          }}
                        >
                          עדכון יחסי
                        </button>
                        <button
                          type="button"
                          onClick={() => setDebtForm({ ...debtForm, amountMode: "absolute" })}
                          style={{
                            border: "1px solid",
                            borderColor: debtForm.amountMode === "absolute" ? "#4C7A92" : (darkMode ? '#3A3B40' : '#D7D1C5'),
                            background: debtForm.amountMode === "absolute" ? (darkMode ? '#1E2F39' : '#EAF4F8') : 'transparent',
                            color: darkMode ? '#E4E5E9' : '#1E2430',
                            borderRadius: 8,
                            padding: "5px 9px",
                            fontSize: 11,
                            fontWeight: 700,
                            cursor: "pointer"
                          }}
                        >
                          סכום חדש
                        </button>
                      </div>
                      <div style={{ fontSize: 11, color: darkMode ? '#8B8F96' : '#9AA1AC', marginTop: 6 }}>
                        {debtForm.amountMode === "relative"
                          ? "💡 הזן +50 כדי להוסיף 50, או -100 כדי להפחית 100 מהסכום הנוכחי."
                          : "💡 הזן סכום סופי חדש, לדוגמה: 450"}
                      </div>
                    </div>
                    <div style={{ flex: 1 }}>
                      <label style={st.fieldLabel}>תאריך הרישום</label>
                      <input 
                        type="date" 
                        className="st-input" 
                        value={debtForm.date} 
                        onChange={(e) => setDebtForm({ ...debtForm, date: e.target.value })} 
                      />
                    </div>
                  </div>

                  <div style={st.sheetField}>
                    <label style={st.fieldLabel}>תאריך יעד להחזרה (אופציונלי)</label>
                    <input 
                      type="date" 
                      className="st-input" 
                      value={debtForm.dueDate || ""} 
                      onChange={(e) => setDebtForm({ ...debtForm, dueDate: e.target.value })} 
                    />
                    <div style={{ fontSize: 11, color: darkMode ? '#8B8F96' : '#9AA1AC', marginTop: 6 }}>
                      💡 כשהיעד מתקרב או עובר — החוב יופיע ב"לתזכורת" עם הודעת וואטסאפ מוכנה
                    </div>
                  </div>

                  <div style={st.sheetField}>
                    <label style={st.fieldLabel}>📝 הערה / פירוט (חופשי)</label>
                    <textarea 
                      className="st-input" 
                      placeholder="על מה החוב? (למשל: חלק בחשבון מסעדה, השתתפות במתנה, הלוואה...)"
                      rows="3"
                      value={debtForm.notes} 
                      onChange={(e) => setDebtForm({ ...debtForm, notes: e.target.value })}
                      style={{ resize: "vertical" }}
                    />
                  </div>

                  <button 
                    className="st-primary-btn" 
                    style={{ background: "#4C7A92" }} 
                    onClick={saveDebt}
                  >
                    <Plus size={17} /> {debtForm.id ? "שמור שינויים" : "שמור חוב"}
                  </button>
                </div>
              </>
            )}

            {/* MODAL: ADD / EDIT SAVINGS GOAL (Feature 4) */}
            {savingsModalOpen && (
              <>
                <div className="st-sheet-backdrop" onClick={() => setSavingsModalOpen(false)} />
                <div className="st-sheet">
                  <div style={st.sheetHandle} />
                  <div style={st.sheetHeader}>
                    <div style={st.sheetTitle}>{savingsForm.id ? "עריכת קופת חיסכון" : "הוספת יעד חיסכון חדש"}</div>
                    <button className="st-icon-btn" onClick={() => setSavingsModalOpen(false)}><X size={17} /></button>
                  </div>

                  <div style={st.sheetField}>
                    <label style={st.fieldLabel}>שם היעד / המטרה</label>
                    <input 
                      type="text" 
                      className="st-input" 
                      placeholder="לדוגמה: חופשה ביוון, קניית רכב, מחשב חדש..." 
                      value={savingsForm.name} 
                      onChange={(e) => setSavingsForm({ ...savingsForm, name: e.target.value })} 
                    />
                  </div>

                  <div style={st.sheetRow2}>
                    <div style={{ flex: 1 }}>
                      <label style={st.fieldLabel}>סכום יעד מבוקש (₪)</label>
                      <input 
                        type="number" 
                        min="1" 
                        className="st-input" 
                        placeholder="10000" 
                        value={savingsForm.targetAmount} 
                        onChange={(e) => setSavingsForm({ ...savingsForm, targetAmount: e.target.value })} 
                      />
                    </div>
                    <div style={{ flex: 1 }}>
                      <label style={st.fieldLabel}>סכום שכבר נחסך (₪)</label>
                      <input 
                        type="number" 
                        min="0" 
                        className="st-input" 
                        value={savingsForm.currentAmount} 
                        onChange={(e) => setSavingsForm({ ...savingsForm, currentAmount: e.target.value })} 
                      />
                    </div>
                  </div>

                  <div style={st.sheetField}>
                    <label style={st.fieldLabel}>תאריך יעד רצוי (אופציונלי)</label>
                    <input 
                      type="date" 
                      className="st-input" 
                      value={savingsForm.targetDate || ""} 
                      onChange={(e) => setSavingsForm({ ...savingsForm, targetDate: e.target.value })} 
                    />
                  </div>

                  {/* Icon selector */}
                  <div style={st.sheetField}>
                    <label style={st.fieldLabel}>בחר אייקון ליעד</label>
                    <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                      {GOAL_ICONS.map(ic => (
                        <button
                          key={ic}
                          type="button"
                          onClick={() => setSavingsForm({ ...savingsForm, icon: ic })}
                          style={{
                            width: 38,
                            height: 38,
                            borderRadius: 10,
                            border: `2px solid ${savingsForm.icon === ic ? '#E8952E' : (darkMode ? '#3A3B40' : '#E4E0D6')}`,
                            background: savingsForm.icon === ic ? (darkMode ? '#3D3220' : '#FFF6E4') : 'transparent',
                            fontSize: 18,
                            cursor: "pointer",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center"
                          }}
                        >
                          {ic}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Color selector */}
                  <div style={st.sheetField}>
                    <label style={st.fieldLabel}>צבע נושא</label>
                    <div style={{ display: "flex", gap: 10 }}>
                      {GOAL_COLORS.map(col => (
                        <button
                          key={col}
                          type="button"
                          onClick={() => setSavingsForm({ ...savingsForm, color: col })}
                          style={{
                            width: 32,
                            height: 32,
                            borderRadius: "50%",
                            background: col,
                            border: savingsForm.color === col ? "3px solid #fff" : "none",
                            boxShadow: savingsForm.color === col ? "0 0 0 2px #E8952E" : "none",
                            cursor: "pointer"
                          }}
                        />
                      ))}
                    </div>
                  </div>

                  <div style={st.sheetField}>
                    <label style={st.fieldLabel}>הערות נוספות</label>
                    <input 
                      type="text" 
                      className="st-input" 
                      placeholder="לדוגמה: מפקיד 500 ₪ בכל חודש..." 
                      value={savingsForm.notes || ""} 
                      onChange={(e) => setSavingsForm({ ...savingsForm, notes: e.target.value })} 
                    />
                  </div>

                  <button className="st-primary-btn" style={{ background: "#E8952E" }} onClick={saveSavingsGoal}>
                    <Plus size={17} /> {savingsForm.id ? "שמור שינויים" : "צור קופת חיסכון"}
                  </button>
                </div>
              </>
            )}

            {/* MODAL: DEPOSIT / WITHDRAW FROM SAVINGS GOAL (Feature 4) */}
            {depositModalOpen && activeGoalForDeposit && (
              <>
                <div className="st-sheet-backdrop" onClick={() => setDepositModalOpen(false)} />
                <div className="st-sheet">
                  <div style={st.sheetHandle} />
                  <div style={st.sheetHeader}>
                    <div style={st.sheetTitle}>
                      {activeGoalForDeposit.icon} {activeGoalForDeposit.name}
                    </div>
                    <button className="st-icon-btn" onClick={() => setDepositModalOpen(false)}><X size={17} /></button>
                  </div>

                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 14 }}>
                    <button
                      type="button"
                      onClick={() => setDepositType("deposit")}
                      style={{
                        padding: "10px",
                        borderRadius: 10,
                        border: `2px solid ${depositType === "deposit" ? "#00897B" : (darkMode ? '#3A3B40' : '#E4E0D6')}`,
                        background: depositType === "deposit" ? (darkMode ? "#1B4742" : "#EBF8F6") : "transparent",
                        color: depositType === "deposit" ? "#00897B" : (darkMode ? '#E4E5E9' : '#1E2430'),
                        fontWeight: 700,
                        fontSize: 13,
                        cursor: "pointer"
                      }}
                    >
                      ➕ הפקדה לקופה
                    </button>
                    <button
                      type="button"
                      onClick={() => setDepositType("withdraw")}
                      style={{
                        padding: "10px",
                        borderRadius: 10,
                        border: `2px solid ${depositType === "withdraw" ? "#D9534F" : (darkMode ? '#3A3B40' : '#E4E0D6')}`,
                        background: depositType === "withdraw" ? (darkMode ? "#4A2A2A" : "#FFF0F0") : "transparent",
                        color: depositType === "withdraw" ? "#D9534F" : (darkMode ? '#E4E5E9' : '#1E2430'),
                        fontWeight: 700,
                        fontSize: 13,
                        cursor: "pointer"
                      }}
                    >
                      ➖ משיכה מהקופה
                    </button>
                  </div>

                  <div style={st.sheetField}>
                    <label style={st.fieldLabel}>סכום {depositType === "deposit" ? "ההפקדה" : "המשיכה"} (₪)</label>
                    <input 
                      type="number" 
                      min="1"
                      className="st-input" 
                      placeholder="0"
                      autoFocus
                      value={depositAmount} 
                      onChange={(e) => setDepositAmount(e.target.value)} 
                    />
                  </div>

                  <div style={{
                    background: darkMode ? "#1F2024" : "#F9F8F5",
                    padding: "12px",
                    borderRadius: 12,
                    marginBottom: 16,
                    fontSize: 13
                  }}>
                    <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 4 }}>
                      <span style={{ color: darkMode ? '#8B8F96' : '#6B7280' }}>יתרה נוכחית:</span>
                      <b>{fmtMoney(activeGoalForDeposit.currentAmount)}</b>
                    </div>
                    {depositAmount && Number(depositAmount) > 0 && (
                      <div style={{ display: "flex", justifyContent: "space-between", color: depositType === "deposit" ? "#00897B" : "#D9534F", fontWeight: 700 }}>
                        <span>יתרה צפויה לאחר הפעולה:</span>
                        <span>{fmtMoney(depositType === "deposit" ? (Number(activeGoalForDeposit.currentAmount) + Number(depositAmount)) : Math.max(0, Number(activeGoalForDeposit.currentAmount) - Number(depositAmount)))}</span>
                      </div>
                    )}
                  </div>

                  <button 
                    className="st-primary-btn" 
                    style={{ background: depositType === "deposit" ? "#00897B" : "#D9534F" }} 
                    onClick={submitDepositWithdraw}
                  >
                    אישור {depositType === "deposit" ? "הפקדה" : "משיכה"}
                  </button>
                </div>
              </>
            )}

            {/* MODAL: ADD / EDIT ACCOUNT */}
            {accountModalOpen && (
              <>
                <div className="st-sheet-backdrop" onClick={() => setAccountModalOpen(false)} />
                <div className="st-sheet">
                  <div style={st.sheetHandle} />
                  <div style={st.sheetHeader}>
                    <div style={st.sheetTitle}>{accountForm.id ? "עריכת חשבון" : "הוספת חשבון / יתרה"}</div>
                    <button className="st-icon-btn" onClick={() => setAccountModalOpen(false)}><X size={17} /></button>
                  </div>

                  <div style={st.sheetField}>
                    <label style={st.fieldLabel}>שם החשבון</label>
                    <input 
                      type="text" 
                      className="st-input" 
                      placeholder="לדוגמה: בנק לאומי, מזומן, קופת חיסכון..." 
                      value={accountForm.name} 
                      onChange={(e) => setAccountForm({ ...accountForm, name: e.target.value })} 
                    />
                  </div>

                  <div style={st.sheetRow2}>
                    <div style={{ flex: 1 }}>
                      <label style={st.fieldLabel}>סוג</label>
                      <select 
                        className="st-input"
                        value={accountForm.type}
                        onChange={(e) => setAccountForm({ ...accountForm, type: e.target.value })}
                      >
                        <option value="bank">חשבון בנק</option>
                        <option value="cash">מזומן</option>
                        <option value="savings">חיסכון / פיקדון</option>
                        <option value="voucher">שובר</option>
                      </select>
                    </div>
                    <div style={{ flex: 1 }}>
                      <label style={st.fieldLabel}>יתרה נוכחית (₪)</label>
                      <input 
                        type="number" 
                        className="st-input" 
                        value={accountForm.balance} 
                        onChange={(e) => setAccountForm({ ...accountForm, balance: e.target.value })} 
                      />
                    </div>
                  </div>

                  {accountForm.type === "savings" && (
                    <div style={{
                      background: darkMode ? "rgba(76,122,146,0.15)" : "rgba(76,122,146,0.08)",
                      border: `1.5px dashed ${darkMode ? '#42687D' : '#A4C6D6'}`,
                      borderRadius: 14,
                      padding: "14px",
                      marginBottom: 14
                    }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 10 }}>
                        <TrendingUp size={16} color="#4C7A92" />
                        <span style={{ fontSize: 13, fontWeight: 700, color: darkMode ? '#A5CDDF' : '#2D566B' }}>
                          תשואה וריבית על הפיקדון
                        </span>
                      </div>

                      <div style={st.sheetRow2}>
                        <div style={{ flex: 1 }}>
                          <label style={st.fieldLabel}>אחוז תשואה / ריבית (%)</label>
                          <input 
                            type="number" 
                            step="0.01"
                            className="st-input" 
                            placeholder="לדוגמה: 4.5"
                            value={accountForm.interestRate} 
                            onChange={(e) => setAccountForm({ ...accountForm, interestRate: e.target.value })} 
                          />
                        </div>
                        <div style={{ flex: 1 }}>
                          <label style={st.fieldLabel}>תקופת חישוב</label>
                          <select 
                            className="st-input"
                            value={accountForm.interestPeriod || "year"}
                            onChange={(e) => setAccountForm({ ...accountForm, interestPeriod: e.target.value })}
                          >
                            <option value="year">בשנה (שנתי)</option>
                            <option value="month">בחודש (חודשי)</option>
                          </select>
                        </div>
                      </div>

                      {Number(accountForm.balance) > 0 && Number(accountForm.interestRate) > 0 && (
                        <div style={{
                          marginTop: 10,
                          padding: "8px 12px",
                          background: darkMode ? "#1E2024" : "#FFFFFF",
                          borderRadius: 10,
                          fontSize: 12,
                          color: darkMode ? "#CAD1DC" : "#374151",
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center"
                        }}>
                          <span>צפי רווח {accountForm.interestPeriod === "month" ? "לחודש" : "לשנה"}:</span>
                          <strong style={{ fontFamily: "'Roboto Mono', monospace", color: "#00897B", fontSize: 13 }}>
                            +{fmtMoney(Number(accountForm.balance) * (Number(accountForm.interestRate) / 100))}
                            <span style={{ fontSize: 11, fontWeight: 500, color: darkMode ? "#8B8F96" : "#717988", marginRight: 4 }}>
                              ({accountForm.interestPeriod === "month"
                                ? `שנתי: ~${fmtMoney(Number(accountForm.balance) * (Number(accountForm.interestRate) / 100) * 12)}`
                                : `חודשי: ~${fmtMoney(Number(accountForm.balance) * (Number(accountForm.interestRate) / 100) / 12)}`})
                            </span>
                          </strong>
                        </div>
                      )}
                    </div>
                  )}

                  {accountForm.type === "voucher" && (
                    <div style={{
                      background: darkMode ? "rgba(232,149,46,0.15)" : "rgba(232,149,46,0.08)",
                      border: `1.5px dashed ${darkMode ? '#704F1F' : '#F0CCA0'}`,
                      borderRadius: 14,
                      padding: "14px",
                      marginBottom: 14
                    }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 10 }}>
                        <Gift size={16} color="#E8952E" />
                        <span style={{ fontSize: 13, fontWeight: 700, color: darkMode ? '#F2CE8A' : '#945814' }}>
                          פרטי שובר / תו קנייה
                        </span>
                      </div>

                      <div style={st.sheetRow2}>
                        <div style={{ flex: 1 }}>
                          <label style={st.fieldLabel}>תאריך תפוגה (תוקף)</label>
                          <input 
                            type="date" 
                            className="st-input" 
                            value={accountForm.expiryDate} 
                            onChange={(e) => setAccountForm({ ...accountForm, expiryDate: e.target.value })} 
                          />
                        </div>
                        <div style={{ flex: 1 }}>
                          <label style={st.fieldLabel}>שווי מקורי מלא (₪)</label>
                          <input 
                            type="number" 
                            placeholder="סכום התחלתי"
                            className="st-input" 
                            value={accountForm.originalAmount} 
                            onChange={(e) => setAccountForm({ ...accountForm, originalAmount: e.target.value })} 
                          />
                        </div>
                      </div>

                      <div style={{ ...st.sheetField, marginTop: 8, marginBottom: 0 }}>
                        <label style={st.fieldLabel}>קוד שובר / מספר כרטיס (אופציונלי)</label>
                        <input 
                          type="text" 
                          placeholder="לדוגמה: 1234-5678-9012"
                          className="st-input" 
                          value={accountForm.code} 
                          onChange={(e) => setAccountForm({ ...accountForm, code: e.target.value })} 
                        />
                      </div>

                      <div style={{ fontSize: 11.5, color: darkMode ? '#B89B72' : '#8A6230', marginTop: 8 }}>
                        💡 שוברים מוחרגים מחישוב יתרת המזומנים והשווי הנקי הכללי.
                      </div>
                    </div>
                  )}

                  <div style={st.sheetField}>
                    <label style={st.fieldLabel}>הערות</label>
                    <input 
                      type="text" 
                      className="st-input" 
                      placeholder="הערה אופציונלית..." 
                      value={accountForm.notes} 
                      onChange={(e) => setAccountForm({ ...accountForm, notes: e.target.value })} 
                    />
                  </div>

                  <button className="st-primary-btn" style={{ background: "#4C7A92" }} onClick={saveAccount}>
                    <Plus size={17} /> שמור חשבון
                  </button>
                </div>
              </>
            )}

            {/* MODAL: REDEEM VOUCHER */}
            {redeemModalOpen && activeVoucherForRedeem && (
              <>
                <div className="st-sheet-backdrop" onClick={() => setRedeemModalOpen(false)} />
                <div className="st-sheet">
                  <div style={st.sheetHandle} />
                  <div style={st.sheetHeader}>
                    <div style={st.sheetTitle}>מימוש מתוך שובר: {activeVoucherForRedeem.name}</div>
                    <button className="st-icon-btn" onClick={() => setRedeemModalOpen(false)}><X size={17} /></button>
                  </div>

                  <div style={st.sheetField}>
                    <label style={st.fieldLabel}>כמה כסף נוצל / מומש כעת? (₪)</label>
                    <input 
                      type="number" 
                      min="1"
                      max={activeVoucherForRedeem.balance}
                      className="st-input" 
                      placeholder="0"
                      autoFocus
                      value={redeemAmount} 
                      onChange={(e) => setRedeemAmount(e.target.value)} 
                    />
                  </div>

                  <div style={{
                    background: darkMode ? "#1F2024" : "#F9F8F5",
                    padding: "12px",
                    borderRadius: 12,
                    marginBottom: 14,
                    fontSize: 13
                  }}>
                    <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 4 }}>
                      <span style={{ color: darkMode ? '#8B8F96' : '#6B7280' }}>יתרת שובר נוכחית:</span>
                      <b>{fmtMoney(activeVoucherForRedeem.balance)}</b>
                    </div>
                    {redeemAmount && Number(redeemAmount) > 0 && (
                      <div style={{ display: "flex", justifyContent: "space-between", color: "#E8952E", fontWeight: 700 }}>
                        <span>יתרה שתישאר בשובר:</span>
                        <span>{fmtMoney(Math.max(0, Number(activeVoucherForRedeem.balance) - Number(redeemAmount)))}</span>
                      </div>
                    )}
                  </div>

                  <div style={st.sheetField}>
                    <label style={st.fieldLabel}>הערה / תיאור הקנייה (אופציונלי)</label>
                    <input 
                      type="text" 
                      className="st-input" 
                      placeholder="לדוגמה: קניות בסופר, בגדים..." 
                      value={redeemNotes} 
                      onChange={(e) => setRedeemNotes(e.target.value)} 
                    />
                  </div>

                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 16, padding: "8px 0" }}>
                    <div style={{ fontSize: 13, color: darkMode ? '#E4E5E9' : '#1E2430', fontWeight: 600 }}>
                      רשום תנועה בהיסטוריית תנועות
                    </div>
                    <div className={`st-toggle ${redeemLogTx ? 'st-toggle-on' : ''}`} onClick={() => setRedeemLogTx(!redeemLogTx)} />
                  </div>

                  <button 
                    className="st-primary-btn" 
                    style={{ background: "#E8952E" }} 
                    onClick={submitRedeemVoucher}
                  >
                    <Scissors size={16} /> עדכן יתרה וסמן מימוש
                  </button>
                </div>
              </>
            )}

            {/* MODAL: SALARY DEPOSIT */}
            {salaryDepositModalOpen && (
              <>
                <div className="st-sheet-backdrop" onClick={() => setSalaryDepositModalOpen(false)} />
                <div className="st-sheet">
                  <div style={st.sheetHandle} />
                  <div style={st.sheetHeader}>
                    <div style={st.sheetTitle}>הפקדת שכר ממשמרות לחשבון</div>
                    <button className="st-icon-btn" onClick={() => setSalaryDepositModalOpen(false)}><X size={17} /></button>
                  </div>

                  <div style={st.sheetRow2}>
                    <div style={{ flex: 1 }}>
                      <label style={st.fieldLabel}>בחר חודש שכר</label>
                      <select 
                        className="st-input"
                        value={salaryDepositMonth}
                        onChange={(e) => onSalaryMonthChange(e.target.value)}
                      >
                        {lastNMonths(6).map(ym => {
                          const [y, m] = ym.split("-").map(Number);
                          return (
                            <option key={ym} value={ym}>
                              {HE_MONTHS[m - 1]} {y}
                            </option>
                          );
                        })}
                      </select>
                    </div>
                    <div style={{ flex: 1 }}>
                      <label style={st.fieldLabel}>סכום שכר להפקדה (₪)</label>
                      <input 
                        type="number" 
                        className="st-input" 
                        value={salaryDepositAmount} 
                        onChange={(e) => setSalaryDepositAmount(e.target.value)} 
                      />
                    </div>
                  </div>

                  <div style={st.sheetField}>
                    <label style={st.fieldLabel}>הפקד אל חשבון יעד</label>
                    <select 
                      className="st-input"
                      value={salaryDepositAccountId}
                      onChange={(e) => setSalaryDepositAccountId(e.target.value)}
                    >
                      {accounts.filter(a => a.type !== "voucher").map(a => (
                        <option key={a.id} value={a.id}>
                          {a.name} ({a.type === "bank" ? "חשבון בנק" : a.type === "cash" ? "מזומן" : "חיסכון"} - יתרה: {fmtMoney(a.balance)})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div style={st.sheetRow2}>
                    <div style={{ flex: 1 }}>
                      <label style={st.fieldLabel}>תאריך קבלת השכר</label>
                      <input 
                        type="date" 
                        className="st-input" 
                        value={salaryDepositDate} 
                        onChange={(e) => setSalaryDepositDate(e.target.value)} 
                      />
                    </div>
                    <div style={{ flex: 1 }}>
                      <label style={st.fieldLabel}>הערה (אופציונלי)</label>
                      <input 
                        type="text" 
                        className="st-input" 
                        placeholder="הערה לשכר..."
                        value={salaryDepositNotes} 
                        onChange={(e) => setSalaryDepositNotes(e.target.value)} 
                      />
                    </div>
                  </div>

                  <div style={{
                    background: darkMode ? "rgba(0,137,123,0.15)" : "#EBF8F6",
                    border: `1px solid ${darkMode ? '#1B4742' : '#C5EDE7'}`,
                    padding: "12px",
                    borderRadius: 12,
                    marginBottom: 16,
                    fontSize: 12.5,
                    color: darkMode ? '#85E3D8' : '#0B6358'
                  }}>
                    ✨ בלחיצה על אישור, יתרת החשבון תגדל בסך <b>{fmtMoney(salaryDepositAmount)}</b> ותיווצר תנועת הכנסה תחת קטגוריה <b>"משכורת"</b>.
                  </div>

                  <button 
                    className="st-primary-btn" 
                    style={{ background: "#00897B" }} 
                    onClick={submitSalaryDeposit}
                  >
                    <Briefcase size={16} /> בצע הפקדת שכר לחשבון
                  </button>
                </div>
              </>
            )}

            {/* MODAL: ADD TRANSACTION */}
            {txModalOpen && (
              <>
                <div className="st-sheet-backdrop" onClick={() => setTxModalOpen(false)} />
                <div className="st-sheet">
                  <div style={st.sheetHandle} />
                  <div style={st.sheetHeader}>
                    <div style={st.sheetTitle}>{txForm.type === "income" ? "הוספת הכנסה" : "הוספת הוצאה"}</div>
                    <button className="st-icon-btn" onClick={() => setTxModalOpen(false)}><X size={17} /></button>
                  </div>

                  <div style={st.sheetField}>
                    <label style={st.fieldLabel}>תיאור</label>
                    <input 
                      type="text" 
                      className="st-input" 
                      placeholder="לדוגמה: שכר דירה, קניות בסופר, מתנה..." 
                      value={txForm.title} 
                      onChange={(e) => setTxForm({ ...txForm, title: e.target.value })} 
                    />
                  </div>

                  <div style={st.sheetRow2}>
                    <div style={{ flex: 1 }}>
                      <label style={st.fieldLabel}>סכום (₪)</label>
                      <input 
                        type="number" 
                        min="0" 
                        className="st-input" 
                        value={txForm.amount} 
                        onChange={(e) => setTxForm({ ...txForm, amount: e.target.value })} 
                      />
                    </div>
                    <div style={{ flex: 1 }}>
                      <label style={st.fieldLabel}>תאריך</label>
                      <input 
                        type="date" 
                        className="st-input" 
                        value={txForm.date} 
                        onChange={(e) => setTxForm({ ...txForm, date: e.target.value })} 
                      />
                    </div>
                  </div>

                  <button className="st-primary-btn" style={{ background: txForm.type === "income" ? "#00897B" : "#D9534F" }} onClick={saveTransaction}>
                    <Plus size={17} /> שמור תנועה
                  </button>
                </div>
              </>
            )}

          </div>
        </div>
      );
    }