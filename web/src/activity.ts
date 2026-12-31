import { listMessageIds } from './gmail/client'
import { daysOf, iso } from './data/performance'
import type { PerfData } from './data/performance'
import { platform } from './platform'
import { countAnswers } from './replies'

/** Browser side of activity tracking (server: web/api/activity.ts). */

async function post(body: unknown): Promise<boolean> {
  try {
    const res = await fetch('/api/activity', { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })
    return res.ok
  } catch {
    return false
  }
}

/**
 * One "active minute" a minute while the window is visible and the person has used the mouse or keyboard in the last two minutes.
 * An idle tab left open overnight records nothing.
 */
export function startHeartbeat(): () => void {
  let lastInput = Date.now()
  const touch = () => {
    lastInput = Date.now()
  }
  const events = ['pointerdown', 'keydown', 'wheel', 'touchstart'] as const
  for (const e of events) window.addEventListener(e, touch, { passive: true })
  const beat = () => {
    if (document.visibilityState === 'visible' && Date.now() - lastInput < 120_000) void post({ kind: 'heartbeat' })
  }
  beat()
  const t = window.setInterval(beat, 60_000)
  return () => {
    window.clearInterval(t)
    for (const e of events) window.removeEventListener(e, touch)
  }
}

async function countIds(accountId: string, q: string, cap = 1000): Promise<number> {
  let n = 0
  let token: string | undefined
  do {
    const page = await listMessageIds(accountId, { q, pageToken: token, max: 100 })
    n += page.ids.length
    token = page.next
  } while (token && n < cap)
  return Math.min(n, cap)
}

interface Saved {
  sent: number
  received: number
  at: number
}

/**
 * Counts the person's own sent and received mail per day straight from Gmail (today and the previous week) and reports the totals.
 * Finished days are measured once; today is refreshed every 20 minutes. Only counts are sent, never subjects or addresses.
 */
export async function reportMailStats(accountIds: string[]): Promise<void> {
  const now = new Date()
  const store: Record<string, Record<string, Saved>> = (() => {
    try {
      return JSON.parse(platform.storage.get('pm.stats') ?? '{}') as Record<string, Record<string, Saved>>
    } catch {
      return {}
    }
  })()
  const out: { accountId: string; day: string; sent: number; received: number }[] = []
  for (const id of accountIds) {
    for (let back = 0; back <= 7; back++) {
      const d0 = new Date(now.getFullYear(), now.getMonth(), now.getDate() - back)
      const day = iso(d0)
      const saved = store[id]?.[day]
      if (saved && (back > 0 ? saved.at > d0.getTime() + 86_400_000 : Date.now() - saved.at < 20 * 60_000)) continue
      const a = Math.floor(d0.getTime() / 1000)
      const b = a + 86_400
      const sent = await countIds(id, `in:sent after:${a} before:${b}`)
      const received = await countIds(id, `-in:sent -in:drafts -in:trash -in:spam after:${a} before:${b}`)
      ;(store[id] ??= {})[day] = { sent, received, at: Date.now() }
      out.push({ accountId: id, day, sent, received })
    }
  }
  if (out.length === 0) return
  if (await post({ kind: 'stats', stats: out })) platform.storage.set('pm.stats', JSON.stringify(store))
}

/** Answers of each mailbox (replies.ts), a small bite at a time. True: there is more to read, come back soon. */
export async function reportAnswers(boxes: { id: string; email: string }[]): Promise<boolean> {
  let more = false
  for (const b of boxes) {
    // (one mailbox in trouble does not stop the others)
    const r = await countAnswers(b.id, b.email).catch(() => undefined)
    if (r === null) more = true
    else if (r) await post({ kind: 'replies', accountId: b.id, ...r })
  }
  return more
}

type Raw = Omit<PerfData, 'now' | 'people' | 'waiting'> & { now: string; people: (Omit<PerfData['people'][number], 'last'> & { last: string | null })[]; waiting: { u: string; a: string; n: number; o: string | null; at: string }[] }
const ms = (t: string | null): number | null => (t ? Date.parse(t) : null)

/** The administrator's figures of the last 60 days. */
export async function fetchPerformance(): Promise<PerfData | null> {
  const days = daysOf(Date.now(), 60)
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone
  try {
    const res = await fetch(`/api/activity?from=${days[0]}&to=${days[59]}&tz=${encodeURIComponent(tz)}`, { credentials: 'same-origin', headers: { accept: 'application/json' } })
    if (!res.ok || !(res.headers.get('content-type') ?? '').includes('application/json')) return null
    const { data } = (await res.json()) as { data: Raw }
    return { ...data, now: Date.parse(data.now), people: data.people.map((p) => ({ ...p, name: p.name || p.email, last: ms(p.last) })), waiting: data.waiting.map((w) => ({ ...w, o: ms(w.o), at: Date.parse(w.at) })) }
  } catch {
    return null
  }
}

let photos: { at: number; got: Promise<Record<string, string>> } | null = null
/** Everyone's photo from Pivot OS, by person's id (administrators). Kept an hour; none = the screens show initials. */
export function fetchPhotos(): Promise<Record<string, string>> {
  if (photos && Date.now() - photos.at < 3_600_000) return photos.got
  const got = fetch('/api/activity?photos=1', { credentials: 'same-origin', headers: { accept: 'application/json' } })
    .then(async (r) => (r.ok ? ((await r.json()) as { photos?: Record<string, string> }).photos ?? {} : {}))
    .catch(() => ({}) as Record<string, string>)
  photos = { at: Date.now(), got }
  void got.then((x) => {
    if (Object.keys(x).length === 0) photos = null // (Pivot OS away: ask again next time)
  })
  return got
}

/** Your own staff photo; null = none on your staff record, undefined = no answer. */
export async function fetchMyPhoto(): Promise<string | null | undefined> {
  try {
    const r = await fetch('/api/activity?photos=me', { credentials: 'same-origin', headers: { accept: 'application/json' } })
    if (!r.ok || !(r.headers.get('content-type') ?? '').includes('application/json')) return undefined
    const { photo } = (await r.json()) as { photo?: string | null }
    return photo === null ? null : typeof photo === 'string' && photo.startsWith('https://') ? photo : undefined
  } catch {
    return undefined
  }
}
