import { useState, useRef, useEffect, useCallback } from "react";

// ─── Curve definitions ────────────────────────────────────────────────────────
const CURVES = [
  {
    id: "circle",
    label: "x² + y² = 25",
    sublabel: "Circle",
    equation: "x² + y² = 25",
    dydxLabel: "dy/dx = −x / y",
    stepLabel: "2x + 2y·y′ = 0  →  y′ = −x/y",
    color: "#aa66ff",
    // Parametric: [x(t), y(t)] for t in [0, 2π]
    param: (t) => [5 * Math.cos(t), 5 * Math.sin(t)],
    tRange: [0, Math.PI * 2],
    segments: 300,
    // Solve y from x (returns array of y values)
    solveY: (x) => {
      const d = 25 - x * x;
      if (d < 0) return [];
      if (d === 0) return [0];
      return [Math.sqrt(d), -Math.sqrt(d)];
    },
    dydx: (x, y) => (Math.abs(y) < 0.01 ? null : -x / y),
    implicit: (x, y) => x * x + y * y - 25,
    xMin: -6.5, xMax: 6.5, yMin: -6.5, yMax: 6.5,
    examX: 3, examY: 4,
    examNote: "At (3,4): dy/dx = −3/4 = −0.75",
    radiusVisible: true,
  },
  {
    id: "folium",
    label: "x²y + y³ = 10",
    sublabel: "Implicit cubic",
    equation: "x²y + y³ = 10",
    dydxLabel: "dy/dx = −2xy / (x² + 3y²)",
    stepLabel: "2xy + x²y′ + 3y²y′ = 0  →  y′ = −2xy/(x²+3y²)",
    color: "#ff4488",
    param: null,
    tRange: null,
    segments: null,
    solveY: (x) => {
      // x²y + y³ = 10 → y³ + x²y − 10 = 0 (cubic in y)
      // Use numerical cardano / newton
      const a = 1, b = 0, c = x * x, d = -10;
      // Newton's method
      const roots = [];
      const tried = [-4, -1, 0, 1, 2, 3];
      for (const seed of tried) {
        let y = seed;
        for (let i = 0; i < 80; i++) {
          const fy = y * y * y + c * y + d;
          const fpy = 3 * y * y + c;
          if (Math.abs(fpy) < 1e-12) break;
          const dy = fy / fpy;
          y -= dy;
          if (Math.abs(dy) < 1e-10) break;
        }
        const check = y * y * y + c * y + d;
        if (Math.abs(check) < 1e-6) {
          if (!roots.some((r) => Math.abs(r - y) < 0.01)) roots.push(y);
        }
      }
      return roots;
    },
    dydx: (x, y) => {
      const denom = x * x + 3 * y * y;
      return Math.abs(denom) < 0.01 ? null : (-2 * x * y) / denom;
    },
    implicit: (x, y) => x * x * y + y * y * y - 10,
    xMin: -5, xMax: 5, yMin: -4, yMax: 4,
    examX: 1, examY: null, // y solved from cubic
    examNote: "At x=1: solve y³+y=10 → y≈2, dy/dx = −2(1)(2)/(1+12) ≈ −0.308",
    radiusVisible: false,
  },
  {
    id: "lemniscate",
    label: "(x²+y²)² = 16(x²−y²)",
    sublabel: "Lemniscate",
    equation: "(x²+y²)² = 16(x²−y²)",
    dydxLabel: "dy/dx via implicit diff",
    stepLabel: "4(x²+y²)(x+yy′) = 16(2x−2yy′)  →  solve for y′",
    color: "#00ffaa",
    param: (t) => {
      const r2 = 16 * Math.cos(2 * t);
      if (r2 < 0) return null;
      const r = Math.sqrt(r2);
      return [r * Math.cos(t), r * Math.sin(t)];
    },
    tRange: [-Math.PI / 4, Math.PI / 4],
    segments: 400,
    solveY: (x) => [],
    dydx: (x, y) => {
      const s = x * x + y * y;
      const num = 16 * 2 * x - 4 * s * x;
      const den = 4 * s * y + 16 * 2 * y;
      return Math.abs(den) < 0.01 ? null : num / den;
    },
    implicit: (x, y) => Math.pow(x * x + y * y, 2) - 16 * (x * x - y * y),
    xMin: -5.5, xMax: 5.5, yMin: -3.5, yMax: 3.5,
    examX: 2, examY: 0,
    examNote: "Figure-8 curve — tangents change rapidly near the origin",
    radiusVisible: false,
  },
];

// ─── Canvas / SVG config ──────────────────────────────────────────────────────
const GW = 460, GH = 400;
const PAD = { l: 44, r: 18, t: 18, b: 36 };
const IW = GW - PAD.l - PAD.r;
const IH = GH - PAD.t - PAD.b;

function useTx(curve) {
  const { xMin, xMax, yMin, yMax } = curve;
  const toPixX = (x) => PAD.l + ((x - xMin) / (xMax - xMin)) * IW;
  const toPixY = (y) => PAD.t + IH - ((y - yMin) / (yMax - yMin)) * IH;
  const fromPix = (px, py) => ({
    x: xMin + ((px - PAD.l) / IW) * (xMax - xMin),
    y: yMin + (1 - (py - PAD.t) / IH) * (yMax - yMin),
  });
  return { toPixX, toPixY, fromPix };
}

function niceTicks(min, max, n = 6) {
  const step = Math.pow(10, Math.floor(Math.log10((max - min) / n)));
  const norm = (max - min) / n / step;
  const s = norm < 1.5 ? step : norm < 3.5 ? 2 * step : norm < 7.5 ? 5 * step : 10 * step;
  const start = Math.ceil(min / s) * s;
  const ticks = [];
  for (let t = start; t <= max + 1e-9; t += s) ticks.push(+t.toFixed(10));
  return ticks;
}

// Build curve path from parametric
function buildParamPath(curve, toPixX, toPixY) {
  if (!curve.param) return buildImplicitPath(curve, toPixX, toPixY);
  const [t0, t1] = curve.tRange;
  const N = curve.segments;
  const parts = [[]];
  for (let i = 0; i <= N; i++) {
    const t = t0 + (i / N) * (t1 - t0);
    const pt = curve.param(t);
    if (!pt) { parts.push([]); continue; }
    const [x, y] = pt;
    if (x < curve.xMin || x > curve.xMax || y < curve.yMin || y > curve.yMax) continue;
    parts[parts.length - 1].push([toPixX(x), toPixY(y)]);
  }
  // Also mirror for symmetric curves
  if (curve.id === "lemniscate") {
    // Add reflected half
    const reflected = [];
    for (let i = 0; i <= N; i++) {
      const t = t0 + (i / N) * (t1 - t0);
      const pt = curve.param(t);
      if (!pt) continue;
      const [x, y] = pt;
      if (x < curve.xMin || x > curve.xMax || -y < curve.yMin || -y > curve.yMax) continue;
      reflected.push([toPixX(x), toPixY(-y)]);
    }
    parts.push(reflected);
    // Left lobe
    const left1 = [], left2 = [];
    for (let i = 0; i <= N; i++) {
      const t = Math.PI - (t0 + (i / N) * (t1 - t0));
      const pt = curve.param(Math.PI / 4 + (i / N) * Math.PI / 2);
      // just mirror
    }
    // Actually for lemniscate add t in [3π/4, 5π/4]
    const N2 = 200;
    const l1 = [], l2 = [];
    for (let i = 0; i <= N2; i++) {
      const t = (3 * Math.PI) / 4 + (i / N2) * (Math.PI / 2);
      const r2 = 16 * Math.cos(2 * t);
      if (r2 < 0) continue;
      const r = Math.sqrt(r2);
      const x = r * Math.cos(t), y = r * Math.sin(t);
      l1.push([toPixX(x), toPixY(y)]);
      l2.push([toPixX(x), toPixY(-y)]);
    }
    parts.push(l1);
    parts.push(l2);
  }
  return parts
    .filter((p) => p.length > 1)
    .map((pts) => "M " + pts.map((p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(" L "))
    .join(" ");
}

// Build curve path via marching — scan x, solve y
function buildImplicitPath(curve, toPixX, toPixY) {
  const paths = [];
  const xSteps = 300;
  for (let i = 0; i <= xSteps; i++) {
    const x = curve.xMin + (i / xSteps) * (curve.xMax - curve.xMin);
    const ys = curve.solveY(x);
    ys.forEach((y) => {
      if (y < curve.yMin || y > curve.yMax) return;
      paths.push([toPixX(x), toPixY(y)]);
    });
  }
  // Just scatter plot for implicit (simplified)
  if (paths.length === 0) return "";
  return paths.map((p, i) => `${i === 0 ? "M" : "L"} ${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(" ");
}

// Find nearest point on curve to a click
function nearestCurvePoint(curve, clickX, clickY) {
  // Sample parametric or scan x
  let best = null, bestDist = Infinity;

  if (curve.param) {
    const [t0, t1] = curve.tRange;
    const N = curve.id === "lemniscate" ? 800 : 500;
    const ranges = curve.id === "lemniscate"
      ? [[t0, t1], [3 * Math.PI / 4, 5 * Math.PI / 4]]
      : [[t0, t1]];
    for (const [ta, tb] of ranges) {
      for (let i = 0; i <= N; i++) {
        const t = ta + (i / N) * (tb - ta);
        const pt = curve.param(t);
        if (!pt) continue;
        let [x, y] = pt;
        for (const sy of [y, -y]) {
          const d = Math.hypot(x - clickX, sy - clickY);
          if (d < bestDist) { bestDist = d; best = { x, y: sy }; }
        }
      }
    }
  } else {
    const N = 400;
    for (let i = 0; i <= N; i++) {
      const x = curve.xMin + (i / N) * (curve.xMax - curve.xMin);
      const ys = curve.solveY(x);
      for (const y of ys) {
        const d = Math.hypot(x - clickX, y - clickY);
        if (d < bestDist) { bestDist = d; best = { x, y }; }
      }
    }
  }
  return best;
}

// ─── SVG Graph ────────────────────────────────────────────────────────────────
function CurveGraph({ curve, point, onPick }) {
  const svgRef = useRef();
  const { toPixX, toPixY, fromPix } = useTx(curve);
  const xTicks = niceTicks(curve.xMin, curve.xMax, 7);
  const yTicks = niceTicks(curve.yMin, curve.yMax, 7);
  const curvePath = buildParamPath(curve, toPixX, toPixY);

  const slope = point ? curve.dydx(point.x, point.y) : null;
  const px = point ? toPixX(point.x) : null;
  const py = point ? toPixY(point.y) : null;

  // Tangent line
  let tangent = null;
  if (point && slope !== null && isFinite(slope)) {
    const span = (curve.xMax - curve.xMin) * 0.35;
    const x0 = point.x - span, x1 = point.x + span;
    tangent = {
      x1: toPixX(x0), y1: toPixY(point.y + slope * (x0 - point.x)),
      x2: toPixX(x1), y2: toPixY(point.y + slope * (x1 - point.x)),
    };
  }

  // Radius line (for circle)
  let radius = null;
  if (curve.radiusVisible && point) {
    radius = { x1: toPixX(0), y1: toPixY(0), x2: px, y2: py };
  }

  const handleClick = (e) => {
    if (!svgRef.current) return;
    const rect = svgRef.current.getBoundingClientRect();
    const rawX = (e.clientX - rect.left) * (GW / rect.width);
    const rawY = (e.clientY - rect.top) * (GH / rect.height);
    const { x, y } = fromPix(rawX, rawY);
    const nearest = nearestCurvePoint(curve, x, y);
    if (nearest) onPick(nearest);
  };

  const origin = { x: toPixX(0), y: toPixY(0) };

  return (
    <svg
      ref={svgRef}
      width="100%" viewBox={`0 0 ${GW} ${GH}`}
      style={{ display: "block", cursor: "crosshair", userSelect: "none" }}
      onClick={handleClick}
    >
      {/* Grid */}
      {xTicks.map((t) => (
        <line key={`gx${t}`} x1={toPixX(t)} y1={PAD.t} x2={toPixX(t)} y2={PAD.t + IH}
          stroke="#0d1e26" strokeWidth="1" />
      ))}
      {yTicks.map((t) => (
        <line key={`gy${t}`} x1={PAD.l} y1={toPixY(t)} x2={PAD.l + IW} y2={toPixY(t)}
          stroke="#0d1e26" strokeWidth="1" />
      ))}

      {/* Zero axes */}
      <line x1={PAD.l} y1={origin.y} x2={PAD.l + IW} y2={origin.y} stroke="#152833" strokeWidth="1.5" />
      <line x1={origin.x} y1={PAD.t} x2={origin.x} y2={PAD.t + IH} stroke="#152833" strokeWidth="1.5" />

      {/* Border */}
      <rect x={PAD.l} y={PAD.t} width={IW} height={IH} fill="none" stroke="#0e2530" strokeWidth="1" />

      {/* Tick labels */}
      {xTicks.filter((t) => t !== 0).map((t) => (
        <text key={`tx${t}`} x={toPixX(t)} y={PAD.t + IH + 16}
          textAnchor="middle" fill="#1e4a5a" fontSize="10" fontFamily="'Courier New',monospace">
          {t}
        </text>
      ))}
      {yTicks.filter((t) => t !== 0).map((t) => (
        <text key={`ty${t}`} x={PAD.l - 7} y={toPixY(t) + 3.5}
          textAnchor="end" fill="#1e4a5a" fontSize="10" fontFamily="'Courier New',monospace">
          {t}
        </text>
      ))}
      <text x={PAD.l + IW + 10} y={origin.y + 4} fill="#1e4a5a" fontSize="10" fontFamily="'Courier New',monospace">x</text>
      <text x={origin.x + 5} y={PAD.t - 5} fill="#1e4a5a" fontSize="10" fontFamily="'Courier New',monospace">y</text>

      {/* Radius line */}
      {radius && (
        <line {...radius} stroke={curve.color} strokeWidth="1.2"
          strokeDasharray="5,4" opacity="0.35" />
      )}

      {/* Right-angle marker for radius ⊥ tangent */}
      {radius && tangent && slope !== null && (() => {
        const size = 8;
        // unit along radius
        const dx = point.x, dy = point.y;
        const len = Math.hypot(dx, dy);
        const ux = dx / len, uy = -dy / len; // in svg coords y flipped
        // perpendicular
        const vx = -uy, vy = ux;
        const bx = px - ux * size - vx * size;
        const by = py - uy * size - vy * size;
        return (
          <g opacity="0.5">
            <polyline
              points={`${px - ux * size},${py - uy * size} ${bx},${by} ${px - vx * size},${py - vy * size}`}
              fill="none" stroke={curve.color} strokeWidth="1" />
          </g>
        );
      })()}

      {/* Curve */}
      <path d={curvePath} fill="none" stroke={curve.color} strokeWidth="2.8"
        style={{ filter: `drop-shadow(0 0 6px ${curve.color}55)` }} />

      {/* Tangent */}
      {tangent && (
        <line {...tangent} stroke="#ff9500" strokeWidth="2.2"
          strokeDasharray="8,4" opacity="0.95"
          style={{ filter: "drop-shadow(0 0 5px #ff950077)" }} />
      )}

      {/* Vertical tangent label */}
      {point && slope === null && px && py && (
        <text x={px + 8} y={py - 8} fill="#ff9500" fontSize="10"
          fontFamily="'Courier New',monospace">vertical tangent</text>
      )}

      {/* Active point */}
      {point && px && py && (
        <>
          {/* Crosshair lines */}
          <line x1={PAD.l} y1={py} x2={px} y2={py}
            stroke={curve.color} strokeWidth="1" strokeDasharray="3,3" opacity="0.3" />
          <line x1={px} y1={PAD.t + IH} x2={px} y2={py}
            stroke={curve.color} strokeWidth="1" strokeDasharray="3,3" opacity="0.3" />
          {/* Dot */}
          <circle cx={px} cy={py} r="7" fill={curve.color} stroke="#060d10" strokeWidth="2.5"
            style={{ filter: `drop-shadow(0 0 8px ${curve.color}aa)` }} />
          <circle cx={px} cy={py} r="13" fill="none" stroke={curve.color} strokeWidth="1" opacity="0.3" />
        </>
      )}

      {/* Click hint if no point */}
      {!point && (
        <text x={GW / 2} y={GH / 2} textAnchor="middle"
          fill="#1a4a5a" fontSize="13" fontFamily="'Courier New',monospace">
          click anywhere on the curve
        </text>
      )}
    </svg>
  );
}

// ─── Formula breakdown panel ──────────────────────────────────────────────────
function FormulaPanel({ curve, point }) {
  const slope = point ? curve.dydx(point.x, point.y) : null;
  const x = point ? point.x : null;
  const y = point ? point.y : null;

  const fmt = (n) => {
    if (n === null || !isFinite(n)) return "—";
    return n.toFixed(4);
  };
  const fmtS = (n, digits = 3) => {
    if (n === null || !isFinite(n)) return "?";
    const r = parseFloat(n.toFixed(digits));
    return r.toString();
  };

  const steps = {
    circle: [
      {
        raw: "x² + y² = 25",
        label: "Original equation",
        highlighted: null,
      },
      {
        raw: `2x + 2y·y′ = 0`,
        label: "Differentiate both sides w.r.t. x",
        sub: point ? `2(${fmtS(x)}) + 2(${fmtS(y)})·y′ = 0` : null,
        highlighted: "every y gets a y′",
      },
      {
        raw: `y′ = −x / y`,
        label: "Solve for y′",
        sub: point ? `y′ = −(${fmtS(x)}) / (${fmtS(y)}) = ${fmt(slope)}` : null,
        highlighted: null,
        isFinal: true,
      },
    ],
    folium: [
      {
        raw: "x²y + y³ = 10",
        label: "Original equation",
      },
      {
        raw: "2xy + x²y′ + 3y²y′ = 0",
        label: "Diff both sides (product rule on x²y)",
        sub: point ? `2(${fmtS(x)})(${fmtS(y)}) + (${fmtS(x)})²y′ + 3(${fmtS(y)})²y′ = 0` : null,
        highlighted: "product rule fires on x²y",
      },
      {
        raw: "y′(x² + 3y²) = −2xy",
        label: "Factor y′ on left side",
        sub: point ? `y′(${fmtS(x*x + 3*y*y, 3)}) = −${fmtS(2*x*y, 3)}` : null,
      },
      {
        raw: "y′ = −2xy / (x² + 3y²)",
        label: "Divide both sides",
        sub: point ? `y′ = ${fmt(slope)}` : null,
        isFinal: true,
      },
    ],
    lemniscate: [
      {
        raw: "(x²+y²)² = 16(x²−y²)",
        label: "Original equation",
      },
      {
        raw: "4(x²+y²)(x + yy′) = 16(2x − 2yy′)",
        label: "Chain rule on left, product on right",
        highlighted: "chain rule on the squared bracket",
      },
      {
        raw: "4(x²+y²)yy′ + 32yy′ = 32x − 4(x²+y²)x",
        label: "Expand and gather y′ terms",
      },
      {
        raw: "y′ = [32x − 4(x²+y²)x] / [4(x²+y²)y + 32y]",
        label: "Solve for y′",
        sub: point && slope !== null ? `y′ = ${fmt(slope)}` : (point ? "vertical tangent" : null),
        isFinal: true,
      },
    ],
  };

  const curveSteps = steps[curve.id] || [];

  return (
    <div style={{
      background: "rgba(0,0,0,0.35)",
      border: `1px solid ${curve.color}22`,
      borderRadius: 6,
      padding: "14px 16px",
      display: "flex",
      flexDirection: "column",
      gap: 2,
    }}>
      <div style={{ fontSize: 9, color: curve.color, letterSpacing: 3, marginBottom: 8, opacity: 0.8 }}>
        STEP-BY-STEP — IMPLICIT DIFFERENTIATION
      </div>

      {curveSteps.map((step, i) => (
        <div key={i} style={{
          background: step.isFinal ? `rgba(255,149,0,0.07)` : "rgba(255,255,255,0.02)",
          border: `1px solid ${step.isFinal ? "#ff950044" : "#0e2530"}`,
          borderRadius: 4,
          padding: "8px 12px",
          marginBottom: 4,
        }}>
          <div style={{ fontSize: 8, color: "#2a5a6a", letterSpacing: 2, marginBottom: 3 }}>
            STEP {i + 1} — {step.label.toUpperCase()}
          </div>
          <div style={{
            fontSize: 13,
            color: step.isFinal ? "#ff9500" : curve.color,
            fontWeight: step.isFinal ? "bold" : "normal",
            fontFamily: "'Courier New',monospace",
          }}>
            {step.raw}
          </div>
          {step.highlighted && (
            <div style={{ fontSize: 9, color: "#2a7a5a", marginTop: 3, fontStyle: "italic" }}>
              ← {step.highlighted}
            </div>
          )}
          {step.sub && point && (
            <div style={{
              fontSize: 12,
              color: "#ff9500",
              marginTop: 5,
              paddingTop: 5,
              borderTop: "1px solid #1a3a30",
              fontFamily: "'Courier New',monospace",
            }}>
              → {step.sub}
            </div>
          )}
        </div>
      ))}

      {/* Final answer box */}
      {point && slope !== null && isFinite(slope) && (
        <div style={{
          background: "rgba(255,149,0,0.12)",
          border: "2px solid #ff9500",
          borderRadius: 4,
          padding: "10px 14px",
          marginTop: 4,
          textAlign: "center",
        }}>
          <div style={{ fontSize: 9, color: "#ff9500", letterSpacing: 3, marginBottom: 4 }}>TANGENT SLOPE AT THIS POINT</div>
          <div style={{ fontSize: 20, color: "#ff9500", fontWeight: "bold", fontFamily: "'Courier New',monospace" }}>
            dy/dx = {fmt(slope)}
          </div>
          <div style={{ fontSize: 9, color: "#7a5a2a", marginTop: 4 }}>
            tangent line tilts at this angle — orange dashed line on graph
          </div>
        </div>
      )}
      {point && slope === null && (
        <div style={{
          background: "rgba(255,149,0,0.08)",
          border: "1px solid #ff950066",
          borderRadius: 4, padding: "10px 14px", marginTop: 4, textAlign: "center",
        }}>
          <div style={{ fontSize: 13, color: "#ff9500", fontFamily: "'Courier New',monospace" }}>
            dy/dx = undefined (vertical tangent)
          </div>
        </div>
      )}
      {!point && (
        <div style={{ fontSize: 11, color: "#1a4a5a", textAlign: "center", padding: "20px 0" }}>
          click a point on the curve to see numbers fill in ↑
        </div>
      )}
    </div>
  );
}

// ─── Main App ─────────────────────────────────────────────────────────────────
export default function ImplicitExplorer() {
  const [curveIdx, setCurveIdx] = useState(0);
  const [point, setPoint] = useState(null);
  const [examFlash, setExamFlash] = useState(false);

  const curve = CURVES[curveIdx];

  const switchCurve = (i) => {
    setCurveIdx(i);
    setPoint(null);
  };

  const snapToExam = () => {
    const c = curve;
    let pt = null;
    if (c.examY !== null && c.examY !== undefined) {
      pt = { x: c.examX, y: c.examY };
    } else {
      const ys = c.solveY(c.examX);
      if (ys.length > 0) pt = { x: c.examX, y: ys[0] };
    }
    if (pt) {
      setPoint(pt);
      setExamFlash(true);
      setTimeout(() => setExamFlash(false), 1400);
    }
  };

  const slope = point ? curve.dydx(point.x, point.y) : null;

  return (
    <div style={{
      minHeight: "100vh",
      background: "#060d10",
      backgroundImage:
        "radial-gradient(ellipse 70% 40% at 50% 0%, rgba(170,102,255,0.05), transparent)," +
        "linear-gradient(rgba(170,102,255,0.015) 1px, transparent 1px)," +
        "linear-gradient(90deg, rgba(170,102,255,0.015) 1px, transparent 1px)",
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
        <div style={{ fontSize: 9, color: "#3a2a6a", letterSpacing: 4, marginBottom: 5 }}>
          CALC 1 · SIM 02 OF 09 · IMPLICIT DIFFERENTIATION
        </div>
        <div style={{
          fontSize: 22, fontWeight: "bold", color: curve.color,
          letterSpacing: 2, textShadow: `0 0 24px ${curve.color}55`,
          transition: "color 0.3s, text-shadow 0.3s",
        }}>
          IMPLICIT CURVE EXPLORER
        </div>
        <div style={{ fontSize: 10, color: "#3a3a6a", marginTop: 5 }}>
          click any point on the curve — watch the formula fill in with real numbers
        </div>
      </div>

      {/* ── Curve selector ── */}
      <div style={{ display: "flex", gap: 8, marginBottom: 14, flexWrap: "wrap", justifyContent: "center" }}>
        {CURVES.map((c, i) => (
          <button key={c.id} onClick={() => switchCurve(i)} style={{
            background: curveIdx === i ? `${c.color}18` : "rgba(0,0,0,0.3)",
            border: `1px solid ${curveIdx === i ? c.color : "#1a2a3a"}`,
            color: curveIdx === i ? c.color : "#3a4a5a",
            padding: "5px 14px", borderRadius: 4, cursor: "pointer",
            fontSize: 11, fontFamily: "'Courier New',monospace", letterSpacing: 1,
            transition: "all 0.15s",
          }}>
            {c.label}
          </button>
        ))}
      </div>

      {/* ── HUD ── */}
      <div style={{
        display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: 8,
        width: "100%", maxWidth: 960, marginBottom: 10,
      }}>
        {[
          { label: "X", value: point ? point.x.toFixed(4) : "—", c: curve.color },
          { label: "Y", value: point ? point.y.toFixed(4) : "—", c: curve.color },
          { label: "dy/dx = SLOPE", value: point && slope !== null ? (isFinite(slope) ? slope.toFixed(4) : "∞") : "—", c: "#ff9500" },
          { label: "TANGENT EQ", value: point && slope !== null && isFinite(slope)
            ? `y = ${slope.toFixed(3)}x + ${(point.y - slope * point.x).toFixed(3)}`
            : "—", c: "#ff9500", small: true },
        ].map(({ label, value, c, small }) => (
          <div key={label} style={{
            background: "rgba(0,0,0,0.4)", border: `1px solid ${c}22`,
            borderRadius: 4, padding: "8px 12px",
          }}>
            <div style={{ fontSize: 8, color: "#2a3a5a", letterSpacing: 2, marginBottom: 2 }}>{label}</div>
            <div style={{ fontSize: small ? 11 : 18, color: c, fontWeight: "bold", lineHeight: 1.2 }}>
              {value}
            </div>
          </div>
        ))}
      </div>

      {/* ── Exam flash ── */}
      <div style={{ height: 28, display: "flex", alignItems: "center", justifyContent: "center", marginBottom: 8, width: "100%", maxWidth: 960 }}>
        {(examFlash || (point && Math.abs(point.x - curve.examX) < 0.15)) && (
          <div style={{
            background: `${curve.color}14`, border: `1px solid ${curve.color}`,
            borderRadius: 3, padding: "4px 18px", fontSize: 11, color: curve.color, letterSpacing: 1,
          }}>
            ⚡ {curve.examNote}
          </div>
        )}
      </div>

      {/* ── Two-panel layout ── */}
      <div style={{
        width: "100%", maxWidth: 960,
        display: "grid", gridTemplateColumns: "1fr 380px", gap: 12,
      }}>

        {/* Graph */}
        <div style={{
          background: "rgba(0,0,0,0.35)", border: "1px solid #0e1e2e",
          borderRadius: 6, padding: "10px 12px 4px",
        }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
            <div style={{ fontSize: 9, color: curve.color, letterSpacing: 2, opacity: 0.8 }}>
              {curve.equation}
            </div>
            <div style={{ fontSize: 9, color: "#ff9500", opacity: 0.7 }}>
              ╌ ╌ tangent  ·  {curve.radiusVisible ? "┄ radius" : ""}
            </div>
          </div>
          <CurveGraph curve={curve} point={point} onPick={setPoint} />
          <div style={{ fontSize: 8, color: "#1a3a4a", textAlign: "center", marginTop: 4 }}>
            click anywhere near the curve to snap to the nearest point
          </div>
        </div>

        {/* Formula panel */}
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          <FormulaPanel curve={curve} point={point} />

          {/* Memory anchor */}
          <div style={{
            background: "rgba(0,0,0,0.25)", border: `1px solid ${curve.color}18`,
            borderRadius: 5, padding: "12px 14px", fontSize: 10, lineHeight: 1.8,
          }}>
            <div style={{ color: curve.color, fontSize: 9, letterSpacing: 3, marginBottom: 8 }}>
              MEMORY ANCHOR
            </div>
            <div style={{ color: "#2a5a5a" }}>
              <span style={{ color: curve.color }}>①</span> d/dx <strong>both sides</strong><br />
              <span style={{ color: curve.color }}>②</span> every y-term gets <strong>· y′</strong><br />
              <span style={{ color: curve.color }}>③</span> collect y′ → factor → divide<br />
              <span style={{ color: "#ff9500" }}>←</span> radius ⊥ tangent on a circle
            </div>
          </div>

          {/* Controls */}
          <button onClick={snapToExam} style={{
            background: `${curve.color}12`, border: `1px solid ${curve.color}`,
            color: curve.color, padding: "7px 0", borderRadius: 4, cursor: "pointer",
            fontSize: 10, fontFamily: "'Courier New',monospace", letterSpacing: 2,
            width: "100%",
          }}>
            SNAP → EXAM POINT
          </button>
        </div>
      </div>

      <style>{`
        @keyframes fadeIn { from { opacity:0; transform:scale(0.97); } to { opacity:1; transform:scale(1); } }
        button:hover { opacity: 0.82; }
      `}</style>
    </div>
  );
}