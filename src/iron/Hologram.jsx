import { useCallback, useEffect, useRef, useState } from 'react'
import { blip } from '../lib/sfx'
import { reducedMotion } from './shared'

const TAU = Math.PI * 2
const ARC = '95, 244, 255'
const GOLD = '242, 181, 68'

/** Evenly spread n points over a unit sphere (Fibonacci lattice). */
function spherePoints(n) {
  const golden = Math.PI * (3 - Math.sqrt(5))
  return Array.from({ length: n }, (_, i) => {
    const y = 1 - (i / Math.max(1, n - 1)) * 2
    const r = Math.sqrt(1 - y * y)
    const t = golden * i
    return [Math.cos(t) * r, y, Math.sin(t) * r]
  })
}

function rotate([x, y, z], rx, ry) {
  const cy = Math.cos(ry)
  const sy = Math.sin(ry)
  const x1 = x * cy + z * sy
  const z1 = -x * sy + z * cy
  const cx = Math.cos(rx)
  const sx = Math.sin(rx)
  return [x1, y * cx - z1 * sx, y * sx + z1 * cx]
}

const HAND_HINTS = {
  idle: 'Rotate it with your hand through the webcam. Video stays on your device.',
  camera: 'Waiting for camera permission…',
  loading: 'Loading hand tracking (about 23 MB, first time only)…',
  on: 'Pinch thumb and index finger, then move your hand to spin the globe.',
  denied: 'Camera access was blocked. Allow it in your browser to use hand control.',
  error: 'Hand tracking could not start on this device.',
}

/**
 * Rotating holographic globe of skills. Drag (mouse / touch) or, once
 * enabled, pinch-and-move with a hand in front of the webcam.
 */
export function Hologram({ skills }) {
  const canvasRef = useRef(null)
  const videoRef = useRef(null)
  const overlayRef = useRef(null)
  const motion = useRef({ rx: -0.35, ry: 0, vx: 0, vy: 0.0025, hand: null, grabbing: false })
  const stopHand = useRef(null)
  const [hand, setHand] = useState('idle')
  const [handSeen, setHandSeen] = useState(false)
  const canUseCamera = typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getUserMedia

  /* ——— Render loop ——— */
  useEffect(() => {
    const canvas = canvasRef.current
    const ctx = canvas.getContext('2d')
    const points = spherePoints(skills.length)
    const still = reducedMotion()
    const m = motion.current
    if (still) m.vy = 0

    let w = 0
    let h = 0
    let raf = 0
    let visible = true

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      w = canvas.clientWidth
      h = canvas.clientHeight
      canvas.width = w * dpr
      canvas.height = h * dpr
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }
    resize()
    const ro = new ResizeObserver(resize)
    ro.observe(canvas)

    const project = (p, R, cx, cy) => {
      const persp = 3.2 / (3.2 - p[2])
      return [cx + p[0] * R * persp, cy - p[1] * R * persp, persp]
    }

    const ring = (pts, R, cx, cy) => {
      for (let i = 0; i < pts.length - 1; i++) {
        const a = rotate(pts[i], m.rx, m.ry)
        const b = rotate(pts[i + 1], m.rx, m.ry)
        const [x1, y1] = project(a, R, cx, cy)
        const [x2, y2] = project(b, R, cx, cy)
        const depth = (a[2] + b[2]) / 2
        ctx.strokeStyle = `rgba(${ARC}, ${0.05 + (depth + 1) * 0.08})`
        ctx.beginPath()
        ctx.moveTo(x1, y1)
        ctx.lineTo(x2, y2)
        ctx.stroke()
      }
    }

    const SEG = 48
    const lat = [-0.66, -0.33, 0, 0.33, 0.66].map((y) => {
      const r = Math.sqrt(1 - y * y)
      return Array.from({ length: SEG + 1 }, (_, i) => [Math.cos((i / SEG) * TAU) * r, y, Math.sin((i / SEG) * TAU) * r])
    })
    const lon = Array.from({ length: 6 }, (_, k) => {
      const a = (k / 6) * Math.PI
      return Array.from({ length: SEG + 1 }, (_, i) => {
        const t = (i / SEG) * TAU
        return [Math.cos(t) * Math.cos(a), Math.sin(t), Math.cos(t) * Math.sin(a)]
      })
    })

    const draw = () => {
      raf = 0
      if (!m.grabbing) {
        m.ry += m.vy
        m.rx += m.vx
        // Ease back toward a gentle idle spin after a fling.
        const idle = still ? 0 : 0.0025
        m.vy += (idle - m.vy) * 0.02
        m.vx *= 0.94
      }
      m.rx = Math.max(-1.2, Math.min(1.2, m.rx))

      const cx = w / 2
      const cy = h / 2
      const R = Math.min(w, h) * 0.36
      ctx.clearRect(0, 0, w, h)

      // Core glow
      const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, R * 1.25)
      g.addColorStop(0, `rgba(${ARC}, 0.16)`)
      g.addColorStop(0.6, `rgba(${ARC}, 0.04)`)
      g.addColorStop(1, 'transparent')
      ctx.fillStyle = g
      ctx.fillRect(0, 0, w, h)

      ctx.lineWidth = 1
      lat.forEach((p) => ring(p, R, cx, cy))
      lon.forEach((p) => ring(p, R, cx, cy))

      // Skill nodes, back to front
      const nodes = points
        .map((p, i) => {
          const r = rotate(p, m.rx, m.ry)
          const [x, y, s] = project(r, R, cx, cy)
          return { x, y, s, z: r[2], label: skills[i] }
        })
        .sort((a, b) => a.z - b.z)

      for (const n of nodes) {
        const front = (n.z + 1) / 2
        const hot = m.hand && Math.hypot(n.x - m.hand.x * w, n.y - m.hand.y * h) < 40
        const rgb = hot ? GOLD : ARC
        ctx.fillStyle = `rgba(${rgb}, ${0.25 + front * 0.75})`
        ctx.beginPath()
        ctx.arc(n.x, n.y, 2 + front * 2.2, 0, TAU)
        ctx.fill()
        ctx.font = `${hot ? 600 : 400} ${Math.round(10 + front * 5)}px 'JetBrains Mono', ui-monospace, monospace`
        ctx.fillStyle = `rgba(${hot ? GOLD : '232, 246, 255'}, ${0.15 + front * 0.85})`
        ctx.fillText(n.label, n.x + 8, n.y + 4)
      }

      // Hand cursor
      if (m.hand) {
        const hx = m.hand.x * w
        const hy = m.hand.y * h
        ctx.strokeStyle = `rgba(${m.grabbing ? GOLD : ARC}, 0.9)`
        ctx.lineWidth = 1.5
        ctx.beginPath()
        ctx.arc(hx, hy, m.grabbing ? 10 : 16, 0, TAU)
        ctx.stroke()
      }

      if (visible && !document.hidden) raf = requestAnimationFrame(draw)
    }

    const kick = () => {
      if (!raf) raf = requestAnimationFrame(draw)
    }
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting
      if (visible) kick()
    })
    io.observe(canvas)
    document.addEventListener('visibilitychange', kick)
    motion.current.kick = kick
    kick()

    return () => {
      cancelAnimationFrame(raf)
      ro.disconnect()
      io.disconnect()
      document.removeEventListener('visibilitychange', kick)
    }
  }, [skills])

  /* ——— Pointer drag ——— */
  useEffect(() => {
    const canvas = canvasRef.current
    const m = motion.current
    let last = null

    const down = (e) => {
      last = { x: e.clientX, y: e.clientY }
      m.grabbing = true
      canvas.setPointerCapture(e.pointerId)
    }
    const move = (e) => {
      if (!last) return
      const dx = e.clientX - last.x
      const dy = e.clientY - last.y
      last = { x: e.clientX, y: e.clientY }
      m.ry += dx * 0.008
      m.rx += dy * 0.008
      m.vy = dx * 0.008
      m.vx = dy * 0.008
      m.kick?.()
    }
    const up = () => {
      last = null
      m.grabbing = false
    }

    canvas.addEventListener('pointerdown', down)
    canvas.addEventListener('pointermove', move)
    canvas.addEventListener('pointerup', up)
    canvas.addEventListener('pointercancel', up)
    return () => {
      canvas.removeEventListener('pointerdown', down)
      canvas.removeEventListener('pointermove', move)
      canvas.removeEventListener('pointerup', up)
      canvas.removeEventListener('pointercancel', up)
    }
  }, [])

  /* ——— Hand control ——— */
  const onLandmarks = useCallback((lm) => {
    const m = motion.current
    const overlay = overlayRef.current
    const octx = overlay?.getContext('2d')
    if (octx) octx.clearRect(0, 0, overlay.width, overlay.height)

    if (!lm) {
      m.hand = null
      m.grabbing = false
      m.lastPalm = null
      setHandSeen(false)
      return
    }
    setHandSeen(true)

    // Mirror x so moving your hand right moves the cursor right.
    const palmIds = [0, 5, 9, 13, 17]
    const palm = {
      x: 1 - palmIds.reduce((s, i) => s + lm[i].x, 0) / palmIds.length,
      y: palmIds.reduce((s, i) => s + lm[i].y, 0) / palmIds.length,
    }
    const size = Math.hypot(lm[0].x - lm[9].x, lm[0].y - lm[9].y) || 1
    const pinch = Math.hypot(lm[4].x - lm[8].x, lm[4].y - lm[8].y) / size

    // Hysteresis so the grab doesn't flicker at the threshold.
    const grabbing = m.grabbing ? pinch < 0.5 : pinch < 0.32
    if (grabbing && !m.grabbing) blip()
    if (grabbing && m.lastPalm) {
      const dx = palm.x - m.lastPalm.x
      const dy = palm.y - m.lastPalm.y
      m.ry += dx * 5
      m.rx += dy * 5
      m.vy = dx * 5
      m.vx = dy * 5
    }
    m.grabbing = grabbing
    m.lastPalm = palm
    m.hand = palm
    m.kick?.()

    if (octx) {
      octx.fillStyle = grabbing ? 'rgb(242, 181, 68)' : 'rgb(95, 244, 255)'
      for (const p of lm) {
        octx.beginPath()
        octx.arc((1 - p.x) * overlay.width, p.y * overlay.height, 2.5, 0, TAU)
        octx.fill()
      }
    }
  }, [])

  const stopHandControl = useCallback(() => {
    stopHand.current?.()
    stopHand.current = null
    motion.current.hand = null
    motion.current.grabbing = false
    setHandSeen(false)
    setHand('idle')
  }, [])

  const startHandControl = useCallback(async () => {
    setHand('camera')
    try {
      const { startHandTracking } = await import('./gesture.js')
      stopHand.current = await startHandTracking({
        video: videoRef.current,
        onLandmarks,
        onLoading: () => setHand('loading'),
      })
      setHand('on')
    } catch (err) {
      setHand(err?.name === 'NotAllowedError' ? 'denied' : 'error')
    }
  }, [onLandmarks])

  useEffect(() => () => stopHand.current?.(), [])

  return (
    <div className="holo">
      <canvas
        ref={canvasRef}
        className="holo__canvas"
        role="img"
        aria-label={`Rotating hologram of ${skills.length} skills: ${skills.join(', ')}`}
      />
      <div className="holo__hud" aria-hidden="true">
        <span>Holo-SKL // {skills.length} nodes</span>
        <span>{hand === 'on' ? (handSeen ? 'Hand locked' : 'Show your hand') : 'Drag to rotate'}</span>
      </div>

      {canUseCamera && (
        <div className="holo__gesture">
          <button
            type="button"
            className="btn btn--ghost holo__btn"
            onClick={hand === 'on' ? stopHandControl : startHandControl}
            disabled={hand === 'camera' || hand === 'loading'}
            aria-pressed={hand === 'on'}
          >
            {hand === 'on' ? 'Turn off hand control' : 'Enable hand control'}
          </button>
          <p className="holo__hint" aria-live="polite">
            {HAND_HINTS[hand]}
          </p>
          <div className="holo__cam" hidden={hand !== 'on'}>
            <video ref={videoRef} playsInline muted />
            <canvas ref={overlayRef} width="160" height="120" />
          </div>
        </div>
      )}
    </div>
  )
}
