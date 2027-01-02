/**
 * The very first picture (Minhaj, 2027-01-02: "that white screen showing when opening … fix it definitely"): while the style sheet and the
 * program are still on their way the page already has the colour of the theme and, on a phone, the empty sheet where the app will draw it;
 * an iPhone is given its launch picture; and the page itself never waits for the network once it is kept.
 *   NODE_PATH=$(npm root -g) node audit/tools/first.cjs <url>
 */
const { chromium, devices } = require('playwright')
const fs = require('fs'), path = require('path')
const url = process.argv[2]
const GROUND = { 'pearl-light': [228, 233, 240], 'pearl-dark': [34, 42, 55], 'night-dark': [11, 12, 36], 'graphite-dark': [13, 14, 16], 'emerald-light': [4, 32, 28] }
const { defaultBrowserType: _, ...phone } = devices['iPhone 14']
let bad = 0
const say = (ok, n, more = '') => { if (!ok) bad++; console.log(ok ? 'PASS' : 'FAIL', n, more) }
const near = (a, b) => a.every((x, i) => Math.abs(x - b[i]) < 4)
;(async () => {
  const b = await chromium.launch()
  const look = await (await b.newContext()).newPage()
  const pixels = (png, at) => look.evaluate(async ([s, at]) => { const i = new Image(); i.src = s; await i.decode(); const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const g = c.getContext('2d'); g.drawImage(i, 0, 0); return at.map(([x, y]) => [...g.getImageData(x < 0 ? i.width + x : x, y < 0 ? i.height + y : y, 1, 1).data].slice(0, 3)) }, ['data:image/png;base64,' + png.toString('base64'), at])
  const open = async (o, name) => {
    const c = await b.newContext({ ...o, deviceScaleFactor: 1, serviceWorkers: 'block' }), p = await c.newPage(), [l, t] = name.split('-')
    await p.addInitScript(([l, t]) => { if (!l) return; localStorage.setItem('pm.home', 'many'); localStorage.setItem('pm.look', l); localStorage.setItem('pm.theme', t); localStorage.setItem('pm.theme.' + l, t) }, [name && l, t])
    await c.route('**/api/**', () => {}); await c.route(/open-meteo/, (r) => r.abort())
    await p.route('**/assets/**', async (r) => { await new Promise((f) => setTimeout(f, 2500)); await r.continue().catch(() => {}) })
    return [c, p]
  }
  for (const [what, o, list] of [['phone', { ...phone, viewport: { width: 390, height: 780 }, screen: { width: 390, height: 844 } }, Object.keys(GROUND)], ['computer', { viewport: { width: 1280, height: 800 } }, ['pearl-light', 'night-dark']]]) for (const name of list) {
    const [c, p] = await open(o, name)
    await p.goto(url, { waitUntil: 'commit' }); await p.waitForTimeout(700)
    const sheet = name.endsWith('dark') ? [25, 25, 28] : [255, 255, 255]
    const [top, edge, mid] = await pixels(await p.screenshot(), [[5, 5], [0, 67], [200, 400]])
    say(near(top, GROUND[name]) && near(mid, what === 'phone' ? sheet : GROUND[name]) && (what !== 'phone' || near(edge, GROUND[name])), `${what} ${name}: in its colours before the program is there`, `${top} | ${mid}`)
    if (what === 'phone') {
      const l = await p.evaluate(async () => { const e = [...document.querySelectorAll('link[rel=apple-touch-startup-image]')]; window.devicePixelRatio; return e.map((x) => new URL(x.href).pathname) })
      say(l.length === 1 && l[0].endsWith(name + '.png'), `phone ${name}: names its launch picture`, l.join())
      await p.locator('.ph-opening').waitFor({ timeout: 9000 }); const y = await p.locator('.ph-listbox').evaluate((e) => e.getBoundingClientRect().y); say(y === 66 && !(await p.locator('#pm-first').isVisible()), `phone ${name}: the app's own sheet stands in the same place`, y)
    }
    await c.close()
  }
  { const [c, p] = await open({ ...phone }, ''); await p.goto(url, { waitUntil: 'commit' }); await p.waitForTimeout(700); const [top] = await pixels(await p.screenshot(), [[5, 5]]); const l = await p.locator('link[rel=apple-touch-startup-image]').count(); say(near(top, [255, 255, 255]) && l === 2, 'nobody signed in: the white website, and launch pictures for light and dark', `${top} ${l}`); await c.close() }
  { // kept on the device: the page does not wait for the network
    let late = 0; const srv = require('http').createServer(async (q, r) => { if (q.url === '/') await new Promise((f) => setTimeout(f, late)); if (q.url.startsWith('/api/')) return r.end('{}'); const a = await fetch(new URL(q.url, url)); r.writeHead(a.status, { 'content-type': a.headers.get('content-type') ?? 'text/plain' }); r.end(Buffer.from(await a.arrayBuffer())) }).listen(4188)
    const at = 'http://localhost:4188/', c = await b.newContext(phone), p = await c.newPage() // (no routes here: they stand in front of the app's own store)
    await p.goto(at); await p.evaluate(() => navigator.serviceWorker.ready); await p.waitForTimeout(1500); await p.reload(); await p.waitForTimeout(1500)
    late = 6000; const t = Date.now(); await p.goto(at, { waitUntil: 'commit' }); const ms = Date.now() - t; say(ms < 300, 'kept: the page comes at once, whatever the line does', ms + ' ms'); await c.close(); srv.closeAllConnections(); srv.close()
  }
  const dir = path.join(__dirname, '../../web/public/launch'), files = fs.readdirSync(dir); say(files.length === 104, 'a launch picture for 13 iPhones in 8 looks', files.length)
  { const [[top, above, below]] = [await pixels(fs.readFileSync(path.join(dir, '402x874-3-night-dark.png')), [[10, 10], [600, (62 + 66) * 3 - 3], [600, (62 + 66) * 3 + 3]])]; say(near(top, [11, 12, 36]) && near(above, [11, 12, 36]) && near(below, [25, 25, 28]), 'its sheet starts where the app draws it', `${above} | ${below}`) }
  await b.close(); console.log(bad ? bad + ' fail' : 'all pass'); process.exit(bad)
})()
