import { dbConfigured, eq, insert, remove, select, update } from './_lib/db.js'
import { hostOf, json, logFail, originOf } from './_lib/http.js'
import { pushHost, sendAlert, vapid } from './_lib/push.js'
import type { Subscription } from './_lib/push.js'
import { currentUser, sessionOf } from './_lib/session.js'
import { vaultReady } from './_lib/vault.js'

/**
 * What the server does for a person while Pivot Mail is closed: mail to send at a time, and alerts on a phone.
 *  GET                         { key, sends }: the key a phone signs up with, and this person's mail that is waiting or did not go
 *  POST {do:'send-add'}        this Gmail draft goes at this time (offered twice = one entry)
 *  POST {do:'send-cancel'}     not any more; answers what became of it, so a mail is never sent twice
 *  POST {do:'send-seen'}       the person knows it did not go
 *  POST {do:'alerts-on' | 'alerts-off' | 'alerts-test'}
 * The mail itself stays in Gmail: only the draft's id and the time come here.
 */
const UUID = /^[0-9a-f-]{36}$/i
const GID = /^[\w-]{1,100}$/
const MID = /^[\w.+@-]{5,200}$/
const B64 = /^[\w+/=-]{8,190}$/
const err = (code: string, status: number) => json({ error: code }, status)

export interface SendRow {
  id: string
  account_id: string
  user_id: string
  message_id: string
  draft_id: string
  gmail_id: string
  due_at: string
  next_at: string
  status: 'waiting' | 'sending' | 'sent' | 'failed' | 'gone' | 'cancelled'
  attempts: number
  claimed_at: string | null
  reason: string
  seen: boolean
}
const shown = (r: SendRow) => ({ id: r.id, accountId: r.account_id, draftId: r.draft_id, gmailId: r.gmail_id, messageId: r.message_id, dueAt: r.due_at, status: r.status, reason: r.reason })

const boxesOf = async (userId: string): Promise<string[]> => (await select<{ account_id: string }>('mailbox_access', `user_id=${eq(userId)}&select=account_id`)).map((x) => x.account_id)

export async function GET(req: Request): Promise<Response> {
  if (!hostOf(req) || !dbConfigured() || !vaultReady()) return err('config', 503)
  try {
    const me = await currentUser(req)
    if (!me || !me.id) return err('session', 401)
    const [boxes, k] = await Promise.all([boxesOf(me.id), vapid()])
    const rows = boxes.length === 0 ? [] : await select<SendRow>('scheduled_sends', `account_id=in.(${boxes.join(',')})&status=in.(waiting,sending,failed,gone)&seen=is.false&select=*&order=due_at&limit=500`)
    // A mail that did not go is said to the person who wrote it, not to everyone who opens that mailbox.
    return json({ key: k.publicKey, sends: rows.filter((r) => r.status === 'waiting' || r.status === 'sending' || r.user_id === me.id).map(shown) })
  } catch (e) {
    logFail('away', e)
    return err('unavailable', 503)
  }
}

export async function POST(req: Request): Promise<Response> {
  const host = hostOf(req)
  if (!host || !dbConfigured() || !vaultReady()) return err('config', 503)
  if (req.headers.get('origin') !== originOf(host)) return err('forbidden', 403)
  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>
  const str = (k: string): string => (typeof b[k] === 'string' ? (b[k] as string) : '')
  try {
    const me = await currentUser(req)
    const session = sessionOf(req)
    if (!me || !me.id || !session) return err('session', 401)
    const mine = async (accountId: string) => UUID.test(accountId) && (await select('mailbox_access', `user_id=${eq(me.id as string)}&account_id=${eq(accountId)}&select=account_id`)).length > 0

    if (b.do === 'send-add') {
      const due = Date.parse(str('dueAt'))
      if (!GID.test(str('draftId')) || !GID.test(str('gmailId')) || !MID.test(str('messageId')) || !Number.isFinite(due) || due > Date.now() + 2 * 366 * 86_400_000) return err('invalid', 400)
      if (!(await mine(str('accountId')))) return err('forbidden', 403)
      const had = (await select<SendRow>('scheduled_sends', `message_id=${eq(str('messageId'))}&select=*`))[0]
      if (had) return had.user_id === me.id ? json({ send: shown(had) }) : err('invalid', 400)
      const at = new Date(due).toISOString()
      const [row] = await insert<SendRow>('scheduled_sends', { account_id: str('accountId'), user_id: me.id, message_id: str('messageId'), draft_id: str('draftId'), gmail_id: str('gmailId'), due_at: at, next_at: at })
      return row ? json({ send: shown(row) }) : err('unavailable', 503)
    }

    if (b.do === 'send-cancel' || b.do === 'send-seen') {
      const by = UUID.test(str('id')) ? `id=${eq(str('id'))}` : MID.test(str('messageId')) ? `message_id=${eq(str('messageId'))}` : ''
      if (!by) return err('invalid', 400)
      const row = (await select<SendRow>('scheduled_sends', `${by}&select=*`))[0]
      if (!row) return json({ status: 'unknown' })
      if (!(await mine(row.account_id))) return err('forbidden', 403)
      if (b.do === 'send-seen') {
        if (row.user_id === me.id) await update('scheduled_sends', `id=${eq(row.id)}`, { seen: true })
        return json({ status: row.status })
      }
      // Only while it still waits: once the timer has taken it, it is on its way.
      const [off] = await update<SendRow>('scheduled_sends', `id=${eq(row.id)}&status=eq.waiting`, { status: 'cancelled' })
      if (off) return json({ status: 'cancelled' })
      const now = (await select<SendRow>('scheduled_sends', `id=${eq(row.id)}&select=*`))[0]
      return json({ status: now?.status ?? 'unknown' })
    }

    if (b.do === 'alerts-on') {
      const sub = (b.sub ?? {}) as { endpoint?: unknown; keys?: { p256dh?: unknown; auth?: unknown } }
      const { endpoint } = sub
      const p256dh = sub.keys?.p256dh
      const auth = sub.keys?.auth
      if (typeof endpoint !== 'string' || endpoint.length >= 1000 || !pushHost(endpoint) || typeof p256dh !== 'string' || !B64.test(p256dh) || typeof auth !== 'string' || !B64.test(auth) || auth.length >= 100) return err('invalid', 400)
      const list = (v: unknown, ok: RegExp, max: number): string[] => (Array.isArray(v) ? [...new Set(v.filter((x): x is string => typeof x === 'string' && ok.test(x)))].slice(0, max) : [])
      // One phone, one person: signing in as somebody else on it moves the alerts to them.
      const [row] = await insert<Subscription>(
        'push_subscriptions',
        { user_id: me.id, endpoint, p256dh, auth, muted: list(b.muted, UUID, 100), skip: list(b.skip, /^[\w/-]{8,80}$/, 1000), session_at: new Date(session.iat * 1000).toISOString(), last_seen_at: new Date().toISOString(), site: originOf(host) },
        'endpoint',
      )
      return row ? json({ ok: true }) : err('unavailable', 503)
    }
    if (b.do === 'alerts-off') {
      if (str('endpoint')) await remove('push_subscriptions', `endpoint=${eq(str('endpoint'))}&user_id=${eq(me.id)}`)
      return json({ ok: true })
    }
    if (b.do === 'alerts-test') {
      const s = (await select<Subscription>('push_subscriptions', `endpoint=${eq(str('endpoint'))}&user_id=${eq(me.id)}&select=*`))[0]
      if (!s) return err('unknown', 404)
      return json({ ok: await sendAlert(s, { title: 'Pivot Mail', body: 'Alerts work on this phone.', tag: 'test', url: '/' }) })
    }
    return err('invalid', 400)
  } catch (e) {
    logFail('away', e)
    return err('unavailable', 503)
  }
}
