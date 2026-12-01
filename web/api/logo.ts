import { hostOf, logFail } from './_lib/http.js'
import { sessionOf } from './_lib/session.js'

/**
 * GET /api/logo?d=flynas.com — the company logo shown as a sender's avatar (Minhaj 2026-12-02, as in Spark).
 *
 * The page asks Pivot's own server instead of an icon service, so a person's computer never contacts a third party, and the
 * answer is cached for a month for everyone (a company's logo is public and the same for all). What leaves the building is the
 * company's web name, nothing else: no address, name, subject or cookie. It goes to Google's favicon service, which Pivot's
 * mail already lives with (Google Workspace), so no new company sees it.
 *
 * Only a signed-in person may ask (this is not an open lookup), the name must be an ordinary domain, the one address fetched is
 * fixed here, and only a small plain picture is passed on (never SVG, which can carry script).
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
    // The form that works (found from the live server's log, 2026-12-02: the same request with "https://" and without the fallback
    // option got "no icon" for every company, google.com included). It answers 404 when a site really has no icon, never a globe.
    const res = await fetch(`https://t3.gstatic.com/faviconV2?client=SOCIAL&type=FAVICON&fallback_opts=TYPE,SIZE,URL&size=128&url=${encodeURIComponent(`http://${d}`)}`, {
      headers: { accept: 'image/png,image/*;q=0.8' },
      redirect: 'error',
      signal: AbortSignal.timeout(4000),
    })
    const type = res.headers.get('content-type') ?? ''
    if (res.status === 404) {
      await res.body?.cancel().catch(() => undefined)
      return plain(404, MISS)
    }
    if (!res.ok) throw new Error(`provider answered ${res.status}`)
    if (!KINDS.test(type.split(';')[0]?.trim() ?? '')) {
      oddAnswer(d, res.status, type, -1)
      return plain(404, MISS)
    }
    const bytes = await res.arrayBuffer()
    if (bytes.byteLength === 0 || bytes.byteLength > MAX_BYTES) {
      oddAnswer(d, res.status, type, bytes.byteLength)
      return plain(404, MISS)
    }
    return new Response(bytes, { status: 200, headers: { 'content-type': type.split(';')[0]!.trim(), 'cache-control': HIT, 'x-content-type-options': 'nosniff', 'content-security-policy': "default-src 'none'" } })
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
