// A sharper logo from the company's own website (Minhaj 2026-12-03): what is fetched, and what is never fetched.
import { isPublicIp, pickIcons, pngWidth, siteIcon, setSiteDeps } from '../api/_lib/siteIcon.js'
import { GET as logo } from '../api/logo.js'
import { signToken } from '../api/_lib/crypto.js'

let pass = 0, fail = 0
const ok = (n: string, c: boolean, d?: unknown) => { if (c) pass++; else { fail++; if (d !== undefined) console.log('   ', JSON.stringify(d)) } console.log((c ? 'PASS ' : 'FAIL ') + n) }

// A PNG header of the given width, padded to a plausible size.
const png = (w: number, pad = 400): Uint8Array => {
  const b = new Uint8Array(24 + pad)
  b.set([137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 13, 73, 72, 68, 82], 0)
  b.set([(w >>> 24) & 255, (w >>> 16) & 255, (w >>> 8) & 255, w & 255], 16)
  return b
}
ok('pngWidth reads the width, and nothing else', pngWidth(png(180)) === 180 && pngWidth(new Uint8Array([1, 2, 3])) === null && pngWidth(new Uint8Array(40)) === null)

// ---- which addresses may be fetched
const pub = ['8.8.8.8', '1.1.1.1', '93.184.216.34', '2606:4700:4700::1111']
const priv = ['127.0.0.1', '10.1.2.3', '172.16.0.1', '172.31.255.255', '192.168.1.1', '169.254.169.254', '0.0.0.0', '100.64.0.1', '224.0.0.1', '::1', '::', 'fe80::1', 'fd00::1', '::ffff:10.0.0.1', '::ffff:127.0.0.1', '2001:db8::1', 'not-an-ip', '999.1.1.1']
ok('public addresses pass', pub.every(isPublicIp), pub.filter((x) => !isPublicIp(x)))
ok('private, loopback, link-local, shared, reserved and junk addresses are refused', priv.every((x) => !isPublicIp(x)), priv.filter(isPublicIp))
ok('172.15 and 172.32 are public (the private block is 172.16-31)', isPublicIp('172.15.0.1') && isPublicIp('172.32.0.1'))

// ---- reading a page
const base = 'https://www.acme.example/'
const html = `<html><head>
<link rel="icon" href="/favicon.ico" sizes="32x32">
<link rel="icon" type="image/svg+xml" href="/logo.svg">
<link rel="apple-touch-icon" href="/touch-57.png" sizes="57x57">
<link rel="apple-touch-icon" href="/touch-180.png" sizes="180x180">
<link rel="apple-touch-icon-precomposed" href="https://cdn.acme.example/big.png?v=2&amp;x=1">
<link rel="shortcut icon" href="/s.png" sizes="192x192">
</head></html>`
const picks = pickIcons(html, base)
ok('big icons are picked, biggest first, relative addresses resolved, at most three', picks.length === 3 && picks[0]!.size === 192 && picks[1]!.size === 180 && picks[2]!.size === 180 && picks[0]!.href === 'https://www.acme.example/s.png', picks)
ok('small icons, svg and icons with no size are skipped; entities in the address are decoded', !picks.some((p) => /favicon|57|svg/.test(p.href)) && picks.some((p) => p.href === 'https://cdn.acme.example/big.png?v=2&x=1'), picks)
ok('an apple-touch-icon with no sizes counts as 180', pickIcons('<link rel="apple-touch-icon" href="/a.png">', base)[0]?.size === 180)
ok('a page with no icon links gives nothing', pickIcons('<html><body>hi</body></html>', base).length === 0)

// ---- the fetch itself, with a fake network
type Route = (url: URL) => Response | Promise<Response>
const requested: string[] = []
const fake = (route: Route, ips: Record<string, string[]> = {}) => setSiteDeps({
  fetch: async (input) => { const u = new URL(String(input)); requested.push(u.toString()); return route(u) },
  lookup: async (host) => { const a = ips[host] ?? ['93.184.216.34']; if (a.length === 0) throw new Error('no such name'); return a },
})
const page = (body: string) => new Response(body, { status: 200, headers: { 'content-type': 'text/html; charset=utf-8' } })
const img = (b: Uint8Array, type = 'image/png') => new Response(b as BodyInit, { status: 200, headers: { 'content-type': type } })
const good = (u: URL) => (u.pathname === '/' ? page('<link rel="apple-touch-icon" href="/touch.png" sizes="180x180">') : u.pathname === '/touch.png' ? img(png(180)) : new Response('', { status: 404 }))

fake(good)
let got = await siteIcon('acme.example')
ok('a company with a 180 px home-screen icon: that icon comes back', got !== null && got.type === 'image/png' && pngWidth(got.bytes) === 180)

requested.length = 0
fake((u) => (u.pathname === '/' ? page('<link rel="apple-touch-icon" href="/t.png" sizes="180x180">') : img(png(64))))
ok('a PNG under 96 px is not good enough', (await siteIcon('small.example')) === null)

fake((u) => (u.pathname === '/' ? page('<link rel="apple-touch-icon" href="/t.svg">') : img(new TextEncoder().encode('<svg onload="x()"/>'.padEnd(400, ' ')), 'image/svg+xml')))
ok('SVG is never passed on', (await siteIcon('svg.example')) === null)

fake((u) => (u.pathname === '/' ? page('<link rel="apple-touch-icon" href="/t.png">') : img(new Uint8Array(200 * 1024))))
ok('an oversized picture is dropped', (await siteIcon('huge.example')) === null)

fake(good, { 'acme.example': ['10.0.0.5'], 'www.acme.example': ['169.254.169.254'] })
requested.length = 0
ok('a name that points at a private address is never fetched', (await siteIcon('acme.example')) === null && requested.length === 0, requested)

fake(good, { 'acme.example': ['93.184.216.34', '127.0.0.1'] , 'www.acme.example': ['127.0.0.1']})
requested.length = 0
ok('one private address among public ones is enough to refuse', (await siteIcon('acme.example')) === null && requested.length === 0, requested)

requested.length = 0
fake((u) => (u.pathname === '/' ? new Response(null, { status: 302, headers: { location: 'http://acme.example/plain' } }) : good(u)))
ok('a redirect to plain http is refused', (await siteIcon('acme.example')) === null && !requested.some((r) => r.startsWith('http://')), requested)

requested.length = 0
fake((u) => (u.hostname === 'acme.example' && u.pathname === '/' ? new Response(null, { status: 301, headers: { location: 'https://internal.acme.example/' } }) : good(u)), { 'internal.acme.example': ['192.168.0.9'] })
await siteIcon('acme.example')
ok('a redirect to a private address is refused: that address is never fetched', !requested.some((r) => r.includes('internal.acme.example') && !r.endsWith('/') ) && requested.filter((r) => r.includes('internal.acme.example')).length === 0, requested)

requested.length = 0
fake((u) => (u.pathname === '/' ? new Response(null, { status: 302, headers: { location: 'https://acme.example:8443/x' } }) : good(u)))
ok('a port, an address of numbers or a sign-in in an address is refused', (await siteIcon('acme.example')) === null && !requested.some((r) => r.includes(':8443')), requested)

requested.length = 0
let hops = 0
fake((u) => { hops++; return new Response(null, { status: 302, headers: { location: `https://acme.example/${hops}` } }) })
await siteIcon('loop.example')
ok('a redirect loop stops after a few hops', requested.length <= 10, requested.length)

requested.length = 0
fake((u) => (u.pathname === '/' ? page('<html>no icons here</html>') : u.pathname === '/apple-touch-icon.png' ? img(png(180)) : new Response('', { status: 404 })))
got = await siteIcon('fixed.example')
ok('no icon named in the page: the usual fixed place is tried', got !== null && requested.some((r) => r.endsWith('/apple-touch-icon.png')))

fake(() => new Promise<Response>(() => undefined))
const t0 = Date.now(); got = await siteIcon('slow.example', undefined, 200)
ok('a site that never answers gives up on time', got === null && Date.now() - t0 < 1500, Date.now() - t0)

// ---- the logo route: the company's own icon wins; Google's is used when there is none
process.env.SESSION_SECRET = 's'.repeat(40)
const authed = { cookie: `__Host-pm_session=${encodeURIComponent(signToken({ typ: 'session', email: 'ann@pivotscl.com', name: 'Ann', company: 'scl' }, 's'.repeat(40), 3600))}` }
const googleBytes = png(128, 2000) // a stretched 128 px copy: bigger in bytes, smaller in truth
globalThis.fetch = (async () => new Response(googleBytes as BodyInit, { status: 200, headers: { 'content-type': 'image/png' } })) as typeof fetch
const ask = (d: string) => logo(new Request(`https://mail.pivotscl.com/api/logo?d=${d}`, { headers: authed }))
fake(good)
let r = await ask('acme.example'); let bytes = new Uint8Array(await r.arrayBuffer())
ok('the route serves the company\'s own 180 px icon', r.status === 200 && pngWidth(bytes) === 180 && /max-age=604800/.test(r.headers.get('cache-control') ?? ''))
ok('...never sniffed or scripted', r.headers.get('x-content-type-options') === 'nosniff' && /default-src 'none'/.test(r.headers.get('content-security-policy') ?? ''))
fake(() => new Response('', { status: 404 }))
r = await ask('plain.example'); bytes = new Uint8Array(await r.arrayBuffer())
ok('a company with no big icon keeps Google\'s, as before', r.status === 200 && bytes.length === googleBytes.length)
globalThis.fetch = (async () => { throw new Error('down') }) as typeof fetch
fake(good)
const origErr = console.error; console.error = () => {}
r = await ask('acme.example')
ok('Google down but the company has its own icon: the icon is still served', r.status === 200)
fake(() => new Response('', { status: 404 }))
r = await ask('nothing.example')
console.error = origErr
ok('both unavailable: 502, nothing remembered', r.status === 502 && r.headers.get('cache-control') === 'no-store')

setSiteDeps(null)
console.log(`${pass} pass, ${fail} fail`)
process.exit(fail ? 1 : 0)
