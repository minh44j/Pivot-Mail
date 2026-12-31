import type { SendRow } from './away.js'
import { dbConfigured, eq, insert, rpc, select, update } from './_lib/db.js'
import { accessFor, gmail } from './_lib/gmail.js'
import type { Box } from './_lib/gmail.js'
import { json, logFail } from './_lib/http.js'
import { sendAlert, skipHash } from './_lib/push.js'
import type { Alert, Subscription } from './_lib/push.js'
import { vaultReady } from './_lib/vault.js'

/**
 * Called every minute by the database's timer (db/migrations/0007_away.sql), with a password only the two of them know.
 *  1. Mail whose time has come: its Gmail draft is sent. Taken first, sent after, so two runs never send one mail twice.
 *  2. Phones with alerts on: what is new in the Inbox of their mailboxes since the last look, sent as an alert.
 */
interface Person {
  id: string
  status: string
  sessions_valid_after: string | null
}

const inList = (ids: string[]): string => `in.(${ids.join(',')})`
const RETRY_S = [60, 120, 300, 600]
/** Gmail's own busy signs also come as 403; only these mean the mail itself is refused. */
const busy = (status: number, reason: string): boolean => status === 0 || status === 401 || status === 408 || status === 429 || status >= 500 || (status === 403 && /rateLimit|quota|backend/i.test(reason))

export async function POST(req: Request): Promise<Response> {
  if (!dbConfigured() || !vaultReady()) return json({ error: 'config' }, 503)
  const key = req.headers.get('x-pivot-key') ?? ''
  try {
    if (!/^[0-9a-f]{64}$/.test(key) || (await rpc<boolean>('background_key_ok', { p_key: key })) !== true) return json({ error: 'forbidden' }, 403)
  } catch (e) {
    logFail('background/key', e)
    return json({ error: 'unavailable' }, 503)
  }
  const done = { sent: 0, alerts: 0 }
  const [a, b] = await Promise.allSettled([sendDue(), alertNew()])
  if (a.status === 'fulfilled') done.sent = a.value
  else logFail('background/send', a.reason)
  if (b.status === 'fulfilled') done.alerts = b.value
  else logFail('background/alerts', b.reason)
  return json(done)
}

/** Runs `fn` over the list, a few at a time. One that fails does not stop the others. */
async function each<T>(list: T[], n: number, where: string, fn: (x: T) => Promise<void>): Promise<void> {
  const q = [...list]
  await Promise.all(
    Array.from({ length: Math.min(n, q.length) }, async () => {
      for (let x = q.shift(); x !== undefined; x = q.shift()) {
        try {
          await fn(x)
        } catch (e) {
          logFail(where, e)
        }
      }
    }),
  )
}

/* ---------- 1. Send later ---------- */

async function sendDue(): Promise<number> {
  const now = new Date().toISOString()
  const due = await select<SendRow>('scheduled_sends', `status=in.(waiting,sending)&next_at=lte.${encodeURIComponent(now)}&select=*&order=next_at&limit=60`)
  let sent = 0
  await each(due, 5, 'background/send', async (row) => {
    // Taken by this run: the same row can only be taken once (attempts moves with it). If a run dies half way, next_at brings the
    // mail back five minutes later, and Gmail is asked first whether it has gone.
    const [mine] = await update<SendRow>('scheduled_sends', `id=${eq(row.id)}&status=${eq(row.status)}&attempts=${eq(String(row.attempts))}`, {
      status: 'sending',
      attempts: row.attempts + 1,
      claimed_at: new Date().toISOString(),
      next_at: new Date(Date.now() + 5 * 60_000).toISOString(),
    })
    if (!mine) return
    const r = await sendOne(mine)
    if (r.status === 'waiting') {
      const wait = RETRY_S[mine.attempts - 1] ?? 900
      // Two days of trying is enough: then the person is told.
      if (Date.now() - Date.parse(mine.due_at) < 48 * 3_600_000) {
        await update('scheduled_sends', `id=${eq(mine.id)}`, { status: 'waiting', next_at: new Date(Date.now() + wait * 1000).toISOString(), reason: r.reason })
        return
      }
      r.status = 'failed'
    }
    await update('scheduled_sends', `id=${eq(mine.id)}`, { status: r.status, reason: r.reason })
    if (r.status === 'sent') sent++
    else if (r.status === 'failed') {
      console.error(`[pivot-mail] scheduled mail not sent: ${r.reason}`)
      const phones = await select<Subscription>('push_subscriptions', `user_id=${eq(mine.user_id)}&select=*`)
      await Promise.all((await allowed(phones)).map((s) => sendAlert(s, { title: 'Scheduled mail not sent', body: 'It is in your Drafts. Tap to open Pivot Mail.', tag: `send-${mine.id}`, url: '/' })))
    }
  })
  return sent
}

type Outcome = { status: 'sent' | 'failed' | 'gone' | 'waiting'; reason: string }

async function sendOne(row: SendRow): Promise<Outcome> {
  const [boxes, people, access] = await Promise.all([
    select<Box>('mail_accounts', `id=${eq(row.account_id)}&select=id,email,company,status`),
    select<Person>('app_users', `id=${eq(row.user_id)}&select=id,status,sessions_valid_after`),
    select('mailbox_access', `user_id=${eq(row.user_id)}&account_id=${eq(row.account_id)}&select=account_id`),
  ])
  const box = boxes[0]
  // Someone who has left, or lost the mailbox, does not send from it any more.
  if (!box || !people[0] || people[0].status === 'disabled' || access.length === 0) return { status: 'failed', reason: 'access' }
  const token = await accessFor(box)
  if (token === null) return { status: 'waiting', reason: 'google' }
  if (token === 'reconnect') return { status: 'failed', reason: 'reconnect' }

  const id = encodeURIComponent(row.draft_id)
  const d = await gmail<{ message?: { labelIds?: string[] } }>(box, token, `/drafts/${id}?format=minimal`)
  if (d.status === 404) return went(box, token, row)
  if (d.status !== 200) return { status: 'waiting', reason: `draft ${d.status}` }
  // Thrown away in Gmail or on another device: then it must not go.
  if (d.data?.message?.labelIds?.includes('TRASH')) return { status: 'gone', reason: 'deleted' }

  const r = await gmail(box, token, '/drafts/send', { method: 'POST', body: { id: row.draft_id } })
  if (r.status === 200) return { status: 'sent', reason: '' }
  if (r.status === 404) return went(box, token, row)
  if (busy(r.status, r.reason)) return { status: 'waiting', reason: `send ${r.status}` }
  return { status: 'failed', reason: `refused ${r.status}` }
}

/** The draft is no longer there: sent (an answer that got lost), or deleted by the person. Gmail knows. */
async function went(box: Box, token: string, row: SendRow): Promise<Outcome> {
  const r = await gmail<{ messages?: { id: string }[] }>(box, token, `/messages?q=${encodeURIComponent(`rfc822msgid:${row.message_id}`)}&labelIds=SENT&maxResults=1`)
  if (r.status !== 200) return { status: 'waiting', reason: `look ${r.status}` }
  return r.data?.messages?.length ? { status: 'sent', reason: '' } : { status: 'gone', reason: 'deleted' }
}

/* ---------- 2. Alerts ---------- */

/** Phones whose person may still have them: not switched off, and not signed out everywhere since. */
async function allowed(phones: Subscription[]): Promise<Subscription[]> {
  if (phones.length === 0) return []
  const people = await select<Person>('app_users', `id=${inList([...new Set(phones.map((p) => p.user_id))])}&select=id,status,sessions_valid_after`)
  const by = new Map(people.map((p) => [p.id, p]))
  return phones.filter((s) => {
    const p = by.get(s.user_id)
    return !!p && p.status !== 'disabled' && !(p.sessions_valid_after && Date.parse(s.session_at) < Math.floor(Date.parse(p.sessions_valid_after) / 1000) * 1000)
  })
}

interface Hist {
  historyId?: string
  nextPageToken?: string
  history?: { messagesAdded?: { message: { id: string; threadId: string; labelIds?: string[] } }[] }[]
}
interface Meta {
  id: string
  threadId: string
  labelIds?: string[]
  snippet?: string
  payload?: { headers?: { name: string; value: string }[] }
}

async function alertNew(): Promise<number> {
  const phones = await allowed(await select<Subscription>('push_subscriptions', 'select=*&limit=1000'))
  if (phones.length === 0) return 0
  const access = await select<{ user_id: string; account_id: string }>('mailbox_access', `user_id=${inList([...new Set(phones.map((p) => p.user_id))])}&select=user_id,account_id`)
  const wants = new Map<string, Subscription[]>()
  for (const s of phones) for (const a of access) if (a.user_id === s.user_id && !s.muted.includes(a.account_id)) wants.set(a.account_id, [...(wants.get(a.account_id) ?? []), s])
  if (wants.size === 0) return 0
  const ids = [...wants.keys()]
  const [boxes, marks] = await Promise.all([
    select<Box>('mail_accounts', `id=${inList(ids)}&status=eq.active&select=id,email,company,status`),
    select<{ account_id: string; history_id: string; checked_at: string }>('mail_watch', `account_id=${inList(ids)}&select=*`),
  ])
  let count = 0
  await each(boxes, 6, 'background/alerts', async (box) => {
    count += await lookAt(box, marks.find((m) => m.account_id === box.id), wants.get(box.id) ?? [])
  })
  return count
}

async function lookAt(box: Box, mark: { history_id: string; checked_at: string } | undefined, phones: Subscription[]): Promise<number> {
  const token = await accessFor(box)
  if (token === null || token === 'reconnect') return 0
  const restart = async () => {
    const p = await gmail<{ historyId: string }>(box, token, '/profile')
    if (p.data?.historyId) await insert('mail_watch', { account_id: box.id, history_id: String(p.data.historyId), checked_at: new Date().toISOString() }, 'account_id')
    return 0
  }
  // Never looked at, or not for an hour (nobody had alerts on, or the timer stood still): start from now, not with a flood of old mail.
  if (!mark || Date.now() - Date.parse(mark.checked_at) > 3_600_000) return restart()

  const found = new Map<string, string>()
  let latest = mark.history_id
  let page = ''
  for (let i = 0; i < 5; i++) {
    const h = await gmail<Hist>(box, token, `/history?startHistoryId=${encodeURIComponent(mark.history_id)}&historyTypes=messageAdded&labelId=INBOX&maxResults=100${page ? `&pageToken=${encodeURIComponent(page)}` : ''}`)
    if (h.status === 404) return restart()
    if (!h.data) return 0 // asked again in a minute, from the same place
    latest = String(h.data.historyId ?? latest)
    for (const x of h.data.history ?? []) for (const { message: m } of x.messagesAdded ?? []) if (m.labelIds?.includes('INBOX') && m.labelIds.includes('UNREAD') && !m.labelIds.includes('SENT') && !m.labelIds.includes('DRAFT')) found.set(m.id, m.threadId)
    page = h.data.nextPageToken ?? ''
    if (!page) break
  }
  // Moved on before the alerts go out: two runs at once give one alert, not two.
  const [moved] = await update('mail_watch', `account_id=${eq(box.id)}&history_id=${eq(mark.history_id)}`, { history_id: latest, checked_at: new Date().toISOString() })
  if (!moved || found.size === 0) return 0

  const mails: Meta[] = []
  await each([...found.keys()].slice(0, 25), 5, 'background/mail', async (id) => {
    const ask = () => gmail<Meta>(box, token, `/messages/${encodeURIComponent(id)}?format=metadata&metadataHeaders=From&metadataHeaders=Subject`)
    let m = await ask()
    if (!m.data) {
      await new Promise((go) => setTimeout(go, 1500)) // announced, not there yet: once more, or its alert would never come
      m = await ask()
    }
    // Read or moved meanwhile (on the computer): no alert.
    if (m.data?.labelIds?.includes('INBOX') && m.data.labelIds.includes('UNREAD')) mails.push(m.data)
  })
  // Our own mailboxes often send without a name ("support@…"): the alert then says whose it is.
  const nameless = [...new Set(mails.map((m) => fromOf(header(m, 'from'))).filter((f) => f.name.toLowerCase() === f.email && /^[a-z0-9._+-]+@(?:pivotscl|pivottmc)\.com$/.test(f.email)).map((f) => f.email))]
  const ours = nameless.length ? await select<{ email: string; display_name: string }>('mail_accounts', `email=${inList(nameless.map(encodeURIComponent))}&select=email,display_name`).catch(() => []) : []
  const known = Object.fromEntries(ours.map((x) => [x.email, x.display_name.trim()]))
  let n = 0
  await Promise.all(
    phones.map(async (s) => {
      for (const a of alertsFor(box, mails, s, known)) if (await sendAlert(s, a)) n++
    }),
  )
  return n
}

const header = (m: Meta, name: string): string => (m.payload?.headers?.find((h) => h.name.toLowerCase() === name)?.value ?? '').slice(0, 1000)

export function fromOf(v: string): { name: string; email: string } {
  const m = /^\s*(?:"?((?:[^"\\]|\\.)*?)"?\s*)?<([^<>]+)>\s*$/.exec(v)
  const email = (m?.[2] ?? v).trim().toLowerCase()
  return { name: decodeWords((m?.[1] ?? '').replace(/\\(.)/g, '$1').trim()) || email, email }
}

/** "=?utf-8?B?…?=" in a name or subject, as letters. */
export function decodeWords(s: string): string {
  return s.replace(/\?=\s+=\?/g, '?==?').replace(/=\?([\w-]+)(?:\*[\w-]+)?\?([bq])\?([^?]*)\?=/gi, (all, cs: string, enc: string, text: string) => {
    try {
      const bytes = enc.toLowerCase() === 'b' ? Buffer.from(text, 'base64') : Buffer.from(text.replace(/_/g, ' ').replace(/=([0-9a-f]{2})/gi, (_, h: string) => String.fromCharCode(parseInt(h, 16))), 'latin1')
      return new TextDecoder(cs).decode(bytes)
    } catch {
      return all
    }
  })
}

const plain = (s: string): string => s.replace(/&#(\d+);/g, (_, n: string) => (Number(n) > 0 && Number(n) <= 0x10ffff ? String.fromCodePoint(Number(n)) : '')).replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').replace(/[\u200b-\u200d\u034f\ufeff\u00ad]/g, '').replace(/\s+/g, ' ').trim()

/** The subject with "Re:" and "Fwd:" said once, not five times. */
const subjectOf = (m: Meta): string => {
  const s = decodeWords(header(m, 'subject')).replace(/\s+/g, ' ').trim()
  return s.replace(/^((?:re|fwd?)\s*:)\s*(?:(?:re|fwd?)\s*:\s*)+/i, '$1 ') || '(no subject)'
}

/** The first words that say something: without the subject again, without "Dear team,", and ending at a whole word. */
export function gist(snippet: string, subject: string): string {
  let s = plain(snippet)
  if (s.toLowerCase().startsWith(subject.toLowerCase())) s = s.slice(subject.length).replace(/^[\s.,:;|–—-]+/, '')
  s = s.replace(/^(?:dear|hello|hi|hey|good (?:morning|afternoon|evening|day)|greetings)\b[^,.!?:]{0,40}[,!]\s*/i, '') || s
  if (s.length <= 100) return s
  const cut = s.slice(0, 100)
  return `${(cut.includes(' ') ? cut.slice(0, cut.lastIndexOf(' ')) : cut).replace(/[\s.,:;|–—-]+$/, '')}…`
}

/** Up to three mails are named one by one; more become one line, so a busy minute does not fill the phone. */
export function alertsFor(box: Pick<Box, 'id' | 'email'>, mails: Meta[], s: Pick<Subscription, 'skip'>, known: Record<string, string> = {}): Alert[] {
  /** The person's name; without one the name of our own mailbox, else the address. */
  const who = (m: Meta) => {
    const f = fromOf(header(m, 'from'))
    return f.name.toLowerCase() === f.email ? known[f.email] || f.email : f.name
  }
  const skip = new Set(s.skip)
  const list = mails.filter((m) => {
    const { email } = fromOf(header(m, 'from'))
    const parts = [email, email.split('@')[1] ?? '']
    return email !== box.email && !skip.has(`${box.id}/${m.threadId}`) && !parts.some((x) => x && skip.has(skipHash(x)))
  })
  if (list.length > 3) {
    const names = [...new Set(list.map(who))]
    return [{ title: `${list.length} new mails`, body: `${names.slice(0, 3).join(', ')}${names.length > 3 ? '…' : ''}\n${box.email}`, tag: `box-${box.id}`, url: `/?open=${box.id}` }]
  }
  return list.map((m) => ({
    title: who(m),
    body: [subjectOf(m), gist(m.snippet ?? '', subjectOf(m))].filter(Boolean).join('\n'),
    tag: `mail-${m.id}`,
    url: `/?open=${box.id}:${m.id}&t=${m.threadId}`,
  }))
}
