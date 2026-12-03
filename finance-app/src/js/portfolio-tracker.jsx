
// ============================================================
// PORTFOLIO TRACKER  –  ניהול תיק השקעות
// ============================================================

// ---- Storage Keys ----
const PORTFOLIO_KEY          = "portfolio-tracker:holdings";
const PORTFOLIO_CACHE_KEY    = "portfolio-tracker:priceCache";
const PORTFOLIO_API_KEY_K    = "portfolio-tracker:apiKey";
const PORTFOLIO_API_PROV_K   = "portfolio-tracker:apiProvider";
const PORTFOLIO_CURRENCY_K   = "portfolio-tracker:displayCurrency"; // "USD" | "ILS"
const PORTFOLIO_RATE_K       = "portfolio-tracker:usdIlsRate";      // default 3.70
const PORTFOLIO_RATE_MANUAL_K = "portfolio-tracker:usdIlsRateManual"; // "1" = user typed the rate, do not auto-overwrite

// ---- Currency & Math Helpers ----
const fmtCur = (n, cur = "USD", digits = 2) => {
  const v = Number(n || 0);
  const sym = cur === "ILS" ? "₪" : "$";
  return (v < 0 ? `-${sym}` : sym) + Math.abs(v).toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits });
};
const fmtUSD = (n, digits = 2) => fmtCur(n, "USD", digits);
const fmtILS = (n, digits = 2) => fmtCur(n, "ILS", digits);

const fmtPct = (n) => {
  const v = Number(n || 0);
  return (v >= 0 ? "+" : "") + v.toFixed(2) + "%";
};
const colorOf = (n) => Number(n) >= 0 ? "#22C55E" : "#EF4444";
const arrowOf  = (n) => Number(n) >= 0 ? "▲" : "▼";
const feeToDisplay = (h, displayCur, rate) => {
  const fees = Number(h.fees) || 0;
  const buyCur = h.currency || "USD";
  if (buyCur === displayCur) return fees;
  return buyCur === "USD" ? fees * rate : fees / (rate || 1);
};
const uid = () => Math.random().toString(36).slice(2, 10);

function timeoutSignal(ms) {
  if (typeof AbortSignal !== "undefined" && typeof AbortSignal.timeout === "function") return AbortSignal.timeout(ms);
  const ctrl = new AbortController();
  setTimeout(() => ctrl.abort(), ms);
  return ctrl.signal;
}

// ---- Live Exchange Rate Fetcher (USD/ILS) ----
async function fetchExchangeRate(force = false) {
  if (!force && localStorage.getItem(PORTFOLIO_RATE_MANUAL_K) === "1") {
    return Number(localStorage.getItem(PORTFOLIO_RATE_K)) || APP_CONFIG.fallbackUsdIls;
  }
  try {
    const res = await fetch("https://open.er-api.com/v6/latest/USD", { signal: timeoutSignal(3500) });
    if (!res.ok) throw new Error("API error");
    const json = await res.json();
    const rate = Number(json?.rates?.ILS);
    if (rate && rate > 0) {
      localStorage.setItem(PORTFOLIO_RATE_K, rate.toFixed(4));
      return rate;
    }
  } catch {}
  return force ? null : (Number(localStorage.getItem(PORTFOLIO_RATE_K)) || APP_CONFIG.fallbackUsdIls);
}

// ---- Cache helpers ----
const CACHE_TTL_MS = 20 * 60 * 1000; // 20 minutes

function readPriceCache() {
  try { return JSON.parse(localStorage.getItem(PORTFOLIO_CACHE_KEY) || "{}"); }
  catch { return {}; }
}
function writePriceCache(cache) {
  try { localStorage.setItem(PORTFOLIO_CACHE_KEY, JSON.stringify(cache)); }
  catch {}
}
function getCached(symbol) {
  const cache = readPriceCache();
  const entry = cache[symbol.toUpperCase()];
  if (!entry) return null;
  if (Date.now() - entry.ts > CACHE_TTL_MS) return null;
  return entry;
}
function setCached(symbol, price, prevClose, currency = "USD") {
  const cache = readPriceCache();
  cache[symbol.toUpperCase()] = { price, prevClose: prevClose ?? price, currency, ts: Date.now() };
  writePriceCache(cache);
}

// ---- API Configuration & Fetching ----
function getApiConfig() {
  const provider = localStorage.getItem(PORTFOLIO_API_PROV_K) || "finnhub";
  const userKey = localStorage.getItem(PORTFOLIO_API_KEY_K) || "";
  // no personal key -> fall back to the (optional) shared Finnhub key that the admin configured
  if (!userKey && APP_CONFIG.sharedFinnhubKey) return { provider: "finnhub", key: APP_CONFIG.sharedFinnhubKey, shared: true };
  return { provider, key: userKey, shared: false };
}

// Pure parser (unit-tested): Yahoo v8 chart JSON -> { price, prevClose, currency } in USD or ILS.
function parseYahooChart(json, symbol) {
  const r = json?.chart?.result?.[0];
  const meta = r?.meta;
  if (!meta) return null;
  let price = Number(meta.regularMarketPrice ?? meta.previousClose);
  if (!(price > 0)) return null;
  const closes = (r?.indicators?.quote?.[0]?.close || []).filter(c => typeof c === "number");
  const prevFromSeries = closes.length >= 2 ? closes[closes.length - 2] : null;
  let prevClose = Number(meta.previousClose ?? prevFromSeries ?? meta.chartPreviousClose ?? price);
  let currency = String(meta.currency || (/\.TA$/i.test(symbol) ? "ILA" : "USD")).toUpperCase();
  if (currency === "ILA") { price /= 100; prevClose /= 100; currency = "ILS"; } // TASE quotes are in agorot
  if (currency !== "USD" && currency !== "ILS") {
    const err = new Error(`${symbol} נסחרת ב-${currency} (נתמכים רק דולר ושקל)`);
    err.unsupported = true;
    throw err;
  }
  return { price, prevClose, currency };
}

function yahooChartUrl(symbol) {
  return `https://query2.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?interval=1d&range=5d`;
}

// Public CORS proxies are unreliable, so try the admin's proxies first, then several public ones.
function quoteProxyUrls(targetUrl) {
  const enc = encodeURIComponent(targetUrl);
  const custom = (APP_CONFIG.quoteProxies || []).map(t => t.replace("{url}", enc));
  return [
    ...custom,
    `https://api.allorigins.win/raw?url=${enc}`,
    `https://corsproxy.io/?${enc}`,
    `https://api.codetabs.com/v1/proxy?quest=${enc}`
  ];
}

async function fetchYahooVia(proxyUrl, symbol, ms = 4000) {
  const res = await fetch(proxyUrl, { signal: timeoutSignal(ms) });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const json = await res.json();
  const q = parseYahooChart(json, symbol);
  if (!q) throw new Error("תשובה לא תקינה");
  return q;
}

async function fetchQuote(symbol, forceRefresh = false) {
  const upper = symbol.trim().toUpperCase();
  if (!forceRefresh) {
    const cached = getCached(upper);
    if (cached) return { price: cached.price, prevClose: cached.prevClose, currency: cached.currency || "USD", fromCache: true };
  }

  const { provider, key } = getApiConfig();
  const done = (price, prevClose, currency = "USD") => {
    setCached(upper, price, prevClose, currency);
    return { price, prevClose, currency, fromCache: false };
  };

  // Strategy 1: API key (personal or shared)
  if (key) {
    try {
      if (provider === "finnhub") {
        const res = await fetch(`https://finnhub.io/api/v1/quote?symbol=${encodeURIComponent(upper)}&token=${encodeURIComponent(key)}`, { signal: timeoutSignal(4500) });
        if (!res.ok) throw new Error(`Finnhub HTTP ${res.status}`);
        const data = await res.json();
        if (data && typeof data.c === "number" && data.c > 0) {
          return done(data.c, (typeof data.pc === "number" && data.pc > 0) ? data.pc : data.c);
        }
        throw new Error("נתונים לא תקינים מ-Finnhub");
      }
      if (provider === "alphavantage") {
        const res = await fetch(`https://www.alphavantage.co/query?function=GLOBAL_QUOTE&symbol=${encodeURIComponent(upper)}&apikey=${encodeURIComponent(key)}`, { signal: timeoutSignal(4500) });
        if (!res.ok) throw new Error(`Alpha Vantage HTTP ${res.status}`);
        const data = await res.json();
        const quote = data?.["Global Quote"];
        if (quote && quote["05. price"]) {
          const price = Number(quote["05. price"]);
          return done(price, Number(quote["08. previous close"]) || price);
        }
        throw new Error("נתונים לא תקינים מ-Alpha Vantage");
      }
      if (provider === "fmp") {
        const res = await fetch(`https://financialmodelingprep.com/api/v3/quote/${encodeURIComponent(upper)}?apikey=${encodeURIComponent(key)}`, { signal: timeoutSignal(4500) });
        if (!res.ok) throw new Error(`FMP HTTP ${res.status}`);
        const data = await res.json();
        if (Array.isArray(data) && data[0] && typeof data[0].price === "number") {
          return done(data[0].price, data[0].previousClose || data[0].price);
        }
        throw new Error("נתונים לא תקינים מ-FMP");
      }
    } catch (keyErr) {
      // a bad/rate-limited key should not block the free fallback below
      if (!/Yahoo/.test(keyErr.message)) console.warn("quote api failed, falling back:", keyErr.message);
    }
  }

  // Strategy 2: Yahoo Finance through CORS proxies (first one that answers wins)
  let lastErr = null;
  for (const url of quoteProxyUrls(yahooChartUrl(upper))) {
    try {
      const q = await fetchYahooVia(url, upper);
      return done(q.price, q.prevClose, q.currency);
    } catch (e) {
      lastErr = e;
      if (e.unsupported) throw e;
    }
  }
  throw new Error(`לא ניתן היה למשוך מחיר עבור ${upper}${lastErr ? ` (${lastErr.message})` : ""}`);
}

// Diagnostics used by the admin page: tests every data source separately and reports latency.
async function diagnoseQuoteSources(symbol = "AAPL") {
  const results = [];
  const run = async (name, fn) => {
    const t0 = Date.now();
    try { results.push({ name, ok: true, ms: Date.now() - t0, detail: await fn() }); }
    catch (e) { results.push({ name, ok: false, ms: Date.now() - t0, detail: e.message || String(e) }); }
  };
  await run("שער דולר/שקל (open.er-api.com)", async () => {
    const r = await fetchExchangeRate(true);
    if (!r) throw new Error("לא התקבל שער");
    return `1 USD = ₪${Number(r).toFixed(4)}`;
  });
  for (const url of quoteProxyUrls(yahooChartUrl(symbol))) {
    let host = "proxy";
    try { host = new URL(url).host; } catch {}
    await run(`Yahoo דרך ${host}`, async () => {
      const q = await fetchYahooVia(url, symbol, 6000);
      const chg = q.prevClose ? ((q.price - q.prevClose) / q.prevClose * 100).toFixed(2) : "?";
      return `${symbol}: ${q.price} ${q.currency} | סגירה קודמת ${q.prevClose} | שינוי יומי ${chg}%`;
    });
  }
  const { provider, key, shared } = getApiConfig();
  if (key) {
    await run(`${provider} ${shared ? "(מפתח משותף)" : "(מפתח אישי)"}`, async () => {
      const saved = localStorage.getItem(PORTFOLIO_CACHE_KEY);
      const q = await fetchQuote(symbol, true);
      if (saved === null) localStorage.removeItem(PORTFOLIO_CACHE_KEY); else localStorage.setItem(PORTFOLIO_CACHE_KEY, saved);
      return `${symbol}: ${q.price} ${q.currency} | סגירה קודמת ${q.prevClose}`;
    });
  } else {
    results.push({ name: "מפתח API (Finnhub/Alpha Vantage/FMP)", ok: false, ms: 0, detail: "לא הוגדר מפתח – נשענים על פרוקסי ציבוריים בלבד" });
  }
  return results;
}

// ---- Calculations Engine (multi-currency aware) ----
function calcHolding(h, displayCur = "USD", rate = 3.70) {
  const qty       = Number(h.quantity) || 0;
  const buyPrice  = Number(h.buyPrice) || 0;
  const fees      = Number(h.fees) || 0;
  const buyCur    = h.currency || "USD"; // "USD" | "ILS"

  // Base raw cost in the currency of purchase
  const rawCost = qty * buyPrice + fees;

  // Convert cost basis to display currency
  let costBasis = rawCost;
  if (buyCur === "USD" && displayCur === "ILS") {
    costBasis = rawCost * rate;
  } else if (buyCur === "ILS" && displayCur === "USD") {
    costBasis = rawCost / (rate || 1);
  }

  // Market price is maintained in USD (international quotes)
  const priceCur    = h.priceCurrency || "USD"; // currency the market price is quoted in
  const quoteToUSD  = (v) => (priceCur === "ILS" ? v / (rate || 1) : v);
  const curPriceUSD  = Number(h.currentPrice) ? quoteToUSD(Number(h.currentPrice)) : (buyCur === "ILS" ? (buyPrice / (rate || 1)) : buyPrice);
  const prevCloseUSD = Number(h.prevClose) ? quoteToUSD(Number(h.prevClose)) : curPriceUSD;

  // Market value and daily change in display currency
  let marketValue  = qty * curPriceUSD;
  let dailyDollar  = qty * (curPriceUSD - prevCloseUSD);
  let curPriceDisp = curPriceUSD;
  let buyPriceDisp = (buyCur === displayCur) ? buyPrice : (buyCur === "USD" ? buyPrice * rate : buyPrice / (rate || 1));

  if (displayCur === "ILS") {
    marketValue  = marketValue * rate;
    dailyDollar  = dailyDollar * rate;
    curPriceDisp = curPriceUSD * rate;
  }

  const plDollar    = marketValue - costBasis;
  const plPercent   = costBasis > 0 ? (plDollar / costBasis) * 100 : 0;
  const dailyPct    = prevCloseUSD > 0 ? ((curPriceUSD - prevCloseUSD) / prevCloseUSD) * 100 : 0;

  return {
    costBasis,
    marketValue,
    plDollar,
    plPercent,
    dailyDollar,
    dailyPct,
    curPriceDisp,
    buyPriceDisp,
    buyCur,
    rawCost
  };
}

function calcPortfolio(holdings, displayCur = "USD", rate = 3.70) {
  let totalValue = 0, totalCost = 0, totalPL = 0, totalDaily = 0;
  for (const h of holdings) {
    const c = calcHolding(h, displayCur, rate);
    totalValue += c.marketValue;
    totalCost  += c.costBasis;
    totalPL    += c.plDollar;
    totalDaily += c.dailyDollar;
  }
  const totalPLPct    = totalCost > 0 ? (totalPL / totalCost) * 100 : 0;
  const totalDailyPct = (totalValue - totalDaily) > 0 ? (totalDaily / (totalValue - totalDaily)) * 100 : 0;
  return { totalValue, totalCost, totalPL, totalPLPct, totalDaily, totalDailyPct };
}

// ---- Toast Notification ----
function PortfolioToast({ toasts }) {
  if (!toasts.length) return null;
  return (
    <div style={{ position: "fixed", bottom: 80, left: "50%", transform: "translateX(-50%)", zIndex: 9999, display: "flex", flexDirection: "column", gap: 8, pointerEvents: "none", width: "90%", maxWidth: 380 }}>
      {toasts.map(t => (
        <div key={t.id} style={{
          background: t.type === "error" ? "#DC2626" : t.type === "warn" ? "#D97706" : "#16A34A",
          color: "#fff", borderRadius: 14, padding: "12px 16px",
          fontFamily: "'Heebo', sans-serif", fontSize: 14, fontWeight: 600,
          boxShadow: "0 4px 20px rgba(0,0,0,0.3)",
          animation: "st-scaleIn 0.25s ease-out"
        }}>
          {t.msg}
        </div>
      ))}
    </div>
  );
}

// ---- Portfolio Summary KPI Cards ----
function PortfolioSummary({ holdings, darkMode, displayCurrency = "USD", usdIlsRate = 3.70 }) {
  const s = getStyles(darkMode);
  const { totalValue, totalCost, totalPL, totalPLPct, totalDaily, totalDailyPct } = useMemo(
    () => calcPortfolio(holdings, displayCurrency, usdIlsRate),
    [holdings, displayCurrency, usdIlsRate]
  );

  const bg     = darkMode ? "linear-gradient(135deg, #0F1E3D 0%, #172B54 100%)" : "linear-gradient(135deg, #EEF4FF 0%, #E0EDFF 100%)";
  const border = darkMode ? "#254179" : "#BFDBFE";
  const label  = darkMode ? "#93C5FD" : "#1E40AF";
  const value  = darkMode ? "#FBBF24" : "#0D2C8A";
  const div    = darkMode ? "#254179" : "#C7D8FD";
  const card2  = darkMode ? "#111827" : "#FFFFFF";
  const brd2   = darkMode ? "#1E293B" : "#E2E8F0";

  return (
    <div style={{ marginBottom: 20 }}>
      {/* Main hero card */}
      <div style={{ background: bg, border: `1.5px solid ${border}`, borderRadius: 22, padding: "20px 20px 16px", marginBottom: 12, position: "relative", overflow: "hidden" }}>
        <div style={{ position: "absolute", top: -20, left: -20, width: 90, height: 90, background: "rgba(20,53,169,0.1)", borderRadius: "50%", pointerEvents: "none" }} />
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 4 }}>
          <div style={{ fontSize: 12, color: label, fontWeight: 600 }}>שווי תיק כולל</div>
          <span style={{ fontSize: 11, padding: "2px 8px", borderRadius: 6, background: darkMode ? "#1E293B" : "#DBEAFE", color: label, fontWeight: 700 }}>
            {displayCurrency === "ILS" ? "₪ שקלים" : "$ דולרים"}
          </span>
        </div>
        <div style={{ fontFamily: "'Roboto Mono', monospace", fontSize: 34, fontWeight: 800, color: value, lineHeight: 1.1, marginBottom: 14 }}>
          {fmtCur(totalValue, displayCurrency)}
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1px 1fr 1px 1fr", gap: 10, alignItems: "center", borderTop: `1px dashed ${div}`, paddingTop: 14 }}>
          <div>
            <div style={{ fontSize: 11, color: label }}>עלות בסיס</div>
            <div style={{ fontFamily: "'Roboto Mono', monospace", fontWeight: 700, fontSize: 14, color: value }}>{fmtCur(totalCost, displayCurrency)}</div>
          </div>
          <div style={{ width: 1, height: 30, background: div, justifySelf: "center" }} />
          <div>
            <div style={{ fontSize: 11, color: label }}>רווח / הפסד</div>
            <div style={{ fontFamily: "'Roboto Mono', monospace", fontWeight: 700, fontSize: 14, color: colorOf(totalPL) }}>
              {arrowOf(totalPL)} {fmtCur(totalPL, displayCurrency)} ({fmtPct(totalPLPct)})
            </div>
          </div>
          <div style={{ width: 1, height: 30, background: div, justifySelf: "center" }} />
          <div>
            <div style={{ fontSize: 11, color: label }}>שינוי יומי</div>
            <div style={{ fontFamily: "'Roboto Mono', monospace", fontWeight: 700, fontSize: 14, color: colorOf(totalDaily) }}>
              {arrowOf(totalDaily)} {fmtCur(totalDaily, displayCurrency)} ({fmtPct(totalDailyPct)})
            </div>
          </div>
        </div>
      </div>

      {/* Sub cards row */}
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
        {[
          { label: "מספר ניירות", value: holdings.length + " מניות" },
          { label: "% רווח כולל", value: fmtPct(totalPLPct), color: colorOf(totalPLPct) }
        ].map((c, i) => (
          <div key={i} style={{ background: card2, border: `1.5px solid ${brd2}`, borderRadius: 16, padding: "14px 16px" }}>
            <div style={{ fontSize: 11, color: darkMode ? "#94A3B8" : "#64748B", marginBottom: 4 }}>{c.label}</div>
            <div style={{ fontFamily: "'Roboto Mono', monospace", fontWeight: 700, fontSize: 16, color: c.color || (darkMode ? "#F8FAFC" : "#0F172A") }}>{c.value}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ---- Allocation Donut Chart (pure SVG, no external lib) ----
function PortfolioAllocationChart({ holdings, darkMode, displayCurrency = "USD", usdIlsRate = 3.70 }) {
  const chartData = useMemo(() => {
    const total = holdings.reduce((s, h) => {
      const c = calcHolding(h, displayCurrency, usdIlsRate);
      return s + c.marketValue;
    }, 0);
    if (total === 0) return [];
    const colors = ["#1435A9", "#F59E0B", "#22C55E", "#7C3AED", "#EF4444", "#0D9488", "#F97316", "#EC4899", "#6366F1", "#14B8A6"];
    return holdings
      .map((h, i) => {
        const c = calcHolding(h, displayCurrency, usdIlsRate);
        const val = c.marketValue;
        return { symbol: h.symbol, val, pct: (val / total) * 100, color: colors[i % colors.length] };
      })
      .sort((a, b) => b.val - a.val);
  }, [holdings, displayCurrency, usdIlsRate]);

  if (!chartData.length) return null;

  // Build SVG donut arcs
  const R = 70, cx = 90, cy = 90, stroke = 28;
  const circumference = 2 * Math.PI * R;
  let cum = 0;
  const slices = chartData.map(d => {
    const dash    = (d.pct / 100) * circumference;
    const offset  = -cum;
    cum += dash;
    return { ...d, dash, offset };
  });

  const bg = darkMode ? "#111827" : "#FFFFFF";
  const brd = darkMode ? "#1E293B" : "#E2E8F0";
  const txt = darkMode ? "#F8FAFC" : "#0F172A";
  const muted = darkMode ? "#94A3B8" : "#64748B";

  return (
    <div style={{ background: bg, border: `1.5px solid ${brd}`, borderRadius: 20, padding: "18px 16px", marginBottom: 16 }}>
      <div style={{ fontWeight: 700, fontSize: 14, color: txt, marginBottom: 14 }}>פיזור תיק ההשקעות</div>
      <div style={{ display: "flex", alignItems: "center", gap: 16, flexWrap: "wrap" }}>
        {/* Donut */}
        <svg width={180} height={180} style={{ flexShrink: 0 }}>
          <circle cx={cx} cy={cy} r={R} fill="none" stroke={darkMode ? "#1E293B" : "#F1F5F9"} strokeWidth={stroke} />
          {slices.map((s, i) => (
            <circle key={i} cx={cx} cy={cy} r={R}
              fill="none" stroke={s.color} strokeWidth={stroke - 2}
              strokeDasharray={`${s.dash} ${Math.max(0, circumference - s.dash)}`}
              strokeDashoffset={s.offset}
              strokeLinecap="butt"
              style={{ transform: "rotate(-90deg)", transformOrigin: `${cx}px ${cy}px` }}
            />
          ))}
          <text x={cx} y={cy - 6} textAnchor="middle" fontSize={11} fill={muted} fontFamily="Heebo">{chartData.length} מניות</text>
          <text x={cx} y={cy + 12} textAnchor="middle" fontSize={12} fill={txt} fontFamily="Heebo" fontWeight={700}>תיק</text>
        </svg>
        {/* Legend */}
        <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: 8, minWidth: 100 }}>
          {chartData.map((d, i) => (
            <div key={i} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <div style={{ width: 10, height: 10, borderRadius: 3, background: d.color, flexShrink: 0 }} />
                <span style={{ fontWeight: 700, fontSize: 13, color: txt }}>{d.symbol}</span>
              </div>
              <span style={{ fontSize: 12, color: muted, fontFamily: "'Roboto Mono', monospace" }}>
                {d.pct.toFixed(1)}% <span style={{ fontSize: 11, opacity: 0.8 }}>({fmtCur(d.val, displayCurrency, 0)})</span>
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ---- Add / Edit Stock Modal ----
// Defined at module level: a component declared inside AddStockModal gets a new identity on every
// render, which remounts the inputs and drops keyboard focus after each keystroke.
function PField({ label: lbl, error, children, color }) {
  return (
    <div style={{ marginBottom: 12 }}>
      <label style={{ display: "block", fontSize: 12, color, marginBottom: 5, fontWeight: 600 }}>{lbl}</label>
      {children}
      {error && <div style={{ fontSize: 11.5, color: "#EF4444", marginTop: 4 }}>{error}</div>}
    </div>
  );
}

function AddStockModal({ onClose, onSave, editHolding, darkMode, defaultCurrency = "USD", usdIlsRate = 3.70 }) {
  const today = todayISO();
  const [form, setForm] = useState({
    symbol:       editHolding?.symbol       || "",
    currency:     editHolding?.currency     || defaultCurrency,
    buyDate:      editHolding?.buyDate      || today,
    quantity:     editHolding?.quantity     || "",
    buyPrice:     editHolding?.buyPrice     || "",
    fees:         editHolding?.fees         || "",
    currentPrice: editHolding?.currentPrice || "",
    priceCurrency: editHolding?.priceCurrency || "",
    notes:        editHolding?.notes        || ""
  });
  const [errors, setErrors] = useState({});

  const s = getStyles(darkMode);
  const bg = darkMode ? "#111827" : "#FFFFFF";
  const label = darkMode ? "#94A3B8" : "#64748B";

  const set = (k, v) => setForm(f => ({ ...f, [k]: v }));

  const validate = () => {
    const e = {};
    if (!form.symbol.trim()) e.symbol = "נא להזין סימול מניה";
    if (!form.quantity || Number(form.quantity) <= 0) e.quantity = "כמות חייבת להיות חיובית";
    if (!form.buyPrice || Number(form.buyPrice) <= 0) e.buyPrice = "מחיר קנייה חייב להיות חיובי";
    if (!form.buyDate) e.buyDate = "נא לבחור תאריך";
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleSave = () => {
    if (!validate()) return;
    const cur = form.currency || "USD";
    const sym = form.symbol.trim().toUpperCase();
    const pc = form.priceCurrency || (/\.TA$/.test(sym) ? "ILS" : "USD"); // currency the market price is quoted in
    const buyPriceNum = Number(form.buyPrice);
    const r = usdIlsRate || 1;
    const fallbackPrice = cur === pc ? buyPriceNum : (cur === "ILS" ? buyPriceNum / r : buyPriceNum * r);

    onSave({
      id:           editHolding?.id || uid(),
      symbol:       sym,
      currency:     cur,
      priceCurrency: pc,
      buyDate:      form.buyDate,
      quantity:     Number(form.quantity),
      buyPrice:     buyPriceNum,
      fees:         Number(form.fees) || 0,
      currentPrice: form.currentPrice ? Number(form.currentPrice) : (editHolding?.currentPrice || fallbackPrice),
      prevClose:    editHolding?.prevClose || fallbackPrice,
      notes:        form.notes.trim(),
      lastUpdated:  editHolding?.lastUpdated || null
    });
  };

  return (
    <>
      <div className="st-sheet-backdrop" onClick={onClose} />
      <div className="st-sheet" style={{ background: bg }}>
        <div style={s.sheetHandle} />
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 18 }}>
          <div style={{ fontWeight: 800, fontSize: 17, color: darkMode ? "#F8FAFC" : "#0F172A" }}>
            {editHolding ? "עריכת מניה" : "הוספת מניה חדשה"}
          </div>
          <button className="st-icon-btn" onClick={onClose}><X size={18} /></button>
        </div>

        <PField color={label} label="סימול מניה (Ticker) *" error={errors.symbol}>
          <input className="st-input" placeholder="למשל: AAPL, NVDA, TEVA"
            value={form.symbol} onChange={e => set("symbol", e.target.value.toUpperCase())}
            style={{ textTransform: "uppercase" }}
            autoCapitalize="characters"
          />
        </PField>

        {/* Currency of Purchase selector */}
        <div style={{ marginBottom: 14 }}>
          <label style={{ display: "block", fontSize: 12, color: label, marginBottom: 6, fontWeight: 600 }}>
            מטבע שבו נקנתה המניה
          </label>
          <div style={{ display: "flex", gap: 8 }}>
            {[
              { id: "USD", label: "$ דולר אמריקאי (USD)" },
              { id: "ILS", label: "₪ שקל ישראלי (ILS)" }
            ].map(c => (
              <button
                key={c.id}
                type="button"
                onClick={() => set("currency", c.id)}
                style={{
                  flex: 1, padding: "8px 10px", borderRadius: 10, fontSize: 12.5, fontWeight: 700,
                  border: `1.5px solid ${form.currency === c.id ? "#1435A9" : (darkMode ? "#334155" : "#E2E8F0")}`,
                  background: form.currency === c.id ? (darkMode ? "#172A52" : "#EEF4FF") : "transparent",
                  color: form.currency === c.id ? (darkMode ? "#93C5FD" : "#1435A9") : (darkMode ? "#F8FAFC" : "#0F172A"),
                  cursor: "pointer", transition: "all 0.15s ease"
                }}
              >
                {c.label}
              </button>
            ))}
          </div>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
          <PField color={label} label="כמות מניות *" error={errors.quantity}>
            <input
              className="st-input"
              type="text"
              inputMode="decimal"
              placeholder="0"
              value={form.quantity}
              onChange={e => {
                const v = e.target.value;
                if (v === "" || /^[0-9]*\.?[0-9]*$/.test(v)) set("quantity", v);
              }}
            />
          </PField>
          <PField color={label} label="תאריך קנייה *" error={errors.buyDate}>
            <input className="st-input" type="date" value={form.buyDate} onChange={e => set("buyDate", e.target.value)} />
          </PField>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
          <PField color={label} label={`מחיר קנייה למניה (${form.currency === "ILS" ? "₪" : "$"}) *`} error={errors.buyPrice}>
            <input
              className="st-input"
              type="text"
              inputMode="decimal"
              placeholder="0.00"
              value={form.buyPrice}
              onChange={e => {
                const v = e.target.value;
                if (v === "" || /^[0-9]*\.?[0-9]*$/.test(v)) set("buyPrice", v);
              }}
            />
            {form.quantity && form.buyPrice && Number(form.quantity) > 0 && Number(form.buyPrice) > 0 && (
              <div style={{ fontSize: 11, color: darkMode ? "#94A3B8" : "#64748B", marginTop: 4 }}>
                סה"כ: {fmtCur(Number(form.quantity) * Number(form.buyPrice), form.currency)}
                {form.currency === "ILS" && usdIlsRate ? ` (כ-${fmtCur((Number(form.quantity) * Number(form.buyPrice)) / usdIlsRate, "USD")})` : ""}
                {form.currency === "USD" && usdIlsRate ? ` (כ-${fmtCur((Number(form.quantity) * Number(form.buyPrice)) * usdIlsRate, "ILS")})` : ""}
              </div>
            )}
          </PField>
          <PField color={label} label={`עמלות (${form.currency === "ILS" ? "₪" : "$"})`}>
            <input
              className="st-input"
              type="text"
              inputMode="decimal"
              placeholder="0.00"
              value={form.fees}
              onChange={e => {
                const v = e.target.value;
                if (v === "" || /^[0-9]*\.?[0-9]*$/.test(v)) set("fees", v);
              }}
            />
          </PField>
        </div>

        <PField color={label} label="מחיר שוק נוכחי (ידני – אופציונלי)">
          <input
            className="st-input"
            type="text"
            inputMode="decimal"
            placeholder="ישלוף אוטומטי מהרשת"
            value={form.currentPrice}
            onChange={e => {
              const v = e.target.value;
              if (v === "" || /^[0-9]*\.?[0-9]*$/.test(v)) set("currentPrice", v);
            }}
          />
        </PField>

        <PField color={label} label="מטבע מחיר השוק (בו המניה נסחרת)">
          <select className="st-input" value={form.priceCurrency} onChange={e => set("priceCurrency", e.target.value)}>
            <option value="">אוטומטי (סימול ‎.TA = שקל, אחרת דולר)</option>
            <option value="USD">דולר ($)</option>
            <option value="ILS">שקל (₪) – מניות ת"א</option>
          </select>
        </PField>

        <PField color={label} label="הערות">
          <textarea className="st-input" rows={2} placeholder="הערה אישית..."
            value={form.notes} onChange={e => set("notes", e.target.value)} />
        </PField>

        <button className="st-primary-btn" onClick={handleSave} style={{ marginTop: 6 }}>
          <Check size={18} /> {editHolding ? "שמור שינויים" : "הוסף לתיק"}
        </button>
        <button className="st-ghost-btn" onClick={onClose}>ביטול</button>
      </div>
    </>
  );
}

// ---- Stock Table ----
function StockTable({ holdings, onEdit, onInlineEdit, onDelete, darkMode, displayCurrency = "USD", usdIlsRate = 3.70 }) {
  const [sortKey, setSortKey] = useState("symbol");
  const [sortDir, setSortDir] = useState(1);
  const [editingPrice, setEditingPrice] = useState(null); // { id, val }
  const escapePressed = useRef(false); // flag to prevent onBlur save after Escape

  const bg    = darkMode ? "#111827" : "#FFFFFF";
  const brd   = darkMode ? "#1E293B" : "#E2E8F0";
  const txt   = darkMode ? "#F8FAFC" : "#0F172A";
  const muted = darkMode ? "#94A3B8" : "#64748B";
  const curSym = displayCurrency === "ILS" ? "₪" : "$";

  const sorted = useMemo(() => {
    const arr = holdings.map(h => ({ ...h, ...calcHolding(h, displayCurrency, usdIlsRate) }));
    return arr.sort((a, b) => {
      const av = a[sortKey] ?? 0, bv = b[sortKey] ?? 0;
      if (typeof av === "string") return av.localeCompare(bv) * sortDir;
      return (av - bv) * sortDir;
    });
  }, [holdings, sortKey, sortDir, displayCurrency, usdIlsRate]);

  const toggleSort = key => {
    if (sortKey === key) setSortDir(d => -d);
    else { setSortKey(key); setSortDir(1); }
  };

  const Th = ({ k, label }) => (
    <th onClick={() => toggleSort(k)} style={{
      padding: "10px 8px", fontSize: 11.5, fontWeight: 700, color: muted,
      textAlign: "right", cursor: "pointer", whiteSpace: "nowrap",
      background: sortKey === k ? (darkMode ? "#172B4D" : "#EEF4FF") : "transparent"
    }}>
      {label} {sortKey === k ? (sortDir === 1 ? "▲" : "▼") : ""}
    </th>
  );

  if (!holdings.length) {
    return (
      <div style={{ background: bg, border: `1.5px solid ${brd}`, borderRadius: 20, padding: "40px 20px", textAlign: "center" }}>
        <div style={{ fontSize: 40, marginBottom: 12 }}>📊</div>
        <div style={{ fontWeight: 700, fontSize: 15, color: txt, marginBottom: 6 }}>אין מניות בתיק עדיין</div>
        <div style={{ fontSize: 13, color: muted }}>לחץ על הכפתור למטה כדי להוסיף את המניה הראשונה שלך</div>
      </div>
    );
  }

  return (
    <div style={{ background: bg, border: `1.5px solid ${brd}`, borderRadius: 20, overflow: "hidden", marginBottom: 16 }}>
      <div style={{ overflowX: "auto" }}>
        <table style={{ width: "100%", borderCollapse: "collapse", fontFamily: "'Heebo', sans-serif", minWidth: 540 }}>
          <thead>
            <tr style={{ borderBottom: `1.5px solid ${brd}` }}>
              <Th k="symbol"       label="מניה" />
              <Th k="quantity"     label="כמות" />
              <Th k="buyPriceDisp" label={`קנייה (${curSym})`} />
              <Th k="curPriceDisp" label={`מחיר (${curSym})`} />
              <Th k="marketValue"  label={`שווי (${curSym})`} />
              <Th k="plDollar"     label={`ר/ה (${curSym})`} />
              <Th k="plPercent"    label="ר/ה %" />
              <Th k="dailyDollar"  label={`יומי (${curSym})`} />
              <th style={{ padding: "10px 8px", fontSize: 11.5, color: muted, textAlign: "center" }}>פעולות</th>
            </tr>
          </thead>
          <tbody>
            {sorted.map((h, idx) => {
              const isEditing = editingPrice?.id === h.id;
              return (
                <tr key={h.id} style={{
                  borderBottom: `1px solid ${brd}`,
                  background: idx % 2 === 1 ? (darkMode ? "rgba(255,255,255,0.02)" : "rgba(0,0,0,0.01)") : "transparent"
                }}>
                  {/* Symbol */}
                  <td style={{ padding: "12px 8px" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                      <span style={{ fontWeight: 800, fontSize: 14, color: txt }}>{h.symbol}</span>
                      <span style={{
                        fontSize: 10, padding: "1px 5px", borderRadius: 4, fontWeight: 700,
                        background: h.buyCur === "ILS" ? (darkMode ? "#064E3B" : "#DCFCE7") : (darkMode ? "#1E3A8A" : "#DBEAFE"),
                        color: h.buyCur === "ILS" ? (darkMode ? "#6EE7B7" : "#166534") : (darkMode ? "#93C5FD" : "#1E40AF")
                      }}>
                        {h.buyCur === "ILS" ? "₪" : "$"}
                      </span>
                    </div>
                    {h.lastUpdated && (
                      <div style={{ fontSize: 10, color: muted }}>
                        עודכן {new Date(h.lastUpdated).toLocaleTimeString("he-IL", { hour: "2-digit", minute: "2-digit" })}
                      </div>
                    )}
                  </td>
                  {/* Quantity */}
                  <td style={{ padding: "12px 8px", fontFamily: "'Roboto Mono', monospace", fontSize: 13, color: txt, textAlign: "right" }}>
                    {Number(h.quantity).toLocaleString()}
                  </td>
                  {/* Buy price */}
                  <td style={{ padding: "12px 8px", fontFamily: "'Roboto Mono', monospace", fontSize: 13, color: txt, textAlign: "right" }}>
                    <div>{fmtCur(h.buyPriceDisp, displayCurrency)}</div>
                    {h.buyCur !== displayCurrency && (
                      <div style={{ fontSize: 10, color: muted }}>
                        במקור: {fmtCur(h.buyPrice, h.buyCur)}
                      </div>
                    )}
                  </td>
                  {/* Current price (inline editable) */}
                  <td style={{ padding: "12px 8px", textAlign: "right" }}>
                    {isEditing ? (
                      <input
                        type="number" step="any" autoFocus
                        value={editingPrice.val}
                        onChange={e => setEditingPrice(ep => ({ ...ep, val: e.target.value }))}
                        onBlur={() => {
                          if (!escapePressed.current && editingPrice.val && Number(editingPrice.val) > 0) {
                            const inputVal = Number(editingPrice.val);
                            // the typed price is in the display currency; store it in the stock's quote currency
                            const pc = h.priceCurrency || "USD";
                            const native = pc === displayCurrency ? inputVal : (displayCurrency === "ILS" ? inputVal / usdIlsRate : inputVal * usdIlsRate);
                            onInlineEdit({ id: h.id, currentPrice: native });
                          }
                          escapePressed.current = false;
                          setEditingPrice(null);
                        }}
                        onKeyDown={e => {
                          if (e.key === "Enter") e.target.blur();
                          if (e.key === "Escape") {
                            escapePressed.current = true;
                            setEditingPrice(null);
                          }
                        }}
                        style={{ width: 76, padding: "4px 6px", borderRadius: 8, border: `1.5px solid #1435A9`, background: darkMode ? "#1E293B" : "#EEF4FF", color: txt, fontFamily: "'Roboto Mono', monospace", fontSize: 13 }}
                      />
                    ) : (
                      <span
                        onClick={() => setEditingPrice({ id: h.id, val: String(Number(h.curPriceDisp).toFixed(2)) })}
                        title="לחץ לעריכה ידנית של מחיר השוק"
                        style={{ fontFamily: "'Roboto Mono', monospace", fontSize: 13, color: txt, cursor: "pointer", borderBottom: `1px dashed ${muted}` }}
                      >
                        {fmtCur(h.curPriceDisp, displayCurrency)}
                      </span>
                    )}
                  </td>
                  {/* Market value */}
                  <td style={{ padding: "12px 8px", fontFamily: "'Roboto Mono', monospace", fontSize: 13, color: txt, textAlign: "right" }}>
                    {fmtCur(h.marketValue, displayCurrency)}
                  </td>
                  {/* P/L $ */}
                  <td style={{ padding: "12px 8px", fontFamily: "'Roboto Mono', monospace", fontSize: 13, color: colorOf(h.plDollar), textAlign: "right", fontWeight: 700 }}>
                    {arrowOf(h.plDollar)}{fmtCur(h.plDollar, displayCurrency)}
                  </td>
                  {/* P/L % */}
                  <td style={{ padding: "12px 8px", fontFamily: "'Roboto Mono', monospace", fontSize: 13, color: colorOf(h.plPercent), textAlign: "right", fontWeight: 700 }}>
                    {fmtPct(h.plPercent)}
                  </td>
                  {/* Daily */}
                  <td style={{ padding: "12px 8px", fontFamily: "'Roboto Mono', monospace", fontSize: 12, color: colorOf(h.dailyDollar), textAlign: "right" }}>
                    {arrowOf(h.dailyDollar)}{fmtCur(Math.abs(h.dailyDollar), displayCurrency, 2)}
                    <div style={{ fontSize: 10, color: colorOf(h.dailyPct) }}>{fmtPct(h.dailyPct)}</div>
                  </td>
                  {/* Actions */}
                  <td style={{ padding: "12px 8px", textAlign: "center", whiteSpace: "nowrap" }}>
                    <button className="st-icon-btn" title="עריכה" onClick={() => onEdit(h)} style={{ width: 30, height: 30, marginLeft: 4 }}>
                      <Edit3 size={14} />
                    </button>
                    <button className="st-del" title="מחיקה" onClick={() => onDelete(h.id)}>
                      <Trash2 size={14} />
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ---- Portfolio Settings Modal (Currency + Exchange Rate + API) ----
function PortfolioSettingsModal({
  onClose, onSave, darkMode,
  displayCurrency, setDisplayCurrency,
  usdIlsRate, setUsdIlsRate
}) {
  const [cur, setCur]           = useState(displayCurrency);
  const [rate, setRate]         = useState(String(usdIlsRate || "3.70"));
  const [rateEdited, setRateEdited] = useState(false);
  const [fetchingRate, setFetchingRate] = useState(false);
  const [provider, setProvider] = useState(() => localStorage.getItem(PORTFOLIO_API_PROV_K) || "finnhub");
  const [apiKey, setApiKey]     = useState(() => localStorage.getItem(PORTFOLIO_API_KEY_K) || "");
  const [testing, setTesting]   = useState(false);
  const [testResult, setTestResult] = useState(null);

  const s = getStyles(darkMode);
  const bg = darkMode ? "#111827" : "#FFFFFF";
  const txt = darkMode ? "#F8FAFC" : "#0F172A";
  const muted = darkMode ? "#94A3B8" : "#64748B";

  const handleFetchRate = async () => {
    setFetchingRate(true);
    try {
      const liveRate = await fetchExchangeRate(true);
      if (liveRate) {
        setRate(String(liveRate.toFixed(3)));
        setRateEdited(false);
        localStorage.removeItem(PORTFOLIO_RATE_MANUAL_K);
      }
    } catch {}
    setFetchingRate(false);
  };

  const handleTest = async () => {
    const key = apiKey.trim();
    if (!key) {
      setTestResult({ ok: false, msg: "נא להזין מפתח לבדיקה" });
      return;
    }
    setTesting(true);
    setTestResult(null);
    try {
      if (provider === "finnhub") {
        const res = await fetch(`https://finnhub.io/api/v1/quote?symbol=AAPL&token=${encodeURIComponent(key)}`, { signal: timeoutSignal(5000) });
        if (!res.ok) throw new Error("שגיאה מהשרת " + res.status);
        const data = await res.json();
        if (data && typeof data.c === "number" && data.c > 0) {
          setTestResult({ ok: true, msg: `✅ החיבור הצליח! מחיר AAPL נוכחי: $${data.c}` });
        } else {
          setTestResult({ ok: false, msg: "המפתח שגוי או שאינו פעיל עדיין" });
        }
      } else if (provider === "alphavantage") {
        const res = await fetch(`https://www.alphavantage.co/query?function=GLOBAL_QUOTE&symbol=IBM&apikey=${encodeURIComponent(key)}`, { signal: timeoutSignal(5000) });
        const data = await res.json();
        if (data?.["Global Quote"]?.["05. price"]) {
          setTestResult({ ok: true, msg: `✅ החיבור הצליח! מחיר IBM: $${data["Global Quote"]["05. price"]}` });
        } else {
          setTestResult({ ok: false, msg: "המפתח שגוי או שהגיע למגבלת הפניות" });
        }
      } else {
        setTestResult({ ok: true, msg: "✅ ספק הוגדר בהצלחה" });
      }
    } catch (e) {
      setTestResult({ ok: false, msg: "❌ בדיקת החיבור נכשלה: " + e.message });
    }
    setTesting(false);
  };

  const handleSave = () => {
    // Save currency
    localStorage.setItem(PORTFOLIO_CURRENCY_K, cur);
    setDisplayCurrency(cur);

    // Save exchange rate
    const parsedRate = Number(rate) > 0 ? Number(rate) : APP_CONFIG.fallbackUsdIls;
    localStorage.setItem(PORTFOLIO_RATE_K, String(parsedRate));
    setUsdIlsRate(parsedRate);
    if (rateEdited) localStorage.setItem(PORTFOLIO_RATE_MANUAL_K, "1");

    // Save API config
    localStorage.setItem(PORTFOLIO_API_PROV_K, provider);
    if (apiKey.trim()) {
      localStorage.setItem(PORTFOLIO_API_KEY_K, apiKey.trim());
    } else {
      localStorage.removeItem(PORTFOLIO_API_KEY_K);
    }

    onSave();
    onClose();
  };

  return (
    <>
      <div className="st-sheet-backdrop" onClick={onClose} />
      <div className="st-sheet" style={{ background: bg }}>
        <div style={s.sheetHandle} />
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 18 }}>
          <div style={{ fontWeight: 800, fontSize: 17, color: txt }}>⚙️ הגדרות תיק השקעות</div>
          <button className="st-icon-btn" onClick={onClose}><X size={18} /></button>
        </div>

        {/* SECTION 1: Display Currency */}
        <div style={{ marginBottom: 16, padding: "12px 14px", background: darkMode ? "#1E293B" : "#F8FAFC", borderRadius: 14 }}>
          <label style={{ display: "block", fontSize: 12.5, color: txt, marginBottom: 8, fontWeight: 700 }}>
            💱 מטבע תצוגה ראשי לתיק
          </label>
          <div style={{ display: "flex", gap: 8 }}>
            {[
              { id: "ILS", label: "₪ שקל ישראלי (ILS)" },
              { id: "USD", label: "$ דולר אמריקאי (USD)" }
            ].map(c => (
              <button
                key={c.id}
                type="button"
                onClick={() => setCur(c.id)}
                style={{
                  flex: 1, padding: "10px 8px", borderRadius: 10, fontSize: 13, fontWeight: 700,
                  border: `2px solid ${cur === c.id ? "#1435A9" : (darkMode ? "#334155" : "#CBD5E1")}`,
                  background: cur === c.id ? (darkMode ? "#172A52" : "#EEF4FF") : "transparent",
                  color: cur === c.id ? (darkMode ? "#93C5FD" : "#1435A9") : txt,
                  cursor: "pointer", transition: "all 0.15s ease"
                }}
              >
                {c.label}
              </button>
            ))}
          </div>
          <div style={{ fontSize: 11, color: muted, marginTop: 6 }}>
            כל שווי התיק, עלות הבסיס, והרווח/הפסד יחושבו ויוצגו במטבע שבחרת.
          </div>
        </div>

        {/* SECTION 2: Exchange rate */}
        <div style={{ marginBottom: 16, padding: "12px 14px", background: darkMode ? "#1E293B" : "#F8FAFC", borderRadius: 14 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
            <label style={{ fontSize: 12.5, color: txt, fontWeight: 700 }}>
              📈 שער המרה (1 דולר ב-₪)
            </label>
            <button
              type="button"
              className="st-ghost-btn"
              onClick={handleFetchRate}
              disabled={fetchingRate}
              style={{ fontSize: 11, padding: "3px 8px", margin: 0, height: "auto" }}
            >
              {fetchingRate ? "מעדכן..." : "🔄 רענן מהרשת"}
            </button>
          </div>
          <input
            className="st-input"
            type="number"
            step="0.01"
            value={rate}
            onChange={e => { setRate(e.target.value); setRateEdited(true); }}
            style={{ fontFamily: "'Roboto Mono', monospace" }}
          />
          <div style={{ fontSize: 11, color: muted, marginTop: 4 }}>
            משמש להמרת מניות שנקנו במטבע שונה ממטבע התצוגה.
          </div>
        </div>

        {/* SECTION 3: API Provider & Key */}
        <div style={{ marginBottom: 16, padding: "12px 14px", background: darkMode ? "#1E293B" : "#F8FAFC", borderRadius: 14 }}>
          <label style={{ display: "block", fontSize: 12.5, color: txt, marginBottom: 8, fontWeight: 700 }}>
            📡 ספק נתוני מניות ומפתח API
          </label>
          <div style={{ display: "flex", gap: 8, marginBottom: 10 }}>
            {[
              { id: "finnhub", name: "Finnhub (מומלץ)" },
              { id: "alphavantage", name: "Alpha Vantage" },
              { id: "fmp", name: "FMP" }
            ].map(p => (
              <button
                key={p.id}
                type="button"
                onClick={() => { setProvider(p.id); setTestResult(null); }}
                style={{
                  flex: 1, padding: "7px 6px", borderRadius: 10, fontSize: 11.5, fontWeight: 600,
                  border: `1.5px solid ${provider === p.id ? "#1435A9" : (darkMode ? "#334155" : "#CBD5E1")}`,
                  background: provider === p.id ? (darkMode ? "#172A52" : "#EEF4FF") : "transparent",
                  color: provider === p.id ? (darkMode ? "#93C5FD" : "#1435A9") : txt,
                  cursor: "pointer"
                }}
              >
                {p.name}
              </button>
            ))}
          </div>

          <input
            className="st-input"
            placeholder={provider === "finnhub" ? "הדבק מפתח Finnhub כאן..." : "הדבק API Key..."}
            value={apiKey}
            onChange={e => setApiKey(e.target.value)}
          />
          <div style={{ fontSize: 11, color: muted, marginTop: 6, lineHeight: 1.4 }}>
            💡 מפתח אישי חינמי מאפשר שליפת מחירי מניות אמינה ומהירה ישירות מהדפדפן.
            {provider === "finnhub" && (
              <span> ניתן להירשם תוך חצי דקה ב-<a href="https://finnhub.io/register" target="_blank" rel="noreferrer" style={{ color: "#1435A9", fontWeight: 700 }}>Finnhub.io</a> ולקבל מפתח בחינם.</span>
            )}
          </div>
        </div>

        {testResult && (
          <div style={{
            padding: "10px 12px", borderRadius: 10, marginBottom: 14, fontSize: 13, fontWeight: 600,
            background: testResult.ok ? (darkMode ? "#064E3B" : "#DCFCE7") : (darkMode ? "#7F1D1D" : "#FEE2E2"),
            color: testResult.ok ? (darkMode ? "#6EE7B7" : "#166534") : (darkMode ? "#FCA5A5" : "#991B1B")
          }}>
            {testResult.msg}
          </div>
        )}

        <div style={{ display: "flex", gap: 10, marginBottom: 10 }}>
          <button
            type="button"
            className="st-export-btn"
            onClick={handleTest}
            disabled={testing}
            style={{ flex: 1, marginTop: 0 }}
          >
            {testing ? "בודק..." : "בדוק חיבור API"}
          </button>
          <button
            type="button"
            className="st-primary-btn"
            onClick={handleSave}
            style={{ flex: 1 }}
          >
            <Check size={18} /> שמור הגדרות
          </button>
        </div>
        <button className="st-ghost-btn" onClick={onClose} style={{ marginTop: 0 }}>סגור</button>
      </div>
    </>
  );
}

// ---- Main Portfolio Tracker Page ----
function PortfolioTrackerPage({ onBackToHome, darkMode, setDarkMode }) {
  const s = getStyles(darkMode);
  const bg    = darkMode ? "#0A0F1D" : "#F0F4F8";
  const surf  = darkMode ? "#111827" : "#FFFFFF";
  const brd   = darkMode ? "#1E293B" : "#E2E8F0";
  const txt   = darkMode ? "#F8FAFC" : "#0F172A";
  const muted = darkMode ? "#94A3B8" : "#64748B";

  // State
  const [holdings, setHoldings]                 = useState([]);
  const [loaded, setLoaded]                     = useState(false);
  const [showModal, setShowModal]               = useState(false);
  const [showApiSettings, setShowApiSettings]   = useState(false);
  const [editTarget, setEditTarget]             = useState(null);
  const [fetching, setFetching]                 = useState(false);
  const [toasts, setToasts]                     = useState([]);
  const [showChart, setShowChart]               = useState(true);
  const [confirmDelete, setConfirmDelete]       = useState(null);
  const [displayCurrency, setDisplayCurrency]   = useState(() => localStorage.getItem(PORTFOLIO_CURRENCY_K) || "USD");
  const [usdIlsRate, setUsdIlsRate]             = useState(() => Number(localStorage.getItem(PORTFOLIO_RATE_K)) || APP_CONFIG.fallbackUsdIls);

  // Background fetch fresh exchange rate
  useEffect(() => {
    fetchExchangeRate().then(rate => {
      if (rate && Number(rate) > 0) setUsdIlsRate(rate);
    }).catch(() => {});
  }, []);

  // Ref that always mirrors current holdings — safe to read inside async functions
  const holdingsRef = useRef([]);
  useEffect(() => { holdingsRef.current = holdings; }, [holdings]);

  // Toast helper
  const addToast = (msg, type = "success") => {
    const id = uid();
    setToasts(t => [...t, { id, msg, type }]);
    setTimeout(() => setToasts(t => t.filter(x => x.id !== id)), 3500);
  };

  // Load from localStorage
  useEffect(() => {
    try {
      const raw = localStorage.getItem(PORTFOLIO_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      setHoldings(parsed);
      holdingsRef.current = parsed;
      setLoaded(true);
      if (parsed.length > 0) {
        const anyStale = parsed.some(h => !getCached(h.symbol));
        if (anyStale) setTimeout(() => refreshPrices(true), 200);
      }
    } catch {
      setLoaded(true);
    }
  }, []);

  // Persist to localStorage
  useEffect(() => {
    if (loaded) {
      try { localStorage.setItem(PORTFOLIO_KEY, JSON.stringify(holdings)); }
      catch {}
    }
  }, [holdings, loaded]);

  // Refresh prices — reads holdingsRef so it's never stale
  async function refreshPrices(silent = false) {
    if (fetching) return;
    const snapshot = holdingsRef.current;
    if (!snapshot || snapshot.length === 0) {
      if (!silent) addToast("ℹ️ אין מניות בתיק לעדכון", "warn");
      return;
    }

    setFetching(true);
    const results = { ok: 0, fail: [], cached: 0 };

    const updated = await Promise.all(
      snapshot.map(async h => {
        try {
          const { price, prevClose, currency, fromCache } = await fetchQuote(h.symbol, !silent);
          if (fromCache) results.cached++;
          else results.ok++;
          return { id: h.id, currentPrice: price, prevClose, priceCurrency: currency, lastUpdated: Date.now() };
        } catch {
          results.fail.push(h.symbol);
          return null; // null = failed, keep original
        }
      })
    );

    // Merge fetched prices back into current holdings (safe against concurrent edits)
    setHoldings(hs => hs.map(h => {
      const fetched = updated.find(u => u && u.id === h.id);
      if (!fetched) return h;
      return { ...h, currentPrice: fetched.currentPrice, prevClose: fetched.prevClose, priceCurrency: fetched.priceCurrency, lastUpdated: fetched.lastUpdated };
    }));
    setFetching(false);

    if (!silent) {
      const total = snapshot.length;
      if (results.fail.length === 0) {
        addToast(`✅ מחירים עודכנו בהצלחה (${results.ok} נשלפו, ${results.cached} מ-Cache)`, "success");
      } else if (results.ok > 0 || results.cached > 0) {
        addToast(`⚠️ עודכנו ${results.ok + results.cached} מניות. נכשל עבור: ${results.fail.join(", ")}`, "warn");
      } else {
        const { key } = getApiConfig();
        if (!key) {
          addToast("💡 להפעלת עדכון אוטומטי יציב, הגדר מפתח חינמי בהגדרות ⚙️ (או עדכן מחירים ידנית בטבלה)", "warn");
        } else {
          addToast("❌ שליפת המחירים נכשלה. בדוק את חיבור האינטרנט או תקינות המפתח בהגדרות ⚙️", "error");
        }
      }
    }
  }

  // Add / Save holding
  const handleSave = (holding) => {
    if (editTarget && editTarget.id) {
      setCached(holding.symbol, holding.currentPrice, holding.prevClose, holding.priceCurrency);
      setHoldings(hs => hs.map(h => h.id === holding.id ? { ...holding, lastUpdated: Date.now() } : h));
      addToast("✅ המניה עודכנה בהצלחה");
    } else {
      if (holding.currentPrice) {
        setCached(holding.symbol, holding.currentPrice, holding.prevClose, holding.priceCurrency);
      }
      setHoldings(hs => [...hs, holding]);
      addToast("✅ המניה נוספה לתיק");
      // Auto-fetch price for newly added holding
      setTimeout(() => {
        fetchQuote(holding.symbol)
          .then(({ price, prevClose, currency }) => {
            setHoldings(hs => hs.map(h => h.id === holding.id
              ? { ...h, currentPrice: price, prevClose, priceCurrency: currency, lastUpdated: Date.now() }
              : h
            ));
          })
          .catch(() => {});
      }, 400);
    }
    setShowModal(false);
    setEditTarget(null);
  };

  // Open edit modal from the table's ✏️ button
  const handleEdit = (holding) => {
    setEditTarget(holding);
    setShowModal(true);
  };

  // Inline price update — called directly from StockTable on blur/Enter
  const handleInlinePriceUpdate = (patch) => {
    const h = holdingsRef.current.find(x => x.id === patch.id);
    if (!h) return;
    setCached(h.symbol, patch.currentPrice, h.prevClose, h.priceCurrency || "USD");
    setHoldings(hs => hs.map(x => x.id === patch.id ? { ...x, currentPrice: patch.currentPrice, lastUpdated: Date.now() } : x));
    addToast(`✏️ מחיר ${h.symbol} עודכן בהצלחה`, "success");
  };

  // Delete holding
  const handleDelete = (id) => {
    setHoldings(hs => hs.filter(h => h.id !== id));
    setConfirmDelete(null);
    addToast("🗑️ המניה נמחקה מהתיק");
  };

  // Export CSV
  const exportCSV = () => {
    const curSym = displayCurrency === "ILS" ? "ILS" : "USD";
    const headers = ["Symbol","Purchase Currency","Buy Date","Quantity",`Buy Price (${curSym})`,`Fees (${curSym})`,`Current Price (${curSym})`,`Cost Basis (${curSym})`,`Market Value (${curSym})`,`P/L (${curSym})`,"P/L %",`Daily Change (${curSym})`];
    const rows = holdings.map(h => {
      const c = calcHolding(h, displayCurrency, usdIlsRate);
      return [h.symbol, h.currency || "USD", h.buyDate, h.quantity, c.buyPriceDisp.toFixed(2), feeToDisplay(h, displayCurrency, usdIlsRate).toFixed(2), c.curPriceDisp.toFixed(2),
              c.costBasis.toFixed(2), c.marketValue.toFixed(2), c.plDollar.toFixed(2),
              c.plPercent.toFixed(2), c.dailyDollar.toFixed(2)];
    });
    const csv = [headers, ...rows].map(r => r.map(c => `"${String(c).replace(/"/g, '""')}"`).join(",")).join("\r\n");
    const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8" });
    const url  = URL.createObjectURL(blob);
    const a    = document.createElement("a");
    a.href = url; a.download = `portfolio_${displayCurrency}_${todayISO()}.csv`; a.click();
    URL.revokeObjectURL(url);
    addToast("📥 קובץ CSV יוצא בהצלחה");
  };

  // Export PDF (simple text via jsPDF)
  const exportPDF = async () => {
    if (!window.jspdf) { addToast("📄 ספריית PDF לא נטענה", "warn"); return; }
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF({ orientation: "landscape" });
    doc.setFont("helvetica", "bold");
    doc.setFontSize(14);
    doc.text(`Portfolio Report (${displayCurrency}) - ${todayISO()}`, 14, 16);

    const { totalValue, totalPL, totalPLPct, totalDaily } = calcPortfolio(holdings, displayCurrency, usdIlsRate);
    doc.setFontSize(10);
    doc.setFont("helvetica", "normal");
    doc.text(`Total Value: ${fmtCur(totalValue, displayCurrency)}  |  P/L: ${fmtCur(totalPL, displayCurrency)} (${fmtPct(totalPLPct)})  |  Daily: ${fmtCur(totalDaily, displayCurrency)}  |  Rate: 1 USD = ${usdIlsRate} ILS`, 14, 24);

    const cols = ["Symbol","Qty","Buy","Current","Value","P/L","P/L %","Daily"];
    const data = holdings.map(h => {
      const c = calcHolding(h, displayCurrency, usdIlsRate);
      return [h.symbol, h.quantity, fmtCur(c.buyPriceDisp, displayCurrency), fmtCur(c.curPriceDisp, displayCurrency),
              fmtCur(c.marketValue, displayCurrency), fmtCur(c.plDollar, displayCurrency), fmtPct(c.plPercent), fmtCur(c.dailyDollar, displayCurrency)];
    });

    let y = 34;
    const colW = [20, 12, 22, 22, 26, 26, 18, 22];
    const startX = 14;

    doc.setFont("helvetica", "bold");
    cols.forEach((c, i) => {
      const x = colW.slice(0, i).reduce((a, b) => a + b, startX);
      doc.text(c, x, y);
    });
    y += 2;
    doc.line(14, y, 280, y);
    y += 5;

    doc.setFont("helvetica", "normal");
    data.forEach(row => {
      if (y > 190) { doc.addPage(); y = 20; }
      row.forEach((cell, i) => {
        const x = colW.slice(0, i).reduce((a, b) => a + b, startX);
        doc.text(String(cell), x, y);
      });
      y += 7;
    });

    doc.save(`portfolio_${displayCurrency}_${todayISO()}.pdf`);
    addToast("📄 קובץ PDF יוצא בהצלחה");
  };

  return (
    <div style={{ ...s.page, background: bg }}>
      <div style={{ ...s.phone }}>
        {/* Top Bar */}
        <div style={s.topbar}>
          <button className="st-icon-btn" onClick={() => onBackToHome("landing")}>
            <ArrowLeft size={18} />
          </button>
          <div style={s.brandRow}>
            <div style={s.brandDot} />
            <span style={s.brandText}>תיק השקעות</span>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 7 }}>
            {/* Quick Currency Switcher Chip */}
            <button
              onClick={() => {
                const next = displayCurrency === "USD" ? "ILS" : "USD";
                setDisplayCurrency(next);
                localStorage.setItem(PORTFOLIO_CURRENCY_K, next);
                addToast(`מטבע תצוגה: ${next === "ILS" ? "שקלים (₪)" : "דולרים ($)"}`, "success");
              }}
              title="החלף מטבע תצוגה מהיר"
              style={{
                padding: "4px 8px", fontSize: 11.5, fontWeight: 800, cursor: "pointer",
                background: darkMode ? "#172A52" : "#EEF4FF",
                border: `1.5px solid ${darkMode ? '#3B82F6' : '#1435A9'}`,
                color: darkMode ? "#93C5FD" : "#1435A9",
                borderRadius: 8, transition: "all 0.15s ease"
              }}
            >
              {displayCurrency === "ILS" ? "₪ ILS" : "$ USD"}
            </button>
            <button className="st-icon-btn" onClick={() => setShowApiSettings(true)} title="הגדרות תיק (מטבע, שער, API)">
              <Settings2 size={16} />
            </button>
            <button className="st-icon-btn" onClick={() => setDarkMode(!darkMode)} title={darkMode ? "מצב יום" : "מצב לילה"}>
              {darkMode ? <Sun size={16} /> : <Moon size={16} />}
            </button>
            <button
              className="st-icon-btn"
              onClick={() => refreshPrices(false)}
              disabled={fetching}
              title="רענן מחירים"
              style={{ color: fetching ? muted : "#1435A9", position: "relative" }}
            >
              {fetching
                ? <span style={{ display: "inline-block", animation: "spin 1s linear infinite", fontSize: 16 }}>⟳</span>
                : <TrendingUp size={16} />}
            </button>
          </div>
        </div>

        {/* Refresh label */}
        {fetching && (
          <div style={{ background: darkMode ? "#172B54" : "#EEF4FF", color: darkMode ? "#93C5FD" : "#1435A9", fontSize: 12, textAlign: "center", padding: "6px 0", fontWeight: 600 }}>
            ⏳ מעדכן מחירים מהשוק...
          </div>
        )}

        {/* Body */}
        <div style={{ ...s.body, paddingBottom: 100 }}>
          <div className="st-view-animate">
            {/* Summary KPI */}
            <PortfolioSummary
              holdings={holdings}
              darkMode={darkMode}
              displayCurrency={displayCurrency}
              usdIlsRate={usdIlsRate}
            />

            {/* Chart toggle */}
            {holdings.length > 0 && (
              <>
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 10 }}>
                  <div style={{ fontWeight: 700, fontSize: 14, color: txt }}>פיזור גרפי</div>
                  <button className="st-icon-btn" onClick={() => setShowChart(v => !v)} style={{ width: 30, height: 30, fontSize: 12 }}>
                    {showChart ? "▲" : "▼"}
                  </button>
                </div>
                {showChart && (
                  <PortfolioAllocationChart
                    holdings={holdings}
                    darkMode={darkMode}
                    displayCurrency={displayCurrency}
                    usdIlsRate={usdIlsRate}
                  />
                )}
              </>
            )}

            {/* Refresh button */}
            {holdings.length > 0 && (
              <button
                className="st-export-btn"
                onClick={() => refreshPrices(false)}
                disabled={fetching}
                style={{ marginBottom: 12, marginTop: 0, borderColor: darkMode ? "#254179" : "#BFDBFE", color: darkMode ? "#93C5FD" : "#1435A9" }}
              >
                <TrendingUp size={16} />
                {fetching ? "מעדכן מחירים..." : "רענן מחירים מהשוק"}
              </button>
            )}

            {/* Table */}
            <div style={{ fontWeight: 700, fontSize: 14, color: txt, marginBottom: 10 }}>
              פירוט אחזקות ({holdings.length})
            </div>
            <StockTable
              holdings={holdings}
              onEdit={handleEdit}
              onInlineEdit={handleInlinePriceUpdate}
              onDelete={(id) => setConfirmDelete(id)}
              darkMode={darkMode}
              displayCurrency={displayCurrency}
              usdIlsRate={usdIlsRate}
            />

            {/* Export buttons */}
            {holdings.length > 0 && (
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginTop: 8 }}>
                <button className="st-export-btn" onClick={exportCSV} style={{ marginTop: 0 }}>
                  <Download size={16} /> ייצוא CSV
                </button>
                <button className="st-export-btn" onClick={exportPDF} style={{ marginTop: 0 }}>
                  <Download size={16} /> ייצוא PDF
                </button>
              </div>
            )}

            {/* Last update note */}
            {holdings.length > 0 && (
              <div style={{ fontSize: 11, color: muted, textAlign: "center", marginTop: 14, lineHeight: 1.6 }}>
                שער המרה פעיל: 1 USD = ₪{usdIlsRate}. ניתן לשינוי בהגדרות ⚙️.<br />
                לחץ על מחיר בטבלה לעריכה ידנית.
              </div>
            )}
          </div>
        </div>

        {/* FAB – Add Stock */}
        <div style={{ position: "fixed", bottom: 24, left: "50%", transform: "translateX(-50%)", zIndex: 30, maxWidth: 460, width: "100%" }}>
          <button
            className="st-fab"
            onClick={() => { setEditTarget(null); setShowModal(true); }}
            style={{ position: "absolute", bottom: 0, left: 20, animation: "pulse 2s infinite" }}
            title="הוסף מניה"
          >
            <Plus size={24} />
          </button>
        </div>
      </div>

      {/* Modal */}
      {showModal && (
        <AddStockModal
          onClose={() => { setShowModal(false); setEditTarget(null); }}
          onSave={handleSave}
          editHolding={editTarget?.id ? editTarget : null}
          darkMode={darkMode}
          defaultCurrency={displayCurrency}
          usdIlsRate={usdIlsRate}
        />
      )}

      {/* Settings Modal (Currency + Exchange Rate + API) */}
      {showApiSettings && (
        <PortfolioSettingsModal
          onClose={() => setShowApiSettings(false)}
          onSave={() => refreshPrices(false)}
          darkMode={darkMode}
          displayCurrency={displayCurrency}
          setDisplayCurrency={setDisplayCurrency}
          usdIlsRate={usdIlsRate}
          setUsdIlsRate={setUsdIlsRate}
        />
      )}

      {/* Delete confirmation sheet */}
      {confirmDelete && (
        <>
          <div className="st-sheet-backdrop" onClick={() => setConfirmDelete(null)} />
          <div className="st-sheet" style={{ background: surf }}>
            <div style={{ textAlign: "center", padding: "10px 0 6px" }}>
              <div style={{ fontSize: 36, marginBottom: 12 }}>🗑️</div>
              <div style={{ fontWeight: 800, fontSize: 17, color: txt, marginBottom: 8 }}>מחיקת מניה</div>
              <div style={{ fontSize: 14, color: muted, marginBottom: 20 }}>האם אתה בטוח? הפעולה לא ניתנת לביטול.</div>
              <button className="st-primary-btn" style={{ background: "#EF4444" }} onClick={() => handleDelete(confirmDelete)}>
                <Trash2 size={16} /> כן, מחק
              </button>
              <button className="st-ghost-btn" onClick={() => setConfirmDelete(null)}>ביטול</button>
            </div>
          </div>
        </>
      )}

      {/* Toasts */}
      <PortfolioToast toasts={toasts} />

      {/* Spin animation */}
      <style>{`@keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }`}</style>
    </div>
  );
}
