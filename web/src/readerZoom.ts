/** Zoom of the reading pane (Minhaj 2026-12-03): the steps, kept in one place so the buttons, the pinch and the saved value agree. */
export const ZOOM_STEPS = [70, 80, 90, 100, 110, 125, 150, 175, 200] as const
export const DEFAULT_ZOOM = 100

/** A saved or typed value brought to the nearest allowed step (anything unreadable becomes 100). */
export function cleanZoom(v: unknown): number {
  const n = typeof v === 'number' ? v : Number.parseInt(String(v ?? ''), 10)
  if (!Number.isFinite(n)) return DEFAULT_ZOOM
  let best: number = ZOOM_STEPS[0]
  for (const s of ZOOM_STEPS) if (Math.abs(s - n) < Math.abs(best - n)) best = s
  return best
}

/** One step up (+1) or down (-1), stopping at the ends. */
export function stepZoom(current: number, dir: 1 | -1): number {
  const i = ZOOM_STEPS.indexOf(cleanZoom(current) as (typeof ZOOM_STEPS)[number])
  return ZOOM_STEPS[Math.max(0, Math.min(ZOOM_STEPS.length - 1, i + dir))] as number
}
