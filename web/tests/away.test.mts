/** What the server does while Pivot Mail is closed: Send later and phone alerts, against a pretend database, Gmail and push service. */
import { createECDH, randomBytes } from 'node:crypto'
import { createRequire } from 'node:module'
import { GET as list, POST as away } from '../api/away.js'
import { POST as tick, alertsFor, decodeWords, fromOf } from '../api/background.js'
import { signToken } from '../api/_lib/crypto.js'
import { forgetTokens } from '../api/_lib/gmail.js'
import { payload, pushHost, skipHash } from '../api/_lib/push.js'
import { seal } from '../api/_lib/vault.js'

const ece = createRequire(createRequire(import.meta.url).resolve('web-push'))('http_ece') as { decrypt: (b: Buffer, o: object) => Buffer }
let pass = 0
let fail = 0
const ok = (n: string, c: boolean, more?: unknown) => {
  if (c) pass++
  else {
    fail++
    console.log('FAIL', n, more ?? '')
  }
}
const SECRET = 's'.repeat(40)
Object.assign(process.env, { SESSION_SECRET: SECRET, GOOGLE_CLIENT_ID_SCL: 'a', GOOGLE_CLIENT_SECRET_SCL: 'b', SUPABASE_URL: 'https://fake.supabase.co', SUPABASE_SECRET_KEY: 'sb', TOKEN_ENCRYPTION_KEY: Buffer.alloc(32, 7).toString('base64') })
console.error = () => undefined

type Row = Record<string, any>
const U = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`
const [ann, bob, ACC, SHARED] = [U(1), U(2), U(11), U(12)] as [string, string, string, string]
let db: Record<string, Row[]> = {}
let seq = 100
const KEY = 'a'.repeat(64)

/* ---- a small PostgREST ---- */
const cond = (r: Row, k: string, v: string): boolean => {
  const val = r[k]
  if (v.startsWith('eq.')) return String(val) === v.slice(3)
  if (v.startsWith('is.')) return String(val) === v.slice(3)
  if (v.startsWith('in.(')) return v.slice(4, -1).split(',').includes(String(val))
  if (v.startsWith('lte.')) return Date.parse(val) <= Date.parse(v.slice(4))
  throw new Error(`filter ${v}`)
}
function rest(method: string, u: URL, body: any): Response {
  const t = u.pathname.split('/').pop() as string
  if (t === 'background_key_ok') return Response.json(body.p_key === KEY)
  const rows = db[t]
  if (!rows) return new Response('{}', { status: 404 })
  const f = [...u.searchParams].filter(([k]) => !['select', 'order', 'limit', 'on_conflict'].includes(k))
  const hit = rows.filter((r) => f.every(([k, v]) => cond(r, k, v)))
  if (method === 'GET') return Response.json(structuredClone(hit))
  if (method === 'PATCH') return Response.json(hit.map((r) => structuredClone(Object.assign(r, body))))
  if (method === 'DELETE') {
    db[t] = rows.filter((r) => !hit.includes(r))
    return Response.json(hit)
  }
  const on = u.searchParams.get('on_conflict')
  const had = on ? rows.find((r) => r[on] === body[on]) : undefined
  if (had) return Response.json([Object.assign(had, body)])
  if (t === 'server_keys' && rows.length) return new Response('{}', { status: 409 })
  const row = { id: U(++seq), status: 'waiting', attempts: 0, seen: false, reason: '', claimed_at: null, ...body }
  rows.push(row)
  return Response.json([structuredClone(row)])
}

/* ---- a small Gmail ---- */
const g = { drafts: new Map<string, { mid: string; labels: string[] }>(), sent: [] as string[], history: [] as Row[], hid: 100, mails: new Map<string, Row>(), fault: null as null | ((p: string) => { status?: number; lose?: boolean; reason?: string } | null), gone: false, calls: [] as string[] }
function mail(id: string, from: string, subject: string, labels = ['INBOX', 'UNREAD'], threadId = `t${id}`) {
  g.mails.set(id, { id, threadId, labelIds: labels, snippet: 'Please find &amp; read &#39;this&#39;', payload: { headers: [{ name: 'From', value: from }, { name: 'Subject', value: subject }] } })
  g.hid++
  g.history.push({ id: g.hid, messagesAdded: [{ message: { id, threadId, labelIds: labels } }] })
}
function gm(method: string, u: URL, body: any): Response {
  const p = u.pathname.replace('/gmail/v1/users/me', '')
  g.calls.push(`${method} ${p}`)
  const f = g.fault?.(p)
  if (f?.status) return Response.json({ error: { errors: [{ reason: f.reason ?? '' }] } }, { status: f.status })
  if (p === '/drafts/send') {
    const d = g.drafts.get(body.id)
    if (!d) return Response.json({}, { status: 404 })
    g.drafts.delete(body.id)
    g.sent.push(d.mid)
    if (f?.lose) throw new Error('connection lost')
    return Response.json({ id: 'x' })
  }
  if (p.startsWith('/drafts/')) {
    const d = g.drafts.get(p.slice(8))
    return d ? Response.json({ message: { labelIds: d.labels } }) : Response.json({}, { status: 404 })
  }
  if (p === '/profile') return Response.json({ historyId: String(g.hid) })
  if (p === '/history') return g.gone ? Response.json({}, { status: 404 }) : Response.json({ historyId: String(g.hid), history: g.history.filter((h) => h.id > Number(u.searchParams.get('startHistoryId'))) })
  if (p === '/messages') return Response.json({ messages: g.sent.filter((m) => u.searchParams.get('q') === `rfc822msgid:${m}`).map((id) => ({ id })) })
  const m = g.mails.get(p.replace('/messages/', ''))
  return m ? Response.json(m) : Response.json({}, { status: 404 })
}

/* ---- phones ---- */
interface Phone { endpoint: string; keys: { p256dh: string; auth: string }; got: Row[]; dead?: boolean }
const phones: Phone[] = []
function phone(host = 'web.push.apple.com'): Phone {
  const dh = createECDH('prime256v1')
  dh.generateKeys()
  const auth = randomBytes(16)
  const p: Phone & { read: (b: Buffer) => Row } = {
    endpoint: `https://${host}/${randomBytes(9).toString('hex')}`,
    keys: { p256dh: dh.getPublicKey('base64url'), auth: auth.toString('base64url') },
    got: [],
    read: (b) => JSON.parse(ece.decrypt(b, { version: 'aes128gcm', privateKey: dh, authSecret: auth.toString('base64url') }).toString('utf8')),
  }
  phones.push(p)
  return p
}
let elsewhere = 0
let asks = 0
globalThis.fetch = (async (input: string | URL, init: RequestInit = {}) => {
  const u = new URL(String(input))
  const method = init.method ?? 'GET'
  if (u.hostname === 'fake.supabase.co') return rest(method, u, init.body ? JSON.parse(String(init.body)) : undefined)
  if (u.hostname === 'oauth2.googleapis.com') return (asks++, Response.json({ access_token: 'tok', expires_in: 3600 }))
  if (u.hostname === 'gmail.googleapis.com') return gm(method, u, init.body ? JSON.parse(String(init.body)) : undefined)
  const p = phones.find((x) => x.endpoint === u.href) as (Phone & { read: (b: Buffer) => Row }) | undefined
  if (p) {
    if (p.dead) return new Response('', { status: 410 })
    const h = init.headers as Record<string, string>
    ok('an alert carries our signature and is encrypted', /^vapid t=.+k=/.test(h.Authorization ?? '') && h['Content-Encoding'] === 'aes128gcm')
    p.got.push(p.read(Buffer.from(init.body as Uint8Array)))
    return new Response('', { status: 201 })
  }
  elsewhere++
  return new Response('', { status: 500 })
}) as typeof fetch

const reset = () => {
  db = {
    app_users: [{ id: ann, email: 'ann@pivotscl.com', name: 'Ann', company: 'scl', role: 'staff', status: 'active', sessions_valid_after: null }, { id: bob, email: 'bob@pivotscl.com', name: 'Bob', company: 'scl', role: 'staff', status: 'active', sessions_valid_after: null }],
    mail_accounts: [{ id: ACC, email: 'ann@pivotscl.com', company: 'scl', status: 'active' }, { id: SHARED, email: 'ops@pivotscl.com', company: 'scl', status: 'active' }],
    mail_tokens: [{ account_id: ACC, refresh_token_enc: seal('r', 'ann@pivotscl.com'), revoked_at: null }, { account_id: SHARED, refresh_token_enc: seal('r', 'ops@pivotscl.com'), revoked_at: null }],
    mailbox_access: [{ user_id: ann, account_id: ACC }],
    scheduled_sends: [], push_subscriptions: [], mail_watch: [], server_keys: db.server_keys ?? [],
  }
  Object.assign(g, { drafts: new Map(), sent: [], history: [], hid: 100, mails: new Map(), fault: null, gone: false, calls: [] })
  phones.length = 0
  forgetTokens()
}
const cookie = (email: string) => `__Host-pm_session=${signToken({ typ: 'session', email, name: 'x', company: 'scl' }, SECRET, 3600)}`
const call = async (who: string | null, body?: Row, origin = 'https://mail.pivotscl.com') => {
  const req = new Request('https://mail.pivotscl.com/api/away', { method: body ? 'POST' : 'GET', headers: { host: 'mail.pivotscl.com', origin, ...(who ? { cookie: cookie(who) } : {}) }, body: body ? JSON.stringify(body) : undefined })
  const r = await (body ? away(req) : list(req))
  return { status: r.status, body: (await r.json()) as Row }
}
const run = (key = KEY) => tick(new Request('https://mail.pivotscl.com/api/background', { method: 'POST', headers: { 'x-pivot-key': key } }))
const ANN = 'ann@pivotscl.com'
const soon = () => new Date(Date.now() + 3_600_000).toISOString()
const add = (n: string, extra: Row = {}) => {
  g.drafts.set(`d${n}`, { mid: `pm-${n}@pivotscl.com`, labels: ['DRAFT'] })
  return call(ANN, { do: 'send-add', accountId: ACC, draftId: `d${n}`, gmailId: `m${n}`, messageId: `pm-${n}@pivotscl.com`, dueAt: soon(), ...extra })
}
const due = (n = 0) => Object.assign(db.scheduled_sends![n] as Row, { next_at: new Date(Date.now() - 1000).toISOString() })
const S = (n = 0) => db.scheduled_sends![n] as Row

/* ---- who may ask ---- */
reset()
ok('signed out: nothing', (await call(null)).status === 401 && (await call(null, { do: 'alerts-off' })).status === 401)
ok('another site: refused', (await call(ANN, { do: 'alerts-off' }, 'https://evil.example')).status === 403)
ok('the timer needs its password', (await run('b'.repeat(64))).status === 403 && (await run('')).status === 403)
ok("someone else's mailbox: refused", (await add('x', { accountId: SHARED })).status === 403 && db.scheduled_sends!.length === 0)
ok('nonsense: refused', (await add('x', { dueAt: 'soon' })).status === 400 && (await add('x', { messageId: 'a b&select=*' })).status === 400 && (await add('x', { draftId: '../x' })).status === 400)

/* ---- send later ---- */
const one = await add('1')
ok('taken over', one.status === 200 && one.body.send.status === 'waiting')
ok('offered twice: one entry', (await add('1')).body.send.id === one.body.send.id && db.scheduled_sends!.length === 1)
ok('nothing of the mail is kept', Object.keys(S()).every((k) => !/subject|body|to$|from/.test(k)))
await run()
ok('not before its time', g.sent.length === 0)
due()
await Promise.all([run(), run(), run()])
ok('at its time: once, also with three timers at once', g.sent.length === 1 && S().status === 'sent', [g.sent, S()])
ok('and only one of them asked Gmail to send', g.calls.filter((x) => x === 'POST /drafts/send').length === 1, g.calls)
await run()
ok('never again', g.sent.length === 1)
ok('gone from the list', (await call(ANN)).body.sends.length === 0)

reset()
await add('2')
due()
g.fault = (p) => (p === '/drafts/send' ? { lose: true } : null)
await run()
ok('answer lost: waits, not failed', S().status === 'waiting' && g.sent.length === 1, S())
g.fault = null
due()
await run()
ok('then Gmail is asked, and it is not sent twice', S().status === 'sent' && g.sent.length === 1, S())

reset()
await add('3')
due()
g.fault = (p) => (p === '/drafts/send' ? { status: 503 } : null)
await run()
ok('Gmail busy: tried again', S().status === 'waiting' && S().attempts === 1 && Date.parse(S().next_at) > Date.now() + 30_000)
g.fault = null
due()
await run()
ok('and goes', S().status === 'sent' && g.sent.length === 1)

reset()
await add('4')
const ph4 = phone()
await call(ANN, { do: 'alerts-on', sub: ph4 })
due()
g.fault = (p) => (p === '/drafts/send' ? { status: 400 } : null)
await run()
ok('refused by Gmail: failed, still a draft, the phone is told', S().status === 'failed' && g.drafts.size === 1 && ph4.got.some((a) => a.title === 'Scheduled mail not sent'), [S(), ph4.got])
const told = (await call(ANN)).body.sends
ok('shown to the writer until seen', told.length === 1 && told[0].status === 'failed')
await call(ANN, { do: 'send-seen', id: S().id })
ok('then not again', (await call(ANN)).body.sends.length === 0)

reset()
await add('5')
due()
g.drafts.clear()
await run()
ok('draft deleted in Gmail: not sent', S().status === 'gone' && g.sent.length === 0)
reset()
await add('6')
due()
g.drafts.get('d6')!.labels = ['DRAFT', 'TRASH']
await run()
ok('draft in the bin: not sent', S().status === 'gone' && g.sent.length === 0)

reset()
const c7 = await add('7')
ok('cancelled', (await call(ANN, { do: 'send-cancel', id: c7.body.send.id })).body.status === 'cancelled')
due()
await run()
ok('then it does not go', g.sent.length === 0)
ok('cancel of an unknown mail', (await call(ANN, { do: 'send-cancel', messageId: 'pm-none@pivotscl.com' })).body.status === 'unknown')
ok("cancelling somebody else's: refused", (await call('bob@pivotscl.com', { do: 'send-cancel', id: c7.body.send.id })).status === 403)
reset()
const c8 = await add('8')
due()
await run()
ok('cancel after it went says so', (await call(ANN, { do: 'send-cancel', id: c8.body.send.id })).body.status === 'sent')
reset()
await add('9')
due()
const race = await Promise.all([run(), call(ANN, { do: 'send-cancel', messageId: 'pm-9@pivotscl.com' })])
ok('cancel and send at the same moment: one of them wins, and it says which', (race[1].body.status === 'cancelled') === (g.sent.length === 0), [race[1].body, g.sent])

for (const [what, change] of [['person switched off', () => (db.app_users![0]!.status = 'disabled')], ['mailbox taken away', () => (db.mailbox_access = [])], ['mailbox needs reconnecting', () => (db.mail_accounts![0]!.status = 'needs_reconnect')]] as const) {
  reset()
  await add('z')
  due()
  change()
  await run()
  ok(`${what}: not sent, kept in Drafts`, S().status === 'failed' && g.sent.length === 0 && g.drafts.size === 1, S())
}
reset()
await add('d')
Object.assign(S(), { status: 'sending', attempts: 1, next_at: new Date(Date.now() - 1000).toISOString() })
await run()
ok('a run that died half way is picked up', S().status === 'sent' && g.sent.length === 1)

/* ---- alerts ---- */
reset()
db.mailbox_access!.push({ user_id: bob, account_id: SHARED }, { user_id: ann, account_id: SHARED })
const a = phone()
const b = phone('fcm.googleapis.com')
ok('signed up', (await call(ANN, { do: 'alerts-on', sub: a })).status === 200 && (await call('bob@pivotscl.com', { do: 'alerts-on', sub: b, muted: [] })).status === 200)
ok('only real push services', (await call(ANN, { do: 'alerts-on', sub: { ...a, endpoint: 'https://127.0.0.1/x' } })).status === 400 && !pushHost('http://fcm.googleapis.com/x') && !pushHost('https://fcm.googleapis.com.evil.example/') && !pushHost('https://web.push.apple.com:8080/x') && !pushHost('https://fcm.googleapis.com@evil.example/'))
ok('test alert', (await call(ANN, { do: 'alerts-test', endpoint: a.endpoint })).body.ok === true && a.got.length === 1)
ok('the phone remembers which address it lives on', db.push_subscriptions!.every((x) => /^https:\/\/mail\./.test(String(x.site))) && String((a.got[0] as { notification?: { navigate?: string } }).notification?.navigate).startsWith('https://mail.'), a.got)
ok("not to somebody else's phone", (await call('bob@pivotscl.com', { do: 'alerts-test', endpoint: a.endpoint })).status === 404)
a.got = []
mail('old', 'Old <old@x.example>', 'Old')
await run()
ok('turning alerts on does not bring old mail', a.got.length === 0 && b.got.length === 0)
mail('n1', '"Haddad, Sara" <sara@client.example>', '=?UTF-8?B?2YXYsdit2KjYpw==?= Jeddah')
mail('n2', 'read@x.example', 'Read meanwhile')
g.mails.get('n2')!.labelIds = ['INBOX']
mail('n3', 'Me <ann@pivotscl.com>', 'mine', ['SENT', 'INBOX', 'UNREAD'])
// Both mailboxes are the same pretend Gmail, so Ann hears of it from each; Bob only has the shared one.
await run()
ok('sender, subject and first line; read and own mail left out', a.got.length === 2 && b.got.length === 1 && b.got[0]!.title === 'Haddad, Sara' && b.got[0]!.body === "مرحبا Jeddah\nPlease find & read 'this'", b.got)
ok('a tap opens that mail, with its conversation named', b.got[0]!.url === `/?open=${SHARED}:n1&t=${g.mails.get('n1')!.threadId}`, b.got[0]!.url)
await run()
ok('one mail, one alert', b.got.length === 1)
await call(ANN, { do: 'alerts-on', sub: a, muted: [SHARED] })
a.got = []
b.got = []
mail('n4', 'New <new@x.example>', 'Four')
await Promise.all([run(), run()])
ok('a muted mailbox is quiet; two timers, one alert', a.got.length === 1 && a.got[0]!.url.startsWith(`/?open=${ACC}:n4&t=`) && b.got.length === 1, [a.got, b.got])
await call(ANN, { do: 'alerts-on', sub: a, muted: [SHARED], skip: [skipHash('spam@bad.example'), skipHash('bad2.example'), `${ACC}/tx`] })
a.got = []
mail('n5', 'spam@bad.example', 'a')
mail('n6', 'x@bad2.example', 'b')
mail('n7', 'fine@x.example', 'c', ['INBOX', 'UNREAD'], 'tx')
await run()
ok('blocked senders and ignored conversations: quiet', a.got.length === 0, a.got)
b.got = []
for (let i = 0; i < 6; i++) mail(`m${i}`, `P${i} <p${i}@x.example>`, 's')
await run()
ok('many at once: one line', b.got.length === 1 && b.got[0]!.title === '6 new mails' && b.got[0]!.url === `/?open=${SHARED}`, b.got)
g.gone = true
b.got = []
await run()
g.gone = false
mail('n8', 'After <after@x.example>', 'After')
await run()
ok('Gmail forgot the place: starts again from now', b.got.length === 1 && b.got[0]!.title === 'After', b.got)
b.dead = true
mail('n9', 'x@x.example', 'x')
await run()
ok('a phone that is gone is forgotten', !db.push_subscriptions!.some((x) => x.endpoint === b.endpoint))
a.got = []
db.app_users![0]!.sessions_valid_after = new Date(Date.now() + 5000).toISOString()
mail('n10', 'x@x.example', 'x')
await run()
ok('signed out of all devices: no more alerts', a.got.length === 0)
db.app_users![0]!.sessions_valid_after = null
db.app_users![0]!.status = 'disabled'
mail('n11', 'x@x.example', 'x')
await run()
ok('person switched off: no more alerts', a.got.length === 0)
db.app_users![0]!.status = 'active'
await call('bob@pivotscl.com', { do: 'alerts-on', sub: a })
ok('an alert an iPhone can show by itself, with the full address, and the plain one beside it', (() => {
  const x = { title: 'Ann', body: 'Rates', tag: 'mail-1', url: '/?open=b:1' }
  const d = JSON.parse(payload(x, 'https://mail.pivottmc.com'))
  return d.web_push === 8030 && d.notification.navigate === 'https://mail.pivottmc.com/?open=b:1' && d.notification.title === 'Ann' && d.notification.body === 'Rates' && d.title === 'Ann' && d.url === x.url && !('mutable' in d)
})())
ok('address not known yet: the plain one only', !('web_push' in JSON.parse(payload({ title: 'A', body: '', tag: 't', url: '/' }, ''))))
ok('another person on the same phone takes it over', db.push_subscriptions!.length === 1 && db.push_subscriptions![0]!.user_id === bob)
await call('bob@pivotscl.com', { do: 'alerts-off', endpoint: a.endpoint })
const before = g.calls.length
await run()
ok('no phones: Gmail is not asked at all', db.push_subscriptions!.length === 0 && g.calls.length === before)
ok('the private key is stored encrypted, and there is one', db.server_keys!.length === 1 && String(db.server_keys![0]!.private_enc).startsWith('v1.'))
const asked = asks
await call(ANN, { do: 'alerts-on', sub: phone() })
for (let i = 0; i < 5; i++) await run()
ok('Google is not asked for a new key every minute', asks - asked <= 1)
ok('names', fromOf('a@b.example').name === 'a@b.example' && fromOf('=?iso-8859-1?Q?Jos=E9_P?= <J@x.example>').name === 'José P' && fromOf('J <J@x.example>').email === 'j@x.example' && decodeWords('=?nonsense?B?xx?=') === '=?nonsense?B?xx?=')
ok('no subject', alertsFor({ id: ACC, email: 'z@z' }, [{ id: '1', threadId: '1', snippet: '&#99999999;', payload: { headers: [] } }], { skip: [] })[0]?.body === '(no subject)')
const letter = (from: string, subject: string, snippet: string) => ({ id: '1', threadId: '1', snippet, payload: { headers: [{ name: 'From', value: from }, { name: 'Subject', value: subject }] } })
const one1 = (from: string, subject: string, snippet: string) => alertsFor({ id: ACC, email: 'z@z' }, [letter(from, subject, snippet)], { skip: [] }, { 'support@pivottmc.com': 'Pivot Support Desk' })[0]!
ok('our own mailbox by its name', one1('support@pivottmc.com', 'Booking', 'x').title === 'Pivot Support Desk' && one1('<support@pivottmc.com>', 'Booking', 'x').title === 'Pivot Support Desk')
ok('a name in the mail wins; a stranger without one keeps the address', one1('Desk <support@pivottmc.com>', 'B', 'x').title === 'Desk' && one1('a@b.example', 'B', 'x').title === 'a@b.example')
ok('no greeting, no subject again, Re: once', one1('a@b.example', 'Re: RE: Fwd: Rates', 'Dear Anu, Please find the rates.').body === 'Re: Rates\nPlease find the rates.' && one1('a@b.example', 'Rates', 'Rates - for May').body === 'Rates\nfor May')
ok('only a greeting stays', one1('a@b.example', 'S', 'Hello Anu,').body === 'S\nHello Anu,')
const long = one1('a@b.example', 'S', 'word '.repeat(60)).body.split('\n')[1]!
ok('ends at a whole word', long.length <= 101 && long.endsWith('word…'), long)
ok('nothing was sent anywhere else', elsewhere === 0)
console.log(`away: ${pass} pass, ${fail} fail`)
if (fail) process.exit(1)
