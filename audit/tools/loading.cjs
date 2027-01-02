/**
 * Pivot Mail always loads (Minhaj, 2027-01-02: "white screen is not about color, it's not loading"). A small server in front of the built
 * site, which can publish a new version (the old files are then gone, as on Vercel), lose files, or never answer.
 *   NODE_PATH=$(npm root -g) node audit/tools/loading.cjs <url> [only]
 */
const { chromium, devices } = require('playwright'), http = require('http')
const url = process.argv[2], only = process.argv[3]
const { defaultBrowserType: _, ...phone } = devices['iPhone 14']
const wait = (ms) => new Promise((r) => setTimeout(r, ms)), ok = (c, m) => { if (!c) throw new Error(m) }
const serve = async () => {
  const s = { v: 1, hang: null, gone: null, pages: 0 }
  const srv = http.createServer(async (q, r) => {
    const p = new URL(q.url, url).pathname
    if (p.startsWith('/api/')) { const a = p.includes('config') ? { configured: true, company: 'scl', companies: [] } : { user: null }; r.writeHead(200, { 'content-type': 'application/json' }); return r.end(JSON.stringify(a)) }
    if (s.hang?.test(p)) return // never an answer
    if (s.gone?.test(p)) { r.writeHead(404); return r.end() }
    let src = p; const main = /\/assets\/index-.*\.js$/.test(p)
    if (main) { const v = /-v(\d+)\.js$/.exec(p)?.[1] ?? '1'; if (+v !== s.v) { r.writeHead(404); return r.end() } src = p.replace(/-v\d+\.js$/, '.js') }
    const a = await fetch(new URL(src, url)); let body = Buffer.from(await a.arrayBuffer())
    if (p === '/') { s.pages++; if (s.v > 1) body = Buffer.from(body.toString().replace(/(assets\/index-[^"]+)\.js/, `$1-v${s.v}.js`)) }
    r.writeHead(a.status, { 'content-type': a.headers.get('content-type') ?? 'text/plain' }); r.end(body)
  }); await new Promise((f) => srv.listen(0, f))
  return [s, `http://localhost:${srv.address().port}/`, () => { srv.closeAllConnections(); srv.close() }]
}
const up = (p) => p.locator('#root > *').first().waitFor({ state: 'attached', timeout: 15000 })
const version = (p) => p.evaluate(() => /-v(\d+)\.js$/.exec(document.querySelector('script[type=module]').src)?.[1] ?? '1')
const kept = async (p, at) => { await p.goto(at + '#demo'); await up(p); await p.evaluate(() => navigator.serviceWorker.ready); await wait(1500); await p.reload(); await up(p); await wait(1200) }
/** Put away, or taken up again. */
const put = (p, away) => p.evaluate((away) => { Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => (away ? 'hidden' : 'visible') }); Object.defineProperty(document, 'hidden', { configurable: true, get: () => away }); document.dispatchEvent(new Event('visibilitychange')) }, away)
const T = {
  'a phone that is put away is not reloaded there (it would freeze half way, and stay white)': async (p, s, at) => {
    await kept(p, at); s.v = 2; await p.evaluate(() => (window.__same = 1)); await wait(6500); await put(p, true); await wait(1500); ok(await p.evaluate(() => window.__same === 1), 'reloaded while it was put away')
    await put(p, false); await p.getByRole('button', { name: 'Refresh' }).waitFor({ timeout: 6000 })
    await p.getByRole('button', { name: 'Refresh' }).tap(); await wait(2500); await up(p); ok((await version(p)) === '2', 'Refresh brought the old version again')
  },
  'the next start after a new version: it opens, and the one after is the new one': async (p, s, at) => { await kept(p, at); s.v = 2; await p.goto('about:blank'); await p.goto(at + '#demo'); await up(p); await wait(1500); await p.goto('about:blank'); await p.goto(at + '#demo'); await up(p); ok((await version(p)) === '2', 'still the old one') },
  'a new version whose program did not arrive is not taken: the old one still opens': async (p, s, at) => { await kept(p, at); s.v = 2; s.gone = /-v2\.js$/; await p.goto('about:blank'); await p.goto(at + '#demo'); await up(p); await wait(1500); await p.goto('about:blank'); await p.goto(at + '#demo'); await p.locator('#root > *').first().waitFor({ state: 'attached', timeout: 3000 }) },
  'the store is full: the program itself is never thrown out': async (p, s, at) => {
    await kept(p, at); await p.evaluate(async () => { const c = await caches.open('pm-files-v1'); for (let i = 0; i < 120; i++) await c.put(`/assets/old-${i}.js`, new Response('x')) })
    await p.evaluate(() => fetch('/favicon-64.png?x=' + Date.now()).then((r) => r.blob())); await wait(1500); const left = await p.evaluate(async () => { const src = new URL(document.querySelector('script[type=module]').src).pathname; return !!(await (await caches.open('pm-files-v1')).match(src, { ignoreVary: true })) }); ok(left, 'the program was thrown out')
  },
  'a file that never answers: "Open again" within 12 seconds': async (p, s, at) => { s.hang = /assets\/index-.*\.js$/; await p.goto(at + '#demo', { waitUntil: 'commit' }); await p.getByText('Open again').waitFor({ timeout: 13000 }); s.hang = null; await p.getByText('Open again').tap(); await up(p) },
  'it falls over while drawing: it opens again by itself': async (p, s, at) => {
    await p.goto(at + '#demo'); await p.locator('.pr').first().waitFor(); await wait(5500)
    await p.evaluate(() => { window.__old = 1; const r = Node.prototype.insertBefore, a = Node.prototype.appendChild; let n = 0; const bad = (f) => function (...x) { if (x[0]?.classList?.contains('composer') && n++ < 3) throw new TypeError('made up'); return f.apply(this, x) }; Node.prototype.insertBefore = bad(r); Node.prototype.appendChild = bad(a) })
    await p.locator('.ph-new').tap(); await wait(5000); ok(await p.evaluate(() => !!document.querySelector('#root')?.firstChild && !window.__old), 'an empty page stayed')
  },
}
;(async () => {
  const b = await chromium.launch(); let bad = 0
  await Promise.all(Object.entries(T).filter(([n]) => !only || n.includes(only)).map(async ([n, f]) => { const [s, at, end] = await serve(), c = await b.newContext({ ...phone, deviceScaleFactor: 1 }), p = await c.newPage(); p.setDefaultTimeout(9000); try { await f(p, s, at); console.log('PASS', n) } catch (e) { bad++; console.log('FAIL', n, '-', e.message.split('\n')[0].slice(0, 160)) } await c.close(); end() }))
  await b.close(); console.log(bad ? bad + ' fail' : 'all pass'); process.exit(bad)
})()
