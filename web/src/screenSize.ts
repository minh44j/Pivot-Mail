/**
 * The size of the whole screen (Minhaj, 2026-12-29: "Build two sizes"), apart from the size of the mail's own text (readerZoom.ts).
 * In the Windows / Mac app the window itself is enlarged and the app remembers it. In a browser it is the browser's own zoom, which
 * does the whole page and is remembered there: nothing to do for us.
 */
import { useSyncExternalStore } from 'react'
import { desktop } from './desktop'

export const SCREEN_STEPS = [80, 90, 100, 110, 125, 150] as const

/** Can this app change it? (No: a browser, or a desktop app from before 0.11.61.) */
export const canSizeScreen = (): boolean => typeof desktop()?.screenSize === 'function'

let now = 100
const listeners = new Set<() => void>()
const heard = (v: { size: number; fits: number } | null) => {
  if (!v || v.size === now) return
  now = v.size
  for (const f of listeners) f()
}

/** The step above or below; 0: back to 100%. */
export function nextSize(size: number, dir: 1 | -1 | 0): number {
  if (dir === 0) return 100
  const steps: readonly number[] = SCREEN_STEPS
  return (dir > 0 ? steps.find((s) => s > size) : steps.findLast((s) => s < size)) ?? size
}

export async function setScreenSize(size: number): Promise<void> {
  const v = (await desktop()?.screenSize?.(size)) ?? null
  heard(v)
  // The columns need their room: in a small window it is shown as large as fits, and grows with the window.
  if (v && v.fits < v.size) window.dispatchEvent(new Event('pm-screen-limit'))
}

/** Several quick presses: each one counts, in turn. */
let turn: Promise<void> = Promise.resolve()
export function stepScreen(dir: 1 | -1 | 0): void {
  turn = turn
    .then(async () => {
      heard((await desktop()?.screenSize?.()) ?? null) // another window may have changed it
      const to = nextSize(now, dir)
      if (to !== now) await setScreenSize(to)
    })
    .catch(() => undefined)
}

export function useScreenSize(): number {
  return useSyncExternalStore((f) => {
    listeners.add(f)
    void desktop()?.screenSize?.().then(heard).catch(() => undefined)
    return () => listeners.delete(f)
  }, () => now)
}
