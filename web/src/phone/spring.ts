/**
 * What is let go carries on at the finger's own speed and lands softly (2027-01-02). Before, everything started its way from a
 * standstill when the finger left it: pushed at full speed, it nearly stopped and then set off again. That one moment is what
 * made the app feel like a page and not like an app.
 */
const STEP = 16

/** Places from `from` to `to`, one every 16 ms, starting at `speed` (px per ms). Without speed: a soft start and a long landing. */
export function path(from: number, to: number, speed: number, soft = 0.02, most = 480): number[] {
  const a = from - to
  const b = speed + soft * a
  const out = [from]
  for (let t = STEP; t < most; t += STEP) {
    const x = to + (a + b * t) * Math.exp(-soft * t)
    // (never past its place: a panel that opened too far would show what is behind it)
    if (Math.abs(x - to) < 0.5 || Math.sign(x - to) !== Math.sign(a)) break
    out.push(x)
  }
  out.push(to)
  return out
}

/** Play it. What the style says underneath must already be (or become meanwhile) the place it ends. */
export function glideOn(el: HTMLElement, axis: 'X' | 'Y', places: number[], done?: () => void): void {
  el.style.transition = 'none'
  const a = el.animate(places.map((p) => ({ transform: `translate${axis}(${p.toFixed(1)}px)`, visibility: 'visible' as const })), { duration: (places.length - 1) * STEP })
  const end = () => {
    if (el.getAnimations().some((x) => x !== a && x.id === 'spring')) return
    el.style.transition = ''
    done?.()
  }
  a.id = 'spring'
  a.onfinish = end
}

/** The same movement as a curve for CSS (a sheet that is already taken away by the app plays its way out with it). */
export const curve = (places: number[]): string => {
  const a = places[0] as number
  const d = (places.at(-1) as number) - a || 1
  return `linear(${places.map((p) => ((p - a) / d).toFixed(3)).join(', ')})`
}

/** Let go of a panel that can be pushed away: does it go? `d` and `speed` count towards where it goes. */
export function leaves(d: number, size: number, speed: number, far = 0.3, flick = 0.4): boolean {
  if (speed < -0.12) return false // pushed back at the end: the person changed their mind
  return d > size * far || (d > 20 && speed > flick)
}
