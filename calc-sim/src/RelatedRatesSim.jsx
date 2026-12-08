import { useState, useRef, useEffect, useCallback } from "react";

// ─── Physics constants ────────────────────────────────────────────────────────
const LADDER_LEN = 10; // feet
const L2 = LADDER_LEN * LADDER_LEN; // 100

// Given x, compute y from x²+y²=100
const getY = (x) => Math.sqrt(Math.max(0, L2 - x * x));
// dy/dt = -(x/y) * dx/dt
const getDyDt = (x, dxdt) => {
  const y = getY(x);
  if (y < 0.05) return -Infinity;
  return -(x / y) * dxdt;
};

// Second problem: oil spill
// dA/dt = 2πr * dr/dt
const getOilDadt = (r, drdt) => 2 * Math.PI * r * drdt;

const PROBLEMS = [
  {
    id: "ladder",
    label: "Ladder / Wall",
    sublabel: "EXAM PROBLEM 1",
    color: "#ff6644",
    examX: 6,
    examDxdt: 2,
    examNote: "At x=6ft: y=8ft, dx/dt=2 ft/s → dy/dt = −(6/8)·2 = −3/2 ft/s",
  },
  {
    id: "oilspill",
    label: "Oil Spill Circle",
    sublabel: "EXAM PROBLEM 2",
    color: "#44ddff",
    examR: 10,
    examDrdt: 3,
    examNote: "At r=10m: dr/dt=3 m/s → dA/dt = 2π(10)(3) = 60π ≈ 188.5 m²/s",
  },
];

// ─── Graph config ─────────────────────────────────────────────────────────────
const GW = 420, GH = 260;
const PAD = { l: 44, r: 16, t: 14, b: 32 };
const IW = GW - PAD.l - PAD.r;
const IH = GH - PAD.t - PAD.b;

function niceTicks(min, max, n = 5) {
  if (max <= min) return [min, max];
  const raw = (max - min) / n;
  const mag = Math.pow(10, Math.floor(Math.log10(Math.abs(raw) || 1)));
  const norm = raw / mag;
  const s = norm < 1.5 ? mag : norm < 3.5 ? 2 * mag : 5 * mag;
  const start = Math.ceil(min / s) * s;
  const ticks = [];
  for (let t = start; t <= max + 1e-9; t += s) ticks.push(+t.toFixed(10));
  return ticks;
}

function buildPath(fn, xMin, xMax, yMin, yMax, steps = 300) {
  const toX = (x) => PAD.l + ((x - xMin) / (xMax - xMin)) * IW;
  const toY = (y) => PAD.t + IH - ((Math.max(yMin, Math.min(yMax, y)) - yMin) / (yMax - yMin)) * IH;
  let d = "", prev = false;
  for (let i = 0; i <= steps; i++) {
    const x = xMin + (i / steps) * (xMax - xMin);
    const y = fn(x);
    if (!isFinite(y) || Math.abs(y) > 1e6) { prev = false; continue; }
    d += prev ? ` L ${toX(x).toFixed(1)},${toY(y).toFixed(1)}` : `M ${toX(x).toFixed(1)},${toY(y).toFixed(1)}`;
    prev = true;
  }
  return { d, toX, toY };
}

// ─── Ladder scene SVG ─────────────────────────────────────────────────────────
function LadderScene({ x, dxdt, dydt, examX, color }) {
  const y = getY(x);
  const maxX = LADDER_LEN - 0.05;

  // Scene scaling: map [0,10] to SVG coords
  const SX = 80, SY = 30, SW = 280, SH = 240;
  const sx = (v) => SX + (v / LADDER_LEN) * SW;
  const sy = (v) => SY + SH - (v / LADDER_LEN) * SH;

  const bx = sx(x), by = sy(0); // bottom of ladder
  const tx = sx(0), ty = sy(y); // top of ladder
  const wx = sx(0);              // wall x
  const fy = sy(0);              // floor y

  // Angle for velocity arrow at top
  const dyMag = Math.abs(dydt);
  const arrowScale = Math.min(30, dyMag * 8);

  // Danger level: how close to collapsing
  const danger = Math.max(0, (x - 7) / (maxX - 7));

  return (
    <svg width="100%" viewBox="0 0 420 300" style={{ display: "block" }}>
      {/* Wall */}
      <rect x={wx - 12} y={SY} width={12} height={SH + 4}
        fill="#0a1a20" stroke="#1a4050" strokeWidth="1" />
      {/* Hatch marks on wall */}
      {[0,1,2,3,4,5].map(i => (
        <line key={i}
          x1={wx - 12} y1={SY + i * 40 + 20}
          x2={wx - 2}  y2={SY + i * 40 + 5}
          stroke="#1a4050" strokeWidth="1" />
      ))}

      {/* Floor */}
      <rect x={wx - 12} y={fy} width={SW + 20} height={12}
        fill="#0a1a20" stroke="#1a4050" strokeWidth="1" />
      {[0,1,2,3,4,5,6].map(i => (
        <line key={i}
          x1={wx + i * 45} y1={fy}
          x2={wx + i * 45 + 12} y2={fy + 10}
          stroke="#1a4050" strokeWidth="1" />
      ))}

      {/* Right-angle marker */}
      <rect x={wx} y={fy - 12} width={12} height={12}
        fill="none" stroke={color} strokeWidth="1.5" opacity="0.5" />

      {/* x dimension line */}
      <line x1={wx} y1={fy + 22} x2={bx} y2={fy + 22}
        stroke={color} strokeWidth="1" opacity="0.4" />
      <line x1={wx} y1={fy + 18} x2={wx} y2={fy + 26}
        stroke={color} strokeWidth="1" opacity="0.4" />
      <line x1={bx} y1={fy + 18} x2={bx} y2={fy + 26}
        stroke={color} strokeWidth="1" opacity="0.4" />
      <text x={(wx + bx) / 2} y={fy + 34} textAnchor="middle"
        fill={color} fontSize="11" fontFamily="'Courier New',monospace">
        x = {x.toFixed(2)} ft
      </text>

      {/* y dimension line */}
      <line x1={wx - 22} y1={fy} x2={wx - 22} y2={ty}
        stroke="#00ffaa" strokeWidth="1" opacity="0.4" />
      <line x1={wx - 26} y1={fy} x2={wx - 18} y2={fy}
        stroke="#00ffaa" strokeWidth="1" opacity="0.4" />
      <line x1={wx - 26} y1={ty} x2={wx - 18} y2={ty}
        stroke="#00ffaa" strokeWidth="1" opacity="0.4" />
      <text x={wx - 32} y={(fy + ty) / 2 + 4} textAnchor="end"
        fill="#00ffaa" fontSize="11" fontFamily="'Courier New',monospace">
        y={y.toFixed(2)}
      </text>

      {/* Ladder length label */}
      <text
        x={(tx + bx) / 2 + 14}
        y={(ty + by) / 2}
        fill="#4a7a8a" fontSize="10" fontFamily="'Courier New',monospace"
        transform={`rotate(${Math.atan2(ty - by, tx - bx) * 180 / Math.PI},${(tx + bx) / 2 + 14},${(ty + by) / 2})`}
      >
        10 ft
      </text>

      {/* Shadow on floor (danger) */}
      {danger > 0 && (
        <ellipse cx={(bx + wx) / 2} cy={fy + 6} rx={(bx - wx) / 2} ry={4}
          fill={`rgba(255,68,0,${danger * 0.3})`} />
      )}

      {/* Ladder */}
      <line x1={bx} y1={by} x2={tx} y2={ty}
        stroke={danger > 0.6 ? "#ff4400" : color}
        strokeWidth="5" strokeLinecap="round"
        style={{ filter: `drop-shadow(0 0 6px ${danger > 0.6 ? "#ff440088" : color + "66"})` }}
      />
      {/* Ladder rungs */}
      {[0.2, 0.4, 0.6, 0.8].map(t => {
        const rx = bx + (tx - bx) * t;
        const ry = by + (ty - by) * t;
        const angle = Math.atan2(ty - by, tx - bx);
        const perpX = Math.sin(angle) * 6;
        const perpY = -Math.cos(angle) * 6;
        return (
          <line key={t}
            x1={rx - perpX} y1={ry - perpY}
            x2={rx + perpX} y2={ry + perpY}
            stroke={danger > 0.6 ? "#ff4400" : color}
            strokeWidth="2" opacity="0.6" />
        );
      })}

      {/* Top ball (wall contact) */}
      <circle cx={tx} cy={ty} r="7"
        fill={color} stroke="#060d10" strokeWidth="2"
        style={{ filter: `drop-shadow(0 0 8px ${color}99)` }} />
      {/* Bottom ball (floor contact) */}
      <circle cx={bx} cy={by} r="7"
        fill={color} stroke="#060d10" strokeWidth="2"
        style={{ filter: `drop-shadow(0 0 8px ${color}99)` }} />

      {/* dx/dt arrow at bottom */}
      <defs>
        <marker id="arrRight" markerWidth="7" markerHeight="7" refX="3.5" refY="3.5" orient="auto">
          <path d="M0,0 L7,3.5 L0,7 Z" fill={color} />
        </marker>
        <marker id="arrDown" markerWidth="7" markerHeight="7" refX="3.5" refY="3.5" orient="auto">
          <path d="M0,0 L7,3.5 L0,7 Z" fill="#00ffaa" />
        </marker>
        <marker id="arrUp" markerWidth="7" markerHeight="7" refX="3.5" refY="3.5" orient="auto">
          <path d="M7,7 L0,3.5 L7,0 Z" fill="#00ffaa" />
        </marker>
      </defs>
      <line x1={bx + 12} y1={by - 8} x2={bx + 12 + 28} y2={by - 8}
        stroke={color} strokeWidth="2" markerEnd="url(#arrRight)" />
      <text x={bx + 16} y={by - 12} fill={color} fontSize="9" fontFamily="'Courier New',monospace">
        dx/dt = {dxdt.toFixed(1)}
      </text>

      {/* dy/dt arrow at top */}
      {isFinite(dydt) && (
        <>
          <line
            x1={tx + 12} y1={ty}
            x2={tx + 12} y2={ty + Math.min(40, Math.abs(dydt) * 10)}
            stroke="#00ffaa" strokeWidth="2"
            markerEnd={dydt < 0 ? "url(#arrDown)" : "url(#arrUp)"}
          />
          <text x={tx + 16} y={ty + 16} fill="#00ffaa" fontSize="9"
            fontFamily="'Courier New',monospace">
            dy/dt = {dydt.toFixed(3)}
          </text>
        </>
      )}
      {!isFinite(dydt) && (
        <text x={tx + 12} y={ty + 8} fill="#ff4400" fontSize="10"
          fontFamily="'Courier New',monospace">dy/dt → −∞</text>
      )}

      {/* Exam point marker */}
      <line x1={sx(examX)} y1={fy - 4} x2={sx(examX)} y2={fy + 4}
        stroke="#ffdd00" strokeWidth="2" opacity="0.6" />
      <text x={sx(examX)} y={fy - 8} textAnchor="middle"
        fill="#ffdd00" fontSize="8" fontFamily="'Courier New',monospace" opacity="0.6">
        exam: x={examX}
      </text>

      {/* Pythagorean label */}
      <text x={SX + SW / 2 + 20} y={SY + 14} textAnchor="middle"
        fill="#1a4050" fontSize="10" fontFamily="'Courier New',monospace">
        x² + y² = 100
      </text>
    </svg>
  );
}

// ─── Oil spill scene SVG ──────────────────────────────────────────────────────
function OilSpillScene({ r, drdt, dAdt, examR, color }) {
  const CX = 210, CY = 150;
  const maxR = 12;
  const scale = 10; // pixels per meter
  const pr = r * scale;

  return (
    <svg width="100%" viewBox="0 0 420 300" style={{ display: "block" }}>
      {/* Ocean grid */}
      {[0,1,2,3,4,5].map(i => (
        <line key={`h${i}`} x1={0} y1={i*50} x2={420} y2={i*50}
          stroke="#081820" strokeWidth="1" />
      ))}
      {[0,1,2,3,4,5,6,7,8].map(i => (
        <line key={`v${i}`} x1={i*60} y1={0} x2={i*60} y2={300}
          stroke="#081820" strokeWidth="1" />
      ))}

      {/* Spill area fill */}
      <circle cx={CX} cy={CY} r={pr}
        fill={`rgba(20,60,40,0.5)`}
        stroke={color} strokeWidth="0" />

      {/* Ripple rings */}
      {[0.6, 0.75, 0.9].map((f, i) => (
        <circle key={i} cx={CX} cy={CY} r={pr * f}
          fill="none" stroke={color} strokeWidth="1" opacity={0.1 + i * 0.08} />
      ))}

      {/* Outer boundary */}
      <circle cx={CX} cy={CY} r={pr}
        fill="none" stroke={color} strokeWidth="2.5"
        style={{ filter: `drop-shadow(0 0 6px ${color}66)` }} />

      {/* Exam ring */}
      <circle cx={CX} cy={CY} r={examR * scale}
        fill="none" stroke="#ffdd00" strokeWidth="1"
        strokeDasharray="5,4" opacity="0.4" />
      <text x={CX + examR * scale + 4} y={CY - 4}
        fill="#ffdd00" fontSize="8" fontFamily="'Courier New',monospace" opacity="0.5">
        exam r={examR}
      </text>

      {/* Radius line */}
      <line x1={CX} y1={CY} x2={CX + pr} y2={CY}
        stroke={color} strokeWidth="1.5" strokeDasharray="4,3" opacity="0.7" />
      <text x={CX + pr / 2} y={CY - 6} textAnchor="middle"
        fill={color} fontSize="11" fontFamily="'Courier New',monospace">
        r = {r.toFixed(2)} m
      </text>

      {/* dr/dt arrow */}
      <defs>
        <marker id="arrR2" markerWidth="7" markerHeight="7" refX="3.5" refY="3.5" orient="auto">
          <path d="M0,0 L7,3.5 L0,7 Z" fill={color} />
        </marker>
      </defs>
      <line x1={CX + pr + 6} y1={CY} x2={CX + pr + 30} y2={CY}
        stroke={color} strokeWidth="2" markerEnd="url(#arrR2)" />
      <text x={CX + pr + 10} y={CY + 14}
        fill={color} fontSize="9" fontFamily="'Courier New',monospace">
        dr/dt={drdt.toFixed(1)}
      </text>

      {/* Center dot */}
      <circle cx={CX} cy={CY} r="4" fill={color} stroke="#060d10" strokeWidth="1.5"
        style={{ filter: `drop-shadow(0 0 5px ${color}99)` }} />

      {/* Area label */}
      <text x={CX} y={CY + 18} textAnchor="middle"
        fill="#2a6a5a" fontSize="9" fontFamily="'Courier New',monospace">
        A = π·{r.toFixed(2)}² = {(Math.PI * r * r).toFixed(1)} m²
      </text>

      {/* dA/dt readout */}
      <text x={CX} y={26} textAnchor="middle"
        fill={color} fontSize="12" fontFamily="'Courier New',monospace" fontWeight="bold"
        style={{ filter: `drop-shadow(0 0 5px ${color}55)` }}>
        dA/dt = {dAdt.toFixed(2)} m²/s
      </text>
      <text x={CX} y={42} textAnchor="middle"
        fill="#1a5a4a" fontSize="10" fontFamily="'Courier New',monospace">
        = 2π · {r.toFixed(2)} · {drdt.toFixed(1)} = {dAdt.toFixed(2)}
      </text>

      <text x={CX} y={285} textAnchor="middle"
        fill="#1a4050" fontSize="9" fontFamily="'Courier New',monospace">
        A = πr²  →  dA/dt = 2πr · dr/dt
      </text>
    </svg>
  );
}

// ─── dy/dt vs x graph ─────────────────────────────────────────────────────────
function DyDtGraph({ x, dxdt, color }) {
  const xMin = 0.1, xMax = 9.8;
  const dyFn = (xx) => getDyDt(xx, dxdt);
  const yMin = -30, yMax = 2;
  const { d, toX, toY } = buildPath(dyFn, xMin, xMax, yMin, yMax);
  const xTicks = niceTicks(xMin, xMax, 5);
  const yTicks = niceTicks(yMin, yMax, 5);
  const cx = toX(x), cy = isFinite(dyFn(x)) ? toY(dyFn(x)) : null;
  const oy = toY(0);

  return (
    <svg width="100%" viewBox={`0 0 ${GW} ${GH}`} style={{ display: "block" }}>
      {xTicks.map(t => (
        <line key={t} x1={toX(t)} y1={PAD.t} x2={toX(t)} y2={PAD.t + IH}
          stroke="#0c1c24" strokeWidth="1" />
      ))}
      {yTicks.map(t => (
        <line key={t} x1={PAD.l} y1={toY(t)} x2={PAD.l + IW} y2={toY(t)}
          stroke="#0c1c24" strokeWidth="1" />
      ))}
      <line x1={PAD.l} y1={oy} x2={PAD.l + IW} y2={oy} stroke="#132030" strokeWidth="1.5" />
      {xTicks.map(t => (
        <text key={t} x={toX(t)} y={PAD.t + IH + 16} textAnchor="middle"
          fill="#1a4050" fontSize="9" fontFamily="'Courier New',monospace">{t}</text>
      ))}
      {yTicks.map(t => (
        <text key={t} x={PAD.l - 5} y={toY(t) + 3} textAnchor="end"
          fill="#1a4050" fontSize="9" fontFamily="'Courier New',monospace">{t}</text>
      ))}
      {/* Exam marker */}
      <line x1={toX(6)} y1={PAD.t} x2={toX(6)} y2={PAD.t + IH}
        stroke="#ffdd00" strokeWidth="1" strokeDasharray="4,3" opacity="0.4" />
      <text x={toX(6)} y={PAD.t + 10} textAnchor="middle"
        fill="#ffdd00" fontSize="8" fontFamily="'Courier New',monospace" opacity="0.5">x=6</text>

      <path d={d} fill="none" stroke={color} strokeWidth="2.4"
        style={{ filter: `drop-shadow(0 0 4px ${color}55)` }} />

      {/* Asymptote area */}
      <rect x={toX(9.3)} y={PAD.t} width={toX(9.8) - toX(9.3)} height={IH}
        fill="rgba(255,68,0,0.05)" />
      <text x={toX(9.6)} y={PAD.t + 20} textAnchor="middle"
        fill="#ff4400" fontSize="8" fontFamily="'Courier New',monospace" opacity="0.6">−∞</text>

      {cx && cy && (
        <>
          <line x1={cx} y1={PAD.t} x2={cx} y2={PAD.t + IH}
            stroke={color} strokeWidth="1" opacity="0.25" strokeDasharray="3,3" />
          <line x1={PAD.l} y1={cy} x2={cx} y2={cy}
            stroke="#00ffaa" strokeWidth="1" opacity="0.25" strokeDasharray="3,3" />
          <circle cx={cx} cy={cy} r="6" fill={color} stroke="#060d10" strokeWidth="2"
            style={{ filter: `drop-shadow(0 0 7px ${color}aa)` }} />
          <circle cx={cx} cy={cy} r="11" fill="none" stroke={color} strokeWidth="1" opacity="0.3" />
        </>
      )}
      <text x={PAD.l + 6} y={PAD.t + 12}
        fill={color} fontSize="9" fontFamily="'Courier New',monospace" opacity="0.7">
        dy/dt = −(x/y)·{dxdt.toFixed(1)}
      </text>
    </svg>
  );
}

// ─── Gauge component ──────────────────────────────────────────────────────────
function Gauge({ label, value, unit, min, max, color, danger }) {
  const pct = Math.max(0, Math.min(1, (Math.abs(value) - Math.abs(min)) / (Math.abs(max) - Math.abs(min))));
  const isNeg = value < 0;
  return (
    <div style={{
      background: "rgba(0,0,0,0.35)", border: `1px solid ${danger ? "#ff440044" : color + "22"}`,
      borderRadius: 5, padding: "10px 14px",
      transition: "border-color 0.3s",
    }}>
      <div style={{ fontSize: 8, color: danger ? "#ff4400" : "#2a5a6a", letterSpacing: 2, marginBottom: 6 }}>
        {label}
      </div>
      {/* Bar */}
      <div style={{
        height: 8, background: "#0c1c24", borderRadius: 4, overflow: "hidden",
        marginBottom: 8, position: "relative",
      }}>
        <div style={{
          height: "100%", width: `${pct * 100}%`,
          background: danger
            ? `linear-gradient(90deg, ${color}, #ff4400)`
            : color,
          borderRadius: 4,
          transition: "width 0.05s",
          boxShadow: `0 0 6px ${color}88`,
        }} />
      </div>
      <div style={{
        fontSize: 22, fontWeight: "bold",
        color: danger ? "#ff4400" : color,
        fontFamily: "'Courier New',monospace",
        lineHeight: 1,
        textShadow: danger ? "0 0 12px #ff440088" : `0 0 10px ${color}66`,
        transition: "color 0.3s",
      }}>
        {isFinite(value) ? `${value.toFixed(3)} ${unit}` : "−∞"}
      </div>
      {isNeg && isFinite(value) && (
        <div style={{ fontSize: 9, color: "#2a6a7a", marginTop: 3 }}>
          ↓ sliding {label.includes("top") ? "down" : ""}
        </div>
      )}
    </div>
  );
}

// ─── Formula panel ────────────────────────────────────────────────────────────
function FormulaPanel({ problem, x, y, dxdt, dydt, r, drdt, dAdt, color }) {
  const isLadder = problem === "ladder";
  const examSnap = isLadder
    ? (Math.abs(x - 6) < 0.15 && Math.abs(dxdt - 2) < 0.1)
    : (Math.abs(r - 10) < 0.3 && Math.abs(drdt - 3) < 0.1);

  return (
    <div style={{
      background: "rgba(0,0,0,0.35)", border: `1px solid ${color}22`,
      borderRadius: 6, padding: "14px 16px",
      display: "flex", flexDirection: "column", gap: 8,
    }}>
      <div style={{ fontSize: 9, color, letterSpacing: 3, opacity: 0.8 }}>
        {isLadder ? "LADDER — STEP BY STEP" : "OIL SPILL — STEP BY STEP"}
      </div>

      {isLadder ? (
        <>
          {[
            {
              step: "GEOMETRY FORMULA",
              expr: "x² + y² = 100",
              note: "Pythagorean theorem — always true for this ladder",
              c: color,
            },
            {
              step: "DIFFERENTIATE BOTH SIDES w.r.t. t",
              expr: "2x·(dx/dt) + 2y·(dy/dt) = 0",
              note: "chain rule on x² and y² — both depend on time",
              c: "#00ffaa",
            },
            {
              step: "SOLVE FOR dy/dt",
              expr: "dy/dt = −(x/y) · dx/dt",
              note: "isolate dy/dt — the y term moves across",
              c: "#00d4ff",
            },
            {
              step: "PLUG IN VALUES",
              expr: `dy/dt = −(${x.toFixed(2)}/${y.toFixed(2)}) · ${dxdt.toFixed(1)}`,
              sub: `= ${isFinite(dydt) ? dydt.toFixed(4) + " ft/s" : "−∞ (collapsing!)"}`,
              c: "#ff9500",
              isFinal: true,
              flash: examSnap,
            },
          ].map((item, i) => (
            <div key={i} style={{
              background: item.isFinal
                ? (item.flash ? "rgba(255,149,0,0.12)" : "rgba(255,149,0,0.06)")
                : "rgba(255,255,255,0.02)",
              border: `1px solid ${item.isFinal ? (item.flash ? "#ff9500" : "#ff950044") : "#0d2030"}`,
              borderLeft: `3px solid ${item.c}`,
              borderRadius: "0 4px 4px 0",
              padding: "8px 12px",
              transition: "all 0.2s",
            }}>
              <div style={{ fontSize: 8, color: "#2a5a6a", letterSpacing: 2, marginBottom: 4 }}>
                STEP {i + 1} — {item.step}
              </div>
              <div style={{ fontSize: 13, color: item.c, fontFamily: "'Courier New',monospace" }}>
                {item.expr}
              </div>
              {item.sub && (
                <div style={{ fontSize: 14, color: "#ff9500", fontFamily: "'Courier New',monospace",
                  marginTop: 4, fontWeight: "bold" }}>
                  {item.sub}
                </div>
              )}
              {item.note && (
                <div style={{ fontSize: 9, color: "#1a5a4a", marginTop: 3, fontStyle: "italic" }}>
                  ← {item.note}
                </div>
              )}
            </div>
          ))}
        </>
      ) : (
        <>
          {[
            { step: "GEOMETRY", expr: "A = π · r²", note: "area of circle", c: color },
            { step: "DIFFERENTIATE w.r.t. t", expr: "dA/dt = 2πr · (dr/dt)", note: "chain rule on r²(t)", c: "#00ffaa" },
            { step: "PLUG IN", expr: `dA/dt = 2π · ${r.toFixed(2)} · ${drdt.toFixed(1)}`,
              sub: `= ${dAdt.toFixed(4)} m²/s`, c: "#ff9500", isFinal: true, flash: examSnap },
          ].map((item, i) => (
            <div key={i} style={{
              background: item.isFinal
                ? (item.flash ? "rgba(255,149,0,0.12)" : "rgba(255,149,0,0.06)")
                : "rgba(255,255,255,0.02)",
              border: `1px solid ${item.isFinal ? (item.flash ? "#ff9500" : "#ff950044") : "#0d2030"}`,
              borderLeft: `3px solid ${item.c}`,
              borderRadius: "0 4px 4px 0",
              padding: "8px 12px",
              transition: "all 0.2s",
            }}>
              <div style={{ fontSize: 8, color: "#2a5a6a", letterSpacing: 2, marginBottom: 4 }}>
                STEP {i + 1} — {item.step}
              </div>
              <div style={{ fontSize: 13, color: item.c, fontFamily: "'Courier New',monospace" }}>
                {item.expr}
              </div>
              {item.sub && (
                <div style={{ fontSize: 14, color: "#ff9500", fontFamily: "'Courier New',monospace",
                  marginTop: 4, fontWeight: "bold" }}>
                  {item.sub}
                </div>
              )}
              {item.note && (
                <div style={{ fontSize: 9, color: "#1a5a4a", marginTop: 3, fontStyle: "italic" }}>
                  ← {item.note}
                </div>
              )}
            </div>
          ))}
        </>
      )}

      {/* Exam answer box */}
      {examSnap && (
        <div style={{
          background: "rgba(255,221,0,0.1)", border: "2px solid #ffdd00",
          borderRadius: 4, padding: "10px 14px", textAlign: "center",
          animation: "fadeIn 0.3s ease",
        }}>
          <div style={{ fontSize: 9, color: "#ffdd00", letterSpacing: 3, marginBottom: 4 }}>
            ⚡ EXAM ANSWER
          </div>
          <div style={{ fontSize: 16, color: "#ffdd00", fontFamily: "'Courier New',monospace",
            fontWeight: "bold" }}>
            {isLadder ? "dy/dt = −3/2 ft/s" : "dA/dt = 60π ≈ 188.5 m²/s"}
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Main App ─────────────────────────────────────────────────────────────────
export default function RelatedRatesSim() {
  const [problem, setProblem] = useState("ladder");
  const [animating, setAnimating] = useState(false);

  // Ladder state
  const [x, setX] = useState(3);
  const [dxdt, setDxdt] = useState(2);

  // Oil state
  const [r, setR] = useState(5);
  const [drdt, setDrdt] = useState(3);

  const rafRef = useRef();
  const lastRef = useRef();

  const isLadder = problem === "ladder";
  const color = isLadder ? "#ff6644" : "#44ddff";
  const y = getY(x);
  const dydt = getDyDt(x, dxdt);
  const dAdt = getOilDadt(r, drdt);
  const danger = isFinite(dydt) && Math.abs(dydt) > 10;

  // Animation loop
  useEffect(() => {
    if (!animating) {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      lastRef.current = null;
      return;
    }
    const loop = (ts) => {
      if (!lastRef.current) lastRef.current = ts;
      const dt = Math.min((ts - lastRef.current) / 1000, 0.05);
      lastRef.current = ts;

      if (isLadder) {
        setX((prev) => {
          const next = prev + dxdt * dt * 0.7;
          if (next >= LADDER_LEN - 0.15) {
            setAnimating(false);
            return LADDER_LEN - 0.15;
          }
          return next;
        });
      } else {
        setR((prev) => {
          const next = prev + drdt * dt * 0.7;
          if (next >= 12) { setAnimating(false); return 12; }
          return next;
        });
      }
      rafRef.current = requestAnimationFrame(loop);
    };
    rafRef.current = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(rafRef.current); lastRef.current = null; };
  }, [animating, dxdt, drdt, isLadder]);

  // Keyboard
  useEffect(() => {
    const onKey = (e) => {
      if (isLadder) {
        const step = e.shiftKey ? 0.5 : 0.1;
        if (e.key === "ArrowRight") setX((v) => Math.min(LADDER_LEN - 0.15, v + step));
        if (e.key === "ArrowLeft")  setX((v) => Math.max(0.1, v - step));
      } else {
        const step = e.shiftKey ? 1 : 0.2;
        if (e.key === "ArrowRight") setR((v) => Math.min(12, v + step));
        if (e.key === "ArrowLeft")  setR((v) => Math.max(0.5, v - step));
      }
      if (["ArrowLeft", "ArrowRight"].includes(e.key)) e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isLadder]);

  const snapToExam = () => {
    setAnimating(false);
    if (isLadder) { setX(6); setDxdt(2); }
    else { setR(10); setDrdt(3); }
  };

  const reset = () => {
    setAnimating(false);
    if (isLadder) setX(2);
    else setR(2);
  };

  return (
    <div style={{
      minHeight: "100vh",
      background: "#060d10",
      backgroundImage:
        `radial-gradient(ellipse 65% 35% at 50% 0%, ${color}08, transparent),` +
        "linear-gradient(rgba(255,102,68,0.012) 1px, transparent 1px)," +
        "linear-gradient(90deg, rgba(255,102,68,0.012) 1px, transparent 1px)",
      backgroundSize: "auto, 44px 44px, 44px 44px",
      fontFamily: "'Courier New', monospace",
      color: "#b8d0e0",
      padding: "18px 20px 36px",
      display: "flex",
      flexDirection: "column",
      alignItems: "center",
      transition: "background 0.3s",
    }}>

      {/* ── Header ── */}
      <div style={{ textAlign: "center", marginBottom: 16 }}>
        <div style={{ fontSize: 9, color: "#3a2a1a", letterSpacing: 4, marginBottom: 5 }}>
          CALC 1 · SIM 07 OF 09 · RELATED RATES
        </div>
        <div style={{
          fontSize: 22, fontWeight: "bold", color,
          letterSpacing: 2, textShadow: `0 0 24px ${color}55`,
          transition: "color 0.3s",
        }}>
          RELATED RATES SIMULATOR
        </div>
        <div style={{ fontSize: 10, color: "#3a2a1a", marginTop: 5 }}>
          geometry formula → d/dt both sides → plug in AFTER differentiating
        </div>
      </div>

      {/* ── Problem selector ── */}
      <div style={{ display: "flex", gap: 8, marginBottom: 14 }}>
        {PROBLEMS.map((p) => (
          <button key={p.id} onClick={() => { setProblem(p.id); setAnimating(false); }} style={{
            background: problem === p.id ? `${p.color}18` : "rgba(0,0,0,0.3)",
            border: `1px solid ${problem === p.id ? p.color : "#1a2a1a"}`,
            color: problem === p.id ? p.color : "#2a4a3a",
            padding: "5px 16px", borderRadius: 4, cursor: "pointer",
            fontSize: 10, fontFamily: "'Courier New',monospace", letterSpacing: 1,
            transition: "all 0.15s",
          }}>
            {p.label}
            <span style={{ fontSize: 8, opacity: 0.55, marginLeft: 5 }}>{p.sublabel}</span>
          </button>
        ))}
      </div>

      {/* ── Exam note ── */}
      <div style={{
        width: "100%", maxWidth: 980,
        background: `${color}0c`, border: `1px solid ${color}33`,
        borderRadius: 4, padding: "6px 16px", marginBottom: 12,
        fontSize: 11, color, textAlign: "center", transition: "all 0.3s",
      }}>
        ⚡ {PROBLEMS.find(p => p.id === problem)?.examNote}
      </div>

      {/* ── Main layout ── */}
      <div style={{
        width: "100%", maxWidth: 980,
        display: "grid", gridTemplateColumns: "1fr 340px", gap: 14,
      }}>

        {/* ── Left column ── */}
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>

          {/* HUD gauges */}
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 8 }}>
            {isLadder ? (
              <>
                <Gauge label="x — bottom from wall" value={x} unit="ft"
                  min={0} max={10} color={color} danger={false} />
                <Gauge label="y — top height" value={y} unit="ft"
                  min={0} max={10} color="#00ffaa" danger={false} />
                <Gauge label="dy/dt — top velocity" value={dydt} unit="ft/s"
                  min={-15} max={0} color="#00d4ff" danger={danger} />
              </>
            ) : (
              <>
                <Gauge label="r — radius" value={r} unit="m"
                  min={0} max={12} color={color} danger={false} />
                <Gauge label="A = πr²" value={Math.PI * r * r} unit="m²"
                  min={0} max={Math.PI * 144} color="#00ffaa" danger={false} />
                <Gauge label="dA/dt" value={dAdt} unit="m²/s"
                  min={0} max={250} color="#ff9500" danger={false} />
              </>
            )}
          </div>

          {/* Scene */}
          <div style={{
            background: "rgba(0,0,0,0.35)", border: "1px solid #0e1e14",
            borderRadius: 6, padding: "8px",
          }}>
            {isLadder ? (
              <LadderScene x={x} dxdt={dxdt} dydt={dydt} examX={6} color={color} />
            ) : (
              <OilSpillScene r={r} drdt={drdt} dAdt={dAdt} examR={10} color={color} />
            )}
          </div>

          {/* Rate graph (ladder only) */}
          {isLadder && (
            <div style={{
              background: "rgba(0,0,0,0.35)", border: "1px solid #0e1e14",
              borderRadius: 6, padding: "10px 12px 4px",
            }}>
              <div style={{ fontSize: 9, color, letterSpacing: 2, marginBottom: 4, opacity: 0.7 }}>
                dy/dt vs x — RATE BLOWS UP AS x → 10
              </div>
              <DyDtGraph x={x} dxdt={dxdt} color={color} />
              <div style={{ fontSize: 8, color: "#1a3a2a", textAlign: "center", marginTop: 2, paddingBottom: 4 }}>
                orange scrubber = current x · curve shows why dy/dt → −∞ as ladder falls flat
              </div>
            </div>
          )}

          {/* Controls */}
          <div style={{
            background: "rgba(0,0,0,0.3)", border: "1px solid #0e1e14",
            borderRadius: 5, padding: "12px 14px",
            display: "flex", flexDirection: "column", gap: 10,
          }}>
            {/* Rate slider */}
            <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
              <span style={{ fontSize: 9, color: "#2a5a6a", letterSpacing: 2, whiteSpace: "nowrap" }}>
                {isLadder ? "dx/dt (ft/s)" : "dr/dt (m/s)"}
              </span>
              <input
                type="range" min="0.2" max="5" step="0.1"
                value={isLadder ? dxdt : drdt}
                onChange={(e) => {
                  const v = parseFloat(e.target.value);
                  if (isLadder) setDxdt(v); else setDrdt(v);
                }}
                style={{ flex: 1, accentColor: color, cursor: "pointer" }}
              />
              <span style={{ fontSize: 14, color, fontFamily: "'Courier New',monospace",
                fontWeight: "bold", minWidth: 36 }}>
                {(isLadder ? dxdt : drdt).toFixed(1)}
              </span>
            </div>

            {/* Position slider */}
            <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
              <span style={{ fontSize: 9, color: "#2a5a6a", letterSpacing: 2, whiteSpace: "nowrap" }}>
                {isLadder ? "x position (ft)" : "r radius (m)"}
              </span>
              <input
                type="range"
                min={isLadder ? "0.1" : "0.5"}
                max={isLadder ? "9.8" : "11.8"}
                step="0.05"
                value={isLadder ? x : r}
                onChange={(e) => {
                  const v = parseFloat(e.target.value);
                  if (isLadder) setX(v); else setR(v);
                }}
                style={{ flex: 1, accentColor: "#00ffaa", cursor: "pointer" }}
              />
              <span style={{ fontSize: 14, color: "#00ffaa", fontFamily: "'Courier New',monospace",
                fontWeight: "bold", minWidth: 36 }}>
                {(isLadder ? x : r).toFixed(2)}
              </span>
            </div>

            {/* Buttons */}
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <button onClick={() => setAnimating((a) => !a)} style={{
                flex: 1,
                background: animating ? `${color}22` : `${color}10`,
                border: `1px solid ${animating ? color : color + "44"}`,
                color, padding: "7px 0", borderRadius: 4, cursor: "pointer",
                fontSize: 10, fontFamily: "'Courier New',monospace", letterSpacing: 1,
              }}>
                {animating ? "■ PAUSE" : "▶ ANIMATE"}
              </button>
              <button onClick={snapToExam} style={{
                flex: 1,
                background: "rgba(255,221,0,0.08)", border: "1px solid #ffdd0044",
                color: "#ffdd00", padding: "7px 0", borderRadius: 4, cursor: "pointer",
                fontSize: 10, fontFamily: "'Courier New',monospace", letterSpacing: 1,
              }}>
                SNAP → EXAM
              </button>
              <button onClick={reset} style={{
                background: "rgba(0,0,0,0.3)", border: "1px solid #1a2a1a",
                color: "#2a5a4a", padding: "7px 14px", borderRadius: 4, cursor: "pointer",
                fontSize: 10, fontFamily: "'Courier New',monospace",
              }}>
                RESET
              </button>
            </div>
            <div style={{ fontSize: 8, color: "#1a3a2a", textAlign: "center" }}>
              ← → arrow keys to scrub · shift+arrow = 5× faster
            </div>
          </div>
        </div>

        {/* ── Right column ── */}
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>

          <FormulaPanel
            problem={problem}
            x={x} y={y} dxdt={dxdt} dydt={dydt}
            r={r} drdt={drdt} dAdt={dAdt}
            color={color}
          />

          {/* Memory anchor */}
          <div style={{
            background: "rgba(0,0,0,0.25)", border: "1px solid #0e1e14",
            borderRadius: 5, padding: "12px 14px",
          }}>
            <div style={{ fontSize: 9, color: "#2a6a4a", letterSpacing: 3, marginBottom: 8 }}>
              MEMORY ANCHOR — 3-STEP ENGINE
            </div>
            {[
              { n: "①", text: "Write GEOMETRY formula connecting quantities", c: color },
              { n: "②", text: "d/dt BOTH SIDES — every variable gets a d__/dt", c: "#00ffaa" },
              { n: "③", text: "Plug numbers in AFTER differentiating — NEVER BEFORE", c: "#ff9500" },
            ].map(({ n, text, c }) => (
              <div key={n} style={{ display: "flex", gap: 8, marginBottom: 7, fontSize: 11 }}>
                <span style={{ color: c, fontWeight: "bold", flexShrink: 0 }}>{n}</span>
                <span style={{ color: "#2a6a5a", lineHeight: 1.5 }}>{text}</span>
              </div>
            ))}
            <div style={{
              marginTop: 8, padding: "7px 10px",
              background: "rgba(255,102,68,0.08)", border: "1px solid #ff664433",
              borderRadius: 3, fontSize: 11, color: "#ff6644",
              fontFamily: "'Courier New',monospace", textAlign: "center",
            }}>
              x² + y² = 100 → 2x·ẋ + 2y·ẏ = 0
            </div>
          </div>

          {/* The blowup insight */}
          {isLadder && (
            <div style={{
              background: "rgba(255,68,0,0.06)", border: "1px solid #ff440022",
              borderRadius: 5, padding: "12px 14px", fontSize: 10, lineHeight: 1.7,
            }}>
              <div style={{ color: "#ff6644", fontSize: 9, letterSpacing: 3, marginBottom: 6 }}>
                ⚡ KEY INSIGHT — WHY dy/dt → −∞
              </div>
              <div style={{ color: "#7a4a3a" }}>
                dy/dt = −(x/y) · dx/dt<br /><br />
                As x → 10, y → 0.<br />
                The fraction x/y → ∞.<br /><br />
                Even a tiny dx/dt creates a<br />
                <span style={{ color: "#ff4400" }}>catastrophically fast</span> drop.<br /><br />
                Drag x near 10 to see it blow up.<br />
                This is why ladders are dangerous.
              </div>
            </div>
          )}

          {/* Oil spill insight */}
          {!isLadder && (
            <div style={{
              background: "rgba(68,221,255,0.05)", border: "1px solid #44ddff22",
              borderRadius: 5, padding: "12px 14px", fontSize: 10, lineHeight: 1.7,
            }}>
              <div style={{ color: "#44ddff", fontSize: 9, letterSpacing: 3, marginBottom: 6 }}>
                ⚡ KEY INSIGHT — LINEAR IN r
              </div>
              <div style={{ color: "#2a5a6a" }}>
                dA/dt = 2πr · dr/dt<br /><br />
                Area grows proportional to r.<br />
                Double the radius → double the rate.<br /><br />
                At r=10, dr/dt=3:<br />
                <span style={{ color: "#44ddff" }}>dA/dt = 60π ≈ 188.5 m²/s</span><br /><br />
                The spill expands faster as it gets larger —
                even if the leak rate stays constant.
              </div>
            </div>
          )}
        </div>
      </div>

      <style>{`
        @keyframes fadeIn { from { opacity:0; transform:scale(0.97); } to { opacity:1; transform:scale(1); } }
        button:hover { opacity: 0.82; }
      `}</style>
    </div>
  );
}