// The sums of Staff performance (2026-12-30): one mailbox opened by several people counts once, comparisons only when they are fair.
import { beat, csvOf, daysOf, lastWords, median, peopleOf, usualDay, viewOf, waitingOf } from '../src/data/performance'
import type { PerfData } from '../src/data/performance'

let pass = 0, fail = 0
const ok = (n: string, c: boolean, d?: unknown) => { if (c) pass++; else fail++; console.log((c ? 'PASS ' : 'FAIL ') + n + (c || d === undefined ? '' : '  -> ' + JSON.stringify(d))) }
const now = new Date(2026, 11, 30, 13, 46).getTime()
const D = daysOf(now, 14)
const MIN = 60_000
const p: PerfData = {
  now,
  people: [
    { id: 'ann', name: 'Ann', email: 'ann@x', company: 'scl', last: now - 2 * MIN },
    { id: 'bo', name: 'Bo', email: 'bo@x', company: 'tmc', last: new Date(2026, 11, 29, 17, 1).getTime() },
    { id: 'cy', name: '=Cy', email: 'cy@x', company: 'tmc', last: null },
  ],
  // Ann has her own box since 21 Dec and shares "desk" with Bo; Bo has "desk" for the whole time.
  mail: [
    ...D.filter((d) => d >= '2026-12-21').map((d) => ({ u: 'ann', a: 'own', d, s: 10, r: 20 })),
    ...D.map((d) => ({ u: 'bo', a: 'desk', d, s: 5, r: 7 })),
    ...D.slice(-7).map((d) => ({ u: 'ann', a: 'desk', d, s: 5, r: 6 })),
  ],
  use: [
    { u: 'ann', d: '2026-12-28', n: 60, s: '40:15', a: '10:00', b: '10:14' },
    { u: 'ann', d: '2026-12-30', n: 6, s: '55:3', a: '13:45', b: '13:47' },
    { u: 'bo', d: '2026-12-18', n: 20, s: '40:15', a: '10:00', b: '10:20' },
    { u: 'bo', d: '2026-12-17', n: 20, s: '40:15', a: '10:00', b: '10:20' },
    { u: 'bo', d: '2026-12-29', n: 30, s: '40:15', a: '10:00', b: '10:30' },
  ],
  replies: [
    { u: 'ann', a: 'own', d: '2026-12-29', m: [10, 30, 500] },
    { u: 'ann', a: 'desk', d: '2026-12-29', m: [60] },
    { u: 'bo', a: 'desk', d: '2026-12-29', m: [60, 90] },
  ],
  waiting: [
    { u: 'ann', a: 'own', n: 2, o: now - 50 * 60 * MIN, at: now },
    { u: 'ann', a: 'desk', n: 9, o: now - 99 * 60 * MIN, at: now - 5 * 60 * MIN },
    { u: 'bo', a: 'desk', n: 1, o: now - 3 * 60 * MIN, at: now },
  ],
}

ok('the 7 days end today', D.length === 14 && D[13] === '2026-12-30' && D[7] === '2026-12-24', D)
const all = viewOf(p, null, 7), ann = viewOf(p, 'ann', 7), bo = viewOf(p, 'bo', 7), cy = viewOf(p, 'cy', 7)
ok('everyone: the shared desk counts once', all.sent === 105 && all.received === 7 * 27, [all.sent, all.received])
ok('one person: both their mailboxes', ann.sent === 105 && ann.received === 7 * 26, [ann.sent, ann.received])
ok('Bo: only the desk', bo.sent === 35)
ok('no comparison when a mailbox was not counted the whole week before', ann.is.sent.by === '' && ann.is.sent.words.startsWith('Counted since'), ann.is.sent)
ok('...nor for everyone', all.is.sent.by === '' && all.is.sent.words === 'Week before not complete' && all.before === null, all.is.sent)
ok('a fair comparison is shown', bo.is.sent.by === 'Same' && bo.is.sent.words === 'was 35 before' && bo.before?.sent.length === 7, bo.is.sent)
ok('today against yesterday: no percentage, the day is not over', viewOf(p, 'bo', 1).is.sent.words === '5 yesterday' && viewOf(p, 'bo', 1).is.sent.by === '' && viewOf(p, 'bo', 1).days.length === 7)
ok('reply time: the middle of all answers', ann.reply === 45 && bo.reply === 75, [ann.reply, bo.reply])
ok('...for everyone the desk once, as the one who counted most', all.reply === 60, all.reply)
ok('waiting: a person\'s mailboxes together, each as last counted by anyone', waitingOf(p, 'ann')?.n === 3 && waitingOf(p, 'ann')?.age === '2 days', waitingOf(p, 'ann'))
ok('...for everyone the newest count of the desk', waitingOf(p, null)?.n === 3 && waitingOf(p, null)?.age === '2 days', waitingOf(p, null))
ok('nobody counted yet says so, never 0', cy.waiting === null && cy.is.waiting.words === 'Not counted yet' && cy.is.reply.words === 'Not counted yet' && cy.is.sent.words === 'Not counted yet' && cy.line.sent.every((x) => x === null), cy.is)
ok('an old count says from when', viewOf({ ...p, waiting: [{ u: 'bo', a: 'desk', n: 4, o: null, at: now - 3 * 1440 * MIN }] }, 'bo', 7).is.waiting.words === 'Counted 27 Dec')
ok('time a day: only the days it was used', ann.time === 33 && bo.time === 30, [ann.time, bo.time])
ok('first used this week: says so', ann.is.time.words === 'First used 28 Dec', ann.is.time)
ok('used the whole time: compared', bo.is.time.by === '+50%' && bo.is.time.words === 'was 20m before', bo.is.time)
ok('a usual day leaves today out', usualDay(p, 'ann') === 60)
ok('most sent first, then who was here last', peopleOf(p, 7).map((x) => x.id).join() === 'ann,bo,cy')
ok('active in the last 5 minutes = active now', peopleOf(p, 7)[0]!.live && lastWords(p.people[0]!, now) === 'Active now' && !peopleOf(p, 7)[1]!.live)
ok('else the day and time', lastWords(p.people[1]!, now) === 'Yesterday, 17:01' && lastWords(p.people[2]!, now) === 'Not active yet')
ok('a heartbeat: higher where busier, stops at now', beat('2:15', 4) === 'M0 16L0.5 16L1.5 16L2.5 1L3.5 16L4.5 16' && beat('').endsWith('L96 16') && !beat('200:5 x').includes('NaN'))
ok('median', median([]) === null && median([3, 1, 2]) === 2 && median([1, 2]) === 2)
ok('Excel: one line a person, no formula gets in', csvOf(p, 7).split('\r\n').length === 4 && csvOf(p, 7).includes("'=Cy"), csvOf(p, 7))

console.log(`${pass} pass, ${fail} fail`)
process.exit(fail ? 1 : 0)
