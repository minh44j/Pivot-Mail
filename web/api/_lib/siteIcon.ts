import { lookup } from 'node:dns/promises'

/**
 * A sharper logo from the company's own website (Minhaj 2026-12-03, "2."): the icon Google keeps is often tiny (16-32 pixels) and
 * blurry once stretched into a circle, while most company sites also publish a big "home screen" icon (apple-touch-icon, 180 px).
 *
 * This is the only place Pivot's server talks to a company's website, so it is strict:
 * - only the sender's own company name (already checked as an ordinary domain by the caller) is used to start; nothing about a person;
 * - https only, host names only (never an address of numbers, never a port), and the name must resolve to PUBLIC addresses
 *   (not this machine, not a private or link-local range);
 * - every redirect is followed by hand, at most three, each checked again the same way;
 * - the page read is capped (150 KB, 3 s), the picture is capped (150 KB), and only PNG / JPEG / WebP pictures are passed on (never SVG);
 * - no cookie, no referrer, no sign-in travels with any request.
 */
const HOST = /^(?=.{4,253}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,24}$/
export const ICON_KINDS = /^image\/(png|jpeg|webp)$/i
const PAGE_MAX = 150 * 1024
const ICON_MAX = 150 * 1024

export interface Deps {
  fetch: typeof fetch
  lookup: (host: string) => Promise<string[]>
}
export let realDeps: Deps = {
  fetch: (...a) => fetch(...a),
  lookup: async (host) => (await lookup(host, { all: true })).map((x) => x.address),
}

/** True for an address that anyone on the internet may be reached at (not private, loopback, link-local, shared or reserved). */
export function isPublicIp(ip: string): boolean {
  const v4 = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(ip)
  if (v4) {
    const [a, b] = [Number(v4[1]), Number(v4[2])]
    if ([a, b, Number(v4[3]), Number(v4[4])].some((n) => n > 255)) return false
    if (a === 0 || a === 10 || a === 127 || a >= 224) return false
    if (a === 100 && b >= 64 && b <= 127) return false
    if (a === 169 && b === 254) return false
    if (a === 172 && b >= 16 && b <= 31) return false
    if (a === 192 && (b === 168 || (b === 0 && Number(v4[3]) === 0))) return false
    if (a === 198 && (b === 18 || b === 19)) return false
    return true
  }
  const s = ip.toLowerCase()
  if (!s.includes(':')) return false
  const mapped = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/.exec(s)
  if (mapped) return isPublicIp(mapped[1] as string)
  if (s === '::' || s === '::1') return false
  if (/^f[cd]/.test(s) || /^fe[89ab]/.test(s) || /^ff/.test(s)) return false
  if (s.startsWith('2001:db8')) return false
  return true
}

/** A web address this server may fetch: https, a plain host name, no port or sign-in, and a name that resolves only to public addresses. */
async function allowed(raw: string, deps: Deps): Promise<URL | null> {
  let u: URL
  try {
    u = new URL(raw)
  } catch {
    return null
  }
  if (u.protocol !== 'https:' || u.port !== '' || u.username || u.password) return null
  const host = u.hostname.toLowerCase()
  if (!HOST.test(host)) return null
  try {
    const ips = await deps.lookup(host)
    if (ips.length === 0 || !ips.every(isPublicIp)) return null
  } catch {
    return null
  }
  return u
}

/** GET with redirects followed by hand (3 at most), every hop checked again. Null on anything unexpected. */
async function getChecked(raw: string, accept: string, deps: Deps, signal: AbortSignal): Promise<Response | null> {
  let url: string = raw
  for (let hop = 0; hop < 4; hop++) {
    const u = await allowed(url, deps)
    if (!u) return null
    const res = await deps.fetch(u.toString(), { method: 'GET', redirect: 'manual', headers: { accept, 'user-agent': 'PivotMailLogo/1' }, signal })
    if (res.status >= 300 && res.status < 400) {
      const loc = res.headers.get('location')
      await res.body?.cancel().catch(() => undefined)
      if (!loc) return null
      try {
        url = new URL(loc, u).toString()
      } catch {
        return null
      }
      continue
    }
    return res.ok ? res : null
  }
  return null
}

async function readCapped(res: Response, max: number): Promise<Uint8Array | null> {
  const declared = Number(res.headers.get('content-length') ?? '0')
  if (declared > max) {
    await res.body?.cancel().catch(() => undefined)
    return null
  }
  const reader = res.body?.getReader()
  if (!reader) return null
  const chunks: Uint8Array[] = []
  let total = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    total += value.byteLength
    if (total > max) {
      await reader.cancel().catch(() => undefined)
      return null
    }
    chunks.push(value)
  }
  const out = new Uint8Array(total)
  let at = 0
  for (const c of chunks) {
    out.set(c, at)
    at += c.byteLength
  }
  return out
}

/** Width of a PNG from its header (null when it is not one, or too short to say). */
export function pngWidth(b: Uint8Array): number | null {
  if (b.length < 24) return null
  const sig = [137, 80, 78, 71, 13, 10, 26, 10]
  for (let i = 0; i < 8; i++) if (b[i] !== sig[i]) return null
  return ((b[16] as number) << 24) | ((b[17] as number) << 16) | ((b[18] as number) << 8) | (b[19] as number)
}

export interface Candidate {
  href: string
  size: number
}

/** The home-screen / large icons a page names, biggest first. `base` resolves relative addresses. */
export function pickIcons(html: string, base: string): Candidate[] {
  const out: Candidate[] = []
  for (const m of html.matchAll(/<link\b[^>]*>/gi)) {
    const tag = m[0]
    const rel = /\brel\s*=\s*["']([^"']*)["']/i.exec(tag)?.[1]?.toLowerCase() ?? ''
    const href = /\bhref\s*=\s*["']([^"']+)["']/i.exec(tag)?.[1]
    if (!href) continue
    const apple = /apple-touch-icon/.test(rel)
    const icon = /(^|\s)icon(\s|$)/.test(rel)
    if (!apple && !icon) continue
    const sizes = /\bsizes\s*=\s*["']([^"']+)["']/i.exec(tag)?.[1] ?? ''
    const px = Math.max(0, ...[...sizes.matchAll(/(\d+)x\d+/gi)].map((x) => Number(x[1])))
    if (/\.svg(\?|#|$)/i.test(href)) continue
    const size = px || (apple ? 180 : 0)
    if (size < 96) continue
    try {
      out.push({ href: new URL(href.replace(/&amp;/g, '&'), base).toString(), size })
    } catch {
      /* an address that does not make sense is skipped */
    }
  }
  return out.sort((a, b) => b.size - a.size).slice(0, 3)
}

/**
 * The sharpest icon the company's own website offers, or null. At most 4 requests (page, up to 3 pictures), all inside `ms` milliseconds.
 * A picture counts only when it is a PNG / JPEG / WebP, under the size cap, and (for PNG) at least 96 pixels wide.
 */
/** For tests only: the network and name lookup are replaced by fakes. */
export function setSiteDeps(d: Deps | null): void {
  realDeps = d ?? liveDeps
}
const liveDeps: Deps = realDeps

export async function siteIcon(domain: string, deps: Deps = realDeps, ms = 3500): Promise<{ bytes: Uint8Array; type: string } | null> {
  // Whatever a site does (even ignoring the abort), the answer is "none" once the time is up.
  let timer: ReturnType<typeof setTimeout> | undefined
  const late = new Promise<null>((resolve) => {
    timer = setTimeout(() => resolve(null), ms)
  })
  try {
    return await Promise.race([findIcon(domain, deps, ms), late])
  } finally {
    clearTimeout(timer)
  }
}

async function findIcon(domain: string, deps: Deps, ms: number): Promise<{ bytes: Uint8Array; type: string } | null> {
  const signal = AbortSignal.timeout(ms)
  try {
    for (const host of [domain, `www.${domain}`]) {
      const page = await getChecked(`https://${host}/`, 'text/html', deps, signal)
      if (!page) continue
      if (!/text\/html|application\/xhtml/i.test(page.headers.get('content-type') ?? '')) {
        await page.body?.cancel().catch(() => undefined)
        continue
      }
      const body = await readCapped(page, PAGE_MAX)
      if (!body) continue
      const html = new TextDecoder('utf-8').decode(body)
      const base = page.url && page.url.startsWith('https:') ? page.url : `https://${host}/`
      const found = pickIcons(html, base)
      // Many sites publish the home-screen icon at this fixed place without naming it in the page.
      if (found.length === 0) found.push({ href: new URL('/apple-touch-icon.png', base).toString(), size: 180 })
      for (const c of found) {
        const res = await getChecked(c.href, 'image/png,image/jpeg,image/webp;q=0.9', deps, signal)
        if (!res) continue
        const type = (res.headers.get('content-type') ?? '').split(';')[0]?.trim().toLowerCase() ?? ''
        if (!ICON_KINDS.test(type)) {
          await res.body?.cancel().catch(() => undefined)
          continue
        }
        const bytes = await readCapped(res, ICON_MAX)
        if (!bytes || bytes.byteLength < 200) continue
        const w = type === 'image/png' ? pngWidth(bytes) : null
        if (type === 'image/png' && (w === null || w < 96)) continue
        return { bytes, type }
      }
    }
  } catch {
    /* a slow or unreachable site is simply "no sharper icon" */
  }
  return null
}
