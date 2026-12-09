import { useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { repulsor, unibeam } from '../lib/sfx'
import { reducedMotion } from './shared'

const KONAMI = [
  'ArrowUp',
  'ArrowUp',
  'ArrowDown',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  'ArrowLeft',
  'ArrowRight',
  'b',
  'a',
]

/**
 * Page-wide Iron mode effects:
 *  - repulsor ripple wherever the visitor clicks or taps
 *  - ↑↑↓↓←→←→BA (or asking A.R.C.) fires the unibeam
 */
export function IronEffects() {
  const layer = useRef(null)

  useEffect(() => {
    const host = layer.current
    const still = reducedMotion()

    const spawn = (className, x, y, ttl) => {
      const el = document.createElement('span')
      el.className = className
      if (x != null) el.style.transform = `translate3d(${x}px, ${y}px, 0)`
      host.appendChild(el)
      setTimeout(() => el.remove(), ttl)
      return el
    }

    const onPointerDown = (e) => {
      if (e.button !== 0) return
      // Not while chatting with A.R.C. or dragging the hologram.
      if (e.target instanceof Element && e.target.closest('.arc, .arc-launch, .holo__canvas')) return
      repulsor()
      if (!still) spawn('repulsor', e.clientX, e.clientY, 700)
    }

    let pos = 0
    let firing = false
    const fire = () => {
      if (firing) return
      firing = true
      unibeam()
      spawn(`unibeam ${still ? 'unibeam--still' : ''}`, null, null, 2200)
      spawn('unibeam-label', null, null, 2800).textContent = 'Unibeam discharged'
      if (!still) {
        document.body.classList.add('is-shaking')
        setTimeout(() => document.body.classList.remove('is-shaking'), 1300)
      }
      setTimeout(() => {
        firing = false
      }, 2200)
    }

    const onKey = (e) => {
      const key = e.key.length === 1 ? e.key.toLowerCase() : e.key
      pos = key === KONAMI[pos] ? pos + 1 : key === KONAMI[0] ? 1 : 0
      if (pos < KONAMI.length) return
      pos = 0
      fire()
    }

    window.addEventListener('pointerdown', onPointerDown, { passive: true })
    window.addEventListener('keydown', onKey)
    window.addEventListener('iron:unibeam', fire)
    return () => {
      window.removeEventListener('iron:unibeam', fire)
      window.removeEventListener('pointerdown', onPointerDown)
      window.removeEventListener('keydown', onKey)
      document.body.classList.remove('is-shaking')
    }
  }, [])

  return createPortal(
    <div ref={layer} className="iron-fx" aria-hidden="true" />,
    document.body,
  )
}
