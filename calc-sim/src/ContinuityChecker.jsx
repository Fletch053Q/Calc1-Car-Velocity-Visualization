import { useState, useRef, useCallback, useEffect } from "react";

// ─── Piecewise function definitions ──────────────────────────────────────────
// Each segment: { x0, x1, fn, fnLabel, leftOpen, rightOpen }
// Each breakpoint: { x, values: [{ y, filled }] }

const PRESETS = [
  {
    id: "exam1",
    label: "Exam Problem 1",
    sublabel: "hole + jump",
    color: "#ff9500",
    xMin: -0.5, xMax: 3.5, yMin: -0.5, yMax: 7,
    segments: [
      { x0: -0.5, x1: 1,   fn: (x) => x + 2,  label: "f(x) = x + 2",  rightOpen: true },
      { x0: 1,    x1: 3.5, fn: (x) => 3,       label: "f(x) = 3",      leftOpen: true  },
    ],
    breakpoints: [
      {
        x: 1,
        dots: [
          { y: 3, filled: false }, // limit value from left
          { y: 5, filled: true  }, // actual f(1) value
        ],
      },
    ],
    examNote: "f(1)=5 (filled dot) · lim=3 (open hole) · NOT continuous · NOT differentiable",
    questions: [
      { q: "Is f(1) defined?",          a: "YES — f(1) = 5 (filled dot)", pass: true  },
      { q: "Does lim x→1 exist?",       a: "YES — left=3, right=3, agree → lim=3", pass: true  },
      { q: "Is f continuous at x=1?",   a: "NO — f(1)=5 ≠ lim=3", pass: false },
      { q: "Is f differentiable at x=1?", a: "NO — not continuous → not differentiable", pass: false },
    ],
  },
  {
    id: "exam2",
    label: "Exam Problem 2",
    sublabel: "piecewise linear",
    color: "#00d4ff",
    xMin: -2.5, xMax: 4.5, yMin: -1, yMax: 5.5,
    segments: [
      { x0: -2.5, x1: 0, fn: (x) => -x,       label: "slope = −1", rightOpen: false },
      { x0: 0,    x1: 2, fn: (x) => 2 * x,     label: "slope = 2",  leftOpen: false, rightOpen: false },
      { x0: 2,    x1: 4.5, fn: (x) => 4,       label: "slope = 0",  leftOpen: false },
    ],
    breakpoints: [
      { x: 0, dots: [{ y: 0, filled: true }] },
      { x: 2, dots: [{ y: 4, filled: true }] },
    ],
    examNote: "f′(−1)=−1 · f′(1)=2 · f′(3)=0 · f′ undefined at x=0 and x=2 (corners)",
    breakpointDetails: {
      0: {
        questions: [
          { q: "Is f(0) defined?",         a: "YES — f(0) = 0", pass: true  },
          { q: "Does lim x→0 exist?",      a: "YES — left=0, right=0, agree", pass: true  },
          { q: "Is f continuous at x=0?",  a: "YES — f(0)=0 = lim=0", pass: true  },
          { q: "Is f differentiable at x=0?", a: "NO — corner: left slope=−1, right slope=2", pass: false },
        ],
      },
      2: {
        questions: [
          { q: "Is f(2) defined?",         a: "YES — f(2) = 4", pass: true  },
          { q: "Does lim x→2 exist?",      a: "YES — left=4, right=4, agree", pass: true  },
          { q: "Is f continuous at x=2?",  a: "YES — f(2)=4 = lim=4", pass: true  },
          { q: "Is f differentiable at x=2?", a: "NO — corner: left slope=2, right slope=0", pass: false },
        ],
      },
    },
  },
  {
    id: "custom_gap",
    label: "Removable Hole",
    sublabel: "limit exists, f undefined",
    color: "#aa66ff",
    xMin: -1, xMax: 4, yMin: -0.5, yMax: 5,
    segments: [
      { x0: -1, x1: 2,   fn: (x) => x + 1, label: "f(x) = x + 1", rightOpen: true  },
      { x0: 2,  x1: 4,   fn: (x) => x + 1, label: "f(x) = x + 1", leftOpen: true   },
    ],
    breakpoints: [
      { x: 2, dots: [] }, // NO dot at all — f(2) undefined
    ],
    examNote: "lim x→2 = 3 (both sides agree) BUT f(2) is undefined → removable discontinuity",
    questions: [
      { q: "Is f(2) defined?",         a: "NO — no filled dot, no value", pass: false },
      { q: "Does lim x→2 exist?",      a: "YES — left=3, right=3", pass: true  },
      { q: "Is f continuous at x=2?",  a: "NO — f(2) not defined", pass: false },
      { q: "Is f differentiable at x=2?", a: "NO — not continuous", pass: false },
    ],
  },
  {
    id: "jump",
    label: "Jump Discontinuity",
    sublabel: "limit DNE",
    color: "#ff4488",
    xMin: -1, xMax: 4, yMin: -0.5, yMax: 5,
    segments: [
      { x0: -1, x1: 2,   fn: (x) => 1,       label: "f(x) = 1", rightOpen: true  },
      { x0: 2,  x1: 4,   fn: (x) => 3,       label: "f(x) = 3", leftOpen: true   },
    ],
    breakpoints: [
      {
        x: 2,
        dots: [
          { y: 1, filled: false },
          { y: 3, filled: true  },
        ],
      },
    ],
    examNote: "left limit=1, right limit=3 → limits DISAGREE → lim DNE → NOT continuous",
    questions: [
      { q: "Is f(2) defined?",         a: "YES — f(2) = 3 (filled dot)", pass: true  },
      { q: "Does lim x→2 exist?",      a: "NO — left=1 ≠ right=3", pass: false },
      { q: "Is f continuous at x=2?",  a: "NO — limit doesn't exist", pass: false },
      { q: "Is f differentiable at x=2?", a: "NO — not continuous", pass: false },
    ],
  },
];

// ─── Graph dimensions ─────────────────────────────────────────────────────────
const GW = 480, GH = 310;
const DH = 160; // derivative graph height
const PAD = { l: 50, r: 16, t: 16, b: 32 };
const IW = GW - PAD.l - PAD.r;
const IH = GH - PAD.t - PAD.b;
const DIH = DH - PAD.t - PAD.b;

function useTx(xMin, xMax, yMin, yMax, h = GH) {
  const ih = h - PAD.t - PAD.b;
  const toX = (x) => PAD.l + ((x - xMin) / (xMax - xMin)) * IW;
  const toY = (y) => PAD.t + ih - ((y - yMin) / (yMax - yMin)) * ih;
  const fromX = (px) => xMin + ((px - PAD.l) / IW) * (xMax - xMin);
  return { toX, toY, fromX };
}

function niceTicks(min, max, n = 6) {
  const raw = (max - min) / n;
  const mag = Math.pow(10, Math.floor(Math.log10(raw)));
  const norm = raw / mag;
  const s = norm < 1.5 ? mag : norm < 3.5 ? 2 * mag : norm < 7.5 ? 5 * mag : 10 * mag;
  const start = Math.ceil(min / s) * s;
  const ticks = [];
  for (let t = start; t <= max + 1e-9; t += s) ticks.push(+t.toFixed(10));
  return ticks;
}

// ─── Limit arrows component ───────────────────────────────────────────────────
function LimitArrows({ preset, activeX, toX, toY }) {
  if (activeX === null) return null;

  const bp = preset.breakpoints.find((b) => Math.abs(b.x - activeX) < 0.01);
  if (!bp) return null;

  // Find segments left and right
  const leftSeg = preset.segments.find((s) => s.x1 === activeX || (s.x0 < activeX && s.x1 >= activeX));
  const rightSeg = preset.segments.find((s) => s.x0 === activeX || (s.x0 <= activeX && s.x1 > activeX));

  const leftY  = leftSeg  ? leftSeg.fn(activeX - 0.001)  : null;
  const rightY = rightSeg ? rightSeg.fn(activeX + 0.001) : null;

  const cx = toX(activeX);
  const arrows = [];

  if (leftY !== null) {
    const py = toY(leftY);
    // Arrow approaching from left
    for (let i = 1; i <= 3; i++) {
      const ox = cx - i * 18;
      arrows.push(
        <g key={`l${i}`} opacity={1 - i * 0.25}>
          <line x1={ox - 10} y1={py} x2={ox} y2={py} stroke="#00d4ff" strokeWidth="1.5" markerEnd="url(#arrL)" />
        </g>
      );
    }
    const py2 = toY(leftY);
    arrows.push(
      <text key="lv" x={cx - 62} y={py2 - 6} fill="#00d4ff" fontSize="10" fontFamily="'Courier New',monospace">
        L={leftY.toFixed(2)}
      </text>
    );
  }

  if (rightY !== null) {
    const py = toY(rightY);
    for (let i = 1; i <= 3; i++) {
      const ox = cx + i * 18;
      arrows.push(
        <g key={`r${i}`} opacity={1 - i * 0.25}>
          <line x1={ox + 10} y1={py} x2={ox} y2={py} stroke="#ff9500" strokeWidth="1.5" markerEnd="url(#arrR)" />
        </g>
      );
    }
    arrows.push(
      <text key="rv" x={cx + 8} y={toY(rightY) - 6} fill="#ff9500" fontSize="10" fontFamily="'Courier New',monospace">
        R={rightY.toFixed(2)}
      </text>
    );
  }

  return <>{arrows}</>;
}

// ─── Main graph SVG ───────────────────────────────────────────────────────────
function MainGraph({ preset, activeX, setActiveX, hoveredX, setHoveredX }) {
  const svgRef = useRef();
  const { xMin, xMax, yMin, yMax } = preset;
  const { toX, toY, fromX } = useTx(xMin, xMax, yMin, yMax);
  const xTicks = niceTicks(xMin, xMax, 7);
  const yTicks = niceTicks(yMin, yMax, 6);
  const ox = toX(0), oy = toY(0);

  const handleClick = (e) => {
    if (!svgRef.current) return;
    const rect = svgRef.current.getBoundingClientRect();
    const px = (e.clientX - rect.left) * (GW / rect.width);
    const wx = fromX(px);
    // Snap to nearest breakpoint within 0.3 units
    let best = null, bestD = 0.35;
    preset.breakpoints.forEach((bp) => {
      const d = Math.abs(bp.x - wx);
      if (d < bestD) { bestD = d; best = bp.x; }
    });
    setActiveX(best !== null ? best : null);
  };

  const handleMouseMove = (e) => {
    if (!svgRef.current) return;
    const rect = svgRef.current.getBoundingClientRect();
    const px = (e.clientX - rect.left) * (GW / rect.width);
    setHoveredX(fromX(px));
  };

  return (
    <svg
      ref={svgRef}
      width="100%" viewBox={`0 0 ${GW} ${GH}`}
      style={{ display: "block", cursor: "crosshair", userSelect: "none" }}
      onClick={handleClick}
      onMouseMove={handleMouseMove}
      onMouseLeave={() => setHoveredX(null)}
    >
      <defs>
        <marker id="arrL" markerWidth="6" markerHeight="6" refX="3" refY="3" orient="auto">
          <path d="M6,0 L0,3 L6,6 Z" fill="#00d4ff" />
        </marker>
        <marker id="arrR" markerWidth="6" markerHeight="6" refX="3" refY="3" orient="auto">
          <path d="M0,0 L6,3 L0,6 Z" fill="#ff9500" />
        </marker>
      </defs>

      {/* Grid */}
      {xTicks.map((t) => (
        <line key={`gx${t}`} x1={toX(t)} y1={PAD.t} x2={toX(t)} y2={PAD.t + IH}
          stroke="#0c1c24" strokeWidth="1" />
      ))}
      {yTicks.map((t) => (
        <line key={`gy${t}`} x1={PAD.l} y1={toY(t)} x2={PAD.l + IW} y2={toY(t)}
          stroke="#0c1c24" strokeWidth="1" />
      ))}

      {/* Zero axes */}
      {yMin < 0 && <line x1={PAD.l} y1={oy} x2={PAD.l + IW} y2={oy} stroke="#132030" strokeWidth="1.5" />}
      <line x1={ox} y1={PAD.t} x2={ox} y2={PAD.t + IH} stroke="#132030" strokeWidth="1.5" />

      {/* Tick labels */}
      {xTicks.map((t) => (
        <text key={`tx${t}`} x={toX(t)} y={PAD.t + IH + 16}
          textAnchor="middle" fill="#1a4050" fontSize="10" fontFamily="'Courier New',monospace">{t}</text>
      ))}
      {yTicks.map((t) => (
        <text key={`ty${t}`} x={PAD.l - 7} y={toY(t) + 3.5}
          textAnchor="end" fill="#1a4050" fontSize="10" fontFamily="'Courier New',monospace">{t}</text>
      ))}

      {/* Breakpoint x-reference lines */}
      {preset.breakpoints.map((bp) => (
        <line key={`bref${bp.x}`}
          x1={toX(bp.x)} y1={PAD.t} x2={toX(bp.x)} y2={PAD.t + IH}
          stroke={preset.color} strokeWidth="1" strokeDasharray="4,3"
          opacity={activeX === bp.x ? 0.5 : 0.2} />
      ))}

      {/* Limit arrows */}
      {activeX !== null && (
        <LimitArrows preset={preset} activeX={activeX} toX={toX} toY={toY} />
      )}

      {/* Segments */}
      {preset.segments.map((seg, i) => {
        const steps = 120;
        const pts = [];
        for (let j = 0; j <= steps; j++) {
          const x = seg.x0 + (j / steps) * (seg.x1 - seg.x0);
          const y = seg.fn(x);
          if (!isFinite(y)) continue;
          pts.push(`${toX(x).toFixed(1)},${toY(y).toFixed(1)}`);
        }
        return (
          <path key={i}
            d={`M ${pts.join(" L ")}`}
            fill="none" stroke={preset.color} strokeWidth="2.8"
            style={{ filter: `drop-shadow(0 0 4px ${preset.color}55)` }} />
        );
      })}

      {/* Breakpoint dots */}
      {preset.breakpoints.map((bp) =>
        bp.dots.map((dot, di) => {
          const cx = toX(bp.x), cy = toY(dot.y);
          return (
            <g key={`dot${bp.x}_${di}`}>
              {dot.filled ? (
                <circle cx={cx} cy={cy} r="6" fill={preset.color} stroke="#060d10" strokeWidth="2"
                  style={{ filter: `drop-shadow(0 0 6px ${preset.color}aa)` }} />
              ) : (
                <circle cx={cx} cy={cy} r="6" fill="#060d10" stroke={preset.color} strokeWidth="2.5" />
              )}
            </g>
          );
        })
      )}
      {/* No-dot breakpoints (f undefined) */}
      {preset.breakpoints.filter((bp) => bp.dots.length === 0).map((bp) => {
        const cx = toX(bp.x);
        const seg = preset.segments.find((s) => s.x1 === bp.x || (s.x0 < bp.x && s.x1 >= bp.x));
        if (!seg) return null;
        const cy = toY(seg.fn(bp.x - 0.001));
        return (
          <circle key={`nodot${bp.x}`} cx={cx} cy={cy} r="6"
            fill="#060d10" stroke={preset.color} strokeWidth="2" />
        );
      })}

      {/* Active breakpoint highlight */}
      {activeX !== null && (
        <line x1={toX(activeX)} y1={PAD.t} x2={toX(activeX)} y2={PAD.t + IH}
          stroke={preset.color} strokeWidth="1.5" opacity="0.6" />
      )}

      {/* Hover snap hint */}
      {hoveredX !== null && activeX === null && (() => {
        const nearest = preset.breakpoints.reduce((best, bp) => {
          const d = Math.abs(bp.x - hoveredX);
          return d < best.d ? { bp, d } : best;
        }, { bp: null, d: Infinity });
        if (nearest.bp && nearest.d < 0.4) {
          return (
            <rect
              x={toX(nearest.bp.x) - 18} y={PAD.t + IH - 20}
              width={36} height={18} rx="3"
              fill={preset.color} fillOpacity="0.15"
              stroke={preset.color} strokeWidth="1" opacity="0.6"
            />
          );
        }
        return null;
      })()}

      {/* Click hint */}
      <text x={PAD.l + IW / 2} y={PAD.t + IH + 30}
        textAnchor="middle" fill="#1a4050" fontSize="9" fontFamily="'Courier New',monospace">
        click a dashed vertical line to analyze that breakpoint
      </text>
    </svg>
  );
}

// ─── Derivative graph ─────────────────────────────────────────────────────────
function DerivGraph({ preset, activeX }) {
  const { xMin, xMax } = preset;
  // Compute derivative (slope) per segment
  const slopes = preset.segments.map((seg) => {
    const h = 1e-4;
    const mid = (seg.x0 + seg.x1) / 2;
    return (seg.fn(mid + h) - seg.fn(mid - h)) / (2 * h);
  });
  const allSlopes = slopes.filter(isFinite);
  const sMin = Math.min(...allSlopes) - 1.5;
  const sMax = Math.max(...allSlopes) + 1.5;

  const { toX, toY } = useTx(xMin, xMax, sMin, sMax, DH);
  const xTicks = niceTicks(xMin, xMax, 7);
  const yTicks = niceTicks(sMin, sMax, 4);
  const oy = toY(0);

  return (
    <div>
      <div style={{ fontSize: 9, color: "#2a5a6a", letterSpacing: 2, marginBottom: 4 }}>
        f′(x) — DERIVATIVE (SLOPE PER SEGMENT)
      </div>
      <svg width="100%" viewBox={`0 0 ${GW} ${DH}`} style={{ display: "block" }}>
        {/* Grid */}
        {yTicks.map((t) => (
          <line key={t} x1={PAD.l} y1={toY(t)} x2={PAD.l + IW} y2={toY(t)}
            stroke="#0c1c24" strokeWidth="1" />
        ))}

        {/* Zero line */}
        <line x1={PAD.l} y1={oy} x2={PAD.l + IW} y2={oy} stroke="#132030" strokeWidth="1.5" />

        {/* Y labels */}
        {yTicks.map((t) => (
          <text key={t} x={PAD.l - 7} y={toY(t) + 3.5}
            textAnchor="end" fill="#1a4050" fontSize="9" fontFamily="'Courier New',monospace">{t}</text>
        ))}
        {xTicks.map((t) => (
          <text key={t} x={toX(t)} y={DH - 4}
            textAnchor="middle" fill="#1a4050" fontSize="9" fontFamily="'Courier New',monospace">{t}</text>
        ))}

        {/* Derivative segments as horizontal bars */}
        {preset.segments.map((seg, i) => {
          const slope = slopes[i];
          if (!isFinite(slope)) return null;
          const py = toY(slope);
          const color = preset.color;
          return (
            <g key={i}>
              <line
                x1={toX(seg.x0)} y1={py} x2={toX(seg.x1)} y2={py}
                stroke={color} strokeWidth="3"
                style={{ filter: `drop-shadow(0 0 4px ${color}55)` }} />
              {/* Slope label */}
              <text
                x={(toX(seg.x0) + toX(seg.x1)) / 2}
                y={py - 6}
                textAnchor="middle"
                fill={color} fontSize="9" fontFamily="'Courier New',monospace">
                m={slope.toFixed(0)}
              </text>
            </g>
          );
        })}

        {/* Undefined markers at breakpoints */}
        {preset.breakpoints.map((bp) => {
          const cx = toX(bp.x);
          return (
            <g key={bp.x}>
              <line x1={cx} y1={PAD.t} x2={cx} y2={DH - PAD.b}
                stroke={preset.color} strokeWidth="1" strokeDasharray="4,3" opacity="0.4" />
              <text x={cx} y={PAD.t + 10} textAnchor="middle"
                fill="#ff4488" fontSize="9" fontFamily="'Courier New',monospace">
                ✗
              </text>
            </g>
          );
        })}

        {/* Active breakpoint highlight */}
        {activeX !== null && (
          <line x1={toX(activeX)} y1={PAD.t} x2={toX(activeX)} y2={DH - PAD.b}
            stroke={preset.color} strokeWidth="1.5" opacity="0.6" />
        )}

        <text x={PAD.l + 4} y={PAD.t + 10}
          fill="#1a4050" fontSize="8" fontFamily="'Courier New',monospace">
          f′(x)
        </text>
      </svg>
    </div>
  );
}

// ─── 4-Question Checklist ─────────────────────────────────────────────────────
function Checklist({ preset, activeX }) {
  const questions = activeX !== null && preset.breakpointDetails?.[activeX]
    ? preset.breakpointDetails[activeX].questions
    : preset.questions;

  const bp = activeX !== null
    ? preset.breakpoints.find((b) => Math.abs(b.x - activeX) < 0.01)
    : null;

  const xLabel = activeX !== null ? `x = ${activeX}` : "x = ?";

  return (
    <div style={{
      background: "rgba(0,0,0,0.35)", border: `1px solid ${preset.color}22`,
      borderRadius: 6, padding: "14px 16px",
      display: "flex", flexDirection: "column", gap: 6,
    }}>
      <div style={{ fontSize: 9, color: preset.color, letterSpacing: 3, marginBottom: 6, opacity: 0.8 }}>
        4-QUESTION CHECKLIST — {xLabel}
      </div>

      {!bp && activeX === null && (
        <div style={{ fontSize: 11, color: "#1a4a5a", textAlign: "center", padding: "20px 0" }}>
          click a breakpoint on the graph<br />to run the checklist
        </div>
      )}

      {(activeX !== null) && questions && questions.map((item, i) => (
        <div key={i} style={{
          background: item.pass ? "rgba(0,255,170,0.05)" : "rgba(255,68,68,0.07)",
          border: `1px solid ${item.pass ? "#00ffaa33" : "#ff444433"}`,
          borderLeft: `3px solid ${item.pass ? "#00ffaa" : "#ff4444"}`,
          borderRadius: 4, padding: "8px 12px",
          animation: `fadeIn 0.2s ease ${i * 0.08}s both`,
        }}>
          <div style={{ fontSize: 9, color: "#2a5a6a", letterSpacing: 1, marginBottom: 3 }}>
            QUESTION {i + 1}
          </div>
          <div style={{ fontSize: 12, color: "#8ac0cc", fontFamily: "'Courier New',monospace", marginBottom: 4 }}>
            {item.q}
          </div>
          <div style={{ display: "flex", alignItems: "flex-start", gap: 8 }}>
            <span style={{
              fontSize: 14, fontWeight: "bold",
              color: item.pass ? "#00ffaa" : "#ff4444",
              flexShrink: 0, lineHeight: 1,
            }}>
              {item.pass ? "✓" : "✗"}
            </span>
            <span style={{ fontSize: 11, color: item.pass ? "#00aa66" : "#aa4444", lineHeight: 1.5 }}>
              {item.a}
            </span>
          </div>
        </div>
      ))}

      {/* Continuity / differentiability summary */}
      {activeX !== null && questions && (() => {
        const cont = questions[2]?.pass;
        const diff = questions[3]?.pass;
        return (
          <div style={{
            background: "rgba(0,0,0,0.3)", border: "1px solid #0d2030",
            borderRadius: 4, padding: "10px 12px", marginTop: 4,
            display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8,
          }}>
            <div style={{ textAlign: "center" }}>
              <div style={{ fontSize: 8, color: "#1a4050", letterSpacing: 2, marginBottom: 4 }}>CONTINUOUS</div>
              <div style={{
                fontSize: 20, fontWeight: "bold",
                color: cont ? "#00ffaa" : "#ff4444",
              }}>
                {cont ? "YES" : "NO"}
              </div>
            </div>
            <div style={{ textAlign: "center" }}>
              <div style={{ fontSize: 8, color: "#1a4050", letterSpacing: 2, marginBottom: 4 }}>DIFFERENTIABLE</div>
              <div style={{
                fontSize: 20, fontWeight: "bold",
                color: diff ? "#00ffaa" : "#ff4444",
              }}>
                {diff ? "YES" : "NO"}
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
}

// ─── Limit zoom panel ─────────────────────────────────────────────────────────
function LimitZoom({ preset, activeX }) {
  if (activeX === null) return null;
  const bp = preset.breakpoints.find((b) => Math.abs(b.x - activeX) < 0.01);
  if (!bp) return null;

  const leftSeg  = preset.segments.find((s) => s.x0 < activeX && s.x1 >= activeX);
  const rightSeg = preset.segments.find((s) => s.x0 <= activeX && s.x1 > activeX);
  const leftVal  = leftSeg  ? leftSeg.fn(activeX - 1e-4)  : null;
  const rightVal = rightSeg ? rightSeg.fn(activeX + 1e-4) : null;
  const fVal     = bp.dots.find((d) => d.filled)?.y ?? null;
  const limExists = leftVal !== null && rightVal !== null && Math.abs(leftVal - rightVal) < 0.01;

  // Mini graph zoomed in
  const zMin = activeX - 0.8, zMax = activeX + 0.8;
  const allY = [leftVal, rightVal, fVal].filter((v) => v !== null);
  const yPad = 1.2;
  const yMin = Math.min(...allY) - yPad, yMax = Math.max(...allY) + yPad;
  const { toX, toY } = useTx(zMin, zMax, yMin, yMax, 130);
  const zW = GW, zH = 130;

  return (
    <div style={{
      background: "rgba(0,0,0,0.35)", border: `1px solid ${preset.color}22`,
      borderRadius: 6, padding: "10px 14px",
    }}>
      <div style={{ fontSize: 9, color: preset.color, letterSpacing: 3, marginBottom: 6, opacity: 0.8 }}>
        ZOOM: LIMIT BEHAVIOR NEAR x = {activeX}
      </div>
      <svg width="100%" viewBox={`0 0 ${zW} ${zH}`} style={{ display: "block" }}>
        {/* Breakpoint vertical */}
        <line x1={toX(activeX)} y1={10} x2={toX(activeX)} y2={zH - 20}
          stroke={preset.color} strokeWidth="1.5" strokeDasharray="4,3" opacity="0.5" />

        {/* Left approach arrow */}
        {leftVal !== null && (() => {
          const y = toY(leftVal);
          return (
            <>
              <line x1={toX(zMin + 0.05)} y1={toY(leftSeg.fn(zMin+0.05))}
                    x2={toX(activeX - 0.05)} y2={toY(leftSeg.fn(activeX-0.05))}
                stroke="#00d4ff" strokeWidth="2.5" />
              <circle cx={toX(activeX)} cy={y} r="5" fill="#060d10" stroke="#00d4ff" strokeWidth="2" />
              <text x={toX(activeX) - 8} y={y - 8} textAnchor="end"
                fill="#00d4ff" fontSize="10" fontFamily="'Courier New',monospace">
                L={leftVal.toFixed(2)}
              </text>
            </>
          );
        })()}

        {/* Right approach arrow */}
        {rightVal !== null && (() => {
          const y = toY(rightVal);
          return (
            <>
              <line x1={toX(activeX + 0.05)} y1={toY(rightSeg.fn(activeX+0.05))}
                    x2={toX(zMax - 0.05)} y2={toY(rightSeg.fn(zMax-0.05))}
                stroke="#ff9500" strokeWidth="2.5" />
              <circle cx={toX(activeX)} cy={y} r="5" fill="#060d10" stroke="#ff9500" strokeWidth="2" />
              <text x={toX(activeX) + 8} y={y - 8}
                fill="#ff9500" fontSize="10" fontFamily="'Courier New',monospace">
                R={rightVal.toFixed(2)}
              </text>
            </>
          );
        })()}

        {/* f(a) dot */}
        {fVal !== null && (
          <circle cx={toX(activeX)} cy={toY(fVal)} r="6"
            fill={preset.color} stroke="#060d10" strokeWidth="2"
            style={{ filter: `drop-shadow(0 0 5px ${preset.color}99)` }} />
        )}

        {/* Limit status */}
        <text x={toX(activeX)} y={zH - 6} textAnchor="middle"
          fill={limExists ? "#00ffaa" : "#ff4444"} fontSize="10" fontFamily="'Courier New',monospace">
          {limExists
            ? `lim = ${leftVal.toFixed(2)} ✓ exists`
            : leftVal !== null && rightVal !== null
            ? `L=${leftVal.toFixed(2)} ≠ R=${rightVal.toFixed(2)} → DNE`
            : "limit analysis"}
        </text>
      </svg>
    </div>
  );
}

// ─── Main App ─────────────────────────────────────────────────────────────────
export default function ContinuityChecker() {
  const [presetIdx, setPresetIdx] = useState(0);
  const [activeX, setActiveX] = useState(null);
  const [hoveredX, setHoveredX] = useState(null);

  const preset = PRESETS[presetIdx];

  const switchPreset = (i) => {
    setPresetIdx(i);
    setActiveX(null);
  };

  // Auto-select first breakpoint
  useEffect(() => {
    setActiveX(null);
  }, [presetIdx]);

  return (
    <div style={{
      minHeight: "100vh",
      background: "#060d10",
      backgroundImage:
        "radial-gradient(ellipse 65% 35% at 50% 0%, rgba(255,149,0,0.04), transparent)," +
        "linear-gradient(rgba(255,149,0,0.012) 1px, transparent 1px)," +
        "linear-gradient(90deg, rgba(255,149,0,0.012) 1px, transparent 1px)",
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
        <div style={{ fontSize: 9, color: "#3a3a1a", letterSpacing: 4, marginBottom: 5 }}>
          CALC 1 · SIM 04 OF 09 · LIMITS & CONTINUITY
        </div>
        <div style={{
          fontSize: 22, fontWeight: "bold", color: preset.color,
          letterSpacing: 2, textShadow: `0 0 24px ${preset.color}55`,
          transition: "color 0.3s",
        }}>
          PIECEWISE CONTINUITY CHECKER
        </div>
        <div style={{ fontSize: 10, color: "#3a3a1a", marginTop: 5 }}>
          click a breakpoint · run the 4-question checklist · see limits zoom in
        </div>
      </div>

      {/* ── Preset selector ── */}
      <div style={{ display: "flex", gap: 8, marginBottom: 14, flexWrap: "wrap", justifyContent: "center" }}>
        {PRESETS.map((p, i) => (
          <button key={p.id} onClick={() => switchPreset(i)} style={{
            background: presetIdx === i ? `${p.color}18` : "rgba(0,0,0,0.3)",
            border: `1px solid ${presetIdx === i ? p.color : "#1a2a1a"}`,
            color: presetIdx === i ? p.color : "#2a4a3a",
            padding: "5px 14px", borderRadius: 4, cursor: "pointer",
            fontSize: 10, fontFamily: "'Courier New',monospace", letterSpacing: 1,
            transition: "all 0.15s",
          }}>
            {p.label}
            {p.sublabel && <span style={{ fontSize: 8, opacity: 0.55, marginLeft: 5 }}>{p.sublabel}</span>}
          </button>
        ))}
      </div>

      {/* ── Exam note banner ── */}
      <div style={{
        width: "100%", maxWidth: 960,
        background: `${preset.color}0c`, border: `1px solid ${preset.color}33`,
        borderRadius: 4, padding: "6px 16px", marginBottom: 12,
        fontSize: 11, color: preset.color, textAlign: "center", letterSpacing: 0.5,
        transition: "all 0.2s",
      }}>
        ⚡ {preset.examNote}
      </div>

      {/* ── Main layout ── */}
      <div style={{
        width: "100%", maxWidth: 960,
        display: "grid", gridTemplateColumns: "1fr 320px", gap: 12,
      }}>

        {/* Left: graphs */}
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>

          {/* Main graph */}
          <div style={{
            background: "rgba(0,0,0,0.35)", border: "1px solid #0e1e14",
            borderRadius: 6, padding: "10px 12px 4px",
          }}>
            <div style={{ fontSize: 9, color: preset.color, letterSpacing: 2, opacity: 0.8, marginBottom: 4 }}>
              f(x) — PIECEWISE FUNCTION
              <span style={{ color: "#00d4ff", marginLeft: 14 }}>←← left limit</span>
              <span style={{ color: "#ff9500", marginLeft: 8 }}>right limit →→</span>
            </div>
            <MainGraph
              preset={preset}
              activeX={activeX}
              setActiveX={setActiveX}
              hoveredX={hoveredX}
              setHoveredX={setHoveredX}
            />
          </div>

          {/* Derivative graph */}
          <div style={{
            background: "rgba(0,0,0,0.35)", border: "1px solid #0e1e14",
            borderRadius: 6, padding: "10px 12px 4px",
          }}>
            <DerivGraph preset={preset} activeX={activeX} />
            <div style={{ fontSize: 8, color: "#1a3a2a", textAlign: "center", marginTop: 2, paddingBottom: 4 }}>
              ✗ marks = where f′ is undefined (corners, jumps, holes)
            </div>
          </div>
        </div>

        {/* Right: checklist + zoom */}
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>

          {/* Checklist */}
          <Checklist preset={preset} activeX={activeX} />

          {/* Limit zoom */}
          {activeX !== null && (
            <LimitZoom preset={preset} activeX={activeX} />
          )}

          {/* Breakpoint buttons */}
          {preset.breakpoints.length > 1 && (
            <div style={{
              background: "rgba(0,0,0,0.25)", border: "1px solid #0e1e14",
              borderRadius: 5, padding: "10px 12px",
            }}>
              <div style={{ fontSize: 9, color: "#1a4a3a", letterSpacing: 2, marginBottom: 8 }}>
                SELECT BREAKPOINT
              </div>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                {preset.breakpoints.map((bp) => (
                  <button key={bp.x} onClick={() => setActiveX(bp.x)} style={{
                    background: activeX === bp.x ? `${preset.color}18` : "rgba(0,0,0,0.3)",
                    border: `1px solid ${activeX === bp.x ? preset.color : "#1a3a2a"}`,
                    color: activeX === bp.x ? preset.color : "#2a5a4a",
                    padding: "5px 16px", borderRadius: 4, cursor: "pointer",
                    fontSize: 11, fontFamily: "'Courier New',monospace",
                    transition: "all 0.15s",
                  }}>
                    x = {bp.x}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Memory anchor */}
          <div style={{
            background: "rgba(0,0,0,0.25)", border: "1px solid #0e1e14",
            borderRadius: 5, padding: "12px 14px",
          }}>
            <div style={{ fontSize: 9, color: "#2a6a4a", letterSpacing: 3, marginBottom: 8 }}>
              MEMORY ANCHOR — IN ORDER
            </div>
            {[
              { n: "①", label: "f(a) defined?", detail: "look for filled dot", c: "#00d4ff" },
              { n: "②", label: "lim exists?",   detail: "left = right?",       c: "#ff9500" },
              { n: "③", label: "continuous?",   detail: "f(a) = lim?",          c: "#00ffaa" },
              { n: "④", label: "differentiable?", detail: "continuous + no corner", c: "#aa66ff" },
            ].map(({ n, label, detail, c }) => (
              <div key={n} style={{
                display: "flex", gap: 10, alignItems: "flex-start",
                marginBottom: 6, fontSize: 11,
              }}>
                <span style={{ color: c, fontWeight: "bold", flexShrink: 0 }}>{n}</span>
                <span style={{ color: "#3a7a6a" }}>
                  <strong style={{ color: c }}>{label}</strong>
                  <span style={{ color: "#1a5a4a", fontSize: 9, marginLeft: 6 }}>— {detail}</span>
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <style>{`
        @keyframes fadeIn { from { opacity:0; transform:translateY(4px); } to { opacity:1; transform:translateY(0); } }
        button:hover { opacity: 0.82; }
      `}</style>
    </div>
  );
}