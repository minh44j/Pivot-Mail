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
    // Without a fallback option the service answers 404 when a site has no icon, instead of a generic globe.
    const res = await fetch(`https://t3.gstatic.com/faviconV2?client=SOCIAL&type=FAVICON&size=128&url=${encodeURIComponent(`https://${d}`)}`, {
      headers: { accept: 'image/png,image/*;q=0.8' },
      redirect: 'error',
      signal: AbortSignal.timeout(4000),
    })
    const type = res.headers.get('content-type') ?? ''
    if (res.status === 404) {
      await res.body?.cancel().catch(() => undefined)
      await diagnose(d, res.status, type, -1)
      return plain(404, MISS)
    }
    if (!res.ok) throw new Error(`provider answered ${res.status}`)
    if (!KINDS.test(type.split(';')[0]?.trim() ?? '')) {
      await diagnose(d, res.status, type, -1)
      return plain(404, MISS)
    }
    const bytes = await res.arrayBuffer()
    if (bytes.byteLength === 0 || bytes.byteLength > MAX_BYTES) {
      await diagnose(d, res.status, type, bytes.byteLength)
      return plain(404, MISS)
    }
    return new Response(bytes, { status: 200, headers: { 'content-type': type.split(';')[0]!.trim(), 'cache-control': HIT, 'x-content-type-options': 'nosniff', 'content-security-policy': "default-src 'none'" } })
  } catch (e) {
    // A busy or unreachable provider is not "no logo": nothing is remembered, the next mail asks again.
    logFail('logo', e)
    return plain(502, 'no-store')
  }
}

/**
 * A lookup that found no logo is written to the server log with exactly what the provider answered (status, type, size), plus what
 * two other request forms would have answered. A sender whose logo is missing for no good reason (2026-12-02: every logo was
 * missing on the live site, and the sandbox cannot reach the provider to see why) can then be explained from the log instead of
 * guessed. Only the company's web name and numbers are logged; nothing of the person or the mail.
 */
async function diagnose(d: string, status: number, type: string, size: number): Promise<void> {
  const probe = async (label: string, url: string): Promise<string> => {
    try {
      const r = await fetch(url, { redirect: 'manual', signal: AbortSignal.timeout(3000) })
      await r.body?.cancel().catch(() => undefined)
      const where = r.headers.get('location')
      return `${label}=${r.status} ${(r.headers.get('content-type') ?? '').split(';')[0]}${where ? ` -> ${new URL(where, url).host}` : ''}`
    } catch (e) {
      return `${label}=${e instanceof Error ? e.name : 'failed'}`
    }
  }
  const other = await Promise.all([
    probe('http+fallback', `https://t3.gstatic.com/faviconV2?client=SOCIAL&type=FAVICON&fallback_opts=TYPE,SIZE,URL&size=128&url=${encodeURIComponent(`http://${d}`)}`),
    probe('s2', `https://www.google.com/s2/favicons?domain=${encodeURIComponent(d)}&sz=128`),
  ])
  console.warn(`[pivot-mail] logo miss: ${d} faviconV2=${status} ${type.split(';')[0] ?? ''}${size >= 0 ? ` ${size}b` : ''}; ${other.join('; ')}`)
}
