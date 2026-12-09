/**
 * Tiny synthesized sound effects for Iron mode (Web Audio, no audio files).
 * Muted by default; the visitor's choice is remembered.
 */
const STORAGE_KEY = 'suit-sound'
const listeners = new Set()

let enabled = (() => {
  try {
    return localStorage.getItem(STORAGE_KEY) === 'on'
  } catch {
    return false
  }
})()

let ctx

function audio() {
  if (!enabled || typeof window === 'undefined' || !window.AudioContext) return null
  if (!ctx) ctx = new window.AudioContext()
  if (ctx.state === 'suspended') ctx.resume()
  return ctx
}

export function isSoundOn() {
  return enabled
}

export function setSoundOn(on) {
  enabled = on
  try {
    localStorage.setItem(STORAGE_KEY, on ? 'on' : 'off')
  } catch {
    /* not persisted */
  }
  listeners.forEach((fn) => fn())
  if (on) blip()
}

export function subscribeSound(fn) {
  listeners.add(fn)
  return () => listeners.delete(fn)
}

/** One oscillator with a frequency sweep and a quick fade-out. */
function tone({ type = 'sine', from, to, duration, volume = 0.06, delay = 0 }) {
  const ac = audio()
  if (!ac) return
  const t = ac.currentTime + delay
  const osc = ac.createOscillator()
  const gain = ac.createGain()
  osc.type = type
  osc.frequency.setValueAtTime(from, t)
  osc.frequency.exponentialRampToValueAtTime(to, t + duration)
  gain.gain.setValueAtTime(0.0001, t)
  gain.gain.exponentialRampToValueAtTime(volume, t + 0.01)
  gain.gain.exponentialRampToValueAtTime(0.0001, t + duration)
  osc.connect(gain).connect(ac.destination)
  osc.start(t)
  osc.stop(t + duration + 0.02)
}

/** Filtered white-noise burst. */
function noise({ duration, volume = 0.05, freq = 1200, delay = 0 }) {
  const ac = audio()
  if (!ac) return
  const t = ac.currentTime + delay
  const buffer = ac.createBuffer(1, Math.ceil(ac.sampleRate * duration), ac.sampleRate)
  const data = buffer.getChannelData(0)
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
  const src = ac.createBufferSource()
  const filter = ac.createBiquadFilter()
  const gain = ac.createGain()
  src.buffer = buffer
  filter.type = 'bandpass'
  filter.frequency.value = freq
  gain.gain.setValueAtTime(volume, t)
  gain.gain.exponentialRampToValueAtTime(0.0001, t + duration)
  src.connect(filter).connect(gain).connect(ac.destination)
  src.start(t)
}

export function blip() {
  tone({ from: 880, to: 1320, duration: 0.07, volume: 0.04 })
}

export function repulsor() {
  tone({ type: 'triangle', from: 1400, to: 180, duration: 0.28, volume: 0.05 })
  noise({ duration: 0.18, volume: 0.03, freq: 2400 })
}

export function powerUp() {
  tone({ type: 'sawtooth', from: 70, to: 520, duration: 1.1, volume: 0.025 })
  tone({ from: 660, to: 990, duration: 0.25, volume: 0.04, delay: 1.0 })
}

export function powerDown() {
  tone({ type: 'sawtooth', from: 480, to: 50, duration: 0.6, volume: 0.025 })
}

export function unibeam() {
  tone({ type: 'sawtooth', from: 150, to: 1800, duration: 0.7, volume: 0.025 })
  noise({ duration: 0.9, volume: 0.06, freq: 900, delay: 0.7 })
  tone({ from: 220, to: 60, duration: 0.9, volume: 0.06, delay: 0.7 })
}
