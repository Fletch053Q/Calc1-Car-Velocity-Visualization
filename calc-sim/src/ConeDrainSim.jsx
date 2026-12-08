import { useState, useRef, useEffect, useCallback } from 'react'

const COLOR = "#88ff44"
const DIM = "#2a3a1a"
const BG = "#060d10"

const EXAM_PROBLEMS = [
  {
    label: "P1",
    desc: "r=4ft when h=8ft (k=1/2), dV/dt=−2 ft³/min, find dh/dt at h=6",
    k: 0.5, dVdt: -2, hSnap: 6,
    answer: "−2/(9π) ≈ −0.0707 ft/min",
    answerVal: -2 / (9 * Math.PI)
  },
  {
    label: "P2",
    desc: "k=1/3, dV/dt=−3π ft³/min, find dh/dt at h=3",
    k: 1/3, dVdt: -3 * Math.PI / Math.PI, dVdtRaw: -3,
    hSnap: 3,
    answer: "dh/dt = −3/(π·(1/3)²·9) = −3 ft/min",
    answerVal: -3
  },
]

export default function ConeDrainSim() {
  const [k, setK] = useState(0.5)         // r/h ratio
  const [dVdtMult, setDVdtMult] = useState(-2)  // dV/dt in ×π units (negative = draining)
  const [h, setH] = useState(8)
  const [animating, setAnimating] = useState(false)
  const [examMode, setExamMode] = useState(null)
  const [flashAnswer, setFlashAnswer] = useState(false)
  const [hHistory, setHHistory] = useState([])
  const animRef = useRef(null)
  const lastTimeRef = useRef(null)
  const hRef = useRef(h)
  hRef.current = h

  const MAX_H = 10
  const r = k * h
  const dVdt_actual = dVdtMult * Math.PI   // actual dV/dt
  // V = (π·k²/3)·h³
  // dV/dt = π·k²·h²·(dh/dt)
  // dh/dt = dV/dt / (π·k²·h²)
  const dHdt = h > 0.01 ? dVdt_actual / (Math.PI * k * k * h * h) : 0
  const V = (Math.PI * k * k / 3) * h * h * h

  const snapToExam = useCallback((idx) => {
    const p = EXAM_PROBLEMS[idx]
    setK(p.k)
    setDVdtMult(p.dVdt)
    setH(p.hSnap)
    setExamMode(idx)
    setAnimating(false)
    setFlashAnswer(true)
    setTimeout(() => setFlashAnswer(false), 2800)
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
    setH(8)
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
      const currentH = hRef.current
      const dhdt = currentH > 0.05 ? dVdt_actual / (Math.PI * k * k * currentH * currentH) : 0
      const newH = Math.max(currentH + dhdt * dt * 0.8, 0.05)
      hRef.current = newH
      setH(newH)
      setHHistory(prev => {
        const next = [...prev, { t: ts / 1000, h: newH }]
        return next.length > 150 ? next.slice(-150) : next
      })
      if (newH <= 0.06) { setAnimating(false); return }
      animRef.current = requestAnimationFrame(tick)
    }
    animRef.current = requestAnimationFrame(tick)
    return () => { if (animRef.current) cancelAnimationFrame(animRef.current) }
  }, [animating, dVdt_actual, k])

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'ArrowUp') setH(v => Math.min(v + (e.shiftKey ? 0.5 : 0.1), MAX_H))
      if (e.key === 'ArrowDown') setH(v => Math.max(v - (e.shiftKey ? 0.5 : 0.1), 0.05))
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  // Ripple phase
  const [ripple, setRipple] = useState(0)
  useEffect(() => {
    let raf
    const loop = () => { setRipple(p => p + 0.07); raf = requestAnimationFrame(loop) }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [])

  // Cone SVG
  const SVG_W = 220, SVG_H = 300
  const coneApexX = 110, coneApexY = 260   // apex at bottom
  const coneMaxHalfWidth = 85
  const coneTopY = 30
  const coneTotalH = coneApexY - coneTopY

  const fillFrac = Math.min(h / MAX_H, 1)
  const waterY = coneApexY - fillFrac * coneTotalH
  const waterHalfW = fillFrac * coneMaxHalfWidth
  const ry = waterHalfW * 0.25

  // Similar triangles: at water level y, half-width = (coneApexY - y)/coneTotalH * coneMaxHalfWidth

  // dh/dt vs h graph
  const G_W = 200, G_H = 100
  const hArr = Array.from({ length: 80 }, (_, i) => 0.2 + (MAX_H - 0.2) * (i / 79))
  const dhArr = hArr.map(hv => dVdt_actual / (Math.PI * k * k * hv * hv))
  const dhMin = Math.max(...dhArr.map(Math.abs)) * -1.1
  const dhMax2 = 0.5
  const toGX = (hv) => 10 + (hv / MAX_H) * (G_W - 20)
  const toGY = (dh) => {
    const dMax = Math.abs(dVdt_actual / (Math.PI * k * k * 0.2 * 0.2))
    return (G_H - 10) - ((dh - dhMin) / (0 - dhMin)) * (G_H - 20)
  }
  // y: 0 at top, G_H-10 at bottom; dh/dt is negative, at h→0 → -∞
  const toGY2 = (dh) => {
    const dAbsMax = Math.abs(dVdt_actual / (Math.PI * k * k * 0.2 * 0.2))
    const norm = Math.max(0, Math.min(1, Math.abs(dh) / dAbsMax))
    return (G_H - 12) - norm * (G_H - 22)
  }
  let curvePts = ""
  hArr.forEach((hv, i) => {
    const dh = Math.abs(dVdt_actual / (Math.PI * k * k * hv * hv))
    const gx = toGX(hv)
    const gy = toGY2(dh * -1)
    curvePts += `${i === 0 ? 'M' : 'L'}${gx.toFixed(1)},${gy.toFixed(1)} `
  })
  const dotGX = toGX(Math.max(h, 0.2))
  const dotGY = toGY2(dHdt)

  // h vs time graph
  const T_W = 200, T_H = 100
  const tMin = hHistory.length > 1 ? hHistory[0].t : 0
  const tMax = hHistory.length > 1 ? Math.max(hHistory[hHistory.length - 1].t, tMin + 1) : 10
  const toTX = (t) => 10 + ((t - tMin) / (tMax - tMin)) * (T_W - 20)
  const toTY = (hv) => (T_H - 10) - (hv / MAX_H) * (T_H - 20)
  const histPts = hHistory.map(({ t, h: hv }) => `${toTX(t).toFixed(1)},${toTY(hv).toFixed(1)}`).join(' ')

  return (
    <div style={{
      minHeight: '100vh', background: BG,
      backgroundImage:
        `radial-gradient(ellipse 65% 35% at 50% 0%, rgba(136,255,68,0.04), transparent),` +
        `linear-gradient(rgba(136,255,68,0.012) 1px, transparent 1px),` +
        `linear-gradient(90deg, rgba(136,255,68,0.012) 1px, transparent 1px)`,
      backgroundSize: "auto, 44px 44px, 44px 44px",
      fontFamily: "'Courier New', monospace",
      color: COLOR, padding: 24, boxSizing: 'border-box'
    }}>

      {/* Header */}
      <div style={{ textAlign: 'center', marginBottom: 20 }}>
        <div style={{ fontSize: 9, color: DIM, letterSpacing: 4 }}>CALC 1 · SIM 09 OF 09 · RELATED RATES</div>
        <div style={{ fontSize: 24, fontWeight: 'bold', color: COLOR, letterSpacing: 2, textShadow: `0 0 24px ${COLOR}55` }}>
          CONE DRAIN SIMULATOR
        </div>
        <div style={{ fontSize: 11, color: '#335522', marginTop: 4 }}>
          r=kh (similar Δ) → V=(πk²/3)h³ → dV/dt=πk²h²·dh/dt
        </div>
      </div>

      <div style={{ display: 'flex', gap: 20, flexWrap: 'wrap', justifyContent: 'center' }}>

        {/* COLUMN 1 — Cone SVG + Similar triangles */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>

          <div style={{ display: 'flex', gap: 10 }}>
            {/* Main cone SVG */}
            <div style={{ background: 'rgba(136,255,68,0.04)', border: `1px solid ${COLOR}22`, borderRadius: 8, padding: 10 }}>
              <svg width={SVG_W} height={SVG_H}>
                <defs>
                  <linearGradient id="waterGreenGrad" x1="0" y1="0" x2="1" y2="0">
                    <stop offset="0%" stopColor="rgba(136,255,68,0.15)"/>
                    <stop offset="50%" stopColor="rgba(136,255,68,0.35)"/>
                    <stop offset="100%" stopColor="rgba(136,255,68,0.15)"/>
                  </linearGradient>
                  <clipPath id="coneClip">
                    <polygon points={`${coneApexX},${coneApexY} ${coneApexX - coneMaxHalfWidth},${coneTopY} ${coneApexX + coneMaxHalfWidth},${coneTopY}`}/>
                  </clipPath>
                </defs>

                {/* Cone outline */}
                <polygon
                  points={`${coneApexX},${coneApexY} ${coneApexX - coneMaxHalfWidth},${coneTopY} ${coneApexX + coneMaxHalfWidth},${coneTopY}`}
                  fill="none" stroke={`${COLOR}44`} strokeWidth={1.5}
                  style={{ filter: `drop-shadow(0 0 6px ${COLOR}33)` }}/>

                {/* Top ellipse */}
                <ellipse cx={coneApexX} cy={coneTopY} rx={coneMaxHalfWidth} ry={coneMaxHalfWidth * 0.25}
                  fill="none" stroke={`${COLOR}33`} strokeWidth={1}/>

                {/* Water fill */}
                {h > 0.1 && (
                  <g clipPath="url(#coneClip)">
                    {/* Water body */}
                    <polygon
                      points={`${coneApexX},${coneApexY} ${coneApexX - waterHalfW},${waterY} ${coneApexX + waterHalfW},${waterY}`}
                      fill="url(#waterGreenGrad)"/>
                    {/* Water surface ellipse */}
                    <ellipse cx={coneApexX} cy={waterY} rx={waterHalfW} ry={Math.max(ry, 1)}
                      fill={`${COLOR}22`} stroke={`${COLOR}99`} strokeWidth={1.5}
                      style={{ filter: `drop-shadow(0 0 5px ${COLOR}88)` }}/>
                    {/* Ripple */}
                    {animating && (
                      <ellipse cx={coneApexX} cy={waterY}
                        rx={waterHalfW * (0.5 + 0.4 * Math.abs(Math.sin(ripple)))}
                        ry={Math.max(ry * 0.7, 1)}
                        fill="none" stroke={`${COLOR}44`} strokeWidth={1}
                        opacity={0.5 * (1 - Math.abs(Math.sin(ripple)))}/>
                    )}
                  </g>
                )}

                {/* dV/dt drain arrow at bottom */}
                <g style={{ filter: `drop-shadow(0 0 4px #ff950099)` }}>
                  <line x1={coneApexX} y1={coneApexY} x2={coneApexX} y2={SVG_H - 10} stroke="#ff9500" strokeWidth={2} strokeDasharray="4,3"/>
                  <polygon points={`${coneApexX},${SVG_H - 4} ${coneApexX - 5},${SVG_H - 14} ${coneApexX + 5},${SVG_H - 14}`} fill="#ff9500"/>
                  <text x={coneApexX + 8} y={SVG_H - 8} fill="#ff9500" fontSize={8} fontFamily="Courier New">dV/dt={dVdtMult.toFixed(1)}π</text>
                </g>

                {/* h dimension — right side */}
                {h > 0.3 && <>
                  <line x1={coneApexX + waterHalfW + 12} y1={waterY} x2={coneApexX + waterHalfW + 12} y2={coneApexY}
                    stroke={`${COLOR}88`} strokeWidth={1}/>
                  <line x1={coneApexX + waterHalfW + 8} y1={waterY} x2={coneApexX + waterHalfW + 16} y2={waterY}
                    stroke={`${COLOR}88`} strokeWidth={1}/>
                  <line x1={coneApexX + waterHalfW + 8} y1={coneApexY} x2={coneApexX + waterHalfW + 16} y2={coneApexY}
                    stroke={`${COLOR}88`} strokeWidth={1}/>
                  <text x={coneApexX + waterHalfW + 18} y={(waterY + coneApexY) / 2 + 4}
                    fill={COLOR} fontSize={9} fontFamily="Courier New">h={h.toFixed(2)}</text>
                </>}

                {/* r dimension — horizontal at water surface */}
                {waterHalfW > 5 && <>
                  <line x1={coneApexX - waterHalfW} y1={waterY - 10} x2={coneApexX} y2={waterY - 10}
                    stroke={`#00d4ff88`} strokeWidth={1}/>
                  <line x1={coneApexX - waterHalfW} y1={waterY - 6} x2={coneApexX - waterHalfW} y2={waterY - 14}
                    stroke="#00d4ff88" strokeWidth={1}/>
                  <line x1={coneApexX} y1={waterY - 6} x2={coneApexX} y2={waterY - 14}
                    stroke="#00d4ff88" strokeWidth={1}/>
                  <text x={coneApexX - waterHalfW/2 - 12} y={waterY - 14}
                    fill="#00d4ff" fontSize={9} fontFamily="Courier New">r={r.toFixed(2)}</text>
                </>}
              </svg>
            </div>

            {/* Similar triangles panel */}
            <div style={{ background: 'rgba(136,255,68,0.04)', border: `1px solid ${COLOR}22`, borderRadius: 8, padding: 10, minWidth: 130 }}>
              <div style={{ fontSize: 9, color: DIM, marginBottom: 6, letterSpacing: 2 }}>SIMILAR Δ</div>
              <svg width={120} height={200}>
                {/* Big triangle (full cone) */}
                <polygon points="60,190 10,20 110,20"
                  fill="none" stroke={`${COLOR}44`} strokeWidth={1.5}/>
                {/* Small triangle (water cross-section) */}
                {(() => {
                  const sf = h / MAX_H
                  const hw = sf * 50
                  return (
                    <polygon
                      points={`60,190 ${60 - hw},${190 - sf * 170} ${60 + hw},${190 - sf * 170}`}
                      fill={`${COLOR}11`} stroke={COLOR} strokeWidth={1.5}
                      style={{ filter: `drop-shadow(0 0 4px ${COLOR}66)` }}/>
                  )
                })()}
                {/* Labels */}
                <text x={65} y={105} fill="#00d4ff" fontSize={8} fontFamily="Courier New">r={r.toFixed(2)}</text>
                <text x={65} y={145} fill={COLOR} fontSize={8} fontFamily="Courier New">h={h.toFixed(2)}</text>

                {/* Ratio line */}
                <line x1={60} y1={20} x2={60} y2={190} stroke={`${COLOR}22`} strokeWidth={1} strokeDasharray="3,2"/>

                {/* k label */}
                <text x={2} y={195} fill={`${COLOR}88`} fontSize={7} fontFamily="Courier New">r/h={k.toFixed(3)}</text>
              </svg>
              <div style={{ fontSize: 10, color: COLOR, textAlign: 'center', marginTop: 4 }}>
                r = {k.toFixed(2)}h
              </div>
            </div>
          </div>

          {/* Buttons */}
          <div style={{ display: 'flex', gap: 8 }}>
            <button onClick={animating ? stopAnimate : startAnimate} style={btnStyle(animating ? '#ff4488' : COLOR)}>
              {animating ? '⏹ STOP' : '▶ DRAIN'}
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
          <div style={{ fontSize: 9, color: '#335522', textAlign: 'center' }}>
            ↑↓ arrow keys scrub h &nbsp;·&nbsp; SHIFT = 5×
          </div>
        </div>

        {/* COLUMN 2 — HUD + Sliders */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12, minWidth: 220 }}>

          {/* HUD */}
          <div style={{ background: 'rgba(136,255,68,0.04)', border: `1px solid ${COLOR}22`, borderRadius: 8, padding: 12 }}>
            <div style={{ fontSize: 10, color: DIM, marginBottom: 8, letterSpacing: 2 }}>◈ LIVE GAUGES</div>
            {[
              { label: 'h', val: h.toFixed(3), unit: 'ft', col: COLOR },
              { label: 'r = kh', val: r.toFixed(3), unit: 'ft', col: '#00d4ff' },
              { label: 'V', val: (V / Math.PI).toFixed(4) + 'π', unit: 'ft³', col: '#aa66ff' },
              { label: 'dV/dt', val: dVdtMult.toFixed(1) + 'π', unit: 'ft³/min', col: '#ff9500' },
              { label: 'dh/dt', val: dHdt.toFixed(5), unit: 'ft/min', col: '#ff4488' },
            ].map(g => (
              <div key={g.label} style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                <span style={{ fontSize: 10, color: '#557788' }}>{g.label}</span>
                <span style={{ fontSize: 12, color: g.col, fontWeight: 'bold', textShadow: `0 0 8px ${g.col}88` }}>
                  {g.val}
                </span>
              </div>
            ))}
          </div>

          {/* Sliders */}
          <div style={{ background: 'rgba(136,255,68,0.04)', border: `1px solid ${COLOR}22`, borderRadius: 8, padding: 12 }}>
            <div style={{ fontSize: 10, color: DIM, marginBottom: 10, letterSpacing: 2 }}>◈ CONTROLS</div>
            <SliderRow label="k = r/h" val={k} min={0.1} max={1} step={0.05} color="#00d4ff"
              onChange={v => { setK(v); setExamMode(null) }} unit="ratio"/>
            <SliderRow label="dV/dt (×π)" val={dVdtMult} min={-20} max={-0.1} step={0.5} color="#ff9500"
              onChange={v => { setDVdtMult(v); setExamMode(null) }} unit="π ft³/min"/>
            <SliderRow label="h (manual)" val={h} min={0.1} max={MAX_H} step={0.05} color={COLOR}
              onChange={v => { setH(v); setExamMode(null); setAnimating(false) }} unit="ft"/>
          </div>

          {/* Exam answer flash */}
          {flashAnswer && examMode !== null && (
            <div style={{
              background: 'rgba(255,221,0,0.10)', border: '2px solid #ffdd00',
              borderRadius: 8, padding: 12
            }}>
              <div style={{ fontSize: 10, color: '#ffdd00', marginBottom: 4, letterSpacing: 2 }}>✓ EXAM ANSWER</div>
              <div style={{ fontSize: 10, color: '#ffdd0099' }}>{EXAM_PROBLEMS[examMode].desc}</div>
              <div style={{ fontSize: 15, color: '#ffdd00', fontWeight: 'bold', marginTop: 4 }}>
                {EXAM_PROBLEMS[examMode].answer}
              </div>
            </div>
          )}

          {/* Blowup insight */}
          <div style={{ background: 'rgba(136,255,68,0.04)', border: `1px solid ${COLOR}22`, borderRadius: 8, padding: 12 }}>
            <div style={{ fontSize: 10, color: DIM, marginBottom: 6, letterSpacing: 2 }}>◈ THE BLOWUP</div>
            <div style={{ fontSize: 11, color: '#88aabb', lineHeight: 1.6 }}>
              As h → 0: <span style={{ color: '#ff4488' }}>dh/dt → −∞</span><br/>
              Cone cross-section shrinks → same drain rate moves level <span style={{ color: COLOR }}>catastrophically fast</span><br/>
              (opposite of cylinder!)
            </div>
          </div>

          {/* Memory anchor */}
          <div style={{ background: 'rgba(136,255,68,0.06)', border: `2px solid ${COLOR}55`, borderRadius: 8, padding: 12 }}>
            <div style={{ fontSize: 9, color: DIM, letterSpacing: 3, marginBottom: 4 }}>◈ MEMORY ANCHOR</div>
            <div style={{ fontSize: 12, color: COLOR, textShadow: `0 0 12px ${COLOR}` }}>
              Similar Δ → r=kh first
            </div>
            <div style={{ fontSize: 11, color: `${COLOR}99`, marginTop: 4 }}>
              → V=(πk²/3)h³
            </div>
            <div style={{ fontSize: 11, color: `${COLOR}77`, marginTop: 2 }}>
              → dh/dt = dV/dt/(πk²h²)
            </div>
          </div>
        </div>

        {/* COLUMN 3 — Formula panel + Graphs */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12, minWidth: 240 }}>

          {/* Formula panel */}
          <div style={{ background: 'rgba(136,255,68,0.04)', border: `1px solid ${COLOR}22`, borderRadius: 8, padding: 14 }}>
            <div style={{ fontSize: 10, color: DIM, marginBottom: 10, letterSpacing: 2 }}>◈ STEP-BY-STEP SOLUTION</div>
            {[
              { step: '1', label: 'Start with cone volume', formula: 'V = (1/3)πr²h' },
              { step: '2', label: 'Sub similar triangles: r = kh', formula: `V = (π·k²/3)·h³  [k=${k.toFixed(2)}]` },
              { step: '3', label: 'Differentiate', formula: `dV/dt = π·k²·h²·(dh/dt)` },
              { step: '4', label: 'Solve for dh/dt', formula: `dh/dt = dV/dt / (π·k²·h²)` },
              { step: '5', label: 'Plug in numbers', formula: `dh/dt = ${dVdtMult.toFixed(2)}π / (π·${k.toFixed(2)}²·${h.toFixed(2)}²) = ${dHdt.toFixed(4)}` },
            ].map(s => (
              <div key={s.step} style={{ marginBottom: 10, paddingLeft: 8, borderLeft: `2px solid ${COLOR}33` }}>
                <div style={{ fontSize: 9, color: '#335522' }}>STEP {s.step} — {s.label}</div>
                <div style={{ fontSize: 11, color: COLOR, marginTop: 2, textShadow: `0 0 8px ${COLOR}33` }}>
                  {s.formula}
                </div>
              </div>
            ))}
          </div>

          {/* dh/dt vs h graph — blowup at h→0 */}
          <div style={{ background: 'rgba(136,255,68,0.04)', border: `1px solid ${COLOR}22`, borderRadius: 8, padding: 12 }}>
            <div style={{ fontSize: 10, color: DIM, marginBottom: 6, letterSpacing: 2 }}>◈ |dh/dt| vs h (BLOWUP at h→0)</div>
            <svg width={G_W} height={G_H}>
              <line x1={10} y1={G_H - 10} x2={G_W - 5} y2={G_H - 10} stroke={`${COLOR}33`} strokeWidth={1}/>
              <line x1={10} y1={5} x2={10} y2={G_H - 10} stroke={`${COLOR}33`} strokeWidth={1}/>
              <path d={curvePts} fill="none" stroke={`${COLOR}88`} strokeWidth={1.5}
                style={{ filter: `drop-shadow(0 0 3px ${COLOR}66)` }}/>
              {h >= 0.2 && (
                <circle cx={dotGX} cy={Math.max(5, Math.min(dotGY, G_H - 12))} r={5} fill={COLOR}
                  style={{ filter: `drop-shadow(0 0 6px ${COLOR})` }}/>
              )}
              <text x={12} y={G_H - 12} fill={`${COLOR}55`} fontSize={8}>h →</text>
              <text x={12} y={14} fill={`#ff4488`} fontSize={8}>|dh/dt|↑ ∞</text>
              {/* Blowup arrow label */}
              <text x={15} y={30} fill="#ff4488" fontSize={7}>← blowup</text>
            </svg>
          </div>

          {/* h vs time */}
          <div style={{ background: 'rgba(136,255,68,0.04)', border: `1px solid ${COLOR}22`, borderRadius: 8, padding: 12 }}>
            <div style={{ fontSize: 10, color: DIM, marginBottom: 6, letterSpacing: 2 }}>◈ h vs time (nonlinear drain)</div>
            <svg width={T_W} height={T_H}>
              <line x1={10} y1={T_H - 10} x2={T_W - 5} y2={T_H - 10} stroke={`${COLOR}33`} strokeWidth={1}/>
              <line x1={10} y1={5} x2={10} y2={T_H - 10} stroke={`${COLOR}33`} strokeWidth={1}/>
              {hHistory.length > 1 && (
                <polyline points={histPts} fill="none" stroke={COLOR} strokeWidth={1.5}
                  style={{ filter: `drop-shadow(0 0 3px ${COLOR}88)` }}/>
              )}
              {hHistory.length === 0 && (
                <text x={T_W / 2 - 35} y={T_H / 2} fill={`${COLOR}33`} fontSize={9}>ANIMATE to trace</text>
              )}
              <text x={12} y={T_H - 12} fill={`${COLOR}55`} fontSize={8}>time →</text>
              <text x={12} y={14} fill={`${COLOR}55`} fontSize={8}>h ↑ (gets steeper)</text>
            </svg>
          </div>
        </div>
      </div>

      {/* Exam reference */}
      <div style={{ marginTop: 20, display: 'flex', gap: 12, flexWrap: 'wrap', justifyContent: 'center' }}>
        {EXAM_PROBLEMS.map((p, i) => (
          <div key={i} style={{
            background: examMode === i ? 'rgba(255,221,0,0.08)' : 'rgba(136,255,68,0.04)',
            border: `1px solid ${examMode === i ? '#ffdd0066' : COLOR + '22'}`,
            borderRadius: 8, padding: 10, minWidth: 240
          }}>
            <div style={{ fontSize: 9, color: '#335522', marginBottom: 4 }}>EXAM {p.label}</div>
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
        <span style={{ fontSize: 11, color, fontWeight: 'bold' }}>
          {typeof val === 'number' ? val.toFixed(Math.abs(val) < 1 ? 3 : 2) : val}{' '}
          <span style={{ fontSize: 9, color: '#335522' }}>{unit}</span>
        </span>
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
    textShadow: textColor ? 'none' : `0 0 8px ${color}66`, letterSpacing: 1
  }
}