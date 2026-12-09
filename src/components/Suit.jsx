import { useSyncExternalStore } from 'react'
import { isSoundOn, setSoundOn, subscribeSound } from '../lib/sfx'
import './suit.css'

function ReactorIcon({ className }) {
  return (
    <svg className={className} viewBox="0 0 32 32" aria-hidden="true">
      <circle cx="16" cy="16" r="14" fill="none" stroke="currentColor" strokeWidth="1.5" />
      <circle
        cx="16"
        cy="16"
        r="10"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeDasharray="4.2 3"
        className="reactor__coils"
      />
      <circle cx="16" cy="16" r="5" className="reactor__core" />
    </svg>
  )
}

export function SuitToggle({ mode, onToggle, disabled }) {
  const iron = mode === 'iron'
  return (
    <button
      type="button"
      className="suit-toggle"
      onClick={onToggle}
      disabled={disabled}
      aria-pressed={iron}
      title={iron ? 'Power down (Shift + I)' : 'Suit up (Shift + I)'}
    >
      <ReactorIcon className="suit-toggle__icon" />
      <span className="suit-toggle__label">{iron ? 'Suit down' : 'Suit up'}</span>
    </button>
  )
}

export function SoundToggle() {
  const on = useSyncExternalStore(subscribeSound, isSoundOn, () => false)
  return (
    <button
      type="button"
      className="sound-toggle"
      onClick={() => setSoundOn(!on)}
      aria-pressed={on}
      aria-label="Sound effects"
      title={on ? 'Sound on' : 'Sound off'}
    >
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor" />
        {on ? (
          <path d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" fill="none" stroke="currentColor" strokeWidth="1.6" />
        ) : (
          <path d="M16 9l5 6M21 9l-5 6" fill="none" stroke="currentColor" strokeWidth="1.6" />
        )}
      </svg>
    </button>
  )
}

const BOOT_LINES = [
  ['Initializing suit interface', 'OK'],
  ['Loading pilot profile', 'OK'],
  ['Syncing GitHub telemetry', 'OK'],
  ['Calibrating repulsors', 'OK'],
  ['HUD overlay', 'ONLINE'],
]

function BootLog({ pilot }) {
  return (
    <div className="suit-boot">
      <ol className="suit-boot__log">
        {BOOT_LINES.map(([text, status], i) => (
          <li key={text} style={{ '--n': i }}>
            <span>&gt; {i === 1 ? `${text}: ${pilot}` : text}</span>
            <span className="suit-boot__status">{status}</span>
          </li>
        ))}
      </ol>
      <div className="suit-boot__bar">
        <span />
      </div>
      <p className="suit-boot__hint">Click or press any key to skip</p>
    </div>
  )
}

export function SuitOverlay({ phase, bootMs, onSkip, pilot }) {
  return (
    <div
      className="suit-overlay"
      data-phase={phase}
      style={{ '--boot-ms': `${bootMs}ms` }}
      onClick={phase === 'boot' ? onSkip : undefined}
      aria-hidden="true"
    >
      <div className="suit-panel suit-panel--left" />
      <div className="suit-panel suit-panel--right" />
      <div className="suit-core">
        <ReactorIcon className="suit-core__icon" />
      </div>
      {phase === 'boot' && <BootLog pilot={pilot} />}
      {phase === 'down' && <p className="suit-down">Powering down…</p>}
    </div>
  )
}
