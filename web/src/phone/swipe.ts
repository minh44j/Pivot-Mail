/** The sums behind the swipes, apart from the screen so they can be tested. */

/** Is this finger movement a swipe sideways ('x'), a scroll ('y'), or too small to tell? */
export function direction(dx: number, dy: number): 'x' | 'y' | null {
  const x = Math.abs(dx)
  const y = Math.abs(dy)
  if (x < 9 && y < 9) return null
  return x > y * 1.25 ? 'x' : 'y'
}

/** How far a row must be pulled before letting go does it: about a quarter of the screen. */
export const armAt = (width: number): number => Math.min(120, Math.max(72, width * 0.26))

/** Let go: does it count? Far enough, or a quick flick the same way. A flick back never counts. */
export function commits(dx: number, width: number, speed: number): boolean {
  const far = Math.abs(dx) >= armAt(width)
  const same = Math.sign(speed) === Math.sign(dx) || speed === 0
  if (far) return same || Math.abs(speed) < 0.35
  return same && Math.abs(speed) > 0.45 && Math.abs(dx) > 36
}

/** How fast the finger went at the end (px per ms). The rest before it moved does not count, or a flick from a thumb that lay
    still for a moment, or on a slow phone, was not seen. A finger that stopped before letting go has no speed. */
export function speedOf(t: { x: number; at: number }[], up: number): number {
  const last = t.at(-1)
  if (!last || up - last.at > 60) return 0
  const a = t.find((s, i) => i > 0 && last.at - s.at <= 120) ?? t[0]
  return a === last ? 0 : (last.x - a.x) / Math.max(1, last.at - a.at)
}

/** A side with nothing on it gives only a little, like a door that is shut. */
export const stiff = (dx: number): number => Math.sign(dx) * 26 * (1 - Math.exp(-Math.abs(dx) / 80))

/** Pull to refresh: the further, the heavier. */
export const pulled = (dy: number): number => (dy <= 0 ? 0 : 150 * (1 - Math.exp(-dy / 190)))
export const PULL_AT = 62
