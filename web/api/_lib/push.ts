import { createHash } from 'node:crypto'
import webpush from 'web-push'
import { eq, insert, remove, select } from './db.js'
import { open, seal } from './vault.js'

/** Alerts on phones (Web Push). The text is encrypted for that one phone: neither Apple nor Google can read it on the way. */
export interface Subscription {
  id: string
  user_id: string
  endpoint: string
  p256dh: string
  auth: string
  muted: string[]
  skip: string[]
  session_at: string
  /** The address its Pivot Mail was opened on; empty until it is opened again after 2026-12-23 */
  site?: string
}

export interface Alert {
  title: string
  body: string
  /** Alerts with the same tag replace each other */
  tag: string
  /** What a tap opens, on our own site */
  url: string
}

let keys: { publicKey: string; privateKey: string } | null = null
export const forgetKeys = (): void => void (keys = null)

export async function vapid(): Promise<{ publicKey: string; privateKey: string }> {
  if (keys) return keys
  const read = async () => {
    const row = (await select<{ public_key: string; private_enc: string }>('server_keys', `name=${eq('vapid')}&select=public_key,private_enc`))[0]
    if (!row) return null
    const priv = open(row.private_enc, 'vapid')
    if (!priv) throw new Error('alert key does not open')
    return { publicKey: row.public_key, privateKey: priv }
  }
  let k = await read()
  if (!k) {
    const made = webpush.generateVAPIDKeys()
    // Two servers starting at once: the first one's keys count (a phone is tied to the key it signed up with).
    await insert('server_keys', { name: 'vapid', public_key: made.publicKey, private_enc: seal(made.privateKey, 'vapid') }).catch(() => undefined)
    k = await read()
  }
  if (!k) throw new Error('alert key missing')
  return (keys = k)
}

/** Only the real push services: the server must not be made to call any other address. */
export function pushHost(endpoint: string): boolean {
  try {
    const u = new URL(endpoint)
    return u.protocol === 'https:' && !u.port && !u.username && /^(fcm\.googleapis\.com|web\.push\.apple\.com|updates\.push\.services\.mozilla\.com|[a-z0-9-]+\.notify\.windows\.com)$/.test(u.hostname)
  } catch {
    return false
  }
}

/**
 * The words of an alert, twice in one message. "web_push: 8030" is the form an iPhone (iOS 18.4 and later) shows by itself: before, it
 * had to wake our service worker first, and with the app closed it sometimes only did so when the app was opened. Every other phone
 * ignores that part and gives the plain fields to sw.js, as before.
 */
export function payload(a: Alert, site?: string): string {
  const title = a.title.slice(0, 120)
  const body = a.body.slice(0, 300)
  const plain = { title, body, tag: a.tag, url: a.url }
  if (!site || !/^https:\/\/[a-z0-9.-]+$/.test(site)) return JSON.stringify(plain)
  return JSON.stringify({ web_push: 8030, notification: { title, body, tag: a.tag, navigate: site + a.url, silent: false }, ...plain })
}

/** Sends one alert. A phone that no longer exists (alerts turned off there, app removed) is forgotten. */
export async function sendAlert(s: Subscription, a: Alert): Promise<boolean> {
  if (!pushHost(s.endpoint)) return false
  const k = await vapid()
  const body = payload(a, s.site)
  const r = webpush.generateRequestDetails({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, body, {
    vapidDetails: { subject: 'https://mail.pivotscl.com', publicKey: k.publicKey, privateKey: k.privateKey },
    TTL: 12 * 3600,
    urgency: 'high',
    contentEncoding: 'aes128gcm',
  })
  try {
    const headers = Object.fromEntries(Object.entries(r.headers).filter(([n]) => n.toLowerCase() !== 'content-length').map(([n, v]) => [n, String(v)]))
    const res = await fetch(r.endpoint, { method: 'POST', headers, body: new Uint8Array(r.body as Buffer), redirect: 'error', signal: AbortSignal.timeout(10_000) })
    if (res.status === 404 || res.status === 410) await remove('push_subscriptions', `id=${eq(s.id)}`)
    else if (!res.ok) console.error(`[pivot-mail] alert refused by the push service: ${res.status}`)
    return res.ok
  } catch {
    return false
  }
}

/** A blocked sender is kept as a hash (an address or a whole domain), so no address of theirs is stored. */
export const skipHash = (v: string): string => createHash('sha256').update(v.trim().toLowerCase()).digest('hex').slice(0, 32)
