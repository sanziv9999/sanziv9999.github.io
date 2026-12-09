import { useEffect, useMemo, useState } from 'react'
import { blip, uplink } from '../lib/sfx'
import { Hologram } from './Hologram'
import { ScrambleText, useInView } from './shared'

/* ——— The Armory: one repo = one suit ——— */

export function ArmoryCard({ project, index, maxCommits, href }) {
  const [ref, charged] = useInView(0.3)
  const power = maxCommits ? Math.max(6, Math.round((project.commits / maxCommits) * 100)) : 0

  return (
    <article
      ref={ref}
      className={`project-card armory-card ${charged ? 'is-charged' : ''}`}
      style={{ '--i': index, '--pwr': `${power}%` }}
    >
      <div className="project-card__top">
        <span className="armory-card__mark">Mark {String(index + 1).padStart(2, '0')}</span>
        <a
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          className="project-card__link"
          aria-label={`Open ${project.name} on GitHub`}
        >
          ↗
        </a>
      </div>
      <h3 className="project-card__name">{project.name}</h3>
      <p className="project-card__desc">{project.description}</p>
      <div className="armory-card__power">
        <div className="armory-card__power-head">
          <span>Power output</span>
          <span>
            {project.commits} commit{project.commits === 1 ? '' : 's'}
          </span>
        </div>
        <div className="armory-card__bar" aria-hidden="true">
          <span />
        </div>
      </div>
      <p className="armory-card__systems">
        <span>Systems online</span>
        {project.tech.join(' · ')}
      </p>
    </article>
  )
}

/* ——— Systems Diagnostics: skills grouped into subsystems ——— */

function Gauge({ count }) {
  const r = 26
  const c = 2 * Math.PI * r
  const gap = count > 1 ? 4 : 0
  const seg = c / count
  return (
    <svg className="diag__gauge" viewBox="0 0 64 64" aria-hidden="true">
      <circle className="diag__gauge-track" cx="32" cy="32" r={r} />
      <circle
        className="diag__gauge-fill"
        cx="32"
        cy="32"
        r={r}
        style={{ '--c': c, strokeDasharray: `${seg - gap} ${gap}` }}
      />
      <text x="32" y="36" textAnchor="middle">
        {String(count).padStart(2, '0')}
      </text>
    </svg>
  )
}

export function Diagnostics({ skills, systems }) {
  const [ref, inView] = useInView(0.2)
  const [nominal, setNominal] = useState(false)

  const groups = useMemo(() => {
    const known = new Set(skills)
    const used = new Set()
    const out = systems
      .map((s) => ({ ...s, skills: s.skills.filter((k) => known.has(k) && !used.has(k) && used.add(k)) }))
      .filter((s) => s.skills.length)
    const rest = skills.filter((k) => !used.has(k))
    if (rest.length) out.push({ id: 'AUX', name: 'Auxiliary', skills: rest })
    return out
  }, [skills, systems])

  useEffect(() => {
    if (!inView) return undefined
    const t = setTimeout(() => setNominal(true), 300 + groups.length * 180)
    return () => clearTimeout(t)
  }, [inView, groups.length])

  return (
    <section className="section section--border" id="stack">
      <div className="section__head">
        <h2 className="section__title">Systems diagnostics</h2>
        <p className="section__desc mono diag__status" aria-live="polite">
          {nominal
            ? `All systems nominal: ${skills.length} modules online`
            : 'Running diagnostics…'}
        </p>
      </div>
      <Hologram skills={skills} />
      <div ref={ref} className="diag-grid">
        {groups.map((g, i) => (
          <article
            key={g.id}
            className={`diag ${inView ? 'is-online' : ''}`}
            style={{ '--i': i }}
          >
            <header className="diag__head">
              <Gauge count={g.skills.length} />
              <div>
                <span className="diag__id">SYS-{g.id}</span>
                <h3 className="diag__name">{g.name}</h3>
              </div>
              <span className="diag__state">Online</span>
            </header>
            <ul className="diag__modules">
              {g.skills.map((s) => (
                <li key={s}>
                  <span className="diag__led" aria-hidden="true" />
                  {s}
                </li>
              ))}
            </ul>
          </article>
        ))}
      </div>
    </section>
  )
}

/* ——— Pilot Dossier: About, declassified as you scroll ——— */

export function Dossier({ profile, lead }) {
  const [ref, inView] = useInView(0.3)
  const facts = [
    ['Callsign', profile.handle],
    ['Base', 'Nepal'],
    ['Role', profile.title],
    ['Status', 'Open to collab'],
  ]

  return (
    <section className="section section--border" id="about">
      <div className="about-grid">
        <div className="section__head section__head--sticky">
          <h2 className="section__title">Pilot dossier</h2>
          <p className="section__desc mono">File SM-001 // Clearance: public</p>
          <dl className="dossier__facts">
            {facts.map(([k, v]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
        </div>
        <div ref={ref} className="about__content dossier__body">
          <span className={`dossier__stamp ${inView ? 'is-in' : ''}`} aria-hidden="true">
            Declassified
          </span>
          <p className="about__lead">
            <ScrambleText text={lead} start={inView} delay={500} duration={900} />
          </p>
          <ul className="about__list">
            {profile.about.map((line, i) => (
              <li key={line}>
                <ScrambleText text={line} start={inView} delay={1100 + i * 450} />
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  )
}

/* ——— Secure Comms: contact links behind an uplink handshake ——— */

export function Comms({ children }) {
  const [ref, inView] = useInView(0.3)
  const [linked, setLinked] = useState(false)

  useEffect(() => {
    if (!inView) return undefined
    const t = setTimeout(() => {
      setLinked(true)
      uplink()
    }, 1300)
    return () => clearTimeout(t)
  }, [inView])

  // Brief "transmitting" pulse on the channel that was used.
  const onClickCapture = (e) => {
    const link = e.target.closest?.('.contact__link')
    if (!link) return
    link.classList.remove('is-transmitting')
    void link.offsetWidth
    link.classList.add('is-transmitting')
    blip()
  }

  return (
    <section className="section section--border" id="contact">
      <div className="contact-grid">
        <div>
          <p className="eyebrow">Comms array</p>
          <h2 className="contact__title">
            Open a secure
            <br />
            channel.
          </h2>
        </div>
        <div
          ref={ref}
          className={`comms ${inView ? 'is-linking' : ''} ${linked ? 'is-linked' : ''}`}
          onClickCapture={onClickCapture}
        >
          <div className="comms__status" aria-live="polite">
            <span className="comms__bars" aria-hidden="true">
              <i />
              <i />
              <i />
              <i />
            </span>
            <span>{linked ? 'Uplink established' : 'Establishing uplink…'}</span>
            <span className="comms__chan">{linked ? 'Channels open' : 'Handshake'}</span>
          </div>
          <div className="contact__links comms__links">{children}</div>
        </div>
      </div>
    </section>
  )
}
