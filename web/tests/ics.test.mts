// Meeting invitations (Minhaj 2026-12-08): what the card reads, and the answer the organiser's calendar reads.
import { buildReply, parseInvite } from '../src/ics'
import { buildMime } from '../src/gmail/compose'

let pass = 0, fail = 0
const ok = (n: string, c: boolean, d?: unknown) => { if (c) pass++; else { fail++; if (d !== undefined) console.log('   ', JSON.stringify(d)) } console.log((c ? 'PASS ' : 'FAIL ') + n) }

const OUTLOOK = [
  'BEGIN:VCALENDAR', 'METHOD:REQUEST', 'BEGIN:VTIMEZONE', 'TZID:Arab Standard Time', 'BEGIN:STANDARD', 'DTSTART:16010101T000000', 'END:STANDARD', 'END:VTIMEZONE',
  'BEGIN:VEVENT', 'ORGANIZER;CN="Sara, Gulf":mailto:sara@gulf.example', 'ATTENDEE;PARTSTAT=NEEDS-ACTION:mailto:ann@pivotscl.com',
  'DESCRIPTION;LANGUAGE=en-US:Agenda line one\\nline two', 'UID:040000008200E00074C5B7101A82E0080000', 'SUMMARY;LANGUAGE=en-US:Rate review\\, Q1 ',
  ' (folded)', 'DTSTART;TZID=Arab Standard Time:20261210T100000', 'DTEND;TZID=Arab Standard Time:20261210T110000', 'SEQUENCE:2', 'LOCATION:Riyadh office',
  'BEGIN:VALARM', 'DESCRIPTION:REMINDER', 'TRIGGER;RELATED=START:-PT15M', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR',
].join('\r\n')
const inv = parseInvite(OUTLOOK)!
ok('Outlook invitation read', !!inv && inv.method === 'REQUEST' && inv.uid === '040000008200E00074C5B7101A82E0080000' && inv.sequence === '2', inv)
ok('folded summary joined, escapes undone', inv.summary === 'Rate review, Q1 (folded)', inv.summary)
ok('organiser with a quoted name', inv.organizer?.email === 'sara@gulf.example' && inv.organizer?.name === 'Sara, Gulf', inv.organizer)
ok('the alarm does not overwrite the event', inv.location === 'Riyadh office' && !inv.summary.includes('REMINDER'))
ok('named time zone shown as stated', inv.when.includes('(Arab Standard Time)') && inv.start?.getHours() === 10, inv.when)
ok('cancelled', parseInvite(OUTLOOK.replace('METHOD:REQUEST', 'METHOD:CANCEL'))?.method === 'CANCEL')
ok('no event: nothing', parseInvite('BEGIN:VCALENDAR\r\nEND:VCALENDAR') === null)
const allDay = parseInvite('BEGIN:VEVENT\r\nUID:x\r\nDTSTART;VALUE=DATE:20261224\r\nDTEND;VALUE=DATE:20261226\r\nSUMMARY:Off\r\nEND:VEVENT')!
ok('all-day, two days, end is exclusive', !!allDay && allDay.when.includes('–') && !allDay.when.includes(':'), allDay.when)

const reply = buildReply(inv, { email: 'ann@pivotscl.com', name: 'Ann Lee' }, 'TENTATIVE', new Date('2026-12-08T08:00:00Z'))
ok('reply: METHOD:REPLY, same UID and sequence', reply.includes('METHOD:REPLY') && reply.includes('UID:040000008200E00074C5B7101A82E0080000') && reply.includes('SEQUENCE:2'))
ok('reply: my answer', reply.includes('ATTENDEE;PARTSTAT=TENTATIVE;CN="Ann Lee":mailto:ann@pivotscl.com'))
ok('reply: start kept with its zone', reply.includes('DTSTART;TZID=Arab Standard Time:20261210T100000'))
ok('reply: lines folded at 75 octets, CRLF', reply.split('\r\n').every((l) => new TextEncoder().encode(l).length <= 75) && !/[^\r]\n/.test(reply))
ok('reply: commas escaped', reply.includes('SUMMARY:Rate review\\, Q1 (folded)'))

const mime = buildMime({ from: { name: 'A', email: 'a@x.example' }, to: [{ name: '', email: 'b@x.example' }], cc: [], bcc: [], subject: 'Re: x', html: '<p>👍</p>', text: '👍', attachments: [], reaction: '👍', inReplyTo: '<m1@x>' })
const order = ['text/plain', 'text/vnd.google.email-reaction+json', 'text/html'].map((t) => mime.indexOf(`Content-Type: ${t}`))
ok('reaction: Gmail order plain, reaction, html', order.every((x) => x > 0) && order[0] < order[1] && order[1] < order[2], order)
ok('reaction: answers the mail', mime.includes('In-Reply-To: <m1@x>'))
console.log(`${pass} pass, ${fail} fail`)
if (fail) process.exit(1)
