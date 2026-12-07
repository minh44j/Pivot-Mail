// "Mark as unread" / flag go on the newest mail of the folder the list shows, not on my own sent reply (Minhaj 2026-12-07: "Mark as unread is not working").
import { threadsOf } from '../src/gmail/ops'
import type { Message } from '../src/types'

let pass = 0, fail = 0
const ok = (n: string, c: boolean, d?: unknown) => { if (c) pass++; else { fail++; if (d !== undefined) console.log('   ', JSON.stringify(d)) } console.log((c ? 'PASS ' : 'FAIL ') + n) }
const m = (gid: string, folder: string, date: string) => ({ id: `acc:${gid}`, accountId: 'acc', threadId: 'T', folder, date }) as unknown as Message

const t1 = threadsOf([m('g1', 'inbox', '2026-12-07T10:00:00Z'), m('g3', 'sent', '2026-12-07T11:00:00Z')])[0]!
ok('inbox thread with my reply last: the received mail is the target', t1.newestGid === 'g1' && t1.folder === 'inbox', t1)
const t2 = threadsOf([m('a', 'inbox', '2026-12-07T09:00:00Z'), m('b', 'inbox', '2026-12-07T10:00:00Z')])[0]!
ok('two received mails: the newest one', t2.newestGid === 'b', t2)
const t3 = threadsOf([m('s1', 'sent', '2026-12-07T09:00:00Z'), m('s2', 'sent', '2026-12-07T10:00:00Z')])[0]!
ok('a sent-only thread: the newest sent mail', t3.newestGid === 's2' && t3.folder === 'sent', t3)
console.log(`${pass} pass, ${fail} fail`)
if (fail) process.exit(1)
