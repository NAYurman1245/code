const HE_MONTHS = ["ינואר","פברואר","מרץ","אפריל","מאי","יוני","יולי","אוגוסט","ספטמבר","אוקטובר","נובמבר","דצמבר"];
const HE_MONTHS_SHORT = ["ינו","פבר","מרץ","אפר","מאי","יונ","יול","אוג","ספט","אוק","נוב","דצמ"];
const HE_DAYS = ["א","ב","ג","ד","ה","ו","ש"];
const JOB_COLORS = ["#1435A9", "#F59E0B", "#059669", "#7C3AED", "#2563EB", "#D97706", "#0D9488"];
const GOAL_ICONS = ["🎯", "✈️", "🚗", "🏠", "💻", "🛡️", "🎁", "🎓", "💰", "💍", "🏖️", "🎮", "🛵", "⛺"];
const GOAL_COLORS = ["#1435A9", "#F59E0B", "#059669", "#7C3AED", "#2563EB", "#D9534F"];

// ---- Settings that the admin can change remotely (see admin page). Defaults apply when offline / no cloud. ----
const APP_CONFIG = {
  travelCap: 22.6,            // max travel reimbursement (NIS)
  travelCapPerDay: true,      // true = cap per work day (per job), false = cap per shift
  features: { salaries: true, finances: true, portfolio: true },
  maintenance: { on: false, message: "" },
  announcement: { text: "", level: "info" },   // level: info | warn | success
  quoteProxies: [],           // extra CORS proxies for Yahoo, e.g. "https://my-proxy.example/?u={url}"
  sharedFinnhubKey: "",       // optional shared price API key (visible to signed-in users!)
  fallbackUsdIls: 3.7
};

function applyRemoteConfig(remote) {
  if (!remote || typeof remote !== "object") return;
  const num = (v, d) => (Number.isFinite(Number(v)) && v !== "" && v !== null ? Number(v) : d);
  APP_CONFIG.travelCap = Math.max(0, num(remote.travelCap, APP_CONFIG.travelCap));
  if (typeof remote.travelCapPerDay === "boolean") APP_CONFIG.travelCapPerDay = remote.travelCapPerDay;
  if (remote.features && typeof remote.features === "object") {
    ["salaries", "finances", "portfolio"].forEach(k => { if (typeof remote.features[k] === "boolean") APP_CONFIG.features[k] = remote.features[k]; });
  }
  if (remote.maintenance && typeof remote.maintenance === "object") {
    APP_CONFIG.maintenance = { on: !!remote.maintenance.on, message: String(remote.maintenance.message || "") };
  }
  if (remote.announcement && typeof remote.announcement === "object") {
    const lvl = ["info", "warn", "success"].includes(remote.announcement.level) ? remote.announcement.level : "info";
    APP_CONFIG.announcement = { text: String(remote.announcement.text || ""), level: lvl };
  }
  if (Array.isArray(remote.quoteProxies)) APP_CONFIG.quoteProxies = remote.quoteProxies.filter(x => typeof x === "string" && x.includes("{url}"));
  if (typeof remote.sharedFinnhubKey === "string") APP_CONFIG.sharedFinnhubKey = remote.sharedFinnhubKey.trim();
  APP_CONFIG.fallbackUsdIls = Math.max(0.1, num(remote.fallbackUsdIls, APP_CONFIG.fallbackUsdIls));
}

// Effective travel pay per shift (Map keyed by the shift object).
// perDay: the cap is shared by all shifts of the same job on the same date (first shift of the day gets it first).
function effectiveTravelMap(shifts) {
  const cap = Number(APP_CONFIG.travelCap) || 0;
  const map = new Map();
  const list = (shifts || []).filter(Boolean);
  if (!APP_CONFIG.travelCapPerDay) {
    list.forEach(s => map.set(s, Math.min(Number(s.travel) || 0, cap)));
    return map;
  }
  const used = {};
  [...list].sort((a, b) => ((a.date || "") + (a.start || "")).localeCompare((b.date || "") + (b.start || ""))).forEach(s => {
    const k = (s.date || "") + "|" + (s.jobId || "");
    const u = used[k] || 0;
    const t = Math.max(0, Math.min(Number(s.travel) || 0, cap - u));
    used[k] = u + t;
    map.set(s, t);
  });
  return map;
}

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

function daysBetween(fromDate, toDate) {
      // Math.round (not ceil/floor) so DST days of 23/25 hours don't shift the result
      return Math.round((toDate - fromDate) / 86400000);
    }

function escapeHtml(v) {
      return String(v ?? "").replace(/[&<>"']/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));
    }

function newId() {
      return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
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
      const diffDays = daysBetween(today, exp);
      if (diffDays < 0) {
        return { status: "expired", label: "⛔ פג תוקף", color: "#D9534F", days: diffDays };
      } else if (diffDays === 0) {
        return { status: "today", label: "⚠️ פג היום!", color: "#D9534F", days: 0 };
      } else if (diffDays <= 30) {
        return { status: "expiring_soon", label: `⚠️ פג בעוד ${diffDays} ימים`, color: "#F59E0B", days: diffDays };
      } else {
        return { status: "valid", label: `בתוקף (${expiryDate.split('-').reverse().join('/')})`, color: "#00897B", days: diffDays };
      }
    }

function getDebtDueStatus(dueDate) {
      if (!dueDate) return null;
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const due = new Date(dueDate + "T00:00:00");
      const diffDays = daysBetween(today, due);
      if (diffDays < 0) {
        return { status: "overdue", label: `באיחור ${Math.abs(diffDays)} ימים`, color: "#D9534F", days: diffDays };
      }
      if (diffDays === 0) {
        return { status: "today", label: "יעד היום", color: "#D9534F", days: 0 };
      }
      if (diffDays <= 3) {
        return { status: "soon", label: `יעד בעוד ${diffDays} ימים`, color: "#F59E0B", days: diffDays };
      }
      return { status: "ok", label: `יעד: ${dueDate.split("-").reverse().join("/")}`, color: "#00897B", days: diffDays };
    }

function formatDueDateHebrew(dueDate) {
      if (!dueDate) return "";
      const d = new Date(dueDate + "T00:00:00");
      return `${d.getDate()}.${pad(d.getMonth() + 1)}.${d.getFullYear()}`;
    }

function normalizePhoneForWhatsApp(phone) {
      let clean = (phone || "").replace(/[^0-9]/g, "");
      if (!clean) return "";
      if (clean.startsWith("00")) clean = clean.slice(2);
      if (clean.startsWith("9720")) clean = "972" + clean.slice(4);
      else if (clean.startsWith("0")) clean = "972" + clean.slice(1);
      return clean;
    }

function buildDebtReminderMessage(debt, template = "reminder") {
      const isIOwe = debt.type === "i_owe";
      const amount = fmtMoney(debt.amount);
      const notes = debt.notes ? ` על ${debt.notes}` : "";
      const due = debt.dueDate ? formatDueDateHebrew(debt.dueDate) : "";
      const dueStatus = getDebtDueStatus(debt.dueDate);
      const dueLine = due
        ? (dueStatus?.status === "overdue"
          ? ` (היית אמור/ה לסגור עד ${due})`
          : ` (יעד: ${due})`)
        : "";

      const templates = {
        friendly: isIOwe
          ? `היי ${debt.person} 😊 רציתי לעדכן שאני זוכר/ת על ה-${amount} שאני חייב/ת לך${notes}. אעביר בהקדם בביט/פייבוקס. תודה 🙏`
          : `היי ${debt.person} 😊 מה נשמע? רק רציתי לעדכן לגבי ה-${amount}${notes}${dueLine}. כשתוכל/י — אשמח אם תעביר/י בביט/פייבוקס. תודה!`,
        reminder: isIOwe
          ? `היי ${debt.person} 👋 תזכורת: אני חייב/ת לך ${amount}${notes}${dueLine}. אעדכן כשאעביר בביט/פייבוקס.`
          : `היי ${debt.person} 👋 תזכורת עדינה: נשאר ${amount}${notes}${dueLine}. כשיוצא לך להעביר בביט/פייבוקס — אשמח 🙏`,
        urgent: isIOwe
          ? `היי ${debt.person}, רציתי לעדכן על החוב של ${amount}${notes}${dueLine}. אשמח אם נסגור את זה בהקדם. תודה!`
          : `היי ${debt.person}, תזכורת לגבי ${amount}${notes}${dueLine} שעדיין לא הוחזר. אפשר לסגור את זה? תודה 🙏`
      };

      return templates[template] || templates.reminder;
    }

function openDebtWhatsApp(debt, template = "reminder") {
      const msg = buildDebtReminderMessage(debt, template);
      const cleanPhone = normalizePhoneForWhatsApp(debt.phone);
      const url = cleanPhone
        ? `https://wa.me/${cleanPhone}?text=${encodeURIComponent(msg)}`
        : `https://api.whatsapp.com/send?text=${encodeURIComponent(msg)}`;
      window.open(url, "_blank");
    }

function needsDebtReminder(debt) {
      if (!debt || debt.isPaid) return false;
      const dueStatus = getDebtDueStatus(debt.dueDate);
      if (dueStatus && ["overdue", "today", "soon"].includes(dueStatus.status)) return true;
      if (debt.date) {
        const opened = new Date(debt.date + "T00:00:00");
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const daysSinceOpen = daysBetween(opened, today);
        if (!debt.lastRemindedAt && daysSinceOpen >= 7) return true;
      }
      if (debt.lastRemindedAt) {
        const last = new Date(debt.lastRemindedAt + "T00:00:00");
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const daysSinceReminder = daysBetween(last, today);
        if (daysSinceReminder >= 14) return true;
      }
      return false;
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
const LIVE_SHIFT_KEY = "pfh_liveshift";
const EVENTS_KEY = "pfh_events";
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
        try {
          const val = localStorage.getItem(key);
          return val !== null ? { value: val } : null;
        } catch (e) { return null; }
      },
      set: async (key, val) => {
        localStorage.setItem(key, val); // may throw (quota) - callers catch
      },
      remove: async (key) => {
        try { localStorage.removeItem(key); } catch (e) {}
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
      paidDate: null,
      lastRemindedAt: null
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
      color: "#1435A9",
      targetDate: "",
      notes: ""
    });

const emptyTransactionForm = () => ({
      id: null,
      accountId: "",
      title: "",
      amount: "",
      type: "expense", // 'income' | 'expense'
      category: "כללי",
      date: todayISO(),
      notes: ""
    });