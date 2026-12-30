import { ROBOT } from './data/contacts'
import { iso } from './data/performance'
import { getThreadMeta, listMessageIds } from './gmail/client'
import { header, parseAddresses } from './gmail/mime'
import type { GMessage } from './gmail/mime'
import { platform } from './platform'

/**
 * How long answers take and what still waits for one (Staff performance, Minhaj 2026-12-30). Worked out here, in the person's own
 * browser, from who wrote when; only counts and minutes leave it.
 *
 * What counts: mail from people OUTSIDE Pivot, written to this mailbox. Newsletters, automatic mail, mail where the mailbox only
 * stands in Cc and a short "thank you" ask for no answer. Any Pivot address answering that person settles it.
 */

const OURS = /@(pivotscl\.com|pivottmc\.com|pivot-travels\.com)$/i
const LIST_OF_OURS = /pivotscl\.com|pivottmc\.com|pivot-travels\.com/i
/** "Thank you", "Noted with thanks", "Received", "شكرا" (a signature may follow): it closes the matter. */
const CLOSING = /^((dear|hi|hello|hey) [^,.!]{0,30}[,.!]? ?)?((many|noted|received|ok|okay|well) ?,? ?(with|received|noted)? ?)?(thanks|thank you|thank u|thx|noted|received|ok|okay|great|perfect|شكرا|شكراً|تم|تمام)(?![a-z\u0600-\u06ff])/i
/** …unless it goes on to ask for something. */
const ASKS = /[?؟]|\b(please|pls|plz|kindly|advise|confirm|send|share|need|require|request|when|update|quote|quotation|rate|attach|find|await|waiting|urgent|asap|could|can you|would)\b|يرجى|الرجاء|ارجو|نرجو|ممكن/i
/** Addresses anyone can have: only the same address is the same person there. */
const FREE = /@(gmail|googlemail|outlook|hotmail|live|msn|yahoo|ymail|icloud|me|aol|qq|163|126|foxmail|protonmail|proton)\./i
export const WAIT_DAYS = 14
const LONGEST = WAIT_DAYS * 1440

export interface Said {
  id: string
  at: number
  /** Sent from this mailbox */
  mine: boolean
  from: string
  /** Where an answer to it goes, when not to the sender (contact forms) */
  back: string[]
  /** Everyone it went to */
  to: string[]
  /** Somebody outside Pivot wrote it to this mailbox and may expect an answer */
  asks: boolean
}

const auto = (g: GMessage, from: string): boolean => {
  const h = (n: string) => (header(g.payload, n) ?? '').trim().toLowerCase()
  if (ROBOT.test(from) || (h('auto-submitted') && h('auto-submitted') !== 'no')) return true
  // A group of our own (info@…) also marks its mail as a list; what clients write to it is still from a person.
  if (LIST_OF_OURS.test(h('list-id'))) return false
  return Boolean(h('list-id') || h('list-unsubscribe')) || ['bulk', 'list', 'junk'].includes(h('precedence'))
}

export function read(g: GMessage, own: string): Said | null {
  const labels = g.labelIds ?? []
  if (['DRAFT', 'TRASH', 'SPAM'].some((l) => labels.includes(l))) return null
  const at = Number(g.internalDate)
  const from = (parseAddresses(header(g.payload, 'from'))[0]?.email ?? '').toLowerCase()
  if (!Number.isFinite(at) || !from) return null
  const people = (n: string) => parseAddresses(header(g.payload, n)).map((x) => x.email.toLowerCase()).filter(Boolean)
  const to = people('to')
  const cc = people('cc')
  const me = own.toLowerCase()
  const mine = labels.includes('SENT')
  const text = (g.snippet ?? '').replace(/&[#\w]+;/g, ' ').replace(/\s+/g, ' ').trim()
  const toMe = to.includes(me) || !cc.includes(me)
  return { id: g.id, at, mine, from, back: people('reply-to'), to: [...to, ...cc], asks: !mine && !OURS.test(from) && toMe && !auto(g, from) && !(CLOSING.test(text) && !ASKS.test(text)) }
}

/** One conversation: the minutes each of our answers took, and since when somebody waits (null: nobody). */
export function answers(all: (Said | null)[]): { took: { id: string; at: number; min: number }[]; since: number | null } {
  const said = all.filter((x): x is Said => x !== null).sort((a, b) => a.at - b.at)
  const took: { id: string; at: number; min: number }[] = []
  /** Who waits (the sender, or where they asked the answer to go), and since their first mail without one */
  const open = new Map<string, { at: number; who: string[] }>()
  for (const s of said) {
    if (s.asks) {
      if (!open.has(s.from)) open.set(s.from, { at: s.at, who: [s.from, ...s.back] })
      continue
    }
    if (!s.mine && !OURS.test(s.from)) continue
    // Written to them, or to somebody else at their company.
    const settled = [...open.values()].filter((o) => s.to.some((x) => o.who.some((w) => w === x || (!FREE.test(w) && w.split('@')[1] === x.split('@')[1]))))
    if (settled.length === 0) continue
    const min = Math.round((s.at - Math.min(...settled.map((o) => o.at))) / 60_000)
    if (s.mine && min <= LONGEST) took.push({ id: s.id, at: s.at, min })
    // (an answer in a conversation settles it for everyone in it)
    open.clear()
  }
  return { took, since: open.size > 0 ? Math.min(...[...open.values()].map((o) => o.at)) : null }
}

/** What this device already worked out for a mailbox, so no conversation is read twice (numbers and Gmail's ids, nothing of a mail). */
interface Kept {
  /** sent mail -> [when, minutes it took; -1 = not an answer] */
  sent: Record<string, [number, number]>
  /** conversation in the Inbox -> [its newest mails, waiting since; 0 = nobody waits] */
  box: Record<string, [string, number]>
}

const KEY = 'pm.answers'
/** All mailboxes; also in memory, so a device whose storage is full does not start over every time. */
let live: Record<string, Kept> | null = null
function keptOf(accountId: string): Kept {
  if (!live) {
    try {
      live = JSON.parse(platform.storage.get(KEY) ?? '{}') as Record<string, Kept>
    } catch {
      live = {}
    }
  }
  const k = live[accountId]
  return (live[accountId] = k && k.sent && k.box ? k : { sent: {}, box: {} })
}
/** Somebody else signs in here: nothing of the last person stays. */
export const forgetAnswers = (): void => {
  live = null
  platform.storage.remove(KEY)
}

const dayOf = (t: number): string => iso(new Date(t))

async function ids(accountId: string, q: string, cap: number): Promise<{ id: string; threadId: string }[]> {
  const out: { id: string; threadId: string }[] = []
  let token: string | undefined
  do {
    const page = await listMessageIds(accountId, { q, pageToken: token, max: 500 })
    out.push(...page.ids)
    token = page.next
  } while (token && out.length < cap)
  return out
}

/** Conversations read in one go: small bites, so opening mail never waits for the counting (each costs Gmail 10 units). */
export const BITE = 40

/**
 * Counts one mailbox. Returns the report once every conversation is known; null while there is more to read (call again a little
 * later: what was read is kept).
 */
export async function countAnswers(accountId: string, own: string, now = Date.now()): Promise<{ days: { day: string; minutes: number[] }[]; waiting: number; oldest: string | null } | null> {
  const kept = keptOf(accountId)
  const today = new Date(now)
  const from = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 7).getTime()
  const sent = await ids(accountId, `in:sent newer_than:${WAIT_DAYS}d`, 2000)
  const inbox = await ids(accountId, `in:inbox newer_than:${WAIT_DAYS}d -in:sent -category:promotions -category:social`, 2000)

  // The newest mail of ours and in the Inbox of every conversation (Gmail lists newest first): the same two = nothing changed.
  const lastSent = new Map<string, string>()
  for (const m of sent) if (!lastSent.has(m.threadId)) lastSent.set(m.threadId, m.id)
  const lastIn = new Map<string, string>()
  for (const m of inbox) if (!lastIn.has(m.threadId)) lastIn.set(m.threadId, m.id)
  const mark = (t: string) => `${lastIn.get(t)}/${lastSent.get(t) ?? ''}`

  /** Our own mail of the last 8 days: whose answers are timed */
  const week = await ids(accountId, `in:sent after:${Math.floor(from / 1000)}`, 2000)
  const timed = new Set(week.map((m) => m.id))
  for (const id of Object.keys(kept.sent)) if (!timed.has(id)) delete kept.sent[id]
  for (const t of Object.keys(kept.box)) if (!lastIn.has(t)) delete kept.box[t]

  const todo = new Set<string>()
  for (const [t] of lastIn) if (kept.box[t]?.[0] !== mark(t)) todo.add(t)
  for (const m of week) if (!kept.sent[m.id]) todo.add(m.threadId)
  const bite = [...todo].slice(0, BITE)
  for (const t of bite) {
    const said = (await getThreadMeta(accountId, t)).map((g) => read(g, own))
    const a = answers(said)
    for (const s of said) if (s?.mine && timed.has(s.id)) kept.sent[s.id] = [s.at, -1]
    for (const x of a.took) if (timed.has(x.id)) kept.sent[x.id] = [x.at, x.min]
    // (sent mail Gmail lists but the conversation no longer holds: never asked again)
    for (const m of week) if (m.threadId === t && !kept.sent[m.id]) kept.sent[m.id] = [0, -1]
    if (lastIn.has(t)) kept.box[t] = [mark(t), a.since ?? 0]
  }
  if (bite.length > 0) platform.storage.set(KEY, JSON.stringify(live))
  if (todo.size > bite.length) return null

  const days = new Map<string, number[]>()
  for (let i = 7; i >= 0; i--) days.set(dayOf(new Date(today.getFullYear(), today.getMonth(), today.getDate() - i).getTime()), [])
  for (const [at, min] of Object.values(kept.sent)) if (at >= from && min >= 0) days.get(dayOf(at))?.push(min)
  const since = Object.values(kept.box).map((x) => x[1]).filter((t) => t > now - LONGEST * 60_000)
  return { days: [...days].map(([day, minutes]) => ({ day, minutes })), waiting: since.length, oldest: since.length ? new Date(Math.min(...since)).toISOString() : null }
}
