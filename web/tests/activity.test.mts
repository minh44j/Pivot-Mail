import { GET, POST } from '../api/activity.js'
import { signToken } from '../api/_lib/crypto.js'

let pass = 0, fail = 0
const ok = (n: string, c: boolean) => { if (c) pass++; else fail++; console.log((c ? 'PASS ' : 'FAIL ') + n) }

const SECRET = 's'.repeat(40)
process.env.SESSION_SECRET = SECRET
process.env.SUPABASE_URL = 'https://fake.supabase.co'
process.env.SUPABASE_SECRET_KEY = 'sb_secret_x'

type Row = Record<string, any>
const T: Record<string, Row[]> = {
  app_users: [
    { id: 'u-ann', email: 'ann@pivotscl.com', name: 'Ann', company: 'scl', role: 'staff', status: 'active' },
    { id: 'u-boss', email: 'boss@pivotscl.com', name: 'Boss', company: 'scl', role: 'admin', status: 'active' },
  ],
  activity_minutes: [], daily_mail_stats: [], daily_reply_times: [], mail_waiting: [],
  mail_accounts: [{ id: '22222222-2222-4222-8222-222222222222', kind: 'personal' }, { id: '33333333-3333-4333-8333-333333333333', kind: 'shared' }, { id: '44444444-4444-4444-8444-444444444444', kind: 'personal' }],
  mailbox_access: [{ user_id: 'u-ann', account_id: '22222222-2222-4222-8222-222222222222' }, { user_id: 'u-ann', account_id: '33333333-3333-4333-8333-333333333333' }],
}
let rpcArgs: any = null
let osAsked: any = null
let osAnswer = () => new Response('{}', { status: 500 })
globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
  const url = new URL(typeof input === 'string' ? input : input instanceof URL ? input.href : input.url)
  const method = init?.method ?? 'GET'
  const body = init?.body ? JSON.parse(String(init.body)) : undefined
  const res = (d: unknown, s = 200) => new Response(JSON.stringify(d), { status: s })
  if (url.pathname.endsWith('/rpc/performance_data')) { rpcArgs = body; return res({ now: 'x', people: [{ name: 'Ann' }] }) }
  if (url.hostname === 'os.example.com') { osAsked = { path: url.pathname, body, signed: Boolean((init?.headers as Record<string, string>)?.['x-pm-signature']) }; return osAnswer() }
  const rows = T[url.pathname.split('/').pop()!]!
  const filters = [...url.searchParams.entries()].filter(([, v]) => v.startsWith('eq.'))
  const match = (r: Row) => filters.every(([k, v]) => String(r[k]) === decodeURIComponent(v.slice(3)))
  if (method === 'GET') return res(rows.filter(match))
  if (method === 'PATCH') { const hit = rows.filter(match); for (const x of hit) Object.assign(x, body); return res(hit) }
  if (method === 'POST') {
    const cols = (url.searchParams.get('on_conflict') ?? '').split(',').filter(Boolean)
    const ex = cols.length ? rows.find((r) => cols.every((c) => r[c] === body[c])) : undefined
    if (ex) Object.assign(ex, body); else rows.push({ ...body })
    return res([body], 201)
  }
  return res([], 405)
}) as typeof fetch

const H = 'https://mail.pivotscl.com'
const who = (email: string) => ({ cookie: `__Host-pm_session=${encodeURIComponent(signToken({ email, name: 'N', company: 'scl' }, SECRET, 3600))}` })
const post = (email: string | null, body: unknown, origin: string | null = H) => POST(new Request(H + '/api/activity', { method: 'POST', headers: { ...(email ? who(email) : {}), ...(origin ? { origin } : {}), 'content-type': 'application/json' }, body: JSON.stringify(body) }))
const get = (email: string | null, qs: string) => GET(new Request(H + '/api/activity?' + qs, { headers: email ? who(email) : {} }))
const today = new Date().toISOString().slice(0, 10)
const old = new Date(Date.now() - 60 * 86_400_000).toISOString().slice(0, 10)
const ACC = '22222222-2222-4222-8222-222222222222'

ok('heartbeat records one active minute for the person', (await post('ann@pivotscl.com', { kind: 'heartbeat' })).status === 200 && T.activity_minutes!.length === 1 && T.activity_minutes![0]!.user_id === 'u-ann')
await post('ann@pivotscl.com', { kind: 'heartbeat' })
ok('two heartbeats in the same minute count once', T.activity_minutes!.length === 1)
ok('minute is server time on a minute boundary', new Date(T.activity_minutes![0]!.minute).getSeconds() === 0)
ok('heartbeat needs sign-in', (await post(null, { kind: 'heartbeat' })).status === 401)
ok('heartbeat from another site is refused', (await post('ann@pivotscl.com', { kind: 'heartbeat' }, 'https://evil.example')).status === 403)

let r = await post('ann@pivotscl.com', { kind: 'stats', stats: [{ accountId: ACC, day: today, sent: 12, received: 41 }] })
ok('own mail counts are stored', (await r.json()).saved === 1 && T.daily_mail_stats![0]!.sent === 12 && T.daily_mail_stats![0]!.received === 41)
await post('ann@pivotscl.com', { kind: 'stats', stats: [{ accountId: ACC, day: today, sent: 15, received: 50 }] })
ok('reporting the same day again updates it', T.daily_mail_stats!.length === 1 && T.daily_mail_stats![0]!.sent === 15)
r = await post('ann@pivotscl.com', { kind: 'stats', stats: [{ accountId: '33333333-3333-4333-8333-333333333333', day: today, sent: 5, received: 5 }] })
ok('a shared mailbox does not count towards a person', (await r.json()).saved === 0)
r = await post('ann@pivotscl.com', { kind: 'stats', stats: [{ accountId: '44444444-4444-4444-8444-444444444444', day: today, sent: 5, received: 5 }] })
ok('a mailbox the person cannot open is ignored', (await r.json()).saved === 0)
r = await post('ann@pivotscl.com', { kind: 'stats', stats: [{ accountId: ACC, day: old, sent: 1, received: 1 }, { accountId: ACC, day: '2099-01-01', sent: 1, received: 1 }, { accountId: ACC, day: today, sent: -3, received: 1 }, { accountId: ACC, day: today, sent: 1.5, received: 1 }, { accountId: ACC, day: today, sent: 1e9, received: 1 }, { accountId: ACC, day: 'nope', sent: 1, received: 1 }] })
ok('old, future, negative, fractional, huge and malformed entries are all ignored', (await r.json()).saved === 0 && T.daily_mail_stats!.length === 1)
ok('unknown kinds are refused', (await post('ann@pivotscl.com', { kind: 'steal' })).status === 400)

ok('staff cannot read the report', (await get('ann@pivotscl.com', `from=${today}&to=${today}`)).status === 403)
ok('the report needs sign-in', (await get(null, `from=${today}&to=${today}`)).status === 401)
let g = await get('boss@pivotscl.com', `from=2026-11-01&to=2026-11-16&tz=Asia/Dubai`)
ok('an administrator gets the report with the requested range and time zone', g.status === 200 && rpcArgs.p_from === '2026-11-01' && rpcArgs.p_to === '2026-11-16' && rpcArgs.p_tz === 'Asia/Dubai')
await get('boss@pivotscl.com', `from=2026-11-01&to=2026-11-16&tz=Not/AZone`)
ok('an unknown time zone falls back to UTC', rpcArgs.p_tz === 'UTC')
ok('bad or reversed or too-long ranges are refused', (await get('boss@pivotscl.com', 'from=x&to=y')).status === 400 && (await get('boss@pivotscl.com', 'from=2026-11-16&to=2026-11-01')).status === 400 && (await get('boss@pivotscl.com', 'from=2025-01-01&to=2026-11-01')).status === 400)

ok('...in one answer', (await (await get('boss@pivotscl.com', `from=2026-11-01&to=2026-11-16`)).json()).data.people[0].name === 'Ann')

// ---- how long answers take, and what waits for one (2026-12-30): counts and minutes only
{
  const rep = (o: object, who = 'ann@pivotscl.com') => post(who, { kind: 'replies', accountId: ACC, days: [{ day: today, minutes: [5, 70, -1, 1.5, 'x', 99999] }, { day: old, minutes: [1] }, { day: '2099-01-01', minutes: [1] }], waiting: 2, oldest: new Date(Date.now() - 3_600_000).toISOString(), ...o })
  ok('answers and waiting mail are stored', (await rep({})).status === 200 && JSON.stringify(T.daily_reply_times!.map((x) => x.minutes)) === '[[5,70]]' && T.mail_waiting!.length === 1 && T.mail_waiting![0]!.waiting === 2 && T.mail_waiting![0]!.oldest !== null)
  await rep({ days: [{ day: today, minutes: [5] }], waiting: 0 })
  ok('counted again: takes the place of the last count', T.daily_reply_times!.length === 1 && T.daily_reply_times![0]!.minutes.length === 1 && T.mail_waiting!.length === 1 && T.mail_waiting![0]!.waiting === 0 && T.mail_waiting![0]!.oldest === null)
  ok('nothing else is kept', Object.keys(T.mail_waiting![0]!).sort().join() === 'account_id,counted_at,oldest,user_id,waiting')
  ok('not for a mailbox the person cannot open, nor a wrong number', (await rep({ accountId: '44444444-4444-4444-8444-444444444444' })).status === 400 && (await rep({ waiting: -1 })).status === 400 && (await rep({ waiting: 1.5 })).status === 400 && T.mail_waiting!.length === 1)
  ok('sign-in needed', (await post(null, { kind: 'replies' })).status === 401)
}

// ---- the staff photos kept in Pivot OS (2026-12-30)
{
  ok('Pivot OS not linked: no photos, no error', JSON.stringify(await (await get('boss@pivotscl.com', 'photos=1')).json()) === '{"photos":{}}')
  process.env.PIVOT_OS_URL = 'https://os.example.com'
  process.env.PIVOT_OS_LINK_SECRET = 'k'.repeat(40)
  osAnswer = () => new Response(JSON.stringify({ photos: ['/staff/a1.jpg', 'https://evil.example/x.jpg'] }))
  ok('each person\'s photo by their id; anything but a staff photo is refused', JSON.stringify((await (await get('boss@pivotscl.com', 'photos=1')).json()).photos) === '{"u-ann":"https://os.example.com/staff/a1.jpg"}')
  ok('...asked with a signed call, names and addresses only', osAsked.signed && osAsked.path === '/api/integrations/pivot-mail/photos' && Object.keys(osAsked.body.people[0]).join() === 'email,name')
  osAnswer = () => new Response('{}', { status: 500 })
  ok('Pivot OS in trouble: no photos, no error', (await get('boss@pivotscl.com', 'photos=1')).status === 200)
  ok('...and no word about the own photo, so the one shown stays', JSON.stringify(await (await get('ann@pivotscl.com', 'photos=me')).json()) === '{}')
  osAnswer = () => new Response(JSON.stringify({ photos: ['/staff/a1.jpg', '/staff/b2.jpg'] }))
  ok('everybody gets their own photo', JSON.stringify(await (await get('ann@pivotscl.com', 'photos=me')).json()) === '{"photo":"https://os.example.com/staff/a1.jpg"}')
  ok('...and only their own is asked for', osAsked.body.people.length === 1 && osAsked.body.people[0].email === 'ann@pivotscl.com')
  osAnswer = () => new Response(JSON.stringify({ photos: [null] }))
  ok('no photo on the staff record: says so', JSON.stringify(await (await get('ann@pivotscl.com', 'photos=me')).json()) === '{"photo":null}')
  ok('sign-in needed for it', (await get(null as never, 'photos=me')).status === 401)
  osAsked = null
  ok('administrators only', (await get('ann@pivotscl.com', 'photos=1')).status === 403 && osAsked === null)
}

// ---- a send problem from a person's browser reaches the server log (audit 2026-11-23: sends go straight to Gmail, so a
// failure used to be seen by no one). Numbers and short codes only.
{
  const real = console.error
  const lines: string[] = []
  console.error = (...a: unknown[]) => void lines.push(a.join(' '))
  const r = await post('ann@pivotscl.com', { kind: 'sendproblem', code: 400, stage: 'send', attempts: 1, refused: true, why: 'invalidArgument <script>to: boss@x.com' })
  console.error = real
  const l = lines[0] ?? ''
  ok('a refused send is written to the server log with who, the code and the tries', r.status === 200 && /send problem: user=ann@pivotscl\.com stage=send code=400 attempts=1 refused=true/.test(l))
  ok('...and nothing else gets in (no addresses, no markup)', !/<|boss@x\.com/.test(l))
  ok('...signed-in people only, from this site only', (await post(null, { kind: 'sendproblem', code: 1 })).status === 401 && (await post('ann@pivotscl.com', { kind: 'sendproblem', code: 1 }, 'https://evil.example')).status === 403)
}

{
  const list = [{ key: 'unread' }, { key: 'blue', name: 'Client' }]
  const mine = async (e: string) => ((await (await get(e, 'filters=1')).json()) as { filters: unknown }).filters
  ok('filters: nothing kept yet = null', (await mine('ann@pivotscl.com')) === null)
  ok('filters: kept for this person only', (await post('ann@pivotscl.com', { kind: 'filters', filters: list })).status === 200 && JSON.stringify(await mine('ann@pivotscl.com')) === JSON.stringify(list) && (await mine('boss@pivotscl.com')) === null)
  const bad = [null, 'x', [{ key: 'A b' }], [{ key: 'blue', name: 'x'.repeat(25) }], [{ key: 'blue' }, { key: 'blue' }], Array.from({ length: 41 }, (_, i) => ({ key: 'a'.repeat(i + 2) }))]
  ok('filters: anything else is refused and changes nothing', (await Promise.all(bad.map((f) => post('ann@pivotscl.com', { kind: 'filters', filters: f })))).every((r) => r.status === 400) && JSON.stringify(await mine('ann@pivotscl.com')) === JSON.stringify(list))
  ok('filters: signed-in people only, from this site only', (await get(null, 'filters=1')).status === 401 && (await post(null, { kind: 'filters', filters: list })).status === 401 && (await post('ann@pivotscl.com', { kind: 'filters', filters: list }, 'https://evil.example')).status === 403)
}

console.log(`${pass} pass, ${fail} fail`)
process.exit(fail ? 1 : 0)
