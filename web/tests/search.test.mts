// Typing narrows the search (Minhaj 2026-12-03): the result must be exactly what a full scan gives, at every step.
import { matchesMemo, matchesQuery, narrows, newSearchMemo, parseQuery, prepareMemo } from '../src/util'
import type { Message } from '../src/types'

let pass = 0, fail = 0
const ok = (n: string, c: boolean, d?: unknown) => { if (c) pass++; else { fail++; if (d !== undefined) console.log('   ', JSON.stringify(d)) } console.log((c ? 'PASS ' : 'FAIL ') + n) }

let seed = 12345
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647
const pick = <T,>(a: T[]): T => a[Math.floor(rnd() * a.length)] as T
const words = ['shipment', 'container', 'booking', 'invoice', 'rate', 'jeddah', 'dammam', 'customs', 'ticket', 'visa', 'payment', 'ps2600123', 'ps2600456', 'pt2600789', 'urgent', 'thanks']
const mk = (i: number): Message => ({
  id: 'm' + i, threadId: 't' + i, accountId: 'a', folder: 'inbox', labels: rnd() < 0.3 ? ['Clients'] : rnd() < 0.2 ? ['Vendors'] : [],
  from: { name: pick(['Hana Okafor', 'Liam Verhoeven', 'Sara Haddad', 'Noor Rahman']), email: pick(['hana@acme.example', 'liam@blue.example', 'sara@gulf.example', 'noor@sky.example']) },
  to: [{ name: 'Me', email: 'me@x.example' }], subject: `${pick(words)} ${pick(words)}`, body: Array.from({ length: 12 }, () => pick(words)).join(' '),
  date: new Date(1700000000000 + i * 1000).toISOString(), unread: rnd() < 0.4, flagged: rnd() < 0.2, attachments: rnd() < 0.3 ? [{ id: 'x', name: pick(words) + '.pdf', size: 1, mime: 'application/pdf' }] : [], hasAttachments: false,
} as unknown as Message)
const msgs = Array.from({ length: 1500 }, (_, i) => mk(i))

// ---- narrows(): the rule itself
const P = parseQuery
ok('more letters narrow', narrows(P('ps26'), P('ps2600')))
ok('one more word narrows', narrows(P('ps26'), P('ps26 container')))
ok('a different word does not', !narrows(P('ps26'), P('container')))
ok('fewer letters do not (backspace)', !narrows(P('ps2600'), P('ps26')))
ok('from: with more letters narrows', narrows(P('from:ha'), P('from:hana')))
ok('typing an operator out does NOT count as narrowing (the text "has:attachmen" is not the filter has:attachment)', !narrows(P('has:attachmen'), P('has:attachment')))
ok('...nor does "from:" becoming from:h', !narrows(P('from:'), P('from:h')))
ok('dropping a filter does not narrow', !narrows(P('from:hana is:unread'), P('from:hana')))
ok('adding a filter narrows', narrows(P('from:hana'), P('from:hana is:unread')))
ok('another label does not', !narrows(P('label:clients'), P('label:vendors')))

// ---- random typing: memo result === full scan, at every step
let steps = 0, bad = 0
const parts = ['ps26', 'ps2600123', 'container', 'jeddah', 'from:hana', 'from:liam', 'to:me', 'subject:invoice', 'label:clients', 'has:attachment', 'is:unread', 'is:starred', 'fro', 'from:', 'has:att', 'is:un', 'thanks urgent']
for (let run = 0; run < 400; run++) {
  const memo = newSearchMemo(); let q = ''
  for (let k = 0; k < 14; k++) {
    const r = rnd()
    if (r < 0.55) q += (q && rnd() < 0.3 ? ' ' : '') + pick(parts).slice(0, 1 + Math.floor(rnd() * 12))   // type
    else if (r < 0.8) q = q.slice(0, Math.max(0, q.length - 1 - Math.floor(rnd() * 3)))                 // backspace
    else if (r < 0.9) q = pick(parts)                                                                    // replace
    else q = ''
    const p = parseQuery(q); prepareMemo(memo, p)
    const full = msgs.filter((m) => matchesQuery(m, p)).map((m) => m.id)
    const fast = msgs.filter((m) => matchesMemo(m, p, memo)).map((m) => m.id)
    steps++; if (full.length !== fast.length || full.some((id, i) => id !== fast[i])) { bad++; if (bad < 4) console.log('   MISMATCH', JSON.stringify(q), full.length, fast.length) }
  }
}
ok(`${steps} random typing steps: identical to a full scan every time`, bad === 0, { bad })

// ---- messages that change are looked at again (they are new objects)
const memo = newSearchMemo(); const base = msgs.slice(0, 200)
prepareMemo(memo, P('is:unread')); const a = base.filter((m) => matchesMemo(m, P('is:unread'), memo))
const target = base.find((m) => !m.unread)!
const changed = base.map((m) => (m === target ? ({ ...m, unread: true } as Message) : m))
prepareMemo(memo, P('is:unread')); const b = changed.filter((m) => matchesMemo(m, P('is:unread'), memo))
ok('a mail that became unread shows up, even though it was ruled out before', b.length === a.length + 1)

// ---- how much work typing saves (references are sparse in real mail: "PS2600123" belongs to one job)
const sparse = Array.from({ length: 5000 }, (_, i) => ({ ...mk(i), body: `please see ref${i} for details` }) as Message)
const memo2 = newSearchMemo(); let full = 0, looked = 0
for (const q of ['ref', 'ref1', 'ref12', 'ref123']) {
  const p = parseQuery(q); prepareMemo(memo2, p); full += sparse.length
  looked += sparse.filter((m) => !memo2.failed.has(m)).length
  sparse.filter((m) => matchesMemo(m, p, memo2))
}
ok(`typing "ref123" looks at about half the mails of four full scans (${looked.toLocaleString()} of ${full.toLocaleString()})`, looked < full * 0.6, { full, looked })
console.log(`${pass} pass, ${fail} fail`)
process.exit(fail ? 1 : 0)
