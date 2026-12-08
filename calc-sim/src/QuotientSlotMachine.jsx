import { useState, useRef, useEffect, useCallback } from "react";

// ─── Exam problems ────────────────────────────────────────────────────────────
const EXAM_PROBLEMS = [
  {
    id: "p1",
    label: "Problem 1",
    sublabel: "h = f/g",
    desc: "h(x) = f(x) / g(x) — find h′(1)",
    numerator: "f",
    denominator: "g",
    a: 1,
    fa: 3, fpa: 2, ga: 4, gpa: -1,
    answer: 11 / 16,
    answerFrac: "11/16",
    color: "#ff4488",
  },
  {
    id: "p2",
    label: "Problem 2",
    sublabel: "p = g/f",
    desc: "p(x) = g(x) / f(x) — find p′(2)",
    numerator: "g",
    denominator: "f",
    a: 2,
    fa: -1, fpa: 5, ga: 3, gpa: 2,
    answer: -17,
    answerFrac: "−17",
    color: "#ff4488",
  },
];

// ─── Slot value configs ───────────────────────────────────────────────────────
const SLOT_CONFIGS = [
  { key: "fa",  label: "f(a)",  color: "#00d4ff", min: -10, max: 10 },
  { key: "fpa", label: "f′(a)", color: "#00ffaa", min: -10, max: 10 },
  { key: "ga",  label: "g(a)",  color: "#aa66ff", min: -10, max: 10 },
  { key: "gpa", label: "g′(a)", color: "#ff9500", min: -10, max: 10 },
];

// ─── Compute quotient rule ────────────────────────────────────────────────────
function computeQuotient(fa, fpa, ga, gpa, numIsF) {
  // h = num/den → h′ = (num′·den − num·den′) / den²
  const num    = numIsF ? fa  : ga;
  const nump   = numIsF ? fpa : gpa;
  const den    = numIsF ? ga  : fa;
  const denp   = numIsF ? gpa : fpa;
  const top    = nump * den - num * denp;
  const bottom = den * den;
  return { num, nump, den, denp, top, bottom, result: bottom === 0 ? null : top / bottom };
}

// ─── Format number nicely ─────────────────────────────────────────────────────
const fmt = (n, d = 4) => {
  if (n === null || !isFinite(n)) return "undef";
  const r = parseFloat(n.toFixed(d));
  return r.toString();
};
const fmtS = (n) => {
  if (n === null) return "?";
  const r = parseFloat(n.toFixed(3));
  return r >= 0 ? `${r}` : `(${r})`;
};

// ─── Graph config ─────────────────────────────────────────────────────────────
const GW = 420, GH = 200;
const PAD = { l: 44, r: 16, t: 16, b: 30 };
const IW = GW - PAD.l - PAD.r;
const IH = GH - PAD.t - PAD.b;

function buildGraphPath(fn, xMin, xMax, yMin, yMax) {
  const toX = (x) => PAD.l + ((x - xMin) / (xMax - xMin)) * IW;
  const toY = (y) => PAD.t + IH - ((Math.max(yMin, Math.min(yMax, y)) - yMin) / (yMax - yMin)) * IH;
  let d = "", prev = false;
  for (let i = 0; i <= 400; i++) {
    const x = xMin + (i / 400) * (xMax - xMin);
    const y = fn(x);
    if (!isFinite(y) || Math.abs(y) > 200) { prev = false; continue; }
    const px = toX(x).toFixed(1), py = toY(y).toFixed(1);
    d += prev ? ` L ${px},${py}` : `M ${px},${py}`;
    prev = true;
  }
  return { d, toX, toY };
}

function niceTicks(min, max, n = 5) {
  const raw = (max - min) / n;
  const mag = Math.pow(10, Math.floor(Math.log10(Math.abs(raw) || 1)));
  const norm = raw / mag;
  const s = norm < 1.5 ? mag : norm < 3.5 ? 2 * mag : norm < 7.5 ? 5 * mag : 10 * mag;
  const start = Math.ceil(min / s) * s;
  const ticks = [];
  for (let t = start; t <= max + 1e-9; t += s) ticks.push(+t.toFixed(10));
  return ticks;
}

// ─── Quotient graph ───────────────────────────────────────────────────────────
function QuotientGraph({ fa, fpa, ga, gpa, aVal, numIsF, color }) {
  // Build local linear approximations centered at a
  const fFn  = (x) => fa  + fpa  * (x - aVal);
  const gFn  = (x) => ga  + gpa  * (x - aVal);
  const numFn = numIsF ? fFn : gFn;
  const denFn = numIsF ? gFn : fFn;
  const hFn  = (x) => {
    const d = denFn(x);
    return Math.abs(d) < 0.001 ? null : numFn(x) / d;
  };

  const xMin = aVal - 2.5, xMax = aVal + 2.5;
  const hAtA = hFn(aVal);

  // Sample y range
  const ys = [];
  for (let i = 0; i <= 80; i++) {
    const x = xMin + (i / 80) * (xMax - xMin);
    const y = hFn(x);
    if (y !== null && isFinite(y)) ys.push(y);
  }
  const yMin = Math.min(...ys) - 1, yMax = Math.max(...ys) + 1;
  const { d: hPath, toX, toY } = buildGraphPath(
    (x) => hFn(x) ?? NaN, xMin, xMax, yMin, yMax
  );

  // Compute the result and tangent slope at a
  const { result: slope } = computeQuotient(fa, fpa, ga, gpa, numIsF);
  const tangentPath = slope !== null ? (() => {
    const span = 1.2;
    const t0 = aVal - span, t1 = aVal + span;
    const { toX: tx, toY: ty } = buildGraphPath(() => 0, xMin, xMax, yMin, yMax);
    return `M ${toX(t0).toFixed(1)},${toY((hAtA ?? 0) + slope * (t0 - aVal)).toFixed(1)} L ${toX(t1).toFixed(1)},${toY((hAtA ?? 0) + slope * (t1 - aVal)).toFixed(1)}`;
  })() : null;

  const xTicks = niceTicks(xMin, xMax, 5);
  const yTicks = niceTicks(yMin, yMax, 4);
  const cx = toX(aVal), cy = hAtA !== null ? toY(hAtA) : null;
  const oy = toY(0), ox = toX(aVal);

  return (
    <svg width="100%" viewBox={`0 0 ${GW} ${GH}`} style={{ display: "block" }}>
      {/* Grid */}
      {xTicks.map((t) => (
        <line key={t} x1={toX(t)} y1={PAD.t} x2={toX(t)} y2={PAD.t + IH}
          stroke="#0c1c24" strokeWidth="1" />
      ))}
      {yTicks.map((t) => (
        <line key={t} x1={PAD.l} y1={toY(t)} x2={PAD.l + IW} y2={toY(t)}
          stroke="#0c1c24" strokeWidth="1" />
      ))}
      {/* Axes */}
      <line x1={PAD.l} y1={oy} x2={PAD.l + IW} y2={oy} stroke="#132030" strokeWidth="1.5" />
      <line x1={ox} y1={PAD.t} x2={ox} y2={PAD.t + IH} stroke="#132030" strokeWidth="1.5" />
      {/* Ticks */}
      {xTicks.map((t) => (
        <text key={t} x={toX(t)} y={PAD.t + IH + 14} textAnchor="middle"
          fill="#1a4050" fontSize="9" fontFamily="'Courier New',monospace">{fmt(t, 1)}</text>
      ))}
      {yTicks.map((t) => (
        <text key={t} x={PAD.l - 5} y={toY(t) + 3} textAnchor="end"
          fill="#1a4050" fontSize="9" fontFamily="'Courier New',monospace">{fmt(t, 1)}</text>
      ))}
      {/* h(x) curve */}
      <path d={hPath} fill="none" stroke={color} strokeWidth="2.4"
        style={{ filter: `drop-shadow(0 0 5px ${color}55)` }} />
      {/* Tangent */}
      {tangentPath && (
        <path d={tangentPath} fill="none" stroke="#ff9500" strokeWidth="2"
          strokeDasharray="7,4" opacity="0.9"
          style={{ filter: "drop-shadow(0 0 4px #ff950077)" }} />
      )}
      {/* Point */}
      {cy && (
        <>
          <line x1={cx} y1={cy} x2={cx} y2={PAD.t + IH}
            stroke={color} strokeWidth="1" strokeDasharray="3,3" opacity="0.3" />
          <line x1={PAD.l} y1={cy} x2={cx} y2={cy}
            stroke={color} strokeWidth="1" strokeDasharray="3,3" opacity="0.3" />
          <circle cx={cx} cy={cy} r="6" fill={color} stroke="#060d10" strokeWidth="2.5"
            style={{ filter: `drop-shadow(0 0 8px ${color}99)` }} />
          <circle cx={cx} cy={cy} r="11" fill="none" stroke={color} strokeWidth="1" opacity="0.3" />
        </>
      )}
      {/* Label */}
      <text x={PAD.l + 6} y={PAD.t + 12}
        fill={color} fontSize="9" fontFamily="'Courier New',monospace" opacity="0.7">
        h(x) = {numIsF ? "f" : "g"}(x) / {numIsF ? "g" : "f"}(x)
      </text>
      <text x={PAD.l + IW - 4} y={PAD.t + 12} textAnchor="end"
        fill="#ff9500" fontSize="9" fontFamily="'Courier New',monospace" opacity="0.7">
        ╌ tangent slope = h′(a)
      </text>
    </svg>
  );
}

// ─── Animated slot reel ───────────────────────────────────────────────────────
function SlotReel({ value, color, spinning, label }) {
  const [display, setDisplay] = useState(value);
  const interval = useRef();

  useEffect(() => {
    if (spinning) {
      let t = 0;
      interval.current = setInterval(() => {
        setDisplay((Math.random() * 20 - 10).toFixed(1));
        t++;
        if (t > 14) {
          clearInterval(interval.current);
          setDisplay(value);
        }
      }, 60);
    } else {
      setDisplay(value);
    }
    return () => clearInterval(interval.current);
  }, [value, spinning]);

  return (
    <div style={{
      background: `${color}0d`,
      border: `2px solid ${color}55`,
      borderRadius: 6,
      padding: "10px 8px 8px",
      textAlign: "center",
      minWidth: 72,
      position: "relative",
      overflow: "hidden",
    }}>
      {/* Scan line effect */}
      <div style={{
        position: "absolute", top: 0, left: 0, right: 0, height: "100%",
        backgroundImage: "repeating-linear-gradient(0deg, transparent, transparent 3px, rgba(0,0,0,0.08) 3px, rgba(0,0,0,0.08) 4px)",
        pointerEvents: "none",
      }} />
      <div style={{ fontSize: 9, color, letterSpacing: 2, marginBottom: 6, opacity: 0.7 }}>{label}</div>
      <div style={{
        fontSize: 26, fontWeight: "bold", color,
        fontFamily: "'Courier New', monospace",
        lineHeight: 1,
        textShadow: `0 0 12px ${color}88`,
        transition: spinning ? "none" : "all 0.2s",
        minHeight: 32,
      }}>
        {typeof display === "number" ? display : display}
      </div>
    </div>
  );
}

// ─── Number input with +/- buttons ────────────────────────────────────────────
function ValueInput({ value, onChange, color, label, min = -10, max = 10 }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 5, alignItems: "center" }}>
      <div style={{ fontSize: 9, color, letterSpacing: 2, opacity: 0.8 }}>{label}</div>
      <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
        <button
          onClick={() => onChange(Math.max(min, value - 1))}
          style={{
            width: 26, height: 26, background: `${color}18`,
            border: `1px solid ${color}44`, color, borderRadius: 3,
            cursor: "pointer", fontSize: 14, fontFamily: "'Courier New',monospace",
            display: "flex", alignItems: "center", justifyContent: "center",
          }}>−</button>
        <input
          type="number"
          value={value}
          onChange={(e) => {
            const v = parseFloat(e.target.value);
            if (!isNaN(v)) onChange(Math.max(min, Math.min(max, v)));
          }}
          style={{
            width: 52, textAlign: "center",
            background: `${color}0d`, border: `1px solid ${color}44`,
            color, borderRadius: 3, padding: "4px 2px",
            fontSize: 16, fontFamily: "'Courier New',monospace", fontWeight: "bold",
            outline: "none",
          }}
        />
        <button
          onClick={() => onChange(Math.min(max, value + 1))}
          style={{
            width: 26, height: 26, background: `${color}18`,
            border: `1px solid ${color}44`, color, borderRadius: 3,
            cursor: "pointer", fontSize: 14, fontFamily: "'Courier New',monospace",
            display: "flex", alignItems: "center", justifyContent: "center",
          }}>+</button>
      </div>
      <input
        type="range" min={min} max={max} step="0.5" value={value}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        style={{ width: 90, accentColor: color, cursor: "pointer" }}
      />
    </div>
  );
}

// ─── Formula breakdown ────────────────────────────────────────────────────────
function FormulaBreakdown({ fa, fpa, ga, gpa, numIsF, color, result }) {
  const num  = numIsF ? fa  : ga;
  const nump = numIsF ? fpa : gpa;
  const den  = numIsF ? ga  : fa;
  const denp = numIsF ? gpa : fpa;
  const hi   = numIsF ? "f" : "g";
  const lo   = numIsF ? "g" : "f";
  const top  = nump * den - num * denp;
  const bot  = den * den;

  const C = {
    hi:  numIsF ? "#00d4ff" : "#aa66ff",
    hip: numIsF ? "#00ffaa" : "#ff9500",
    lo:  numIsF ? "#aa66ff" : "#00d4ff",
    lop: numIsF ? "#ff9500" : "#00ffaa",
  };

  return (
    <div style={{
      background: "rgba(0,0,0,0.35)", border: `1px solid ${color}22`,
      borderRadius: 6, padding: "14px 16px",
      display: "flex", flexDirection: "column", gap: 10,
    }}>
      <div style={{ fontSize: 9, color, letterSpacing: 3, opacity: 0.8 }}>
        QUOTIENT RULE — STEP BY STEP
      </div>

      {/* Rule formula with color coding */}
      <div style={{
        background: "rgba(0,0,0,0.3)", border: "1px solid #0d2030",
        borderRadius: 4, padding: "10px 14px", textAlign: "center",
      }}>
        <div style={{ fontSize: 9, color: "#2a5a6a", letterSpacing: 2, marginBottom: 8 }}>
          THE FORMULA — LO d(HI) − HI d(LO) over LO²
        </div>
        <div style={{ fontSize: 15, fontFamily: "'Courier New',monospace", lineHeight: 2 }}>
          <span style={{ color: C.hip }}>HI′</span>
          <span style={{ color: "#4a7a8a" }}>·</span>
          <span style={{ color: C.lo }}>LO</span>
          <span style={{ color: "#4a7a8a" }}>  −  </span>
          <span style={{ color: C.hi }}>HI</span>
          <span style={{ color: "#4a7a8a" }}>·</span>
          <span style={{ color: C.lop }}>LO′</span>
          <br />
          <div style={{ borderTop: "1px solid #1a4050", margin: "2px auto", width: "80%" }} />
          <span style={{ color: C.lo }}>LO</span>
          <span style={{ color: "#4a7a8a" }}>²</span>
        </div>
      </div>

      {/* Step 1: identify */}
      <div style={{
        background: "rgba(255,255,255,0.02)", border: "1px solid #0d2030",
        borderRadius: 4, padding: "8px 12px",
      }}>
        <div style={{ fontSize: 8, color: "#2a5a6a", letterSpacing: 2, marginBottom: 6 }}>
          STEP 1 — LABEL HI AND LO
        </div>
        <div style={{ display: "flex", gap: 18, flexWrap: "wrap" }}>
          <div>
            <span style={{ fontSize: 9, color: "#2a5a6a", marginRight: 5 }}>HI =</span>
            <span style={{ fontSize: 14, color: C.hi, fontFamily: "'Courier New',monospace", fontWeight: "bold" }}>
              {hi}(a) = {fmtS(num)}
            </span>
          </div>
          <div>
            <span style={{ fontSize: 9, color: "#2a5a6a", marginRight: 5 }}>HI′ =</span>
            <span style={{ fontSize: 14, color: C.hip, fontFamily: "'Courier New',monospace", fontWeight: "bold" }}>
              {hi}′(a) = {fmtS(nump)}
            </span>
          </div>
          <div>
            <span style={{ fontSize: 9, color: "#2a5a6a", marginRight: 5 }}>LO =</span>
            <span style={{ fontSize: 14, color: C.lo, fontFamily: "'Courier New',monospace", fontWeight: "bold" }}>
              {lo}(a) = {fmtS(den)}
            </span>
          </div>
          <div>
            <span style={{ fontSize: 9, color: "#2a5a6a", marginRight: 5 }}>LO′ =</span>
            <span style={{ fontSize: 14, color: C.lop, fontFamily: "'Courier New',monospace", fontWeight: "bold" }}>
              {lo}′(a) = {fmtS(denp)}
            </span>
          </div>
        </div>
      </div>

      {/* Step 2: numerator */}
      <div style={{
        background: "rgba(255,255,255,0.02)", border: "1px solid #0d2030",
        borderRadius: 4, padding: "8px 12px",
      }}>
        <div style={{ fontSize: 8, color: "#2a5a6a", letterSpacing: 2, marginBottom: 6 }}>
          STEP 2 — COMPUTE NUMERATOR: HI′·LO − HI·LO′
        </div>
        <div style={{ fontSize: 13, fontFamily: "'Courier New',monospace", lineHeight: 1.9 }}>
          <span style={{ color: C.hip }}>{fmtS(nump)}</span>
          <span style={{ color: "#4a7a8a" }}>·</span>
          <span style={{ color: C.lo }}>{fmtS(den)}</span>
          <span style={{ color: "#4a7a8a" }}> − </span>
          <span style={{ color: C.hi }}>{fmtS(num)}</span>
          <span style={{ color: "#4a7a8a" }}>·</span>
          <span style={{ color: C.lop }}>{fmtS(denp)}</span>
          <span style={{ color: "#4a7a8a" }}> = </span>
          <span style={{ color: "#00ffaa", fontWeight: "bold" }}>
            {fmtS(nump * den)} − {fmtS(num * denp)} = {fmtS(top)}
          </span>
        </div>
      </div>

      {/* Step 3: denominator */}
      <div style={{
        background: "rgba(255,255,255,0.02)", border: "1px solid #0d2030",
        borderRadius: 4, padding: "8px 12px",
      }}>
        <div style={{ fontSize: 8, color: "#2a5a6a", letterSpacing: 2, marginBottom: 6 }}>
          STEP 3 — COMPUTE DENOMINATOR: LO²
        </div>
        <div style={{ fontSize: 13, fontFamily: "'Courier New',monospace" }}>
          <span style={{ color: C.lo }}>{fmtS(den)}</span>
          <span style={{ color: "#4a7a8a" }}>² = </span>
          <span style={{ color: "#00ffaa", fontWeight: "bold" }}>{fmtS(bot)}</span>
        </div>
      </div>

      {/* Final answer */}
      <div style={{
        background: bot === 0 ? "rgba(255,68,68,0.1)" : "rgba(255,149,0,0.1)",
        border: `2px solid ${bot === 0 ? "#ff4444" : "#ff9500"}`,
        borderRadius: 4, padding: "12px 14px", textAlign: "center",
      }}>
        <div style={{ fontSize: 9, color: "#ff9500", letterSpacing: 3, marginBottom: 6 }}>
          FINAL ANSWER
        </div>
        {bot === 0 ? (
          <div style={{ fontSize: 16, color: "#ff4444", fontFamily: "'Courier New',monospace" }}>
            undefined — denominator is 0
          </div>
        ) : (
          <>
            <div style={{ fontSize: 14, fontFamily: "'Courier New',monospace", color: "#7a8a9a", marginBottom: 4 }}>
              <span style={{ color: "#00ffaa" }}>{fmtS(top)}</span>
              <span style={{ color: "#4a7a8a" }}> / </span>
              <span style={{ color: "#00ffaa" }}>{fmtS(bot)}</span>
              <span style={{ color: "#4a7a8a" }}> = </span>
            </div>
            <div style={{ fontSize: 28, fontWeight: "bold", color: "#ff9500",
              fontFamily: "'Courier New',monospace",
              textShadow: "0 0 16px #ff950088",
            }}>
              {fmt(result, 4)}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

// ─── Main App ─────────────────────────────────────────────────────────────────
export default function QuotientSlotMachine() {
  const [examIdx, setExamIdx] = useState(0);
  const [mode, setMode] = useState("exam"); // "exam" | "free"
  const [spinning, setSpinning] = useState(false);

  const exam = EXAM_PROBLEMS[examIdx];

  // Free mode values
  const [free, setFree] = useState({ fa: 3, fpa: 2, ga: 4, gpa: -1 });
  const [freeNum, setFreeNum] = useState(true); // true = f/g, false = g/f
  const [freeA, setFreeA] = useState(1);

  // Active values
  const isExam = mode === "exam";
  const vals = isExam
    ? { fa: exam.fa, fpa: exam.fpa, ga: exam.ga, gpa: exam.gpa }
    : free;
  const numIsF = isExam ? exam.numerator === "f" : freeNum;
  const aVal = isExam ? exam.a : freeA;

  const { top, bottom: bot, result } = computeQuotient(
    vals.fa, vals.fpa, vals.ga, vals.gpa, numIsF
  );

  const nearExamAnswer = isExam && result !== null &&
    Math.abs(result - exam.answer) < 0.001;

  // Slot machine spin
  const spin = () => {
    setSpinning(true);
    setTimeout(() => setSpinning(false), 1100);
  };

  // Load exam into free mode
  const loadExamIntoFree = () => {
    setFree({ fa: exam.fa, fpa: exam.fpa, ga: exam.ga, gpa: exam.gpa });
    setFreeNum(exam.numerator === "f");
    setFreeA(exam.a);
    setMode("free");
  };

  const color = exam.color;

  return (
    <div style={{
      minHeight: "100vh",
      background: "#060d10",
      backgroundImage:
        "radial-gradient(ellipse 65% 35% at 50% 0%, rgba(255,68,136,0.05), transparent)," +
        "linear-gradient(rgba(255,68,136,0.014) 1px, transparent 1px)," +
        "linear-gradient(90deg, rgba(255,68,136,0.014) 1px, transparent 1px)",
      backgroundSize: "auto, 44px 44px, 44px 44px",
      fontFamily: "'Courier New', monospace",
      color: "#b8d0e0",
      padding: "18px 20px 36px",
      display: "flex",
      flexDirection: "column",
      alignItems: "center",
    }}>

      {/* ── Header ── */}
      <div style={{ textAlign: "center", marginBottom: 16 }}>
        <div style={{ fontSize: 9, color: "#3a1a2a", letterSpacing: 4, marginBottom: 5 }}>
          CALC 1 · SIM 05 OF 09 · QUOTIENT RULE
        </div>
        <div style={{
          fontSize: 22, fontWeight: "bold", color,
          letterSpacing: 2, textShadow: `0 0 24px ${color}55`,
        }}>
          QUOTIENT RULE SLOT MACHINE
        </div>
        <div style={{ fontSize: 10, color: "#3a1a2a", marginTop: 5 }}>
          plug in the table values · watch the formula fill · get the answer
        </div>
      </div>

      {/* ── Mode + exam selector ── */}
      <div style={{ display: "flex", gap: 8, marginBottom: 14, flexWrap: "wrap", justifyContent: "center" }}>
        {EXAM_PROBLEMS.map((p, i) => (
          <button key={p.id} onClick={() => { setExamIdx(i); setMode("exam"); }} style={{
            background: mode === "exam" && examIdx === i ? `${color}18` : "rgba(0,0,0,0.3)",
            border: `1px solid ${mode === "exam" && examIdx === i ? color : "#1a2a3a"}`,
            color: mode === "exam" && examIdx === i ? color : "#2a4a5a",
            padding: "5px 14px", borderRadius: 4, cursor: "pointer",
            fontSize: 10, fontFamily: "'Courier New',monospace", letterSpacing: 1,
            transition: "all 0.15s",
          }}>
            {p.label}
            <span style={{ fontSize: 8, opacity: 0.55, marginLeft: 5 }}>{p.sublabel}</span>
          </button>
        ))}
        <button onClick={() => setMode("free")} style={{
          background: mode === "free" ? "rgba(0,255,170,0.1)" : "rgba(0,0,0,0.3)",
          border: `1px solid ${mode === "free" ? "#00ffaa" : "#1a2a3a"}`,
          color: mode === "free" ? "#00ffaa" : "#2a4a5a",
          padding: "5px 14px", borderRadius: 4, cursor: "pointer",
          fontSize: 10, fontFamily: "'Courier New',monospace", letterSpacing: 1,
          transition: "all 0.15s",
        }}>
          FREE MODE
        </button>
      </div>

      {/* ── Main layout ── */}
      <div style={{
        width: "100%", maxWidth: 980,
        display: "grid", gridTemplateColumns: "1fr 400px", gap: 14,
      }}>

        {/* ── Left column ── */}
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>

          {/* Problem statement */}
          <div style={{
            background: `${color}0c`, border: `1px solid ${color}33`,
            borderRadius: 5, padding: "10px 16px",
            fontSize: 12, color,
            display: "flex", justifyContent: "space-between", alignItems: "center",
          }}>
            <div>
              <span style={{ fontSize: 9, color: "#3a2a4a", letterSpacing: 2, display: "block", marginBottom: 3 }}>
                {isExam ? "EXAM PROBLEM" : "FREE MODE"}
              </span>
              {isExam ? exam.desc : `h(x) = ${freeNum ? "f" : "g"}(x) / ${freeNum ? "g" : "f"}(x) — find h′(${freeA})`}
            </div>
            {isExam && (
              <button onClick={loadExamIntoFree} style={{
                background: "rgba(0,255,170,0.07)", border: "1px solid #00ffaa33",
                color: "#00ffaa66", padding: "3px 10px", borderRadius: 3,
                cursor: "pointer", fontSize: 9, fontFamily: "'Courier New',monospace",
              }}>
                EDIT VALUES →
              </button>
            )}
          </div>

          {/* Value table / inputs */}
          <div style={{
            background: "rgba(0,0,0,0.35)", border: "1px solid #0d1e26",
            borderRadius: 6, padding: "14px 16px",
          }}>
            <div style={{ fontSize: 9, color: "#2a5a6a", letterSpacing: 3, marginBottom: 14 }}>
              {isExam ? "GIVEN VALUE TABLE" : "SET YOUR VALUES"}
            </div>

            {isExam ? (
              /* Exam mode: styled value table */
              <div style={{ display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: 10 }}>
                {SLOT_CONFIGS.map((cfg) => (
                  <SlotReel
                    key={cfg.key}
                    value={vals[cfg.key]}
                    color={cfg.color}
                    spinning={spinning}
                    label={cfg.label}
                  />
                ))}
              </div>
            ) : (
              /* Free mode: interactive inputs */
              <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: 12 }}>
                  {SLOT_CONFIGS.map((cfg) => (
                    <ValueInput
                      key={cfg.key}
                      value={free[cfg.key]}
                      onChange={(v) => setFree((prev) => ({ ...prev, [cfg.key]: v }))}
                      color={cfg.color}
                      label={cfg.label}
                    />
                  ))}
                </div>
                <div style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
                  <div style={{ display: "flex", gap: 8 }}>
                    <button onClick={() => setFreeNum(true)} style={{
                      background: freeNum ? "rgba(0,212,255,0.12)" : "rgba(0,0,0,0.3)",
                      border: `1px solid ${freeNum ? "#00d4ff" : "#1a2a3a"}`,
                      color: freeNum ? "#00d4ff" : "#2a5a6a",
                      padding: "4px 12px", borderRadius: 3, cursor: "pointer",
                      fontSize: 10, fontFamily: "'Courier New',monospace",
                    }}>h = f / g</button>
                    <button onClick={() => setFreeNum(false)} style={{
                      background: !freeNum ? "rgba(170,102,255,0.12)" : "rgba(0,0,0,0.3)",
                      border: `1px solid ${!freeNum ? "#aa66ff" : "#1a2a3a"}`,
                      color: !freeNum ? "#aa66ff" : "#2a5a6a",
                      padding: "4px 12px", borderRadius: 3, cursor: "pointer",
                      fontSize: 10, fontFamily: "'Courier New',monospace",
                    }}>h = g / f</button>
                  </div>
                  <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                    <span style={{ fontSize: 9, color: "#2a5a6a" }}>evaluate at a =</span>
                    <input
                      type="number" value={freeA}
                      onChange={(e) => setFreeA(parseFloat(e.target.value) || 0)}
                      style={{
                        width: 50, textAlign: "center",
                        background: "rgba(0,0,0,0.3)", border: "1px solid #1a3a4a",
                        color: "#00d4ff", borderRadius: 3, padding: "3px",
                        fontSize: 14, fontFamily: "'Courier New',monospace", outline: "none",
                      }}
                    />
                  </div>
                </div>
              </div>
            )}

            {/* Spin button (exam mode) */}
            {isExam && (
              <button onClick={spin} style={{
                marginTop: 14, width: "100%",
                background: `${color}12`, border: `1px solid ${color}44`,
                color, padding: "8px", borderRadius: 4, cursor: "pointer",
                fontSize: 11, fontFamily: "'Courier New',monospace", letterSpacing: 2,
                transition: "all 0.15s",
              }}>
                {spinning ? "SPINNING..." : "🎰 SPIN THE REELS"}
              </button>
            )}
          </div>

          {/* Live answer banner */}
          <div style={{
            background: nearExamAnswer
              ? "rgba(255,149,0,0.14)" : bot === 0
              ? "rgba(255,68,68,0.1)" : "rgba(0,0,0,0.35)",
            border: `2px solid ${nearExamAnswer ? "#ff9500" : bot === 0 ? "#ff4444" : "#0d1e26"}`,
            borderRadius: 6, padding: "14px 20px",
            display: "flex", justifyContent: "space-between", alignItems: "center",
            transition: "all 0.3s",
          }}>
            <div>
              <div style={{ fontSize: 9, color: "#2a5a6a", letterSpacing: 3, marginBottom: 4 }}>
                h′(a) = LO d(HI) − HI d(LO) all over LO²
              </div>
              <div style={{ fontSize: 11, color: "#3a6a7a", fontFamily: "'Courier New',monospace" }}>
                = (
                <span style={{ color: "#00ffaa" }}>{fmtS(vals.fpa * (numIsF ? vals.ga : vals.fa) - vals.fa * (numIsF ? vals.gpa : vals.fpa))}</span>
                {" "}/ <span style={{ color: "#00ffaa" }}>
                  {fmtS((numIsF ? vals.ga : vals.fa) ** 2)}
                </span>) = <span style={{ color: "#ff9500", fontWeight: "bold" }}>{fmt(result, 4)}</span>
              </div>
            </div>
            <div style={{ textAlign: "right" }}>
              <div style={{ fontSize: 9, color: "#2a5a6a", letterSpacing: 2, marginBottom: 2 }}>ANSWER</div>
              <div style={{
                fontSize: 32, fontWeight: "bold",
                color: nearExamAnswer ? "#ff9500" : bot === 0 ? "#ff4444" : "#e0e8f0",
                fontFamily: "'Courier New',monospace",
                textShadow: nearExamAnswer ? "0 0 20px #ff950088" : "none",
                transition: "all 0.2s",
              }}>
                {fmt(result, 4)}
              </div>
              {isExam && nearExamAnswer && (
                <div style={{ fontSize: 10, color: "#ff9500", marginTop: 2 }}>
                  ✓ = {exam.answerFrac}
                </div>
              )}
            </div>
          </div>

          {/* Graph */}
          <div style={{
            background: "rgba(0,0,0,0.35)", border: "1px solid #0d1e26",
            borderRadius: 6, padding: "10px 12px 4px",
          }}>
            <div style={{ fontSize: 9, color, letterSpacing: 2, opacity: 0.7, marginBottom: 4 }}>
              h(x) GRAPH — LOCAL LINEAR APPROX · TANGENT SLOPE = h′(a)
            </div>
            <QuotientGraph
              fa={vals.fa} fpa={vals.fpa} ga={vals.ga} gpa={vals.gpa}
              aVal={aVal} numIsF={numIsF} color={color}
            />
            <div style={{ fontSize: 8, color: "#1a3a4a", textAlign: "center", marginTop: 2, paddingBottom: 4 }}>
              based on linear approximations — changes live with your values
            </div>
          </div>
        </div>

        {/* ── Right column: formula breakdown ── */}
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>

          <FormulaBreakdown
            fa={vals.fa} fpa={vals.fpa} ga={vals.ga} gpa={vals.gpa}
            numIsF={numIsF} color={color} result={result}
          />

          {/* Memory anchor */}
          <div style={{
            background: "rgba(0,0,0,0.25)", border: `1px solid ${color}18`,
            borderRadius: 5, padding: "12px 14px",
          }}>
            <div style={{ fontSize: 9, color, letterSpacing: 3, marginBottom: 10 }}>
              MEMORY ANCHOR
            </div>
            <div style={{
              fontSize: 15, textAlign: "center", lineHeight: 2.2,
              fontFamily: "'Courier New',monospace",
            }}>
              <div>
                <span style={{ color: "#00ffaa" }}>HI′</span>
                <span style={{ color: "#4a7a8a" }}>·</span>
                <span style={{ color: "#aa66ff" }}>LO</span>
                <span style={{ color: "#4a7a8a" }}> − </span>
                <span style={{ color: "#00d4ff" }}>HI</span>
                <span style={{ color: "#4a7a8a" }}>·</span>
                <span style={{ color: "#ff9500" }}>LO′</span>
              </div>
              <div style={{ borderTop: "1px solid #1a4050", margin: "0 auto", width: "60%", marginBottom: 4 }} />
              <div>
                <span style={{ color: "#aa66ff" }}>LO</span>
                <span style={{ color: "#4a7a8a" }}>²</span>
              </div>
            </div>
            <div style={{ marginTop: 10, fontSize: 10, color: "#1a5a6a", lineHeight: 1.8 }}>
              <div>① Label HI (top) and LO (bottom)</div>
              <div>② Compute HI′ and LO′ separately</div>
              <div>③ Plug into formula — arithmetic only</div>
              <div style={{ color: "#ff4444", marginTop: 4 }}>
                ✗ NEVER: (f/g)′ ≠ f′/g′
              </div>
            </div>
          </div>

          {/* Common trap card */}
          <div style={{
            background: "rgba(255,68,68,0.06)", border: "1px solid #ff444433",
            borderRadius: 5, padding: "12px 14px", fontSize: 10, lineHeight: 1.8,
          }}>
            <div style={{ color: "#ff4444", fontSize: 9, letterSpacing: 3, marginBottom: 6 }}>
              ⚠ COMMON TRAPS
            </div>
            <div style={{ color: "#7a3a3a" }}>
              <div><span style={{ color: "#ff6644" }}>TRAP 1</span> — Sign error: it's HI′·LO <span style={{ color: "#ff4444" }}>MINUS</span> HI·LO′. Not plus.</div>
              <div><span style={{ color: "#ff6644" }}>TRAP 2</span> — Denominator is LO<span style={{ color: "#ff4444" }}>²</span> not just LO.</div>
              <div><span style={{ color: "#ff6644" }}>TRAP 3</span> — If LO = constant, <span style={{ color: "#ff4444" }}>skip</span> quotient rule. Just pull it out front.</div>
              <div><span style={{ color: "#ff6644" }}>TRAP 4</span> — Check if g/f or f/g. The ORDER matters.</div>
            </div>
          </div>
        </div>
      </div>

      <style>{`
        button:hover { opacity: 0.82; }
        input[type="number"]::-webkit-inner-spin-button { opacity: 0.3; }
      `}</style>
    </div>
  );
}