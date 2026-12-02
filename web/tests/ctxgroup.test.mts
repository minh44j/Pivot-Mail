// The right-click menu found "every mail behind these rows" with a search through the whole mailbox for every mail it looked at:
// seconds on a big mailbox (Minhaj 2026-12-03: "right click of email is taking too much to load options, and it lags"). It is one pass now.
import { midsOfRows } from '../src/util'
import type { Message } from '../src/types'

let pass = 0, fail = 0
const ok = (n: string, c: boolean, d?: unknown) => { if (c) pass++; else { fail++; if (d !== undefined) console.log('   ', JSON.stringify(d)) } console.log((c ? 'PASS ' : 'FAIL ') + n) }

let seed = 7
const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff)
const mk = (n: number, accounts: number, threads: number): Message[] =>
  Array.from({ length: n }, (_, i) => ({ id: `m${i}`, accountId: `a${Math.floor(rnd() * accounts)}`, threadId: `t${Math.floor(rnd() * threads)}` }) as unknown as Message)

// The earlier way, kept here as the reference for what the answer must be.
const idsOf = (messages: Message[], m: Message, threaded: boolean) => messages.filter((x) => x.accountId === m.accountId && (threaded ? x.threadId === m.threadId : x.id === m.id)).map((x) => x.id)
const naive = (messages: Message[], rowIds: string[], threaded: boolean) => {
  const out = new Set<string>()
  for (const id of rowIds) { const m = messages.find((x) => x.id === id); if (m) for (const x of idsOf(messages, m, threaded)) out.add(x) }
  return [...out]
}

const small = mk(400, 3, 60)
let same = true
for (const threaded of [true, false]) for (let t = 0; t < 40; t++) {
  const rows = Array.from({ length: 1 + Math.floor(rnd() * 5) }, () => `m${Math.floor(rnd() * 420)}`) // some ids are not in the mailbox
  const a = [...naive(small, rows, threaded)].sort(), b = [...midsOfRows(small, rows, threaded)].sort()
  if (JSON.stringify(a) !== JSON.stringify(b)) { same = false; console.log('   differs', threaded, rows) }
}
ok('same answer as the earlier way (grouped and not grouped, ids that are not there)', same)
ok('no rows: nothing', midsOfRows(small, [], true).length === 0)

const big = mk(60_000, 5, 20_000)
const rows = Array.from({ length: 25 }, (_, i) => `m${i * 997}`)
const t0 = performance.now(); const got = midsOfRows(big, rows, true); const ms = performance.now() - t0
ok(`25 rows in a 60,000-mail mailbox take ${ms.toFixed(0)} ms (under 150)`, ms < 150 && got.length >= 25, { ms })
console.log(`${pass} pass, ${fail} fail`)
if (fail) process.exit(1)
