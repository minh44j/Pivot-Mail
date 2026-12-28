// Folders inside folders (Minhaj, 2026-12-28: "exactly like how gmail shows up").
import { flat, folderTree, movedPath, parentOf } from '../src/folderTree'
import { deleteFolder, renameFolder, resetBudgets } from '../src/gmail/client'
import type { GLabel } from '../src/gmail/client'
import { filed, filingOf } from '../src/gmail/ops'
import type { Message } from '../src/types'

let pass = 0, fail = 0
const ok = (n: string, c: boolean) => { if (c) pass++; else fail++; console.log((c ? 'PASS ' : 'FAIL ') + n) }
const show = (paths: string[]) => flat(folderTree(paths)).map((n) => '  '.repeat(n.depth) + n.name).join('\n')

ok('three levels, only the last part of each name', show(['JERAISY/PVT675', 'FLEXY/HAFEDH/PVT642', 'FLEXY', 'JERAISY', 'FLEXY/HAFEDH']) === 'FLEXY\n  HAFEDH\n    PVT642\nJERAISY\n  PVT675')
ok('a folder whose outer one does not exist keeps its whole name', show(['AHMED/PVT660', 'FLEXY']) === 'AHMED/PVT660\nFLEXY')
ok('a missing level in between: inside the nearest that exists', show(['FLEXY', 'FLEXY/HAFEDH/PVT642']) === 'FLEXY\n  HAFEDH/PVT642')
ok('a name that only begins the same is not inside', show(['FLEX', 'FLEXY', 'FLEXY/A']) === 'FLEX\nFLEXY\n  A')
ok('a "-" in a name does not come between a folder and its own', show(['A', 'A-B', 'A/B']) === 'A\n  B\nA-B')
ok('every folder is there once', flat(folderTree(['a', 'a', 'a/b', '/x', 'y/', 'z//q'])).length === 5)
ok('ten levels deep', flat(folderTree(Array.from({ length: 10 }, (_, i) => Array.from({ length: i + 1 }, (_x, j) => `n${j}`).join('/')))).at(-1)?.depth === 9)
ok('the one it stands in', parentOf('A/B/C', new Set(['A', 'A/B'])) === 'A/B' && parentOf('A/B/C', new Set(['A'])) === 'A' && parentOf('A/B', new Set()) === '')
ok('moving takes the inner ones along, and nothing else', movedPath('A/B', 'A', 'X/A') === 'X/A/B' && movedPath('AB', 'A', 'X') === 'AB' && movedPath('A', 'A', 'X') === 'X')

// ---- the changes in Gmail
let names = new Map<string, string>()
let calls: string[] = []
let refuse: (id: string, name: string) => number = () => 0
let takesAlong = false
globalThis.fetch = (async (input: string | URL | Request, init: RequestInit = {}) => {
  const url = new URL(String(input), 'https://x.example')
  const J = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { 'content-type': 'application/json' } })
  if (url.pathname === '/api/accounts/token') return J({ accessToken: 't', expiresAt: Date.now() + 3600_000 })
  const id = url.pathname.split('/labels/')[1] ?? ''
  if (!id) return J({ labels: [...names].map(([i, name]) => ({ id: i, name, type: 'user' })) })
  calls.push(`${init.method} ${id}`)
  if (init.method === 'DELETE') return refuse(id, '') ? J({}, refuse(id, '')) : (names.delete(id), new Response(null, { status: 204 }))
  const name = (JSON.parse(String(init.body)) as { name: string }).name
  if (refuse(id, name)) return J({ error: { code: refuse(id, name) } }, refuse(id, name))
  if ([...names].some(([, n]) => n === name)) return J({ error: { code: 409 } }, 409)
  const from = names.get(id) ?? ''
  names.set(id, name)
  if (takesAlong) for (const [i, n] of names) names.set(i, movedPath(n, from, name))
  return J({ id, name })
}) as typeof fetch
const list = (): GLabel[] => [{ id: 'INBOX', name: 'INBOX', type: 'system' }, ...[...names].map(([id, name]) => ({ id, name, type: 'user' }))]
const start = () => { names = new Map([['1', 'FLEXY'], ['2', 'FLEXY/HAFEDH'], ['3', 'FLEXY/HAFEDH/PVT642'], ['4', 'JERAISY'], ['5', 'FLEXY-OLD']]); calls = []; refuse = () => 0; takesAlong = false; resetBudgets() }
const now = () => [...names.values()].join('|')

start()
let left = await renameFolder('acc', list(), 'FLEXY', 'FLEXI')
ok('renaming: the ones inside go along, in Gmail and here', now() === 'FLEXI|FLEXI/HAFEDH|FLEXI/HAFEDH/PVT642|JERAISY|FLEXY-OLD' && left.map((l) => l.name).join('|') === `INBOX|${now()}` && calls.length === 3)
start()
left = await renameFolder('acc', list(), 'FLEXY/HAFEDH', 'JERAISY/HAFEDH')
ok('moving into another folder', now() === 'FLEXY|JERAISY/HAFEDH|JERAISY/HAFEDH/PVT642|JERAISY|FLEXY-OLD')
start()
takesAlong = true
left = await renameFolder('acc', list(), 'FLEXY', 'FLEXI')
ok('also when Gmail takes them along by itself', now() === 'FLEXI|FLEXI/HAFEDH|FLEXI/HAFEDH/PVT642|JERAISY|FLEXY-OLD' && left[3]?.name === 'FLEXI/HAFEDH/PVT642')
start()
refuse = (id, name) => (id === '3' && name.startsWith('FLEXI') ? 400 : 0)
ok('refused halfway: everything has its old name back', (await renameFolder('acc', list(), 'FLEXY', 'FLEXI').then(() => false, () => true)) && now() === 'FLEXY|FLEXY/HAFEDH|FLEXY/HAFEDH/PVT642|JERAISY|FLEXY-OLD')
start()
left = await deleteFolder('acc', list(), 'FLEXY')
ok('deleting: the innermost first, others stay', now() === 'JERAISY|FLEXY-OLD' && calls.join() === 'DELETE 3,DELETE 2,DELETE 1' && left.length === 3)
start()
refuse = (id) => (id === '2' ? 400 : 0)
left = await deleteFolder('acc', list(), 'FLEXY')
ok('deleting stops halfway: what is left is what Gmail still has', left.filter((l) => l.type === 'user').map((l) => l.name).join('|') === now() && now() === 'FLEXY|FLEXY/HAFEDH|JERAISY|FLEXY-OLD')

// ---- a mail put into a folder leaves the place it was in (his wish the same day: "Move like Gmail")
const mail = (g: string, folder: string, labels: string[] = [], from = 'c@x.example') => ({ id: `acc:${g}`, accountId: 'acc', threadId: 'T', folder, labels, from: { email: from } }) as unknown as Message
const A = { id: 'Label_1', name: 'A' }
let f = filingOf([mail('1', 'inbox')], 'B', null)
ok('from the Inbox: out of the Inbox', f.off.join() === 'INBOX' && f.fresh.join() === '1')
f = filingOf([mail('1', 'inbox', ['A', 'C']), mail('2', 'archive', ['A'])], 'B', A)
ok('from folder A: out of A and the Inbox, not out of C', f.off.join() === 'INBOX,Label_1' && JSON.stringify(f.had) === '[["INBOX",["1"]],["Label_1",["1","2"]]]')
f = filingOf([mail('1', 'sent')], 'B', null)
ok('a sent mail stays in Sent', f.off.length === 0 && filed(mail('1', 'sent'), 'B', null, 'me@x').folder === undefined)
f = filingOf([mail('1', 'archive', ['A'])], 'A', A)
ok('dropped where it is: nothing to do', f.off.length + f.fresh.length === 0)
ok('on screen: Inbox to the archive, my own to Sent; labels right', filed(mail('1', 'inbox', ['A', 'C']), 'B', 'A', 'me@x').folder === 'archive' && filed(mail('1', 'inbox', ['A', 'C']), 'B', 'A', 'me@x').labels?.join() === 'C,B' && filed(mail('1', 'inbox', [], 'Me@x'), 'B', null, 'me@x').folder === 'sent')

console.log(`\n${pass} passed, ${fail} failed`)
process.exit(fail ? 1 : 0)
