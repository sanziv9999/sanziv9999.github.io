import { useCallback, useEffect, useRef, useState } from 'react'
import { loadIron } from '../iron/loadIron'
import { bootHum, powerDown, suitClose, suitLock, suitOpen } from '../lib/sfx'

const STORAGE_KEY = 'suit-mode'

/** Phase timings in ms (keep in sync with suit.css transitions). */
export const TIMINGS = {
  close: 550,
  boot: 1900,
  bootOnLoad: 1300,
  down: 600,
  open: 650,
}

export function readStoredMode() {
  try {
    return localStorage.getItem(STORAGE_KEY) === 'iron' ? 'iron' : 'normal'
  } catch {
    return 'normal'
  }
}

export function applyMode(mode) {
  document.documentElement.dataset.theme = mode
  const icon = document.getElementById('favicon')
  if (icon) {
    icon.href = `${import.meta.env.BASE_URL}${mode === 'iron' ? 'favicon-iron.svg' : 'favicon.svg'}`
  }
}

const prefersReducedMotion = () =>
  window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

const isEditable = (el) =>
  el instanceof HTMLElement &&
  (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName))

/**
 * Normal ⇄ Iron mode with an animated suit-up sequence.
 * phase: idle → closing → boot (to iron) | down (to normal) → opening → idle
 */
export function useSuitMode() {
  const [mode, setMode] = useState(readStoredMode)
  const [phase, setPhase] = useState(() =>
    readStoredMode() === 'iron' && !prefersReducedMotion() ? 'boot' : 'idle',
  )
  const [bootMs, setBootMs] = useState(TIMINGS.bootOnLoad)
  const busy = useRef(false)
  const skipBootRef = useRef(null)
  const startedOnLoad = useRef(false)

  // A boot wait that the visitor can cut short (click / any key).
  const bootWait = useCallback(
    (ms) =>
      new Promise((resolve) => {
        const done = () => {
          clearTimeout(timer)
          skipBootRef.current = null
          resolve()
        }
        const timer = setTimeout(done, ms)
        skipBootRef.current = done
      }),
    [],
  )

  const skipBoot = useCallback(() => skipBootRef.current?.(), [])

  useEffect(() => {
    applyMode(mode)
    try {
      localStorage.setItem(STORAGE_KEY, mode)
    } catch {
      /* storage unavailable: mode just won't persist */
    }
  }, [mode])

  // Returning visitor in Iron mode: play a short boot over the page.
  useEffect(() => {
    if (startedOnLoad.current || phase !== 'boot') return
    startedOnLoad.current = true
    busy.current = true
    ;(async () => {
      await Promise.all([loadIron().catch(() => {}), bootWait(TIMINGS.bootOnLoad)])
      setPhase('opening')
      await wait(TIMINGS.open)
      setPhase('idle')
      busy.current = false
    })()
  }, [phase, bootWait])

  const toggle = useCallback(async () => {
    if (busy.current) return
    const next = mode === 'iron' ? 'normal' : 'iron'

    if (prefersReducedMotion()) {
      if (next === 'iron') await loadIron().catch(() => {})
      setMode(next)
      return
    }

    busy.current = true
    setPhase('closing')
    suitClose()
    await Promise.all([
      wait(TIMINGS.close),
      next === 'iron' ? loadIron().catch(() => {}) : null,
    ])
    suitLock()
    setMode(next)

    if (next === 'iron') {
      setBootMs(TIMINGS.boot)
      setPhase('boot')
      const hum = bootHum()
      await bootWait(TIMINGS.boot)
      hum.stop(250)
    } else {
      setPhase('down')
      powerDown()
      await wait(TIMINGS.down)
    }

    setPhase('opening')
    suitOpen(next === 'iron')
    await wait(TIMINGS.open)
    setPhase('idle')
    busy.current = false
  }, [mode, bootWait])

  // Shift + I toggles; any key skips the boot log.
  useEffect(() => {
    const onKey = (e) => {
      if (skipBootRef.current) {
        skipBootRef.current()
        return
      }
      if (
        e.shiftKey &&
        !e.ctrlKey &&
        !e.metaKey &&
        !e.altKey &&
        e.key.toLowerCase() === 'i' &&
        !isEditable(e.target)
      ) {
        e.preventDefault()
        toggle()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [toggle])

  return { mode, phase, bootMs, toggle, skipBoot }
}
