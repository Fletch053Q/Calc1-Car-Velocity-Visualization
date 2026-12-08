import { useState, useEffect, useRef } from "react";

// ─── Predefined composed functions ───────────────────────────────────────────
const PRESETS = [
  {
    id: "cos_x2",
    label: "cos(x² + 1)",
    sublabel: "EXAM PROBLEM 1",
    color: "#ffdd00",
    layers: [
      {
        name: "OUTER",
        wrap: (inner) => `cos(${inner})`,
        fnLabel: "cos( u )",
        derivLabel: "−sin( u )",
        color: "#ffdd00",
        hint: "outer is cos( ) — derivative is −sin( )",
      },
      {
        name: "INNER",
        wrap: (inner) => `${inner}`,
        fnLabel: "u = x² + 1",
        derivLabel: "2x",
        color: "#00d4ff",
        hint: "inner is x²+1 — derivative is 2x",
      },
    ],
    fullExpr: "cos(x² + 1)",
    derivSteps: [
      { label: "Identify layers", expr: "f(x) = cos( x²+1 )", note: "outer = cos( ), inner = x²+1" },
      { label: "Differentiate outer", expr: "−sin( x²+1 ) · [ ]", note: "cos′ = −sin, keep inner intact" },
      { label: "Differentiate inner", expr: "−sin( x²+1 ) · 2x", note: "d/dx[x²+1] = 2x" },
    ],
    answer: "f′(x) = −2x·sin(x² + 1)",
    answerFn: (x) => -2 * x * Math.sin(x * x + 1),
    fn: (x) => Math.cos(x * x + 1),
    examNote: "f′(x) = −sin(x²+1) · 2x = −2x sin(x²+1)",
  },
  {
    id: "e_sin_sqrt",
    label: "e^(sin(√x))",
    sublabel: "EXAM PROBLEM 2",
    color: "#00ffaa",
    layers: [
      {
        name: "OUTER",
        wrap: (inner) => `e^(${inner})`,
        fnLabel: "e^( u )",
        derivLabel: "e^( u )",
        color: "#00ffaa",
        hint: "outer is e^( ) — derivative is itself e^( u )",
      },
      {
        name: "MIDDLE",
        wrap: (inner) => `sin(${inner})`,
        fnLabel: "sin( u )",
        derivLabel: "cos( u )",
        color: "#ff9500",
        hint: "middle is sin( ) — derivative is cos( )",
      },
      {
        name: "INNER",
        wrap: (inner) => `${inner}`,
        fnLabel: "u = √x",
        derivLabel: "1/(2√x)",
        color: "#aa66ff",
        hint: "inner is √x = x^(1/2) — derivative is 1/(2√x)",
      },
    ],
    fullExpr: "e^(sin(√x))",
    derivSteps: [
      { label: "Identify 3 layers", expr: "g(x) = e^( sin( √x ) )", note: "outer=e^(), mid=sin(), inner=√x" },
      { label: "Outer derivative", expr: "e^(sin(√x)) · [ ]", note: "e^u → e^u — stays the same" },
      { label: "Middle derivative", expr: "e^(sin(√x)) · cos(√x) · [ ]", note: "sin(u) → cos(u)" },
      { label: "Inner derivative", expr: "e^(sin(√x)) · cos(√x) · 1/(2√x)", note: "√x → 1/(2√x)" },
    ],
    answer: "g′(x) = e^(sin(√x)) · cos(√x) / (2√x)",
    answerFn: (x) => x > 0 ? Math.exp(Math.sin(Math.sqrt(x))) * Math.cos(Math.sqrt(x)) / (2 * Math.sqrt(x)) : NaN,
    fn: (x) => x > 0 ? Math.exp(Math.sin(Math.sqrt(x))) : NaN,
    examNote: "Multiply all 3 layer derivatives together",
  },
  {
    id: "sqrt_x2",
    label: "√(x² + 1)",
    sublabel: "POWER CHAIN",
    color: "#00d4ff",
    layers: [
      {
        name: "OUTER",
        wrap: (inner) => `√(${inner})`,
        fnLabel: "u^(1/2)",
        derivLabel: "(1/2)u^(−1/2)",
        color: "#00d4ff",
        hint: "outer is √( ) = u^(1/2) — power rule gives (1/2)u^(−1/2)",
      },
      {
        name: "INNER",
        wrap: (inner) => `${inner}`,
        fnLabel: "u = x² + 1",
        derivLabel: "2x",
        color: "#ff4488",
        hint: "inner is x²+1 — derivative is 2x",
      },
    ],
    fullExpr: "√(x² + 1)",
    derivSteps: [
      { label: "Identify layers", expr: "h(x) = (x²+1)^(1/2)", note: "outer = u^(1/2), inner = x²+1" },
      { label: "Power rule on outer", expr: "(1/2)(x²+1)^(−1/2) · [ ]", note: "bring down 1/2, reduce power" },
      { label: "Inner derivative", expr: "(1/2)(x²+1)^(−1/2) · 2x", note: "d/dx[x²+1] = 2x" },
      { label: "Simplify", expr: "x / √(x²+1)", note: "2x · (1/2) cancel partially" },
    ],
    answer: "h′(x) = x / √(x² + 1)",
    answerFn: (x) => x / Math.sqrt(x * x + 1),
    fn: (x) => Math.sqrt(x * x + 1),
    examNote: "Power chain: d/dx[u^n] = n·u^(n−1)·u′",
  },
  {
    id: "sin_cos_x2",
    label: "sin(cos(x²))",
    sublabel: "TRIPLE CHAIN",
    color: "#ff4488",
    layers: [
      {
        name: "OUTER",
        wrap: (inner) => `sin(${inner})`,
        fnLabel: "sin( u )",
        derivLabel: "cos( u )",
        color: "#ff4488",
        hint: "outer is sin( ) — derivative is cos( )",
      },
      {
        name: "MIDDLE",
        wrap: (inner) => `cos(${inner})`,
        fnLabel: "cos( u )",
        derivLabel: "−sin( u )",
        color: "#ff9500",
        hint: "middle is cos( ) — derivative is −sin( )",
      },
      {
        name: "INNER",
        wrap: (inner) => `${inner}`,
        fnLabel: "u = x²",
        derivLabel: "2x",
        color: "#00ffaa",
        hint: "inner is x² — derivative is 2x",
      },
    ],
    fullExpr: "sin(cos(x²))",
    derivSteps: [
      { label: "Identify 3 layers", expr: "f(x) = sin( cos( x² ) )", note: "outer=sin(), mid=cos(), inner=x²" },
      { label: "Outer derivative", expr: "cos(cos(x²)) · [ ]", note: "sin(u) → cos(u)" },
      { label: "Middle derivative", expr: "cos(cos(x²)) · (−sin(x²)) · [ ]", note: "cos(u) → −sin(u)" },
      { label: "Inner derivative", expr: "cos(cos(x²)) · (−sin(x²)) · 2x", note: "x² → 2x" },
    ],
    answer: "f′(x) = −2x·sin(x²)·cos(cos(x²))",
    answerFn: (x) => -2 * x * Math.sin(x * x) * Math.cos(Math.cos(x * x)),
    fn: (x) => Math.sin(Math.cos(x * x)),
    examNote: "Triple chain: multiply outer′ × middle′ × inner′",
  },
];

// ─── Graph config ─────────────────────────────────────────────────────────────
const GW = 340, GH = 160;
const PAD = { l: 38, r: 12, t: 12, b: 28 };
const IW = GW - PAD.l - PAD.r;
const IH = GH - PAD.t - PAD.b;

function buildPath(fn, xMin, xMax, yMin, yMax) {
  const toX = (x) => PAD.l + ((x - xMin) / (xMax - xMin)) * IW;
  const toY = (y) => PAD.t + IH - ((Math.max(yMin, Math.min(yMax, y)) - yMin) / (yMax - yMin)) * IH;
  let d = "", prev = false;
  for (let i = 0; i <= 500; i++) {
    const x = xMin + (i / 500) * (xMax - xMin);
    const y = fn(x);
    if (!isFinite(y)) { prev = false; continue; }
    const px = toX(x).toFixed(1), py = toY(y).toFixed(1);
    d += prev ? ` L ${px},${py}` : `M ${px},${py}`;
    prev = true;
  }
  return { d, toX, toY };
}

function MiniGraph({ fn, dfn, color, xMin = -2.5, xMax = 2.5, label }) {
  const ys = [], dys = [];
  for (let i = 0; i <= 80; i++) {
    const x = xMin + (i / 80) * (xMax - xMin);
    const y = fn(x); if (isFinite(y)) ys.push(y);
    const dy = dfn(x); if (isFinite(dy)) dys.push(dy);
  }
  const yMin = Math.min(...ys) - 0.3, yMax = Math.max(...ys) + 0.3;
  const dyMin = Math.min(...dys) - 0.3, dyMax = Math.max(...dys) + 0.3;
  const { d: fPath, toX, toY } = buildPath(fn, xMin, xMax, yMin, yMax);
  const { d: dfPath, toX: dtX, toY: dtY } = buildPath(dfn, xMin, xMax, dyMin, dyMax);
  const oy = toY(0), ox = toX(0);
  const doy = dtY(0);

  return (
    <div style={{ display: "flex", gap: 6 }}>
      {/* f(x) */}
      <div style={{ flex: 1 }}>
        <div style={{ fontSize: 8, color, letterSpacing: 1, marginBottom: 2, opacity: 0.7 }}>f(x)</div>
        <svg width="100%" viewBox={`0 0 ${GW} ${GH}`} style={{ display: "block" }}>
          <line x1={PAD.l} y1={oy} x2={PAD.l + IW} y2={oy} stroke="#0e2530" strokeWidth="1.5" />
          <line x1={ox} y1={PAD.t} x2={ox} y2={PAD.t + IH} stroke="#0e2530" strokeWidth="1.5" />
          <path d={fPath} fill="none" stroke={color} strokeWidth="2.5"
            style={{ filter: `drop-shadow(0 0 4px ${color}55)` }} />
          {[-2, -1, 0, 1, 2].map((t) => (
            <text key={t} x={toX(t)} y={PAD.t + IH + 14} textAnchor="middle"
              fill="#1a4050" fontSize="8" fontFamily="'Courier New',monospace">{t}</text>
          ))}
        </svg>
      </div>
      {/* f′(x) */}
      <div style={{ flex: 1 }}>
        <div style={{ fontSize: 8, color: "#ff9500", letterSpacing: 1, marginBottom: 2, opacity: 0.7 }}>f′(x)</div>
        <svg width="100%" viewBox={`0 0 ${GW} ${GH}`} style={{ display: "block" }}>
          <line x1={PAD.l} y1={doy} x2={PAD.l + IW} y2={doy} stroke="#0e2530" strokeWidth="1.5" />
          <line x1={dtX(0)} y1={PAD.t} x2={dtX(0)} y2={PAD.t + IH} stroke="#0e2530" strokeWidth="1.5" />
          <path d={dfPath} fill="none" stroke="#ff9500" strokeWidth="2.5"
            style={{ filter: "drop-shadow(0 0 4px #ff950055)" }} />
          {[-2, -1, 0, 1, 2].map((t) => (
            <text key={t} x={dtX(t)} y={PAD.t + IH + 14} textAnchor="middle"
              fill="#1a4050" fontSize="8" fontFamily="'Courier New',monospace">{t}</text>
          ))}
        </svg>
      </div>
    </div>
  );
}

// ─── Onion ring SVG ───────────────────────────────────────────────────────────
function OnionRings({ layers, peeled, activePeel, onPeel }) {
  const CX = 180, CY = 180;
  const baseR = 60;
  const gap = 46;
  const total = layers.length;

  return (
    <svg
      width="100%" viewBox="0 0 360 360"
      style={{ display: "block", cursor: "pointer" }}
    >
      {/* Glow bg */}
      <radialGradient id="glow" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stopColor="#0a1a20" />
        <stop offset="100%" stopColor="#060d10" />
      </radialGradient>
      <circle cx={CX} cy={CY} r="175" fill="url(#glow)" />

      {/* Rings — drawn outside-in so outer is on top */}
      {[...layers].reverse().map((layer, ri) => {
        const i = total - 1 - ri; // real index
        const r = baseR + i * gap;
        const isPeeled = peeled > i;
        const isActive = activePeel === i;
        const isNext = activePeel === null && peeled === i;

        return (
          <g key={i} onClick={() => !isPeeled && onPeel(i)}
            style={{ cursor: isPeeled ? "default" : "pointer" }}>
            {/* Ring fill */}
            <circle cx={CX} cy={CY} r={r}
              fill={isPeeled ? "transparent" : `${layer.color}10`}
              stroke={isPeeled ? `${layer.color}22` : layer.color}
              strokeWidth={isActive ? 3 : isNext ? 2 : 1.5}
              strokeDasharray={isPeeled ? "6,4" : "none"}
              opacity={isPeeled ? 0.3 : 1}
              style={{
                filter: isNext ? `drop-shadow(0 0 8px ${layer.color}88)` : "none",
                transition: "all 0.3s",
              }}
            />
            {/* Label on ring */}
            {!isPeeled && (
              <>
                <text
                  x={CX} y={CY - r + 16}
                  textAnchor="middle"
                  fill={layer.color}
                  fontSize={isNext ? "12" : "10"}
                  fontFamily="'Courier New',monospace"
                  fontWeight={isNext ? "bold" : "normal"}
                  style={{ filter: isNext ? `drop-shadow(0 0 6px ${layer.color})` : "none" }}
                >
                  {layer.name}
                </text>
                <text
                  x={CX} y={CY - r + 30}
                  textAnchor="middle"
                  fill={layer.color}
                  fontSize="9"
                  fontFamily="'Courier New',monospace"
                  opacity="0.75"
                >
                  {layer.fnLabel}
                </text>
                {/* Peel hint */}
                {isNext && (
                  <text x={CX} y={CY - r + 44} textAnchor="middle"
                    fill={layer.color} fontSize="8" fontFamily="'Courier New',monospace"
                    opacity="0.6">
                    ← click to peel
                  </text>
                )}
              </>
            )}
            {/* Peeled state: show derivative */}
            {isPeeled && (
              <text x={CX} y={CY - r + 18} textAnchor="middle"
                fill={layer.color} fontSize="9" fontFamily="'Courier New',monospace"
                opacity="0.45">
                {layer.name}: {layer.derivLabel} ✓
              </text>
            )}
          </g>
        );
      })}

      {/* Center core */}
      <circle cx={CX} cy={CY} r={baseR - 10}
        fill={peeled >= total ? `${layers[total - 1].color}18` : "#060d10"}
        stroke={layers[total - 1].color}
        strokeWidth={peeled >= total ? 2 : 1}
        opacity={peeled >= total ? 1 : 0.5}
        style={{ transition: "all 0.3s" }}
      />
      <text x={CX} y={CY - 6} textAnchor="middle"
        fill={peeled >= total ? "#ff9500" : "#1a4050"}
        fontSize={peeled >= total ? "11" : "9"}
        fontFamily="'Courier New',monospace"
        fontWeight={peeled >= total ? "bold" : "normal"}
      >
        {peeled >= total ? "DONE!" : "x"}
      </text>
      <text x={CX} y={CY + 10} textAnchor="middle"
        fill={peeled >= total ? "#ff9500" : "#1a4050"}
        fontSize="8" fontFamily="'Courier New',monospace"
      >
        {peeled >= total ? "multiply all" : "innermost"}
      </text>

      {/* Progress arc */}
      {peeled > 0 && (
        <text x={CX} y={350} textAnchor="middle"
          fill="#2a5a4a" fontSize="10" fontFamily="'Courier New',monospace">
          {peeled}/{total} layers peeled · {total - peeled} remaining
        </text>
      )}
      {peeled === 0 && (
        <text x={CX} y={350} textAnchor="middle"
          fill="#1a4a3a" fontSize="10" fontFamily="'Courier New',monospace">
          click the outermost ring to start peeling
        </text>
      )}
    </svg>
  );
}

// ─── Answer builder ───────────────────────────────────────────────────────────
function AnswerBuilder({ preset, peeled, revealed }) {
  const { layers, derivSteps, answer } = preset;
  const total = layers.length;
  const showFull = revealed || peeled >= total;

  return (
    <div style={{
      background: "rgba(0,0,0,0.35)", border: `1px solid ${preset.color}22`,
      borderRadius: 6, padding: "14px 16px",
      display: "flex", flexDirection: "column", gap: 8,
    }}>
      <div style={{ fontSize: 9, color: preset.color, letterSpacing: 3, opacity: 0.8 }}>
        DERIVATIVE BUILDS AS YOU PEEL
      </div>

      {derivSteps.map((step, i) => {
        const visible = i < peeled || showFull;
        return (
          <div key={i} style={{
            background: visible
              ? (i === derivSteps.length - 1
                ? "rgba(255,149,0,0.08)"
                : `${layers[Math.min(i, total - 1)]?.color}08`)
              : "rgba(0,0,0,0.2)",
            border: `1px solid ${visible
              ? (i === derivSteps.length - 1 ? "#ff950044" : `${layers[Math.min(i, total - 1)]?.color}33`)
              : "#0d1e26"}`,
            borderLeft: visible
              ? `3px solid ${i === derivSteps.length - 1 ? "#ff9500" : layers[Math.min(i, total - 1)]?.color}`
              : "3px solid #0d1e26",
            borderRadius: 4, padding: "8px 12px",
            transition: "all 0.3s",
            opacity: visible ? 1 : 0.3,
          }}>
            <div style={{ fontSize: 8, color: "#2a5a6a", letterSpacing: 2, marginBottom: 4 }}>
              STEP {i + 1} — {step.label.toUpperCase()}
            </div>
            <div style={{
              fontSize: 13,
              color: visible
                ? (i === derivSteps.length - 1 ? "#ff9500" : layers[Math.min(i, total - 1)]?.color)
                : "#1a3a4a",
              fontFamily: "'Courier New',monospace",
              transition: "color 0.3s",
            }}>
              {visible ? step.expr : "· · · · ·"}
            </div>
            {visible && (
              <div style={{ fontSize: 9, color: "#1a5a4a", marginTop: 4, fontStyle: "italic" }}>
                ← {step.note}
              </div>
            )}
          </div>
        );
      })}

      {/* Final answer */}
      <div style={{
        background: showFull ? "rgba(255,149,0,0.12)" : "rgba(0,0,0,0.25)",
        border: `2px solid ${showFull ? "#ff9500" : "#0d1e26"}`,
        borderRadius: 4, padding: "12px 14px", textAlign: "center",
        transition: "all 0.4s",
      }}>
        <div style={{ fontSize: 9, color: showFull ? "#ff9500" : "#1a4050", letterSpacing: 3, marginBottom: 6, transition: "color 0.3s" }}>
          FINAL ANSWER
        </div>
        <div style={{
          fontSize: 14, color: showFull ? "#ff9500" : "#1a3a4a",
          fontFamily: "'Courier New',monospace", fontWeight: "bold",
          transition: "all 0.3s",
          textShadow: showFull ? "0 0 12px #ff950066" : "none",
        }}>
          {showFull ? answer : "peel all layers to reveal"}
        </div>
      </div>
    </div>
  );
}

// ─── Layer detail card ────────────────────────────────────────────────────────
function LayerDetail({ layer, idx }) {
  if (!layer) return null;
  return (
    <div style={{
      background: `${layer.color}0d`,
      border: `2px solid ${layer.color}66`,
      borderRadius: 6, padding: "12px 14px",
      animation: "popIn 0.25s cubic-bezier(0.34,1.56,0.64,1)",
    }}>
      <div style={{ fontSize: 9, color: layer.color, letterSpacing: 3, marginBottom: 6, opacity: 0.8 }}>
        LAYER {idx + 1} — {layer.name} PEELED ✓
      </div>
      <div style={{ display: "flex", gap: 14, alignItems: "center", flexWrap: "wrap" }}>
        <div>
          <div style={{ fontSize: 8, color: "#2a5a6a", marginBottom: 3 }}>FUNCTION</div>
          <div style={{ fontSize: 15, color: layer.color, fontFamily: "'Courier New',monospace", fontWeight: "bold" }}>
            {layer.fnLabel}
          </div>
        </div>
        <div style={{ fontSize: 20, color: "#1a4050" }}>→</div>
        <div>
          <div style={{ fontSize: 8, color: "#ff9500", marginBottom: 3 }}>DERIVATIVE</div>
          <div style={{ fontSize: 15, color: "#ff9500", fontFamily: "'Courier New',monospace", fontWeight: "bold" }}>
            {layer.derivLabel}
          </div>
        </div>
      </div>
      <div style={{ fontSize: 10, color: "#1a5a4a", marginTop: 8, fontStyle: "italic" }}>
        {layer.hint}
      </div>
    </div>
  );
}

// ─── Main App ─────────────────────────────────────────────────────────────────
export default function ChainRuleDissector() {
  const [presetIdx, setPresetIdx] = useState(0);
  const [peeled, setPeeled] = useState(0);
  const [activePeel, setActivePeel] = useState(null);
  const [revealed, setRevealed] = useState(false);
  const [lastPeeled, setLastPeeled] = useState(null);

  const preset = PRESETS[presetIdx];
  const { layers, fn, answerFn, color } = preset;
  const total = layers.length;

  const switchPreset = (i) => {
    setPresetIdx(i);
    setPeeled(0);
    setActivePeel(null);
    setRevealed(false);
    setLastPeeled(null);
  };

  const handlePeel = (idx) => {
    if (idx !== peeled) return; // must peel in order
    setActivePeel(idx);
    setLastPeeled(idx);
    setTimeout(() => {
      setPeeled((p) => p + 1);
      setActivePeel(null);
    }, 400);
  };

  const reset = () => {
    setPeeled(0);
    setActivePeel(null);
    setRevealed(false);
    setLastPeeled(null);
  };

  const peelAll = () => {
    let i = peeled;
    const step = () => {
      if (i >= total) { setRevealed(true); return; }
      setActivePeel(i);
      setLastPeeled(i);
      setTimeout(() => {
        setPeeled(i + 1);
        setActivePeel(null);
        i++;
        setTimeout(step, 300);
      }, 380);
    };
    step();
  };

  return (
    <div style={{
      minHeight: "100vh",
      background: "#060d10",
      backgroundImage:
        "radial-gradient(ellipse 65% 35% at 50% 0%, rgba(255,221,0,0.04), transparent)," +
        "linear-gradient(rgba(255,221,0,0.012) 1px, transparent 1px)," +
        "linear-gradient(90deg, rgba(255,221,0,0.012) 1px, transparent 1px)",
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
          CALC 1 · SIM 06 OF 09 · CHAIN RULE
        </div>
        <div style={{
          fontSize: 22, fontWeight: "bold", color,
          letterSpacing: 2, textShadow: `0 0 24px ${color}55`,
          transition: "color 0.3s",
        }}>
          ONION LAYER CHAIN RULE DISSECTOR
        </div>
        <div style={{ fontSize: 10, color: "#3a3a1a", marginTop: 5 }}>
          peel each layer outside → in · derivative builds as you go · multiply all pieces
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
            {p.sublabel && (
              <span style={{ fontSize: 8, opacity: 0.55, marginLeft: 5 }}>{p.sublabel}</span>
            )}
          </button>
        ))}
      </div>

      {/* ── Main layout ── */}
      <div style={{
        width: "100%", maxWidth: 1020,
        display: "grid", gridTemplateColumns: "360px 1fr", gap: 14,
      }}>

        {/* ── Left: onion + controls ── */}
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>

          {/* Exam note */}
          <div style={{
            background: `${color}0c`, border: `1px solid ${color}33`,
            borderRadius: 4, padding: "7px 14px",
            fontSize: 11, color, textAlign: "center",
          }}>
            ⚡ {preset.examNote}
          </div>

          {/* Onion diagram */}
          <div style={{
            background: "rgba(0,0,0,0.35)", border: "1px solid #0e1e14",
            borderRadius: 6, padding: "8px",
          }}>
            <OnionRings
              layers={layers}
              peeled={peeled}
              activePeel={activePeel}
              onPeel={handlePeel}
            />
          </div>

          {/* Control buttons */}
          <div style={{ display: "flex", gap: 8 }}>
            <button onClick={peelAll} disabled={peeled >= total} style={{
              flex: 1,
              background: peeled >= total ? "rgba(0,0,0,0.2)" : `${color}18`,
              border: `1px solid ${peeled >= total ? "#1a2a1a" : color}`,
              color: peeled >= total ? "#2a4a3a" : color,
              padding: "7px 0", borderRadius: 4, cursor: peeled >= total ? "default" : "pointer",
              fontSize: 10, fontFamily: "'Courier New',monospace", letterSpacing: 1,
              transition: "all 0.15s",
            }}>
              ▶▶ PEEL ALL
            </button>
            <button onClick={() => setRevealed((r) => !r)} style={{
              flex: 1,
              background: "rgba(255,149,0,0.08)", border: "1px solid #ff950033",
              color: "#ff9500", padding: "7px 0", borderRadius: 4, cursor: "pointer",
              fontSize: 10, fontFamily: "'Courier New',monospace", letterSpacing: 1,
            }}>
              {revealed ? "HIDE ANSWER" : "SHOW ANSWER"}
            </button>
            <button onClick={reset} style={{
              background: "rgba(0,0,0,0.3)", border: "1px solid #1a2a1a",
              color: "#2a5a4a", padding: "7px 14px", borderRadius: 4, cursor: "pointer",
              fontSize: 10, fontFamily: "'Courier New',monospace",
            }}>
              RESET
            </button>
          </div>

          {/* Last peeled layer detail */}
          {lastPeeled !== null && (
            <LayerDetail layer={layers[lastPeeled]} idx={lastPeeled} />
          )}

          {/* Memory anchor */}
          <div style={{
            background: "rgba(0,0,0,0.25)", border: "1px solid #0e1e14",
            borderRadius: 5, padding: "12px 14px",
          }}>
            <div style={{ fontSize: 9, color: "#2a6a4a", letterSpacing: 3, marginBottom: 8 }}>
              MEMORY ANCHOR — PEEL THE ONION
            </div>
            {[
              { step: "①", text: "Identify all layers (outer → inner)", c: color },
              { step: "②", text: "Differentiate OUTER, keep inner intact", c: layers[0]?.color },
              { step: "③", text: "Multiply by next layer's derivative", c: layers[1]?.color },
              { step: "④", text: "Repeat until innermost · chain them all", c: "#ff9500" },
            ].map(({ step, text, c }) => (
              <div key={step} style={{ display: "flex", gap: 8, marginBottom: 5, fontSize: 10 }}>
                <span style={{ color: c, fontWeight: "bold", flexShrink: 0 }}>{step}</span>
                <span style={{ color: "#2a6a5a" }}>{text}</span>
              </div>
            ))}
            <div style={{
              marginTop: 8, padding: "6px 10px",
              background: "rgba(255,221,0,0.06)", border: "1px solid #ffdd0033",
              borderRadius: 3, fontSize: 12,
              color: "#ffdd00", fontFamily: "'Courier New',monospace", textAlign: "center",
            }}>
              F′(x) = f′(g(x)) · g′(x)
            </div>
          </div>
        </div>

        {/* ── Right: step builder + graphs ── */}
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>

          {/* Layer index */}
          <div style={{
            background: "rgba(0,0,0,0.3)", border: "1px solid #0e1e14",
            borderRadius: 5, padding: "10px 14px",
          }}>
            <div style={{ fontSize: 9, color: "#2a5a4a", letterSpacing: 3, marginBottom: 10 }}>
              LAYER MAP — {total} LAYERS TOTAL
            </div>
            <div style={{ display: "flex", gap: 0, position: "relative" }}>
              {/* Connector line */}
              <div style={{
                position: "absolute", top: "50%", left: 0, right: 0,
                height: 1, background: "#0e1e26", transform: "translateY(-50%)",
                zIndex: 0,
              }} />
              {layers.map((layer, i) => (
                <div key={i} style={{
                  flex: 1, textAlign: "center", position: "relative", zIndex: 1,
                }}>
                  <div style={{
                    display: "inline-flex", flexDirection: "column", alignItems: "center",
                    background: peeled > i ? `${layer.color}18` : "#060d10",
                    border: `2px solid ${peeled > i ? layer.color : layer.color + "44"}`,
                    borderRadius: 8, padding: "8px 6px",
                    transition: "all 0.3s",
                    boxShadow: peeled > i ? `0 0 10px ${layer.color}44` : "none",
                    minWidth: 70,
                  }}>
                    <div style={{
                      fontSize: 8, color: layer.color,
                      letterSpacing: 1, marginBottom: 4, opacity: 0.7,
                    }}>
                      {layer.name}
                    </div>
                    <div style={{
                      fontSize: 11, color: layer.color,
                      fontFamily: "'Courier New',monospace",
                    }}>
                      {layer.fnLabel}
                    </div>
                    <div style={{
                      marginTop: 5, fontSize: 10,
                      color: peeled > i ? "#ff9500" : "#1a4050",
                      fontFamily: "'Courier New',monospace",
                      transition: "color 0.3s",
                    }}>
                      → {layer.derivLabel}
                    </div>
                    {peeled > i && (
                      <div style={{ fontSize: 10, color: "#00ffaa", marginTop: 3 }}>✓</div>
                    )}
                  </div>
                  {i < total - 1 && (
                    <div style={{
                      position: "absolute", right: -12, top: "50%",
                      transform: "translateY(-50%)",
                      fontSize: 16, color: "#1a4050", zIndex: 2,
                    }}>×</div>
                  )}
                </div>
              ))}
            </div>
            <div style={{ fontSize: 9, color: "#1a4a3a", marginTop: 8, textAlign: "center" }}>
              multiply all layer derivatives together ← that's the chain rule
            </div>
          </div>

          {/* Answer builder */}
          <AnswerBuilder preset={preset} peeled={peeled} revealed={revealed} />

          {/* Mini dual graph */}
          <div style={{
            background: "rgba(0,0,0,0.3)", border: "1px solid #0e1e14",
            borderRadius: 5, padding: "10px 12px",
          }}>
            <div style={{ fontSize: 9, color, letterSpacing: 2, marginBottom: 8, opacity: 0.7 }}>
              f(x) AND f′(x) — LIVE GRAPHS
            </div>
            <MiniGraph fn={fn} dfn={answerFn} color={color}
              xMin={preset.id === "e_sin_sqrt" ? 0.05 : -2.5}
              xMax={preset.id === "e_sin_sqrt" ? 5 : 2.5}
            />
          </div>

          {/* Common errors */}
          <div style={{
            background: "rgba(255,68,68,0.05)", border: "1px solid #ff444422",
            borderRadius: 5, padding: "12px 14px",
          }}>
            <div style={{ fontSize: 9, color: "#ff4444", letterSpacing: 3, marginBottom: 8 }}>
              ⚠ COMMON CHAIN RULE ERRORS
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 6, fontSize: 10 }}>
              {[
                {
                  wrong: "sin(x²)′ = 2x·sin(x²)",
                  right: "−sin(x²)·2x = −2x sin(x²)",
                  note: "forgot to diff the outer — sin′ = cos not sin",
                },
                {
                  wrong: "e^(sin x)′ = e^(cos x)",
                  right: "e^(sin x) · cos(x)",
                  note: "differentiated the exponent instead of multiplying",
                },
                {
                  wrong: "cos(x²+1)′ = −sin(2x)",
                  right: "−sin(x²+1) · 2x",
                  note: "substituted into outer instead of multiplying",
                },
              ].map(({ wrong, right, note }) => (
                <div key={wrong} style={{
                  background: "rgba(0,0,0,0.2)", borderLeft: "2px solid #ff444433",
                  padding: "6px 10px", borderRadius: "0 3px 3px 0",
                }}>
                  <div>
                    <span style={{ color: "#ff4444", fontSize: 10, fontFamily: "'Courier New',monospace" }}>✗ {wrong}</span>
                  </div>
                  <div>
                    <span style={{ color: "#00ffaa", fontSize: 10, fontFamily: "'Courier New',monospace" }}>✓ {right}</span>
                  </div>
                  <div style={{ color: "#1a5a4a", fontSize: 9, marginTop: 2 }}>← {note}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      <style>{`
        @keyframes popIn {
          from { opacity:0; transform: scale(0.92) translateY(6px); }
          to   { opacity:1; transform: scale(1)    translateY(0); }
        }
        button:hover { opacity: 0.82; }
      `}</style>
    </div>
  );
}