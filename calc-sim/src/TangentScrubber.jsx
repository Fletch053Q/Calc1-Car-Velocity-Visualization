import { useState, useRef, useCallback, useEffect } from "react";

// ─── Function library ───────────────────────────────────────────────────────
const FUNCTIONS = [
  {
    id: "f1",
    label: "f(x) = x² − 4x + 1",
    latex: "f(x) = x² − 4x + 1",
    dlabel: "f′(x) = 2x − 4",
    f: (x) => x * x - 4 * x + 1,
    df: (x) => 2 * x - 4,
    xMin: -0.5,
    xMax: 5.5,
    yMin: -4.5,
    yMax: 9,
    dyMin: -6,
    dyMax: 8,
    examX: 3,
    examNote: "Exam problem: x = 3 → slope = 2, tangent: y = 2x − 8",
    color: "#00d4ff",
  },
  {
    id: "f2",
    label: "f(x) = 1/x + 2x",
    latex: "f(x) = 1/x + 2x",
    dlabel: "f′(x) = −1/x² + 2",
    f: (x) => 1 / x + 2 * x,
    df: (x) => -1 / (x * x) + 2,
    xMin: 0.15,
    xMax: 4,
    yMin: -1,
    yMax: 12,
    dyMin: -3,
    dyMax: 4,
    examX: 1,
    examNote: "Exam problem: x = 1 → slope = 1, tangent: y = x + 2",
    color: "#ff9500",
  },
  {
    id: "f3",
    label: "f(x) = x³ − 3x",
    latex: "f(x) = x³ − 3x",
    dlabel: "f′(x) = 3x² − 3",
    f: (x) => x * x * x - 3 * x,
    df: (x) => 3 * x * x - 3,
    xMin: -2.4,
    xMax: 2.4,
    yMin: -3.5,
    yMax: 3.5,
    dyMin: -4,
    dyMax: 10,
    examX: 1,
    examNote: "Bonus: x = 1 → slope = 0, horizontal tangent (local min)",
    color: "#aa66ff",
  },
];

// ─── Graph dimensions ────────────────────────────────────────────────────────
const GW = 520, GH = 210;
const PAD = { l: 52, r: 18, t: 18, b: 36 };
const IW = GW - PAD.l - PAD.r;
const IH = GH - PAD.t - PAD.b;

function makeTransform(xMin, xMax, yMin, yMax) {
  const toPixX = (x) => PAD.l + ((x - xMin) / (xMax - xMin)) * IW;
  const toPixY = (y) => PAD.t + IH - ((y - yMin) / (yMax - yMin)) * IH;
  const fromPixX = (px) => xMin + ((px - PAD.l) / IW) * (xMax - xMin);
  return { toPixX, toPixY, fromPixX };
}

function buildCurvePath(f, xMin, xMax, toPixX, toPixY, steps = 400) {
  const pts = [];
  for (let i = 0; i <= steps; i++) {
    const x = xMin + (i / steps) * (xMax - xMin);
    const y = f(x);
    if (!isFinite(y) || Math.abs(y) > 1e6) {
      if (pts.length > 0) pts.push(null); // break
      continue;
    }
    pts.push([toPixX(x), toPixY(y)]);
  }
  // Build SVG path with breaks
  let d = "";
  pts.forEach((pt, i) => {
    if (!pt) { d += " "; return; }
    const prev = pts[i - 1];
    if (!prev || prev === null) d += `M ${pt[0].toFixed(2)},${pt[1].toFixed(2)}`;
    else d += ` L ${pt[0].toFixed(2)},${pt[1].toFixed(2)}`;
  });
  return d;
}

function buildAxes(xMin, xMax, yMin, yMax, toPixX, toPixY) {
  // Axis lines at y=0 and x=0 if in range
  const lines = [];
  if (yMin < 0 && yMax > 0) {
    lines.push({ x1: PAD.l, y1: toPixY(0), x2: PAD.l + IW, y2: toPixY(0), kind: "zero" });
  }
  if (xMin < 0 && xMax > 0) {
    lines.push({ x1: toPixX(0), y1: PAD.t, x2: toPixX(0), y2: PAD.t + IH, kind: "zero" });
  }
  // Border axes
  lines.push({ x1: PAD.l, y1: PAD.t + IH, x2: PAD.l + IW, y2: PAD.t + IH, kind: "axis" });
  lines.push({ x1: PAD.l, y1: PAD.t, x2: PAD.l, y2: PAD.t + IH, kind: "axis" });
  return lines;
}

function niceTicks(min, max, count = 6) {
  const range = max - min;
  const raw = range / count;
  const mag = Math.pow(10, Math.floor(Math.log10(raw)));
  const norm = raw / mag;
  const step = norm < 1.5 ? mag : norm < 3.5 ? 2 * mag : norm < 7.5 ? 5 * mag : 10 * mag;
  const start = Math.ceil(min / step) * step;
  const ticks = [];
  for (let t = start; t <= max + 1e-9; t += step) {
    ticks.push(parseFloat(t.toFixed(10)));
  }
  return ticks;
}

// ─── Graph component ─────────────────────────────────────────────────────────
function Graph({
  fn, curX, onDrag, showTangent, showSlopeTriangle,
  isDerivGraph, linkedX, color,
}) {
  const svgRef = useRef();
  const dragging = useRef(false);

  const { f, df, xMin, xMax, yMin, yMax, dyMin, dyMax } = fn;
  const actualYMin = isDerivGraph ? dyMin : yMin;
  const actualYMax = isDerivGraph ? dyMax : yMax;
  const { toPixX, toPixY, fromPixX } = makeTransform(xMin, xMax, actualYMin, actualYMax);
  const func = isDerivGraph ? df : f;

  // Current point
  const cx = toPixX(curX);
  const rawY = func(curX);
  const cy = isFinite(rawY) ? toPixY(rawY) : null;

  // Tangent line (only on main graph)
  let tangentLine = null;
  if (showTangent && !isDerivGraph && isFinite(df(curX))) {
    const slope = df(curX);
    const yAtX = f(curX);
    const span = (xMax - xMin) * 0.45;
    const tx0 = Math.max(xMin, curX - span);
    const tx1 = Math.min(xMax, curX + span);
    tangentLine = {
      x1: toPixX(tx0), y1: toPixY(yAtX + slope * (tx0 - curX)),
      x2: toPixX(tx1), y2: toPixY(yAtX + slope * (tx1 - curX)),
    };
  }

  // Slope triangle
  let slopeTriangle = null;
  if (showSlopeTriangle && !isDerivGraph && isFinite(df(curX))) {
    const slope = df(curX);
    const yAtX = f(curX);
    const run = (xMax - xMin) * 0.12;
    const x0 = curX, y0 = yAtX;
    const x1 = curX + run, y1 = yAtX;
    const x2 = curX + run, y2 = yAtX + slope * run;
    slopeTriangle = {
      px0: toPixX(x0), py0: toPixY(y0),
      px1: toPixX(x1), py1: toPixY(y1),
      px2: toPixX(x2), py2: toPixY(y2),
      run: run.toFixed(2),
      rise: (slope * run).toFixed(2),
      slope,
    };
  }

  const curvePath = buildCurvePath(func, xMin, xMax, toPixX, toPixY);
  const axes = buildAxes(xMin, xMax, actualYMin, actualYMax, toPixX, toPixY);
  const xTicks = niceTicks(xMin, xMax, 7);
  const yTicks = niceTicks(actualYMin, actualYMax, 5);

  const handleMouseDown = (e) => {
    dragging.current = true;
    handleMove(e);
    e.preventDefault();
  };
  const handleMouseMove = (e) => { if (dragging.current) handleMove(e); };
  const handleMouseUp = () => { dragging.current = false; };

  const handleMove = (e) => {
    if (!svgRef.current) return;
    const rect = svgRef.current.getBoundingClientRect();
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const px = (clientX - rect.left) * (GW / rect.width);
    const mx = fromPixX(px);
    const clamped = Math.max(xMin + 0.01, Math.min(xMax - 0.01, mx));
    onDrag(clamped);
  };

  useEffect(() => {
    window.addEventListener("mouseup", handleMouseUp);
    window.addEventListener("touchend", handleMouseUp);
    return () => {
      window.removeEventListener("mouseup", handleMouseUp);
      window.removeEventListener("touchend", handleMouseUp);
    };
  }, []);

  return (
    <svg
      ref={svgRef}
      width="100%"
      viewBox={`0 0 ${GW} ${GH}`}
      style={{ display: "block", cursor: "crosshair", userSelect: "none", touchAction: "none" }}
      onMouseDown={!isDerivGraph ? handleMouseDown : undefined}
      onMouseMove={!isDerivGraph ? handleMouseMove : undefined}
      onTouchStart={!isDerivGraph ? (e) => { dragging.current = true; handleMove(e); } : undefined}
      onTouchMove={!isDerivGraph ? handleMove : undefined}
    >
      {/* Grid */}
      {xTicks.map((t) => (
        <line key={`gx${t}`} x1={toPixX(t)} y1={PAD.t} x2={toPixX(t)} y2={PAD.t + IH}
          stroke="#111d22" strokeWidth="1" />
      ))}
      {yTicks.map((t) => (
        <line key={`gy${t}`} x1={PAD.l} y1={toPixY(t)} x2={PAD.l + IW} y2={toPixY(t)}
          stroke="#111d22" strokeWidth="1" />
      ))}

      {/* Axes */}
      {axes.map((ax, i) => (
        <line key={i} {...ax}
          stroke={ax.kind === "zero" ? "#1e3a42" : "#1e3a42"}
          strokeWidth={ax.kind === "zero" ? 1.5 : 1.5} />
      ))}

      {/* Tick labels */}
      {xTicks.map((t) => (
        <text key={`tx${t}`} x={toPixX(t)} y={PAD.t + IH + 16}
          textAnchor="middle" fill="#2a5a6a" fontSize="10" fontFamily="'Courier New',monospace">
          {t % 1 === 0 ? t : t.toFixed(1)}
        </text>
      ))}
      {yTicks.map((t) => (
        <text key={`ty${t}`} x={PAD.l - 7} y={toPixY(t) + 3.5}
          textAnchor="end" fill="#2a5a6a" fontSize="10" fontFamily="'Courier New',monospace">
          {t % 1 === 0 ? t : t.toFixed(1)}
        </text>
      ))}

      {/* Vertical cursor line (synced across both graphs) */}
      <line
        x1={toPixX(curX)} y1={PAD.t} x2={toPixX(curX)} y2={PAD.t + IH}
        stroke={color} strokeWidth="1" opacity="0.2" strokeDasharray="4,3" />

      {/* Tangent line */}
      {tangentLine && (
        <line {...tangentLine}
          stroke="#ff9500" strokeWidth="2.2" strokeDasharray="8,4" opacity="0.95"
          style={{ filter: "drop-shadow(0 0 4px #ff950066)" }} />
      )}

      {/* Slope triangle */}
      {slopeTriangle && (() => {
        const { px0, py0, px1, py1, px2, py2, run, rise, slope } = slopeTriangle;
        return (
          <g opacity="0.7">
            <polygon
              points={`${px0},${py0} ${px1},${py1} ${px2},${py2}`}
              fill={color} fillOpacity="0.07"
              stroke={color} strokeWidth="1" strokeDasharray="3,2" />
            <text x={(px0 + px1) / 2} y={py1 + (py2 > py1 ? 13 : -5)}
              textAnchor="middle" fill={color} fontSize="9" fontFamily="'Courier New',monospace">
              run={run}
            </text>
            <text x={px2 + 5} y={(py1 + py2) / 2 + 3}
              textAnchor="start" fill="#ff9500" fontSize="9" fontFamily="'Courier New',monospace">
              rise={rise}
            </text>
          </g>
        );
      })()}

      {/* Curve */}
      <path d={curvePath} fill="none" stroke={color} strokeWidth="2.5"
        style={{ filter: `drop-shadow(0 0 5px ${color}44)` }} />

      {/* Derivative value dot on deriv graph matches main x position */}
      {isDerivGraph && cy !== null && (
        <>
          <line x1={PAD.l} y1={cy} x2={toPixX(curX)} y2={cy}
            stroke="#ff9500" strokeWidth="1" strokeDasharray="3,3" opacity="0.5" />
          <circle cx={cx} cy={cy} r="6" fill="#ff9500" stroke="#060d10" strokeWidth="2"
            style={{ filter: "drop-shadow(0 0 6px #ff950099)" }} />
          <circle cx={cx} cy={cy} r="11" fill="none" stroke="#ff9500" strokeWidth="1" opacity="0.3" />
        </>
      )}

      {/* Main curve point */}
      {!isDerivGraph && cy !== null && (
        <>
          <circle cx={cx} cy={cy} r="7" fill={color} stroke="#060d10" strokeWidth="2.5"
            style={{ cursor: "grab", filter: `drop-shadow(0 0 8px ${color}99)` }} />
          <circle cx={cx} cy={cy} r="13" fill="none" stroke={color} strokeWidth="1" opacity="0.3" />
        </>
      )}
    </svg>
  );
}

// ─── Main App ────────────────────────────────────────────────────────────────
export default function TangentScrubber() {
  const [fnIdx, setFnIdx] = useState(0);
  const [curX, setCurX] = useState(FUNCTIONS[0].examX);
  const [showTangent, setShowTangent] = useState(true);
  const [showSlopeTriangle, setShowSlopeTriangle] = useState(true);
  const [showDerivGraph, setShowDerivGraph] = useState(true);
  const [examFlash, setExamFlash] = useState(false);

  const fn = FUNCTIONS[fnIdx];
  const { f, df, color, examX } = fn;
  const curY = f(curX);
  const slope = df(curX);
  const b = curY - slope * curX;

  // Tangent equation string
  const slopeStr = Math.abs(slope) < 0.0005 ? "0" : slope.toFixed(4);
  const bStr = Math.abs(b) < 0.0005 ? "0" :
    (b >= 0 ? `+ ${b.toFixed(4)}` : `− ${Math.abs(b).toFixed(4)}`);
  const tangentEq = `y = ${slopeStr}x ${bStr}`;

  // Check near exam point
  const nearExam = Math.abs(curX - examX) < 0.08;

  // Keyboard
  useEffect(() => {
    const step = (fn.xMax - fn.xMin) / 200;
    const onKey = (e) => {
      if (e.key === "ArrowRight") setCurX((x) => Math.min(fn.xMax - 0.01, x + step * (e.shiftKey ? 5 : 1)));
      if (e.key === "ArrowLeft")  setCurX((x) => Math.max(fn.xMin + 0.01, x - step * (e.shiftKey ? 5 : 1)));
      if (["ArrowLeft","ArrowRight"].includes(e.key)) e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [fn]);

  // When switching functions, snap to exam point
  const switchFn = (i) => {
    setFnIdx(i);
    setCurX(FUNCTIONS[i].examX);
  };

  // Snap to exam x
  const snapToExam = () => {
    setCurX(examX);
    setExamFlash(true);
    setTimeout(() => setExamFlash(false), 1200);
  };

  return (
    <div style={{
      minHeight: "100vh",
      background: "#060d10",
      backgroundImage:
        "radial-gradient(ellipse 70% 40% at 50% 0%, rgba(0,180,255,0.05), transparent)," +
        "linear-gradient(rgba(0,180,255,0.018) 1px, transparent 1px)," +
        "linear-gradient(90deg, rgba(0,180,255,0.018) 1px, transparent 1px)",
      backgroundSize: "auto, 40px 40px, 40px 40px",
      fontFamily: "'Courier New', monospace",
      color: "#b8d8e0",
      padding: "18px 20px 30px",
      display: "flex",
      flexDirection: "column",
      alignItems: "center",
      gap: 0,
    }}>

      {/* ── Header ── */}
      <div style={{ textAlign: "center", marginBottom: 16 }}>
        <div style={{ fontSize: 9, color: "#2a5a6a", letterSpacing: 4, marginBottom: 5 }}>
          CALC 1 · SIM 01 OF 09 · TANGENT LINE SCRUBBER
        </div>
        <div style={{
          fontSize: 22, fontWeight: "bold", color: color,
          letterSpacing: 2, textShadow: `0 0 24px ${color}55`,
        }}>
          TANGENT LINE SCRUBBER
        </div>
        <div style={{ fontSize: 10, color: "#2a6a7a", marginTop: 5 }}>
          drag the point · watch the slope change · understand the derivative
        </div>
      </div>

      {/* ── Function selector ── */}
      <div style={{ display: "flex", gap: 8, marginBottom: 14, flexWrap: "wrap", justifyContent: "center" }}>
        {FUNCTIONS.map((fn, i) => (
          <button key={fn.id} onClick={() => switchFn(i)} style={{
            background: fnIdx === i ? `rgba(${i===0?"0,212,255":i===1?"255,149,0":"170,102,255"},0.12)` : "rgba(0,0,0,0.3)",
            border: `1px solid ${fnIdx === i ? FUNCTIONS[i].color : "#1a3a45"}`,
            color: fnIdx === i ? FUNCTIONS[i].color : "#3a6a7a",
            padding: "5px 14px", borderRadius: 4, cursor: "pointer",
            fontSize: 11, fontFamily: "'Courier New',monospace", letterSpacing: 1,
            transition: "all 0.15s",
          }}>
            {fn.label}
          </button>
        ))}
      </div>

      {/* ── Main layout ── */}
      <div style={{ width: "100%", maxWidth: 900, display: "flex", flexDirection: "column", gap: 10 }}>

        {/* ── HUD ── */}
        <div style={{
          display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: 8,
        }}>
          {[
            { label: "X", value: curX.toFixed(4), unit: "", c: color },
            { label: "f(x)", value: isFinite(curY) ? curY.toFixed(4) : "undef", unit: "", c: color },
            { label: "f′(x) = SLOPE", value: isFinite(slope) ? slope.toFixed(4) : "undef", unit: "", c: "#ff9500" },
            { label: "TANGENT EQ", value: tangentEq, unit: "", c: "#ff9500", small: true },
          ].map(({ label, value, c, small }) => (
            <div key={label} style={{
              background: "rgba(0,0,0,0.4)", border: `1px solid ${c}22`,
              borderRadius: 4, padding: "8px 12px",
            }}>
              <div style={{ fontSize: 8, color: "#2a5a6a", letterSpacing: 2, marginBottom: 2 }}>{label}</div>
              <div style={{
                fontSize: small ? 11 : 18, color: c, fontWeight: "bold",
                lineHeight: 1.2, wordBreak: "break-all",
              }}>
                {value}
              </div>
            </div>
          ))}
        </div>

        {/* ── Exam flash banner ── */}
        <div style={{ height: 30, display: "flex", alignItems: "center", justifyContent: "center" }}>
          {(nearExam || examFlash) && (
            <div style={{
              background: `rgba(${fnIdx===0?"0,212,255":fnIdx===1?"255,149,0":"170,102,255"},0.1)`,
              border: `1px solid ${color}`,
              borderRadius: 3, padding: "4px 18px",
              fontSize: 11, color: color, letterSpacing: 1,
              animation: "fadeIn 0.2s ease",
            }}>
              ⚡ {fn.examNote}
            </div>
          )}
        </div>

        {/* ── Main graph: f(x) ── */}
        <div style={{
          background: "rgba(0,0,0,0.35)", border: `1px solid #0e2830`,
          borderRadius: 6, padding: "10px 12px 4px",
          position: "relative",
        }}>
          {/* Graph label */}
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 4 }}>
            <div style={{ fontSize: 9, color: color, letterSpacing: 2, opacity: 0.8 }}>
              {fn.latex}
            </div>
            <div style={{ fontSize: 9, color: "#ff9500", opacity: 0.8 }}>
              ╌ ╌ tangent line (slope = f′(x))
            </div>
          </div>
          <Graph
            fn={fn}
            curX={curX}
            onDrag={setCurX}
            showTangent={showTangent}
            showSlopeTriangle={showSlopeTriangle}
            isDerivGraph={false}
            color={color}
          />
          {/* Drag hint */}
          <div style={{ fontSize: 8, color: "#1a4a5a", textAlign: "center", marginTop: 2 }}>
            ← drag the dot or use arrow keys →  |  shift + arrow = 5× faster
          </div>
        </div>

        {/* ── Derivative graph: f′(x) ── */}
        {showDerivGraph && (
          <div style={{
            background: "rgba(0,0,0,0.35)", border: "1px solid #0e2830",
            borderRadius: 6, padding: "10px 12px 4px",
          }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 4 }}>
              <div style={{ fontSize: 9, color: "#ff9500", letterSpacing: 2, opacity: 0.8 }}>
                {fn.dlabel} — THE SLOPE FUNCTION
              </div>
              <div style={{ fontSize: 9, color: "#2a5a6a" }}>
                orange dot y-value = tangent slope above
              </div>
            </div>
            <Graph
              fn={fn}
              curX={curX}
              onDrag={setCurX}
              showTangent={false}
              showSlopeTriangle={false}
              isDerivGraph={true}
              color={color}
            />
            <div style={{ fontSize: 8, color: "#1a4a5a", textAlign: "center", marginTop: 2 }}>
              move the scrubber above ↑ and watch this value track the tangent slope in real time
            </div>
          </div>
        )}

        {/* ── Controls row ── */}
        <div style={{
          display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center",
          justifyContent: "space-between",
          background: "rgba(0,0,0,0.3)", border: "1px solid #0e2830",
          borderRadius: 5, padding: "10px 14px",
        }}>
          {/* Toggles */}
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            {[
              { label: "TANGENT LINE", val: showTangent, set: setShowTangent, c: "#ff9500" },
              { label: "SLOPE △", val: showSlopeTriangle, set: setShowSlopeTriangle, c: color },
              { label: "f′(x) GRAPH", val: showDerivGraph, set: setShowDerivGraph, c: "#ff9500" },
            ].map(({ label, val, set, c }) => (
              <button key={label} onClick={() => set((v) => !v)} style={{
                background: val ? `rgba(${c === "#ff9500" ? "255,149,0" : "0,212,255"},0.1)` : "rgba(0,0,0,0.2)",
                border: `1px solid ${val ? c : "#1a3a45"}`,
                color: val ? c : "#2a5a6a",
                padding: "4px 10px", borderRadius: 3, cursor: "pointer",
                fontSize: 9, fontFamily: "'Courier New',monospace", letterSpacing: 1,
                transition: "all 0.15s",
              }}>
                {val ? "■" : "□"} {label}
              </button>
            ))}
          </div>

          {/* Snap + keyboard hints */}
          <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
            <button onClick={snapToExam} style={{
              background: `rgba(${fnIdx===0?"0,212,255":fnIdx===1?"255,149,0":"170,102,255"},0.1)`,
              border: `1px solid ${color}`,
              color: color, padding: "5px 12px", borderRadius: 3, cursor: "pointer",
              fontSize: 10, fontFamily: "'Courier New',monospace", letterSpacing: 1,
            }}>
              SNAP → EXAM x
            </button>
          </div>
        </div>

        {/* ── Memory anchor ── */}
        <div style={{
          background: "rgba(0,0,0,0.2)", border: `1px solid ${color}22`,
          borderRadius: 5, padding: "12px 16px",
          display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 12,
        }}>
          {[
            {
              step: "STEP 1", color: color,
              title: "Find the POINT",
              body: "Plug x into f(x) → get y.\nThat's your (x, y) coordinate.",
            },
            {
              step: "STEP 2", color: "#ff9500",
              title: "Find the SLOPE",
              body: "Compute f′(x), plug in x.\nThat number is the slope m.\nIt's the orange dot on the bottom graph.",
            },
            {
              step: "STEP 3", color: color,
              title: "Write the LINE",
              body: "y − y₁ = m(x − x₁)\nSolve for y. Done.\nThe dashed orange line IS that equation.",
            },
          ].map(({ step, color: sc, title, body }) => (
            <div key={step} style={{ fontSize: 11, lineHeight: 1.7 }}>
              <div style={{ color: "#2a5a6a", fontSize: 9, letterSpacing: 2, marginBottom: 2 }}>{step}</div>
              <div style={{ color: sc, fontWeight: "bold", marginBottom: 4 }}>{title}</div>
              <div style={{ color: "#2a6a7a", whiteSpace: "pre-line" }}>{body}</div>
            </div>
          ))}
        </div>
      </div>

      <style>{`
        @keyframes fadeIn { from { opacity:0; transform:scale(0.97); } to { opacity:1; transform:scale(1); } }
        button { transition: all 0.15s; }
        button:hover { opacity: 0.82; }
      `}</style>
    </div>
  );
}