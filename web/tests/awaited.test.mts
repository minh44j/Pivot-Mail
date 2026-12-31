import { Awaited } from '../src/gmail/awaited'
import type { Changes } from '../src/gmail/history'
let pass = 0, fail = 0
const ok = (n: string, c: boolean) => { if (c) pass++; else fail++; console.log(`${c ? 'PASS' : 'FAIL'} ${n}`) }
const none = (): Changes => ({ latestId: '1', added: new Map(), deleted: new Set(), labels: new Map() })
const v = { threadId: 't', labelIds: ['INBOX', 'UNREAD'] }
const first = () => { const a = new Awaited(), r = none(); r.added.set('m', v); r.labels.set('m', v); r.labels.set('n', v); a.settle('box', ['m', 'n'], new Set(['n']), r, 0); return a }
{ const a = first(), r = none(); ok('not handed over: asked for at the next look', a.join('box', r, 5000) && r.added.has('m') && r.labels.get('m')?.labelIds[0] === 'INBOX' && !r.added.has('n'))
  a.settle('box', ['m'], new Set(['m']), r, 5000); ok('came: never asked for again', !a.join('box', none(), 10_000)) }
{ const a = first(); ok('another mailbox is not touched', !a.join('other', none(), 5000)) }
{ const a = first(), r = none(); r.deleted.add('m'); ok('deleted meanwhile: forgotten', !a.join('box', r, 5000) && !a.join('box', none(), 6000)) }
{ const a = first(), r = none(); r.labels.set('m', { threadId: 't', labelIds: ['TRASH'] }); a.join('box', r, 5000); ok('moved meanwhile: its new place counts', r.labels.get('m')?.labelIds.join() === 'TRASH') }
{ const a = first(); let n = 0, last = 0; for (let t = 5000; t <= 1_200_000; t += 5000) { const r = none(); if (a.join('box', r, t)) { n++; last = t; a.settle('box', ['m'], new Set(), r, t) } }
  ok('every look for a minute, then every half minute, at most a quarter of an hour', n >= 38 && n <= 42 && last <= 900_000) }
console.log(`${pass} pass, ${fail} fail`)
if (fail) process.exit(1)
