/**
 * Iron mode lives in its own chunk (HUD components, theme CSS, fonts), so
 * Normal mode never downloads it. The promise is cached so React.lazy and
 * the suit-up transition share a single request.
 */
let pending

export function loadIron() {
  if (!pending) {
    pending = import('./IronHero.jsx').catch((err) => {
      pending = undefined
      throw err
    })
  }
  return pending
}
