/*
 * Pivot Mail keeps its own program files (never mail, never anything from /api) so it starts fast on a slow connection and opens
 * with no connection at all (Minhaj 2026-12-03).
 *
 * - The page: the stored copy at once, always, and the network refreshes it for the next start (until 2027-01-02 it waited a third of
 *   a second for the network, with a white screen). The app itself notices a newer version some seconds later: it offers it, or
 *   takes it by itself when it is put away (update.ts).
 * - Files under /assets/ have a hash in their name, so a stored one is the right one: they are used from the store.
 * - Never touched: anything under /api/, other websites, the sign-in helper pages (/desktop-*), this file, and any request that asks
 *   for the network on purpose (the app's own "which version is online?" check, a hard reload).
 * To remove it for everyone: publish a sw.js that unregisters itself (this file is never kept by the browser: see vercel.json).
 */
const PAGE = 'pm-shell-v1'
const FILES = 'pm-files-v1'
const MAX_FILES = 90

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
  event.waitUntil(net.catch(() => undefined))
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

/**
 * Keeps the page and, beside it, the files it names. The files first: a new page is taken only when everything it needs has arrived,
 * else the one before stays, which still opens (2027-01-02: a page whose program was missing is a white screen). Says whether it was taken.
 */
async function store(cache, res) {
  const html = await res.clone().text()
  const files = await caches.open(FILES)
  const urls = [...new Set(html.match(/\/assets\/[^"'\s)<>]+/g) || [])]
  const there = await Promise.all(
    urls.map(async (u) => {
      if (await files.match(u, { ignoreVary: true })) return true
      try {
        const r = await fetch(u, { credentials: 'same-origin' })
        if (r.ok) await files.put(u, r)
        return r.ok
      } catch {
        return false
      }
    }),
  )
  if (there.includes(false)) return false
  await cache.put('/index.html', res)
  await trim(files)
  return true
}

/** Before the app starts anew for a newer version it asks for that version to be kept, or it would start with the old one again. */
self.addEventListener('message', (event) => {
  if (event.data !== 'newest') return
  event.waitUntil(
    (async () => {
      let got = false
      try {
        const res = await fetch('/', { cache: 'no-cache', credentials: 'same-origin' })
        if (res.ok && (res.headers.get('content-type') || '').includes('text/html')) got = await store(await caches.open(PAGE), res)
      } catch {
        /* offline */
      }
      event.ports[0]?.postMessage(got)
    })(),
  )
})

async function file(event, req, hashed) {
  const cache = await caches.open(FILES)
  const hit = await cache.match(req, { ignoreVary: true }) // the files carry "Vary: Origin", and a script asks with an Origin the stored copy was fetched without
  if (hit && hashed) return hit
  const net = fetch(req).then((res) => {
    if (res.ok) event.waitUntil(cache.put(req, res.clone()).then(() => trim(cache)))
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

/** The store never grows without end: the oldest files go first, except those the kept page names. */
async function trim(cache) {
  const keys = await cache.keys()
  if (keys.length <= MAX_FILES) return
  const page = await (await caches.open(PAGE)).match('/index.html')
  const keep = (page && (await page.text()).match(/\/assets\/[^"'\s)<>]+/g)) || []
  let extra = keys.length - MAX_FILES
  for (const k of keys) {
    if (extra <= 0) break
    if (keep.includes(new URL(k.url).pathname)) continue
    await cache.delete(k)
    extra--
  }
}
