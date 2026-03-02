import { useState, useEffect, useRef, useCallback } from "react";

// ── Core math ──────────────────────────────────────────────────────────────
const s = (t) => Math.sin(t) + 14;          // position: s(t) = sin(t) + 14
const v = (t) => Math.cos(t);               // velocity: s'(t) = cos(t)
const TWO_PI = 2 * Math.PI;

// ── Graph config ───────────────────────────────────────────────────────────
const T_MIN = 0, T_MAX = 4 * Math.PI;
const GW = 420, GH = 140;
const PAD = { l: 44, r: 14, t: 16, b: 28 };
const IW = GW - PAD.l - PAD.r;
const IH = GH - PAD.t - PAD.b;

const tX = (t) => PAD.l + ((t - T_MIN) / (T_MAX - T_MIN)) * IW;
const sY = (sv) => PAD.t + IH - ((sv - 12.6) / (15.4 - 12.6)) * IH;
const vY = (vv) => PAD.t + IH - ((vv - (-1.5)) / (3.0)) * IH;

const makePath = (fn, toY, steps = 300) => {
  const pts = Array.from({ length: steps + 1 }, (_, i) => {
    const ti = T_MIN + (i / steps) * (T_MAX - T_MIN);
    return `${tX(ti).toFixed(2)},${toY(fn(ti)).toFixed(2)}`;
  });
  return `M ${pts.join(" L ")}`;
};

const TICKS_T = [0, Math.PI, TWO_PI, 3 * Math.PI, 4 * Math.PI];
const TICKS_T_LABELS = ["0", "π", "2π", "3π", "4π"];
const S_TICKS = [13, 14, 15];
const V_TICKS = [-1, 0, 1];

// ── Car SVG ────────────────────────────────────────────────────────────────
function CarSVG({ flip, color }) {
  return (
    <svg
      width="88" height="42"
      viewBox="0 0 88 42"
      style={{ transform: flip ? "scaleX(-1)" : "none", transition: "transform 0.25s", filter: `drop-shadow(0 0 8px ${color}88)` }}
    >
      {/* body */}
      <rect x="6" y="18" width="76" height="18" rx="5" fill={color} opacity="0.95" />
      {/* cabin */}
      <path d="M22 18 L30 6 L58 6 L66 18 Z" fill={color} opacity="0.75" />
      {/* windshield */}
      <path d="M31 7 L29 17 L59 17 L57 7 Z" fill="#001a1a" opacity="0.7" />
      {/* wheels */}
      <circle cx="22" cy="36" r="6" fill="#0a0a0a" stroke="#333" strokeWidth="1.5"/>
      <circle cx="22" cy="36" r="2.5" fill="#444"/>
      <circle cx="66" cy="36" r="6" fill="#0a0a0a" stroke="#333" strokeWidth="1.5"/>
      <circle cx="66" cy="36" r="2.5" fill="#444"/>
      {/* headlights */}
      <rect x="78" y="21" width="7" height="5" rx="2" fill="#ffffaa" opacity="0.9"/>
      {/* taillights */}
      <rect x="3" y="21" width="5" height="5" rx="1.5" fill="#ff4444" opacity="0.85"/>
    </svg>
  );
}

// ── Graph ──────────────────────────────────────────────────────────────────
function Graph({ title, curve, toY, curT, ticks, tickLabels, accentColor, showTangent }) {
  const cx = tX(curT);
  const cy = toY(curve === "pos" ? s(curT) : v(curT));

  // Tangent line on position graph
  let tangent = null;
  if (showTangent) {
    const slope = v(curT);
    const span = 1.2;
    const t0 = Math.max(T_MIN, curT - span);
    const t1 = Math.min(T_MAX, curT + span);
    tangent = {
      x1: tX(t0), y1: sY(s(curT) + slope * (t0 - curT)),
      x2: tX(t1), y2: sY(s(curT) + slope * (t1 - curT)),
    };
  }

  const pathStr = makePath(curve === "pos" ? s : v, toY);

  return (
    <div style={{ position: "relative" }}>
      <div style={{ fontSize: 10, color: accentColor, letterSpacing: 2, marginBottom: 4, fontFamily: "'Courier New', monospace" }}>
        {title}
      </div>
      <svg width={GW} height={GH} style={{ display: "block", overflow: "visible" }}>
        {/* Grid lines */}
        {ticks.map((tick, i) => (
          <line key={i} x1={PAD.l} x2={PAD.l + IW} y1={toY(tick)} y2={toY(tick)}
            stroke="#1a2d1a" strokeWidth="1" strokeDasharray="3,4" />
        ))}
        {TICKS_T.map((tt, i) => (
          <line key={i} x1={tX(tt)} x2={tX(tt)} y1={PAD.t} y2={PAD.t + IH}
            stroke="#1a2d1a" strokeWidth="1" strokeDasharray="3,4" />
        ))}

        {/* Axes */}
        <line x1={PAD.l} x2={PAD.l + IW} y1={PAD.t + IH} y2={PAD.t + IH} stroke="#2a4a2a" strokeWidth="1.5"/>
        <line x1={PAD.l} x2={PAD.l} y1={PAD.t} y2={PAD.t + IH} stroke="#2a4a2a" strokeWidth="1.5"/>

        {/* Zero line for velocity */}
        {curve === "vel" && (
          <line x1={PAD.l} x2={PAD.l + IW} y1={vY(0)} y2={vY(0)} stroke="#2a5a2a" strokeWidth="1" />
        )}

        {/* t=2π reference line */}
        <line x1={tX(TWO_PI)} x2={tX(TWO_PI)} y1={PAD.t} y2={PAD.t + IH}
          stroke="#ffaa0055" strokeWidth="1.5" strokeDasharray="5,3"/>

        {/* Curve */}
        <path d={pathStr} fill="none" stroke={accentColor} strokeWidth="2.2" opacity="0.9"/>

        {/* Tangent line */}
        {tangent && (
          <line {...tangent} stroke="#ff6600" strokeWidth="1.8" strokeDasharray="6,3" opacity="0.9"/>
        )}

        {/* Current point dot */}
        <circle cx={cx} cy={cy} r="5" fill={accentColor} stroke="#0a0f0a" strokeWidth="2"/>
        <circle cx={cx} cy={cy} r="9" fill="none" stroke={accentColor} strokeWidth="1" opacity="0.4"/>

        {/* Vertical drop to x-axis */}
        <line x1={cx} y1={cy} x2={cx} y2={PAD.t + IH} stroke={accentColor} strokeWidth="1" strokeDasharray="3,3" opacity="0.4"/>

        {/* T-axis ticks + labels */}
        {TICKS_T.map((tt, i) => (
          <g key={i}>
            <line x1={tX(tt)} x2={tX(tt)} y1={PAD.t + IH} y2={PAD.t + IH + 4} stroke="#3a5a3a" strokeWidth="1"/>
            <text x={tX(tt)} y={PAD.t + IH + 16} textAnchor="middle" fill={Math.abs(tt - TWO_PI) < 0.01 ? "#ffaa00" : "#4a7a4a"} fontSize="9" fontFamily="'Courier New', monospace">
              {TICKS_T_LABELS[i]}
            </text>
          </g>
        ))}

        {/* Y-axis ticks + labels */}
        {ticks.map((tick, i) => (
          <g key={i}>
            <text x={PAD.l - 6} y={toY(tick) + 3.5} textAnchor="end" fill="#3a7a3a" fontSize="9" fontFamily="'Courier New', monospace">
              {tickLabels[i]}
            </text>
          </g>
        ))}
      </svg>
    </div>
  );
}

// ── Main component ─────────────────────────────────────────────────────────
export default function CarVelocity() {
  const [t, setT] = useState(0);
  const [speed, setSpeed] = useState(1); // multiplier
  const keys = useRef({});
  const raf = useRef();
  const last = useRef();
  const tRef = useRef(0);

  // Keep tRef in sync
  useEffect(() => { tRef.current = t; }, [t]);

  useEffect(() => {
    const down = (e) => {
      keys.current[e.key.toLowerCase()] = true;
      // Prevent page scroll
      if (["w","s","a","d","arrowup","arrowdown","arrowleft","arrowright"].includes(e.key.toLowerCase())) {
        e.preventDefault();
      }
    };
    const up = (e) => { keys.current[e.key.toLowerCase()] = false; };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    return () => { window.removeEventListener("keydown", down); window.removeEventListener("keyup", up); };
  }, []);

  useEffect(() => {
    const loop = (ts) => {
      if (last.current == null) last.current = ts;
      const dt = Math.min((ts - last.current) / 1000, 0.05);
      last.current = ts;

      const k = keys.current;
      const spd = (k["w"] || k["arrowup"]) ? 3 : (k["s"] || k["arrowdown"]) ? 0.4 : 1;
      let delta = 0;
      if (k["d"] || k["arrowright"]) delta += 1.8 * spd * dt;
      if (k["a"] || k["arrowleft"])  delta -= 1.8 * spd * dt;

      if (delta !== 0) {
        setT((prev) => {
          const next = prev + delta;
          return Math.max(T_MIN, Math.min(T_MAX, next));
        });
      }

      raf.current = requestAnimationFrame(loop);
    };
    raf.current = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf.current);
  }, []);

  const curS = s(t);
  const curV = v(t);
  const atAnswer = Math.abs(t - TWO_PI) < 0.15;
  const isMovingRight = curV > 0.02;
  const isMovingLeft  = curV < -0.02;

  // Map s(t) ∈ [13,15] → road x ∈ [8%, 82%]
  const carRoadPct = ((curS - 13) / 2) * 74 + 8;

  // Direction label
  const dirLabel = Math.abs(curV) < 0.02 ? "STOPPED" : curV > 0 ? "→ FORWARD" : "← REVERSE";
  const dirColor = Math.abs(curV) < 0.02 ? "#888" : curV > 0 ? "#00ff88" : "#ff4444";

  const snapTo2PI = () => setT(TWO_PI);
  const reset = () => setT(0);

  return (
    <div style={{
      minHeight: "100vh",
      background: "#080c08",
      backgroundImage: "linear-gradient(rgba(0,255,136,0.025) 1px, transparent 1px), linear-gradient(90deg, rgba(0,255,136,0.025) 1px, transparent 1px)",
      backgroundSize: "36px 36px",
      color: "#bcd8bc",
      fontFamily: "'Courier New', monospace",
      padding: "20px",
      display: "flex",
      flexDirection: "column",
      alignItems: "center",
      gap: 0,
    }}>

      {/* ── Header ── */}
      <div style={{ textAlign: "center", marginBottom: 18 }}>
        <div style={{ fontSize: 11, color: "#3a6a3a", letterSpacing: 4, marginBottom: 4 }}>MATH 1300 · INSTANTANEOUS VELOCITY SIMULATOR</div>
        <div style={{
          fontSize: 19, color: "#00ff88", letterSpacing: 2,
          textShadow: "0 0 20px rgba(0,255,136,0.5)", fontWeight: "bold"
        }}>
          s(t) = sin(t) + 14
        </div>
        <div style={{ fontSize: 11, color: "#4a8a4a", marginTop: 4 }}>
          v(t) = s′(t) = <span style={{ color: "#00ccff" }}>cos(t)</span>
          &nbsp;&nbsp;|&nbsp;&nbsp;
          v(2π) = cos(2π) = <span style={{ color: "#ffaa00", fontWeight: "bold" }}>1 m/s</span>
        </div>
      </div>

      {/* ── Answer callout (shows at t≈2π) ── */}
      <div style={{
        height: 36,
        display: "flex", alignItems: "center", justifyContent: "center",
        marginBottom: 10,
      }}>
        {atAnswer && (
          <div style={{
            background: "rgba(255,170,0,0.12)", border: "1px solid #ffaa00",
            borderRadius: 4, padding: "6px 20px", fontSize: 12, color: "#ffaa00",
            letterSpacing: 1, animation: "fadeIn 0.3s ease",
          }}>
            ⚡ t = 2π — Instantaneous velocity = <strong>cos(2π) = 1.000 m/s</strong> — ANSWER REACHED
          </div>
        )}
      </div>

      {/* ── HUD row ── */}
      <div style={{
        display: "grid", gridTemplateColumns: "1fr 1fr 1fr",
        gap: 12, width: "100%", maxWidth: 880, marginBottom: 16,
      }}>
        {[
          { label: "TIME  t", value: t.toFixed(3), unit: "s", color: "#00ccff", sub: `(${(t/Math.PI).toFixed(3)}π)` },
          { label: "POSITION  s(t)", value: curS.toFixed(4), unit: "m", color: "#00ff88" },
          { label: "VELOCITY  v(t)", value: curV.toFixed(4), unit: "m/s", color: Math.abs(curV) < 0.02 ? "#888" : curV > 0 ? "#00ff88" : "#ff5555" },
        ].map(({ label, value, unit, color, sub }) => (
          <div key={label} style={{
            background: "rgba(0,0,0,0.4)", border: `1px solid ${color}44`,
            borderRadius: 4, padding: "10px 14px",
          }}>
            <div style={{ fontSize: 9, color: "#3a6a3a", letterSpacing: 2, marginBottom: 3 }}>{label}</div>
            <div style={{ fontSize: 22, color, fontWeight: "bold", lineHeight: 1 }}>
              {value}
            </div>
            <div style={{ fontSize: 10, color: "#3a6a3a", marginTop: 2 }}>{unit} {sub || ""}</div>
          </div>
        ))}
      </div>

      {/* ── Road + Car ── */}
      <div style={{
        width: "100%", maxWidth: 880, marginBottom: 18,
        background: "rgba(0,0,0,0.35)", border: "1px solid #1a3a1a",
        borderRadius: 6, padding: "10px 14px",
      }}>
        <div style={{ fontSize: 9, color: "#3a6a3a", letterSpacing: 2, marginBottom: 8 }}>
          ROAD VIEW — POSITION: {curS.toFixed(3)} m
          &nbsp;&nbsp;<span style={{ color: dirColor }}>{dirLabel}</span>
        </div>
        {/* Road */}
        <div style={{ position: "relative", height: 70, background: "#111a11", border: "1px solid #1a3a1a", borderRadius: 4, overflow: "hidden" }}>
          {/* Road surface */}
          <div style={{ position: "absolute", top: 22, left: 0, right: 0, height: 36, background: "#151e15" }}/>
          {/* Dashed center line */}
          <div style={{ position: "absolute", top: 38, left: 0, right: 0, height: 2, backgroundImage: "repeating-linear-gradient(90deg, #2a4a2a 0px, #2a4a2a 18px, transparent 18px, transparent 30px)" }}/>
          {/* Distance markers */}
          {[13, 13.5, 14, 14.5, 15].map((m) => {
            const pct = ((m - 13) / 2) * 74 + 8;
            return (
              <div key={m} style={{ position: "absolute", left: `${pct}%`, top: 4, transform: "translateX(-50%)", fontSize: 8, color: "#2a5a2a" }}>
                {m}m
              </div>
            );
          })}
          {/* Car */}
          <div style={{
            position: "absolute",
            left: `${carRoadPct}%`,
            top: 14,
            transform: "translateX(-44px)",
            transition: "left 0.03s linear",
          }}>
            <CarSVG flip={curV < 0} color={atAnswer ? "#ffaa00" : "#00ff88"} />
          </div>
        </div>
        {/* Velocity vector indicator */}
        <div style={{ marginTop: 8, height: 6, background: "#0d150d", borderRadius: 3, overflow: "hidden" }}>
          <div style={{
            height: "100%",
            width: `${Math.min(100, Math.abs(curV) * 100)}%`,
            background: curV >= 0 ? "#00ff88" : "#ff4444",
            marginLeft: curV >= 0 ? "50%" : `${50 - Math.min(50, Math.abs(curV) * 50)}%`,
            transition: "all 0.05s",
            borderRadius: 3,
            boxShadow: `0 0 6px ${curV >= 0 ? "#00ff88" : "#ff4444"}`,
          }}/>
        </div>
        <div style={{ fontSize: 8, color: "#2a5a2a", marginTop: 3, textAlign: "center" }}>
          ← NEGATIVE VELOCITY &nbsp;&nbsp;|&nbsp;&nbsp; ZERO &nbsp;&nbsp;|&nbsp;&nbsp; POSITIVE VELOCITY →
        </div>
      </div>

      {/* ── Graphs ── */}
      <div style={{ width: "100%", maxWidth: 880, display: "flex", flexDirection: "column", gap: 12 }}>
        {/* Position graph */}
        <div style={{ background: "rgba(0,0,0,0.35)", border: "1px solid #1a3a1a", borderRadius: 6, padding: "10px 14px" }}>
          <Graph
            title="POSITION  s(t) = sin(t) + 14  [meters]  — orange dashed = tangent line (slope = velocity)"
            curve="pos"
            toY={sY}
            curT={t}
            ticks={S_TICKS}
            tickLabels={["13", "14", "15"]}
            accentColor="#00ff88"
            showTangent={true}
          />
          <div style={{ fontSize: 9, color: "#2a5a2a", marginTop: 2 }}>
            <span style={{ color: "#ff6600" }}>━ ━</span> Tangent slope at cursor = v(t) = <span style={{ color: "#00ccff" }}>{curV.toFixed(4)}</span>
          </div>
        </div>

        {/* Velocity graph */}
        <div style={{ background: "rgba(0,0,0,0.35)", border: "1px solid #1a3a1a", borderRadius: 6, padding: "10px 14px" }}>
          <Graph
            title="VELOCITY  v(t) = s′(t) = cos(t)  [m/s]"
            curve="vel"
            toY={vY}
            curT={t}
            ticks={V_TICKS}
            tickLabels={["-1", "0", "1"]}
            accentColor="#00ccff"
            showTangent={false}
          />
          <div style={{ fontSize: 9, color: "#2a5a2a", marginTop: 2 }}>
            <span style={{ color: "#ffaa00" }}>━ ━</span> Yellow vertical = t = 2π (the answer point) &nbsp;|&nbsp;
            v(2π) = cos(2π) = <span style={{ color: "#ffaa00" }}>1.000</span>
          </div>
        </div>
      </div>

      {/* ── Controls ── */}
      <div style={{
        width: "100%", maxWidth: 880, marginTop: 14,
        background: "rgba(0,0,0,0.35)", border: "1px solid #1a3a1a",
        borderRadius: 6, padding: "12px 16px",
        display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12,
      }}>
        <div style={{ display: "flex", gap: 20, alignItems: "center", flexWrap: "wrap" }}>
          {[
            { key: "A / ←", label: "Step backward in time" },
            { key: "D / →", label: "Step forward in time" },
            { key: "W / ↑", label: "Hold = 3× speed" },
            { key: "S / ↓", label: "Hold = slow (0.4×)" },
          ].map(({ key, label }) => (
            <div key={key} style={{ display: "flex", alignItems: "center", gap: 7 }}>
              <div style={{
                background: "#0d1a0d", border: "1px solid #2a5a2a",
                borderRadius: 3, padding: "2px 8px", fontSize: 10, color: "#00ff88",
              }}>{key}</div>
              <span style={{ fontSize: 10, color: "#3a6a3a" }}>{label}</span>
            </div>
          ))}
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          <button onClick={snapTo2PI} style={{
            background: "rgba(255,170,0,0.12)", border: "1px solid #ffaa00",
            color: "#ffaa00", padding: "5px 14px", borderRadius: 3, cursor: "pointer",
            fontSize: 11, letterSpacing: 1, fontFamily: "'Courier New', monospace",
          }}>
            JUMP → 2π
          </button>
          <button onClick={reset} style={{
            background: "rgba(0,204,255,0.08)", border: "1px solid #00ccff44",
            color: "#00ccff", padding: "5px 14px", borderRadius: 3, cursor: "pointer",
            fontSize: 11, letterSpacing: 1, fontFamily: "'Courier New', monospace",
          }}>
            RESET
          </button>
        </div>
      </div>

      {/* ── Concept explainer ── */}
      <div style={{
        width: "100%", maxWidth: 880, marginTop: 12,
        background: "rgba(0,0,0,0.25)", border: "1px solid #0d2a0d",
        borderRadius: 6, padding: "12px 16px",
        display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 12,
      }}>
        {[
          { icon: "📐", title: "DERIVATIVE = SLOPE", body: "The orange dashed tangent line's slope = instantaneous velocity. Watch it rotate as you move through time." },
          { icon: "🔄", title: "POSITION ↔ VELOCITY", body: "When s(t) peaks, v(t) = 0 (slope is flat). When s(t) is steepest, |v(t)| is maximum. They're 90° out of phase." },
          { icon: "🎯", title: "THE ANSWER", body: "At t=2π: s(2π)=sin(2π)+14=14m. v(2π)=cos(2π)=1 m/s. The car is at its equilibrium, moving forward at full speed." },
        ].map(({ icon, title, body }) => (
          <div key={title} style={{ fontSize: 11, lineHeight: 1.6 }}>
            <div style={{ color: "#00ff88", marginBottom: 4 }}>{icon} {title}</div>
            <div style={{ color: "#3a6a3a" }}>{body}</div>
          </div>
        ))}
      </div>

      <style>{`
        @keyframes fadeIn { from { opacity: 0; transform: scale(0.97); } to { opacity: 1; transform: scale(1); } }
        button:hover { opacity: 0.8; }
      `}</style>
    </div>
  );
}
