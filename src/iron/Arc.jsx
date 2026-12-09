import { useCallback, useEffect, useRef, useState } from 'react'
import { profile, skills, skillSystems } from '../data'
import { blip, setSoundOn } from '../lib/sfx'
import { respond } from './arcBrain'

const VOICE_KEY = 'arc-voice'
const SUGGESTIONS = ['Show projects', 'What is his stack?', 'How do I contact him?', 'Fire unibeam']

const Recognition =
  typeof window !== 'undefined' ? window.SpeechRecognition || window.webkitSpeechRecognition : null
const canSpeak = typeof window !== 'undefined' && 'speechSynthesis' in window

function pickVoice() {
  const voices = window.speechSynthesis.getVoices()
  return (
    voices.find((v) => /en-GB/i.test(v.lang) && /male|daniel|george|ryan/i.test(v.name)) ||
    voices.find((v) => /en-GB/i.test(v.lang)) ||
    voices.find((v) => /^en/i.test(v.lang)) ||
    null
  )
}

function speak(text) {
  if (!canSpeak) return
  window.speechSynthesis.cancel()
  const u = new SpeechSynthesisUtterance(text)
  const voice = pickVoice()
  if (voice) u.voice = voice
  u.rate = 1.04
  u.pitch = 0.9
  window.speechSynthesis.speak(u)
}

function ArcIcon() {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true">
      <circle cx="16" cy="16" r="13" fill="none" stroke="currentColor" strokeWidth="1.5" />
      <circle cx="16" cy="16" r="8.5" fill="none" stroke="currentColor" strokeWidth="2.5" strokeDasharray="3.6 2.6" />
      <circle cx="16" cy="16" r="4" fill="currentColor" />
    </svg>
  )
}

/** A.R.C., the suit's assistant: type or speak, answers from portfolio data. */
export function Arc({ projects, onSuitDown }) {
  const [open, setOpen] = useState(false)
  const [log, setLog] = useState(() => [
    {
      from: 'arc',
      text: `Online. I'm A.R.C., ${profile.name.split(' ')[0]}'s suit assistant. Ask about his projects, skills or how to reach him.`,
    },
  ])
  const [draft, setDraft] = useState('')
  const [listening, setListening] = useState(false)
  const [voiceOn, setVoiceOn] = useState(() => {
    try {
      return localStorage.getItem(VOICE_KEY) === 'on'
    } catch {
      return false
    }
  })
  const inputRef = useRef(null)
  const logRef = useRef(null)
  const recRef = useRef(null)

  useEffect(() => {
    try {
      localStorage.setItem(VOICE_KEY, voiceOn ? 'on' : 'off')
    } catch {
      /* not persisted */
    }
    if (!voiceOn && canSpeak) window.speechSynthesis.cancel()
  }, [voiceOn])

  useEffect(() => {
    if (open) inputRef.current?.focus()
    else {
      recRef.current?.abort()
      if (canSpeak) window.speechSynthesis.cancel()
    }
  }, [open])

  useEffect(() => {
    logRef.current?.scrollTo({ top: logRef.current.scrollHeight, behavior: 'smooth' })
  }, [log])

  // Stop talking / listening if the assistant goes away (suit down).
  useEffect(
    () => () => {
      recRef.current?.abort()
      if (canSpeak) window.speechSynthesis.cancel()
    },
    [],
  )

  const runAction = useCallback(
    (action) => {
      if (!action) return
      if (action.type === 'scroll') {
        document.getElementById(action.id)?.scrollIntoView({ behavior: 'smooth' })
      } else if (action.type === 'unibeam') {
        setTimeout(() => window.dispatchEvent(new Event('iron:unibeam')), 400)
      } else if (action.type === 'sound') {
        setSoundOn(action.on)
      } else if (action.type === 'suitDown') {
        setTimeout(onSuitDown, 900)
      }
    },
    [onSuitDown],
  )

  const ask = useCallback(
    (question, { spoken = false } = {}) => {
      const q = question.trim()
      if (!q) return
      const reply = respond(q, { profile, projects, skills, systems: skillSystems })
      setLog((l) => [...l, { from: 'you', text: q }, { from: 'arc', ...reply }])
      setDraft('')
      blip()
      if (voiceOn || spoken) speak(reply.text)
      runAction(reply.action)
    },
    [projects, voiceOn, runAction],
  )

  const listen = useCallback(() => {
    if (!Recognition) return
    if (listening) {
      recRef.current?.stop()
      return
    }
    const rec = new Recognition()
    rec.lang = 'en-US'
    rec.interimResults = true
    rec.maxAlternatives = 1
    let final = ''
    rec.onresult = (e) => {
      const text = Array.from(e.results)
        .map((r) => r[0].transcript)
        .join('')
      setDraft(text)
      if (e.results[e.results.length - 1].isFinal) final = text
    }
    rec.onerror = (e) => {
      if (e.error === 'not-allowed' || e.error === 'service-not-allowed') {
        setLog((l) => [...l, { from: 'arc', text: 'Microphone access was blocked. You can still type to me.' }])
      }
    }
    rec.onend = () => {
      setListening(false)
      recRef.current = null
      if (final) ask(final, { spoken: true })
    }
    recRef.current = rec
    if (canSpeak) window.speechSynthesis.cancel()
    rec.start()
    setListening(true)
  }, [listening, ask])

  return (
    <>
      <button
        type="button"
        className={`arc-launch ${open ? 'is-open' : ''}`}
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-controls="arc-panel"
      >
        <ArcIcon />
        <span>A.R.C.</span>
      </button>

      <section
        id="arc-panel"
        className="arc"
        hidden={!open}
        aria-label="A.R.C. assistant"
        onKeyDown={(e) => e.key === 'Escape' && setOpen(false)}
      >
        <header className="arc__head">
          <div>
            <strong>A.R.C.</strong>
            <span>Autonomous Response Console</span>
          </div>
          {canSpeak && (
            <button
              type="button"
              className="arc__icon-btn"
              onClick={() => setVoiceOn((v) => !v)}
              aria-pressed={voiceOn}
              title={voiceOn ? 'Spoken replies on' : 'Spoken replies off'}
            >
              {voiceOn ? 'Voice on' : 'Voice off'}
            </button>
          )}
          <button type="button" className="arc__icon-btn" onClick={() => setOpen(false)} aria-label="Close assistant">
            ✕
          </button>
        </header>

        <ol ref={logRef} className="arc__log" aria-live="polite">
          {log.map((m, i) => (
            <li key={i} className={`arc__msg arc__msg--${m.from}`}>
              <span className="sr-only">{m.from === 'arc' ? 'A.R.C.: ' : 'You: '}</span>
              {m.text}
              {m.link && (
                <a href={m.link.href} target="_blank" rel="noopener noreferrer">
                  {m.link.label} ↗
                </a>
              )}
            </li>
          ))}
        </ol>

        <div className="arc__chips">
          {SUGGESTIONS.map((s) => (
            <button key={s} type="button" onClick={() => ask(s)}>
              {s}
            </button>
          ))}
        </div>

        <form
          className="arc__form"
          onSubmit={(e) => {
            e.preventDefault()
            ask(draft)
          }}
        >
          <input
            ref={inputRef}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder={listening ? 'Listening…' : `Ask about ${profile.name.split(' ')[0]}`}
            aria-label="Message A.R.C."
            maxLength={200}
          />
          {Recognition && (
            <button
              type="button"
              className={`arc__mic ${listening ? 'is-listening' : ''}`}
              onClick={listen}
              aria-pressed={listening}
              title="Speak (uses your browser's speech recognition service)"
            >
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <rect x="9" y="3" width="6" height="11" rx="3" fill="currentColor" />
                <path d="M6 11a6 6 0 0 0 12 0M12 17v4" fill="none" stroke="currentColor" strokeWidth="1.8" />
              </svg>
              <span className="sr-only">{listening ? 'Stop listening' : 'Speak'}</span>
            </button>
          )}
          <button type="submit" className="arc__send">
            Send
          </button>
        </form>
      </section>
    </>
  )
}
