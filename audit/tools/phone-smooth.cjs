/**
 * How smooth the phone's movements are, on a processor slowed to a quarter, that things really leave with a movement,
 * and how far each one travels in a single picture (a jump is not smooth, however many pictures there are).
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
  'folders': [null, (p) => p.locator('.ph-box').tap()], 'menu': [null, (p) => p.getByLabel('More', { exact: true }).tap()], 'another place to search': [(p) => p.getByLabel('Search mail').tap().then(() => p.waitForTimeout(700)), (p) => p.locator('.ph-chip[aria-pressed="false"]').last().tap(), '.ph-mark'],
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
  // Where is it in every picture? Followed: what moves, its place, and at least this many ms from 5 % to 95 % of the way.
  const PATH = { 'open a mail': ['.ph-reader', 'x', 250], 'back to the list': ['.ph-reader', 'x', 210], 'open the writing screen': ['.composer', 'y', 300], 'close the writing screen': ['.going .composer', 'y', 300], 'send': ['.going .composer', 'y', 200], 'open a file': ['.modal.preview', 'y', 250], 'close a file': ['.going .modal', 'y', 250], 'folders': ['.ph-panel', 'x', 300], 'menu': ['.sheet', 'y', 250], 'another place to search': ['.ph-mark', 'm', 250], 'settings': ['.settings-modal', 'y', 300] }
  for (const [n, [sel, axis, least]] of Object.entries(PATH)) {
    const [before, act] = T[n], c = await b.newContext({ ...d, deviceScaleFactor: 1 }); await c.route(/open-meteo/, (r) => r.abort()); const p = await c.newPage(); p.setDefaultTimeout(5000)
    try {
      await p.goto(url + '#demo'); await p.locator('.pr').first().waitFor(); await wait(p, 500); if (before) await before(p)
      await p.evaluate(([s, a]) => { window.__p = []; const t = (x) => { const e = document.querySelector(s); if (e) { const r = e.getBoundingClientRect(); window.__p.push([x, a === 'x' ? r.left : a === 'y' ? r.top : new DOMMatrix(getComputedStyle(e).transform).e]) } requestAnimationFrame(t) }; requestAnimationFrame(t) }, [sel, axis])
      await act(p); await wait(p, 1100)
      const all = await p.evaluate(() => window.__p), i = all.findIndex((x, k) => k && Math.abs(x[1] - all[k - 1][1]) > 0.2), q = all.slice(Math.max(0, i - 1)), a = q[0][1], z = q.at(-1)[1], at = q.map(([x, v]) => [x, (v - a) / (z - a)])
      let step = 0; for (let k = 1; k < at.length; k++) step = Math.max(step, Math.abs(at[k][1] - at[k - 1][1]) * 16.7 / Math.max(16.7, at[k][0] - at[k - 1][0]))
      const t = (v) => at.find((x) => x[1] >= v)[0], ms = t(0.95) - t(0.05), ok = step < 0.105 && ms >= least; if (!ok) bad++
      console.log(ok ? 'PASS' : 'FAIL', `${n}: most in one picture ${(step * 100).toFixed(0)} %, from 5 to 95 % in ${ms.toFixed(0)} ms`)
    } catch (e) { bad++; console.log('FAIL', n, e.message.split('\n')[0]) }
    await c.close()
  }
  await b.close(); console.log(bad ? `${bad} fail` : 'all pass'); process.exitCode = bad ? 1 : 0
})()
