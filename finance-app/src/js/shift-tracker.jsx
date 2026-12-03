function ShiftTracker({ onBackToHome, darkMode, setDarkMode, events = [], setEvents, liveShift, setLiveShift }) {
      const [shifts, setShifts] = useState([]);
      const [jobs, setJobs] = useState([]);
      const [monthlyGoal, setMonthlyGoal] = useState(0);
      const [taxPercent, setTaxPercent] = useState(0);
      const [loaded, setLoaded] = useState(false);
      const [view, setView] = useState("list");
      const [sheetOpen, setSheetOpen] = useState(false);
      const [editingId, setEditingId] = useState(null);
      const [settingsOpen, setSettingsOpen] = useState(false);
      const [monthPickerOpen, setMonthPickerOpen] = useState(false);
      const [selectedDay, setSelectedDay] = useState(null);
      const [jobFilter, setJobFilter] = useState("all");
      const [newJob, setNewJob] = useState({ name: "", rate: "", travel: "" });
      const [monthFilter, setMonthFilter] = useState(() => {
        const d = new Date();
        return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
      });
      const [form, setForm] = useState(emptyForm(null));
      const [eventForm, setEventForm] = useState({ date: todayISO(), title: "", type: "exam" });
      const [eventSheetOpen, setEventSheetOpen] = useState(false);
      const [liveElapsed, setLiveElapsed] = useState(0);
      const [showConfetti, setShowConfetti] = useState(false);
      const [confettiShown, setConfettiShown] = useState([]);
      const [favorites, setFavorites] = useState([]);
      const [reminders, setReminders] = useState({});
      const [transferModalOpen, setTransferModalOpen] = useState(false);
      const [transferAccounts, setTransferAccounts] = useState([]);
      const [transferAccountId, setTransferAccountId] = useState("");
      const [transferAmount, setTransferAmount] = useState("");
      const [transferDate, setTransferDate] = useState(todayISO());
      const [transferNotes, setTransferNotes] = useState("");
      const [transferToast, setTransferToast] = useState("");
      const { cfgVersion } = useContext(AuthContext);
      // effective travel pay per shift (daily cap); recomputed when shifts or the remote config change
      const travelMap = useMemo(() => effectiveTravelMap(shifts), [shifts, cfgVersion]);
      const travelOf = (s) => { const v = travelMap.get(s); return v !== undefined ? v : Math.min(Number(s.travel) || 0, APP_CONFIG.travelCap); };

      useEffect(() => {
        (async () => {
          let loadedShifts = [];
          let loadedJobs = [];
          try {
            const res = await windowStorage.get(STORAGE_KEY);
            if (res && res.value) loadedShifts = JSON.parse(res.value);
          } catch (e) {}
          try {
            const res = await windowStorage.get(JOBS_KEY);
            if (res && res.value) loadedJobs = JSON.parse(res.value);
          } catch (e) {}
          if (!loadedJobs || !loadedJobs.length) {
            let rate = 35, travel = 0;
            try {
              const r = await windowStorage.get(LEGACY_RATE_KEY);
              if (r && r.value) rate = Number(r.value);
            } catch (e) {}
            try {
              const t = await windowStorage.get(LEGACY_TRAVEL_KEY);
              if (t && t.value) travel = Number(t.value);
            } catch (e) {}
            loadedJobs = [{ id: "job1", name: "המשרה שלי", rate, travel }];
          }
          try {
            const res = await windowStorage.get(GOAL_KEY);
            if (res && res.value) setMonthlyGoal(Number(res.value));
          } catch (e) {}
          try {
            const res = await windowStorage.get(TAX_KEY);
            if (res && res.value) setTaxPercent(Number(res.value));
          } catch (e) {}
          try {
            const res = await windowStorage.get(CONFETTI_SHOWN_KEY);
            if (res && res.value) setConfettiShown(JSON.parse(res.value));
          } catch (e) {}
          try {
            const res = await windowStorage.get(FAVORITES_KEY);
            if (res && res.value) setFavorites(JSON.parse(res.value));
          } catch (e) {}
          try {
            const res = await windowStorage.get(REMINDERS_KEY);
            if (res && res.value) setReminders(JSON.parse(res.value));
          } catch (e) {}
          setShifts(loadedShifts || []);
          setJobs(loadedJobs);
          setForm(emptyForm(loadedJobs[0].id));
          setLoaded(true);
        })();
      }, []);

      useEffect(() => { if (loaded) windowStorage.set(STORAGE_KEY, JSON.stringify(shifts)).catch(() => {}); }, [shifts, loaded]);
      useEffect(() => { if (loaded) windowStorage.set(JOBS_KEY, JSON.stringify(jobs)).catch(() => {}); }, [jobs, loaded]);
      useEffect(() => { if (loaded) windowStorage.set(GOAL_KEY, String(monthlyGoal)).catch(() => {}); }, [monthlyGoal, loaded]);
      useEffect(() => { if (loaded) windowStorage.set(TAX_KEY, String(taxPercent)).catch(() => {}); }, [taxPercent, loaded]);
      useEffect(() => { if (loaded) windowStorage.set(CONFETTI_SHOWN_KEY, JSON.stringify(confettiShown)).catch(() => {}); }, [confettiShown, loaded]);
      useEffect(() => { if (loaded) windowStorage.set(FAVORITES_KEY, JSON.stringify(favorites)).catch(() => {}); }, [favorites, loaded]);
      useEffect(() => { if (loaded) windowStorage.set(REMINDERS_KEY, JSON.stringify(reminders)).catch(() => {}); }, [reminders, loaded]);

      useEffect(() => {
        let timer;
        if (liveShift) {
          timer = setInterval(() => {
            setLiveElapsed(Math.floor((Date.now() - liveShift.startTime) / 1000));
          }, 1000);
        } else {
          setLiveElapsed(0);
        }
        return () => clearInterval(timer);
      }, [liveShift]);

      function jobColor(jobId) {
        const idx = jobs.findIndex((j) => j.id === jobId);
        return JOB_COLORS[(idx < 0 ? 0 : idx) % JOB_COLORS.length];
      }
      function jobName(jobId) {
        return jobs.find((j) => j.id === jobId)?.name || "מקום עבודה";
      }

      function openAddSheet() {
        const jobId = jobFilter !== "all" ? jobFilter : jobs[0]?.id;
        const job = jobs.find((j) => j.id === jobId) || jobs[0];
        setForm({ ...emptyForm(jobId), rate: String(job?.rate ?? 0), travel: String(job?.travel ?? 0) });
        setEditingId(null);
        setSheetOpen(true);
      }

      function openEditSheet(s) {
        setForm({
          date: s.date, start: s.start, end: s.end, breakMin: String(s.breakMin || 0),
          rate: String(s.rate), travel: String(s.travel || 0), jobId: s.jobId || jobs[0]?.id,
          notes: s.notes || "", isFavorite: s.isFavorite || false,
        });
        setEditingId(s.id);
        setSheetOpen(true);
      }

      function onJobChangeInForm(jobId) {
        const job = jobs.find((j) => j.id === jobId);
        setForm((f) => ({ ...f, jobId, rate: String(job?.rate ?? f.rate), travel: String(job?.travel ?? f.travel) }));
      }

      function saveShift() {
        if (!form.date || !form.start || !form.end) return;
        if (shiftMinutes(form.start, form.end, form.breakMin) <= 0) {
          alert("משך המשמרת חייב להיות גדול מ-0. בדוק את שעות ההתחלה/סיום ואת ההפסקה.");
          return;
        }

        // בדוק התנגשות עם מבחנים או בגרויות
        const shiftDate = new Date(form.date + "T00:00:00");
        
        const hasCollision = events.some(e => {
          if (e.type !== "exam" && e.type !== "bagrut") return false;
          const eventDate = new Date(e.date + "T00:00:00");
          
          const diffTime = eventDate - shiftDate;
          const diffDays = Math.round(diffTime / 86400000);
          
          // אם המשמרת ביום המבחן או יום אחד לפני המבחן
          return diffDays === 0 || diffDays === 1;
        });

        if (hasCollision) {
          const ok = window.confirm("⚠️ שים לב: שיבצת משמרת ביום של מבחן/בגרות או יום לפניו! האם אתה בטוח שברצונך לשמור את המשמרת?");
          if (!ok) return;
        }

        const mins = shiftMinutes(form.start, form.end, form.breakMin);
        const travelValue = Math.min(Number(form.travel) || 0, APP_CONFIG.travelCap);
        const payload = {
          date: form.date, start: form.start, end: form.end,
          breakMin: Number(form.breakMin) || 0, rate: Number(form.rate) || 0,
          travel: travelValue, jobId: form.jobId, mins,
          notes: form.notes || "", isFavorite: form.isFavorite || false,
        };
        if (editingId) {
          setShifts((s) => s.map((x) => (x.id === editingId ? { ...x, ...payload } : x)));
        } else {
          setShifts((s) => [{ ...payload, id: newId() }, ...s]);
        }
        setSheetOpen(false);
        setEditingId(null);
      }

      function saveEvent() {
        if (!eventForm.date || !eventForm.title) return;
        const newEvent = {
          id: newId(),
          date: eventForm.date,
          title: eventForm.title,
          type: eventForm.type
        };
        setEvents(e => [...e, newEvent]);
        setEventSheetOpen(false);
      }

      function duplicateShift(s) {
        const newShift = { ...s, date: todayISO(), id: newId() };
        setShifts((prev) => [newShift, ...prev]);
      }

      function removeShift(id, index) {
        setShifts((s) => {
          if (id) return s.filter((x) => x.id !== id);
          return s.filter((_, idx) => idx !== index);
        });
        if (id) setFavorites((f) => f.filter((x) => x !== id));
        if (editingId === id) { setSheetOpen(false); setEditingId(null); }
      }

      function addJobHandler() {
        if (!newJob.name.trim()) return;
        const travelValue = Math.min(Number(newJob.travel) || 0, APP_CONFIG.travelCap);
        setJobs((j) => [...j, {
          id: newId(),
          name: newJob.name.trim(), rate: Number(newJob.rate) || 0, travel: travelValue,
        }]);
        setNewJob({ name: "", rate: "", travel: "" });
      }
      function updateJobField(id, field, value) {
        setJobs((js) => js.map((j) => (j.id === id ? { ...j, [field]: value } : j)));
      }
      function removeJobHandler(id) {
        if (jobs.length <= 1) return;
        setJobs((js) => js.filter((j) => j.id !== id));
        if (jobFilter === id) setJobFilter("all");
      }

      function payOf(s) {
        return (s.mins / 60) * s.rate + travelOf(s);
      }

      function startLiveShift() {
        const jobId = jobFilter !== "all" ? jobFilter : jobs[0]?.id;
        const job = jobs.find((j) => j.id === jobId) || jobs[0];
        setLiveShift({ startTime: Date.now(), jobId, rate: job?.rate || 0, travel: job?.travel || 0 });
      }

      function stopLiveShift() {
        if (!liveShift) return;
        const endMs = Date.now();
        const start = new Date(liveShift.startTime);
        const end = new Date(endMs);
        const mins = Math.max(0, Math.round((endMs - liveShift.startTime) / 60000));
        if (mins < 1) {
          if (!window.confirm("המשמרת נמשכה פחות מדקה ולא תישמר. לעצור את הטיימר?")) return;
          setLiveShift(null);
          return;
        }
        const startStr = `${pad(start.getHours())}:${pad(start.getMinutes())}`;
        const endStr = `${pad(end.getHours())}:${pad(end.getMinutes())}`;
        const startDate = `${start.getFullYear()}-${pad(start.getMonth() + 1)}-${pad(start.getDate())}`;
        const newShift = {
          id: newId(),
          date: startDate, start: startStr, end: endStr,
          breakMin: 0, rate: liveShift.rate, travel: liveShift.travel,
          jobId: liveShift.jobId, mins, notes: "", isFavorite: false,
        };
        setShifts(s => [newShift, ...s]);
        setLiveShift(null);
      }

      function getWeekStats(date) {
        const d = new Date(date + "T00:00:00");
        const dayOfWeek = d.getDay();
        const startOfWeek = new Date(d);
        startOfWeek.setDate(d.getDate() - dayOfWeek);
        
        const weekStart = `${startOfWeek.getFullYear()}-${pad(startOfWeek.getMonth() + 1)}-${pad(startOfWeek.getDate())}`;
        const weekEnd = new Date(startOfWeek);
        weekEnd.setDate(startOfWeek.getDate() + 6);
        const weekEndStr = `${weekEnd.getFullYear()}-${pad(weekEnd.getMonth() + 1)}-${pad(weekEnd.getDate())}`;
        
        const weekShifts = jobFiltered.filter(s => s.date >= weekStart && s.date <= weekEndStr);
        let mins = 0, pay = 0;
        weekShifts.forEach(s => {
          mins += s.mins;
          pay += payOf(s);
        });
        return { mins, pay, count: weekShifts.length, weekStart, weekEnd: weekEndStr };
      }

      function toggleFavorite(id) {
        setFavorites(prev => prev.includes(id) ? prev.filter(f => f !== id) : [...prev, id]);
      }

      const isFav = (id) => favorites.includes(id);

      function exportShiftsToCSV(scope = "month") {
        const list = scope === "all" ? sorted : monthShifts;
        if (!list.length) { alert("אין משמרות לייצוא"); return; }
        const header = ["תאריך (YYYY-MM-DD)", "התחלה", "סיום", "הפסקה (דקות)", "שעות", "תעריף", "נסיעות", "סה״כ ₪", "מקום עבודה", "הערות"];
        const rows = list.map(s => [
          s.date, s.start, s.end, s.breakMin || 0, fmtHours(s.mins), s.rate, travelOf(s),
          Math.round(payOf(s)), jobName(s.jobId), s.notes || ""
        ]);
        const csvContent = [header, ...rows]
          .map(row => row.map(cell => `"${String(cell).replace(/"/g, '""')}"`).join(","))
          .join("\r\n");
        // BOM so Excel opens the Hebrew text correctly
        const blob = new Blob(["\uFEFF" + csvContent], { type: "text/csv;charset=utf-8;" });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = scope === "all" ? "משמרות-הכל.csv" : `משמרות-${monthFilter}.csv`;
        document.body.appendChild(link);
        link.click();
        link.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      }

      // Small RFC-4180 parser (handles quoted fields, commas and newlines inside quotes)
      function parseCSV(text) {
        const rows = [];
        let row = [], cell = "", inQuotes = false;
        for (let i = 0; i < text.length; i++) {
          const ch = text[i];
          if (inQuotes) {
            if (ch === '"') {
              if (text[i + 1] === '"') { cell += '"'; i++; }
              else inQuotes = false;
            } else cell += ch;
          } else if (ch === '"') inQuotes = true;
          else if (ch === ",") { row.push(cell); cell = ""; }
          else if (ch === "\n" || ch === "\r") {
            if (ch === "\r" && text[i + 1] === "\n") i++;
            row.push(cell); cell = "";
            if (row.some(c => c.trim() !== "")) rows.push(row);
            row = [];
          } else cell += ch;
        }
        row.push(cell);
        if (row.some(c => c.trim() !== "")) rows.push(row);
        return rows;
      }

      function importShiftsFromCSV(e) {
        const input = e.target;
        const file = input.files?.[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = (event) => {
          try {
            const text = String(event.target?.result || "").replace(/^\uFEFF/, "");
            const rows = parseCSV(text);
            const normTime = (t) => {
              const m = String(t || "").trim().match(/^(\d{1,2}):(\d{2})$/);
              return m ? `${pad(Number(m[1]))}:${m[2]}` : null;
            };
            const existing = new Set(shifts.map(x => `${x.date}|${x.start}|${x.end}|${x.jobId}`));
            const newShifts = [];
            let skipped = 0;

            rows.forEach((cols, idx) => {
              const date = String(cols[0] || "").trim();
              if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) { if (idx > 0) skipped++; return; } // first row = header; other non-date rows = legacy/invalid
              const start = normTime(cols[1]);
              const end = normTime(cols[2]);
              if (!start || !end) { skipped++; return; }
              const breakMin = Math.max(0, Number(cols[3]) || 0);
              const mins = shiftMinutes(start, end, breakMin);
              if (mins <= 0) { skipped++; return; }
              const job = jobs.find(j => j.name === String(cols[8] || "").trim()) || jobs[0];
              const key = `${date}|${start}|${end}|${job?.id}`;
              if (existing.has(key)) { skipped++; return; }
              existing.add(key);
              newShifts.push({
                id: newId(),
                date, start, end, breakMin,
                rate: Number(cols[5]) || 0,
                travel: Math.min(Number(cols[6]) || 0, APP_CONFIG.travelCap),
                jobId: job?.id,
                mins,
                notes: cols[9] || "",
                isFavorite: false,
              });
            });

            if (newShifts.length > 0) {
              setShifts(prev => [...newShifts, ...prev]);
            }
            alert(newShifts.length > 0
              ? `✅ נוספו ${newShifts.length} משמרות${skipped ? ` (${skipped} שורות דולגו: כפולות או לא תקינות)` : ""}`
              : "לא נמצאו משמרות תקינות לייבוא. יש לייבא קובץ שיוצא מהאפליקציה (תאריך בפורמט YYYY-MM-DD).");
          } catch (err) {
            alert("❌ שגיאה בייבוא הקובץ");
          }
        };
        reader.readAsText(file);
        input.value = ""; // allow re-importing the same file
      }

      function fmtElapsed(secs) {
        const h = Math.floor(secs / 3600);
        const m = Math.floor((secs % 3600) / 60);
        const s = secs % 60;
        return `${pad(h)}:${pad(m)}:${pad(s)}`;
      }

      const exportToPDF = () => {
        if (!window.html2canvas || !window.jspdf) { alert("ספריות ה-PDF לא נטענו. בדוק חיבור לאינטרנט ונסה שוב."); return; }
        if (!monthShifts.length) { alert("אין משמרות בחודש הנבחר לייצוא"); return; }
        const div = document.createElement("div");
        div.style.position = "absolute";
        div.style.left = "-9999px";
        div.style.width = "750px";
        div.style.direction = "rtl";
        div.style.fontFamily = "'Heebo', sans-serif";
        div.style.background = "#ffffff";
        div.style.color = "#1f2937";
        div.style.padding = "40px";

        let html = `
          <div style="border-bottom: 2px solid #e5e7eb; padding-bottom: 20px; margin-bottom: 25px; text-align: center;">
            <h1 style="margin: 0; font-size: 26px; color: #111827; font-weight: 700;">דוח משמרות &mdash; ${monthLabel(monthFilter)}</h1>
            ${jobFilter !== "all" ? `<p style="margin: 6px 0 0 0; font-size: 16px; color: #6b7280;">${escapeHtml(jobName(jobFilter))}</p>` : ''}
          </div>
          <div style="display: flex; justify-content: space-between; gap: 12px; margin-bottom: 25px;">
            <div style="flex: 1; background: #f9fafb; border: 1px solid #e5e7eb; border-radius: 8px; padding: 12px; text-align: center;">
              <span style="font-size: 12px; color: #6b7280; display: block; margin-bottom: 4px;">סה״כ משמרות</span>
              <strong style="font-size: 18px; color: #111827;">${monthTotals.count}</strong>
            </div>
            <div style="flex: 1; background: #f9fafb; border: 1px solid #e5e7eb; border-radius: 8px; padding: 12px; text-align: center;">
              <span style="font-size: 12px; color: #6b7280; display: block; margin-bottom: 4px;">סה״כ שעות</span>
              <strong style="font-size: 18px; color: #111827;">${fmtHours(monthTotals.mins)}</strong>
            </div>
            <div style="flex: 1; background: #edf2f7; border: 1px solid #cbd5e1; border-radius: 8px; padding: 12px; text-align: center;">
              <span style="font-size: 12px; color: #475569; display: block; margin-bottom: 4px;">סה״כ ברוטו</span>
              <strong style="font-size: 18px; color: #0f172a;">${fmtMoney(monthTotals.pay)}</strong>
            </div>
            ${taxPercent > 0 ? `
            <div style="flex: 1; background: #ecfdf5; border: 1px solid #a7f3d0; border-radius: 8px; padding: 12px; text-align: center;">
              <span style="font-size: 12px; color: #047857; display: block; margin-bottom: 4px;">נטו משוער</span>
              <strong style="font-size: 18px; color: #065f46;">${fmtMoney(netPay)}</strong>
            </div>
            ` : ''}
          </div>
          <table style="width:100%; border-collapse: separate; border-spacing: 0; margin-top: 10px; border-radius: 8px; overflow: hidden; border: 1px solid #e5e7eb;">
            <thead>
              <tr style="background-color: #0f172a; color: #ffffff;">
                <th style="padding: 10px 12px; font-size: 13px; font-weight: 600; text-align: right;">תאריך</th>
                <th style="padding: 10px 12px; font-size: 13px; font-weight: 600; text-align: center;">התחלה</th>
                <th style="padding: 10px 12px; font-size: 13px; font-weight: 600; text-align: center;">סיום</th>
                <th style="padding: 10px 12px; font-size: 13px; font-weight: 600; text-align: center;">הפסקה</th>
                <th style="padding: 10px 12px; font-size: 13px; font-weight: 600; text-align: center;">שעות</th>
                <th style="padding: 10px 12px; font-size: 13px; font-weight: 600; text-align: center;">תעריף</th>
                <th style="padding: 10px 12px; font-size: 13px; font-weight: 600; text-align: center;">נסיעות</th>
                <th style="padding: 10px 12px; font-size: 13px; font-weight: 600; text-align: left;">סה״כ ₪</th>
              </tr>
            </thead>
            <tbody>
        `;

        [...monthShifts].reverse().forEach((s, index) => {
          const bg = index % 2 === 0 ? "#ffffff" : "#f8fafc";
          html += `
            <tr style="background-color: ${bg}; border-bottom: 1px solid #e5e7eb;">
              <td style="padding: 10px 12px; font-size: 13px; border-bottom: 1px solid #e5e7eb;">${dateLabel(s.date)}</td>
              <td style="padding: 10px 12px; font-size: 13px; text-align: center; border-bottom: 1px solid #e5e7eb;">${s.start}</td>
              <td style="padding: 10px 12px; font-size: 13px; text-align: center; border-bottom: 1px solid #e5e7eb;">${s.end}</td>
              <td style="padding: 10px 12px; font-size: 13px; text-align: center; border-bottom: 1px solid #e5e7eb;">${s.breakMin}'</td>
              <td style="padding: 10px 12px; font-size: 13px; text-align: center; border-bottom: 1px solid #e5e7eb;">${fmtHours(s.mins)}</td>
              <td style="padding: 10px 12px; font-size: 13px; text-align: center; border-bottom: 1px solid #e5e7eb;">₪${s.rate}</td>
              <td style="padding: 10px 12px; font-size: 13px; text-align: center; border-bottom: 1px solid #e5e7eb;">₪${travelOf(s)}</td>
              <td style="padding: 10px 12px; font-size: 13px; font-weight: bold; text-align: left; color: #0f172a; border-bottom: 1px solid #e5e7eb;">₪${Math.round(payOf(s))}</td>
            </tr>
          `;
        });

        html += `</tbody></table>`;
        div.innerHTML = html;
        document.body.appendChild(div);

        window.html2canvas(div, { scale: 2, backgroundColor: "#ffffff" }).then(canvas => {
          const pdf = new window.jspdf.jsPDF("p", "mm", "a4");
          const pdfWidth = pdf.internal.pageSize.getWidth();
          const pageHeight = pdf.internal.pageSize.getHeight();
          const imgHeight = (canvas.height * pdfWidth) / canvas.width;
          const imgData = canvas.toDataURL("image/png");
          // slice the tall image over as many A4 pages as needed
          let remaining = imgHeight;
          let position = 0;
          pdf.addImage(imgData, "PNG", 0, position, pdfWidth, imgHeight);
          remaining -= pageHeight;
          while (remaining > 0) {
            position -= pageHeight;
            pdf.addPage();
            pdf.addImage(imgData, "PNG", 0, position, pdfWidth, imgHeight);
            remaining -= pageHeight;
          }
          pdf.save(`דוח-משמרות-${monthFilter}.pdf`);
        }).catch(() => {
          alert("❌ יצירת ה-PDF נכשלה");
        }).finally(() => {
          if (div.parentNode) div.parentNode.removeChild(div);
        });
      };

      const sorted = useMemo(
        () => [...shifts].sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : b.start.localeCompare(a.start))),
        [shifts, travelMap]
      );

      const jobFiltered = useMemo(
        () => (jobFilter === "all" ? sorted : sorted.filter((s) => s.jobId === jobFilter)),
        [sorted, jobFilter]
      );

      const monthShifts = useMemo(
        () => jobFiltered.filter((s) => s.date.startsWith(monthFilter)),
        [jobFiltered, monthFilter]
      );

      const availableMonths = useMemo(() => {
        const set = new Set(shifts.map((s) => s.date.slice(0, 7)));
        set.add(monthFilter);
        return [...set].sort().reverse();
      }, [shifts, monthFilter]);

      const monthTotals = useMemo(() => {
        let mins = 0, pay = 0, hourly = 0, travel = 0;
        monthShifts.forEach((s) => {
          mins += s.mins;
          hourly += (s.mins / 60) * s.rate;
          travel += travelOf(s);
          pay += payOf(s);
        });
        return { mins, pay, hourly, travel, count: monthShifts.length };
      }, [monthShifts]);

      const allTimeTotals = useMemo(() => {
        let mins = 0, pay = 0;
        jobFiltered.forEach((s) => { mins += s.mins; pay += payOf(s); });
        return { mins, pay, count: jobFiltered.length };
      }, [jobFiltered]);

      const dayMap = useMemo(() => {
        const map = {};
        monthShifts.forEach((s) => {
          if (!map[s.date]) map[s.date] = { mins: 0, pay: 0, count: 0 };
          map[s.date].mins += s.mins;
          map[s.date].pay += payOf(s);
          map[s.date].count += 1;
        });
        return map;
      }, [monthShifts]);

      const monthGrid = useMemo(() => getMonthGrid(monthFilter), [monthFilter]);
      const selectedDayShifts = useMemo(
        () => (selectedDay ? monthShifts.filter((s) => s.date === selectedDay) : []),
        [selectedDay, monthShifts]
      );

      const statsData = useMemo(() => {
        return lastNMonths(6).map((ym) => {
          const inMonth = jobFiltered.filter((s) => s.date.startsWith(ym));
          const pay = inMonth.reduce((sum, s) => sum + payOf(s), 0);
          return { ym, label: shortMonthLabel(ym), pay: Math.round(pay) };
        });
      }, [jobFiltered]);

      const monthLabel = (ym) => {
        const [y, m] = ym.split("-").map(Number);
        return `${HE_MONTHS[m - 1]} ${y}`;
      };

      const netPay = monthTotals.pay * (1 - (taxPercent || 0) / 100);
      const goalPct = monthlyGoal > 0 ? Math.min(100, (monthTotals.pay / monthlyGoal) * 100) : 0;

      const prediction = useMemo(() => {
        const [y, m] = monthFilter.split("-").map(Number);
        const now = new Date();
        if (now.getFullYear() === y && now.getMonth() + 1 === m) {
          const daysInMonth = new Date(y, m, 0).getDate();
          const currentDayOfMonth = Math.max(1, now.getDate());
          return (monthTotals.pay / currentDayOfMonth) * daysInMonth;
        }
        return 0;
      }, [monthTotals.pay, monthFilter]);

      const weeklyStats = useMemo(() => {
        const today = todayISO();
        return getWeekStats(today);
      }, [jobFiltered]);

      const hoursWarnings = useMemo(() => {
        const warnings = [];
        monthShifts.forEach(s => {
          if (s.mins > 480) {
            warnings.push({ id: s.id, msg: `משמרת ארוכה: ${fmtHours(s.mins)}` });
          }
        });
        return warnings;
      }, [monthShifts]);

      const favoriteShifts = useMemo(() => {
        return shifts.filter(s => isFav(s.id));
      }, [shifts, favorites]);

      useEffect(() => {
        if (loaded && monthlyGoal > 0 && monthFilter === todayISO().slice(0, 7) && monthTotals.pay >= monthlyGoal && !confettiShown.includes(monthFilter)) {
          setShowConfetti(true);
          setConfettiShown(prev => [...prev, monthFilter]);
        }
      }, [monthTotals.pay, monthlyGoal, monthFilter, confettiShown, loaded]);

      async function openTransferSalaryModal() {
        let accs = [];
        try {
          const aRes = await windowStorage.get(ACCOUNTS_KEY);
          if (aRes && aRes.value) accs = JSON.parse(aRes.value);
        } catch(e) {}
        if (!accs.length) {
          // no accounts yet: offer a single empty default account (it is only saved once a deposit is confirmed)
          accs = [{ id: "acc1", name: "חשבון עו״ש", type: "bank", balance: 0, notes: "" }];
        }
        setTransferAccounts(accs);
        const defaultAcc = accs.find(a => a.type === "bank") || accs[0];
        setTransferAccountId(defaultAcc ? defaultAcc.id : "");
        const finalPay = taxPercent > 0 ? netPay : monthTotals.pay;
        setTransferAmount(finalPay > 0 ? String(Math.round(finalPay)) : "");
        setTransferDate(todayISO());
        setTransferNotes("");
        setTransferModalOpen(true);
      }

      async function submitTransferSalary() {
        if (!transferAmount || !transferAccountId) return;
        const amt = Number(transferAmount) || 0;
        if (amt <= 0) return;

        const targetAcc = transferAccounts.find(a => a.id === transferAccountId);
        if (!targetAcc) return;

        let txs = [];
        try {
          const tRes = await windowStorage.get(FINANCE_TRANSACTIONS_KEY);
          if (tRes && tRes.value) txs = JSON.parse(tRes.value);
        } catch(e) {}

        const [y, m] = monthFilter.split("-").map(Number);
        const monthName = HE_MONTHS[m - 1] || monthFilter;
        const title = `משכורת ${monthName} ${y}`;
        if (txs.some(t => t.category === "משכורת" && (t.title || t.description) === title)) {
          if (!window.confirm("כבר הופקד שכר לחודש הזה. להפקיד שוב?")) return;
        }

        const updatedAccounts = transferAccounts.map(a => (
          a.id === transferAccountId ? { ...a, balance: (Number(a.balance) || 0) + amt } : a
        ));
        const newTx = {
          id: newId(),
          title,
          amount: amt,
          type: "income",
          category: "משכורת",
          date: transferDate || todayISO(),
          notes: transferNotes || `הפקדת שכר ממשמרות ל${targetAcc.name}`,
          accountId: targetAcc.id
        };
        try {
          await windowStorage.set(ACCOUNTS_KEY, JSON.stringify(updatedAccounts));
          await windowStorage.set(FINANCE_TRANSACTIONS_KEY, JSON.stringify([newTx, ...txs]));
        } catch (e) {
          alert("❌ שמירת ההפקדה נכשלה (אין מקום באחסון המקומי?)");
          return;
        }

        setShowConfetti(true);
        setTransferToast(`השכר בסך ${fmtMoney(amt)} הופקד בהצלחה ל${targetAcc.name}! 🎉`);
        setTimeout(() => setTransferToast(""), 4000);
        setTransferModalOpen(false);
      }

      const st = getStyles(darkMode);

      if (!loaded || !jobs.length) {
        return <div dir="rtl" style={{ ...st.page, alignItems: "center", justifyContent: "center", display: "flex" }} />;
      }

      return (
        <div dir="rtl" style={st.page}>
          <ConfettiCanvas active={showConfetti} onDone={() => setShowConfetti(false)} />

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
                <div style={st.brandDot} />
                <span style={st.brandText}>יומן משמרות</span>
              </div>

              <button className="st-icon-btn" onClick={() => setSettingsOpen(true)}>
                <Settings2 size={17} />
              </button>
            </div>

            <LiveTimerWidget liveShift={liveShift} darkMode={darkMode} />

            <div style={st.body}>
              {transferToast && (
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
                  <span>{transferToast}</span>
                </div>
              )}

              {/* Earnings card */}
              <div style={st.earningsCard} className="st-scale-animate">
                <div style={st.earningsCardTop}>
                  <div>
                    <div style={st.earningsLabel}>הכנסה החודש{taxPercent > 0 ? " (ברוטו)" : ""}</div>
                    <div style={st.earningsValue}>{fmtMoney(monthTotals.pay)}</div>
                    {taxPercent > 0 && (
                      <div style={st.netLine}>נטו משוער אחרי {taxPercent}% ניכוי: <b>{fmtMoney(netPay)}</b></div>
                    )}
                  </div>
                  <div style={{ position: "relative" }}>
                    <button className="st-chip" style={st.monthChip} onClick={() => setMonthPickerOpen((v) => !v)}>
                      {monthLabel(monthFilter)}
                      <ChevronDown size={14} />
                    </button>
                    {monthPickerOpen && (
                      <div className="st-menu" style={{ left: "auto", right: 0 }}>
                        {availableMonths.map((ym) => (
                          <div key={ym} className="st-menu-item" onClick={() => { setMonthFilter(ym); setMonthPickerOpen(false); setSelectedDay(null); }}>
                            {monthLabel(ym)}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                <div style={st.earningsBreakdown}>
                  <div style={st.breakdownItem}>
                    <span style={st.breakdownLabel}>שכר על שעות</span>
                    <span style={st.breakdownValue}>{fmtMoney(monthTotals.hourly)}</span>
                  </div>
                  <div style={st.breakdownDivider} />
                  <div style={st.breakdownItem}>
                    <span style={st.breakdownLabel}>החזרי נסיעות</span>
                    <span style={st.breakdownValue}>{fmtMoney(monthTotals.travel)}</span>
                  </div>
                </div>

                <div style={st.earningsStats}>
                  <div style={st.statItem}>
                    <Clock size={15} color={st.cardMuted} />
                    <span style={st.statValue}>{fmtHours(monthTotals.mins)}</span>
                    <span style={st.statLabel}>שעות</span>
                  </div>
                  <div style={st.statDivider} />
                  <div style={st.statItem}>
                    <Calendar size={15} color={st.cardMuted} />
                    <span style={st.statValue}>{monthTotals.count}</span>
                    <span style={st.statLabel}>משמרות</span>
                  </div>
                </div>
                
                {prediction > 0 && (
                  <div style={st.predictionLine}>
                    <Zap size={14} style={{ marginLeft: 4 }} /> 
                    צפי לסוף החודש: <b style={{ marginRight: 6 }}>{fmtMoney(prediction)}</b>
                  </div>
                )}

                {monthlyGoal > 0 && (
                  <div style={st.goalWrap}>
                    <div style={st.goalTop}>
                      <span style={st.goalLabel}><Target size={12} style={{ verticalAlign: "-1px", marginLeft: 4 }} />יעד חודשי</span>
                      <span style={st.goalNums}>{fmtMoney(monthTotals.pay)} / {fmtMoney(monthlyGoal)}</span>
                    </div>
                    <div style={st.goalTrack}>
                      <div style={{ ...st.goalFill, width: `${goalPct}%` }} />
                    </div>
                  </div>
                )}

                <button 
                  className="st-primary-btn" 
                  style={{ 
                    marginTop: 14, 
                    background: "#1435A9", 
                    padding: "10px 14px", 
                    fontSize: 13.5,
                    borderRadius: 12
                  }}
                  onClick={openTransferSalaryModal}
                >
                  <Briefcase size={15} /> הפקד שכר חודש זה לניהול כספים
                </button>

                <div style={st.perforation}>
                  {Array.from({ length: 16 }).map((_, i) => <span key={i} style={st.perfDot} />)}
                </div>
              </div>

              {/* Job filter chips */}
              {jobs.length > 1 && (
                <div className="st-scrollrow">
                  <button
                    className="st-chip"
                    style={jobFilter === "all" ? st.chipActive : undefined}
                    onClick={() => setJobFilter("all")}
                  >
                    הכל
                  </button>
                  {jobs.map((j) => (
                    <button
                      key={j.id}
                      className="st-chip"
                      style={jobFilter === j.id ? st.chipActive : undefined}
                      onClick={() => setJobFilter(j.id)}
                    >
                      <span style={{ width: 8, height: 8, borderRadius: "50%", background: jobColor(j.id) }} />
                      {j.name}
                    </button>
                  ))}
                </div>
              )}

              <div className="st-view-animate" key={view + '-' + monthFilter}>
                {view === "list" && (
                  <div style={st.listSection}>
                    <div style={st.listTitle}>משמרות</div>
                    {monthShifts.length === 0 ? (
                      <div style={st.empty}>אין עדיין משמרות בחודש הזה.<br />לחצו על + כדי להוסיף אחת.</div>
                    ) : (
                      <>
                        {hoursWarnings.length > 0 && (
                          <div style={{ background: darkMode ? "#4A2A2A" : "#FFF5E6", border: `1px solid ${darkMode ? '#6B3A3A' : '#FFE0B2'}`, borderRadius: 10, padding: "10px 12px", marginBottom: 12, display: "flex", alignItems: "flex-start", gap: 8 }}>
                            <AlertTriangle size={16} color={darkMode ? "#FF9800" : "#E65100"} style={{ marginTop: 2, flexShrink: 0 }} />
                            <div style={{ fontSize: 12, color: darkMode ? "#FFCC80" : "#D84315" }}>
                              ⚠️ יש {hoursWarnings.length} משמרות ארוכות
                            </div>
                          </div>
                        )}
                        {monthShifts.map((s, idx) => (
                          <div key={s.id} className="st-stagger-item" style={{ animationDelay: `${idx * 0.03}s` }}>
                            <SwipeableRow onDelete={() => removeShift(s.id)} dark={darkMode}>
                              <div className="st-row" onClick={() => openEditSheet(s)}>
                                {jobs.length > 1 && <span style={{ width: 7, height: 7, borderRadius: "50%", background: jobColor(s.jobId), flexShrink: 0 }} />}
                                <div style={{ flex: 1, minWidth: 0 }}>
                                  <div style={st.rowDate}>
                                    {s.isFavorite && <span style={{ marginRight: 6, color: "#F59E0B" }}>⭐</span>}
                                    {dateLabel(s.date)}
                                  </div>
                                  <div style={st.rowTime}>
                                    {s.start}–{s.end}
                                    {s.breakMin > 0 ? ` · הפסקה ${s.breakMin} ד'` : ""}
                                    {travelOf(s) > 0 ? ` · נסיעות ${fmtMoney(travelOf(s))}` : ""}
                                    {jobs.length > 1 ? ` · ${jobName(s.jobId)}` : ""}
                                  </div>
                                  {s.notes && <div style={{ fontSize: 12, color: darkMode ? "#94A3B8" : "#64748B", marginTop: 4 }}>📝 {s.notes}</div>}
                                </div>
                                <div style={st.rowRight}>
                                  <div style={st.rowPay}>{fmtMoney(payOf(s))}</div>
                                  <div style={st.rowHours}>{fmtHours(s.mins)} ש'</div>
                                </div>
                                <div style={{ display: "flex" }}>
                                  <button className="st-del" onClick={(e) => { e.stopPropagation(); toggleFavorite(s.id); }} title={isFav(s.id) ? "הסר מ״אהובות״" : "הוסף לאהובות"}>
                                    <Heart size={17} filled={isFav(s.id)} />
                                  </button>
                                  <button className="st-del" onClick={(e) => { e.stopPropagation(); duplicateShift(s); }} title="שכפל משמרת">
                                    <Copy size={17} />
                                  </button>
                                  <button className="st-del" onClick={(e) => { e.stopPropagation(); removeShift(s.id); }} title="מחק משמרת">
                                    <Trash2 size={17} />
                                  </button>
                                </div>
                              </div>
                            </SwipeableRow>
                          </div>
                        ))}
                      </>
                    )}
                  </div>
                )}

                {view === "calendar" && (
                  <div style={st.listSection}>
                    <div style={st.listTitle}>ימי עבודה בחודש</div>
                    <div style={st.calendarWeekHeader}>
                      {HE_DAYS.map((d) => <div key={d} style={st.calendarWeekDay}>{d}</div>)}
                    </div>
                    <div style={st.calendarGrid}>
                      {monthGrid.map((iso, i) => {
                        if (!iso) return <div key={i} />;
                        const info = dayMap[iso];
                        const dayEvents = events.filter(e => e.date === iso);
                        const hasEvent = dayEvents.length > 0;
                        const isExam = dayEvents.some(e => e.type === "exam" || e.type === "bagrut");
                        
                        const isSelected = selectedDay === iso;
                        const dayNum = Number(iso.split("-")[2]);
                        
                        let bgInfo = "transparent";
                        if (isExam) bgInfo = darkMode ? "rgba(176, 87, 125, 0.2)" : "rgba(176, 87, 125, 0.15)";
                        else if (info) bgInfo = darkMode ? "#172A52" : "#EEF4FF";
                        
                        let textColor = darkMode ? "#64748B" : "#94A3B8";
                        if (isExam) textColor = darkMode ? "#E29BB8" : "#9A3B63";
                        else if (info) textColor = darkMode ? "#93C5FD" : "#1435A9";

                        return (
                          <div
                            key={iso}
                            className="st-day-cell"
                            onClick={() => (info || hasEvent) && setSelectedDay(isSelected ? null : iso)}
                            style={{
                              background: bgInfo,
                              borderColor: isSelected ? (isExam ? "#B0577D" : "#1435A9") : "transparent",
                              cursor: (info || hasEvent) ? "pointer" : "default",
                            }}
                          >
                            <span style={{ fontSize: 13, fontWeight: (info || hasEvent) ? 700 : 500, color: textColor }}>{dayNum}</span>
                            <div style={{ display: "flex", gap: 2, marginTop: 2 }}>
                              {info && <span style={st.calendarDot} />}
                              {hasEvent && <span style={{ ...st.calendarDot, background: "#B0577D" }} />}
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {selectedDay ? (
                      <div style={{ marginTop: 18 }}>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
                          <div style={st.calendarDetailTitle}>{dateLabel(selectedDay)}</div>
                          <button onClick={() => { setEventForm({ date: selectedDay, title: "", type: "exam" }); setEventSheetOpen(true); }} style={{ background: "transparent", border: "none", color: "#B0577D", fontSize: 13, fontWeight: 600, cursor: "pointer", display: "flex", alignItems: "center", gap: 4 }}>
                            <Plus size={14} /> הוסף אירוע
                          </button>
                        </div>
                        
                        {events.filter(e => e.date === selectedDay).map((e, idx) => (
                          <div key={e.id} className="st-stagger-item" style={{ animationDelay: `${idx * 0.03}s` }}>
                            <SwipeableRow onDelete={() => setEvents(ev => ev.filter(x => x.id !== e.id))} dark={darkMode}>
                              <div className="st-row" style={{ background: darkMode ? "rgba(176, 87, 125, 0.15)" : "rgba(176, 87, 125, 0.08)", borderColor: darkMode ? "#4A2E3D" : "#E2C3CF" }}>
                                <div style={{ flex: 1 }}>
                                  <div style={{ fontWeight: 600, color: darkMode ? "#E29BB8" : "#9A3B63", fontSize: 14 }}>
                                    {e.type === "exam" ? "📝 מבחן" : e.type === "bagrut" ? "🎓 בגרות" : "🏖️ חופש"}: {e.title}
                                  </div>
                                </div>
                                <button className="st-del" onClick={(ev) => { ev.stopPropagation(); setEvents(arr => arr.filter(x => x.id !== e.id)); }} title="מחק אירוע">
                                  <Trash2 size={17} color="#B0577D" />
                                </button>
                              </div>
                            </SwipeableRow>
                          </div>
                        ))}

                        {selectedDayShifts.map((s, idx) => (
                          <div key={s.id} className="st-stagger-item" style={{ animationDelay: `${idx * 0.03}s` }}>
                            <SwipeableRow onDelete={() => removeShift(s.id)} dark={darkMode}>
                              <div className="st-row" onClick={() => openEditSheet(s)}>
                                <div style={{ flex: 1, minWidth: 0 }}>
                                  <div style={st.rowTime}>
                                    {s.start}–{s.end}
                                    {s.breakMin > 0 ? ` · הפסקה ${s.breakMin} ד'` : ""}
                                    {travelOf(s) > 0 ? ` · נסיעות ${fmtMoney(travelOf(s))}` : ""}
                                    {jobs.length > 1 ? ` · ${jobName(s.jobId)}` : ""}
                                  </div>
                                  {s.notes && <div style={{ fontSize: 12, color: darkMode ? "#94A3B8" : "#64748B", marginTop: 4 }}>📝 {s.notes}</div>}
                                </div>
                                <div style={st.rowRight}>
                                  <div style={st.rowPay}>{fmtMoney(payOf(s))}</div>
                                  <div style={st.rowHours}>{fmtHours(s.mins)} ש'</div>
                                </div>
                                <div style={{ display: "flex" }}>
                                  <button className="st-del" onClick={(e) => { e.stopPropagation(); toggleFavorite(s.id); }} title={isFav(s.id) ? "הסר מ״אהובות״" : "הוסף לאהובות"}>
                                    <Heart size={17} filled={isFav(s.id)} />
                                  </button>
                                  <button className="st-del" onClick={(e) => { e.stopPropagation(); duplicateShift(s); }} title="שכפל משמרת">
                                    <Copy size={17} />
                                  </button>
                                  <button className="st-del" onClick={(e) => { e.stopPropagation(); removeShift(s.id); }} title="מחק משמרת">
                                    <Trash2 size={17} />
                                  </button>
                                </div>
                              </div>
                            </SwipeableRow>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div style={st.empty}>לחצו על יום מסומן כדי לראות פירוט משמרות.</div>
                    )}
                  </div>
                )}

                {view === "stats" && (
                  <div style={st.listSection}>
                    <div style={st.listTitle}>הכנסות ב-6 החודשים האחרונים</div>
                    <div style={{ background: darkMode ? "#17233D" : "#FFFFFF", border: `1px solid ${darkMode ? '#22314E' : '#E2E8F0'}`, borderRadius: 16, padding: "16px 8px 6px" }}>
                      <SimpleBarChart data={statsData} dark={darkMode} />
                    </div>
                    <button className="st-export-btn" onClick={exportToPDF}>
                      <Download size={16} /> ייצוא דוח משמרות לחודש הנבחר (PDF)
                    </button>
                    <button className="st-export-btn" onClick={() => exportShiftsToCSV("month")}>
                      <Download size={16} /> ייצוא משמרות החודש הנבחר ל-CSV
                    </button>
                    <label className="st-export-btn" style={{ cursor: "pointer", background: darkMode ? "rgba(20,53,169,0.2)" : "#EEF4FF", color: darkMode ? "#93C5FD" : "#1435A9", border: `1.5px solid #1435A9`, justifyContent: "center" }}>
                      <Upload size={16} /> יבוא משמרות מ-CSV
                      <input type="file" accept=".csv" onChange={importShiftsFromCSV} style={{ display: "none" }} />
                    </label>
                    <div style={{ marginTop: 14 }}>
                      {[...statsData].reverse().map((m, idx) => (
                        <div key={m.ym} className="st-row st-stagger-item" style={{ animationDelay: `${idx * 0.03}s` }}>
                          <div style={{ flex: 1 }}><div style={st.rowDate}>{monthLabel(m.ym)}</div></div>
                          <div style={st.rowPay}>{fmtMoney(m.pay)}</div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {view === "weekly" && (
                  <div style={st.listSection}>
                    <div style={st.listTitle}>הכנסה שבועית</div>
                    <div style={{ ...st.earningsCard, marginBottom: 20 }}>
                      <div style={st.earningsCardTop}>
                        <div>
                          <div style={st.earningsLabel}>השבוע</div>
                          <div style={st.earningsValue}>{fmtMoney(weeklyStats.pay)}</div>
                        </div>
                      </div>
                      <div style={st.earningsBreakdown}>
                        <div style={st.breakdownItem}>
                          <span style={st.breakdownLabel}>שעות</span>
                          <span style={st.breakdownValue}>{fmtHours(weeklyStats.mins)}</span>
                        </div>
                        <div style={st.breakdownDivider} />
                        <div style={st.breakdownItem}>
                          <span style={st.breakdownLabel}>משמרות</span>
                          <span style={st.breakdownValue}>{weeklyStats.count}</span>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {view === "favorites" && (
                  <div style={st.listSection}>
                    <div style={st.listTitle}>⭐ משמרות אהובות</div>
                    {favoriteShifts.length === 0 ? (
                      <div style={st.empty}>אין עדיין משמרות אהובות.<br />לחצו על הלב בתוך משמרה כדי להוסיף אותה כאהובה.</div>
                    ) : (
                      favoriteShifts.map((s, idx) => (
                        <div key={s.id} className="st-stagger-item" style={{ animationDelay: `${idx * 0.03}s` }}>
                          <SwipeableRow onDelete={() => removeShift(s.id)} dark={darkMode}>
                            <div className="st-row" onClick={() => openEditSheet(s)}>
                              {jobs.length > 1 && <span style={{ width: 7, height: 7, borderRadius: "50%", background: jobColor(s.jobId), flexShrink: 0 }} />}
                              <div style={{ flex: 1, minWidth: 0 }}>
                                <div style={st.rowDate}>{dateLabel(s.date)}</div>
                                <div style={st.rowTime}>
                                  {s.start}–{s.end}
                                  {s.breakMin > 0 ? ` · הפסקה ${s.breakMin} ד'` : ""}
                                  {travelOf(s) > 0 ? ` · נסיעות ${fmtMoney(travelOf(s))}` : ""}
                                  {jobs.length > 1 ? ` · ${jobName(s.jobId)}` : ""}
                                </div>
                                {s.notes && <div style={{ fontSize: 12, color: darkMode ? "#94A3B8" : "#64748B", marginTop: 4 }}>📝 {s.notes}</div>}
                              </div>
                              <div style={st.rowRight}>
                                <div style={st.rowPay}>{fmtMoney(payOf(s))}</div>
                                <div style={st.rowHours}>{fmtHours(s.mins)} ש'</div>
                              </div>
                              <div style={{ display: "flex" }}>
                                <button className="st-del" onClick={(e) => { e.stopPropagation(); toggleFavorite(s.id); }} title="הסר מאהובות">
                                  <Heart size={17} filled={true} />
                                </button>
                                <button className="st-del" onClick={(e) => { e.stopPropagation(); duplicateShift(s); }} title="שכפל משמרת">
                                  <Copy size={17} />
                                </button>
                                <button className="st-del" onClick={(e) => { e.stopPropagation(); removeShift(s.id); }} title="מחק משמרת">
                                  <Trash2 size={17} />
                                </button>
                              </div>
                            </div>
                          </SwipeableRow>
                        </div>
                      ))
                    )}
                  </div>
                )}
              </div>

              <div style={st.footer}>
                <Coins size={14} color={darkMode ? "#94A3B8" : "#64748B"} />
                <span>סה״כ מכל הזמנים: <b style={{ color: darkMode ? '#FBBF24' : '#1435A9' }}>{fmtMoney(allTimeTotals.pay)}</b> · {allTimeTotals.count} משמרות</span>
              </div>
              <div style={{ height: 180 }} />
            </div>

            {/* Cross-page navigation */}
            <div style={{ ...st.bottomNav, bottom: 49, borderBottom: `1px solid ${darkMode ? '#22314E' : '#E2E8F0'}`, borderTop: `1px solid ${darkMode ? '#22314E' : '#E2E8F0'}` }}>
              <button 
                className="st-tab" 
                style={{ color: darkMode ? "#93C5FD" : "#1435A9", fontWeight: 700 }}
                onClick={() => onBackToHome("finances")}
              >
                <Coins size={20} />
                <span>מעבר לכספים</span>
              </button>
              <button 
                className="st-tab" 
                style={{ color: darkMode ? '#94A3B8' : '#64748B' }}
                onClick={() => onBackToHome("landing")}
              >
                <Home size={20} />
                <span>עבור לבית</span>
              </button>
            </div>

            <div style={st.bottomNav}>
              <button className="st-tab" style={{ color: view === "list" ? (darkMode ? "#93C5FD" : "#1435A9") : (darkMode ? "#94A3B8" : "#64748B") }} onClick={() => setView("list")}>
                <List size={19} />רשימה
              </button>
              <button className="st-tab" style={{ color: view === "calendar" ? (darkMode ? "#93C5FD" : "#1435A9") : (darkMode ? "#94A3B8" : "#64748B") }} onClick={() => setView("calendar")}>
                <Calendar size={19} />לוח שנה
              </button>
              <button className="st-tab" style={{ color: view === "weekly" ? (darkMode ? "#93C5FD" : "#1435A9") : (darkMode ? "#94A3B8" : "#64748B") }} onClick={() => setView("weekly")}>
                <TrendingUp size={19} />שבועי
              </button>
              <button className="st-tab" style={{ color: view === "favorites" ? (darkMode ? "#93C5FD" : "#1435A9") : (darkMode ? "#94A3B8" : "#64748B") }} onClick={() => setView("favorites")}>
                <Heart size={19} />אהובות
              </button>
              <button className="st-tab" style={{ color: view === "stats" ? (darkMode ? "#93C5FD" : "#1435A9") : (darkMode ? "#94A3B8" : "#64748B") }} onClick={() => setView("stats")}>
                <BarChart3 size={19} />סטטיסטיקה
              </button>
            </div>

            {liveShift ? (
              <button className="st-fab-stop" style={{ position: "fixed", bottom: 124, left: "max(20px, calc(50% - 210px))", zIndex: 25 }} onClick={stopLiveShift}>
                <Square size={22} fill="currentColor" />
              </button>
            ) : (
              <>
                <button className="st-fab-timer" style={{ position: "fixed", bottom: 188, left: "max(20px, calc(50% - 210px))", zIndex: 25 }} onClick={startLiveShift} title="התחל משמרת חיה">
                  <Play size={18} fill="currentColor" />
                </button>
                <button className="st-fab" style={{ position: "fixed", bottom: 124, left: "max(20px, calc(50% - 210px))", zIndex: 25 }} onClick={openAddSheet}>
                  <Plus size={26} />
                </button>
              </>
            )}

            {/* Add / edit shift sheet */}
            {sheetOpen && (
              <>
                <div className="st-sheet-backdrop" onClick={() => setSheetOpen(false)} />
                <div className="st-sheet">
                  <div style={st.sheetHandle} />
                  <div style={st.sheetHeader}>
                    <div style={st.sheetTitle}>{editingId ? "עריכת משמרת" : "הוספת משמרת"}</div>
                    <button className="st-icon-btn" onClick={() => setSheetOpen(false)}><X size={17} /></button>
                  </div>

                  {jobs.length > 1 && (
                    <div style={st.sheetField}>
                      <label style={st.fieldLabel}><Briefcase size={12} style={{ verticalAlign: "-2px", marginLeft: 4 }} />מקום עבודה</label>
                      <select className="st-input" value={form.jobId} onChange={(e) => onJobChangeInForm(e.target.value)}>
                        {jobs.map((j) => <option key={j.id} value={j.id}>{j.name}</option>)}
                      </select>
                    </div>
                  )}

                  <div style={st.sheetField}>
                    <label style={st.fieldLabel}>תאריך</label>
                    <input type="date" className="st-input" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
                  </div>
                  <div style={st.sheetRow2}>
                    <div style={{ flex: 1 }}>
                      <label style={st.fieldLabel}>התחלה</label>
                      <input type="time" className="st-input" value={form.start} onChange={(e) => setForm({ ...form, start: e.target.value })} />
                    </div>
                    <div style={{ flex: 1 }}>
                      <label style={st.fieldLabel}>סיום</label>
                      <input type="time" className="st-input" value={form.end} onChange={(e) => setForm({ ...form, end: e.target.value })} />
                    </div>
                  </div>
                  <div style={st.sheetRow2}>
                    <div style={{ flex: 1 }}>
                      <label style={st.fieldLabel}>הפסקה (דקות)</label>
                      <input type="number" min="0" className="st-input" value={form.breakMin} onChange={(e) => setForm({ ...form, breakMin: e.target.value })} />
                    </div>
                    <div style={{ flex: 1 }}>
                      <label style={st.fieldLabel}>תעריף (₪/ש׳)</label>
                      <input type="number" min="0" className="st-input" value={form.rate} onChange={(e) => setForm({ ...form, rate: e.target.value })} />
                    </div>
                  </div>
                  <div style={st.sheetField}>
                    <label style={st.fieldLabel}><Car size={12} style={{ verticalAlign: "-2px", marginLeft: 4 }} />{`החזר נסיעות (₪, מקסימום ${APP_CONFIG.travelCap}${APP_CONFIG.travelCapPerDay ? " ליום" : ""})`}</label>
                    <input type="number" min="0" max={APP_CONFIG.travelCap} step="0.1" className="st-input" value={form.travel} onChange={(e) => setForm({ ...form, travel: Math.min(Number(e.target.value) || 0, APP_CONFIG.travelCap).toString() })} />
                  </div>

                  <div style={st.sheetField}>
                    <label style={st.fieldLabel}>📝 הערות (אופציונלי)</label>
                    <textarea 
                      className="st-input" 
                      placeholder="הוסף הערות או תגיות לעבודה הזו..."
                      value={form.notes} 
                      onChange={(e) => setForm({ ...form, notes: e.target.value })}
                      style={{ minHeight: "60px", fontFamily: "'Heebo', sans-serif", resize: "vertical" }}
                    />
                  </div>

                  <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 16, paddingBottom: 16, borderBottom: `1px solid ${darkMode ? '#22314E' : '#E2E8F0'}` }}>
                    <button className={`st-toggle ${form.isFavorite ? 'st-toggle-on' : ''}`} onClick={() => setForm({ ...form, isFavorite: !form.isFavorite })}></button>
                    <span style={{ fontWeight: 600, color: darkMode ? '#F8FAFC' : '#0F172A' }}>⭐ הוסף לאהובות</span>
                  </div>

                  <button className="st-primary-btn" onClick={saveShift}>
                    <Plus size={17} />{editingId ? "שמור שינויים" : "הוסף משמרת"}
                  </button>
                  {editingId && (
                    <button className="st-ghost-btn" onClick={() => removeShift(editingId)}>
                      <Trash2 size={16} />מחק משמרת
                    </button>
                  )}
                </div>
              </>
            )}

            {/* Settings sheet */}
            {settingsOpen && (
              <>
                <div className="st-sheet-backdrop" onClick={() => setSettingsOpen(false)} />
                <div className="st-sheet">
                  <div style={st.sheetHandle} />
                  <div style={st.sheetHeader}>
                    <div style={st.sheetTitle}>הגדרות</div>
                    <button className="st-icon-btn" onClick={() => setSettingsOpen(false)}><X size={17} /></button>
                  </div>
                  
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20, paddingBottom: 16, borderBottom: `1px solid ${darkMode ? '#22314E' : '#E2E8F0'}` }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      {darkMode ? <Moon size={20} color="#F8FAFC" /> : <Sun size={20} color="#0F172A" />}
                      <span style={{ fontWeight: 600, color: darkMode ? '#F8FAFC' : '#0F172A' }}>מצב לילה</span>
                    </div>
                    <div className={`st-toggle ${darkMode ? 'st-toggle-on' : ''}`} onClick={() => setDarkMode(!darkMode)}></div>
                  </div>

                  <div style={st.sheetField}>
                    <label style={st.fieldLabel}><Target size={12} style={{ verticalAlign: "-2px", marginLeft: 4 }} />יעד הכנסה חודשי (₪, 0 לביטול)</label>
                    <input type="number" min="0" className="st-input" value={monthlyGoal} onChange={(e) => setMonthlyGoal(Number(e.target.value))} />
                  </div>
                  <div style={st.sheetField}>
                    <label style={st.fieldLabel}>אחוז ניכוי מס משוער (%, 0 לביטול)</label>
                    <input type="number" min="0" max="100" className="st-input" value={taxPercent} onChange={(e) => setTaxPercent(Number(e.target.value))} />
                  </div>

                  <div style={{ ...st.fieldLabel, marginTop: 14, marginBottom: 8, fontSize: 13, fontWeight: 700, color: darkMode ? '#F8FAFC' : '#0F172A' }}>
                    <Briefcase size={13} style={{ verticalAlign: "-2px", marginLeft: 4 }} />מקומות עבודה
                  </div>
                  {jobs.map((j) => (
                    <div key={j.id} className="st-jobrow">
                      <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8 }}>
                        <span style={{ width: 9, height: 9, borderRadius: "50%", background: jobColor(j.id), flexShrink: 0 }} />
                        <input
                          className="st-input"
                          style={{ flex: 1, padding: "7px 10px", fontSize: 14 }}
                          value={j.name}
                          onChange={(e) => updateJobField(j.id, "name", e.target.value)}
                        />
                        {jobs.length > 1 && (
                          <button className="st-del" onClick={() => removeJobHandler(j.id)}><Trash2 size={15} /></button>
                        )}
                      </div>
                      <div style={{ display: "flex", gap: 8 }}>
                        <div style={{ flex: 1 }}>
                          <label style={{ ...st.fieldLabel, fontSize: 11 }}>תעריף ₪/ש׳</label>
                          <input type="number" min="0" className="st-input" style={{ padding: "7px 10px", fontSize: 13 }} value={j.rate} onChange={(e) => updateJobField(j.id, "rate", Number(e.target.value))} />
                        </div>
                        <div style={{ flex: 1 }}>
                          <label style={{ ...st.fieldLabel, fontSize: 11 }}>{`נסיעות ₪ (מקס ${APP_CONFIG.travelCap})`}</label>
                          <input type="number" min="0" max={APP_CONFIG.travelCap} step="0.1" className="st-input" style={{ padding: "7px 10px", fontSize: 13 }} value={j.travel} onChange={(e) => updateJobField(j.id, "travel", Math.min(Number(e.target.value) || 0, APP_CONFIG.travelCap))} />
                        </div>
                      </div>
                    </div>
                  ))}

                  <div className="st-jobrow" style={{ background: darkMode ? "#17233D" : "#F1F5F9" }}>
                    <div style={{ fontSize: 12, color: darkMode ? "#94A3B8" : "#64748B", marginBottom: 8 }}>הוספת מקום עבודה חדש</div>
                    <input
                      className="st-input" placeholder="שם מקום העבודה" style={{ marginBottom: 8 }}
                      value={newJob.name} onChange={(e) => setNewJob({ ...newJob, name: e.target.value })}
                    />
                    <div style={{ display: "flex", gap: 8, marginBottom: 8 }}>
                      <input type="number" min="0" className="st-input" placeholder="תעריף ₪/ש׳" value={newJob.rate} onChange={(e) => setNewJob({ ...newJob, rate: e.target.value })} />
                      <input type="number" min="0" max={APP_CONFIG.travelCap} step="0.1" className="st-input" placeholder={`נסיעות ₪ (מקס ${APP_CONFIG.travelCap})`} value={newJob.travel} onChange={(e) => setNewJob({ ...newJob, travel: Math.min(Number(e.target.value) || 0, APP_CONFIG.travelCap).toString() })} />
                    </div>
                    <button className="st-primary-btn" onClick={addJobHandler}><Plus size={16} />הוסף מקום עבודה</button>
                  </div>

                  <div style={{ marginTop: 20, paddingTop: 16, borderTop: `1px solid ${darkMode ? '#22314E' : '#E2E8F0'}` }}>
                    <div style={{ fontSize: 13, fontWeight: 700, color: darkMode ? '#F8FAFC' : '#0F172A', marginBottom: 10 }}>💾 ניהול נתונים</div>
                    <button className="st-export-btn" onClick={() => exportShiftsToCSV("all")} style={{ marginTop: 8 }}>
                      <Download size={16} /> ייצוא כל המשמרות ל-CSV
                    </button>
                    <label className="st-export-btn" style={{ cursor: "pointer", marginTop: 8, background: darkMode ? "rgba(20,53,169,0.2)" : "#EEF4FF", color: darkMode ? "#93C5FD" : "#1435A9", border: `1.5px solid #1435A9`, justifyContent: "center", marginBottom: 0 }}>
                      <Upload size={16} /> יבוא משמרות מ-CSV
                      <input type="file" accept=".csv" onChange={importShiftsFromCSV} style={{ display: "none" }} />
                    </label>
                  </div>
                </div>
              </>
            )}

            {/* Modal: Add/Edit Event */}
            {eventSheetOpen && (
              <>
                <div className="st-sheet-backdrop" onClick={() => setEventSheetOpen(false)} />
                <div className="st-sheet">
                  <div style={st.sheetHandle} />
                  <div style={st.sheetHeader}>
                    <div style={st.sheetTitle}>📅 אירוע חדש</div>
                    <button className="st-icon-btn" onClick={() => setEventSheetOpen(false)}><X size={17} /></button>
                  </div>
                  
                  <div style={st.sheetField}>
                    <label style={st.fieldLabel}>תאריך האירוע</label>
                    <input type="date" className="st-input" value={eventForm.date} onChange={(e) => setEventForm({ ...eventForm, date: e.target.value })} />
                  </div>
                  <div style={st.sheetField}>
                    <label style={st.fieldLabel}>כותרת / שם האירוע</label>
                    <input type="text" className="st-input" placeholder="למשל: בגרות במתמטיקה" value={eventForm.title} onChange={(e) => setEventForm({ ...eventForm, title: e.target.value })} />
                  </div>
                  <div style={st.sheetField}>
                    <label style={st.fieldLabel}>סוג אירוע</label>
                    <select className="st-input" value={eventForm.type} onChange={(e) => setEventForm({ ...eventForm, type: e.target.value })}>
                      <option value="exam">📝 מבחן / מתכונת</option>
                      <option value="bagrut">🎓 בגרות</option>
                      <option value="holiday">🏖️ חופשה מביה"ס</option>
                    </select>
                  </div>
                  <div style={{ fontSize: 11, color: darkMode ? "#C4A254" : "#8A6D3B", marginBottom: 12 }}>
                    💡 המערכת תתריע אם תנסה לשבץ משמרת ביום של מבחן/בגרות או ביום שלפניו.
                  </div>
                  <button className="st-primary-btn" onClick={saveEvent}>
                    <Check size={18} /> שמור אירוע
                  </button>
                </div>
              </>
            )}

            {/* Modal: Transfer Salary */}
            {transferModalOpen && (
              <>
                <div className="st-sheet-backdrop" onClick={() => setTransferModalOpen(false)} />
                <div className="st-sheet">
                  <div style={st.sheetHandle} />
                  <div style={st.sheetHeader}>
                    <div style={st.sheetTitle}>הפקדת שכר לניהול כספים</div>
                    <button className="st-icon-btn" onClick={() => setTransferModalOpen(false)}><X size={17} /></button>
                  </div>

                  <div style={{
                    background: darkMode ? "linear-gradient(135deg, #1B2930 0%, #203642 100%)" : "linear-gradient(135deg, #E6F3F8 0%, #D0E7F0 100%)",
                    padding: "14px",
                    borderRadius: 14,
                    marginBottom: 14
                  }}>
                    <div style={{ fontSize: 12.5, color: darkMode ? '#8EBDD0' : '#356377', marginBottom: 4 }}>
                      שכר חודש {monthLabel(monthFilter)}
                    </div>
                    <div style={{ fontFamily: "'Roboto Mono', monospace", fontSize: 24, fontWeight: 800, color: darkMode ? '#B5E2F2' : '#1D4556' }}>
                      {fmtMoney(taxPercent > 0 ? netPay : monthTotals.pay)}
                    </div>
                    {taxPercent > 0 && (
                      <div style={{ fontSize: 11.5, color: darkMode ? '#8EBDD0' : '#356377', marginTop: 2 }}>
                        (לאחר ניכוי {taxPercent}% מס)
                      </div>
                    )}
                  </div>

                  <div style={st.sheetRow2}>
                    <div style={{ flex: 1 }}>
                      <label style={st.fieldLabel}>סכום להפקדה (₪)</label>
                      <input 
                        type="number" 
                        className="st-input" 
                        value={transferAmount} 
                        onChange={(e) => setTransferAmount(e.target.value)} 
                      />
                    </div>
                    <div style={{ flex: 1 }}>
                      <label style={st.fieldLabel}>תאריך קבלת השכר</label>
                      <input 
                        type="date" 
                        className="st-input" 
                        value={transferDate} 
                        onChange={(e) => setTransferDate(e.target.value)} 
                      />
                    </div>
                  </div>

                  <div style={st.sheetField}>
                    <label style={st.fieldLabel}>הפקד אל חשבון יעד</label>
                    <select 
                      className="st-input"
                      value={transferAccountId}
                      onChange={(e) => setTransferAccountId(e.target.value)}
                    >
                      {transferAccounts.filter(a => a.type !== "voucher").map(a => (
                        <option key={a.id} value={a.id}>
                          {a.name} ({a.type === "bank" ? "חשבון בנק" : a.type === "cash" ? "מזומן" : "חיסכון"} - יתרה: {fmtMoney(a.balance)})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div style={st.sheetField}>
                    <label style={st.fieldLabel}>הערה (אופציונלי)</label>
                    <input 
                      type="text" 
                      className="st-input" 
                      placeholder="הערה לשכר..."
                      value={transferNotes} 
                      onChange={(e) => setTransferNotes(e.target.value)} 
                    />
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
                    ✨ בלחיצה על אישור, יתרת החשבון הנבחר תעודכן ותירשם הכנסה תחת קטגוריה <b>"משכורת"</b>.
                  </div>

                  <button 
                    className="st-primary-btn" 
                    style={{ background: "#00897B" }} 
                    onClick={submitTransferSalary}
                  >
                    <Briefcase size={16} /> בצע הפקדת שכר לחשבון
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      );
    }