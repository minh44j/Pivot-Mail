// Template blanks and the people line (no browser needed).
import { blanksIn } from '../src/compose/sendChecks'
import { toMessage } from '../src/gmail/map'
import { peopleLine } from '../src/components/MailDetails'
let pass = 0, fail = 0
const ok = (name: string, c: boolean) => { console.log(`${c ? 'PASS' : 'FAIL'} ${name}`); if (c) pass++; else fail++ }
const eq = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)
ok('blanks of our own templates are found', eq(blanksIn('Rate: [currency] [amount] per [unit], [Service 1], [number / names as per passport]'), ['[currency]', '[amount]', '[unit]', '[Service 1]', '[number / names as per passport]']))
ok('an unfilled {{client}} is found', eq(blanksIn('Dear {{client}}'), ['{{client}}']))
ok('references, footnotes and pictures are not blanks', eq(blanksIn('[PS2690001] see [1] [image: logo] [2026] [EXTERNAL] [a@b.com]'), []))
const g = (id: string, labels: string[]) => ({ id, threadId: 't', labelIds: labels, internalDate: '1', payload: { mimeType: 'text/plain', headers: [{ name: 'From', value: 'Me <me@pivottmc.com>' }, { name: 'To', value: 'a@x.com' }, { name: 'Bcc', value: 'Boss <boss@pivottmc.com>, z@x.com' }], body: { data: 'aGk' } } })
ok('Bcc is read from our sent mail', eq(toMessage('acc', g('1', ['SENT']) as never, {})?.bcc?.map((p) => p.email), ['boss@pivottmc.com', 'z@x.com']))
const people = ['a', 'b', 'c', 'd', 'e'].map((n) => ({ name: n.toUpperCase(), email: `${n}@x.com` }))
ok('own mailbox shows as You, the rest are counted', peopleLine(people, ['A@x.com']) === 'You, B, C and 2 more')
ok('four people are all named', peopleLine(people.slice(0, 4), []) === 'A, B, C, D')
console.log(`${pass} pass, ${fail} fail`)
if (fail) process.exit(1)
