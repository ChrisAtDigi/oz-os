/**
 * Sets CSS variables on an element and removes the ones a previous call set
 * that the new set leaves out, so a variable that only one theme or vibe
 * defines (such as --clay-raised) does not linger after switching away.
 * Returns the keys now set, to pass back in on the next call.
 */
export function applyVars(
  el: HTMLElement,
  vars: Record<string, string>,
  previous: ReadonlySet<string>
): Set<string> {
  const next = new Set(Object.keys(vars))
  for (const key of previous) {
    if (!next.has(key)) el.style.removeProperty(key)
  }
  for (const [key, value] of Object.entries(vars)) {
    el.style.setProperty(key, value)
  }
  return next
}
