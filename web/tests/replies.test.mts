// How long answers take and what still waits for one (Staff performance, 2026-12-30): who counts and who does not.
import { BITE, answers, countAnswers, read } from '../src/replies'
import type { GMessage } from '../src/gmail/mime'

let pass = 0, fail = 0
const ok = (n: string, c: boolean, d?: unknown) => { if (c) pass++; else fail++; console.log((c ? 'PASS ' : 'FAIL ') + n + (c || d === undefined ? '' : '  -> ' + JSON.stringify(d))) }
const ME = 'ops@pivotscl.com'
const T0 = Date.parse('2026-12-28T08:00:00Z')
let n = 0
/** A mail `min` minutes after the start. */
const m = (min: number, from: string, to: string, o: { labels?: string[]; cc?: string; text?: string; head?: Record<string, string> } = {}): GMessage =>
  ({ id: `m${++n}`, threadId: 't', labelIds: o.labels ?? (from === ME ? ['SENT'] : ['INBOX']), internalDate: String(T0 + min * 60_000), snippet: o.text ?? 'Please send your rate', payload: { headers: Object.entries({ From: from, To: to, ...(o.cc && { Cc: o.cc }), ...o.head }).map(([name, value]) => ({ name, value })) } }) as unknown as GMessage
const run = (...g: GMessage[]) => { const a = answers(g.map((x) => read(x, ME))); return { took: a.took.map((x) => x.min), waits: a.since === null ? null : Math.round((a.since - T0) / 60_000) } }
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)
const C = 'Ali <ali@client.com>'

let r = run(m(0, C, ME), m(75, ME, C))
ok('a client answered after 75 minutes: 75, nobody waits', same(r, { took: [75], waits: null }), r)
r = run(m(0, C, ME), m(60, C, ME, { text: 'Any news?' }), m(90, ME, C))
ok('asked twice: counted from the first mail', same(r.took, [90]), r)
r = run(m(0, C, ME))
ok('no answer yet: waits since it came', same(r, { took: [], waits: 0 }), r)
r = run(m(0, C, ME), m(10, ME, C), m(200, C, ME))
ok('wrote again after our answer: waits since then', same(r, { took: [10], waits: 200 }), r)
r = run(m(0, C, ME), m(10, ME, C), m(200, C, ME, { text: 'Dear Minhaj, Thank you. Best regards, Ali Hassan Logistics Manager Client Co. Riyadh' }))
ok('a "thank you" with a signature closes it', r.waits === null, r)
r = run(m(0, C, ME), m(10, ME, C), m(200, C, ME, { text: 'Thanks, please send the BL copy' }))
ok('..."thanks, please send…" does not', r.waits === 200, r)
r = run(m(0, C, ME), m(10, ME, C), m(20, C, ME, { text: 'شكرا' }))
ok('...the same in Arabic', r.waits === null, r)
r = run(m(0, C, ME), m(10, ME, C), m(20, C, ME, { text: 'Okinawa shipment is delayed' }))
ok('a word that only begins like "ok" is not a thank you', r.waits === 20, r)
r = run(m(0, C, ME), m(30, ME, 'agent@carrier.com'))
ok('passed on to an agent: the client still waits, and it is no answer', same(r, { took: [], waits: 0 }), r)
r = run(m(0, C, ME), m(30, 'sam@pivotscl.com', C, { cc: ME }))
ok('a colleague answered: nobody waits, and it is not this mailbox\'s answer', same(r, { took: [], waits: null }), r)
r = run(m(0, 'sam@pivottmc.com', ME))
ok('mail between Pivot people is not counted', r.waits === null, r)
r = run(m(0, C, ME), m(30, ME, 'sara@client.com'))
ok('answered to somebody else at the same company: settled', same(r, { took: [30], waits: null }), r)
r = run(m(0, 'ali@gmail.com', ME), m(30, ME, 'sara@gmail.com'))
ok('...but another Gmail address is another person', r.waits === 0, r)
r = run(m(0, 'form@site.com', ME, { head: { 'Reply-To': 'lead@buyer.com' } }), m(30, ME, 'lead@buyer.com'))
ok('a contact form: the answer to its Reply-To counts', same(r, { took: [30], waits: null }), r)
r = run(m(0, C, 'sam@pivotscl.com', { cc: ME }))
ok('only in Cc: no answer expected from this mailbox', r.waits === null, r)
r = run(m(0, C, 'info@pivotscl.com', { head: { 'List-Id': '<info.pivotscl.com>', Precedence: 'list' } }))
ok('written to one of our own groups: a person waits', r.waits === 0, r)
for (const [what, g] of [['a no-reply address', m(0, 'no-reply@bank.com', ME)], ['a newsletter', m(0, C, ME, { head: { 'List-Unsubscribe': '<https://x.y>' } })], ['an automatic answer', m(0, C, ME, { head: { 'Auto-Submitted': 'auto-replied' } })], ['bulk mail', m(0, C, ME, { head: { Precedence: 'bulk' } })], ['deleted mail', m(0, C, ME, { labels: ['TRASH'] })]] as const)
  ok(`${what} waits for nothing`, run(g).waits === null)
r = run(m(0, C, ME), m(5, ME, C, { labels: ['DRAFT'] }))
ok('a draft is not an answer', same(r, { took: [], waits: 0 }), r)
r = run(m(0, C, ME), m(15 * 1440, ME, C))
ok('an answer after more than 14 days is left out of the times', same(r, { took: [], waits: null }), r)
r = run(m(90, ME, C), m(0, C, ME))
ok('the order Gmail gives does not matter', same(r.took, [90]), r)

// ---- a whole mailbox, read from a stand-in for Gmail a small bite at a time
{
  const now = Date.now()
  const store = new Map<string, string>()
  ;(globalThis as any).localStorage = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k) }
  const threads = new Map<string, any[]>()
  const put = (t: string, minAgo: number, from: string, to: string) => { const g: any = { id: `${t}-${threads.get(t)?.length ?? 0}`, threadId: t, labelIds: from === ME ? ['SENT'] : ['INBOX'], internalDate: String(now - minAgo * 60_000), snippet: 'Rate please', payload: { headers: [{ name: 'From', value: from }, { name: 'To', value: to }] } }; threads.set(t, [...(threads.get(t) ?? []), g]) }
  for (let i = 0; i < BITE + 5; i++) put(`w${i}`, 60 + i, C, ME)
  put('a', 30, C, ME); put('a', 10, ME, C)
  let read_ = 0
  const asked: string[] = []
  globalThis.fetch = (async (u: any) => {
    const url = new URL(String(u), 'https://mail.pivotscl.com')
    const res = (d: unknown) => new Response(JSON.stringify(d), { status: 200, headers: { 'content-type': 'application/json' } })
    if (url.pathname === '/api/accounts/token') return res({ accessToken: 't', expiresAt: Date.now() + 3_000_000 })
    const t = /\/threads\/([^/?]+)/.exec(url.pathname)
    if (t) { read_++; asked.push(url.searchParams.get('fields') ?? ''); return res({ messages: threads.get(t[1]!) }) }
    const q = url.searchParams.get('q') ?? ''
    const all = [...threads.values()].flat().filter((g) => (q.startsWith('in:sent') ? g.labelIds[0] === 'SENT' : g.labelIds[0] === 'INBOX')).sort((a, b) => Number(b.internalDate) - Number(a.internalDate))
    return res({ messages: all.map((g) => ({ id: g.id, threadId: g.threadId })) })
  }) as typeof fetch
  const first = await countAnswers('acc', ME, now)
  ok('a big mailbox: one bite, nothing reported yet', first === null && read_ === BITE, read_)
  let c = await countAnswers('acc', ME, now)
  ok('...then the rest, and the count', c !== null && c.waiting === BITE + 5 && read_ === BITE + 6, [c?.waiting, read_])
  ok('...with today\'s answer in it', c?.days.length === 8 && c.days.flatMap((d) => d.minutes).join() === '20', c?.days)
  ok('...and the oldest', Math.abs(Date.parse(c?.oldest ?? '') - (now - (60 + BITE + 4) * 60_000)) < 1000)
  ok('no texts are asked for', asked.every((f) => f.includes('payload/headers') && !f.includes('body')))
  read_ = 0
  c = await countAnswers('acc', ME, now)
  ok('nothing new: no conversation is read again', read_ === 0 && c?.waiting === BITE + 5, read_)
  put('w0', 1, ME, C)
  c = await countAnswers('acc', ME, now)
  ok('one answered: only that one is read', read_ === 1 && c?.waiting === BITE + 4 && c.days.flatMap((d) => d.minutes).sort().join() === '20,59', [read_, c?.waiting])
  ok('the device keeps numbers and ids, no name or address', !/client\.com|Ali|Rate/.test(store.get('pm.answers') ?? 'Ali'))
}

console.log(`${pass} pass, ${fail} fail`)
process.exit(fail ? 1 : 0)
