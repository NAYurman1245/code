const { JSDOM } = require('jsdom'); const fs = require('fs'); const path = require('path');
const bundle = fs.readFileSync('bundle.test.js','utf8');
const reactSrc = fs.readFileSync('../node_modules/react/umd/react.development.js','utf8');
const domSrc = fs.readFileSync('../node_modules/react-dom/umd/react-dom.development.js','utf8');

const makeFirebase = require('./fakefb.js');
async function run(name, seed, fn, opts = {}) {
  const dom = new JSDOM('<!DOCTYPE html><body><div id="root"></div></body>', { runScripts: 'outside-only', url: 'http://localhost/', pretendToBeVisual: true });
  const w = dom.window; const errors = [];
  w.console.error = (...a) => errors.push(a.join(' ').slice(0,300));
  w.console.warn = () => {};
  w.fetch = () => Promise.reject(new Error('offline'));
  w.scrollTo = () => {}; w.alert = (m)=>{ w.__alerts=(w.__alerts||[]).concat(m) }; w.confirm = ()=>true;
  w.requestAnimationFrame = (cb)=>setTimeout(cb,0);
  w.HTMLCanvasElement.prototype.getContext = () => ({ clearRect(){}, save(){}, restore(){}, translate(){}, rotate(){}, fillRect(){} });
  for (const [k,v] of Object.entries(seed||{})) w.localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v));
  if (opts.fb) { w.firebase = opts.fb.fb; w.FIREBASE_CONFIG = { apiKey: 'test' }; w.ADMIN_EMAILS = opts.admins || []; }
  w.eval(reactSrc); w.eval(domSrc);
  w.eval(bundle.replace(/const root = ReactDOM\.createRoot[\s\S]*?root\.render\([\s\S]*?\);\s*$/, 'window.__root = ReactDOM.createRoot(document.getElementById("root")); window.__App = App; window.APP_CONFIG = APP_CONFIG; window.__Gate = AuthGate;'));
  const act = async (f) => { await f(); await new Promise(r=>setTimeout(r,80)); };
  await new Promise(r=>setTimeout(r,0));
  // render using the window's React
  const h = w.React.createElement;
  await w.eval('(async()=>{})()');
  await act(async () => { w.__root.render(h(w.__Gate, null, h(w.__App))); });
  await new Promise(r=>setTimeout(r,50));
  await act(async () => { await new Promise(r=>setTimeout(r,opts.wait||150)); });
  try { await fn(w, act); console.log('PASS', name); }
  catch (e) { console.log('FAIL', name, '-', e.message); process.exitCode = 1; }
  if (errors.length) { console.log('  console.error:', errors.slice(0,3)); process.exitCode = 1; }
  w.close();
}
const flush = (act, ms=60) => act(async()=>{ await new Promise(r=>setTimeout(r,ms)); });
const click = async (act, w, el) => { await act(async()=>{ el.dispatchEvent(new w.MouseEvent('click',{bubbles:true})); }); await flush(act); };
const byText = (w, sel, txt) => [...w.document.querySelectorAll(sel)].find(e => e.textContent.includes(txt));

(async () => {
  // ---------- pure logic ----------
  await run('logic helpers', {}, async (w) => {
    const t = (code) => w.eval(code);
    if (t('shiftMinutes("09:00","17:00",30)') !== 450) throw new Error('shiftMinutes');
    if (t('shiftMinutes("22:00","06:00",0)') !== 480) throw new Error('overnight');
    if (t('normalizePhoneForWhatsApp("050-123-4567")') !== '972501234567') throw new Error('phone 1');
    if (t('normalizePhoneForWhatsApp("+972 (0)50 123 4567")') !== '972501234567') throw new Error('phone 2 ' + t('normalizePhoneForWhatsApp("+972 (0)50 123 4567")'));
    if (t('normalizePhoneForWhatsApp("00972501234567")') !== '972501234567') throw new Error('phone 3');
    if (t('daysBetween(new Date(2026,9,24), new Date(2026,9,26))') !== 2) throw new Error('daysBetween fall-back DST');
    if (t('daysBetween(new Date(2026,2,26), new Date(2026,2,28))') !== 2) throw new Error('daysBetween spring DST');
    if (t('escapeHtml("<a href=\\"x\\">&")') !== '&lt;a href=&quot;x&quot;&gt;&amp;') throw new Error('escape');
    if (t('resolveDebtAmountInput("+50", 100)') !== 150) throw new Error('debt delta');
    const pf = t('calcPortfolio([{quantity:10,buyPrice:100,fees:0,currency:"USD",currentPrice:110,prevClose:100}],"USD",3.7)');
    if (Math.round(pf.totalPL) !== 100 || Math.round(pf.totalValue) !== 1100) throw new Error('portfolio calc');
  });

  // ---------- pages render with empty / seeded storage ----------
  await run('landing (empty storage)', {}, async (w) => {
    if (!w.document.body.textContent.includes('המרכז הפיננסי')) throw new Error('landing not rendered');
  });
  const today = new Date(); const ym = `${today.getFullYear()}-${String(today.getMonth()+1).padStart(2,'0')}`;
  const seedShifts = [{ id:'s1', date: ym+'-02', start:'09:00', end:'17:00', breakMin:30, rate:40, travel:20, jobId:'job1', mins:450, notes:'', isFavorite:false }];
  await run('landing shows stale-free data after seeding', { 'shift-tracker:entries': seedShifts, 'finance-app:debts': [{id:'d1',type:'i_owe',amount:120,isPaid:false,person:'דנה',date:ym+'-01'}] }, async (w) => {
    const txt = w.document.body.textContent;
    if (!txt.includes('120.00')) throw new Error('debt total missing: ' + txt.slice(0,200));
  });
  await run('salaries page', { 'finance-app:currentPage':'salaries', 'shift-tracker:entries': seedShifts, 'shift-tracker:jobs':[{id:'job1',name:'מסעדה',rate:40,travel:20}] }, async (w) => {
    if (!w.document.body.textContent.includes('יומן משמרות')) throw new Error('no salaries page');
    // 7.5h*40 + 20 = 320
    if (!w.document.body.textContent.includes('320.00')) throw new Error('pay not 320');
  });
  await run('finances page: no fake demo data', { 'finance-app:currentPage':'finances' }, async (w) => {
    const txt = w.document.body.textContent;
    if (txt.includes('17,850')) throw new Error('demo data present (net worth 17,850)');
    if (!txt.includes('0.00')) throw new Error('expected empty net worth');
  });
  await run('portfolio page', { 'finance-app:currentPage':'portfolio', 'portfolio-tracker:holdings':[{id:'h1',symbol:'AAPL',currency:'USD',buyDate:'2026-01-01',quantity:10,buyPrice:100,fees:0,currentPrice:110,prevClose:105}] }, async (w) => {
    if (!w.document.body.textContent.includes('AAPL')) throw new Error('no holding');
    const circles = w.document.querySelectorAll('svg circle[stroke-dasharray]');
    if (circles.length !== 1) throw new Error('donut slices ' + circles.length);
    const dash = circles[0].getAttribute('stroke-dasharray').split(' ').map(Number);
    if (Math.abs(dash[0] + dash[1] - 2*Math.PI*70) > 0.01) throw new Error('donut dash pattern ' + dash);
    if (Number(circles[0].getAttribute('stroke-dashoffset')) !== 0 && Number(circles[0].getAttribute('stroke-dashoffset')) !== -0) throw new Error('donut offset');
  });

  // ---------- debt paid / reopen reverses exactly ----------
  await run('debt paid then reopened reverses balance + transaction', {
    'finance-app:currentPage':'finances',
    'finance-app:accounts':[{id:'a1',name:'עו״ש',type:'bank',balance:1000},{id:'a2',name:'מזומן',type:'cash',balance:50}],
    'finance-app:debts':[{id:'d1',type:'they_owe_me',amount:200,isPaid:false,person:'דנה',date:ym+'-01'}]
  }, async (w, act) => {
    const get = (k) => JSON.parse(w.localStorage.getItem(k) || 'null');
    const paidBtn = byText(w, 'button', 'שולם מלא'); if (!paidBtn) throw new Error('no paid button');
    await click(act, w, paidBtn);
    let accs = get('finance-app:accounts'), txs = get('finance-app:transactions');
    if (accs.find(a=>a.id==='a1').balance !== 1200) throw new Error('balance after pay ' + accs[0].balance);
    if (!txs || txs.length !== 1 || !txs[0].title) throw new Error('tx missing/blank title ' + JSON.stringify(txs));
    const reopen = byText(w, 'button', 'פתח מחדש'); if (!reopen) throw new Error('no reopen button');
    await click(act, w, reopen);
    accs = get('finance-app:accounts'); txs = get('finance-app:transactions');
    if (accs.find(a=>a.id==='a1').balance !== 1000) throw new Error('balance after reopen ' + accs[0].balance);
    if (txs.length !== 0) throw new Error('tx not removed');
  });

  // ---------- live shift stop: no 24h bug ----------
  await run('live shift stop saves real elapsed minutes', {
    'finance-app:currentPage':'salaries', 'shift-tracker:jobs':[{id:'job1',name:'מסעדה',rate:60,travel:0}],
    'pfh_liveshift': { startTime: Date.now() - 90*1000, jobId:'job1', rate:60, travel:0 }
  }, async (w, act) => {
    const stop = w.document.querySelector('.st-fab-stop'); if (!stop) throw new Error('no stop button');
    await click(act, w, stop);
    const shifts = JSON.parse(w.localStorage.getItem('shift-tracker:entries') || '[]');
    if (shifts.length !== 1) throw new Error('shifts ' + shifts.length);
    if (shifts[0].mins !== 2) throw new Error('mins=' + shifts[0].mins + ' (expected 2, old code gave 1440 when start==end minute)');
  });

  // ---------- CSV round trip ----------
  await run('CSV import (quoted fields, dedupe, header)', {
    'finance-app:currentPage':'salaries', 'shift-tracker:jobs':[{id:'job1',name:'מסעדה',rate:40,travel:0}]
  }, async (w, act) => {
    const statsTab = byText(w, 'button.st-tab', 'סטטיסטיקה'); await click(act, w, statsTab);
    const input = w.document.querySelector('input[type=file]'); if (!input) throw new Error('no file input');
    const csv = '\uFEFF"תאריך (YYYY-MM-DD)","התחלה","סיום","הפסקה (דקות)","שעות","תעריף","נסיעות","סה״כ ₪","מקום עבודה","הערות"\r\n' +
      '"2026-03-05","09:00","17:00","30","7:30","40","20","320","מסעדה","הערה, עם פסיק"\r\n' +
      '"2026-03-05","09:00","17:00","30","7:30","40","20","320","מסעדה","כפול"\r\n' +
      '"יום ד, 5 במרץ","09:00","17:00","0","8:00","40","0","320","מסעדה",""\r\n';
    const file = new w.File([csv], 'a.csv', { type: 'text/csv' });
    Object.defineProperty(input, 'files', { value: [file], configurable: true });
    await act(async()=>{ input.dispatchEvent(new w.Event('change', { bubbles: true })); await new Promise(r=>setTimeout(r,200)); });
    const shifts = JSON.parse(w.localStorage.getItem('shift-tracker:entries') || '[]');
    if (shifts.length !== 1) throw new Error('imported ' + shifts.length + ' alerts=' + JSON.stringify(w.__alerts));
    if (shifts[0].notes !== 'הערה, עם פסיק' || shifts[0].mins !== 450) throw new Error('bad row ' + JSON.stringify(shifts[0]));
  });

  // ---------- AddStockModal keeps focus (no remount per keystroke) ----------
  await run('add-stock inputs are not remounted while typing', { 'finance-app:currentPage':'portfolio' }, async (w, act) => {
    const fab = w.document.querySelector('.st-fab'); await click(act, w, fab);
    const before = w.document.querySelector('input[placeholder*="AAPL"]'); if (!before) throw new Error('no symbol input');
    const setter = Object.getOwnPropertyDescriptor(w.HTMLInputElement.prototype, 'value').set;
    for (const v of ['A','AA','AAP']) { await act(async()=>{ setter.call(before, v); before.dispatchEvent(new w.Event('input', { bubbles: true })); }); }
    const after = w.document.querySelector('input[placeholder*="AAPL"]');
    if (after !== before) throw new Error('input element was remounted -> focus lost');
    if (after.value !== 'AAP') throw new Error('value ' + after.value);
  });

  await run('live shift < 1 minute is not saved as 24h', {
    'finance-app:currentPage':'salaries', 'shift-tracker:jobs':[{id:'job1',name:'מסעדה',rate:60,travel:0}],
    'pfh_liveshift': { startTime: Date.now() - 20*1000, jobId:'job1', rate:60, travel:0 }
  }, async (w, act) => {
    // make sure start and end fall in the same clock minute (the case that produced 1440 minutes)
    const stop = w.document.querySelector('.st-fab-stop'); await click(act, w, stop);
    const shifts = JSON.parse(w.localStorage.getItem('shift-tracker:entries') || '[]');
    if (shifts.some(x => x.mins >= 1000)) throw new Error('24h shift saved: ' + shifts[0].mins);
    if (shifts.length !== 0) throw new Error('sub-minute shift should not be saved, got ' + shifts.length);
  });

  await run('landing refreshes data when returning from a sub-app', { 'finance-app:currentPage':'salaries' }, async (w, act) => {
    const ymNow = new Date().toISOString().slice(0,7);
    w.localStorage.setItem('shift-tracker:entries', JSON.stringify([{ id:'x', date: ymNow+'-02', start:'09:00', end:'17:00', breakMin:30, rate:40, travel:20, jobId:'job1', mins:450, notes:'', isFavorite:false }]));
    const home = byText(w, 'button', 'דף הבית'); await click(act, w, home);
    await act(async()=>{ await new Promise(r=>setTimeout(r,150)); });
    if (!w.document.body.textContent.includes('320.00')) throw new Error('landing shows stale data');
  });

  // ================= NEW: quotes / currency =================
  await run('Yahoo parser: previous close, agorot->ILS, unsupported currency', {}, async (w) => {
    const p = (j, sym) => w.eval(`parseYahooChart(${JSON.stringify(j)}, ${JSON.stringify(sym)})`);
    const us = p({ chart: { result: [{ meta: { regularMarketPrice: 110, currency: 'USD', chartPreviousClose: 90 }, indicators: { quote: [{ close: [95, 100, 110] }] } }] } }, 'AAPL');
    if (us.prevClose !== 100 || us.price !== 110 || us.currency !== 'USD') throw new Error('us ' + JSON.stringify(us));
    const il = p({ chart: { result: [{ meta: { regularMarketPrice: 5000, currency: 'ILA' }, indicators: { quote: [{ close: [4900, 5000] }] } }] } }, 'TEVA.TA');
    if (il.price !== 50 || il.prevClose !== 49 || il.currency !== 'ILS') throw new Error('ila ' + JSON.stringify(il));
    let threw = false; try { p({ chart: { result: [{ meta: { regularMarketPrice: 10, currency: 'EUR' } }] } }, 'SAP.DE'); } catch (e) { threw = true; }
    if (!threw) throw new Error('EUR should be rejected');
    if (p({ chart: {} }, 'X') !== null) throw new Error('bad json should give null');
  });
  await run('fetchQuote: cache, proxy fallback order, Finnhub, shared key', {}, async (w) => {
    const yahoo = (price) => ({ ok: true, json: async () => ({ chart: { result: [{ meta: { regularMarketPrice: price, currency: 'USD' }, indicators: { quote: [{ close: [price - 1, price] }] } }] } }) });
    const calls = [];
    w.fetch = async (url) => { calls.push(url); if (url.includes('allorigins')) throw new Error('down'); if (url.includes('corsproxy')) return yahoo(150); throw new Error('x'); };
    const q = await w.eval('fetchQuote("AAPL", true)');
    if (q.price !== 150 || q.prevClose !== 149) throw new Error('proxy fallback ' + JSON.stringify(q));
    if (!(calls[0].includes('allorigins') && calls[1].includes('corsproxy'))) throw new Error('order ' + calls.join(' | '));
    const n = calls.length;
    const q2 = await w.eval('fetchQuote("AAPL")');
    if (!q2.fromCache || calls.length !== n) throw new Error('cache not used');
    // admin proxy comes first
    w.eval('APP_CONFIG.quoteProxies = ["https://p.example/?u={url}"]');
    calls.length = 0; w.fetch = async (url) => { calls.push(url); return yahoo(160); };
    await w.eval('fetchQuote("MSFT", true)');
    if (!calls[0].startsWith('https://p.example/?u=')) throw new Error('custom proxy not first');
    // shared finnhub key
    w.eval('APP_CONFIG.sharedFinnhubKey = "KEY123"');
    calls.length = 0; w.fetch = async (url) => { calls.push(url); return { ok: true, json: async () => ({ c: 200, pc: 190 }) }; };
    const q3 = await w.eval('fetchQuote("NVDA", true)');
    if (q3.price !== 200 || q3.prevClose !== 190 || !calls[0].includes('finnhub.io') || !calls[0].includes('KEY123')) throw new Error('finnhub ' + JSON.stringify(q3) + calls[0]);
    // bad key falls back to Yahoo
    calls.length = 0; w.fetch = async (url) => { calls.push(url); if (url.includes('finnhub')) return { ok: false, status: 401 }; return yahoo(77); };
    const q4 = await w.eval('fetchQuote("TSLA", true)');
    if (q4.price !== 77) throw new Error('no fallback after bad key');
    // all fail -> error
    w.fetch = async () => { throw new Error('offline'); };
    let threw = false; try { await w.eval('fetchQuote("ZZZ", true)'); } catch (e) { threw = true; }
    if (!threw) throw new Error('should throw when everything fails');
  });
  await run('TASE holding (price in ILS) is valued correctly in USD and ILS', {}, async (w) => {
    const h = { quantity: 10, buyPrice: 40, currency: 'ILS', fees: 0, currentPrice: 50, prevClose: 49, priceCurrency: 'ILS' };
    const ils = w.eval(`calcHolding(${JSON.stringify(h)}, "ILS", 4)`);
    if (Math.round(ils.marketValue) !== 500 || Math.round(ils.costBasis) !== 400 || Math.round(ils.plDollar) !== 100) throw new Error('ILS view ' + JSON.stringify(ils));
    const usd = w.eval(`calcHolding(${JSON.stringify(h)}, "USD", 4)`);
    if (Math.round(usd.marketValue * 100) !== 12500) throw new Error('USD view ' + usd.marketValue);
    // rate change must NOT change the ILS value of an ILS-quoted stock
    const ils2 = w.eval(`calcHolding(${JSON.stringify(h)}, "ILS", 5)`);
    if (Math.round(ils2.marketValue) !== 500) throw new Error('ILS value moved with FX ' + ils2.marketValue);
  });
  await run('diagnostics report each source separately', {}, async (w) => {
    w.fetch = async (url) => { if (url.includes('er-api')) return { ok: true, json: async () => ({ rates: { ILS: 3.61 } }) }; if (url.includes('allorigins')) throw new Error('timeout'); return { ok: true, json: async () => ({ chart: { result: [{ meta: { regularMarketPrice: 5, currency: 'USD' }, indicators: { quote: [{ close: [4, 5] }] } }] } }) }; };
    const r = await w.eval('diagnoseQuoteSources("AAPL")');
    const names = r.map(x => x.name + ':' + x.ok).join(' | ');
    if (!r[0].ok || !r[0].detail.includes('3.6100')) throw new Error('fx ' + names);
    if (r.find(x => x.name.includes('allorigins')).ok) throw new Error('allorigins should be reported failing');
    if (!r.find(x => x.name.includes('corsproxy')).ok) throw new Error('corsproxy should pass: ' + names);
  });

  // ================= NEW: travel cap per day =================
  await run('travel cap is shared by shifts of the same day', {}, async (w) => {
    const shifts = [
      { date: '2026-03-05', start: '08:00', jobId: 'j', travel: 22.6 }, { date: '2026-03-05', start: '18:00', jobId: 'j', travel: 22.6 },
      { date: '2026-03-06', start: '08:00', jobId: 'j', travel: 10 }, { date: '2026-03-05', start: '10:00', jobId: 'other', travel: 22.6 }];
    w.shifts = shifts;
    const tot = w.eval('(() => { const m = effectiveTravelMap(window.shifts); return window.shifts.map(s => m.get(s)); })()');
    if (JSON.stringify([...tot]) !== JSON.stringify([22.6, 0, 10, 22.6])) throw new Error('perDay ' + JSON.stringify([...tot]));
    w.eval('APP_CONFIG.travelCapPerDay = false');
    const tot2 = w.eval('(() => { const m = effectiveTravelMap(window.shifts); return window.shifts.map(s => m.get(s)); })()');
    if (JSON.stringify([...tot2]) !== JSON.stringify([22.6, 22.6, 10, 22.6])) throw new Error('perShift ' + JSON.stringify([...tot2]));
  });

  // ================= NEW: savings goal moves money, tx accounts =================
  await run('savings deposit moves money from the account (net worth unchanged) and logs a tx', {
    'finance-app:currentPage': 'finances',
    'finance-app:accounts': [{ id: 'a1', name: 'עו״ש', type: 'bank', balance: 1000 }],
    'finance-app:savingsGoals': [{ id: 'g1', name: 'חופשה', targetAmount: 5000, currentAmount: 100, icon: '✈️', color: '#1435A9' }]
  }, async (w, act) => {
    const get = (k) => JSON.parse(w.localStorage.getItem(k) || 'null');
    await click(act, w, byText(w, 'button', 'קופות חיסכון') || byText(w, 'div', 'קופות חיסכון'));
    const depBtn = [...w.document.querySelectorAll('button')].find(b => /הפקד/.test(b.textContent) && !/לקופה/.test(b.textContent)) || byText(w, 'button', 'הפקד');
    if (!depBtn) throw new Error('no deposit button');
    await click(act, w, depBtn);
    const input = w.document.querySelector('input[placeholder="0"]');
    const setter = Object.getOwnPropertyDescriptor(w.HTMLInputElement.prototype, 'value').set;
    await act(async () => { setter.call(input, '300'); input.dispatchEvent(new w.Event('input', { bubbles: true })); });
    await click(act, w, byText(w, 'button', 'אישור הפקדה'));
    if (get('finance-app:accounts')[0].balance !== 700) throw new Error('account ' + get('finance-app:accounts')[0].balance);
    if (get('finance-app:savingsGoals')[0].currentAmount !== 400) throw new Error('goal ' + get('finance-app:savingsGoals')[0].currentAmount);
    const tx = get('finance-app:transactions');
    if (!tx || tx.length !== 1 || tx[0].type !== 'expense' || tx[0].accountId !== 'a1') throw new Error('tx ' + JSON.stringify(tx));
  });

  // ================= NEW: cloud (fake Firebase) =================
  const U1 = { uid: 'u1', email: 'user1@gmail.com', displayName: 'User One', emailVerified: true, photoURL: '' };
  const ADMIN = { uid: 'adm', email: 'admin@gmail.com', displayName: 'Admin', emailVerified: true, photoURL: '' };
  await run('cloud: signed-out shows login; local data is not shown', { 'shift-tracker:entries': [{ id: 'x', date: '2026-01-01', start: '09:00', end: '10:00', mins: 60, rate: 10, jobId: 'j' }] }, async (w) => {
    const t = w.document.body.textContent;
    if (!t.includes('התחברות עם Google')) throw new Error('no login button: ' + t.slice(0, 120));
    if (!t.includes('נגישים למנהל')) throw new Error('privacy notice missing');
  }, { fb: makeFirebase(null) });

  { const fx = makeFirebase(U1);
    fx.store.set('users/u1/kv/shift-tracker:entries', { key: 'shift-tracker:entries', value: JSON.stringify([{ id: 's', date: new Date().toISOString().slice(0,7) + '-02', start: '09:00', end: '17:00', mins: 480, rate: 50, travel: 0, jobId: 'job1' }]) });
    await run('cloud: signed-in user gets own cloud data; changes sync back; secrets stay local', { 'portfolio-tracker:apiKey': 'SECRET', 'finance-app:currentPage': 'landing' }, async (w, act) => {
      const t = w.document.body.textContent;
      if (!t.includes('user1@gmail.com')) throw new Error('user row missing');
      if (!t.includes('400.00')) throw new Error('cloud shifts not loaded: ' + t.slice(0, 300));
      if (t.includes('ניהול')&& t.includes('⚙️ ניהול')) throw new Error('normal user sees admin button');
      w.localStorage.setItem('finance-app:debts', JSON.stringify([{ id: 'd', type: 'i_owe', amount: 5, isPaid: false, person: 'x', date: '2026-01-01' }]));
      w.localStorage.setItem('portfolio-tracker:apiKey', 'SECRET2');
      await act(async () => { await new Promise(r => setTimeout(r, 1800)); });
      if (!fx.store.has('users/u1/kv/finance-app:debts')) throw new Error('debts not synced; log=' + JSON.stringify(fx.log.slice(-4)));
      if ([...fx.store.keys()].some(k => k.includes('apiKey'))) throw new Error('API key leaked to cloud');
      w.localStorage.removeItem('finance-app:debts');
      await act(async () => { await new Promise(r => setTimeout(r, 1800)); });
      if (fx.store.has('users/u1/kv/finance-app:debts')) throw new Error('delete not synced');
      if (!fx.store.get('users/u1') || fx.store.get('users/u1').email !== 'user1@gmail.com') throw new Error('profile not created');
    }, { fb: fx, admins: ['admin@gmail.com'], wait: 400 }); }

  { const fx = makeFirebase(U1);
    fx.store.set('users/u1', { uid: 'u1', email: 'user1@gmail.com', disabled: true });
    await run('cloud: disabled user is blocked', {}, async (w) => {
      if (!w.document.body.textContent.includes('הושעתה')) throw new Error('not blocked');
    }, { fb: fx }); }

  { const fx = makeFirebase(ADMIN);
    fx.store.set('users/u1', { uid: 'u1', email: 'user1@gmail.com', name: 'User One', disabled: false });
    fx.store.set('users/u1/kv/finance-app:accounts', { key: 'finance-app:accounts', value: JSON.stringify([{ id: 'a', type: 'bank', balance: 1234 }]) });
    await run('admin: sees admin button, lists users, opens a user summary, disables, edits config', {}, async (w, act) => {
      const adminBtn = byText(w, 'button', 'ניהול'); if (!adminBtn) throw new Error('admin button missing');
      await click(act, w, adminBtn);
      await act(async () => { await new Promise(r => setTimeout(r, 200)); });
      if (!w.document.body.textContent.includes('user1@gmail.com')) throw new Error('users not listed: ' + w.document.body.textContent.slice(0, 200));
      const row = [...w.document.querySelectorAll('div')].filter(d => d.style.cursor === 'pointer' && d.textContent.includes('user1@gmail.com')).pop(); if (!row) throw new Error('user row not found'); await click(act, w, row);
      await act(async () => { await new Promise(r => setTimeout(r, 200)); });
      if (!w.document.body.textContent.includes('1,234.00')) throw new Error('summary missing balance: ' + w.document.body.textContent.replace(/\s+/g,' ').slice(-500));
      await click(act, w, byText(w, 'button', 'השעה משתמש'));
      if (fx.store.get('users/u1').disabled !== true) throw new Error('disable not saved');
      // config tab
      await click(act, w, byText(w, 'button', '← חזרה') || byText(w, 'button', 'חזרה לרשימה'));
      await click(act, w, byText(w, 'button', 'הגדרות אתר'));
      await act(async () => { await new Promise(r => setTimeout(r, 150)); });
      const ann = w.document.querySelector('input[placeholder*="טקסט ההודעה"]');
      const setter = Object.getOwnPropertyDescriptor(w.HTMLInputElement.prototype, 'value').set;
      await act(async () => { setter.call(ann, 'שדרוג בערב'); ann.dispatchEvent(new w.Event('input', { bubbles: true })); });
      await click(act, w, byText(w, 'button', 'שמור והחל'));
      const saved = fx.store.get('config/app');
      if (!saved || saved.announcement.text !== 'שדרוג בערב') throw new Error('config not saved ' + JSON.stringify(saved));
      if (w.eval('APP_CONFIG.announcement.text') !== 'שדרוג בערב') throw new Error('config not applied locally');
    }, { fb: fx, admins: ['admin@gmail.com'], wait: 400 }); }

  { const fx = makeFirebase(U1);
    fx.store.set('config/app', { maintenance: { on: true, message: 'חוזרים ב-20:00' } });
    await run('maintenance mode blocks normal users', {}, async (w) => {
      if (!w.document.body.textContent.includes('חוזרים ב-20:00')) throw new Error('maintenance not shown');
    }, { fb: fx, admins: ['admin@gmail.com'], wait: 400 }); }
  { const fx = makeFirebase(ADMIN);
    fx.store.set('config/app', { maintenance: { on: true, message: 'x' }, features: { portfolio: false }, announcement: { text: 'הודעה לכולם', level: 'info' } });
    await run('admin bypasses maintenance; feature flags + announcement apply', {}, async (w) => {
      const t = w.document.body.textContent;
      if (t.includes('האתר בתחזוקה')) throw new Error('admin blocked by maintenance');
      if (!t.includes('הודעה לכולם')) throw new Error('announcement missing');
    }, { fb: fx, admins: ['admin@gmail.com'], wait: 400 }); }
  { const fx = makeFirebase(U1);
    fx.store.set('config/app', { features: { portfolio: false, finances: true, salaries: true } });
    await run('disabled module is hidden from normal users', {}, async (w) => {
      const t = w.document.body.textContent;
      if (t.includes('תיק השקעות')) throw new Error('portfolio card still visible');
      if (!t.includes('ניהול משכורות')) throw new Error('salaries card missing');
    }, { fb: fx, admins: ['admin@gmail.com'], wait: 400 }); }
  { const fxA = makeFirebase(U1);
    await run('sign-out wipes local data (next user must not see it)', { 'finance-app:debts': [{ id: 'd', type: 'i_owe', amount: 9, isPaid: false, person: 'x', date: '2026-01-01' }] }, async (w, act) => {
      // first sign-in adopts the pre-existing local data into the account
      await act(async () => { await new Promise(r => setTimeout(r, 1800)); });
      if (!fxA.store.has('users/u1/kv/finance-app:debts')) throw new Error('local data not adopted');
      await click(act, w, byText(w, 'button', 'התנתק'));
      if (w.localStorage.getItem('finance-app:debts') !== null) throw new Error('local data survived sign-out');
      if (!fxA.store.has('users/u1/kv/finance-app:debts')) throw new Error('cloud copy must remain');
    }, { fb: fxA, wait: 400 }); }
})();
