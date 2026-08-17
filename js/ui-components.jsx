function ConfettiCanvas({ active, onDone }) {
      const canvasRef = useRef(null);
      
      useEffect(() => {
        if (!active) return;
        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        canvas.width = window.innerWidth;
        canvas.height = window.innerHeight;
        
        const colors = [...JOB_COLORS, '#FFD700', '#FF4500'];
        const particles = Array.from({length: 150}).map(() => ({
          x: Math.random() * canvas.width,
          y: Math.random() * -canvas.height,
          vx: (Math.random() - 0.5) * 6,
          vy: Math.random() * 5 + 2,
          r: Math.random() * 6 + 4,
          color: colors[Math.floor(Math.random() * colors.length)],
          rot: Math.random() * 360,
          vrot: (Math.random() - 0.5) * 10
        }));

        let animId;
        let startTime = Date.now();
        let opacity = 1;

        const render = () => {
          ctx.clearRect(0, 0, canvas.width, canvas.height);
          const elapsed = Date.now() - startTime;
          
          if (elapsed > 2000) {
            opacity = Math.max(0, 1 - (elapsed - 2000) / 1000);
          }
          if (elapsed > 3000) {
            onDone();
            return;
          }
          
          ctx.globalAlpha = opacity;
          particles.forEach(p => {
            p.vy += 0.1;
            p.x += p.vx;
            p.y += p.vy;
            p.rot += p.vrot;
            
            ctx.save();
            ctx.translate(p.x, p.y);
            ctx.rotate(p.rot * Math.PI / 180);
            ctx.fillStyle = p.color;
            ctx.fillRect(-p.r, -p.r, p.r*2, p.r*2);
            ctx.restore();
          });
          
          animId = requestAnimationFrame(render);
        };
        
        render();
        return () => cancelAnimationFrame(animId);
      }, [active, onDone]);

      if (!active) return null;
      return <canvas ref={canvasRef} style={{position: 'fixed', inset: 0, zIndex: 9999, pointerEvents: 'none'}} />;
    }

function SwipeableRow({ children, onDelete, dark }) {
      const [offset, setOffset] = useState(0);
      const [isDragging, setIsDragging] = useState(false);
      const [deleted, setDeleted] = useState(false);
      const startX = useRef(0);
      const startY = useRef(0);
      const isHorizontal = useRef(null);

      const handleTouchStart = (e) => {
        startX.current = e.touches[0].clientX;
        startY.current = e.touches[0].clientY;
        isHorizontal.current = null;
        setIsDragging(true);
      };

      const handleTouchMove = (e) => {
        if (!isDragging) return;
        const x = e.touches[0].clientX;
        const y = e.touches[0].clientY;
        const dx = x - startX.current;
        const dy = y - startY.current;

        if (isHorizontal.current === null) {
          if (Math.abs(dx) > Math.abs(dy)) isHorizontal.current = true;
          else isHorizontal.current = false;
        }

        if (isHorizontal.current) {
          if (Math.abs(dx) > 10) e.preventDefault();
          let newOffset = dx;
          if (newOffset < 0) newOffset = 0;
          if (newOffset > 100) newOffset = 100 + (newOffset - 100) * 0.2;
          setOffset(newOffset);
        }
      };

      const handleTouchEnd = () => {
        setIsDragging(false);
        if (offset > 60) {
          setOffset(100);
          setDeleted(true);
          setTimeout(() => onDelete(), 300);
        } else {
          setOffset(0);
        }
      };

      return (
        <div style={{ position: "relative", overflow: "hidden", marginBottom: 8, transition: deleted ? "all 0.3s ease" : "none", opacity: deleted ? 0 : 1, maxHeight: deleted ? 0 : 120 }}>
          <div style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: 100, background: "#D9534F", display: "flex", alignItems: "center", justifyContent: "center", color: "white", gap: 6, fontSize: 13, borderRadius: 12 }}>
            <Trash2 size={16} /> מחיקה
          </div>
          <div 
            onTouchStart={handleTouchStart}
            onTouchMove={handleTouchMove}
            onTouchEnd={handleTouchEnd}
            style={{
              position: "relative",
              background: dark ? "#25262B" : "#FDFBF7",
              transform: `translateX(${offset}px)`,
              transition: isDragging ? "none" : "transform 0.2s ease",
              zIndex: 2,
              borderRadius: 12
            }}
          >
            {children}
          </div>
        </div>
      );
    }

function SimpleBarChart({ data, dark }) {
      const maxPay = Math.max(...data.map(d => d.pay), 1);
      const chartHeight = 150;
      const labelColor = dark ? "#8B8F96" : "#9AA1AC";
      const borderColor = dark ? "#333438" : "#EEE9DE";
      return (
        <div style={{ width: "100%", height: "200px", display: "flex", flexDirection: "column", justifyContent: "flex-end" }}>
          <div style={{ display: "flex", alignItems: "flex-end", justifyWait: "space-between", height: `${chartHeight}px`, gap: "12px", padding: "0 8px" }}>
            {data.map((item, idx) => {
              const heightPct = (item.pay / maxPay) * 100;
              return (
                <div key={idx} style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", height: "100%", justifyContent: "flex-end" }}>
                  <div 
                    title={`${item.label}: ₪${item.pay}`}
                    style={{ 
                      width: "100%", 
                      maxWidth: "34px", 
                      height: `${Math.max(heightPct, 2)}%`, 
                      backgroundColor: "#E8952E", 
                      borderRadius: "6px 6px 0 0",
                      transition: "height 0.3s ease"
                    }} 
                  />
                </div>
              );
            })}
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", gap: "12px", padding: "8px 8px 0", borderTop: `1px solid ${borderColor}` }}>
            {data.map((item, idx) => (
              <div key={idx} style={{ flex: 1, textAlign: "center", fontFamily: "Heebo", fontSize: "12px", color: labelColor }}>
                {item.label}
              </div>
            ))}
          </div>
        </div>
      );
    }

function LiveTimerWidget({ liveShift, darkMode, stopLiveShift, navigateToSalaries }) {
      const [liveElapsed, setLiveElapsed] = useState(0);

      useEffect(() => {
        if (!liveShift) return;
        const calc = () => setLiveElapsed(Math.floor((Date.now() - liveShift.startTime) / 1000));
        calc();
        const intv = setInterval(calc, 1000);
        return () => clearInterval(intv);
      }, [liveShift]);

      if (!liveShift) return null;

      const earned = (liveElapsed / 3600) * liveShift.rate;
      const hours = Math.floor(liveElapsed / 3600);
      const mins = Math.floor((liveElapsed % 3600) / 60);
      const secs = liveElapsed % 60;
      const timeStr = `${pad(hours)}:${pad(mins)}:${pad(secs)}`;

      return (
        <div style={{
          background: darkMode ? "linear-gradient(135deg, #2D1A10 0%, #3D2214 100%)" : "linear-gradient(135deg, #FFF1E0 0%, #FDE0C3 100%)",
          border: `1.5px solid ${darkMode ? '#703B1F' : '#F0CCA0'}`,
          borderRadius: 20,
          padding: "16px 20px",
          marginBottom: 24,
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          boxShadow: darkMode ? "0 4px 12px rgba(0,0,0,0.3)" : "0 4px 12px rgba(232,149,46,0.15)",
          cursor: navigateToSalaries ? "pointer" : "default"
        }}
        onClick={() => navigateToSalaries && navigateToSalaries("salaries")}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
            <div style={{
              width: 44, height: 44, borderRadius: "50%", background: "#E8952E",
              display: "flex", alignItems: "center", justifyContent: "center", color: "#FFF",
              boxShadow: "0 0 15px rgba(232,149,46,0.5)",
              animation: "pulse 2s infinite"
            }}>
              <Clock size={22} />
            </div>
            <div>
              <div style={{ fontSize: 13, color: darkMode ? '#F2CE8A' : '#945814', fontWeight: 600, marginBottom: 2 }}>
                🟢 משמרת פעילה
              </div>
              <div style={{ fontFamily: "'Roboto Mono', monospace", fontSize: 20, fontWeight: 800, color: darkMode ? '#FFF' : '#1E2430' }}>
                {timeStr}
              </div>
            </div>
          </div>
          <div style={{ textAlign: "left" }}>
            <div style={{ fontSize: 12, color: darkMode ? '#F2CE8A' : '#945814', marginBottom: 2 }}>רווח נצבר</div>
            <div style={{ fontFamily: "'Roboto Mono', monospace", fontSize: 22, fontWeight: 900, color: "#E8952E" }}>
              ₪{earned.toFixed(2)}
            </div>
          </div>
        </div>
      );
    }