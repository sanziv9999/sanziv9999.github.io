/**
 * A.R.C.'s answers: simple intent matching over the portfolio data.
 * No AI service and no network: everything comes from data.js and the
 * repositories already loaded on the page.
 *
 * respond(text, ctx) → { text, link?, action? }
 * action: { type: 'scroll', id } | { type: 'suitDown' } | { type: 'unibeam' }
 *       | { type: 'sound', on }
 */

const SECTIONS = [
  { id: 'work', words: ['project', 'projects', 'work', 'armory', 'repo', 'repos', 'repositories'], label: 'the Armory' },
  { id: 'about', words: ['about', 'dossier', 'bio'], label: 'the Pilot Dossier' },
  { id: 'stack', words: ['skill', 'skills', 'stack', 'systems', 'diagnostics', 'hologram', 'globe'], label: 'Systems Diagnostics' },
  { id: 'contact', words: ['contact', 'comms', 'channel', 'channels'], label: 'Secure Comms' },
  { id: 'top', words: ['top', 'home', 'start', 'hero'], label: 'the top' },
]

const NAV_VERB = /\b(show|open|go|goto|take|scroll|jump|navigate|bring|display|see)\b/
const has = (text, re) => re.test(text)
const squash = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '')
const listOf = (items) =>
  items.length <= 1 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`

function findProject(text, projects) {
  const flat = squash(text)
  return projects.find((p) => {
    const name = squash(p.name)
    if (name.length >= 4 && flat.includes(name)) return true
    // "mood tunes" → match on the meaningful parts of "mood-tunes-reactjs"
    const parts = p.name.toLowerCase().split(/[-_\s]+/).filter((w) => w.length >= 4 && !['react', 'reactjs', 'system'].includes(w))
    return parts.length > 0 && parts.every((w) => text.includes(w))
  })
}

function findSkill(text, skills) {
  return skills.find((s) => {
    const k = s.toLowerCase()
    if (k === 'c') return /\b(c language|in c|know c|use c|c programming)\b/.test(text)
    return new RegExp(`(^|[^a-z0-9])${k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}([^a-z0-9]|$)`).test(text)
  })
}

export function respond(input, { profile, projects, skills, systems }) {
  const text = ` ${input.toLowerCase().replace(/[?!.,]/g, ' ').replace(/\s+/g, ' ').trim()} `
  const first = profile.name.split(' ')[0]

  // ——— Commands ———
  if (has(text, /\b(suit down|power down|normal mode|exit iron|disengage|turn off iron|shut down)\b/)) {
    return { text: 'Powering down the suit. Normal mode in three, two, one.', action: { type: 'suitDown' } }
  }
  if (has(text, /\b(unibeam|fire|blast|shoot|repulsor)\b/)) {
    return { text: 'Charging unibeam. Stand clear.', action: { type: 'unibeam' } }
  }
  if (has(text, /\b(mute|sound off|audio off|silence|quiet)\b/)) {
    return { text: 'Sound effects off.', action: { type: 'sound', on: false } }
  }
  if (has(text, /\b(unmute|sound on|audio on|enable sound)\b/)) {
    return { text: 'Sound effects on.', action: { type: 'sound', on: true } }
  }
  if (has(text, NAV_VERB)) {
    const target = SECTIONS.find((s) => s.words.some((w) => text.includes(` ${w} `)))
    if (target) return { text: `Taking you to ${target.label}.`, action: { type: 'scroll', id: target.id } }
  }

  // ——— Small talk ———
  if (has(text, /\b(who are you|what are you|your name|what is arc|who is arc)\b/)) {
    return {
      text: `I'm A.R.C., the Autonomous Response Console in ${first}'s suit. I answer from his portfolio: projects, skills and how to reach him. I don't use an AI service, so keep questions about him.`,
    }
  }
  if (has(text, /^ (hi|hello|hey|yo|hola|namaste|good (morning|afternoon|evening)) /)) {
    return { text: `Hello. Systems are online. Ask me about ${first}'s projects, skills, or how to contact him.` }
  }
  if (has(text, /\b(thanks|thank you|cheers|nice|cool|awesome|great)\b/)) {
    return { text: 'Anytime. Anything else you want to know?' }
  }
  if (has(text, /\b(help|what can you do|commands|options)\b/)) {
    return {
      text: 'Try: "show projects", "tell me about GharkoSwad", "does he know Django?", "what is his stack?", "how do I contact him?", "fire unibeam" or "suit down".',
    }
  }

  // ——— Specific project / skill ———
  const project = findProject(text, projects)
  if (project) {
    return {
      text: `${project.name}: ${project.description} Built with ${listOf(project.tech)}, ${project.commits} commit${project.commits === 1 ? '' : 's'} so far.`,
      link: { href: project.url, label: `Open ${project.name} on GitHub` },
    }
  }

  const skill = findSkill(text, skills)
  if (skill) {
    const system = systems.find((s) => s.skills.includes(skill))
    const usedIn = projects.filter((p) => p.tech.some((t) => t.toLowerCase() === skill.toLowerCase()))
    return {
      text:
        `Yes, ${skill} is on ${first}'s stack${system ? `, under ${system.name.toLowerCase()}` : ''}.` +
        (usedIn.length ? ` You can see it in ${listOf(usedIn.slice(0, 3).map((p) => p.name))}.` : ''),
    }
  }

  const asksAboutTech = text.match(/\b(?:know|knows|use|uses|using|work with|works with|experience with|experience in|familiar with|good at|code in|program in)\s+([a-z0-9+#.]+)/)
  if (asksAboutTech && !['his', 'the', 'him', 'you', 'it', 'what', 'any'].includes(asksAboutTech[1])) {
    return {
      text: `${asksAboutTech[1][0].toUpperCase()}${asksAboutTech[1].slice(1)} isn't on his listed stack. Ask him directly; say "contact" and I'll show you how.`,
    }
  }

  // ——— Topics ———
  if (has(text, /\b(contact|email|mail|reach|hire|hiring|linkedin|github|talk|message|connect|available|availability|freelance|job)\b/)) {
    return {
      text: `${first} is open to work and collaboration. Reach him on GitHub (${profile.handle}) or LinkedIn, or use the email channel in Secure Comms.`,
      link: { href: profile.linkedin, label: 'LinkedIn profile' },
      action: { type: 'scroll', id: 'contact' },
    }
  }
  if (has(text, /\b(project|projects|repo|repos|built|build|portfolio|made|apps?)\b/)) {
    const top = projects.slice(0, 4).map((p) => `${p.name} (${p.commits} commits)`)
    return {
      text: top.length
        ? `His top builds by commits: ${listOf(top)}. Say a project's name for details.`
        : 'The project list is still loading. Try again in a moment.',
    }
  }
  if (has(text, /\b(skill|skills|stack|tech|technologies|languages?|frameworks?|tools|know|knows)\b/)) {
    return {
      text: systems.map((s) => `${s.name}: ${listOf(s.skills)}`).join('. ') + '.',
    }
  }
  if (has(text, /\b(where|location|located|based|live|lives|from|country|nepal)\b/)) {
    return { text: `${first} is based in Nepal.` }
  }
  if (has(text, /\b(learn|learning|interest|interests|focus|currently|goal|goals|ai|machine learning|future)\b/)) {
    return { text: `${profile.about[0]} ${profile.about[2]}` }
  }
  if (has(text, /\b(who|about|tell me|introduce|background|sanjeev|magar|he|him)\b/)) {
    return { text: `${profile.name}, ${profile.title.toLowerCase()}. ${profile.tagline} ${profile.about[1]}` }
  }

  return {
    text: `I don't have that on file. Ask about ${first}'s projects, skills or contact details, or say "help" for ideas.`,
  }
}
