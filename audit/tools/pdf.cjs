/**
 * PDFs on a phone: drawn by us (an iPhone leaves its own viewer white), two fingers and a double tap make them larger, a long
 * file never fills the memory; with the security rules of the real site.   NODE_PATH=$(npm root -g) node audit/tools/pdf.cjs <url>
 */
const { chromium, devices } = require('playwright'), os = require('os'), path = require('path')
const url = process.argv[2], wait = (ms) => new Promise((r) => setTimeout(r, ms)), CSP = require('../../web/vercel.json').headers[0].headers[0].value.replace('; upgrade-insecure-requests', '')
let bad = 0; const ok = (n, c, more = '') => { if (!c) bad++; console.log(c ? 'PASS' : 'FAIL', n, c ? '' : more) }
;(async () => {
  const b = await chromium.launch(), long = path.join(os.tmpdir(), 'long.pdf'), m = await b.newPage()
  await m.setContent('<style>section{break-after:page}</style>' + Array.from({ length: 60 }, (_, i) => `<section><h2>Booking ${i + 1}</h2><p>حجز رحلة · Ankara → Riyadh</p></section>`).join('')); await m.pdf({ path: long, format: 'A4' })
  for (const phone of ['iPhone 14', 'Pixel 7']) {
    const { defaultBrowserType: _, ...d } = devices[phone], c = await b.newContext({ ...d, serviceWorkers: 'block' }); await c.route(/open-meteo/, (r) => r.abort())
    await c.route((u) => u.href.startsWith(url) && u.pathname === '/', async (r) => { const x = await r.fetch(); await r.fulfill({ response: x, headers: { ...x.headers(), 'content-security-policy': CSP } }) })
    const p = await c.newPage(), errs = []; p.setDefaultTimeout(8000); p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (x) => x.type() === 'error' && !/ERR_FAILED/.test(x.text()) && !/\/api\//.test(x.location().url) && errs.push(x.text() + ' ' + x.location().url)) // (a plain test server has no /api)
    try {
      await p.goto(url + '#demo'); await p.locator('.pr').first().waitFor(); await p.locator('.pr-main').nth(1).tap(); await wait(900); await p.locator('.att').first().tap(); await p.locator('.pdf-page').first().waitFor()
      ok(`${phone}: a PDF in a mail is drawn`, (await p.locator('.preview-frame').count()) === 0); await wait(700); await p.goBack(); await wait(900); await p.goBack(); await wait(900)
      await p.locator('.ph-new').tap(); await p.locator('.composer input[type=file]').first().setInputFiles(long); await p.locator('.composer').getByText('long.pdf').first().tap(); await p.locator('.pdf-page').first().waitFor(); await wait(900)
      const info = () => p.evaluate(() => { const v = document.querySelector('.pdf-pages'), cs = [...v.querySelectorAll('canvas')], r = v.getBoundingClientRect(), q = v.querySelector('.pdf-sheet').getBoundingClientRect(); return { sheets: v.querySelectorAll('.pdf-sheet').length, pages: cs.map((x) => +x.parentElement.dataset.page), wide: cs[0]?.width, mb: cs.reduce((n, x) => n + x.width * x.height * 4, 0) / 1e6, z: +(v.querySelector('.pdf-sheets').style.getPropertyValue('--z') || 1), spot: [(200 - q.x) / q.width, (r.y + 300 - q.y) / q.height] } })
      const one = await info(); ok(`${phone}: 60 pages, only the near ones drawn`, one.sheets === 60 && one.pages.length < 6, JSON.stringify(one))
      const s = await c.newCDPSession(p), t = (type, xs) => s.send('Input.dispatchTouchEvent', { type, touchPoints: xs.map((x, id) => ({ x, y: 360, id })) }), y = 360
      await t('touchStart', [170]); await t('touchStart', [170, 230]); for (let i = 1; i <= 8; i++) { await t('touchMove', [170 - 7 * i, 230 + 7 * i]); await wait(16) } await t('touchEnd', []); await wait(1200)
      const two = await info(); ok(`${phone}: two fingers make it larger, the spot stays, and it is sharp`, two.z > 2.5 && Math.abs(two.spot[0] - one.spot[0]) < 0.02 && Math.abs(two.spot[1] - one.spot[1]) < 0.02 && two.wide > one.wide * 1.3, JSON.stringify([one, two]))
      ok(`${phone}: the app itself is not zoomed`, (await p.evaluate(() => visualViewport.scale)) === 1); ok(`${phone}: little memory`, two.mb < 120, String(two.mb))
      await p.touchscreen.tap(200, y); await wait(80); await p.touchscreen.tap(200, y); await wait(900); ok(`${phone}: a double tap brings it back`, (await info()).z === 1)
      await p.evaluate(() => (document.querySelector('.pdf-pages').scrollTop = 1e7)); await wait(1200); const end = await info(); ok(`${phone}: the last page`, end.pages.includes(60) && end.pages.length < 6 && end.mb < 120, JSON.stringify(end))
      await p.goBack(); await wait(1000); ok(`${phone}: Back closes it`, (await p.locator('.pdf-pages').count()) === 0); ok(`${phone}: no errors`, errs.length === 0, errs.join(' | ').slice(0, 300))
    } catch (e) { ok(phone, false, e.message.split('\n')[0]) }
    await c.close()
  }
  await b.close(); console.log(bad ? `${bad} fail` : 'all pass'); process.exitCode = bad ? 1 : 0
})()
