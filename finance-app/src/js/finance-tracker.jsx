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

      // Debt payment modal state
      const [debtPaymentModalOpen, setDebtPaymentModalOpen] = useState(false);
      const [debtPaymentTarget, setDebtPaymentTarget] = useState(null);
      const [debtPaymentAccountId, setDebtPaymentAccountId] = useState("");

      // Debt search, sort & partial repayment states
      const [debtSearch, setDebtSearch] = useState("");
      const [debtSort, setDebtSort] = useState("default"); // 'default' | 'amount_desc' | 'amount_asc' | 'date_desc'
      const [partialDebtModalOpen, setPartialDebtModalOpen] = useState(false);
      const [partialDebtTarget, setPartialDebtTarget] = useState(null);
      const [partialDebtAmount, setPartialDebtAmount] = useState("");
      const [partialDebtAccountId, setPartialDebtAccountId] = useState("");

      // Quick deposit modal state
      const [quickDepositModalOpen, setQuickDepositModalOpen] = useState(false);
      const [quickDepositForm, setQuickDepositForm] = useState({ accountId: "", amount: "", note: "", type: "income" });

      // Direct balance modal state (הוספה/הפחתה ישירה מהסכום הכללי)
      const [directBalanceModalOpen, setDirectBalanceModalOpen] = useState(false);
      const [directBalanceAmount, setDirectBalanceAmount] = useState("");
      const [directBalanceType, setDirectBalanceType] = useState("income"); // 'income' | 'expense'
      const [directBalanceNote, setDirectBalanceNote] = useState("");

      const [savingsModalOpen, setSavingsModalOpen] = useState(false);
      const [savingsForm, setSavingsForm] = useState(emptySavingsGoalForm());

      const [depositModalOpen, setDepositModalOpen] = useState(false);
      const [activeGoalForDeposit, setActiveGoalForDeposit] = useState(null);
      const [depositAmount, setDepositAmount] = useState("");
      const [depositType, setDepositType] = useState("deposit"); // 'deposit' | 'withdraw'
      const [depositAccountId, setDepositAccountId] = useState("");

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
            }
          } catch(e) {}
          try {
            const sRes = await windowStorage.get(SAVINGS_GOALS_KEY);
            if (sRes && sRes.value) {
              const loadedGoals = JSON.parse(sRes.value);
              setSavingsGoals(loadedGoals.map((g, idx) => ({ ...g, id: g.id || `goal_${Date.now().toString(36)}_${idx}_${Math.random().toString(36).slice(2, 5)}` })));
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

      // Filtered debts with search, sort, and sinking paid debts to bottom
      const filteredDebts = useMemo(() => {
        let list = [...(debts || [])].filter(d => {
          if (!d) return false;
          if (debtFilter === "i_owe") return d.type === "i_owe" && !d.isPaid;
          if (debtFilter === "they_owe_me") return d.type === "they_owe_me" && !d.isPaid;
          if (debtFilter === "open") return !d.isPaid;
          if (debtFilter === "paid") return d.isPaid;
          if (debtFilter === "remind") return needsDebtReminder(d);
          return true;
        });

        if (debtSearch && debtSearch.trim()) {
          const q = debtSearch.trim().toLowerCase();
          list = list.filter(d => {
            const pMatch = (d.person || "").toLowerCase().includes(q);
            const nMatch = (d.notes || "").toLowerCase().includes(q);
            const phMatch = (d.phone || "").toLowerCase().includes(q);
            return pMatch || nMatch || phMatch;
          });
        }

        // Sort: unpaid debts always stay on top, paid debts go to bottom!
        list.sort((a, b) => {
          const aPaid = Boolean(a.isPaid);
          const bPaid = Boolean(b.isPaid);
          if (aPaid !== bPaid) {
            return aPaid ? 1 : -1; // paid sinks to bottom
          }
          if (debtSort === "amount_desc") {
            return (Number(b.amount) || 0) - (Number(a.amount) || 0);
          }
          if (debtSort === "amount_asc") {
            return (Number(a.amount) || 0) - (Number(b.amount) || 0);
          }
          if (debtSort === "dueDate") {
            if (!a.dueDate) return 1;
            if (!b.dueDate) return -1;
            return (a.dueDate || "").localeCompare(b.dueDate || "");
          }
          return (b.date || "").localeCompare(a.date || "");
        });

        return list;
      }, [debts, debtFilter, debtSearch, debtSort]);

      // Handlers for Debts
      function openAddDebt(type = "they_owe_me") {
        setDebtForm({
          id: "",
          person: "",
          amount: "",
          type: type || "they_owe_me",
          phone: "",
          dueDate: "",
          notes: "",
          date: todayISO(),
          isPaid: false
        });
        setDebtModalOpen(true);
      }

      function openEditDebt(d) {
        setDebtForm({
          ...d,
          phone: d.phone || "",
          dueDate: d.dueDate || "",
          notes: d.notes || "",
          date: d.date || todayISO()
        });
        setDebtModalOpen(true);
      }

      function saveDebt() {
        if (!debtForm.person.trim() || !debtForm.amount) return;
        const finalAmount = Math.max(0, Number(debtForm.amount) || 0);
        if (finalAmount <= 0) return;

        const payload = {
          ...debtForm,
          person: debtForm.person.trim(),
          phone: (debtForm.phone || "").trim(),
          amount: finalAmount,
          date: debtForm.date || todayISO(),
          dueDate: debtForm.dueDate || "",
          notes: (debtForm.notes || "").trim()
        };

        if (debtForm.id) {
          setDebts(prev => prev.map(d => d.id === debtForm.id ? payload : d));
        } else {
          setDebts(prev => [{ ...payload, id: newId(), isPaid: false }, ...prev]);
        }
        setDebtModalOpen(false);
      }

      function submitSplitBill() {
        if (!splitBillForm.amount || !splitBillForm.names.trim()) return;
        const total = Number(splitBillForm.amount);
        const peopleCount = Number(splitBillForm.peopleCount);
        if (!(total > 0) || !(peopleCount >= 2)) return;
        
        const eachPays = Math.round((total / peopleCount) * 100) / 100;
        const names = splitBillForm.names.split(',').map(n => n.trim()).filter(Boolean);
        
        const newDebts = names.map((name, i) => ({
          id: newId() + i,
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

      function getOrCreatePrimaryAccount(accList) {
        if (!accList || accList.length === 0) {
          const newAcc = { id: "acc1", name: "חשבון ראשי", type: "bank", balance: 0, notes: "חשבון ראשי" };
          return { primaryAcc: newAcc, updatedList: [newAcc] };
        }
        const existing = accList.find(a => a.type === "bank") || accList.find(a => a.type !== "voucher") || accList[0];
        return { primaryAcc: existing, updatedList: accList };
      }

      function toggleDebtPaid(id) {
        const debt = debts.find(d => d.id === id);
        if (!debt) return;
        const amt = Number(debt.amount) || 0;

        if (debt.isPaid) {
          // Reopen: reverse on the SAME account the payment went to and remove the transaction it created
          const revertAmt = Number(debt.paidAmount) || amt;
          const accId = debt.paidAccountId;
          const txId = debt.paidTxId;

          setDebts(prev => prev.map(d => (
            d.id === id ? { ...d, isPaid: false, paidDate: null, paidAccountId: null, paidTxId: null, paidAmount: null } : d
          )));

          setAccounts(prev => {
            const { primaryAcc, updatedList } = getOrCreatePrimaryAccount(prev);
            const targetId = (accId && updatedList.some(a => a.id === accId)) ? accId : primaryAcc.id;
            // they_owe_me: the repayment had added money -> remove it; i_owe: it had deducted -> give it back
            const delta = debt.type === "they_owe_me" ? -revertAmt : revertAmt;
            return updatedList.map(a => (
              a.id === targetId ? { ...a, balance: (Number(a.balance) || 0) + delta } : a
            ));
          });

          if (txId) setTransactions(prev => prev.filter(t => t.id !== txId));

          setDepositSuccessMsg(`✓ החוב של ${debt.person} נפתח מחדש והסכום הכללי עודכן בהתאם`);
          setTimeout(() => setDepositSuccessMsg(""), 3500);
        } else {
          const { primaryAcc } = getOrCreatePrimaryAccount(accounts);
          const txId = newId();

          setDebts(prev => prev.map(d => (
            d.id === id ? { ...d, isPaid: true, paidDate: todayISO(), paidAccountId: primaryAcc.id, paidTxId: txId, paidAmount: amt } : d
          )));

          setAccounts(prev => {
            const { primaryAcc: acc, updatedList } = getOrCreatePrimaryAccount(prev);
            // they_owe_me: someone returned money to me -> balance increases; i_owe: I paid -> balance decreases
            const delta = debt.type === "they_owe_me" ? amt : -amt;
            return updatedList.map(a => (
              a.id === acc.id ? { ...a, balance: (Number(a.balance) || 0) + delta } : a
            ));
          });

          const txn = {
            id: txId,
            type: debt.type === "they_owe_me" ? "income" : "expense",
            amount: amt,
            category: debt.type === "they_owe_me" ? "החזר חוב" : "תשלום חוב",
            title: `${debt.type === "they_owe_me" ? "החזר חוב מ" : "תשלום חוב ל"}${debt.person || "לא ידוע"}`,
            date: todayISO(),
            accountId: primaryAcc.id
          };
          setTransactions(prev => [txn, ...prev]);

          if (debt.type === "they_owe_me") {
            setDepositSuccessMsg(`✓ חוב הוחזר! ${fmtMoney(amt)} נוספו לסכום הכללי 🎉`);
          } else {
            setDepositSuccessMsg(`✓ חוב שולם! ${fmtMoney(amt)} ירדו מהסכום הכללי`);
          }
          setTimeout(() => setDepositSuccessMsg(""), 3500);
        }
      }

      function confirmDebtPayment() {
        // Kept for backward compatibility if ever called
        if (!debtPaymentTarget) return;
        toggleDebtPaid(debtPaymentTarget.id);
        setDebtPaymentModalOpen(false);
        setDebtPaymentTarget(null);
      }

      // Handlers for partial debt repayment
      function openPartialDebtPayment(debt) {
        setPartialDebtTarget(debt);
        setPartialDebtAmount("");
        setPartialDebtAccountId("");
        setPartialDebtModalOpen(true);
      }

      function confirmPartialDebtPayment() {
        if (!partialDebtTarget) return;
        const debt = partialDebtTarget;
        const currentAmt = Number(debt.amount) || 0;
        const returnAmt = Math.min(Number(partialDebtAmount) || 0, currentAmt); // can't repay more than is owed
        if (returnAmt <= 0) return;
        const partialTxId = newId();
        const { primaryAcc: partialPrimary } = getOrCreatePrimaryAccount(accounts);
        const partialAccId = partialDebtAccountId || partialPrimary.id;

        const isFullRepay = returnAmt >= currentAmt;
        const newDebtAmount = Math.max(0, currentAmt - returnAmt);

        // Update debt
        setDebts(prev => prev.map(d => {
          if (d.id === debt.id) {
            if (isFullRepay) {
              return { ...d, isPaid: true, paidDate: todayISO(), paidAccountId: partialAccId, paidTxId: partialTxId, paidAmount: returnAmt };
            } else {
              const prevNotes = d.notes ? `${d.notes} · ` : "";
              return { 
                ...d, 
                amount: newDebtAmount,
                notes: `${prevNotes}הוחזר ${fmtMoney(returnAmt)} ב-${todayISO()}`
              };
            }
          }
          return d;
        }));

        // Update account balance (selected account or primary account)
        setAccounts(prev => {
          const { primaryAcc, updatedList } = getOrCreatePrimaryAccount(prev);
          const targetId = partialDebtAccountId || primaryAcc.id;
          return updatedList.map(a => {
            if (a.id === targetId) {
              if (debt.type === "they_owe_me") {
                return { ...a, balance: (Number(a.balance) || 0) + returnAmt };
              } else {
                return { ...a, balance: (Number(a.balance) || 0) - returnAmt };
              }
            }
            return a;
          });
        });

        // Register transaction
        const txn = {
          id: partialTxId,
          accountId: partialAccId,
          type: debt.type === "they_owe_me" ? "income" : "expense",
          amount: returnAmt,
          category: debt.type === "they_owe_me" ? "החזר חוב חלקי" : "תשלום חוב חלקי",
          title: `${debt.type === "they_owe_me" ? "החזר חלקי מ" : "תשלום חלקי ל"}${debt.person || "לא ידוע"} (${fmtMoney(returnAmt)})`,
          date: todayISO()
        };
        setTransactions(prev => [txn, ...prev]);

        setPartialDebtModalOpen(false);
        setPartialDebtTarget(null);
        setPartialDebtAmount("");

        if (debt.type === "they_owe_me") {
          setDepositSuccessMsg(`✓ ${fmtMoney(returnAmt)} נוספו לסכום הכללי 🎉`);
        } else {
          setDepositSuccessMsg(`✓ ${fmtMoney(returnAmt)} ירדו מהסכום הכללי`);
        }
        setTimeout(() => setDepositSuccessMsg(""), 3500);
      }

      // Direct General Balance Modal handlers (הוספה/הפחתה ישירה)
      function openDirectBalanceModal(type = "income") {
        setDirectBalanceType(type);
        setDirectBalanceAmount("");
        setDirectBalanceNote("");
        setDirectBalanceModalOpen(true);
      }

      function submitDirectBalance() {
        const amt = Number(directBalanceAmount) || 0;
        if (amt <= 0) return;

        setAccounts(prev => {
          const { primaryAcc, updatedList } = getOrCreatePrimaryAccount(prev);
          return updatedList.map(a => {
            if (a.id === primaryAcc.id) {
              const delta = directBalanceType === "income" ? amt : -amt;
              return { ...a, balance: (Number(a.balance) || 0) + delta };
            }
            return a;
          });
        });

        const txn = {
          id: newId(),
          type: directBalanceType,
          amount: amt,
          category: directBalanceType === "income" ? "הכנסה" : "הוצאה",
          title: directBalanceNote.trim() || (directBalanceType === "income" ? "הוספה לסכום הכללי" : "הפחתה מהסכום הכללי"),
          date: todayISO(),
          accountId: getOrCreatePrimaryAccount(accounts).primaryAcc.id
        };
        setTransactions(prev => [txn, ...prev]);

        setDirectBalanceModalOpen(false);
        setDepositSuccessMsg(
          directBalanceType === "income" 
            ? `✓ ${fmtMoney(amt)} נוספו בהצלחה לסכום הכללי! 🎉` 
            : `✓ ${fmtMoney(amt)} הופחתו מהסכום הכללי`
        );
        setTimeout(() => setDepositSuccessMsg(""), 3500);
      }

      // Quick deposit/withdraw money to/from account
      function openQuickDeposit(accountId) {
        setQuickDepositForm({ accountId: accountId || "", amount: "", note: "", type: "income" });
        setQuickDepositModalOpen(true);
      }

      function submitQuickDeposit() {
        const amt = Number(quickDepositForm.amount) || 0;
        if (amt <= 0 || !quickDepositForm.accountId) return;

        // Update account balance
        setAccounts(prev => prev.map(a => {
          if (a.id === quickDepositForm.accountId) {
            const delta = quickDepositForm.type === "income" ? amt : -amt;
            return { ...a, balance: (Number(a.balance) || 0) + delta };
          }
          return a;
        }));

        // Register transaction
        const txn = {
          id: newId(),
          type: quickDepositForm.type,
          amount: amt,
          category: quickDepositForm.type === "income" ? "הכנסה" : "הוצאה",
          title: quickDepositForm.note.trim() || (quickDepositForm.type === "income" ? "הפקדה לחשבון" : "משיכה מחשבון"),
          date: todayISO(),
          accountId: quickDepositForm.accountId
        };
        setTransactions(prev => [txn, ...prev]);

        setQuickDepositModalOpen(false);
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
          color: savingsForm.color || "#1435A9"
        };

        if (savingsForm.id) {
          setSavingsGoals(prev => prev.map(g => g.id === savingsForm.id ? payload : g));
        } else {
          setSavingsGoals(prev => [...prev, { ...payload, id: newId() }]);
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
        setDepositAccountId(accounts.length ? getOrCreatePrimaryAccount(accounts).primaryAcc.id : "");
        setDepositAmount("");
        setDepositModalOpen(true);
      }

      function submitDepositWithdraw() {
        if (!activeGoalForDeposit || !depositAmount) return;
        const requested = Number(depositAmount) || 0;
        if (requested <= 0) return;

        const goal = savingsGoals.find(g => g.id === activeGoalForDeposit.id);
        if (!goal) return;
        const current = Number(goal.currentAmount) || 0;
        const isDeposit = depositType === "deposit";
        const amt = isDeposit ? requested : Math.min(requested, current); // can't withdraw more than the goal holds
        if (amt <= 0) return;

        const acc = depositAccountId ? accounts.find(a => a.id === depositAccountId) : null;
        if (isDeposit && acc && (Number(acc.balance) || 0) < amt) {
          if (!window.confirm(`ביתרת "${acc.name}" יש רק ${fmtMoney(acc.balance)}. להמשיך בכל זאת?`)) return;
        }

        setSavingsGoals(prev => prev.map(g => (
          g.id === goal.id ? { ...g, currentAmount: isDeposit ? current + amt : Math.max(0, current - amt) } : g
        )));

        if (acc) {
          // money moves between the account and the goal, so net worth stays the same
          setAccounts(prev => prev.map(a => (
            a.id === acc.id ? { ...a, balance: (Number(a.balance) || 0) + (isDeposit ? -amt : amt) } : a
          )));
          setTransactions(prev => [{
            id: newId(),
            title: `${isDeposit ? "הפקדה לקופה" : "משיכה מקופה"}: ${goal.name}`,
            amount: amt,
            type: isDeposit ? "expense" : "income",
            category: "חיסכון",
            date: todayISO(),
            accountId: acc.id
          }, ...prev]);
        }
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
          setAccounts(prev => [...prev, { ...payload, id: newId() }]);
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
        const currentBal = Number(activeVoucherForRedeem.balance) || 0;
        const amt = Math.min(Number(redeemAmount) || 0, currentBal); // never log more than the voucher holds
        if (amt <= 0) return;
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
            id: newId(),
            title: `מימוש שובר: ${activeVoucherForRedeem.name}`,
            amount: amt,
            type: "expense",
            category: "קניות / שוברים",
            date: todayISO(),
            notes: redeemNotes || `מימוש מתוך שובר (${activeVoucherForRedeem.name})`,
            accountId: activeVoucherForRedeem.id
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
        const tm = effectiveTravelMap(list);
        const gross = list.reduce((sum, s) => {
          const travel = tm.has(s) ? tm.get(s) : Math.min(Number(s.travel) || 0, APP_CONFIG.travelCap);
          return sum + (((Number(s.mins) || 0) / 60) * (Number(s.rate) || 0)) + travel;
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

        {
          const [yy, mm] = salaryDepositMonth.split("-").map(Number);
          const dupTitle = `משכורת ${HE_MONTHS[mm - 1] || salaryDepositMonth} ${yy}`;
          if (transactions.some(t => t.category === "משכורת" && (t.title || t.description) === dupTitle)) {
            if (!window.confirm("כבר הופקד שכר לחודש הזה. להפקיד שוב?")) return;
          }
        }

        setAccounts(prev => prev.map(a => {
          if (a.id === salaryDepositAccountId) {
            return { ...a, balance: (Number(a.balance) || 0) + amt };
          }
          return a;
        }));

        const [y, m] = salaryDepositMonth.split("-").map(Number);
        const monthName = HE_MONTHS[m - 1] || salaryDepositMonth;
        const newTx = {
          id: newId(),
          title: `משכורת ${monthName} ${y}`,
          amount: amt,
          type: "income",
          category: "משכורת",
          date: salaryDepositDate || todayISO(),
          notes: salaryDepositNotes || `הפקדת שכר ממשמרות ל${targetAcc.name}`,
          accountId: targetAcc.id
        };
        setTransactions(prev => [newTx, ...prev]);

        setDepositSuccessMsg(`שכר בסך ${fmtMoney(amt)} הופקד בהצלחה ל${targetAcc.name}! 🎉`);
        setTimeout(() => setDepositSuccessMsg(""), 4000);
        setSalaryDepositModalOpen(false);
      }

      // Handlers for Transactions
      function openAddTransaction(type = "expense") {
        const { primaryAcc } = getOrCreatePrimaryAccount(accounts);
        setTxForm({ ...emptyTransactionForm(), type, accountId: accounts.length ? primaryAcc.id : "" });
        setTxModalOpen(true);
      }

      function saveTransaction() {
        if (!txForm.title.trim() || !txForm.amount) return;
        const payload = {
          ...txForm,
          title: txForm.title.trim(),
          amount: Number(txForm.amount) || 0
        };

        if (!txForm.id && payload.accountId && payload.amount > 0) {
          const delta = payload.type === "income" ? payload.amount : -payload.amount;
          setAccounts(prev => prev.map(a => a.id === payload.accountId ? { ...a, balance: (Number(a.balance) || 0) + delta } : a));
        } else if (!txForm.id) {
          payload.accountId = "";
        }
        if (txForm.id) {
          setTransactions(prev => prev.map(t => t.id === txForm.id ? payload : t));
        } else {
          setTransactions(prev => [{ ...payload, id: newId() }, ...prev]);
        }
        setTxModalOpen(false);
      }

      function deleteTransaction(id, index) {
        const tx = id ? transactions.find(t => t.id === id) : transactions[index];
        if (tx && tx.accountId && accounts.some(a => a.id === tx.accountId)) {
          if (!window.confirm("מחיקת התנועה תחזיר את הסכום ליתרת החשבון שבו נרשמה. להמשיך?")) return;
          const delta = tx.type === "income" ? -(Number(tx.amount) || 0) : (Number(tx.amount) || 0);
          setAccounts(prev => prev.map(a => a.id === tx.accountId ? { ...a, balance: (Number(a.balance) || 0) + delta } : a));
        }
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
                <div style={{ ...st.brandDot, background: "#1435A9" }} />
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
                background: darkMode ? "linear-gradient(135deg, #0F1E3D 0%, #172B54 100%)" : "linear-gradient(135deg, #EEF4FF 0%, #E0EDFF 100%)",
                borderColor: darkMode ? "#254179" : "#BFDBFE"
              }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 12 }}>
                  <div>
                    <div style={{ fontSize: 12.5, color: darkMode ? '#93C5FD' : '#1E40AF', fontWeight: 600 }}>שווי כספי נטו (סכום כללי)</div>
                    <div style={{ fontFamily: "'Roboto Mono', monospace", fontSize: 32, fontWeight: 800, color: netWorth >= 0 ? (darkMode ? '#FBBF24' : '#0D2C8A') : "#D9534F" }}>
                      {fmtMoney(netWorth)}
                    </div>
                  </div>
                  <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 6 }}>
                    <div style={{ background: darkMode ? 'rgba(20,53,169,0.3)' : '#FFFFFF', padding: "5px 10px", borderRadius: 12, fontSize: 11.5, fontWeight: 700, color: darkMode ? '#93C5FD' : '#1435A9' }}>
                      יתרה כוללת
                    </div>
                    <button
                      onClick={() => openDirectBalanceModal("income")}
                      style={{
                        background: "#00897B",
                        color: "#FFFFFF",
                        border: "none",
                        borderRadius: 10,
                        padding: "6px 11px",
                        fontSize: 12.5,
                        fontWeight: 700,
                        cursor: "pointer",
                        display: "inline-flex",
                        alignItems: "center",
                        gap: 5,
                        boxShadow: "0 2px 6px rgba(0,137,123,0.3)"
                      }}
                    >
                      <Plus size={15} /> הוסף כסף לסכום
                    </button>
                  </div>
                </div>

                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 8, borderTop: `1px dashed ${darkMode ? '#254179' : '#C7D8FD'}`, paddingTop: 12 }}>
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

                  <div style={{ background: darkMode ? 'rgba(245,158,11,0.15)' : '#FFFBEB', padding: "8px 10px", borderRadius: 12, border: `1px solid ${darkMode ? '#78350F' : '#FDE68A'}` }}>
                    <div style={{ fontSize: 10.5, color: darkMode ? '#FBBF24' : '#D97706', fontWeight: 600, display: "flex", alignItems: "center", gap: 3 }}>
                      <Target size={12} /> קופות חיסכון
                    </div>
                    <div style={{ fontFamily: "'Roboto Mono', monospace", fontWeight: 700, fontSize: 15, color: darkMode ? '#FBBF24' : '#D97706', marginTop: 2 }}>
                      {fmtMoney(totalSavings)}
                    </div>
                  </div>
                </div>
              </div>

              {/* Sub Navigation Tabs */}
              <div className="st-scrollrow" style={{ marginBottom: 18 }}>
                <button
                  className="st-chip"
                  style={subView === "debts" ? { background: "#1435A9", color: "#FFFFFF", borderColor: "#1435A9" } : undefined}
                  onClick={() => setSubView("debts")}
                >
                  <Users size={15} />
                  <span>חובות והלוואות ({(debts || []).filter(d => !d.isPaid).length})</span>
                </button>
                <button
                  className="st-chip"
                  style={subView === "savings" ? { background: "#1435A9", color: "#FFFFFF", borderColor: "#1435A9" } : undefined}
                  onClick={() => setSubView("savings")}
                >
                  <Target size={15} />
                  <span>קופות חיסכון ({(savingsGoals || []).length})</span>
                </button>
                <button
                  className="st-chip"
                  style={subView === "accounts" ? { background: "#1435A9", color: "#FFFFFF", borderColor: "#1435A9" } : undefined}
                  onClick={() => setSubView("accounts")}
                >
                  <CreditCard size={15} />
                  <span>חשבונות ויתרות ({(accounts || []).length})</span>
                </button>
                <button
                  className="st-chip"
                  style={subView === "transactions" ? { background: "#1435A9", color: "#FFFFFF", borderColor: "#1435A9" } : undefined}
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
                    <div style={{ fontSize: 16, fontWeight: 800, color: darkMode ? '#F8FAFC' : '#0F172A' }}>
                      חובות לאנשים והלוואות
                    </div>
                    <div style={{ display: "flex", gap: 6 }}>
                      <button 
                        className="st-primary-btn" 
                        style={{ width: "auto", padding: "8px 10px", fontSize: 13, background: darkMode ? "rgba(20,53,169,0.2)" : "#EEF4FF", color: darkMode ? "#93C5FD" : "#1435A9", border: "1px solid #1435A9" }}
                        onClick={() => setSplitBillModalOpen(true)}
                      >
                        <Scissors size={16} /> פיצול חשבון
                      </button>
                      <button 
                        className="st-primary-btn" 
                        style={{ width: "auto", padding: "8px 12px", fontSize: 13, background: "#00897B" }}
                        onClick={() => openAddDebt("they_owe_me")}
                      >
                        <Plus size={16} /> הוסף חוב
                      </button>
                    </div>
                  </div>

                  {/* Interactive Debt Overview Cards */}
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 14 }}>
                    <div 
                      onClick={() => setDebtFilter(debtFilter === "they_owe_me" ? "all" : "they_owe_me")}
                      style={{
                        background: darkMode ? (debtFilter === "they_owe_me" ? "#153D35" : "rgba(0,137,123,0.12)") : (debtFilter === "they_owe_me" ? "#DDF6F2" : "#EBF8F6"),
                        border: `2px solid ${debtFilter === "they_owe_me" ? "#00897B" : (darkMode ? "#1B4742" : "#C5EDE7")}`,
                        borderRadius: 14,
                        padding: "12px 14px",
                        cursor: "pointer",
                        transition: "all 0.15s ease",
                        boxShadow: debtFilter === "they_owe_me" ? "0 4px 12px rgba(0,137,123,0.25)" : "none"
                      }}
                    >
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 4 }}>
                        <div style={{ fontSize: 12, fontWeight: 700, color: darkMode ? "#68D3C6" : "#00796B", display: "flex", alignItems: "center", gap: 4 }}>
                          <ArrowDownLeft size={14} /> חייבים לי
                        </div>
                        {debtFilter === "they_owe_me" && (
                          <span style={{ fontSize: 10, background: "#00897B", color: "#fff", padding: "1px 6px", borderRadius: 8, fontWeight: 700 }}>
                            מסונן
                          </span>
                        )}
                      </div>
                      <div style={{ fontFamily: "'Roboto Mono', monospace", fontWeight: 800, fontSize: 20, color: darkMode ? "#68D3C6" : "#00796B" }}>
                        {fmtMoney(totalTheyOweMe)}
                      </div>
                      <div style={{ fontSize: 11, color: darkMode ? "#94A3B8" : "#6B7280", marginTop: 2 }}>
                        {(debts || []).filter(d => !d.isPaid && d.type === "they_owe_me").length} חובות פתוחים
                      </div>
                    </div>

                    <div 
                      onClick={() => setDebtFilter(debtFilter === "i_owe" ? "all" : "i_owe")}
                      style={{
                        background: darkMode ? (debtFilter === "i_owe" ? "#421E1E" : "rgba(217,83,79,0.12)") : (debtFilter === "i_owe" ? "#FFE6E6" : "#FFF0F0"),
                        border: `2px solid ${debtFilter === "i_owe" ? "#D9534F" : (darkMode ? "#5C2828" : "#FCD8D8")}`,
                        borderRadius: 14,
                        padding: "12px 14px",
                        cursor: "pointer",
                        transition: "all 0.15s ease",
                        boxShadow: debtFilter === "i_owe" ? "0 4px 12px rgba(217,83,79,0.25)" : "none"
                      }}
                    >
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 4 }}>
                        <div style={{ fontSize: 12, fontWeight: 700, color: darkMode ? "#F29B9B" : "#C93B3B", display: "flex", alignItems: "center", gap: 4 }}>
                          <ArrowUpRight size={14} /> אני חייב
                        </div>
                        {debtFilter === "i_owe" && (
                          <span style={{ fontSize: 10, background: "#D9534F", color: "#fff", padding: "1px 6px", borderRadius: 8, fontWeight: 700 }}>
                            מסונן
                          </span>
                        )}
                      </div>
                      <div style={{ fontFamily: "'Roboto Mono', monospace", fontWeight: 800, fontSize: 20, color: "#D9534F" }}>
                        {fmtMoney(totalIOwe)}
                      </div>
                      <div style={{ fontSize: 11, color: darkMode ? "#94A3B8" : "#6B7280", marginTop: 2 }}>
                        {(debts || []).filter(d => !d.isPaid && d.type === "i_owe").length} חובות פתוחים
                      </div>
                    </div>
                  </div>

                  {/* Search & Sort Controls */}
                  <div style={{ display: "flex", gap: 8, marginBottom: 12 }}>
                    <div style={{ flex: 1, position: "relative", display: "flex", alignItems: "center" }}>
                      <div style={{ position: "absolute", right: 10, pointerEvents: "none", color: darkMode ? "#94A3B8" : "#64748B", display: "flex" }}>
                        <Search size={16} />
                      </div>
                      <input
                        type="text"
                        className="st-input"
                        placeholder="חיפוש לפי שם או הערה..."
                        value={debtSearch}
                        onChange={e => setDebtSearch(e.target.value)}
                        style={{ paddingRight: 32, paddingLeft: debtSearch ? 32 : 12, fontSize: 13.5, height: 38 }}
                      />
                      {debtSearch && (
                        <button
                          onClick={() => setDebtSearch("")}
                          style={{
                            position: "absolute",
                            left: 8,
                            background: "transparent",
                            border: "none",
                            cursor: "pointer",
                            color: darkMode ? "#94A3B8" : "#64748B",
                            padding: 2,
                            display: "flex"
                          }}
                        >
                          <X size={15} />
                        </button>
                      )}
                    </div>

                    <select
                      className="st-input"
                      value={debtSort}
                      onChange={e => setDebtSort(e.target.value)}
                      style={{ width: "auto", fontSize: 12.5, height: 38, padding: "0 10px", flexShrink: 0 }}
                    >
                      <option value="default">מיון: חדש לישן</option>
                      <option value="amount_desc">סכום: מהגבוה לנמוך</option>
                      <option value="amount_asc">סכום: מהנמוך לגבוה</option>
                      <option value="dueDate">לפי תאריך יעד</option>
                    </select>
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
                        <div style={{ fontSize: 12, color: darkMode ? '#94A3B8' : '#6B7280' }}>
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
                      style={debtFilter === "they_owe_me" ? { background: "#00897B", color: "#fff", borderColor: "#00897B" } : undefined} 
                      onClick={() => setDebtFilter("they_owe_me")}
                    >
                      🟢 חייבים לי ({(debts || []).filter(d => !d.isPaid && d.type === "they_owe_me").length})
                    </button>
                    <button 
                      className="st-chip" 
                      style={debtFilter === "i_owe" ? { background: "#D9534F", color: "#fff", borderColor: "#D9534F" } : undefined} 
                      onClick={() => setDebtFilter("i_owe")}
                    >
                      🔴 אני חייב ({(debts || []).filter(d => !d.isPaid && d.type === "i_owe").length})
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
                              background: darkMode ? "#17233D" : "#FFFFFF",
                              border: `1.5px solid ${d.isPaid ? (darkMode ? '#22314E' : '#E2E8F0') : (isIOwe ? (darkMode ? '#5C2828' : '#FCD8D8') : (darkMode ? '#1B4742' : '#C5EDE7'))}`,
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
                                  background: d.isPaid ? (darkMode ? '#22314E' : '#F0ECE1') : (isIOwe ? 'rgba(217,83,79,0.15)' : 'rgba(0,137,123,0.15)'),
                                  color: d.isPaid ? (darkMode ? '#94A3B8' : '#64748B') : (isIOwe ? '#D9534F' : '#00897B'),
                                  display: "flex",
                                  alignItems: "center",
                                  justifyContent: "center"
                                }}>
                                  {isIOwe ? <ArrowUpRight size={18} /> : <ArrowDownLeft size={18} />}
                                </div>
                                <div>
                                  <div style={{ fontWeight: 800, fontSize: 16, color: darkMode ? '#F8FAFC' : '#0F172A' }}>
                                    {d.person}
                                  </div>
                                  <div style={{ fontSize: 12, color: darkMode ? '#94A3B8' : '#64748B' }}>
                                    {isIOwe ? "אני חייב לו/לה" : "חייב/ת לי"} · {d.date ? dateLabel(d.date) : ""}
                                    {d.phone ? ` · 📱 ${d.phone}` : ""}
                                  </div>
                                  {dueStatus && (
                                    <div style={{ fontSize: 11, fontWeight: 700, color: dueStatus.color, marginTop: 2 }}>
                                      {dueStatus.label}
                                    </div>
                                  )}
                                  {d.lastRemindedAt && (
                                    <div style={{ fontSize: 11, color: darkMode ? '#6B7280' : '#64748B', marginTop: 2 }}>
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
                                  color: d.isPaid ? (darkMode ? '#94A3B8' : '#64748B') : (isIOwe ? '#D9534F' : '#00897B')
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
                                background: darkMode ? "#0F172A" : "#F1F5F9",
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

                            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 4, paddingTop: 8, borderTop: `1px solid ${darkMode ? '#22314E' : '#F0ECE1'}` }}>
                              <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                                {!d.isPaid && (
                                  <button
                                    onClick={() => openPartialDebtPayment(d)}
                                    style={{
                                      background: darkMode ? "#1E2F39" : "#EAF4F8",
                                      color: "#1435A9",
                                      border: `1px solid ${darkMode ? "#2A4B5C" : "#B8DCE8"}`,
                                      borderRadius: 8,
                                      padding: "6px 9px",
                                      fontSize: 12,
                                      fontWeight: 700,
                                      cursor: "pointer",
                                      display: "flex",
                                      alignItems: "center",
                                      gap: 4
                                    }}
                                    title="החזר חלק מהסכום"
                                  >
                                    <Coins size={14} />
                                    <span>החזר חלקי</span>
                                  </button>
                                )}

                                <button
                                  onClick={() => toggleDebtPaid(d.id)}
                                  style={{
                                    background: d.isPaid ? (darkMode ? "#22314E" : "#E2E8F0") : (darkMode ? "#1B4742" : "#E6F6F4"),
                                    color: d.isPaid ? (darkMode ? "#F8FAFC" : "#0F172A") : "#00897B",
                                    border: "none",
                                    borderRadius: 8,
                                    padding: "6px 9px",
                                    fontSize: 12,
                                    fontWeight: 700,
                                    cursor: "pointer",
                                    display: "flex",
                                    alignItems: "center",
                                    gap: 4
                                  }}
                                >
                                  <CheckCircle2 size={14} />
                                  {d.isPaid ? "פתח מחדש" : "שולם מלא"}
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
                                      padding: "6px 9px",
                                      fontSize: 12,
                                      fontWeight: 700,
                                      cursor: "pointer",
                                      display: "flex",
                                      alignItems: "center",
                                      gap: 4
                                    }}
                                    title="שלח תזכורת בוואטסאפ"
                                  >
                                    <WhatsAppIcon size={14} />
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
                      <div style={{ fontSize: 16, fontWeight: 800, color: darkMode ? '#F8FAFC' : '#0F172A' }}>
                        קופות חיסכון ויעדים
                      </div>
                      <div style={{ fontSize: 12, color: darkMode ? '#94A3B8' : '#64748B' }}>
                        מעקב יעדים אישיים, הפקדות וחיסכון עתידי
                      </div>
                    </div>
                    <button 
                      className="st-primary-btn" 
                      style={{ width: "auto", padding: "8px 14px", fontSize: 13, background: "#D97706" }}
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
                        const goalColor = g.color || "#D97706";

                        return (
                          <div 
                            key={g.id || index}
                            style={{
                              background: darkMode ? "#17233D" : "#FFFFFF",
                              border: `2px solid ${isCompleted ? '#00897B' : (darkMode ? '#334155' : '#E2E8F0')}`,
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
                                  <div style={{ fontWeight: 800, fontSize: 17, color: darkMode ? '#F8FAFC' : '#0F172A' }}>
                                    {g.name}
                                  </div>
                                  <div style={{ fontSize: 12, color: darkMode ? '#94A3B8' : '#64748B' }}>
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
                                <span style={{ color: darkMode ? '#94A3B8' : '#6B7280' }}>
                                  נצבר: <b style={{ fontFamily: "'Roboto Mono', monospace", color: darkMode ? '#F8FAFC' : '#0F172A' }}>{fmtMoney(current)}</b>
                                </span>
                                <span style={{ color: darkMode ? '#94A3B8' : '#6B7280' }}>
                                  יעד: <b style={{ fontFamily: "'Roboto Mono', monospace", color: goalColor }}>{fmtMoney(target)}</b>
                                </span>
                              </div>

                              <div style={{
                                height: 10,
                                width: "100%",
                                background: darkMode ? "#22314E" : "#EBE7DD",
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
                                <div style={{ fontSize: 11.5, color: darkMode ? '#94A3B8' : '#64748B', marginTop: 4, textAlign: "left" }}>
                                  נשאר לחסוך: <b style={{ color: darkMode ? '#F8FAFC' : '#0F172A' }}>{fmtMoney(remaining)}</b>
                                </div>
                              )}
                            </div>

                            {g.notes && (
                              <div style={{
                                background: darkMode ? "#0F172A" : "#F1F5F9",
                                padding: "6px 10px",
                                borderRadius: 8,
                                fontSize: 12,
                                color: darkMode ? '#A5A9B2' : '#6B7280'
                              }}>
                                💡 {g.notes}
                              </div>
                            )}

                            {/* Goal Action Buttons */}
                            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", paddingTop: 8, borderTop: `1px solid ${darkMode ? '#22314E' : '#F0ECE1'}` }}>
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
                                    background: darkMode ? "#22314E" : "#EBE7DD",
                                    color: darkMode ? "#F8FAFC" : "#0F172A",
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
                    <div style={{ fontSize: 16, fontWeight: 800, color: darkMode ? '#F8FAFC' : '#0F172A' }}>
                      חשבונות, ארנקים ושוברים
                    </div>
                    <div style={{ display: "flex", gap: 6 }}>
                      <button 
                        className="st-primary-btn" 
                        style={{ width: "auto", padding: "8px 12px", fontSize: 12.5, background: "#D97706" }}
                        onClick={openSalaryDepositModal}
                        title="העבר שכר חודשי מחושב מהמשמרות ישירות לחשבון"
                      >
                        <Briefcase size={14} /> הפקדת שכר
                      </button>
                      <button 
                        className="st-primary-btn" 
                        style={{ width: "auto", padding: "8px 12px", fontSize: 12.5, background: "#1435A9" }}
                        onClick={openAddAccount}
                      >
                        <Plus size={14} /> הוסף חשבון
                      </button>
                      <button className="st-chip" style={{ background: "#1435A9", color: "#fff", border: "none" }} onClick={() => openQuickDeposit("")}>
                        <Coins size={14} />הוסף / הפחת כסף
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
                            background: darkMode ? "#17233D" : "#FFFFFF",
                            border: `1.5px solid ${isVoucher ? (darkMode ? '#5C4422' : '#F4D9B0') : (darkMode ? '#334155' : '#E2E8F0')}`,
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
                                color: isVoucher ? "#D97706" : "#1435A9", 
                                display: "flex", 
                                alignItems: "center", 
                                justifyContent: "center" 
                              }}>
                                {a.type === "bank" ? <Briefcase size={20} /> : a.type === "cash" ? <Coins size={20} /> : isVoucher ? <Gift size={20} /> : <PiggyBank size={20} />}
                              </div>
                              <div>
                                <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                                  <span style={{ fontWeight: 700, fontSize: 15, color: darkMode ? '#F8FAFC' : '#0F172A' }}>{a.name}</span>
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
                                {a.notes && <div style={{ fontSize: 12, color: darkMode ? '#94A3B8' : '#64748B', marginTop: 1 }}>{a.notes}</div>}
                              </div>
                            </div>

                            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                              <div style={{ textAlign: "left" }}>
                                <div style={{ fontFamily: "'Roboto Mono', monospace", fontWeight: 700, fontSize: 17, color: isVoucher ? "#D97706" : "#1435A9" }}>
                                  {fmtMoney(a.balance)}
                                </div>
                                {isVoucher && (
                                  <div style={{ fontSize: 10.5, color: darkMode ? '#94A3B8' : '#64748B' }}>
                                    שובר
                                  </div>
                                )}
                              </div>
                              {isVoucher && Number(a.balance) > 0 && (
                                <button 
                                  className="st-chip" 
                                  style={{ padding: "5px 9px", fontSize: 12, background: darkMode ? "#3D3220" : "#FFF6E4", color: "#D97706", borderColor: "#D97706", gap: 4 }}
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
                            <div style={{ marginTop: 4, paddingTop: 6, borderTop: `1px dashed ${darkMode ? '#334155' : '#E2E8F0'}` }}>
                              <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11, color: darkMode ? '#94A3B8' : '#888', marginBottom: 3 }}>
                                <span>נוצלו {fmtMoney(usedAmt)} מתוך {fmtMoney(a.originalAmount)}</span>
                                <span>{usedPct}% נוצל</span>
                              </div>
                              <div style={{ height: 5, background: darkMode ? '#22314E' : '#E2E8F0', borderRadius: 3, overflow: 'hidden' }}>
                                <div style={{ height: '100%', width: `${usedPct}%`, background: '#D97706', borderRadius: 3 }} />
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
                    <div style={{ fontSize: 16, fontWeight: 800, color: darkMode ? '#F8FAFC' : '#0F172A' }}>
                      תנועות
                    </div>
                    <div style={{ display: "flex", gap: 6 }}>
                      <button 
                        className="st-primary-btn" 
                        style={{ width: "auto", padding: "8px 12px", fontSize: 12, background: "#D97706" }}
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
                              background: darkMode ? "#17233D" : "#FFFFFF",
                              border: `1px solid ${darkMode ? '#334155' : '#E2E8F0'}`,
                              borderRadius: 14,
                              padding: "12px 14px",
                              display: "flex",
                              justifyContent: "space-between",
                              alignItems: "center"
                            }}
                          >
                            <div>
                              <div style={{ fontWeight: 700, fontSize: 14.5, color: darkMode ? '#F8FAFC' : '#0F172A' }}>{t.title || t.description}</div>
                              <div style={{ fontSize: 12, color: darkMode ? '#94A3B8' : '#64748B' }}>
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
                style={{ color: "#D97706", fontWeight: 700 }}
                onClick={() => onBackToHome("salaries")}
              >
                <Briefcase size={20} />
                <span>מעבר לניהול משכורות</span>
              </button>
              <button 
                className="st-tab" 
                style={{ color: darkMode ? '#94A3B8' : '#64748B' }}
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

                  <button className="st-primary-btn" style={{ background: "#D97706" }} onClick={submitSplitBill}>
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
                    <div style={{ fontWeight: 800, fontSize: 15, color: darkMode ? '#F8FAFC' : '#0F172A' }}>
                      {activeDebtForReminder.person} · {fmtMoney(activeDebtForReminder.amount)}
                    </div>
                    <div style={{ fontSize: 12, color: darkMode ? '#94A3B8' : '#6B7280', marginTop: 4 }}>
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
                            background: reminderTemplate === opt.id ? (darkMode ? "#1B4D32" : "#D4F5E0") : (darkMode ? "#17233D" : "#FFFFFF"),
                            border: `2px solid ${reminderTemplate === opt.id ? "#25D366" : (darkMode ? '#334155' : '#E2E8F0')}`,
                            borderRadius: 12,
                            padding: "10px 12px",
                            cursor: "pointer",
                            color: darkMode ? '#F8FAFC' : '#0F172A'
                          }}
                        >
                          <div style={{ fontWeight: 800, fontSize: 14 }}>{opt.label}</div>
                          <div style={{ fontSize: 12, color: darkMode ? '#94A3B8' : '#64748B', marginTop: 2 }}>{opt.desc}</div>
                        </button>
                      ))}
                    </div>
                  </div>

                  <div style={st.sheetField}>
                    <label style={st.fieldLabel}>תצוגה מקדימה</label>
                    <div style={{
                      background: darkMode ? "#0F172A" : "#F1F5F9",
                      border: `1px solid ${darkMode ? '#22314E' : '#E2E8F0'}`,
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

            {/* MODAL: ADD / EDIT DEBT (Simplified & Fast) */}
            {debtModalOpen && (
              <>
                <div className="st-sheet-backdrop" onClick={() => setDebtModalOpen(false)} />
                <div className="st-sheet">
                  <div style={st.sheetHandle} />
                  <div style={st.sheetHeader}>
                    <div style={st.sheetTitle}>{debtForm.id ? "עריכת חוב" : "הוספת חוב חדש"}</div>
                    <button className="st-icon-btn" onClick={() => setDebtModalOpen(false)}><X size={17} /></button>
                  </div>

                  {/* Direction Selector */}
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 14 }}>
                    <button
                      type="button"
                      onClick={() => setDebtForm({ ...debtForm, type: "they_owe_me" })}
                      style={{
                        padding: "12px 10px",
                        borderRadius: 12,
                        border: `2px solid ${debtForm.type === "they_owe_me" ? "#00897B" : (darkMode ? '#334155' : '#E2E8F0')}`,
                        background: debtForm.type === "they_owe_me" ? (darkMode ? "#1B4742" : "#EBF8F6") : "transparent",
                        color: debtForm.type === "they_owe_me" ? "#00897B" : (darkMode ? '#F8FAFC' : '#0F172A'),
                        fontWeight: 800,
                        fontSize: 14,
                        cursor: "pointer",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        gap: 6
                      }}
                    >
                      <ArrowDownLeft size={18} /> הוא/היא חייב/ת לי
                    </button>
                    <button
                      type="button"
                      onClick={() => setDebtForm({ ...debtForm, type: "i_owe" })}
                      style={{
                        padding: "12px 10px",
                        borderRadius: 12,
                        border: `2px solid ${debtForm.type === "i_owe" ? "#D9534F" : (darkMode ? '#334155' : '#E2E8F0')}`,
                        background: debtForm.type === "i_owe" ? (darkMode ? "#4A2A2A" : "#FFF0F0") : "transparent",
                        color: debtForm.type === "i_owe" ? "#D9534F" : (darkMode ? '#F8FAFC' : '#0F172A'),
                        fontWeight: 800,
                        fontSize: 14,
                        cursor: "pointer",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        gap: 6
                      }}
                    >
                      <ArrowUpRight size={18} /> אני חייב לו/לה
                    </button>
                  </div>

                  {/* Person Name & Amount */}
                  <div style={{ display: "flex", gap: 10, marginBottom: 12 }}>
                    <div style={{ flex: 1.3 }}>
                      <label style={st.fieldLabel}>שם האדם / הגוף *</label>
                      <input 
                        type="text" 
                        className="st-input" 
                        placeholder="לדוגמה: דני, עומר..." 
                        value={debtForm.person} 
                        onChange={(e) => setDebtForm({ ...debtForm, person: e.target.value })} 
                        autoFocus
                      />
                    </div>
                    <div style={{ flex: 1 }}>
                      <label style={st.fieldLabel}>סכום (₪) *</label>
                      <input 
                        type="number" 
                        inputMode="decimal" 
                        className="st-input" 
                        placeholder="0" 
                        value={debtForm.amount} 
                        onChange={(e) => setDebtForm({ ...debtForm, amount: e.target.value })} 
                      />
                    </div>
                  </div>

                  {/* Phone & Due Date */}
                  <div style={{ display: "flex", gap: 10, marginBottom: 12 }}>
                    <div style={{ flex: 1 }}>
                      <label style={st.fieldLabel}>טלפון לוואטסאפ (אופציונלי)</label>
                      <input 
                        type="tel" 
                        className="st-input" 
                        placeholder="050-1234567" 
                        value={debtForm.phone || ""} 
                        onChange={(e) => setDebtForm({ ...debtForm, phone: e.target.value })} 
                      />
                    </div>
                    <div style={{ flex: 1 }}>
                      <label style={st.fieldLabel}>תאריך יעד (אופציונלי)</label>
                      <input 
                        type="date" 
                        className="st-input" 
                        value={debtForm.dueDate || ""} 
                        onChange={(e) => setDebtForm({ ...debtForm, dueDate: e.target.value })} 
                      />
                    </div>
                  </div>

                  {/* Notes */}
                  <div style={{ marginBottom: 16 }}>
                    <label style={st.fieldLabel}>הערה / סיבה (אופציונלי)</label>
                    <input 
                      type="text"
                      className="st-input" 
                      placeholder="על מה החוב? (מסעדה, הלוואה, קניות...)"
                      value={debtForm.notes || ""} 
                      onChange={(e) => setDebtForm({ ...debtForm, notes: e.target.value })}
                    />
                  </div>

                  <button 
                    className="st-primary-btn" 
                    style={{ background: debtForm.type === "they_owe_me" ? "#00897B" : "#D9534F" }} 
                    onClick={saveDebt}
                  >
                    <Check size={18} /> {debtForm.id ? "שמור שינויים" : "הוסף חוב"}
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
                            border: `2px solid ${savingsForm.icon === ic ? '#D97706' : (darkMode ? '#334155' : '#E2E8F0')}`,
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
                            boxShadow: savingsForm.color === col ? "0 0 0 2px #D97706" : "none",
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

                  <button className="st-primary-btn" style={{ background: "#D97706" }} onClick={saveSavingsGoal}>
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
                        border: `2px solid ${depositType === "deposit" ? "#00897B" : (darkMode ? '#334155' : '#E2E8F0')}`,
                        background: depositType === "deposit" ? (darkMode ? "#1B4742" : "#EBF8F6") : "transparent",
                        color: depositType === "deposit" ? "#00897B" : (darkMode ? '#F8FAFC' : '#0F172A'),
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
                        border: `2px solid ${depositType === "withdraw" ? "#D9534F" : (darkMode ? '#334155' : '#E2E8F0')}`,
                        background: depositType === "withdraw" ? (darkMode ? "#4A2A2A" : "#FFF0F0") : "transparent",
                        color: depositType === "withdraw" ? "#D9534F" : (darkMode ? '#F8FAFC' : '#0F172A'),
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

                  <div style={st.sheetField}>
                    <label style={st.fieldLabel}>{depositType === "deposit" ? "להפקיד מהחשבון" : "להחזיר לחשבון"}</label>
                    <select className="st-input" value={depositAccountId} onChange={(e) => setDepositAccountId(e.target.value)}>
                      <option value="">ללא חשבון — כסף חיצוני (משנה את השווי הנקי)</option>
                      {(accounts || []).filter(a => a.type !== "voucher").map(a => <option key={a.id} value={a.id}>{a.name} ({fmtMoney(Number(a.balance) || 0)})</option>)}
                    </select>
                  </div>

                  <div style={{
                    background: darkMode ? "#0F172A" : "#F1F5F9",
                    padding: "12px",
                    borderRadius: 12,
                    marginBottom: 16,
                    fontSize: 13
                  }}>
                    <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 4 }}>
                      <span style={{ color: darkMode ? '#94A3B8' : '#6B7280' }}>יתרה נוכחית:</span>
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
                        <TrendingUp size={16} color="#1435A9" />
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
                            <span style={{ fontSize: 11, fontWeight: 500, color: darkMode ? "#94A3B8" : "#717988", marginRight: 4 }}>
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
                        <Gift size={16} color="#D97706" />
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

                  <button className="st-primary-btn" style={{ background: "#1435A9" }} onClick={saveAccount}>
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
                    background: darkMode ? "#0F172A" : "#F1F5F9",
                    padding: "12px",
                    borderRadius: 12,
                    marginBottom: 14,
                    fontSize: 13
                  }}>
                    <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 4 }}>
                      <span style={{ color: darkMode ? '#94A3B8' : '#6B7280' }}>יתרת שובר נוכחית:</span>
                      <b>{fmtMoney(activeVoucherForRedeem.balance)}</b>
                    </div>
                    {redeemAmount && Number(redeemAmount) > 0 && (
                      <div style={{ display: "flex", justifyContent: "space-between", color: "#D97706", fontWeight: 700 }}>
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
                    <div style={{ fontSize: 13, color: darkMode ? '#F8FAFC' : '#0F172A', fontWeight: 600 }}>
                      רשום תנועה בהיסטוריית תנועות
                    </div>
                    <div className={`st-toggle ${redeemLogTx ? 'st-toggle-on' : ''}`} onClick={() => setRedeemLogTx(!redeemLogTx)} />
                  </div>

                  <button 
                    className="st-primary-btn" 
                    style={{ background: "#D97706" }} 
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

                  <div style={st.sheetField}>
                    <label style={st.fieldLabel}>חשבון (היתרה תתעדכן)</label>
                    <select className="st-input" value={txForm.accountId || ""} onChange={(e) => setTxForm({ ...txForm, accountId: e.target.value })}>
                      <option value="">ללא חשבון — רישום בלבד</option>
                      {(accounts || []).map(a => <option key={a.id} value={a.id}>{a.name} ({fmtMoney(Number(a.balance) || 0)})</option>)}
                    </select>
                  </div>

                  <button className="st-primary-btn" style={{ background: txForm.type === "income" ? "#00897B" : "#D9534F" }} onClick={saveTransaction}>
                    <Plus size={17} /> שמור תנועה
                  </button>
                </div>
              </>
            )}

            {/* MODAL: DEBT PAYMENT */}
            {debtPaymentModalOpen && debtPaymentTarget && (
              <>
                <div className="st-sheet-backdrop" onClick={() => setDebtPaymentModalOpen(false)} />
                <div className="st-sheet">
                  <div style={{ width: 36, height: 4, background: darkMode ? '#334155' : '#CBD5E1', borderRadius: 2, margin: '0 auto 16px' }} />
                  <h3 style={{ margin: '0 0 6px', fontSize: 17, color: darkMode ? '#F8FAFC' : '#0F172A' }}>
                    {debtPaymentTarget.type === "they_owe_me" ? "💰 לאיזה חשבון הגיע הכסף?" : "💸 מאיזה חשבון שילמת?"}
                  </h3>
                  <p style={{ margin: '0 0 16px', fontSize: 14, color: darkMode ? '#94A3B8' : '#6B7280' }}>
                    {debtPaymentTarget.type === "they_owe_me" ? `${debtPaymentTarget.person} מחזיר/ה` : `תשלום ל${debtPaymentTarget.person}`} — {fmtMoney(Number(debtPaymentTarget.amount) || 0)}
                  </p>
                  <select
                    className="st-input"
                    value={debtPaymentAccountId}
                    onChange={e => setDebtPaymentAccountId(e.target.value)}
                    style={{ marginBottom: 12 }}
                  >
                    <option value="">ללא הפקדה — רק סימון</option>
                    {(accounts || []).filter(a => a.type !== "voucher").map(a => (
                      <option key={a.id} value={a.id}>{a.name} ({fmtMoney(Number(a.balance) || 0)})</option>
                    ))}
                  </select>
                  <button className="st-primary-btn" onClick={confirmDebtPayment}>
                    <Check size={18} />אישור
                  </button>
                  <button className="st-ghost-btn" style={{ color: darkMode ? '#94A3B8' : '#6B7280', borderColor: darkMode ? '#334155' : '#E2E8F0' }} onClick={() => setDebtPaymentModalOpen(false)}>
                    ביטול
                  </button>
                </div>
              </>
            )}

            {/* MODAL: QUICK DEPOSIT */}
            {quickDepositModalOpen && (
              <>
                <div className="st-sheet-backdrop" onClick={() => setQuickDepositModalOpen(false)} />
                <div className="st-sheet">
                  <div style={{ width: 36, height: 4, background: darkMode ? '#334155' : '#CBD5E1', borderRadius: 2, margin: '0 auto 16px' }} />
                  <h3 style={{ margin: '0 0 16px', fontSize: 17, color: darkMode ? '#F8FAFC' : '#0F172A' }}>💰 הוסף / הפחת כסף מחשבון</h3>
                  
                  <div style={{ display: 'flex', gap: 8, marginBottom: 12 }}>
                    <button
                      className="st-chip"
                      style={quickDepositForm.type === 'income' ? { background: '#D97706', color: '#fff', border: 'none' } : {}}
                      onClick={() => setQuickDepositForm(f => ({ ...f, type: 'income' }))}
                    >הכנסה (+)</button>
                    <button
                      className="st-chip"
                      style={quickDepositForm.type === 'expense' ? { background: '#D9534F', color: '#fff', border: 'none' } : {}}
                      onClick={() => setQuickDepositForm(f => ({ ...f, type: 'expense' }))}
                    >הוצאה (−)</button>
                  </div>

                  <select
                    className="st-input"
                    value={quickDepositForm.accountId}
                    onChange={e => setQuickDepositForm(f => ({ ...f, accountId: e.target.value }))}
                    style={{ marginBottom: 10 }}
                  >
                    <option value="">בחר חשבון...</option>
                    {(accounts || []).filter(a => a.type !== "voucher").map(a => (
                      <option key={a.id} value={a.id}>{a.name} ({fmtMoney(Number(a.balance) || 0)})</option>
                    ))}
                  </select>

                  <input
                    className="st-input"
                    type="number"
                    inputMode="decimal"
                    placeholder="סכום (₪)"
                    value={quickDepositForm.amount}
                    onChange={e => setQuickDepositForm(f => ({ ...f, amount: e.target.value }))}
                    style={{ marginBottom: 10 }}
                  />

                  <input
                    className="st-input"
                    type="text"
                    placeholder="תיאור (אופציונלי)"
                    value={quickDepositForm.note}
                    onChange={e => setQuickDepositForm(f => ({ ...f, note: e.target.value }))}
                    style={{ marginBottom: 14 }}
                  />

                  <button className="st-primary-btn" onClick={submitQuickDeposit}>
                    <Check size={18} />אישור
                  </button>
                  <button className="st-ghost-btn" style={{ color: darkMode ? '#94A3B8' : '#6B7280', borderColor: darkMode ? '#334155' : '#E2E8F0' }} onClick={() => setQuickDepositModalOpen(false)}>
                    ביטול
                  </button>
                </div>
              </>
            )}

            {/* MODAL: PARTIAL DEBT PAYMENT */}
            {partialDebtModalOpen && partialDebtTarget && (
              <>
                <div className="st-sheet-backdrop" onClick={() => setPartialDebtModalOpen(false)} />
                <div className="st-sheet">
                  <div style={{ width: 36, height: 4, background: darkMode ? '#334155' : '#CBD5E1', borderRadius: 2, margin: '0 auto 16px' }} />
                  <h3 style={{ margin: '0 0 6px', fontSize: 17, color: darkMode ? '#F8FAFC' : '#0F172A' }}>
                    {partialDebtTarget.type === "they_owe_me" ? "💸 החזר חלקי מחוב" : "💸 תשלום חלקי של חוב"}
                  </h3>
                  <p style={{ margin: '0 0 14px', fontSize: 14, color: darkMode ? '#94A3B8' : '#6B7280' }}>
                    {partialDebtTarget.type === "they_owe_me" ? `${partialDebtTarget.person} חייב/ת לך` : `אתה חייב ל${partialDebtTarget.person}`} — <b>{fmtMoney(Number(partialDebtTarget.amount) || 0)}</b>
                  </p>

                  <label style={{ fontSize: 12, fontWeight: 700, color: darkMode ? '#C4C7CF' : '#5A6270', display: 'block', marginBottom: 4 }}>
                    כמה {partialDebtTarget.type === "they_owe_me" ? "הוחזר לך בפועל" : "שילמת בפועל"}? (₪)
                  </label>
                  <input
                    className="st-input"
                    type="number"
                    inputMode="decimal"
                    placeholder="סכום שהוחזר..."
                    value={partialDebtAmount}
                    onChange={e => setPartialDebtAmount(e.target.value)}
                    style={{ marginBottom: 12 }}
                  />

                  {Number(partialDebtAmount) > 0 && (
                    <div style={{
                      background: darkMode ? '#1E2F39' : '#EAF4F8',
                      padding: '8px 12px',
                      borderRadius: 10,
                      marginBottom: 12,
                      fontSize: 12.5,
                      color: darkMode ? '#8EBDD0' : '#2C6277'
                    }}>
                      יתרת החוב שתישאר: <b>{fmtMoney(Math.max(0, (Number(partialDebtTarget.amount) || 0) - (Number(partialDebtAmount) || 0)))}</b>
                      {Number(partialDebtAmount) >= (Number(partialDebtTarget.amount) || 0) && (
                        <span> (✓ החוב ייסגר במלואו ויסומן כשולם)</span>
                      )}
                    </div>
                  )}

                  <label style={{ fontSize: 12, fontWeight: 700, color: darkMode ? '#C4C7CF' : '#5A6270', display: 'block', marginBottom: 4 }}>
                    {partialDebtTarget.type === "they_owe_me" ? "לאיזה חשבון להפקיד את הכסף?" : "מאיזה חשבון שולם?"}
                  </label>
                  <select
                    className="st-input"
                    value={partialDebtAccountId}
                    onChange={e => setPartialDebtAccountId(e.target.value)}
                    style={{ marginBottom: 14 }}
                  >
                    <option value="">הסכום הכללי (חשבון ראשי ברירת מחדל)</option>
                    {(accounts || []).filter(a => a.type !== "voucher").map(a => (
                      <option key={a.id} value={a.id}>{a.name} ({fmtMoney(Number(a.balance) || 0)})</option>
                    ))}
                  </select>

                  <button className="st-primary-btn" style={{ background: "#1435A9" }} onClick={confirmPartialDebtPayment}>
                    <Check size={18} /> אישור החזר
                  </button>
                  <button className="st-ghost-btn" style={{ color: darkMode ? '#94A3B8' : '#6B7280', borderColor: darkMode ? '#334155' : '#E2E8F0' }} onClick={() => setPartialDebtModalOpen(false)}>
                    ביטול
                  </button>
                </div>
              </>
            )}

            {/* MODAL: DIRECT BALANCE (הוספה/הפחתה ישירה מהסכום הכללי) */}
            {directBalanceModalOpen && (
              <>
                <div className="st-sheet-backdrop" onClick={() => setDirectBalanceModalOpen(false)} />
                <div className="st-sheet">
                  <div style={{ width: 36, height: 4, background: darkMode ? '#334155' : '#CBD5E1', borderRadius: 2, margin: '0 auto 16px' }} />
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
                    <h3 style={{ margin: 0, fontSize: 17, color: darkMode ? '#F8FAFC' : '#0F172A' }}>
                      💰 {directBalanceType === "income" ? "הוספת כסף לסכום הכללי" : "הפחתת כסף מהסכום הכללי"}
                    </h3>
                    <button className="st-icon-btn" onClick={() => setDirectBalanceModalOpen(false)}><X size={17} /></button>
                  </div>

                  <p style={{ margin: '0 0 14px', fontSize: 13, color: darkMode ? '#94A3B8' : '#6B7280' }}>
                    הסכום יתווסף ישירות ליתרה הכללית שלך, בלי צורך לפתוח חשבונות חדשים או להגדיר הגדרות נוספות.
                  </p>

                  <div style={{ display: 'flex', gap: 8, marginBottom: 14 }}>
                    <button
                      type="button"
                      className="st-chip"
                      style={directBalanceType === 'income' ? { background: '#00897B', color: '#fff', border: 'none', fontWeight: 800 } : {}}
                      onClick={() => setDirectBalanceType('income')}
                    >
                      🟢 הוסף לסכום (+)
                    </button>
                    <button
                      type="button"
                      className="st-chip"
                      style={directBalanceType === 'expense' ? { background: '#D9534F', color: '#fff', border: 'none', fontWeight: 800 } : {}}
                      onClick={() => setDirectBalanceType('expense')}
                    >
                      🔴 הפחת מהסכום (−)
                    </button>
                  </div>

                  <label style={{ fontSize: 12, fontWeight: 700, color: darkMode ? '#C4C7CF' : '#5A6270', display: 'block', marginBottom: 4 }}>
                    כמה כסף {directBalanceType === 'income' ? 'להוסיף' : 'להפחית'}? (₪) *
                  </label>
                  <input
                    className="st-input"
                    type="number"
                    inputMode="decimal"
                    placeholder="0"
                    value={directBalanceAmount}
                    onChange={e => setDirectBalanceAmount(e.target.value)}
                    style={{ marginBottom: 12, fontSize: 18, fontWeight: 700, padding: '12px' }}
                    autoFocus
                  />

                  <label style={{ fontSize: 12, fontWeight: 700, color: darkMode ? '#C4C7CF' : '#5A6270', display: 'block', marginBottom: 4 }}>
                    הערה / תיאור (אופציונלי)
                  </label>
                  <input
                    className="st-input"
                    type="text"
                    placeholder={directBalanceType === 'income' ? "לדוגמה: מתנה, כסף מזומן, בונוס..." : "לדוגמה: משיכה, הוצאה חד פעמית..."}
                    value={directBalanceNote}
                    onChange={e => setDirectBalanceNote(e.target.value)}
                    style={{ marginBottom: 16 }}
                  />

                  <button 
                    className="st-primary-btn" 
                    style={{ background: directBalanceType === "income" ? "#00897B" : "#D9534F" }} 
                    onClick={submitDirectBalance}
                  >
                    <Check size={18} /> {directBalanceType === "income" ? "אשר והוסף לסכום הכללי" : "אשר והפחת מהסכום הכללי"}
                  </button>
                  <button className="st-ghost-btn" style={{ color: darkMode ? '#94A3B8' : '#6B7280', borderColor: darkMode ? '#334155' : '#E2E8F0' }} onClick={() => setDirectBalanceModalOpen(false)}>
                    ביטול
                  </button>
                </div>
              </>
            )}

          </div>
        </div>
      );
    }