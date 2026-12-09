/**
 * Iron mode sound effects, played from recorded samples in /public/sfx
 * (Kenney sound packs, CC0; see public/sfx/CREDITS.txt).
 *
 * Muted by default; the visitor's choice is remembered. Samples download
 * only after sound is switched on, and nothing plays before the visitor
 * has interacted with the page.
 */
const STORAGE_KEY = 'suit-sound'
const BASE = `${import.meta.env.BASE_URL}sfx/`

/** name → file and mix level (levels balanced from measured loudness). */
const SAMPLES = {
  servoClose: ['servo-close.mp3', 0.55],
  servoOpen: ['servo-open.mp3', 0.5],
  plateLock: ['plate-lock.mp3', 0.9],
  bootHum: ['boot-hum.mp3', 0.13],
  hudOnline: ['hud-online.mp3', 0.4],
  powerDown: ['power-down.mp3', 0.4],
  repulsor1: ['repulsor-1.mp3', 0.35],
  repulsor2: ['repulsor-2.mp3', 0.3],
  repulsor3: ['repulsor-3.mp3', 0.4],
  unibeamCharge: ['unibeam-charge.mp3', 0.6],
  unibeamBlast: ['unibeam-blast.mp3', 0.8],
  unibeamBoom: ['unibeam-boom.mp3', 0.75],
  uiTick: ['ui-tick.mp3', 0.3],
  uplink: ['uplink.mp3', 0.4],
  switch: ['switch.mp3', 0.6],
}

const listeners = new Set()
const buffers = new Map()
let ctx
let master
let loading

let enabled = (() => {
  try {
    return localStorage.getItem(STORAGE_KEY) === 'on'
  } catch {
    return false
  }
})()

const NOOP = { stop() {} }

function context() {
  if (typeof window === 'undefined' || !window.AudioContext) return null
  if (!ctx) {
    ctx = new window.AudioContext()
    master = ctx.createGain()
    master.gain.value = 0.8
    master.connect(ctx.destination)
  }
  return ctx
}

function preload() {
  const ac = context()
  if (!ac || loading) return loading
  loading = Promise.all(
    Object.entries(SAMPLES).map(async ([name, [file]]) => {
      try {
        const res = await fetch(BASE + file)
        if (!res.ok) return
        buffers.set(name, await ac.decodeAudioData(await res.arrayBuffer()))
      } catch {
        /* a missing sample just stays silent */
      }
    }),
  )
  return loading
}

/** Browsers block audio until the visitor has clicked or pressed a key. */
const canPlay = () => navigator.userActivation?.hasBeenActive ?? true

function play(name, { delay = 0, rate = 1, gain = 1 } = {}) {
  if (!enabled || !canPlay()) return NOOP
  const ac = context()
  if (!ac) return NOOP
  if (ac.state === 'suspended') ac.resume()

  const buffer = buffers.get(name)
  if (!buffer) {
    // Still downloading: play it if it arrives quickly, otherwise skip.
    const asked = performance.now()
    preload()?.then(() => {
      if (performance.now() - asked < 250) play(name, { delay, rate, gain })
    })
    return NOOP
  }

  const src = ac.createBufferSource()
  const vol = ac.createGain()
  src.buffer = buffer
  src.playbackRate.value = rate
  vol.gain.value = SAMPLES[name][1] * gain
  src.connect(vol).connect(master)
  src.start(ac.currentTime + delay)

  return {
    stop(fadeMs = 200) {
      const t = ac.currentTime
      vol.gain.cancelScheduledValues(t)
      vol.gain.setValueAtTime(vol.gain.value, t)
      vol.gain.linearRampToValueAtTime(0, t + fadeMs / 1000)
      src.stop(t + fadeMs / 1000 + 0.02)
    },
  }
}

const vary = (spread) => 1 + (Math.random() * 2 - 1) * spread

/* ——— Settings ——— */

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
  if (on) {
    preload()
    play('switch')
  }
}

export function subscribeSound(fn) {
  listeners.add(fn)
  return () => listeners.delete(fn)
}

// Returning visitor with sound on: fetch samples after their first interaction.
if (typeof window !== 'undefined') {
  const warm = () => enabled && preload()
  window.addEventListener('pointerdown', warm, { once: true, capture: true })
  window.addEventListener('keydown', warm, { once: true, capture: true })
}

/* ——— Suit sequence (called by useSuitMode, phase by phase) ——— */

export function suitClose() {
  play('servoClose')
}

export function suitLock() {
  play('plateLock', { rate: vary(0.04) })
}

/** Computer hum under the boot log; stop() fades it when the boot ends. */
export function bootHum() {
  return play('bootHum')
}

export function powerDown() {
  play('powerDown')
}

export function suitOpen(toIron) {
  play('servoOpen')
  if (toIron) play('hudOnline', { delay: 0.12 })
}

/* ——— Interface and effects ——— */

export function blip() {
  play('uiTick', { rate: vary(0.05) })
}

export function uplink() {
  play('uplink')
}

export function repulsor() {
  const n = 1 + Math.floor(Math.random() * 3)
  play(`repulsor${n}`, { rate: vary(0.08) })
}

export function unibeam() {
  play('unibeamCharge')
  play('unibeamBlast', { delay: 0.6 })
  play('unibeamBoom', { delay: 0.65 })
}
