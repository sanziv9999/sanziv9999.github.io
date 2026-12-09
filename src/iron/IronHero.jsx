import { useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import './iron.css'

const FONT_HREF =
  'https://fonts.googleapis.com/css2?family=Orbitron:wght@500;700;900&family=JetBrains+Mono:wght@400;600&display=swap'

if (typeof document !== 'undefined' && !document.querySelector('link[data-iron-fonts]')) {
  const link = document.createElement('link')
  link.rel = 'stylesheet'
  link.href = FONT_HREF
  link.dataset.ironFonts = ''
  document.head.appendChild(link)
}

const pad = (n) => String(Math.max(0, Math.round(n))).padStart(4, '0')

/** Targeting crosshair that follows the pointer while it is over the hero. */
function Crosshair() {
  const ref = useRef(null)
  const coordsRef = useRef(null)

  useEffect(() => {
    const mq = window.matchMedia('(pointer: fine) and (prefers-reduced-motion: no-preference)')
    if (!mq.matches) return undefined

    const el = ref.current
    let raf = 0
    let x = 0
    let y = 0
    let active = false

    const setActive = (on) => {
      if (on === active) return
      active = on
      el.classList.toggle('is-active', on)
    }

    const onMove = (e) => {
      x = e.clientX
      y = e.clientY
      setActive(e.target instanceof Element && Boolean(e.target.closest('.hero')))
      if (!raf) {
        raf = requestAnimationFrame(() => {
          raf = 0
          el.style.transform = `translate3d(${x}px, ${y}px, 0)`
          coordsRef.current.textContent = `X ${pad(x)}  Y ${pad(y)}`
        })
      }
    }
    const onLeave = () => setActive(false)

    window.addEventListener('pointermove', onMove, { passive: true })
    document.documentElement.addEventListener('pointerleave', onLeave)
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('pointermove', onMove)
      document.documentElement.removeEventListener('pointerleave', onLeave)
    }
  }, [])

  return createPortal(
    <div ref={ref} className="iron-crosshair" aria-hidden="true">
      <span className="iron-crosshair__ring" />
      <span className="iron-crosshair__dot" />
      <span ref={coordsRef} className="iron-crosshair__coords" />
    </div>,
    document.body,
  )
}

/** HUD layered over the profile photo: face-scan reticle, scan line, readouts. */
export default function IronHero({ name }) {
  return (
    <>
      <div className="iron-hud" aria-hidden="true">
        <span className="iron-hud__corner iron-hud__corner--tl" />
        <span className="iron-hud__corner iron-hud__corner--tr" />
        <span className="iron-hud__corner iron-hud__corner--bl" />
        <span className="iron-hud__corner iron-hud__corner--br" />
        <span className="iron-hud__scan" />

        <svg className="iron-hud__reticle" viewBox="0 0 200 200">
          <circle className="ring ring--outer" cx="100" cy="100" r="92" />
          <circle className="ring ring--ticks" cx="100" cy="100" r="80" />
          <path className="ring ring--arcs" d="M100 30 A70 70 0 0 1 170 100 M100 170 A70 70 0 0 1 30 100" />
          <path className="ring ring--cross" d="M100 0v18M100 182v18M0 100h18M182 100h18" />
        </svg>

        <ul className="iron-hud__readout">
          <li>Scan <b>100%</b></li>
          <li>Threat <b>None</b></li>
          <li>Loc <b>Nepal</b></li>
        </ul>

        <div className="iron-hud__label">
          <span className="iron-hud__tag">Target acquired</span>
          <span className="iron-hud__name">{name}</span>
          <span className="iron-hud__ok">Identity confirmed</span>
        </div>
      </div>
      <Crosshair />
    </>
  )
}
