/**
 * How smooth the phone's movements are, on a processor slowed to a quarter, and that things really leave with a movement.
 *   NODE_PATH=$(npm root -g) node audit/tools/phone-smooth.cjs <url>
 */
const { chromium, devices } = require('playwright')
const url = process.argv[2], { defaultBrowserType: _, ...d } = devices['iPhone 14'], wait = (p, ms = 900) => p.waitForTimeout(ms)
const read = async (p) => { await p.locator('.pr-main').nth(1).tap(); await wait(p) }, write = async (p) => { await p.locator('.ph-new').tap(); await wait(p) }
const T = {
  'open a mail': [null, (p) => p.locator('.pr-main').nth(1).tap()], 'back to the list': [read, (p) => p.getByLabel('Back to list').tap(), '.pr-face'],
  'open the writing screen': [null, (p) => p.locator('.ph-new').tap()], 'close the writing screen': [write, (p) => p.locator('.ph-writetop .ph-ic').first().tap(), '.going .composer'],
  'send': [async (p) => { await read(p); await p.locator('.ph-reply button').first().tap(); await wait(p) }, (p) => p.locator('.ph-send').tap(), '.going .composer'],
  'open a file': [read, (p) => p.locator('.att').first().tap()], 'close a file': [async (p) => { await read(p); await p.locator('.att').first().tap(); await wait(p) }, (p) => p.goBack(), '.going .modal'],
  'folders': [null, (p) => p.locator('.ph-box').tap()], 'menu': [null, (p) => p.getByLabel('More', { exact: true }).tap()], 'another view': [null, (p) => p.locator('.ph-chip', { hasText: 'Files' }).tap(), '.ph-mark'],
  'You': [null, (p) => p.locator('.ph-tabs button').last().tap()], 'settings': [async (p) => { await p.locator('.ph-tabs button').last().tap(); await wait(p) }, (p) => p.getByText('Settings', { exact: true }).tap()],
}
;(async () => {
  const b = await chromium.launch(); let bad = 0
  for (const [n, [before, act, moves]] of Object.entries(T)) {
    const c = await b.newContext({ ...d, deviceScaleFactor: 1 }); await c.route(/open-meteo/, (r) => r.abort()); const p = await c.newPage(); p.setDefaultTimeout(5000)
    try {
      await p.goto(url + '#demo'); await p.locator('.pr').first().waitFor(); await wait(p, 500); if (before) await before(p)
      const s = await c.newCDPSession(p); await s.send('Emulation.setCPUThrottlingRate', { rate: 4 })
      await p.evaluate((sel) => { window.__f = []; window.__m = 0; let l = 0; const t = (x) => { if (l) window.__f.push(x - l); l = x; if (sel && document.getAnimations().some((a) => a.effect?.target?.matches?.(sel))) window.__m++; if (window.__f.length < 400) requestAnimationFrame(t) }; requestAnimationFrame(t) }, moves)
      await p.waitForTimeout(150); await p.evaluate(() => { window.__f.length = 0; window.__m = 0 }); await act(p); await p.waitForTimeout(500)
      const f = (await p.evaluate(() => window.__f)).slice(0, 45), m = await p.evaluate(() => window.__m), o = [...f].sort((x, y) => x - y), late = f.filter((x) => x > 34).length
      const ok = o[o.length >> 1] < 20 && late <= 5 && (!moves || m > 3); if (!ok) bad++
      console.log(ok ? 'PASS' : 'FAIL', `${n}: middle ${o[o.length >> 1].toFixed(0)} ms, longest ${o.at(-1).toFixed(0)} ms, ${late} late of ${f.length}${moves ? `, moving in ${m} frames` : ''}`)
    } catch (e) { bad++; console.log('FAIL', n, e.message.split('\n')[0]) }
    await c.close()
  }
  await b.close(); console.log(bad ? `${bad} fail` : 'all pass'); process.exitCode = bad ? 1 : 0
})()
