import { useSyncExternalStore } from 'react'
import { platform } from '../platform'

/** What a swipe on a mail does (You → Swipe). Kept on this phone. */
export type SwipeAction = 'delete' | 'archive' | 'flag' | 'unread' | 'none'
export const SWIPE_CHOICES: { id: SwipeAction; label: string }[] = [
  { id: 'delete', label: 'Delete' },
  { id: 'archive', label: 'Archive' },
  { id: 'flag', label: 'Flag' },
  { id: 'unread', label: 'Read / unread' },
  { id: 'none', label: 'Nothing' },
]
export interface Swipes {
  right: SwipeAction
  left: SwipeAction
}
const KEY = 'pm.swipes'
const START: Swipes = { right: 'delete', left: 'flag' }
const ok = (v: unknown): v is SwipeAction => SWIPE_CHOICES.some((c) => c.id === v)

let now: Swipes | null = null
const listeners = new Set<() => void>()
export function swipes(): Swipes {
  if (now) return now
  try {
    const v = JSON.parse(platform.storage.get(KEY) ?? '{}') as Partial<Swipes>
    now = { right: ok(v.right) ? v.right : START.right, left: ok(v.left) ? v.left : START.left }
  } catch {
    now = START
  }
  return now
}
export function setSwipes(change: Partial<Swipes>): void {
  now = { ...swipes(), ...change }
  platform.storage.set(KEY, JSON.stringify(now))
  listeners.forEach((f) => f())
}
export const useSwipes = (): Swipes =>
  useSyncExternalStore((f) => {
    listeners.add(f)
    return () => listeners.delete(f)
  }, swipes)

/* ---------- what comes after Delete or Archive in an open mail (his yes, 2027-01-02) ---------- */
export type After = 'list' | 'next' | 'prev'
export const AFTER: { id: After; label: string }[] = [
  { id: 'list', label: 'Back to the list' },
  { id: 'next', label: 'Next mail' },
  { id: 'prev', label: 'Mail before' },
]
export const afterDelete = (): After => AFTER.find((a) => a.id === platform.storage.get('pm.after'))?.id ?? 'list'
export const setAfterDelete = (a: After): void => void platform.storage.set('pm.after', a)

/* ---------- the size of the letters (the "…" menu; Minhaj, 2026-12-23) ---------- */
export const TEXT_STEPS = [85, 92, 100, 110, 120, 135, 150] as const
const SIZE = 'pm.phonetext'
let size = 0
const sizeListeners = new Set<() => void>()
/** In percent: the letters in the list and in an open mail. */
export function textSize(): number {
  if (!size) {
    const v = Number(platform.storage.get(SIZE))
    size = (TEXT_STEPS as readonly number[]).includes(v) ? v : 100
    show()
  }
  return size
}
const show = () => document.documentElement.style.setProperty('--tz', String(size / 100))
/** One step larger (1) or smaller (-1), or back to normal (0). */
export function stepText(dir: 1 | -1 | 0): void {
  const i = (TEXT_STEPS as readonly number[]).indexOf(textSize())
  size = dir === 0 ? 100 : (TEXT_STEPS[Math.max(0, Math.min(TEXT_STEPS.length - 1, i + dir))] as number)
  platform.storage.set(SIZE, String(size))
  show()
  sizeListeners.forEach((f) => f())
}
export const useTextSize = (): number =>
  useSyncExternalStore((f) => {
    sizeListeners.add(f)
    return () => sizeListeners.delete(f)
  }, textSize)

/** A tiny knock in the hand when something is reached or picked (phones that can; an iPhone does not allow it to web apps). */
export const tick = (ms = 8): void => {
  try {
    navigator.vibrate?.(ms)
  } catch {
    /* not allowed here */
  }
}
