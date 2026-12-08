import { useState, useRef, useEffect, useCallback } from 'react'

const COLOR = "#44ddff"
const DIM = "#2a5a6a"
const BG = "#060d10"

const EXAM_PROBLEMS = [
  { label: "P1", desc: "r=4ft, dVdt=6π ft³/min → find dh/dt", r: 4, dVdt: 6, answer: "3/8 ft/min", answerVal: 3/8 },
  { label: "P2", desc: "r=3cm, dVdt=12π cm³/s, V=45π → find h then dh/dt", r: 3, dVdt: 12, hTarget: 5, answer: "h=5cm, dh/dt=4/3 cm/s", answerVal: 4/3 },
]

function lerp(a, b, t) { return a + (b - a) * t }

export default function CylinderFillSim() {
  const [r, setR] = useState(4)
  const [dVdt, setDVdt] = useState(6)
  const [h, setH] = useState(1)
  const [animating, setAnimating] = useState(false)
  const [examMode, setExamMode] = useState(null)
  const [flashAnswer, setFlashAnswer] = useState(false)
  const [hHistory, setHHistory] = useState([])
  const animRef = useRef(null)
  const lastTimeRef = useRef(null)
  const hRef = useRef(h)
  hRef.current = h

  const MAX_H = 12
  const V = Math.PI * r * r * h
  const dHdt = dVdt / (r * r)  // dVdt is in units of π already, so dh/dt = πdVdt/(πr²) = dVdt/r²
  // Actually: dV/dt = π·dVdt (user slider is ×π), so dh/dt = π·dVdt / (π·r²) = dVdt/r²

  const snapToExam = useCallback((idx) => {
    const p = EXAM_PROBLEMS[idx]
    setR(p.r)
    setDVdt(p.dVdt)
    setH(idx === 1 ? p.hTarget : 2)
    setExamMode(idx)
    setAnimating(false)
    setFlashAnswer(true)
    setTimeout(() => setFlashAnswer(false), 2500)
  }, [])

  const startAnimate = () => {
    setAnimating(true)
    lastTimeRef.current = null
    setHHistory([])
  }

  const stopAnimate = () => {
    setAnimating(false)
    if (animRef.current) cancelAnimationFrame(animRef.current)
  }

  const reset = () => {
    stopAnimate()
    setH(1)
    setExamMode(null)
    setHHistory([])
  }

  useEffect(() => {
    if (!animating) {
      if (animRef.current) cancelAnimationFrame(animRef.current)
      return
    }
    const tick = (ts) => {
      if (!lastTimeRef.current) lastTimeRef.current = ts
      const dt = (ts - lastTimeRef.current) / 1000
      lastTimeRef.current = ts
      const newH = Math.min(hRef.current + dHdt * dt * 0.6, MAX_H)
      hRef.current = newH
      setH(newH)
      setHHistory(prev => {
        const next = [...prev, { t: ts / 1000, h: newH }]
        return next.length > 120 ? next.slice(-120) : next
      })
      if (newH >= MAX_H) { setAnimating(false); return }
      animRef.current = requestAnimationFrame(tick)
    }
    animRef.current = requestAnimationFrame(tick)
    return () => { if (animRef.current) cancelAnimationFrame(animRef.current) }
  }, [animating, dHdt])

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'ArrowUp') setH(v => Math.min(v + (e.shiftKey ? 0.5 : 0.1), MAX_H))
      if (e.key === 'ArrowDown') setH(v => Math.max(v - (e.shiftKey ? 0.5 : 0.1), 0.1))
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  // SVG cylinder drawing
  const SVG_W = 220, SVG_H = 300
  const cxL = 55, cxR = 165, cyTop = 30, cyBot = 260
  const totalH = cyBot - cyTop
  const fillFrac = Math.min(h / MAX_H, 1)
  const waterY = cyBot - fillFrac * totalH
  const rx = (cxR - cxL) / 2, cx = (cxL + cxR) / 2
  const ry = rx * 0.28

  // Ripple
  const [ripplePhase, setRipplePhase] = useState(0)
  useEffect(() => {
    let raf
    const loop = () => { setRipplePhase(p => p + 0.08); raf = requestAnimationFrame(loop) }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [])

  // dh/dt vs r graph
  const GRAPH_W = 200, GRAPH_H = 100
  const rMax = 8
  const dhMax = dVdt / (0.5 * 0.5) // at r=0.5
  const toGX = (rv) => 10 + (rv / rMax) * (GRAPH_W - 20)
  const toGY = (dh) => (GRAPH_H - 10) - Math.min(dh / (dVdt * 4), 1) * (GRAPH_H - 20)

  let curvePts = ""
  for (let i = 0; i <= 50; i++) {
    const rv = 0.5 + (rMax - 0.5) * (i / 50)
    const dh = dVdt / (rv * rv)
    const gx = toGX(rv), gy = toGY(dh)
    curvePts += `${i === 0 ? 'M' : 'L'}${gx.toFixed(1)},${gy.toFixed(1)} `
  }
  const dotGX = toGX(r), dotGY = toGY(dHdt)

  // h vs time graph
  const T_W = 200, T_H = 100
  const tMin = hHistory.length > 1 ? hHistory[0].t : 0
  const tMax = hHistory.length > 1 ? Math.max(hHistory[hHistory.length - 1].t, tMin + 1) : 10
  const toTX = (t) => 10 + ((t - tMin) / (tMax - tMin)) * (T_W - 20)
  const toTY = (hv) => (T_H - 10) - (hv / MAX_H) * (T_H - 20)
  let histPts = hHistory.map(({ t, h: hv }) => `${toTX(t).toFixed(1)},${toTY(hv).toFixed(1)}`).join(' ')

  const nearExam = examMode !== null && Math.abs(dHdt - EXAM_PROBLEMS[examMode].answerVal) < 0.05

  return (
    <div style={{
      minHeight: '100vh', background: BG,
      backgroundImage:
        `radial-gradient(ellipse 65% 35% at 50% 0%, rgba(68,221,255,0.07), transparent),` +
        `linear-gradient(rgba(68,221,255,0.012) 1px, transparent 1px),` +
        `linear-gradient(90deg, rgba(68,221,255,0.012) 1px, transparent 1px)`,
      backgroundSize: "auto, 44px 44px, 44px 44px",
      fontFamily: "'Courier New', monospace",
      color: COLOR, padding: 24, boxSizing: 'border-box'
    }}>

      {/* Header */}
      <div style={{ textAlign: 'center', marginBottom: 20 }}>
        <div style={{ fontSize: 9, color: DIM, letterSpacing: 4 }}>CALC 1 · SIM 08 OF 09 · RELATED RATES</div>
        <div style={{ fontSize: 24, fontWeight: 'bold', color: COLOR, letterSpacing: 2, textShadow: `0 0 24px ${COLOR}55` }}>
          CYLINDER FILL SIMULATOR
        </div>
        <div style={{ fontSize: 11, color: '#557788', marginTop: 4 }}>V = πr²h &nbsp;·&nbsp; dV/dt = πr²·dh/dt &nbsp;·&nbsp; r constant</div>
      </div>

      <div style={{ display: 'flex', gap: 20, flexWrap: 'wrap', justifyContent: 'center' }}>

        {/* COLUMN 1 — Cylinder SVG */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ background: 'rgba(68,221,255,0.04)', border: `1px solid ${COLOR}22`, borderRadius: 8, padding: 12 }}>
            <svg width={SVG_W} height={SVG_H} style={{ display: 'block' }}>
              <defs>
                <filter id="cyl-glow">
                  <feGaussianBlur stdDeviation="3" result="blur"/>
                  <feMerge><feMergeNode in="blur"/><feMergeNode in="SourceGraphic"/></feMerge>
                </filter>
                <linearGradient id="waterGrad" x1="0" y1="0" x2="1" y2="0">
                  <stop offset="0%" stopColor="rgba(68,221,255,0.25)"/>
                  <stop offset="50%" stopColor="rgba(68,221,255,0.45)"/>
                  <stop offset="100%" stopColor="rgba(68,221,255,0.25)"/>
                </linearGradient>
                <clipPath id="cylClip">
                  <rect x={cxL} y={cyTop} width={cxR - cxL} height={totalH}/>
                </clipPath>
              </defs>

              {/* Cylinder walls */}
              <rect x={cxL} y={cyTop} width={cxR - cxL} height={totalH}
                fill="none" stroke={`${COLOR}44`} strokeWidth={1.5}
                style={{ filter: `drop-shadow(0 0 6px ${COLOR}33)` }}/>

              {/* Bottom ellipse */}
              <ellipse cx={cx} cy={cyBot} rx={rx} ry={ry}
                fill={`${COLOR}11`} stroke={`${COLOR}55`} strokeWidth={1.5}/>

              {/* Water fill */}
              {h > 0 && (
                <g clipPath="url(#cylClip)">
                  <rect x={cxL} y={waterY} width={cxR - cxL} height={cyBot - waterY}
                    fill="url(#waterGrad)"/>
                  {/* Water surface ellipse */}
                  <ellipse cx={cx} cy={waterY} rx={rx} ry={ry}
                    fill={`${COLOR}33`} stroke={`${COLOR}99`} strokeWidth={1.5}
                    style={{ filter: `drop-shadow(0 0 5px ${COLOR}88)` }}/>
                  {/* Ripple */}
                  {animating && (
                    <ellipse cx={cx} cy={waterY}
                      rx={rx * (0.5 + 0.4 * Math.abs(Math.sin(ripplePhase)))}
                      ry={ry * (0.4 + 0.3 * Math.abs(Math.sin(ripplePhase)))}
                      fill="none" stroke={`${COLOR}55`} strokeWidth={1}
                      opacity={0.6 * (1 - (Math.sin(ripplePhase) + 1) / 2)}/>
                  )}
                </g>
              )}

              {/* Top ellipse outline */}
              <ellipse cx={cx} cy={cyTop} rx={rx} ry={ry}
                fill="none" stroke={`${COLOR}44`} strokeWidth={1.5}/>

              {/* dV/dt arrow — falling water */}
              <g style={{ filter: `drop-shadow(0 0 4px #ff950099)` }}>
                <line x1={cx} y1={0} x2={cx} y2={cyTop - 4} stroke="#ff9500" strokeWidth={2} strokeDasharray="4,3"/>
                <polygon points={`${cx},${cyTop} ${cx - 5},${cyTop - 8} ${cx + 5},${cyTop - 8}`} fill="#ff9500"/>
                <text x={cx + 8} y={14} fill="#ff9500" fontSize={9} fontFamily="Courier New">dV/dt = {dVdt}π</text>
              </g>

              {/* h dimension line — right side */}
              <g stroke={`${COLOR}88`} strokeWidth={1}>
                <line x1={cxR + 14} y1={waterY} x2={cxR + 14} y2={cyBot}/>
                <line x1={cxR + 10} y1={waterY} x2={cxR + 18} y2={waterY}/>
                <line x1={cxR + 10} y1={cyBot} x2={cxR + 18} y2={cyBot}/>
              </g>
              <text x={cxR + 22} y={(waterY + cyBot) / 2 + 4} fill={COLOR} fontSize={10} fontFamily="Courier New">
                h={h.toFixed(2)}
              </text>

              {/* r dimension line — top */}
              <g stroke={`#00d4ff88`} strokeWidth={1}>
                <line x1={cx} y1={cyTop - 14} x2={cxR} y2={cyTop - 14}/>
                <line x1={cx} y1={cyTop - 10} x2={cx} y2={cyTop - 18}/>
                <line x1={cxR} y1={cyTop - 10} x2={cxR} y2={cyTop - 18}/>
              </g>
              <text x={cx + 4} y={cyTop - 18} fill="#00d4ff" fontSize={9} fontFamily="Courier New">r={r}</text>
            </svg>
          </div>

          {/* Buttons */}
          <div style={{ display: 'flex', gap: 8 }}>
            <button onClick={animating ? stopAnimate : startAnimate} style={btnStyle(animating ? '#ff4488' : COLOR)}>
              {animating ? '⏹ STOP' : '▶ FILL'}
            </button>
            <button onClick={reset} style={btnStyle('#557788')}>↺ RESET</button>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {EXAM_PROBLEMS.map((p, i) => (
              <button key={i} onClick={() => snapToExam(i)} style={btnStyle('#ffdd00', '#000')}>
                SNAP {p.label}
              </button>
            ))}
          </div>

          <div style={{ fontSize: 9, color: '#335566', textAlign: 'center' }}>
            ↑↓ arrow keys scrub h &nbsp;·&nbsp; SHIFT = 5×
          </div>
        </div>

        {/* COLUMN 2 — Sliders + HUD */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12, minWidth: 220 }}>

          {/* HUD */}
          <div style={{ background: 'rgba(68,221,255,0.04)', border: `1px solid ${COLOR}22`, borderRadius: 8, padding: 12 }}>
            <div style={{ fontSize: 10, color: DIM, marginBottom: 8, letterSpacing: 2 }}>◈ LIVE GAUGES</div>
            {[
              { label: 'h', val: h.toFixed(3), unit: 'ft/cm', col: COLOR },
              { label: 'r', val: r.toFixed(1), unit: 'ft/cm', col: '#00d4ff' },
              { label: 'V', val: (V / Math.PI).toFixed(3) + 'π', unit: 'ft³', col: '#aa66ff' },
              { label: 'dV/dt', val: dVdt + 'π', unit: 'ft³/min', col: '#ff9500' },
              { label: 'dh/dt', val: dHdt.toFixed(4), unit: 'ft/min', col: '#ff4488' },
            ].map(g => (
              <div key={g.label} style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                <span style={{ color: '#557788', fontSize: 10 }}>{g.label}</span>
                <span style={{ color: g.col, fontWeight: 'bold', fontSize: 12, textShadow: `0 0 8px ${g.col}88` }}>
                  {g.val}
                </span>
              </div>
            ))}
          </div>

          {/* Sliders */}
          <div style={{ background: 'rgba(68,221,255,0.04)', border: `1px solid ${COLOR}22`, borderRadius: 8, padding: 12 }}>
            <div style={{ fontSize: 10, color: DIM, marginBottom: 10, letterSpacing: 2 }}>◈ CONTROLS</div>
            <SliderRow label="r" val={r} min={0.5} max={8} step={0.5} color="#00d4ff"
              onChange={v => { setR(v); setExamMode(null) }} unit="ft"/>
            <SliderRow label="dV/dt (×π)" val={dVdt} min={1} max={20} step={1} color="#ff9500"
              onChange={v => { setDVdt(v); setExamMode(null) }} unit="π ft³/min"/>
            <SliderRow label="h (manual)" val={h} min={0.1} max={MAX_H} step={0.1} color={COLOR}
              onChange={v => { setH(v); setExamMode(null); setAnimating(false) }} unit="ft"/>
          </div>

          {/* Exam answer flash */}
          {flashAnswer && examMode !== null && (
            <div style={{
              background: 'rgba(255,221,0,0.10)', border: '2px solid #ffdd00',
              borderRadius: 8, padding: 12, animation: 'none'
            }}>
              <div style={{ fontSize: 10, color: '#ffdd00', marginBottom: 4, letterSpacing: 2 }}>✓ EXAM ANSWER</div>
              <div style={{ fontSize: 11, color: '#ffdd0099' }}>{EXAM_PROBLEMS[examMode].desc}</div>
              <div style={{ fontSize: 16, color: '#ffdd00', fontWeight: 'bold', marginTop: 4 }}>
                {EXAM_PROBLEMS[examMode].answer}
              </div>
            </div>
          )}

          {/* Insight card */}
          <div style={{ background: 'rgba(68,221,255,0.04)', border: `1px solid ${COLOR}22`, borderRadius: 8, padding: 12 }}>
            <div style={{ fontSize: 10, color: DIM, marginBottom: 6, letterSpacing: 2 }}>◈ r² INSIGHT</div>
            <div style={{ fontSize: 11, color: '#88aabb', lineHeight: 1.6 }}>
              Double r → <span style={{ color: COLOR }}>4× slower rise</span><br/>
              dh/dt ∝ 1/r² — wider cylinder,<br/>
              same flow rate, slower height gain
            </div>
          </div>
        </div>

        {/* COLUMN 3 — Formula panel + Graphs */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12, minWidth: 240 }}>

          {/* Formula panel */}
          <div style={{ background: 'rgba(68,221,255,0.04)', border: `1px solid ${COLOR}22`, borderRadius: 8, padding: 14 }}>
            <div style={{ fontSize: 10, color: DIM, marginBottom: 10, letterSpacing: 2 }}>◈ STEP-BY-STEP SOLUTION</div>
            {[
              { step: '1', label: 'Volume formula', formula: 'V = πr²h' },
              { step: '2', label: 'Differentiate (r constant)', formula: `dV/dt = πr²·(dh/dt)` },
              { step: '3', label: 'Solve for dh/dt', formula: `dh/dt = dV/dt / (πr²)` },
              { step: '4', label: 'Plug in numbers', formula: `dh/dt = ${dVdt}π / (π·${r}²) = ${dVdt}/${r*r} = ${dHdt.toFixed(4)}` },
            ].map(s => (
              <div key={s.step} style={{ marginBottom: 10, paddingLeft: 8, borderLeft: `2px solid ${COLOR}33` }}>
                <div style={{ fontSize: 9, color: '#557788' }}>STEP {s.step} — {s.label}</div>
                <div style={{ fontSize: 12, color: COLOR, marginTop: 2, textShadow: `0 0 8px ${COLOR}44` }}>
                  {s.formula}
                </div>
              </div>
            ))}
            {examMode === 1 && (
              <div style={{ marginTop: 6, padding: 8, background: `${COLOR}11`, borderRadius: 4 }}>
                <div style={{ fontSize: 9, color: '#557788' }}>PROBLEM 2 — Find h first</div>
                <div style={{ fontSize: 11, color: COLOR }}>V=45π → h = 45π/(π·{r}²) = {(45/(r*r)).toFixed(3)} cm</div>
              </div>
            )}
          </div>

          {/* dh/dt vs r graph */}
          <div style={{ background: 'rgba(68,221,255,0.04)', border: `1px solid ${COLOR}22`, borderRadius: 8, padding: 12 }}>
            <div style={{ fontSize: 10, color: DIM, marginBottom: 6, letterSpacing: 2 }}>◈ dh/dt vs r (wider = slower)</div>
            <svg width={GRAPH_W} height={GRAPH_H}>
              <line x1={10} y1={GRAPH_H - 10} x2={GRAPH_W - 5} y2={GRAPH_H - 10} stroke={`${COLOR}33`} strokeWidth={1}/>
              <line x1={10} y1={5} x2={10} y2={GRAPH_H - 10} stroke={`${COLOR}33`} strokeWidth={1}/>
              <path d={curvePts} fill="none" stroke={`${COLOR}88`} strokeWidth={1.5}
                style={{ filter: `drop-shadow(0 0 3px ${COLOR}66)` }}/>
              <circle cx={dotGX} cy={dotGY} r={5} fill={COLOR}
                style={{ filter: `drop-shadow(0 0 6px ${COLOR})` }}/>
              <text x={12} y={GRAPH_H - 12} fill={`${COLOR}55`} fontSize={8}>r →</text>
              <text x={12} y={14} fill={`${COLOR}55`} fontSize={8}>dh/dt ↑</text>
            </svg>
          </div>

          {/* h vs time graph */}
          <div style={{ background: 'rgba(68,221,255,0.04)', border: `1px solid ${COLOR}22`, borderRadius: 8, padding: 12 }}>
            <div style={{ fontSize: 10, color: DIM, marginBottom: 6, letterSpacing: 2 }}>◈ h vs time (slope = dh/dt)</div>
            <svg width={T_W} height={T_H}>
              <line x1={10} y1={T_H - 10} x2={T_W - 5} y2={T_H - 10} stroke={`${COLOR}33`} strokeWidth={1}/>
              <line x1={10} y1={5} x2={10} y2={T_H - 10} stroke={`${COLOR}33`} strokeWidth={1}/>
              {hHistory.length > 1 && (
                <polyline points={histPts} fill="none" stroke={COLOR} strokeWidth={1.5}
                  style={{ filter: `drop-shadow(0 0 3px ${COLOR}88)` }}/>
              )}
              {hHistory.length === 0 && (
                <text x={T_W/2 - 30} y={T_H/2} fill={`${COLOR}33`} fontSize={9}>ANIMATE to trace</text>
              )}
              <text x={12} y={T_H - 12} fill={`${COLOR}55`} fontSize={8}>time →</text>
              <text x={12} y={14} fill={`${COLOR}55`} fontSize={8}>h ↑</text>
            </svg>
          </div>

          {/* Memory anchor */}
          <div style={{ background: 'rgba(68,221,255,0.06)', border: `2px solid ${COLOR}55`, borderRadius: 8, padding: 12 }}>
            <div style={{ fontSize: 9, color: DIM, letterSpacing: 3, marginBottom: 4 }}>◈ MEMORY ANCHOR</div>
            <div style={{ fontSize: 13, color: COLOR, textShadow: `0 0 12px ${COLOR}` }}>
              V=πr²h, r constant
            </div>
            <div style={{ fontSize: 11, color: `${COLOR}99`, marginTop: 4 }}>
              → dV/dt = πr²·dh/dt
            </div>
          </div>
        </div>

      </div>

      {/* Exam reference */}
      <div style={{ marginTop: 20, display: 'flex', gap: 12, flexWrap: 'wrap', justifyContent: 'center' }}>
        {EXAM_PROBLEMS.map((p, i) => (
          <div key={i} style={{
            background: examMode === i ? 'rgba(255,221,0,0.08)' : 'rgba(68,221,255,0.04)',
            border: `1px solid ${examMode === i ? '#ffdd0066' : COLOR + '22'}`,
            borderRadius: 8, padding: 10, minWidth: 220
          }}>
            <div style={{ fontSize: 9, color: '#557788', marginBottom: 4 }}>EXAM {p.label}</div>
            <div style={{ fontSize: 10, color: '#88aabb' }}>{p.desc}</div>
            <div style={{ fontSize: 12, color: '#ffdd00', marginTop: 4, fontWeight: 'bold' }}>→ {p.answer}</div>
          </div>
        ))}
      </div>
    </div>
  )
}

function SliderRow({ label, val, min, max, step, color, onChange, unit }) {
  return (
    <div style={{ marginBottom: 12 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 3 }}>
        <span style={{ fontSize: 10, color: '#557788' }}>{label}</span>
        <span style={{ fontSize: 11, color, fontWeight: 'bold' }}>{val} <span style={{ fontSize: 9, color: '#335566' }}>{unit}</span></span>
      </div>
      <input type="range" min={min} max={max} step={step} value={val}
        onChange={e => onChange(parseFloat(e.target.value))}
        style={{ width: '100%', accentColor: color, cursor: 'pointer' }}/>
    </div>
  )
}

function btnStyle(color, textColor) {
  return {
    background: `${color}22`, border: `1px solid ${color}88`,
    color: textColor || color, padding: '6px 14px', borderRadius: 4,
    fontFamily: "'Courier New', monospace", fontSize: 11, cursor: 'pointer',
    textShadow: `0 0 8px ${color}66`, letterSpacing: 1
  }
}