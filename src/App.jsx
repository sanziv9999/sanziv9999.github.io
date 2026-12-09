import { lazy, Suspense, useState } from 'react'
import { profile, TOP_REPO_COUNT, skills, skillSystems } from './data'
import { useTopRepos } from './hooks/useTopRepos'
import SecureEmailLink from './components/SecureEmailLink'
import { sanitizeExternalUrl } from './lib/security'
import { useSuitMode } from './hooks/useSuitMode'
import { SoundToggle, SuitOverlay, SuitToggle } from './components/Suit'
import { loadIron } from './iron/loadIron'

const IronHero = lazy(loadIron)
const ironPart = (name) => lazy(() => loadIron().then((m) => ({ default: m[name] })))
const ArmoryCard = ironPart('ArmoryCard')
const Diagnostics = ironPart('Diagnostics')
const Dossier = ironPart('Dossier')
const Comms = ironPart('Comms')
const IronEffects = ironPart('IronEffects')
const Arc = ironPart('Arc')

const ABOUT_LEAD =
  'Full stack developer working across backends, frontends, and everything in between.'

/** Renders the Iron mode version when suited up; the normal one meanwhile. */
function IronSwap({ iron, fallback, children }) {
  if (!iron) return fallback
  return <Suspense fallback={fallback}>{children}</Suspense>
}

function PhotoFrame({ iron }) {
  const [hasPhoto, setHasPhoto] = useState(false)

  return (
    <div className="photo-frame" aria-label="Profile photo">
      <div className={`photo-frame__inner ${hasPhoto ? 'photo-frame__inner--loaded' : ''}`}>
        <img
          src={profile.photo}
          alt={`${profile.name} portrait`}
          className="photo-frame__img"
          onLoad={() => setHasPhoto(true)}
          onError={() => setHasPhoto(false)}
        />
        {iron && (
          <Suspense fallback={null}>
            <IronHero name={profile.name} />
          </Suspense>
        )}
        {!hasPhoto && (
          <>
            <span className="photo-frame__label">Photo</span>
            <span className="photo-frame__hint">
              Add your image to
              <br />
              <code>public/image/pp.png</code>
            </span>
          </>
        )}
      </div>
      <div className="photo-frame__meta">
        <span>Based in Nepal</span>
        <span className="accent-line" aria-hidden="true" />
        <span>Open to collab</span>
      </div>
    </div>
  )
}

function Nav({ mode, onToggle, busy }) {
  const iron = mode === 'iron'
  return (
    <header className="nav">
      <a href="#" className="nav__logo" aria-label="Home">
        SM<span className="accent-dot" aria-hidden="true" />
      </a>
      <nav className="nav__links" aria-label="Primary">
        <a href="#work">{iron ? 'Armory' : 'Work'}</a>
        <a href="#about">{iron ? 'Dossier' : 'About'}</a>
        <a href="#stack">{iron ? 'Systems' : 'Stack'}</a>
        <a href="#contact">{iron ? 'Comms' : 'Contact'}</a>
      </nav>
      <div className="nav__actions">
        {iron && <SoundToggle />}
        <SuitToggle mode={mode} onToggle={onToggle} disabled={busy} />
        <a
          href={profile.github}
          target="_blank"
          rel="noopener noreferrer"
          className="nav__cta"
        >
          GitHub
        </a>
      </div>
    </header>
  )
}

function Hero({ totalRepos, iron }) {
  return (
    <section className="hero" id="top">
      <div className="hero__grid">
        <div className="hero__copy">
          <p className="eyebrow">{iron ? 'Mark SM // Suit online' : 'Portfolio / 2026'}</p>
          <h1 className="hero__title">
            <span className="hero__title--main">{profile.name.split(' ')[0]}</span>
            <br />
            <span className="hero__title--dim">{profile.name.split(' ')[1]}</span>
          </h1>
          <p className="hero__role">{profile.title}</p>
          <p className="hero__tagline">{profile.tagline}</p>
          <div className="hero__actions">
            <a href="#work" className="btn btn--primary">
              View projects
            </a>
            <a
              href={profile.github}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn--ghost"
            >
              @{profile.handle}
            </a>
          </div>
        </div>

        <div className="hero__visual">
          <PhotoFrame iron={iron} />
        </div>
      </div>

      <div className="hero__stats">
        <div className="stat">
          <span className="stat__num">{totalRepos ?? '—'}</span>
          <span className="stat__label">Repositories</span>
        </div>
        <div className="stat">
          <span className="stat__num">{TOP_REPO_COUNT}</span>
          <span className="stat__label">Top by commits</span>
        </div>
        <div className="stat">
          <span className="stat__num">FS</span>
          <span className="stat__label">Web development</span>
        </div>
        <div className="stat stat--accent">
          <span className="stat__num">→</span>
          <span className="stat__label">Available for work</span>
        </div>
      </div>
    </section>
  )
}

const repoUrl = (project) =>
  sanitizeExternalUrl(project.url, `https://github.com/${profile.handle}/${project.name}`)

function ProjectCard({ project, index }) {
  return (
    <article className="project-card" style={{ '--i': index }}>
      <div className="project-card__top">
        <span className="project-card__index">
          {String(index + 1).padStart(2, '0')}
          <span className="project-card__commits">
            {project.commits} commit{project.commits === 1 ? '' : 's'}
          </span>
        </span>
              <a
                href={repoUrl(project)}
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
      <ul className="project-card__tech">
        {project.tech.map((t) => (
          <li key={t}>{t}</li>
        ))}
      </ul>
    </article>
  )
}

function ProjectSkeleton() {
  return (
    <article className="project-card project-card--skeleton" aria-hidden="true">
      <div className="skeleton skeleton--sm" />
      <div className="skeleton skeleton--lg" />
      <div className="skeleton skeleton--md" />
      <div className="skeleton skeleton--row" />
    </article>
  )
}

function Work({ projects, loading, error, usingFallback, onRetry, iron }) {
  const maxCommits = Math.max(0, ...projects.map((p) => p.commits || 0))
  return (
    <section className="section" id="work">
      <div className="section__head">
        <h2 className="section__title">{iron ? 'The armory' : 'Repositories'}</h2>
        <p className="section__desc">
          {iron ? `Top ${TOP_REPO_COUNT} suits by commits. Live telemetry from ` : `Top ${TOP_REPO_COUNT} by your commits — loaded live from `}
          <a href={profile.github} target="_blank" rel="noopener noreferrer">
            GitHub
          </a>
          .
        </p>
      </div>

      {error && (
        <div
          className={`work-status ${usingFallback ? 'work-status--warn' : 'work-status--error'}`}
          role="alert"
        >
          <p>
            {usingFallback
              ? `Showing cached projects — live GitHub fetch failed: ${error}`
              : error}
          </p>
          <button type="button" className="btn btn--ghost" onClick={onRetry}>
            Retry
          </button>
        </div>
      )}

      <div className="project-grid">
        {loading
          ? Array.from({ length: TOP_REPO_COUNT }, (_, i) => (
              <ProjectSkeleton key={i} />
            ))
          : projects.map((project, i) => (
              <IronSwap
                key={project.name}
                iron={iron}
                fallback={<ProjectCard project={project} index={i} />}
              >
                <ArmoryCard
                  project={project}
                  index={i}
                  maxCommits={maxCommits}
                  href={repoUrl(project)}
                />
              </IronSwap>
            ))}
      </div>
    </section>
  )
}

function About() {
  return (
    <section className="section section--border" id="about">
      <div className="about-grid">
        <div className="section__head section__head--sticky">
          <h2 className="section__title">About</h2>
          <p className="section__desc mono">sanjeev-magar / sanziv9999</p>
        </div>
        <div className="about__content">
          <p className="about__lead">{ABOUT_LEAD}</p>
          <ul className="about__list">
            {profile.about.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  )
}

function Stack() {
  return (
    <section className="section section--border" id="stack">
      <div className="section__head">
        <h2 className="section__title">Tech stack</h2>
        <p className="section__desc">Tools I reach for most often.</p>
      </div>
      <ul className="skill-grid">
        {skills.map((skill) => (
          <li key={skill} className="skill-chip">
            {skill}
          </li>
        ))}
      </ul>
    </section>
  )
}

function ContactLinks() {
  return (
    <>
      <a
        href={profile.github}
        target="_blank"
        rel="noopener noreferrer"
        className="contact__link"
      >
        <span className="contact__label">GitHub</span>
        <span>github.com/{profile.handle}</span>
      </a>
      {profile.linkedin && (
        <a
          href={sanitizeExternalUrl(profile.linkedin, profile.linkedin)}
          target="_blank"
          rel="noopener noreferrer"
          className="contact__link"
        >
          <span className="contact__label">LinkedIn</span>
          <span>linkedin.com/in/sanjeev-magar-5a198b27a</span>
        </a>
      )}
      {profile.emailParts && (
        <SecureEmailLink
          emailParts={profile.emailParts}
          className="contact__link"
          labelClassName="contact__label"
          valueClassName=""
        />
      )}
    </>
  )
}

function Contact() {
  return (
    <section className="section section--border" id="contact">
      <div className="contact-grid">
        <h2 className="contact__title">
          Let&apos;s build
          <br />
          something.
        </h2>
        <div className="contact__links">
          <ContactLinks />
        </div>
      </div>
    </section>
  )
}

function Footer({ iron }) {
  return (
    <footer className="footer">
      <span>© {new Date().getFullYear()} {profile.name}</span>
      <span className="footer__mono">
        {iron ? 'Shift + I: suit down · ↑↑↓↓←→←→BA' : 'Shift + I: suit up'}
      </span>
    </footer>
  )
}

export default function App() {
  const { projects, totalRepos, loading, error, usingFallback, retry } =
    useTopRepos(profile.handle, TOP_REPO_COUNT)
  const { mode, phase, bootMs, toggle, skipBoot } = useSuitMode()
  const iron = mode === 'iron'

  return (
    <>
      <SuitOverlay phase={phase} bootMs={bootMs} onSkip={skipBoot} pilot={profile.name} />
      <p className="sr-only" aria-live="polite">
        {iron ? 'Iron mode on' : 'Normal mode on'}
      </p>
      <Nav mode={mode} onToggle={toggle} busy={phase !== 'idle'} />
      <main>
        <Hero totalRepos={totalRepos} iron={iron} />
        <Work
          iron={iron}
          projects={projects}
          loading={loading}
          error={error}
          usingFallback={usingFallback}
          onRetry={retry}
        />
        <IronSwap iron={iron} fallback={<About />}>
          <Dossier profile={profile} lead={ABOUT_LEAD} />
        </IronSwap>
        <IronSwap iron={iron} fallback={<Stack />}>
          <Diagnostics skills={skills} systems={skillSystems} />
        </IronSwap>
        <IronSwap iron={iron} fallback={<Contact />}>
          <Comms>
            <ContactLinks />
          </Comms>
        </IronSwap>
      </main>
      {iron && (
        <Suspense fallback={null}>
          <IronEffects />
          <Arc projects={projects} onSuitDown={toggle} />
        </Suspense>
      )}
      <Footer iron={iron} />
    </>
  )
}
