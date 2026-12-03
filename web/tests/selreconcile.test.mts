// Clicking "All inboxes" early must not be undone when the mailbox list arrives (Minhaj 2026-12-03).
import { reconcileSel } from '../src/selReconcile'
import type { FolderSel } from '../src/components/FolderPane'

let pass = 0, fail = 0
const ok = (n: string, c: boolean, d?: unknown) => { if (c) pass++; else { fail++; if (d !== undefined) console.log('   ', JSON.stringify(d)) } console.log((c ? 'PASS ' : 'FAIL ') + n) }
const list = [{ id: 'scl' }, { id: 'tmc' }]

const all: FolderSel = { accountId: 'me', kind: 'all', id: 'inbox' }
const r1 = reconcileSel(all, list)
ok('All inboxes picked before the list loaded stays All inboxes', r1.kind === 'all' && r1.id === 'inbox', r1)
ok('All sent and All drafts stay too', reconcileSel({ accountId: 'me', kind: 'all', id: 'sent' }, list).kind === 'all' && reconcileSel({ accountId: 'me', kind: 'all', id: 'drafts' }, list).id === 'drafts')
ok('...and point at a mailbox that exists, so nothing downstream breaks', list.some((a) => a.id === r1.accountId))
const f = reconcileSel({ accountId: 'me', kind: 'folder', id: 'sent' }, list)
ok('a folder of a mailbox that does not exist goes to the first mailbox\'s Inbox', f.kind === 'folder' && f.id === 'inbox' && f.accountId === 'scl', f)
const keep: FolderSel = { accountId: 'tmc', kind: 'all', id: 'inbox' }
ok('a view of a mailbox that exists is never touched', reconcileSel(keep, list) === keep && reconcileSel({ accountId: 'tmc', kind: 'folder', id: 'archive' }, list).id === 'archive')
ok('no mailboxes: nothing changes', reconcileSel(all, []) === all)
console.log(`${pass} pass, ${fail} fail`)
if (fail) process.exit(1)
