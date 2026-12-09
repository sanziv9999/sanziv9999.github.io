import { useEffect, useRef, useState } from 'react'

export const reducedMotion = () =>
  window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false

/** True once the element has scrolled into view (stays true). */
export function useInView(threshold = 0.25) {
  const ref = useRef(null)
  const [inView, setInView] = useState(false)

  useEffect(() => {
    const el = ref.current
    if (!el || inView) return undefined
    if (!('IntersectionObserver' in window)) {
      setInView(true)
      return undefined
    }
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setInView(true)
          io.disconnect()
        }
      },
      { threshold },
    )
    io.observe(el)
    return () => io.disconnect()
  }, [inView, threshold])

  return [ref, inView]
}

const GLYPHS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789#%&@$*+<>/'

/**
 * Text that starts redacted (black bars in the shape of the text) and
 * decodes character by character once `start` is true.
 * Screen readers always get the real text.
 */
export function ScrambleText({ text, start, delay = 0, duration = 750 }) {
  const [display, setDisplay] = useState(text)
  const [state, setState] = useState('redacted')

  useEffect(() => {
    // `start` flips false → true once, so this runs a single decode.
    if (!start) return undefined
    if (reducedMotion()) {
      setState('done')
      return undefined
    }

    let raf = 0
    const timer = setTimeout(() => {
      setState('decoding')
      const t0 = performance.now()
      const step = (now) => {
        const p = Math.min(1, (now - t0) / duration)
        const shown = Math.floor(p * text.length)
        let out = text.slice(0, shown)
        for (let i = shown; i < text.length; i++) {
          out += text[i] === ' ' ? ' ' : GLYPHS[(Math.random() * GLYPHS.length) | 0]
        }
        setDisplay(out)
        if (p < 1) raf = requestAnimationFrame(step)
        else {
          setDisplay(text)
          setState('done')
        }
      }
      raf = requestAnimationFrame(step)
    }, delay)

    return () => {
      clearTimeout(timer)
      cancelAnimationFrame(raf)
    }
  }, [start, text, delay, duration])

  return (
    <span className={`scramble scramble--${state}`}>
      <span className="sr-only">{text}</span>
      <span aria-hidden="true">{state === 'done' ? text : display}</span>
    </span>
  )
}
