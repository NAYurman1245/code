const HE_MONTHS = ["ינואר","פברואר","מרץ","אפריל","מאי","יוני","יולי","אוגוסט","ספטמבר","אוקטובר","נובמבר","דצמבר"];
const HE_MONTHS_SHORT = ["ינו","פבר","מרץ","אפר","מאי","יונ","יול","אוג","ספט","אוק","נוב","דצמ"];
const HE_DAYS = ["א","ב","ג","ד","ה","ו","ש"];
const JOB_COLORS = ["#E8952E", "#4C7A92", "#8A6D3B", "#7B8B4E", "#B0577D", "#5C6BC0", "#00897B"];
const GOAL_ICONS = ["🎯", "✈️", "🚗", "🏠", "💻", "🛡️", "🎁", "🎓", "💰", "💍", "🏖️", "🎮", "🛵", "⛺"];
const GOAL_COLORS = ["#E8952E", "#4C7A92", "#00897B", "#B0577D", "#5C6BC0", "#D9534F"];

function pad(n) { return String(n).padStart(2, "0"); }

function timeToMinutes(t) {
      if (!t) return 0;
      const [h, m] = t.split(":").map(Number);
      return h * 60 + m;
    }

function shiftMinutes(start, end, breakMin) {
      let s = timeToMinutes(start);
      let e = timeToMinutes(end);
      if (e <= s) e += 24 * 60;
      return Math.max(0, e - s - (Number(breakMin) || 0));
    }

function fmtHours(mins) {
      const h = Math.floor(mins / 60);
      const m = mins % 60;
      return `${h}:${pad(m)}`;
    }

function fmtMoney(n) {
      const value = Number(n || 0);
      return "₪" + value.toLocaleString("he-IL", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
      });
    }

function todayISO() {
      const d = new Date();
      return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
    }

function resolveDebtAmountInput(rawValue, currentAmount = 0) {
      if (rawValue === undefined || rawValue === null || rawValue === "") return 0;
      const value = String(rawValue).trim();
      if (!value) return 0;

      const signed = value.match(/^([+-])\s*(\d+(?:\.\d+)?)$/);
      if (signed) {
        const delta = Number(signed[2]) || 0;
        const total = Number(currentAmount) || 0;
        return Math.max(0, total + (signed[1] === "+" ? delta : -delta));
      }

      const numeric = Number(value.replace(/\s+/g, ""));
      return Number.isFinite(numeric) ? Math.max(0, numeric) : 0;
    }

function dateLabel(iso) {
      if (!iso) return "";
      const d = new Date(iso + "T00:00:00");
      return `יום ${HE_DAYS[d.getDay()]}, ${d.getDate()} ב${HE_MONTHS[d.getMonth()]}`;
    }

function getExpiryStatus(expiryDate) {
      if (!expiryDate) return null;
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const exp = new Date(expiryDate + "T00:00:00");
      const diffDays = Math.ceil((exp - today) / (1000 * 60 * 60 * 24));
      if (diffDays < 0) {
        return { status: "expired", label: "⛔ פג תוקף", color: "#D9534F", days: diffDays };
      } else if (diffDays === 0) {
        return { status: "today", label: "⚠️ פג היום!", color: "#D9534F", days: 0 };
      } else if (diffDays <= 30) {
        return { status: "expiring_soon", label: `⚠️ פג בעוד ${diffDays} ימים`, color: "#E8952E", days: diffDays };
      } else {
        return { status: "valid", label: `בתוקף (${expiryDate.split('-').reverse().join('/')})`, color: "#00897B", days: diffDays };
      }
    }

function getMonthGrid(ym) {
      const [y, m] = ym.split("-").map(Number);
      const firstDay = new Date(y, m - 1, 1);
      const daysInMonth = new Date(y, m, 0).getDate();
      const leading = firstDay.getDay();
      const cells = [];
      for (let i = 0; i < leading; i++) cells.push(null);
      for (let d = 1; d <= daysInMonth; d++) cells.push(`${y}-${pad(m)}-${pad(d)}`);
      while (cells.length % 7 !== 0) cells.push(null);
      return cells;
    }

function lastNMonths(n) {
      const arr = [];
      const now = new Date();
      for (let i = n - 1; i >= 0; i--) {
        const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
        arr.push(`${d.getFullYear()}-${pad(d.getMonth() + 1)}`);
      }
      return arr;
    }

function shortMonthLabel(ym) {
      const [, m] = ym.split("-").map(Number);
      return HE_MONTHS_SHORT[m - 1];
    }

    // Storage Keys
const STORAGE_KEY = "shift-tracker:entries";
const JOBS_KEY = "shift-tracker:jobs";
const GOAL_KEY = "shift-tracker:goal";
const TAX_KEY = "shift-tracker:taxPercent";
const LEGACY_RATE_KEY = "shift-tracker:defaultRate";
const LEGACY_TRAVEL_KEY = "shift-tracker:defaultTravel";
const DARK_MODE_KEY = "shift-tracker:darkMode";
const LIVE_SHIFT_KEY = "shift-tracker:liveShift";
const CONFETTI_SHOWN_KEY = "shift-tracker:confettiShown";
const FAVORITES_KEY = "shift-tracker:favorites";
const REMINDERS_KEY = "shift-tracker:reminders";
const CURRENT_PAGE_KEY = "finance-app:currentPage";
const DEBTS_KEY = "finance-app:debts";
const ACCOUNTS_KEY = "finance-app:accounts";
const SAVINGS_GOALS_KEY = "finance-app:savingsGoals";
const FINANCE_TRANSACTIONS_KEY = "finance-app:transactions";

const windowStorage = {
      get: async (key) => {
        const val = localStorage.getItem(key);
        return val ? { value: val } : null;
      },
      set: async (key, val) => {
        localStorage.setItem(key, val);
      },
      remove: async (key) => {
        localStorage.removeItem(key);
      }
    };

const emptyForm = (jobId) => ({
      date: todayISO(), start: "09:00", end: "17:00", breakMin: "0", rate: "", travel: "", jobId, notes: "", isFavorite: false,
    });

const emptyDebtForm = () => ({
      id: null,
      person: "",
      phone: "",
      amount: "",
      amountMode: "absolute", // 'absolute' | 'relative'
      type: "i_owe", // 'i_owe' | 'they_owe_me'
      notes: "",
      date: todayISO(),
      dueDate: "",
      isPaid: false,
      paidDate: null
    });

const emptyAccountForm = () => ({
      id: null,
      name: "",
      type: "bank", // 'bank' | 'cash' | 'savings' | 'voucher'
      balance: "",
      interestRate: "",
      interestPeriod: "year", // 'year' | 'month'
      expiryDate: "",
      originalAmount: "",
      code: "",
      notes: ""
    });

const emptySavingsGoalForm = () => ({
      id: null,
      name: "",
      targetAmount: "",
      currentAmount: "0",
      icon: "🎯",
      color: "#E8952E",
      targetDate: "",
      notes: ""
    });

const emptyTransactionForm = () => ({
      id: null,
      title: "",
      amount: "",
      type: "expense", // 'income' | 'expense'
      category: "כללי",
      date: todayISO(),
      notes: ""
    });