import type { Message } from './types'

export function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return '?'
  const first = parts[0]?.[0] ?? ''
  const last = parts.length > 1 ? (parts[parts.length - 1]?.[0] ?? '') : ''
  return (first + last).toUpperCase()
}

/** Newest first / oldest first. Every date is kept the same way (ISO, UTC), so plain text order is time order, and far quicker than localeCompare. */
export const newestFirst = (a: { date: string }, b: { date: string }): number => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0)
export const oldestFirst = (a: { date: string }, b: { date: string }): number => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0)

/** When today, yesterday, and 6 and 13 days ago began: worked out once a day, not once a mail (a list has thousands). */
let days = { from: 0, to: 0, starts: [0, 0, 0, 0] as [number, number, number, number] }
export function dayStarts(now: Date): [number, number, number, number] {
  const t = now.getTime()
  if (t < days.from || t >= days.to) {
    const at = (back: number) => new Date(now.getFullYear(), now.getMonth(), now.getDate() - back).getTime()
    days = { from: at(0), to: at(-1), starts: [at(0), at(1), at(6), at(13)] }
  }
  return days.starts
}

export function groupLabel(iso: string, now: Date = new Date()): string {
  const [today, yesterday, week, lastWeek] = dayStarts(now)
  const t = Date.parse(iso)
  return t >= today ? 'Today' : t >= yesterday ? 'Yesterday' : t >= week ? 'Earlier this week' : t >= lastWeek ? 'Last week' : 'Older'
}

const lineTime = new Intl.DateTimeFormat([], { hour: '2-digit', minute: '2-digit' })
const lineDay = new Intl.DateTimeFormat([], { weekday: 'short' })
const lineDate = new Intl.DateTimeFormat([], { day: 'numeric', month: 'short' })
export function formatListTime(iso: string, now: Date = new Date()): string {
  const [today, , week] = dayStarts(now)
  const t = Date.parse(iso)
  return Number.isNaN(t) ? '' : (t >= today ? lineTime : t >= week ? lineDay : lineDate).format(t)
}

/** On a phone the line is short: "Today 08:56 PM", "Tue 15 Dec 08:56 PM", and the year only when it is another one. */
export function formatShortDate(iso: string, now = new Date()): string {
  const d = new Date(iso)
  const time = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  if (d.toDateString() === now.toDateString()) return `Today ${time}`
  const day = d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', ...(d.getFullYear() !== now.getFullYear() && { weekday: undefined, year: 'numeric' }) })
  return `${day.replace(',', '')} ${time}`
}

export function formatFullDate(iso: string): string {
  return new Date(iso).toLocaleString([], {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export interface ParsedQuery {
  terms: string[]
  from?: string
  to?: string
  subject?: string
  label?: string
  hasAttachment?: boolean
  isUnread?: boolean
  isFlagged?: boolean
}

/** Gmail-style operators: from: to: subject: label: has:attachment is:unread is:flagged */
export function parseQuery(q: string): ParsedQuery {
  const parsed: ParsedQuery = { terms: [] }
  for (const token of q.toLowerCase().split(/\s+/).filter(Boolean)) {
    const idx = token.indexOf(':')
    if (idx > 0) {
      const key = token.slice(0, idx)
      const val = token.slice(idx + 1)
      if (key === 'from' && val) parsed.from = val
      else if (key === 'to' && val) parsed.to = val
      else if (key === 'subject' && val) parsed.subject = val
      else if (key === 'label' && val) parsed.label = val
      else if (key === 'has' && val === 'attachment') parsed.hasAttachment = true
      else if (key === 'is' && val === 'unread') parsed.isUnread = true
      else if ((key === 'is' && val === 'flagged') || (key === 'is' && val === 'starred')) parsed.isFlagged = true
      else parsed.terms.push(token)
    } else {
      parsed.terms.push(token)
    }
  }
  return parsed
}

/** A message's searchable text, lower-cased once per message (messages are replaced, never changed, so this stays right). */
const hayCache = new WeakMap<Message, string>()
const hayOf = (m: Message): string => {
  let h = hayCache.get(m)
  if (h === undefined) {
    h = `${m.from.name} ${m.from.email} ${m.subject} ${m.body} ${m.attachments.map((a) => a.name).join(' ')}`.toLowerCase()
    hayCache.set(m, h)
  }
  return h
}

/**
 * Typing narrows (Minhaj 2026-12-03): "ps", then "ps26", then "ps2600" each match only what the one before matched. So a message that
 * did NOT match the shorter query cannot match the longer one, and is skipped without scanning its text. Valid only when the new
 * query is stricter in every part (more letters in a word, one more word, the same filters); anything else starts afresh, so the
 * results are exactly what a full scan gives.
 */
export function narrows(prev: ParsedQuery, next: ParsedQuery): boolean {
  const implied = (a: string | undefined, b: string | undefined): boolean => a === undefined || (b !== undefined && b.includes(a))
  if (!implied(prev.from, next.from) || !implied(prev.to, next.to) || !implied(prev.subject, next.subject)) return false
  if (prev.label !== undefined && prev.label !== next.label) return false
  if ((prev.hasAttachment && !next.hasAttachment) || (prev.isUnread && !next.isUnread) || (prev.isFlagged && !next.isFlagged)) return false
  return prev.terms.every((t) => next.terms.some((u) => u.includes(t)))
}

/** What the last search ruled out. A weak set: messages are replaced, never changed, and a replaced one is simply forgotten. */
export interface SearchMemo {
  p: ParsedQuery | null
  failed: WeakSet<Message>
}
export const newSearchMemo = (): SearchMemo => ({ p: null, failed: new WeakSet() })

/** Call once per search, before matching with `matchesMemo`: keeps what is still true, forgets the rest. */
export function prepareMemo(memo: SearchMemo, p: ParsedQuery): void {
  if (!memo.p || !narrows(memo.p, p)) memo.failed = new WeakSet()
  memo.p = p
}

export function matchesMemo(m: Message, p: ParsedQuery, memo: SearchMemo): boolean {
  if (memo.failed.has(m)) return false
  const ok = matchesQuery(m, p)
  if (!ok) memo.failed.add(m)
  return ok
}

/**
 * Prepares the searchable text of messages in idle time (about 6 ms at a time), so the first keystroke does not stall on building it
 * (215 ms at 50,000 messages). Started when the search box gets the focus, not before: it holds a lower-cased copy of every body.
 * Returns a function that stops it.
 */
export function warmSearchText(msgs: readonly Message[]): () => void {
  let i = 0
  let stop = false
  let handle = 0
  const ric = (window as unknown as { requestIdleCallback?: (f: (d: { timeRemaining: () => number }) => void, o?: { timeout: number }) => number }).requestIdleCallback
  const step = (dl?: { timeRemaining: () => number }) => {
    if (stop) return
    const t0 = performance.now()
    while (i < msgs.length && (dl ? dl.timeRemaining() > 2 : performance.now() - t0 < 6)) hayOf(msgs[i++] as Message)
    if (i < msgs.length) handle = ric ? ric(step, { timeout: 500 }) : window.setTimeout(step, 16)
  }
  handle = ric ? ric(step, { timeout: 500 }) : window.setTimeout(step, 16)
  return () => {
    stop = true
    if (!ric) window.clearTimeout(handle)
  }
}

export function matchesQuery(m: Message, p: ParsedQuery): boolean {
  if (p.from && !`${m.from.name} ${m.from.email}`.toLowerCase().includes(p.from)) return false
  if (p.to && !m.to.some((t) => `${t.name} ${t.email}`.toLowerCase().includes(p.to as string))) return false
  if (p.subject && !m.subject.toLowerCase().includes(p.subject)) return false
  if (p.label && !m.labels.some((l) => l.toLowerCase() === p.label)) return false
  if (p.hasAttachment && m.attachments.length === 0 && !m.hasAttachments) return false
  if (p.isUnread && !m.unread) return false
  if (p.isFlagged && !m.flagged) return false
  if (p.terms.length > 0) {
    const hay = hayOf(m)
    return p.terms.every((t) => hay.includes(t))
  }
  return true
}

/**
 * Every message id behind the given list rows: the row's own message, plus (when conversations are grouped) the rest of its
 * conversation in the same mailbox. One pass over the mailbox, whatever the number of rows. (The right-click menu used to work this
 * out with a search through the whole mailbox for every mail it looked at: seconds on a big mailbox, so the menu opened late.)
 */
export function midsOfRows(messages: readonly Message[], rowIds: readonly string[], threaded: boolean): string[] {
  const key = (m: Message): string => (threaded ? `t\u0000${m.accountId}\u0000${m.threadId}` : `m\u0000${m.accountId}\u0000${m.id}`)
  const want = new Set(rowIds)
  const keys = new Set<string>()
  for (const m of messages) if (want.has(m.id)) keys.add(key(m))
  if (keys.size === 0) return []
  const out: string[] = []
  for (const m of messages) if (keys.has(key(m))) out.push(m.id)
  return out
}
