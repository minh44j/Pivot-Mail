/**
 * The sums behind Staff performance (Minhaj, 2026-12-30: a pop-up, "neatly laid out with nice graph and details"). The server
 * gives one row a day per person and mailbox; everything shown is worked out here. Counts and times only.
 */

export interface Person {
  id: string
  name: string
  email: string
  company: string
  /** When they last used Pivot Mail (ms) */
  last: number | null
}
export interface PerfData {
  /** The server's clock when it answered (ms) */
  now: number
  people: Person[]
  /** Mail of a day: u person, a mailbox, d day, s sent, r received */
  mail: { u: string; a: string; d: string; s: number; r: number }[]
  /** Use of a day: n minutes, s "quarter of an hour:minutes" pairs, a first and b last time */
  use: { u: string; d: string; n: number; s: string; a: string; b: string }[]
  /** m: the minutes each answer of that day took */
  replies: { u: string; a: string; d: string; m: number[] }[]
  /** n mails wait for an answer, the oldest since o (ms), counted at (ms) */
  waiting: { u: string; a: string; n: number; o: number | null; at: number }[]
}
export type Range = 1 | 7 | 30
/** null: everyone */
export type Who = string | null

export const iso = (d: Date): string => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
const local = (day: string): Date => {
  const [y, m, d] = day.split('-').map(Number) as [number, number, number]
  return new Date(y, m - 1, d)
}
/** `n` days ending `back` days before today, oldest first. */
export function daysOf(now: number, n: number, back = 0): string[] {
  const t = new Date(now)
  return Array.from({ length: n }, (_, i) => iso(new Date(t.getFullYear(), t.getMonth(), t.getDate() - back - (n - 1 - i))))
}

export function median(xs: number[]): number | null {
  if (xs.length === 0) return null
  const s = [...xs].sort((a, b) => a - b)
  const h = s.length >> 1
  return Math.round(s.length % 2 ? (s[h] as number) : ((s[h - 1] as number) + (s[h] as number)) / 2)
}

/** Sent and received of each day. Everyone: a mailbox that several people open is counted once, not once for each of them. */
function mailDays(p: PerfData, who: Who): Map<string, { sent: number; received: number }> {
  const each = new Map<string, { d: string; s: number; r: number }>()
  for (const x of p.mail) {
    if (who !== null && x.u !== who) continue
    const k = `${x.a}/${x.d}`
    const had = each.get(k)
    each.set(k, had ? { d: x.d, s: Math.max(had.s, x.s), r: Math.max(had.r, x.r) } : { d: x.d, s: x.s, r: x.r })
  }
  const out = new Map<string, { sent: number; received: number }>()
  for (const x of each.values()) {
    const o = out.get(x.d) ?? { sent: 0, received: 0 }
    out.set(x.d, { sent: o.sent + x.s, received: o.received + x.r })
  }
  return out
}

/** The minutes answers took, of each day; for everyone each mailbox once (as the person who counted most of it). */
function replyDays(p: PerfData, who: Who): Map<string, number[]> {
  const each = new Map<string, { d: string; m: number[] }>()
  for (const x of p.replies) {
    if (who !== null && x.u !== who) continue
    const k = `${x.a}/${x.d}`
    if ((each.get(k)?.m.length ?? -1) < x.m.length) each.set(k, { d: x.d, m: x.m })
  }
  const out = new Map<string, number[]>()
  for (const x of each.values()) out.set(x.d, [...(out.get(x.d) ?? []), ...x.m])
  return out
}

/** Was every mailbox of the days `now` also counted on every day `before`? If not, a comparison would be unfair. */
function counted(p: PerfData, who: Who, now: string[], before: string[]): { full: boolean; since: string | null } {
  const inNow = new Set(now)
  const boxes = new Map<string, Set<string>>()
  for (const x of p.mail) {
    if (who !== null && x.u !== who) continue
    const s = boxes.get(x.a) ?? new Set<string>()
    boxes.set(x.a, s.add(x.d))
  }
  let full = true
  let since: string | null = null
  for (const days of boxes.values()) {
    if (![...days].some((d) => inNow.has(d))) continue
    if (!before.every((d) => days.has(d))) full = false
    const first = [...days].sort()[0] as string
    if (since === null || first > since) since = first
  }
  return { full: full && since !== null, since }
}

export interface Change {
  /** "+9%", "Same" or nothing */
  by: string
  words: string
}
const BEFORE: Record<Range, string> = { 1: 'yesterday', 7: 'before', 30: 'before' }
/** Now against the days before. Today is not over yet, so against yesterday it gets no percentage. */
function change(now: number, was: number, range: Range, say: (n: number) => string): Change {
  if (range === 1) return { by: '', words: `${say(was)} yesterday` }
  if (was === 0) return { by: '', words: `None ${range === 7 ? 'the week' : 'the 30 days'} before` }
  const pct = Math.round(((now - was) / was) * 100)
  return { by: pct === 0 ? 'Same' : `${pct > 0 ? '+' : '−'}${Math.abs(pct)}%`, words: `was ${say(was)} ${BEFORE[range]}` }
}
const note = (words: string): Change => ({ by: '', words })
const shortDay = (day: string): string => local(day).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
export const num = (n: number): string => n.toLocaleString('en-US')

export interface View {
  days: string[]
  sent: number
  received: number
  /** Minutes: half of the answers are faster. null: none, or not counted */
  reply: number | null
  /** null: not counted yet */
  waiting: number | null
  /** Minutes in Pivot Mail on a day it was used */
  time: number
  is: Record<'sent' | 'received' | 'reply' | 'waiting' | 'time', Change>
  line: Record<'sent' | 'received' | 'reply', (number | null)[]>
  /** The same days one period earlier, when all of them were counted */
  before: { sent: number[]; received: number[] } | null
}

const ago = (ms: number): string => {
  const m = Math.max(1, Math.round(ms / 60_000))
  const say = (n: number, w: string) => `${n} ${w}${n === 1 ? '' : 's'}`
  return m < 60 ? `${m} min` : m < 1440 ? say(Math.floor(m / 60), 'hour') : say(Math.floor(m / 1440), 'day')
}

/** What waits for an answer now: one person's mailboxes, or every mailbox once. Always the latest count of a mailbox, whoever made it. */
export function waitingOf(p: PerfData, who: Who): { n: number; age: string; stale: string } | null {
  const each = new Map<string, PerfData['waiting'][number]>()
  const theirs = new Set(p.waiting.filter((x) => who === null || x.u === who).map((x) => x.a))
  for (const x of p.waiting) {
    if (!theirs.has(x.a)) continue
    if ((each.get(x.a)?.at ?? 0) < x.at) each.set(x.a, x)
  }
  if (each.size === 0) return null
  const all = [...each.values()]
  const n = all.reduce((a, x) => a + x.n, 0)
  const since = all.map((x) => x.o).filter((x): x is number => x !== null)
  const at = Math.min(...all.map((x) => x.at))
  return { n, age: n > 0 && since.length ? ago(p.now - Math.min(...since)) : '', stale: p.now - at > 86_400_000 ? shortDay(iso(new Date(at))) : '' }
}

/** Average minutes on the days it was used. Everyone: the average of the people who used it. */
function timeOf(p: PerfData, who: Who, days: string[]): number {
  const set = new Set(days)
  const each = new Map<string, number[]>()
  for (const x of p.use) if ((who === null || x.u === who) && set.has(x.d)) each.set(x.u, [...(each.get(x.u) ?? []), x.n])
  const means = [...each.values()].map((v) => v.reduce((a, b) => a + b, 0) / v.length)
  return means.length ? Math.round(means.reduce((a, b) => a + b, 0) / means.length) : 0
}

/** A person's usual day: the minutes of the last 30 days they used it, today left out while it is still going on. */
export function usualDay(p: PerfData, who: string): number {
  return timeOf(p, who, daysOf(p.now, 30, 1)) || timeOf(p, who, daysOf(p.now, 1))
}

export function viewOf(p: PerfData, who: Who, range: Range): View {
  const now = daysOf(p.now, range)
  const prev = daysOf(p.now, range, range)
  /** Today alone makes no line: its graphs show the week. */
  const days = daysOf(p.now, Math.max(7, range))
  const daysPrev = daysOf(p.now, days.length, days.length)
  const mail = mailDays(p, who)
  const replies = replyDays(p, who)
  const total = (ds: string[], k: 'sent' | 'received') => ds.reduce((a, d) => a + (mail.get(d)?.[k] ?? 0), 0)
  const sent = total(now, 'sent')
  const received = total(now, 'received')
  const time = timeOf(p, who, now)
  const seen = counted(p, who, now, prev)
  const unfair = who === null || !seen.since || seen.since <= (prev[0] as string) ? note(range === 1 ? 'Yesterday not complete' : `${range === 7 ? 'Week' : '30 days'} before not complete`) : note(`Counted since ${shortDay(seen.since)}`)
  const mailChange = (n: number, k: 'sent' | 'received') => (seen.since === null ? note('Not counted yet') : seen.full ? change(n, total(prev, k), range, num) : unfair)

  // First used inside these days: there is nothing before to compare with.
  const users = new Set(p.use.filter((x) => (who === null || x.u === who) && now.includes(x.d)).map((x) => x.u))
  const first = [...users].map((u) => p.use.filter((x) => x.u === u).map((x) => x.d).sort()[0] as string).sort().at(-1)
  const timeChange = users.size === 0 ? note('Not used') : first && first > (prev[0] as string) && range !== 1 ? (who === null ? unfair : note(`First used ${shortDay(first)}`)) : change(time, timeOf(p, who, prev), range, duration)

  const mins = now.flatMap((d) => replies.get(d) ?? [])
  const reply = median(mins)
  const w = waitingOf(p, who)
  // (A month back falls on other weekdays: the two lines would only cross each other.)
  const lineFull = days.length === 7 && counted(p, who, days, daysPrev).full
  return {
    days,
    sent,
    received,
    reply,
    waiting: w ? w.n : null,
    time,
    is: {
      sent: mailChange(sent, 'sent'),
      received: mailChange(received, 'received'),
      reply: note(reply !== null ? (mins.length === 1 ? 'One reply' : `Half of ${num(mins.length)} replies faster`) : w || replies.size > 0 ? 'No replies' : 'Not counted yet'),
      waiting: note(!w ? 'Not counted yet' : w.stale ? `Counted ${w.stale}` : w.n === 0 ? 'Nothing waiting' : `Oldest ${w.age}`),
      time: timeChange,
    },
    line: {
      sent: days.map((d) => mail.get(d)?.sent ?? null),
      received: days.map((d) => mail.get(d)?.received ?? null),
      reply: days.map((d) => median(replies.get(d) ?? [])),
    },
    before: lineFull ? { sent: daysPrev.map((d) => mail.get(d)?.sent ?? 0), received: daysPrev.map((d) => mail.get(d)?.received ?? 0) } : null,
  }
}

/** The people in the order of the list: most sent first, then who was here last. */
export function peopleOf(p: PerfData, range: Range): (Person & { sent: number; received: number; live: boolean })[] {
  const days = daysOf(p.now, range)
  return p.people
    .map((x) => {
      const m = mailDays(p, x.id)
      return { ...x, sent: days.reduce((a, d) => a + (m.get(d)?.sent ?? 0), 0), received: days.reduce((a, d) => a + (m.get(d)?.received ?? 0), 0), live: x.last !== null && p.now - x.last < 5 * 60_000 }
    })
    .sort((a, b) => b.sent - a.sent || (b.last ?? 0) - (a.last ?? 0) || a.name.localeCompare(b.name))
}

/** A day as a heartbeat: minutes used in each quarter of an hour, on a field 96 wide and 16 high; today stops at now. */
export function beat(slots: string, until = 95): string {
  const n = new Array<number>(96).fill(0)
  for (const x of slots.split(' ')) {
    const [k, v] = x.split(':').map(Number)
    if (k !== undefined && v !== undefined && k >= 0 && k < 96) n[k] = Math.min(15, v)
  }
  let d = 'M0 16'
  for (let k = 0; k <= until; k++) d += `L${k + 0.5} ${16 - (n[k] as number)}`
  return until < 95 ? d : `${d}L96 16`
}
export const quarterOf = (now: number): number => {
  const d = new Date(now)
  return d.getHours() * 4 + Math.floor(d.getMinutes() / 15)
}

export function duration(min: number): string {
  if (min < 60) return `${min}m`
  if (min < 1440) return `${Math.floor(min / 60)}h ${String(min % 60).padStart(2, '0')}m`
  const h = Math.round(min / 60)
  return `${Math.floor(h / 24)}d ${h % 24}h`
}

/** "Today", "Yesterday", "27 Dec" (with the year when it is another one). `date` is YYYY-MM-DD, local. */
export function dayWord(date: string, now: Date = new Date()): string {
  const back = (n: number) => iso(new Date(now.getFullYear(), now.getMonth(), now.getDate() - n))
  if (date === back(0)) return 'Today'
  if (date === back(1)) return 'Yesterday'
  const d = local(date)
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', ...(d.getFullYear() !== now.getFullYear() && { year: 'numeric' }) })
}
/** "Active now", "Today, 13:24", "Not active yet" */
export function lastWords(x: { last: number | null }, now: number): string {
  if (x.last === null) return 'Not active yet'
  if (now - x.last < 5 * 60_000) return 'Active now'
  const d = new Date(x.last)
  return `${dayWord(iso(d), new Date(now))}, ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}
export const axisDay = (day: string, now: number, long: boolean): string => (day === iso(new Date(now)) ? 'Today' : long ? shortDay(day) : local(day).toLocaleDateString('en-GB', { weekday: 'short' }))
export const rowDay = (day: string, now: number): string => (day === iso(new Date(now)) ? 'Today' : local(day).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric' }))

/** CSV cell: quote, and defuse spreadsheet formulas. */
export function csvCell(v: string | number): string {
  let s = String(v)
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}
export function csvOf(p: PerfData, range: Range): string {
  const head = ['Name', 'E-mail', 'Company', 'Sent', 'Received', 'Usual reply (minutes)', 'Waiting for an answer', 'Minutes in Pivot Mail a day', 'Last active']
  const rows = peopleOf(p, range).map((x) => {
    const v = viewOf(p, x.id, range)
    return [x.name, x.email, companyName(x.company), v.sent, v.received, v.reply ?? '', v.waiting ?? '', v.time, x.last ? `${iso(new Date(x.last))} ${new Date(x.last).toTimeString().slice(0, 5)}` : '']
  })
  return [head, ...rows].map((l) => l.map(csvCell).join(',')).join('\r\n')
}
export const companyName = (c: string): string => (c === 'tmc' ? 'Pivot Travel Management' : 'Pivot Shipping')

/** Made-up people for the preview: name, company, how much mail, minutes since they were here (-1: never) */
export const SAMPLE: [string, 'scl' | 'tmc', number, number][] = [['Dana Wu', 'tmc', 1.6, 0], ['Amir Khan', 'scl', 1.4, 24], ['Elif Demir', 'tmc', 1.3, 51], ['Bina Rao', 'scl', 1.2, 12], ['Hugo Lang', 'tmc', 1.1, 75], ['Farid Nasser', 'scl', 1, 130], ['Carlos Mendes', 'scl', 0.9, 1500], ['Gita Menon', 'scl', 0, 9 * 1440], ['Jonas Berg', 'tmc', 0, -1]]
/** Their figures, the same every time. */
export function samplePerf(now = Date.now()): PerfData {
  let seed = 7
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const out: PerfData = { now, people: [], mail: [], use: [], replies: [], waiting: [] }
  const q = quarterOf(now)
  SAMPLE.forEach(([name, company, vol, back], i) => {
    const id = `s${i}`
    out.people.push({ id, name, email: `${name.split(' ')[0]?.toLowerCase()}@${company === 'tmc' ? 'pivottmc.com' : 'pivotscl.com'}`, company, last: back < 0 ? null : now - back * 60_000 })
    if (vol === 0) return
    for (const d of daysOf(now, 60)) {
      const today = d === iso(new Date(now))
      const off = [5, 6].includes(local(d).getDay())
      const part = (off ? 0.05 : 1) * (today ? 0.6 : 1)
      const sent = Math.round((14 + rnd() * 22) * vol * part)
      out.mail.push({ u: id, a: id, d, s: sent, r: Math.round((38 + rnd() * 46) * vol * part) })
      out.replies.push({ u: id, a: id, d, m: Array.from({ length: Math.round(sent * 0.6) }, () => Math.round(8 + rnd() * rnd() * 260)) })
      const slots: string[] = []
      let n = 0
      let from = -1
      let to = 0
      for (let k = 30 + (i % 4); k < 72 && (!today || k <= q); k++) {
        if (rnd() < (off ? 0.97 : 0.4)) continue
        const v = Math.ceil(rnd() * rnd() * 15)
        slots.push(`${k}:${v}`)
        n += v
        if (from < 0) from = k
        to = k
      }
      const at = (k: number) => `${String(k >> 2).padStart(2, '0')}:${String((k % 4) * 15).padStart(2, '0')}`
      if (n > 0) out.use.push({ u: id, d, n, s: slots.join(' '), a: at(from), b: at(to) })
    }
    const w = Math.round(rnd() * 6)
    out.waiting.push({ u: id, a: id, n: w, o: w ? now - Math.round(rnd() * 2800) * 60_000 : null, at: now })
  })
  return out
}
