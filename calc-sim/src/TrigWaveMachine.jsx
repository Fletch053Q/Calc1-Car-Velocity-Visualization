import { useState, useRef, useEffect, useCallback } from "react";

// ─── Math engine ──────────────────────────────────────────────────────────────
const PI = Math.PI;
const TAU = 2 * PI;

// Preset trig functions with their 4 derivative layers
const PRESETS = [
  {
    id: "sec_tan",
    label: "sec(x) − tan(x)",
    sublabel: "EXAM PROBLEM 1",
    color: "#00ffaa",
    layers: [
      { expr: "f(x) = sec(x) − tan(x)",   fn: (x) => 1/Math.cos(x) - Math.tan(x),            color: "#00ffaa" },
      { expr: "f′(x) = sec(x)tan(x) − sec²(x)", fn: (x) => (1/Math.cos(x))*Math.tan(x) - 1/Math.cos(x)**2, color: "#00ccff" },
      { expr: "f″(x) = (see below)",        fn: (x) => {
          const s = 1/Math.cos(x), t = Math.tan(x);
          // d/dx[sec·tan − sec²] = sec·sec² + tan·sec·tan − 2sec·sec·tan = sec³ + sec·tan² − 2sec²·tan
          return s*s*s + s*t*t - 2*s*s*t;
        }, color: "#aa66ff" },
      { expr: "f‴(x) = ...",               fn: (x) => {
          // numerical derivative of f''
          const h = 1e-5;
          const d = (xx) => {
            const s = 1/Math.cos(xx), t = Math.tan(xx);
            return s*s*s + s*t*t - 2*s*s*t;
          };
          return (d(x+h) - d(x-h))/(2*h);
        }, color: "#ff9500" },
    ],
    xRange: [-1.2, 1.2],
    yClamp: 6,
    examNote: "f′(x) = sec(x)tan(x) − sec²(x)",
  },
  {
    id: "sin3x_cosx",
    label: "sin(3x)cos(x)",
    sublabel: "EXAM PROBLEM 2",
    color: "#ff9500",
    layers: [
      { expr: "f(x) = sin(3x)cos(x)",       fn: (x) => Math.sin(3*x)*Math.cos(x),            color: "#ff9500" },
      { expr: "f′(x) = 3cos(3x)cos(x) − sin(3x)sin(x)", fn: (x) => 3*Math.cos(3*x)*Math.cos(x) - Math.sin(3*x)*Math.sin(x), color: "#00ccff" },
      { expr: "f″(x) = −10sin(3x)cos(x)−6cos(3x)sin(x)", fn: (x) => -10*Math.sin(3*x)*Math.cos(x) - 6*Math.cos(3*x)*Math.sin(x), color: "#aa66ff" },
      { expr: "f‴(x)",                       fn: (x) => -30*Math.cos(3*x)*Math.cos(x) + 26*Math.sin(3*x)*Math.sin(x), color: "#ff4488" },
    ],
    xRange: [-PI, PI],
    yClamp: 4,
    examNote: "Product rule: g′ = 3cos(3x)cos(x) − sin(3x)sin(x)",
  },
  {
    id: "sinx",
    label: "sin(x)",
    sublabel: "THE CLASSIC CYCLE",
    color: "#00d4ff",
    layers: [
      { expr: "f(x)  = sin(x)",    fn: (x) => Math.sin(x),   color: "#00d4ff" },
      { expr: "f′(x) = cos(x)",    fn: (x) => Math.cos(x),   color: "#00ffaa" },
      { expr: "f″(x) = −sin(x)",   fn: (x) => -Math.sin(x),  color: "#aa66ff" },
      { expr: "f‴(x) = −cos(x)",   fn: (x) => -Math.cos(x),  color: "#ff9500" },
    ],
    xRange: [-TAU, TAU],
    yClamp: 1.5,
    examNote: "Cycle repeats every 4 derivatives: sin→cos→−sin→−cos→sin",
  },
  {
    id: "cosx",
    label: "cos(x)",
    sublabel: "OFFSET CYCLE",
    color: "#aa66ff",
    layers: [
      { expr: "f(x)  = cos(x)",    fn: (x) => Math.cos(x),   color: "#aa66ff" },
      { expr: "f′(x) = −sin(x)",   fn: (x) => -Math.sin(x),  color: "#ff4488" },
      { expr: "f″(x) = −cos(x)",   fn: (x) => -Math.cos(x),  color: "#00d4ff" },
      { expr: "f‴(x) = sin(x)",    fn: (x) => Math.sin(x),   color: "#00ffaa" },
    ],
    xRange: [-TAU, TAU],
    yClamp: 1.5,
    examNote: "cos → −sin → −cos → sin → cos (same 4-step loop, starts 90° ahead)",
  },
];

// Derivative cycle ring data
const CYCLE_NODES = [
  { label: "sin(x)",  color: "#00d4ff", angle: -90 },
  { label: "cos(x)",  color: "#00ffaa", angle: 0   },
  { label: "−sin(x)", color: "#aa66ff", angle: 90  },
  { label: "−cos(x)", color: "#ff9500", angle: 180 },
];

// ─── Graph config ─────────────────────────────────────────────────────────────
const GW = 620, ROW_H = 110;
const PAD = { l: 14, r: 14, t: 14, b: 14 };
const IW = GW - PAD.l - PAD.r;

function buildPath(fn, xMin, xMax, yMin, yMax, steps = 500) {
  const toX = (x) => PAD.l + ((x - xMin) / (xMax - xMin)) * IW;
  const toY = (y) => {
    const clamped = Math.max(yMin, Math.min(yMax, y));
    return PAD.t + (ROW_H - PAD.t - PAD.b) - ((clamped - yMin) / (yMax - yMin)) * (ROW_H - PAD.t - PAD.b);
  };
  let d = "", prev = true;
  for (let i = 0; i <= steps; i++) {
    const x = xMin + (i / steps) * (xMax - xMin);
    const y = fn(x);
    if (!isFinite(y) || Math.abs(y) > 50) { prev = false; continue; }
    const px = toX(x), py = toY(y);
    d += prev === false ? `M ${px.toFixed(1)},${py.toFixed(1)}` : ` L ${px.toFixed(1)},${py.toFixed(1)}`;
    prev = true;
  }
  return { d, toX, toY };
}

// ─── Single wave row ──────────────────────────────────────────────────────────
function WaveRow({ layer, xMin, xMax, yClamp, scrubX, active, isZero, idx }) {
  const yMin = -yClamp, yMax = yClamp;
  const { d, toX, toY } = buildPath(layer.fn, xMin, xMax, yMin, yMax);
  const cx = toX(scrubX);
  const rawY = layer.fn(scrubX);
  const cy = isFinite(rawY) ? toY(Math.max(yMin, Math.min(yMax, rawY))) : null;
  const zeroY = toY(0);

  return (
    <div style={{
      background: active ? `${layer.color}0a` : "rgba(0,0,0,0.25)",
      border: `1px solid ${active ? layer.color + "44" : "#0d1e26"}`,
      borderRadius: 5,
      padding: "0",
      overflow: "hidden",
      position: "relative",
      opacity: isZero ? 0.35 : 1,
      transition: "all 0.2s",
    }}>
      {/* Label */}
      <div style={{
        position: "absolute", top: 6, left: 10, zIndex: 2,
        fontSize: 10, color: layer.color, fontFamily: "'Courier New',monospace",
        letterSpacing: 1, opacity: 0.9,
        textShadow: `0 0 8px ${layer.color}66`,
      }}>
        {layer.expr}
      </div>
      {/* Value readout */}
      {cy && (
        <div style={{
          position: "absolute", top: 6, right: 10, zIndex: 2,
          fontSize: 11, color: layer.color, fontFamily: "'Courier New',monospace",
          fontWeight: "bold",
        }}>
          {isFinite(rawY) ? rawY.toFixed(4) : "undef"}
        </div>
      )}

      <svg width="100%" viewBox={`0 0 ${GW} ${ROW_H}`} style={{ display: "block" }}>
        {/* Zero line */}
        <line x1={PAD.l} y1={zeroY} x2={PAD.l + IW} y2={zeroY}
          stroke="#0e2530" strokeWidth="1.5" />
        {/* Y clamp markers */}
        <text x={PAD.l - 2} y={toY(yClamp) + 3} textAnchor="end"
          fill="#1a3a4a" fontSize="8" fontFamily="'Courier New',monospace">{yClamp}</text>
        <text x={PAD.l - 2} y={toY(-yClamp) + 3} textAnchor="end"
          fill="#1a3a4a" fontSize="8" fontFamily="'Courier New',monospace">{-yClamp}</text>
        <text x={PAD.l - 2} y={zeroY + 3} textAnchor="end"
          fill="#1a3a4a" fontSize="8" fontFamily="'Courier New',monospace">0</text>

        {/* Curve */}
        <path d={d} fill="none" stroke={layer.color} strokeWidth={active ? 2.5 : 1.8}
          style={{ filter: active ? `drop-shadow(0 0 4px ${layer.color}66)` : "none" }} />

        {/* Scrubber vertical line */}
        <line x1={cx} y1={PAD.t} x2={cx} y2={ROW_H - PAD.b}
          stroke={layer.color} strokeWidth="1" opacity="0.25" />

        {/* Horizontal line to y-axis from point */}
        {cy && (
          <line x1={PAD.l} y1={cy} x2={cx} y2={cy}
            stroke={layer.color} strokeWidth="1" strokeDasharray="3,3" opacity="0.3" />
        )}

        {/* Active point */}
        {cy && (
          <>
            <circle cx={cx} cy={cy} r="5" fill={layer.color} stroke="#060d10" strokeWidth="2"
              style={{ filter: `drop-shadow(0 0 6px ${layer.color}99)` }} />
            <circle cx={cx} cy={cy} r="9" fill="none" stroke={layer.color} strokeWidth="1" opacity="0.3" />
          </>
        )}
      </svg>
    </div>
  );
}

// ─── Derivative cycle ring ────────────────────────────────────────────────────
function CycleRing({ activeIdx, onStep }) {
  const R = 60, CX = 100, CY = 100;
  const toPos = (angle) => {
    const rad = (angle * PI) / 180;
    return { x: CX + R * Math.cos(rad), y: CY + R * Math.sin(rad) };
  };

  return (
    <div style={{
      background: "rgba(0,0,0,0.3)", border: "1px solid #0d1e26",
      borderRadius: 6, padding: "10px",
      display: "flex", flexDirection: "column", alignItems: "center", gap: 8,
    }}>
      <div style={{ fontSize: 9, color: "#2a5a6a", letterSpacing: 3 }}>DERIVATIVE CYCLE</div>
      <svg width="200" height="200" viewBox="0 0 200 200">
        {/* Ring */}
        <circle cx={CX} cy={CY} r={R} fill="none" stroke="#0d2030" strokeWidth="1.5" />

        {/* Arrows between nodes */}
        {CYCLE_NODES.map((node, i) => {
          const next = CYCLE_NODES[(i + 1) % 4];
          const p1 = toPos(node.angle);
          const p2 = toPos(next.angle);
          const mx = (p1.x + p2.x) / 2 + (p2.y - p1.y) * 0.15;
          const my = (p1.y + p2.y) / 2 - (p2.x - p1.x) * 0.15;
          const isActive = i === activeIdx;
          return (
            <g key={i}>
              <path
                d={`M ${p1.x.toFixed(1)},${p1.y.toFixed(1)} Q ${mx.toFixed(1)},${my.toFixed(1)} ${p2.x.toFixed(1)},${p2.y.toFixed(1)}`}
                fill="none"
                stroke={isActive ? node.color : "#1a3a4a"}
                strokeWidth={isActive ? 2 : 1}
                opacity={isActive ? 1 : 0.4}
                markerEnd={`url(#arr${i})`}
              />
              <defs>
                <marker id={`arr${i}`} markerWidth="6" markerHeight="6" refX="3" refY="3" orient="auto">
                  <path d="M0,0 L6,3 L0,6 Z" fill={isActive ? node.color : "#1a3a4a"} />
                </marker>
              </defs>
              <text
                x={mx} y={my - 4}
                textAnchor="middle" fill={isActive ? "#ff9500" : "#1a4a5a"}
                fontSize="8" fontFamily="'Courier New',monospace"
              >
                d/dx
              </text>
            </g>
          );
        })}

        {/* Nodes */}
        {CYCLE_NODES.map((node, i) => {
          const { x, y } = toPos(node.angle);
          const isActive = i === activeIdx;
          return (
            <g key={i} onClick={() => onStep(i)} style={{ cursor: "pointer" }}>
              <circle cx={x} cy={y} r="22" fill={isActive ? `${node.color}22` : "#060d10"}
                stroke={node.color} strokeWidth={isActive ? 2 : 1} opacity={isActive ? 1 : 0.45} />
              <text x={x} y={y + 3} textAnchor="middle" dominantBaseline="middle"
                fill={isActive ? node.color : node.color + "77"}
                fontSize={node.label.length > 5 ? "8" : "9"}
                fontFamily="'Courier New',monospace" fontWeight={isActive ? "bold" : "normal"}>
                {node.label}
              </text>
            </g>
          );
        })}

        {/* Center label */}
        <text x={CX} y={CY + 3} textAnchor="middle" dominantBaseline="middle"
          fill="#1a4a5a" fontSize="9" fontFamily="'Courier New',monospace">
          ×4 = back
        </text>
      </svg>
      <div style={{ fontSize: 9, color: "#1a4a5a", textAlign: "center", lineHeight: 1.6 }}>
        click a node to step<br/>the cycle
      </div>
    </div>
  );
}

// ─── Main App ─────────────────────────────────────────────────────────────────
export default function TrigWaveMachine() {
  const [presetIdx, setPresetIdx] = useState(0);
  const [scrubX, setScrubX] = useState(0);
  const [activeLayers, setActiveLayers] = useState([true, true, true, true]);
  const [cycleIdx, setCycleIdx] = useState(0);
  const [animating, setAnimating] = useState(false);
  const [scrollOffset, setScrollOffset] = useState(0);

  const keys = useRef({});
  const raf = useRef();
  const last = useRef();

  const preset = PRESETS[presetIdx];
  const [xMin, xMax] = preset.xRange;

  // Keyboard scrub
  useEffect(() => {
    const step = (xMax - xMin) / 180;
    const onKey = (e) => {
      if (e.key === "ArrowRight") setScrubX((x) => Math.min(xMax - 0.01, x + step * (e.shiftKey ? 6 : 1)));
      if (e.key === "ArrowLeft")  setScrubX((x) => Math.max(xMin + 0.01, x - step * (e.shiftKey ? 6 : 1)));
      if (["ArrowLeft","ArrowRight"].includes(e.key)) e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [xMin, xMax]);

  // Auto-animate toggle
  useEffect(() => {
    if (!animating) { if (raf.current) cancelAnimationFrame(raf.current); return; }
    const loop = (ts) => {
      if (last.current == null) last.current = ts;
      const dt = (ts - last.current) / 1000;
      last.current = ts;
      setScrubX((x) => {
        const next = x + dt * (xMax - xMin) * 0.18;
        return next > xMax - 0.01 ? xMin + 0.01 : next;
      });
      raf.current = requestAnimationFrame(loop);
    };
    raf.current = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(raf.current); last.current = null; };
  }, [animating, xMin, xMax]);

  const switchPreset = (i) => {
    setPresetIdx(i);
    setScrubX(PRESETS[i].xRange[0] + (PRESETS[i].xRange[1] - PRESETS[i].xRange[0]) * 0.3);
    setActiveLayers([true, true, true, true]);
  };

  const toggleLayer = (i) => setActiveLayers((a) => a.map((v, idx) => idx === i ? !v : v));

  const snapToZero = () => {
    // Find nearest zero of f(x) near current scrubX
    const fn = preset.layers[0].fn;
    let best = scrubX, bestV = Math.abs(fn(scrubX));
    for (let i = 0; i <= 200; i++) {
      const x = xMin + (i / 200) * (xMax - xMin);
      const v = Math.abs(fn(x));
      if (v < bestV) { bestV = v; best = x; }
    }
    setScrubX(best);
  };

  const snapToPeak = () => {
    const fn = preset.layers[0].fn;
    let best = scrubX, bestV = Math.abs(fn(scrubX));
    for (let i = 0; i <= 200; i++) {
      const x = xMin + (i / 200) * (xMax - xMin);
      const v = Math.abs(fn(x));
      if (v > bestV) { bestV = v; best = x; }
    }
    setScrubX(best);
  };

  // Current values
  const vals = preset.layers.map((l) => {
    const v = l.fn(scrubX);
    return isFinite(v) ? v : null;
  });

  // X-axis tick labels
  const xRange = xMax - xMin;
  const xTick = (x) => {
    const inPi = x / PI;
    if (Math.abs(inPi - Math.round(inPi)) < 0.01) {
      const n = Math.round(inPi);
      if (n === 0) return "0";
      if (n === 1) return "π";
      if (n === -1) return "−π";
      return `${n}π`;
    }
    return x.toFixed(2);
  };

  const xTickPositions = [];
  for (let x = Math.ceil(xMin / PI) * PI; x <= xMax + 0.01; x += PI) {
    xTickPositions.push(x);
  }

  return (
    <div style={{
      minHeight: "100vh",
      background: "#060d10",
      backgroundImage:
        "radial-gradient(ellipse 60% 35% at 50% 0%, rgba(0,255,170,0.04), transparent)," +
        "linear-gradient(rgba(0,255,136,0.015) 1px, transparent 1px)," +
        "linear-gradient(90deg, rgba(0,255,136,0.015) 1px, transparent 1px)",
      backgroundSize: "auto, 44px 44px, 44px 44px",
      fontFamily: "'Courier New', monospace",
      color: "#b8d8e0",
      padding: "18px 20px 36px",
      display: "flex",
      flexDirection: "column",
      alignItems: "center",
    }}>

      {/* ── Header ── */}
      <div style={{ textAlign: "center", marginBottom: 16 }}>
        <div style={{ fontSize: 9, color: "#1a4a3a", letterSpacing: 4, marginBottom: 5 }}>
          CALC 1 · SIM 03 OF 09 · TRIG DERIVATIVES
        </div>
        <div style={{
          fontSize: 22, fontWeight: "bold", color: preset.color,
          letterSpacing: 2, textShadow: `0 0 24px ${preset.color}55`,
          transition: "color 0.3s",
        }}>
          TRIG DERIVATIVE WAVE MACHINE
        </div>
        <div style={{ fontSize: 10, color: "#1a4a3a", marginTop: 5 }}>
          scrub through x · watch all 4 derivative layers react in real time
        </div>
      </div>

      {/* ── Preset selector ── */}
      <div style={{ display: "flex", gap: 8, marginBottom: 14, flexWrap: "wrap", justifyContent: "center" }}>
        {PRESETS.map((p, i) => (
          <button key={p.id} onClick={() => switchPreset(i)} style={{
            background: presetIdx === i ? `${p.color}18` : "rgba(0,0,0,0.3)",
            border: `1px solid ${presetIdx === i ? p.color : "#0d1e26"}`,
            color: presetIdx === i ? p.color : "#2a5a4a",
            padding: "5px 14px", borderRadius: 4, cursor: "pointer",
            fontSize: 10, fontFamily: "'Courier New',monospace", letterSpacing: 1,
            transition: "all 0.15s",
          }}>
            {p.label}
            {p.sublabel && <span style={{ fontSize: 8, opacity: 0.6, marginLeft: 5 }}>{p.sublabel}</span>}
          </button>
        ))}
      </div>

      <div style={{ width: "100%", maxWidth: 960, display: "flex", gap: 12 }}>

        {/* ── Left column: waves ── */}
        <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: 6 }}>

          {/* HUD */}
          <div style={{
            display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: 6, marginBottom: 4,
          }}>
            {preset.layers.map((l, i) => (
              <div key={i} style={{
                background: activeLayers[i] ? `${l.color}0e` : "rgba(0,0,0,0.2)",
                border: `1px solid ${activeLayers[i] ? l.color + "33" : "#0d1e26"}`,
                borderRadius: 4, padding: "6px 10px",
                cursor: "pointer", transition: "all 0.15s",
                opacity: activeLayers[i] ? 1 : 0.4,
              }} onClick={() => toggleLayer(i)}>
                <div style={{ fontSize: 8, color: "#1a4a5a", letterSpacing: 1, marginBottom: 2 }}>
                  {["f","f′","f″","f‴"][i]}(x)
                </div>
                <div style={{
                  fontSize: 16, color: l.color, fontWeight: "bold",
                  lineHeight: 1,
                }}>
                  {vals[i] !== null ? vals[i].toFixed(3) : "—"}
                </div>
              </div>
            ))}
          </div>

          {/* X position display */}
          <div style={{
            background: "rgba(0,0,0,0.3)", border: "1px solid #0d1e26",
            borderRadius: 4, padding: "6px 12px",
            display: "flex", justifyContent: "space-between", alignItems: "center",
          }}>
            <span style={{ fontSize: 9, color: "#1a5a4a", letterSpacing: 2 }}>SCRUBBER x</span>
            <span style={{ fontSize: 14, color: preset.color, fontWeight: "bold" }}>
              {scrubX.toFixed(4)} rad
              <span style={{ fontSize: 10, color: "#1a5a4a", marginLeft: 8 }}>
                ({(scrubX / PI).toFixed(3)}π)
              </span>
            </span>
            <div style={{ display: "flex", gap: 6 }}>
              <button onClick={snapToZero} style={{
                background: "rgba(0,0,0,0.3)", border: "1px solid #1a4a3a",
                color: "#2a8a6a", padding: "3px 8px", borderRadius: 3,
                cursor: "pointer", fontSize: 9, fontFamily: "'Courier New',monospace",
              }}>SNAP ZERO</button>
              <button onClick={snapToPeak} style={{
                background: "rgba(0,0,0,0.3)", border: "1px solid #1a4a3a",
                color: "#2a8a6a", padding: "3px 8px", borderRadius: 3,
                cursor: "pointer", fontSize: 9, fontFamily: "'Courier New',monospace",
              }}>SNAP PEAK</button>
            </div>
          </div>

          {/* Wave rows */}
          {preset.layers.map((layer, i) => (
            <WaveRow
              key={i}
              layer={layer}
              xMin={xMin}
              xMax={xMax}
              yClamp={preset.yClamp}
              scrubX={scrubX}
              active={activeLayers[i]}
              isZero={!activeLayers[i]}
              idx={i}
            />
          ))}

          {/* Shared x-axis tick bar */}
          <svg width="100%" viewBox={`0 0 ${GW} 20`} style={{ display: "block", marginTop: -4 }}>
            {xTickPositions.map((x) => {
              const px = PAD.l + ((x - xMin) / (xMax - xMin)) * IW;
              return (
                <g key={x}>
                  <line x1={px} y1={0} x2={px} y2={6} stroke="#1a4a4a" strokeWidth="1" />
                  <text x={px} y={17} textAnchor="middle"
                    fill="#1a5a4a" fontSize="9" fontFamily="'Courier New',monospace">
                    {xTick(x)}
                  </text>
                </g>
              );
            })}
            {/* Scrubber tick */}
            <line
              x1={PAD.l + ((scrubX - xMin) / (xMax - xMin)) * IW}
              y1={0}
              x2={PAD.l + ((scrubX - xMin) / (xMax - xMin)) * IW}
              y2={6}
              stroke={preset.color} strokeWidth="2"
            />
          </svg>

          {/* Controls */}
          <div style={{
            background: "rgba(0,0,0,0.3)", border: "1px solid #0d1e26",
            borderRadius: 5, padding: "10px 14px",
            display: "flex", justifyContent: "space-between", alignItems: "center",
            flexWrap: "wrap", gap: 8,
          }}>
            <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
              {[
                ["← →", "scrub"],
                ["shift+←→", "5× fast"],
              ].map(([k, l]) => (
                <div key={k} style={{ display: "flex", alignItems: "center", gap: 6 }}>
                  <div style={{ background: "#0d1a20", border: "1px solid #1a4a4a", borderRadius: 3, padding: "2px 7px", fontSize: 10, color: preset.color }}>{k}</div>
                  <span style={{ fontSize: 9, color: "#1a4a5a" }}>{l}</span>
                </div>
              ))}
            </div>
            <button
              onClick={() => setAnimating((a) => !a)}
              style={{
                background: animating ? `${preset.color}22` : "rgba(0,0,0,0.3)",
                border: `1px solid ${animating ? preset.color : "#1a4a3a"}`,
                color: animating ? preset.color : "#2a7a5a",
                padding: "5px 16px", borderRadius: 4, cursor: "pointer",
                fontSize: 10, fontFamily: "'Courier New',monospace", letterSpacing: 1,
                transition: "all 0.15s",
              }}
            >
              {animating ? "■ STOP ANIMATION" : "▶ AUTO-ANIMATE"}
            </button>
          </div>
        </div>

        {/* ── Right column: cycle ring + key insights ── */}
        <div style={{ width: 220, display: "flex", flexDirection: "column", gap: 10, flexShrink: 0 }}>

          <CycleRing activeIdx={cycleIdx} onStep={(i) => setCycleIdx(i)} />

          {/* Key insight cards */}
          <div style={{
            background: "rgba(0,0,0,0.3)", border: "1px solid #0d1e26",
            borderRadius: 5, padding: "12px 14px", fontSize: 10, lineHeight: 1.8,
          }}>
            <div style={{ color: preset.color, fontSize: 9, letterSpacing: 3, marginBottom: 8 }}>MEMORY ANCHOR</div>
            <div style={{ color: "#1a5a4a", marginBottom: 6 }}>
              <span style={{ color: "#00d4ff" }}>sin</span> →
              <span style={{ color: "#00ffaa" }}> cos</span> →
              <span style={{ color: "#aa66ff" }}> −sin</span> →
              <span style={{ color: "#ff9500" }}> −cos</span> →
              <span style={{ color: "#00d4ff" }}> sin</span>
            </div>
            <div style={{ color: "#1a5a4a", fontSize: 9 }}>
              Co-functions always go <span style={{ color: "#ff4488" }}>NEGATIVE</span>.<br/>
              sin peak → cos = 0<br/>
              cos peak → sin = 0<br/>
              They're 90° (π/2) apart.
            </div>
          </div>

          {/* Exam note */}
          <div style={{
            background: `${preset.color}0a`,
            border: `1px solid ${preset.color}33`,
            borderRadius: 5, padding: "12px 14px", fontSize: 10, lineHeight: 1.7,
          }}>
            <div style={{ color: preset.color, fontSize: 9, letterSpacing: 3, marginBottom: 6 }}>EXAM NOTE</div>
            <div style={{ color: "#2a7a5a" }}>{preset.examNote}</div>
          </div>

          {/* Phase insight */}
          <div style={{
            background: "rgba(0,0,0,0.25)", border: "1px solid #0d1e26",
            borderRadius: 5, padding: "12px 14px", fontSize: 9, lineHeight: 1.7, color: "#1a5a4a",
          }}>
            <div style={{ color: "#2a7a6a", fontSize: 9, letterSpacing: 2, marginBottom: 6 }}>PHASE INSIGHT</div>
            When <span style={{ color: "#00d4ff" }}>f(x)</span> is at a <strong style={{ color: "#00d4ff" }}>peak or valley</strong>,<br/>
            <span style={{ color: "#00ffaa" }}>f′(x) = 0</span> — the tangent is flat.<br/><br/>
            When <span style={{ color: "#00d4ff" }}>f(x)</span> crosses zero,<br/>
            <span style={{ color: "#00ffaa" }}>|f′(x)|</span> is at its <strong style={{ color: "#00ffaa" }}>maximum</strong>.<br/><br/>
            Snap to peak ↑ to see this live.
          </div>

          {/* 101st derivative fun fact for sin(x) */}
          {presetIdx === 2 && (
            <div style={{
              background: "rgba(0,212,255,0.06)", border: "1px solid #00d4ff33",
              borderRadius: 5, padding: "12px 14px", fontSize: 9, lineHeight: 1.7,
            }}>
              <div style={{ color: "#00d4ff", fontSize: 9, letterSpacing: 2, marginBottom: 4 }}>101ST DERIVATIVE TRICK</div>
              <div style={{ color: "#1a5a6a" }}>
                101 ÷ 4 = 25 remainder <strong style={{ color: "#00ffaa" }}>1</strong><br/>
                Remainder 1 → same as f′<br/>
                d¹⁰¹/dx¹⁰¹ [sin x] = <strong style={{ color: "#00ffaa" }}>cos(x)</strong>
              </div>
            </div>
          )}
        </div>
      </div>

      <style>{`
        button:hover { opacity: 0.82; }
      `}</style>
    </div>
  );
}