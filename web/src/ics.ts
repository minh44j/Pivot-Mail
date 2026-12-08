/**
 * Meeting invitations (iCalendar, RFC 5545) read from mail, and the answer sent back (Minhaj 2026-12-08, Outlook parity).
 * Only what the invitation card needs is read; nothing is guessed. Times are shown as the invitation states them.
 */
export interface Invite {
  method: string
  uid: string
  sequence: string
  summary: string
  location: string
  /** When, for display */
  when: string
  start?: Date
  end?: Date
  /** The raw DTSTART / DTEND lines' values, kept for the answer */
  dtstart: string
  dtend: string
  dtstamp: string
  organizer?: { email: string; name: string }
  status: string
}

/** Lines of the file with folded lines joined (a line starting with a space or tab continues the one before). */
function lines(text: string): string[] {
  return text.replace(/\r\n|\r/g, '\n').replace(/\n[ \t]/g, '').split('\n')
}

const unescape = (v: string) => v.replace(/\\n/gi, '\n').replace(/\\([,;\\])/g, '$1').trim()

/** A property of the first VEVENT: [parameters, value]. */
function propsOf(text: string): Map<string, { params: string; value: string }> {
  const out = new Map<string, { params: string; value: string }>()
  let inEvent = false
  let top = true
  for (const l of lines(text)) {
    if (/^BEGIN:VEVENT$/i.test(l)) inEvent = true
    else if (/^END:VEVENT$/i.test(l)) {
      inEvent = false
      top = false
    } else if (/^BEGIN:VALARM$/i.test(l)) inEvent = false
    else if (/^END:VALARM$/i.test(l)) inEvent = top
    const m = l.match(/^([A-Z-]+)((?:;[^:]*)?):(.*)$/i)
    if (!m) continue
    const name = (m[1] ?? '').toUpperCase()
    if (name === 'METHOD' && !out.has('METHOD')) out.set('METHOD', { params: '', value: m[3] ?? '' })
    if (inEvent && top && !out.has(name)) out.set(name, { params: m[2] ?? '', value: m[3] ?? '' })
  }
  return out
}

/** "20261210T100000Z" / "20261210T100000" / "20261210" as a Date (floating times and named zones read as this computer's time). */
function toDate(v: string): { date?: Date; allDay: boolean; utc: boolean } {
  const m = v.match(/^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})?(Z?))?$/)
  if (!m) return { allDay: false, utc: false }
  const [y, mo, d, h, mi, s, z] = [m[1], m[2], m[3], m[4], m[5], m[6], m[7]].map((x) => x ?? '')
  if (!h) return { date: new Date(Number(y), Number(mo) - 1, Number(d)), allDay: true, utc: false }
  if (z) return { date: new Date(Date.UTC(Number(y), Number(mo) - 1, Number(d), Number(h), Number(mi), Number(s || 0))), allDay: false, utc: true }
  return { date: new Date(Number(y), Number(mo) - 1, Number(d), Number(h), Number(mi), Number(s || 0)), allDay: false, utc: false }
}

const fmt = (d: Date, time: boolean) =>
  d.toLocaleString(undefined, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', ...(time ? { hour: '2-digit', minute: '2-digit' } : {}) })

export function parseInvite(text: string): Invite | null {
  if (!/BEGIN:VEVENT/i.test(text)) return null
  const p = propsOf(text)
  const get = (k: string) => p.get(k)?.value ?? ''
  const s = toDate(get('DTSTART'))
  const e = toDate(get('DTEND'))
  const zone = (p.get('DTSTART')?.params.match(/TZID=("?)([^;:"]+)\1/i)?.[2] ?? '').trim()
  let when = ''
  if (s.date) {
    when = fmt(s.date, !s.allDay)
    if (e.date) {
      const sameDay = s.date.toDateString() === e.date.toDateString()
      if (s.allDay) {
        const last = new Date(e.date.getTime() - 86_400_000)
        if (last > s.date) when += ` – ${fmt(last, false)}`
      } else when += ` – ${sameDay ? e.date.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' }) : fmt(e.date, true)}`
    }
    if (zone && !s.utc) when += ` (${zone})`
  }
  const org = p.get('ORGANIZER')
  const orgMail = org?.value.replace(/^mailto:/i, '').trim() ?? ''
  const orgName = unescape(org?.params.match(/CN=("?)([^;:"]+)\1/i)?.[2] ?? '')
  return {
    method: get('METHOD').toUpperCase() || 'REQUEST',
    uid: get('UID'),
    sequence: get('SEQUENCE') || '0',
    summary: unescape(get('SUMMARY')) || '(no title)',
    location: unescape(get('LOCATION')),
    when,
    start: s.date,
    end: e.date,
    dtstart: `DTSTART${p.get('DTSTART')?.params ?? ''}:${get('DTSTART')}`,
    dtend: get('DTEND') ? `DTEND${p.get('DTEND')?.params ?? ''}:${get('DTEND')}` : '',
    dtstamp: get('DTSTAMP'),
    organizer: orgMail ? { email: orgMail, name: orgName } : undefined,
    status: get('STATUS').toUpperCase(),
  }
}

export type Answer = 'ACCEPTED' | 'TENTATIVE' | 'DECLINED'
export const ANSWER_WORD: Record<Answer, string> = { ACCEPTED: 'Accepted', TENTATIVE: 'Tentative', DECLINED: 'Declined' }

const esc = (v: string) => v.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n')
/** Lines longer than 75 octets are folded, as the standard asks. */
const fold = (l: string) => {
  const out: string[] = []
  let rest = l
  while (new TextEncoder().encode(rest).length > 75) {
    let n = 74
    while (new TextEncoder().encode(rest.slice(0, n)).length > 74) n--
    out.push(rest.slice(0, n))
    rest = ` ${rest.slice(n)}`
  }
  out.push(rest)
  return out.join('\r\n')
}
const stamp = (d: Date) => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')

/** The answer the organiser's calendar reads (METHOD:REPLY with this person's PARTSTAT). */
export function buildReply(inv: Invite, me: { email: string; name: string }, answer: Answer, now = new Date()): string {
  const rows = [
    'BEGIN:VCALENDAR',
    'PRODID:-//Pivot//Pivot Mail//EN',
    'VERSION:2.0',
    'METHOD:REPLY',
    'BEGIN:VEVENT',
    `UID:${inv.uid}`,
    `SEQUENCE:${inv.sequence}`,
    `DTSTAMP:${stamp(now)}`,
    inv.dtstart,
    ...(inv.dtend ? [inv.dtend] : []),
    `SUMMARY:${esc(inv.summary)}`,
    ...(inv.organizer ? [`ORGANIZER${inv.organizer.name ? `;CN="${inv.organizer.name.replace(/"/g, '')}"` : ''}:mailto:${inv.organizer.email}`] : []),
    `ATTENDEE;PARTSTAT=${answer}${me.name ? `;CN="${me.name.replace(/"/g, '')}"` : ''}:mailto:${me.email}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ]
  return rows.map(fold).join('\r\n') + '\r\n'
}
