// Sender logos (Minhaj 2026-12-02): which address gets a logo, and what the server will and will not fetch.
import { GET as logo } from '../api/logo.js'
import { signToken } from '../api/_lib/crypto.js'
import { setSiteDeps } from '../api/_lib/siteIcon.js'
import { logoDomain, registrableDomain, setOwnDomains } from '../src/logo.js'

let pass = 0, fail = 0
const ok = (n: string, c: boolean, d?: unknown) => { if (c) pass++; else { fail++; if (d !== undefined) console.log('   ', JSON.stringify(d)) } console.log((c ? 'PASS ' : 'FAIL ') + n) }

// ---- 1. the company name is worked out on this computer, from the address
ok('support.flynas.com → flynas.com', registrableDomain('support.flynas.com') === 'flynas.com')
ok('a country ending keeps one more word: x.oceanhope.com.cn → oceanhope.com.cn', registrableDomain('x.oceanhope.com.cn') === 'oceanhope.com.cn')
ok('…also .co.uk and .com.sa', registrableDomain('mail.bbc.co.uk') === 'bbc.co.uk' && registrableDomain('a.b.alhind.com.sa') === 'alhind.com.sa')
ok('a plain name stays as it is', registrableDomain('alhindsanchar.com') === 'alhindsanchar.com')
ok('an address of numbers, a single word, or junk gets nothing', registrableDomain('10.0.0.1') === null && registrableDomain('localhost') === null && registrableDomain('a b.com') === null && registrableDomain('x..com') === null && registrableDomain('') === null)
ok('flynas mail gets flynas.com', logoDomain('noreply@flynas.com') === 'flynas.com')
ok('a system sender on a subdomain gets the company: noreply@tm.openai.com → openai.com', logoDomain('noreply@tm.openai.com') === 'openai.com')
ok('free mail keeps initials (people, not companies)', ['a@gmail.com', 'a@outlook.com', 'a@hotmail.co.uk', 'a@yahoo.fr', 'a@icloud.com', 'a@proton.me', 'a@gmx.de'].every((e) => logoDomain(e) === null))
ok('Pivot\'s own colleagues keep initials', logoDomain('minhaj@pivottmc.com') === null && logoDomain('ops@pivotscl.com') === null)
setOwnDomains(['you@team.acme-own.example'])
ok('and so does any domain of a connected mailbox', logoDomain('sara@acme-own.example') === null && logoDomain('sara@acme-other.example') === 'acme-other.example')
ok('no address, no logo', logoDomain('') === null && logoDomain('nobody') === null && logoDomain('@x.com') === null)

// ---- 2. the server
const SECRET = 's'.repeat(40)
process.env.SESSION_SECRET = SECRET
const H = 'https://mail.pivotscl.com'
const authed = { cookie: `__Host-pm_session=${encodeURIComponent(signToken({ typ: 'session', email: 'ann@pivotscl.com', name: 'Ann', company: 'scl' }, SECRET, 3600))}` }
const PNG = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 13])
// The company's own website is out of reach in these checks (siteicon.test.mts covers it): only Google's answer is looked at here.
setSiteDeps({ fetch: async () => new Response('no', { status: 404 }), lookup: async () => { throw new Error('no network in this test') } })
let seen: { url: string; init?: RequestInit }[] = []
let reply: () => Response | Promise<Response> = () => new Response(PNG, { status: 200, headers: { 'content-type': 'image/png' } })
globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => { seen.push({ url: String(input instanceof Request ? input.url : input), init }); return reply() }) as typeof fetch
const ask = (d: string | null, headers: Record<string, string> = authed) => logo(new Request(`${H}/api/logo${d === null ? '' : `?d=${encodeURIComponent(d)}`}`, { headers }))
const origErr = console.error; console.error = () => {}
const origWarn = console.warn; const warned: string[] = []; console.warn = (m: unknown) => void warned.push(String(m))

let r = await ask('flynas.com', {})
ok('nobody signed in: refused, and nothing was looked up', r.status === 401 && seen.length === 0 && r.headers.get('cache-control') === 'no-store')
seen = []
for (const bad of ['', 'localhost', '10.0.0.1', 'a.com/../x', 'a.com:8080', 'user@a.com', 'a b.com', 'a.com\r\nx: y', '-a.com', 'a'.repeat(300) + '.com', 'exa_mple.com']) {
  r = await ask(bad)
  if (r.status !== 400) { ok(`not a domain: ${JSON.stringify(bad).slice(0, 30)}`, false, r.status) }
}
ok('anything that is not an ordinary domain name is refused before any lookup', seen.length === 0)
r = await ask(null)
ok('a missing name is refused', r.status === 400)

r = await ask('FlyNas.com')
const body = new Uint8Array(await r.arrayBuffer())
ok('a logo comes back as a picture, cached for a long time', r.status === 200 && r.headers.get('content-type') === 'image/png' && body.length === PNG.length && /max-age=604800/.test(r.headers.get('cache-control') ?? '') && /s-maxage=2592000/.test(r.headers.get('cache-control') ?? ''))
ok('and is never sniffed or scripted', r.headers.get('x-content-type-options') === 'nosniff' && /default-src 'none'/.test(r.headers.get('content-security-policy') ?? ''))
const u = new URL(seen[0]!.url)
ok('only the one fixed address is asked, in the form that works, with the company name and nothing else', u.host === 't3.gstatic.com' && u.searchParams.get('url') === 'http://flynas.com' && u.searchParams.get('fallback_opts') === 'TYPE,SIZE,URL' && [...u.searchParams.keys()].sort().join() === 'client,fallback_opts,size,type,url')
ok('no cookie, no person, no referrer travels with it; redirects are refused', JSON.stringify(seen[0]!.init?.headers ?? {}).toLowerCase().includes('cookie') === false && (seen[0]!.init as RequestInit).redirect === 'error' && (seen[0]!.init as RequestInit).credentials === undefined)

reply = () => new Response('no', { status: 404 })
r = await ask('no-logo-here.com')
ok('a site with no logo: 404, kept an hour in the app and a day on the server', r.status === 404 && /max-age=3600/.test(r.headers.get('cache-control') ?? '') && /s-maxage=86400/.test(r.headers.get('cache-control') ?? ''))
ok('...and that is normal: nothing is logged, and only one lookup is made', warned.length === 0 && seen.length === 2, { warned, seen: seen.length })
reply = () => new Response('<svg onload="alert(1)"/>', { status: 200, headers: { 'content-type': 'image/svg+xml' } })
r = await ask('svg.example.com')
ok('SVG is never passed on (it can carry script)', r.status === 404)
reply = () => new Response('<html>', { status: 200, headers: { 'content-type': 'text/html' } })
r = await ask('html.example.com')
ok('anything that is not a picture is dropped, and logged with numbers only', r.status === 404 && /logo skipped: html\.example\.com status=200 type=text\/html/.test(warned.at(-1) ?? '') && !/cookie|ann@|session/i.test(warned.join(' ')), warned)
reply = () => new Response(new Uint8Array(200 * 1024), { status: 200, headers: { 'content-type': 'image/png' } })
r = await ask('big.example.com')
ok('an oversized picture is dropped', r.status === 404)
reply = () => new Response(new Uint8Array(0), { status: 200, headers: { 'content-type': 'image/png' } })
r = await ask('empty.example.com')
ok('an empty answer is dropped', r.status === 404)
reply = () => new Response('busy', { status: 503 })
r = await ask('busy.example.com')
ok('a busy provider is not "no logo": 502, nothing remembered', r.status === 502 && r.headers.get('cache-control') === 'no-store')
reply = () => { throw new Error('network down') }
r = await ask('down.example.com')
ok('an unreachable provider is also 502, nothing remembered', r.status === 502 && r.headers.get('cache-control') === 'no-store')

console.error = origErr; console.warn = origWarn
console.log(`${pass} pass, ${fail} fail`)
process.exit(fail ? 1 : 0)
