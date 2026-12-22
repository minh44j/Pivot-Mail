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
  return same && Math.abs(speed) > 0.55 && Math.abs(dx) > 36
}

/** A side with nothing on it gives only a little, like a door that is shut. */
export const stiff = (dx: number): number => Math.sign(dx) * 26 * (1 - Math.exp(-Math.abs(dx) / 80))

/** Pull to refresh: the further, the heavier. */
export const pulled = (dy: number): number => (dy <= 0 ? 0 : 150 * (1 - Math.exp(-dy / 190)))
export const PULL_AT = 62
