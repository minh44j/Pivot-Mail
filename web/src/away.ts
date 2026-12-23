import { useSyncExternalStore } from 'react'
import { loadIgnored } from './localMeta'
import { platform } from './platform'
import { blockedSenders } from './trust'

/**
 * What our server does while Pivot Mail is closed (Minhaj 2026-12-23): sends mail at its time, and alerts a phone to new mail.
 * The mail stays in Gmail: a scheduled mail waits there as a draft, and only its id and time are given to the server.
 */
export interface AwaySend {
  id: string
  accountId: string
  draftId: string
  gmailId: string
  messageId: string
  dueAt: string
  status: 'waiting' | 'sending' | 'sent' | 'failed' | 'gone' | 'cancelled'
  reason: string
}
export type AwayStatus = AwaySend['status'] | 'unknown'

/** The server's answer; 'refused' when it answered no; null when no answer came (it may have been done all the same). */
async function ask<T>(body?: Record<string, unknown>): Promise<T | 'refused' | null> {
  try {
    const res = await fetch('/api/away', {
      ...(body ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) } : {}),
      credentials: 'same-origin',
      cache: 'no-store',
      signal: AbortSignal.timeout(20_000),
    })
    if (!(res.headers.get('content-type') ?? '').includes('application/json')) return res.status >= 500 ? null : 'refused'
    if (res.ok) return (await res.json()) as T
    // "unavailable" can come after the work was done (the database answered late): not a clear no.
    return res.status >= 500 && ((await res.json().catch(() => ({}))) as { error?: string }).error !== 'config' ? null : 'refused'
  } catch {
    return null
  }
}

let serverKey = ''
export async function fetchAway(): Promise<AwaySend[] | null> {
  const r = await ask<{ key?: string; sends?: AwaySend[] }>()
  if (!r || r === 'refused' || !Array.isArray(r.sends)) return null
  serverKey = r.key ?? serverKey
  return r.sends
}
export const offerSend = async (s: { accountId: string; draftId: string; gmailId: string; messageId: string; dueAt: string }): Promise<AwaySend | 'refused' | null> => {
  const r = await ask<{ send?: AwaySend }>({ do: 'send-add', ...s })
  return r === 'refused' ? r : (r?.send ?? null)
}
/** Takes a mail off the server's list; says what became of it (null: no answer, so nothing may be assumed). */
export const withdrawSend = async (by: { id: string } | { messageId: string }): Promise<AwayStatus | null> => {
  const r = await ask<{ status?: AwayStatus }>({ do: 'send-cancel', ...by })
  return r === 'refused' ? 'unknown' : (r?.status ?? null)
}
export const seenSend = (id: string): void => void ask({ do: 'send-seen', id })

/* ---------- alerts on this phone ---------- */

export type AlertState = 'unsupported' | 'install' | 'blocked' | 'off' | 'on' | 'busy'
interface Snapshot {
  state: AlertState
  muted: string[]
}

const ON = 'pm.alerts'
const MUTED = 'pm.alerts.muted'
const readMuted = (): string[] => {
  try {
    const v = JSON.parse(platform.storage.get(MUTED) ?? '[]') as unknown
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []
  } catch {
    return []
  }
}

function first(): AlertState {
  const ios = /iP(hone|ad|od)/.test(navigator.userAgent)
  const installed = document.documentElement.classList.contains('installed')
  // An iPhone gives alerts only to a web app opened from its Home Screen.
  if (ios && !installed) return 'install'
  if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) return 'unsupported'
  if (Notification.permission === 'denied') return 'blocked'
  return Notification.permission === 'granted' && platform.storage.get(ON) === '1' ? 'on' : 'off'
}

let snap: Snapshot | null = null
const subs = new Set<() => void>()
const get = (): Snapshot => (snap ??= { state: first(), muted: readMuted() })
const put = (s: Partial<Snapshot>) => {
  snap = { ...get(), ...s }
  for (const f of subs) f()
}
/** Back from the phone's settings, where alerts may just have been allowed or blocked. */
const recheck = () => {
  if (document.visibilityState !== 'visible' || get().state === 'busy') return
  const now = first()
  if (now !== get().state) put({ state: now })
}
export const useAlerts = (): Snapshot =>
  useSyncExternalStore((f) => {
    if (subs.size === 0) document.addEventListener('visibilitychange', recheck)
    subs.add(f)
    return () => {
      subs.delete(f)
      if (subs.size === 0) document.removeEventListener('visibilitychange', recheck)
    }
  }, get)
/** This phone gets its alerts from the server, so the open page does not give the same alert a second time. */
export const alertsOn = (): boolean => get().state === 'on'

async function hash(v: string): Promise<string> {
  const b = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(v.trim().toLowerCase())))
  return [...b].map((x) => x.toString(16).padStart(2, '0')).join('').slice(0, 32)
}

const ready = (): Promise<ServiceWorkerRegistration> =>
  Promise.race([
    navigator.serviceWorker.getRegistration('/').then((r) => r ?? navigator.serviceWorker.register('/sw.js', { scope: '/' })).then(() => navigator.serviceWorker.ready),
    new Promise<never>((_, no) => window.setTimeout(() => no(new Error('no helper')), 15_000)),
  ])

const sameKey = (a: ArrayBuffer | null | undefined, b: Uint8Array): boolean => {
  if (!a) return false
  const x = new Uint8Array(a)
  return x.length === b.length && x.every((v, i) => v === b[i])
}

async function signUp(): Promise<boolean> {
  if (!serverKey) await fetchAway()
  if (!serverKey) return false
  const key = Uint8Array.from(atob(serverKey.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0))
  const reg = await ready()
  let sub = await reg.pushManager.getSubscription()
  if (sub && !sameKey(sub.options.applicationServerKey, key)) {
    await sub.unsubscribe()
    sub = null
  }
  sub ??= await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key })
  const j = sub.toJSON()
  const skip = [...Object.keys(loadIgnored()).slice(-400), ...(await Promise.all(blockedSenders().slice(-400).map((x) => hash(x.replace(/^@/, '')))))]
  const r = await ask<{ ok?: boolean }>({ do: 'alerts-on', sub: { endpoint: j.endpoint, keys: j.keys }, muted: get().muted, skip })
  return !!r && r !== 'refused' && r.ok === true
}

/** "Turn on alerts": must be called from the tap itself (phones ask for permission only then). */
export async function turnAlertsOn(): Promise<{ ok: boolean; message: string }> {
  if (get().state === 'busy') return { ok: false, message: '' }
  const asked = Notification.requestPermission()
  put({ state: 'busy' })
  const p = await asked
  if (p !== 'granted') {
    put({ state: p === 'denied' ? 'blocked' : 'off' })
    return { ok: false, message: p === 'denied' ? 'Alerts are blocked. Allow them in your phone’s settings.' : 'Alerts are still off.' }
  }
  const ok = await signUp().catch((e: unknown) => {
    console.warn('[alerts] could not sign up', e)
    return false
  })
  platform.storage.set(ON, ok ? '1' : '0')
  put({ state: ok ? 'on' : 'off' })
  return ok ? { ok, message: 'Alerts are on for this phone.' } : { ok, message: 'Could not turn on alerts. Try again.' }
}

const current = async (): Promise<PushSubscription | null> => {
  if (!('serviceWorker' in navigator)) return null
  const reg = await navigator.serviceWorker.getRegistration('/')
  return (await reg?.pushManager?.getSubscription()) ?? null
}

/** Also on sign-out: the next person on this phone must not get the last one's mail. */
export async function turnAlertsOff(): Promise<void> {
  platform.storage.set(ON, '0')
  put({ state: first() })
  try {
    const s = await current()
    if (!s) return
    const gone = ask({ do: 'alerts-off', endpoint: s.endpoint })
    await s.unsubscribe() // from this moment nothing can arrive here, whatever the server still has
    await gone
  } catch {
    /* nothing was signed up */
  }
}

/** Every start: tells the server this phone is still in use, with the newest blocked senders and ignored conversations. */
export async function refreshAlerts(): Promise<void> {
  if (!alertsOn()) return
  await signUp().catch(() => false)
}

export async function muteAlerts(accountId: string, mute: boolean): Promise<boolean> {
  const before = get().muted
  const muted = mute ? [...new Set([...before, accountId])] : before.filter((x) => x !== accountId)
  put({ muted })
  const ok = await signUp().catch(() => false)
  if (ok) platform.storage.set(MUTED, JSON.stringify(muted))
  else put({ muted: before })
  return ok
}

export async function testAlert(): Promise<boolean> {
  const s = await current().catch(() => null)
  if (!s) return false
  const r = await ask<{ ok?: boolean }>({ do: 'alerts-test', endpoint: s.endpoint })
  return !!r && r !== 'refused' && r.ok === true
}
