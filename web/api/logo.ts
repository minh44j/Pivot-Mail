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
const MISS = 'public, max-age=86400, s-maxage=86400'

const plain = (status: number, cache: string): Response => new Response(null, { status, headers: { 'cache-control': cache, 'x-content-type-options': 'nosniff' } })

export async function GET(req: Request): Promise<Response> {
  if (!hostOf(req)) return plain(404, 'no-store')
  if (!sessionOf(req)) return plain(401, 'no-store')
  const d = (new URL(req.url).searchParams.get('d') ?? '').trim().toLowerCase()
  if (!DOMAIN.test(d)) return plain(400, 'no-store')
  try {
    // Without a fallback option the service answers 404 when a site has no icon, instead of a generic globe.
    const res = await fetch(`https://t3.gstatic.com/faviconV2?client=SOCIAL&type=FAVICON&size=128&url=${encodeURIComponent(`https://${d}`)}`, {
      headers: { accept: 'image/png,image/*;q=0.8' },
      redirect: 'error',
      signal: AbortSignal.timeout(4000),
    })
    if (res.status === 404) return plain(404, MISS)
    if (!res.ok) throw new Error(`provider answered ${res.status}`)
    const type = res.headers.get('content-type') ?? ''
    if (!KINDS.test(type.split(';')[0]?.trim() ?? '')) return plain(404, MISS)
    const bytes = await res.arrayBuffer()
    if (bytes.byteLength === 0 || bytes.byteLength > MAX_BYTES) return plain(404, MISS)
    return new Response(bytes, { status: 200, headers: { 'content-type': type.split(';')[0]!.trim(), 'cache-control': HIT, 'x-content-type-options': 'nosniff', 'content-security-policy': "default-src 'none'" } })
  } catch (e) {
    // A busy or unreachable provider is not "no logo": nothing is remembered, the next mail asks again.
    logFail('logo', e)
    return plain(502, 'no-store')
  }
}
