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

/** A tiny knock in the hand when something is reached or picked (phones that can; an iPhone does not allow it to web apps). */
export const tick = (ms = 8): void => {
  try {
    navigator.vibrate?.(ms)
  } catch {
    /* not allowed here */
  }
}
