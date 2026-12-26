/*
 * Pivot Mail keeps its own program files (never mail, never anything from /api) so it starts fast on a slow connection and opens
 * with no connection at all (Minhaj 2026-12-03).
 *
 * - The page: the network first, always. If it has not answered in a third of a second (or is down) the stored copy is used, so a
 *   deploy reaches people at once when the connection is good, and nobody waits for a slow one (2 s until 2026-12-26). The app itself
 *   notices a newer version and offers it (update.ts).
 * - Files under /assets/ have a hash in their name, so a stored one is the right one: they are used from the store.
 * - Never touched: anything under /api/, other websites, the sign-in helper pages (/desktop-*), this file, and any request that asks
 *   for the network on purpose (the app's own "which version is online?" check, a hard reload).
 * To remove it for everyone: publish a sw.js that unregisters itself (this file is never kept by the browser: see vercel.json).
 */
const PAGE = 'pm-shell-v1'
const FILES = 'pm-files-v1'
const MAX_FILES = 90
const WAIT_MS = 350

self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (event) =>
  event.waitUntil(
    (async () => {
      for (const k of await caches.keys()) if (k !== PAGE && k !== FILES && k !== 'pm-translate-v1') await caches.delete(k)
      await self.clients.claim()
      // Keep the page right away, so the very next start already has it (not only the one after).
      try {
        const res = await fetch('/', { cache: 'no-cache', credentials: 'same-origin' })
        if (res.ok && (res.headers.get('content-type') || '').includes('text/html')) await store(await caches.open(PAGE), res)
      } catch {
        /* offline while installing: it is kept at the next start */
      }
    })(),
  ),
)

self.addEventListener('fetch', (event) => {
  const req = event.request
  if (req.method !== 'GET' || req.headers.has('range')) return
  const url = new URL(req.url)
  if (url.origin !== self.location.origin) return
  const p = url.pathname
  if (p.startsWith('/api/') || p === '/sw.js' || p.startsWith('/desktop-')) return
  if (req.cache === 'no-store' || req.cache === 'reload') return // asked for the network on purpose
  if (req.mode === 'navigate') {
    if (p === '/' || p === '/index.html') event.respondWith(page(event, req))
    return
  }
  if (p.startsWith('/assets/')) event.respondWith(file(event, req, true))
  else if (/\.(?:png|ico|webmanifest|css|woff2?)$/.test(p) || p === '/theme.js') event.respondWith(file(event, req, false))
})

async function page(event, req) {
  const cache = await caches.open(PAGE)
  const net = fetch(req).then((res) => {
    if (res.status >= 500) throw new Error('server')
    if (res.ok && (res.headers.get('content-type') || '').includes('text/html')) event.waitUntil(store(cache, res.clone()))
    return res
  })
  const stored = await cache.match('/index.html')
  if (!stored) return net // nothing kept yet: just the network
  const first = await Promise.race([net.catch(() => null), new Promise((r) => setTimeout(() => r(null), WAIT_MS))])
  if (first) return first
  event.waitUntil(net.catch(() => undefined)) // late or failed: the stored page now, and the store is still refreshed
  return stored
}

/*
 * Alerts for new mail (Minhaj 2026-12-23), sent by our server while Pivot Mail is closed (api/background.ts). iPhones insist that
 * every alert that arrives is shown, so each one is.
 */
self.addEventListener('push', (event) => {
  let a = {}
  try {
    a = event.data ? event.data.json() : {}
  } catch {
    /* unreadable: the plain words below */
  }
  event.waitUntil(
    self.registration.showNotification(a.title || 'New mail', {
      body: a.body || '',
      tag: a.tag || 'mail',
      icon: '/icon-192.png?v=4',
      badge: '/badge-96.png',
      data: { url: a.url || '/' },
    }),
  )
})
self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const url = new URL((event.notification.data && event.notification.data.url) || '/', self.location.origin)
  if (url.origin !== self.location.origin) return
  event.waitUntil(
    (async () => {
      const open = (await self.clients.matchAll({ type: 'window', includeUncontrolled: true })).filter((c) => new URL(c.url).pathname === '/')
      const c = open.find((x) => x.visibilityState === 'visible') || open[0]
      if (!c) return self.clients.openWindow(url.href)
      c.postMessage({ pivot: 'open', open: url.searchParams.get('open') || '', thread: url.searchParams.get('t') || '' })
      return c.focus()
    })(),
  )
})

/** Keeps the page and, beside it, the files it names, so the stored page always has what it needs. */
async function store(cache, res) {
  const html = await res.clone().text()
  await cache.put('/index.html', res)
  const files = await caches.open(FILES)
  const urls = [...new Set(html.match(/\/assets\/[^"'\s)<>]+/g) || [])]
  await Promise.all(
    urls.map(async (u) => {
      if (await files.match(u, { ignoreVary: true })) return
      try {
        const r = await fetch(u, { credentials: 'same-origin' })
        if (r.ok) await files.put(u, r)
      } catch {
        /* a head start only */
      }
    }),
  )
  await trim(files, urls)
}

async function file(event, req, hashed) {
  const cache = await caches.open(FILES)
  const hit = await cache.match(req, { ignoreVary: true }) // the files carry "Vary: Origin", and a script asks with an Origin the stored copy was fetched without
  if (hit && hashed) return hit
  const net = fetch(req).then((res) => {
    if (res.ok) event.waitUntil(cache.put(req, res.clone()).then(() => trim(cache, [])))
    return res
  })
  if (hit) {
    event.waitUntil(net.catch(() => undefined)) // stored one now, refreshed for next time
    return hit
  }
  try {
    return await net
  } catch (e) {
    const any = await cache.match(req, { ignoreSearch: true, ignoreVary: true })
    if (any) return any
    throw e
  }
}

/** The store never grows without end: the oldest files go first, except those the current page names. */
async function trim(cache, keep) {
  const keys = await cache.keys()
  let extra = keys.length - MAX_FILES
  for (const k of keys) {
    if (extra <= 0) break
    if (keep.includes(new URL(k.url).pathname)) continue
    await cache.delete(k)
    extra--
  }
}
