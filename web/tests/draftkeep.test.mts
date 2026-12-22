import { inTurn, keptDraft, newest, replaced, saving, setKept, settled } from '../src/draftKeep.ts'
import { buildMime } from '../src/gmail/compose.ts'

let n = 0
let bad = 0
const ok = (what: string, v: boolean) => {
  n++
  if (!v) {
    bad++
    console.log('FAIL', what)
  }
}
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))

// Saves of one message never overlap, and a failed one does not stop the next.
const log: string[] = []
const a = inTurn('k', async () => {
  log.push('a1')
  await wait(60)
  log.push('a2')
  throw new Error('lost')
}).catch(() => log.push('a failed'))
const b = inTurn('k', async () => void log.push('b'))
void inTurn('other', async () => void log.push('other'))
ok('a save is known to be running', saving('k') && saving() && !saving('nobody'))
ok('waiting gives up in time', !(await settled('k', 10)))
ok('waiting sees the end', await settled('k', 2000))
await Promise.all([a, b])
ok('one after another', log.indexOf('b') > log.indexOf('a2'))
ok('another message does not wait', log.indexOf('other') < log.indexOf('a2'))
await wait(5)
ok('nothing left', !saving() && (await settled()))

setKept('k', { accountId: 'x', id: 'r1', messageId: 'm1' })
ok('the draft of a message is known', keptDraft('k')?.id === 'r1' && keptDraft(undefined) === undefined)
setKept('k', null)
ok('and forgotten once sent', keptDraft('k') === undefined)

replaced('1', '2')
replaced('2', '3')
replaced('3', '3')
ok('an old row leads to the newest copy', newest('1') === '3' && newest('9') === '9')

// Our key travels only in the draft, never in the mail a client gets.
const m = { from: { name: 'A', email: 'a@x.sa' }, to: [], cc: [], bcc: [], subject: 's', html: '<p>x</p>', text: 'x', attachments: [] }
ok('a draft carries its key', /\r\nX-Pivot-Draft: ab-12\r\n/.test(buildMime({ ...m, draftKey: 'ab-12\r\n' })))
ok('a sent mail does not', !/X-Pivot/.test(buildMime(m)))

console.log(`${n - bad}/${n} draft keeping checks`)
if (bad) process.exit(1)
