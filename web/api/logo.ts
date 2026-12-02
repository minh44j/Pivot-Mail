import { hostOf, logFail } from './_lib/http.js'
import { sessionOf } from './_lib/session.js'
import { siteIcon } from './_lib/siteIcon.js'

/**
 * GET /api/logo?d=flynas.com — the company logo shown as a sender's avatar (Minhaj 2026-12-02, as in Spark).
 *
 * The page asks Pivot's own server instead of an icon service, so a person's computer never contacts a third party, and the
 * answer is cached for a month for everyone (a company's logo is public and the same for all). What leaves the building is the
 * company's web name, nothing else: no address, name, subject or cookie. It goes to Google's favicon service, which Pivot's
 * mail already lives with (Google Workspace), so no new company sees it.
 *
 * Only a signed-in person may ask (this is not an open lookup), the name must be an ordinary domain, and only a small plain picture is
 * passed on (never SVG, which can carry script). Google's icon service is asked at one fixed address; the company's own website is
 * asked for a sharper "home screen" icon through the strict, capped fetch in _lib/siteIcon.ts (public hosts, https, no cookie).
 */

const DOMAIN = /^(?=.{4,253}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,24}$/
const MAX_BYTES = 150 * 1024
const KINDS = /^image\/(png|jpeg|gif|webp|x-icon|vnd\.microsoft\.icon)$/i

const HIT = 'public, max-age=604800, s-maxage=2592000, stale-while-revalidate=86400'
// A "no logo" is kept a day on the server's cache but only an hour in the app, so a fix reaches people quickly.
const MISS = 'public, max-age=3600, s-maxage=86400'

const plain = (status: number, cache: string): Response => new Response(null, { status, headers: { 'cache-control': cache, 'x-content-type-options': 'nosniff' } })

export async function GET(req: Request): Promise<Response> {
  if (!hostOf(req)) return plain(404, 'no-store')
  if (!sessionOf(req)) return plain(401, 'no-store')
  const d = (new URL(req.url).searchParams.get('d') ?? '').trim().toLowerCase()
  if (!DOMAIN.test(d)) return plain(400, 'no-store')
  try {
    // Asked at the same time: the company's own big icon (if its site has one) and Google's copy of the small site icon (always there).
    // The company's own wins: Google hands over a small icon stretched to 128 px, which is why some logos were blurry
    // (Minhaj 2026-12-03). If the company has none, or is slow, Google's is used exactly as before.
    const [g, o] = await Promise.allSettled([fromGoogle(d), siteIcon(d)])
    const own = o.status === 'fulfilled' ? o.value : null
    if (own) return new Response(own.bytes as BodyInit, { status: 200, headers: { 'content-type': own.type, 'cache-control': HIT, 'x-content-type-options': 'nosniff', 'content-security-policy': "default-src 'none'" } })
    if (g.status === 'rejected') throw g.reason
    const google = g.value
    if (google.kind !== 'ok') return plain(404, MISS)
    return new Response(google.bytes as BodyInit, { status: 200, headers: { 'content-type': google.type, 'cache-control': HIT, 'x-content-type-options': 'nosniff', 'content-security-policy': "default-src 'none'" } })
  } catch (e) {
    // A busy or unreachable provider is not "no logo": nothing is remembered, the next mail asks again.
    logFail('logo', e)
    return plain(502, 'no-store')
  }
}

/** An answer that is neither a picture nor a plain "no icon" (a web page, an empty or huge file) is logged: numbers only, no person. */
function oddAnswer(d: string, status: number, type: string, size: number): void {
  console.warn(`[pivot-mail] logo skipped: ${d} status=${status} type=${type.split(';')[0] ?? ''}${size >= 0 ? ` ${size}b` : ''}`)
}

type FromGoogle = { kind: 'ok'; bytes: Uint8Array; type: string } | { kind: 'none' } | { kind: 'odd' }

/** Google's favicon service: the one fixed address. It answers 404 when a site really has no icon, never a globe. */
async function fromGoogle(d: string): Promise<FromGoogle> {
  // The form that works (found from the live server's log, 2026-12-02: the same request with "https://" and without the fallback
  // option got "no icon" for every company, google.com included).
  const res = await fetch(`https://t3.gstatic.com/faviconV2?client=SOCIAL&type=FAVICON&fallback_opts=TYPE,SIZE,URL&size=128&url=${encodeURIComponent(`http://${d}`)}`, {
    headers: { accept: 'image/png,image/*;q=0.8' },
    redirect: 'error',
    signal: AbortSignal.timeout(4000),
  })
  const type = res.headers.get('content-type') ?? ''
  if (res.status === 404) {
    await res.body?.cancel().catch(() => undefined)
    return { kind: 'none' }
  }
  if (!res.ok) throw new Error(`provider answered ${res.status}`)
  if (!KINDS.test(type.split(';')[0]?.trim() ?? '')) {
    oddAnswer(d, res.status, type, -1)
    return { kind: 'odd' }
  }
  const bytes = new Uint8Array(await res.arrayBuffer())
  if (bytes.byteLength === 0 || bytes.byteLength > MAX_BYTES) {
    oddAnswer(d, res.status, type, bytes.byteLength)
    return { kind: 'odd' }
  }
  return { kind: 'ok', bytes, type: type.split(';')[0]!.trim() }
}
