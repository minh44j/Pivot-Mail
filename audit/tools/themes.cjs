/**
 * The themes (Settings, Theme): a press changes the whole app, it is kept, the message list stays the same, the other windows follow.
 *   NODE_PATH=$(npm root -g) node audit/tools/themes.cjs <url>
 */
const { chromium, devices } = require('playwright')
const url = process.argv[2].replace(/\/$/, '') + '/#demo', G = { night: 'rgb(11, 12, 36)', graphite: 'rgb(13, 14, 16)', pearl: 'rgb(228, 233, 240)', emerald: 'rgb(4, 32, 28)' }, DARK = { ...G, pearl: 'rgb(34, 42, 55)' }, ids = ['pearl', 'night', 'graphite', 'emerald'] /* as in Settings */
let bad = 0; const ok = (n, v, x = '') => { if (!v) bad++; console.log(v ? 'PASS' : 'FAIL', n, v ? '' : x) }
const css = (p, sel, k) => p.locator(sel).first().evaluate((e, k) => getComputedStyle(e)[k], k)
/** What the message list looks like: every colour and letter of its first rows */
const list = (p) => p.evaluate(() => [...document.querySelectorAll('.list, .list .row:nth-of-type(-n+4), .list .row:nth-of-type(-n+4) *, .list h2')].map((e) => { const s = getComputedStyle(e); return [s.color, s.backgroundColor, s.font, s.borderColor, e.clientWidth].join() }).join('|'))
;(async () => {
  const b = await chromium.launch({ channel: 'chromium' })
  const wide = async () => {
    const c = await b.newContext({ viewport: { width: 1440, height: 900 }, serviceWorkers: 'block' }), p = await c.newPage(), errs = []; p.setDefaultTimeout(8000); p.on('pageerror', (e) => errs.push(e.message))
    await p.goto(url); await p.locator('.row').first().waitFor(); await p.waitForTimeout(600)
    ok('1 a new person has Pearl, light', (await css(p, '.app', 'backgroundColor')) === G.pearl && (await p.evaluate(() => document.documentElement.dataset.theme)) === 'light')
    const light = await list(p), q = await c.newPage(); await q.goto(url); await q.locator('.row').first().waitFor(); await p.bringToFront() // a window behind another is not drawn
    await p.locator('.rail .tp-avatar').click(); await p.getByRole('menuitem', { name: /^Theme/ }).click(); await p.locator('.theme-tile').first().waitFor()
    for (const id of ['pearl', 'emerald', 'graphite']) {
      await p.locator('.theme-tile').nth(ids.indexOf(id)).click(); await p.waitForTimeout(700)
      ok(`2 ${id}: the ground changes and is kept`, (await css(p, '.app', 'backgroundColor')) === G[id] && (await p.evaluate(() => localStorage['pm.look'])) === id)
      if (id !== 'graphite') ok(`3 ${id}: the message list never changes with the theme`, (await list(p)) === light)
    }
    ok('4 Graphite starts dark', (await p.evaluate(() => document.documentElement.dataset.theme)) === 'dark')
    await q.bringToFront(); await q.waitForTimeout(700)
    ok('5 another window follows', (await css(q, '.app', 'backgroundColor')) === G.graphite, await css(q, '.app', 'backgroundColor'))
    await p.bringToFront(); const dark = await list(p); await p.keyboard.press('ArrowLeft'); await p.waitForTimeout(700)
    ok('6 the arrow keys choose', (await css(p, '.app', 'backgroundColor')) === G.night && (await p.evaluate(() => document.activeElement.getAttribute('aria-checked'))) === 'true')
    ok('7 back in Night the mail is light again', (await p.evaluate(() => document.documentElement.dataset.theme)) === 'light' && (await list(p)) === light)
    await p.getByRole('button', { name: 'Dark', exact: true }).or(p.getByRole('radio', { name: 'Dark', exact: true })).first().click(); await p.waitForTimeout(700)
    ok('8 Night, dark mail: the same list as in Graphite', (await list(p)) === dark)
    const shade = async (n) => { await p.getByRole('button', { name: n, exact: true }).or(p.getByRole('radio', { name: n, exact: true })).first().click(); await p.waitForTimeout(700) }
    await p.locator('.theme-tile').nth(ids.indexOf('pearl')).click(); await p.waitForTimeout(600)
    ok('13 Pearl kept its own light', (await list(p)) === light && (await css(p, '.app', 'backgroundColor')) === G.pearl)
    await shade('Dark'); ok('14 Pearl, dark: its own dark ground, the same dark list', (await list(p)) === dark && (await css(p, '.app', 'backgroundColor')) === DARK.pearl)
    await p.locator('.theme-tile').nth(ids.indexOf('graphite')).click(); await shade('Light'); ok('15 Graphite, light: black ground, the light list', (await list(p)) === light && (await css(p, '.app', 'backgroundColor')) === G.graphite)
    await p.locator('.theme-tile').nth(ids.indexOf('pearl')).click(); await p.waitForTimeout(700); ok('16 Pearl is still dark', (await css(p, '.app', 'backgroundColor')) === DARK.pearl)
    ok('17 no Problem states in Settings', (await p.getByText('Problem states').count()) === 0)
    await p.locator('.theme-tile').nth(ids.indexOf('emerald')).click(); await p.reload(); await p.locator('.row').first().waitFor(); await p.waitForTimeout(500)
    ok('9 after a restart: Emerald, dark mail', (await css(p, '.app', 'backgroundColor')) === G.emerald && (await list(p)) === dark)
    const old = await b.newContext({ serviceWorkers: 'block' }); await old.addInitScript(() => localStorage.setItem('pm.theme', 'dark')); const o = await old.newPage(); await o.goto(url); await o.locator('.row').first().waitFor()
    ok('18 somebody who had dark mail before keeps Night, dark', (await css(o, '.app', 'backgroundColor')) === G.night && (await o.evaluate(() => document.documentElement.dataset.theme)) === 'dark'); await old.close()
    ok('10 no errors', !errs.length, errs[0]); await c.close()
  }
  const phone = async () => {
    const { defaultBrowserType: _, ...d } = devices['iPhone 14'], c = await b.newContext({ ...d, serviceWorkers: 'block' }), p = await c.newPage(); p.setDefaultTimeout(8000)
    await p.goto(url); await p.locator('.pr').first().waitFor(); await p.locator('.ph-tabs button').nth(1).tap(); await p.waitForTimeout(700)
    for (const id of ['emerald', 'pearl', 'graphite', 'night']) {
      await p.locator('.ph-youpage').getByText('Theme', { exact: true }).tap(); await p.waitForTimeout(600); await p.locator('.theme-tile').nth(ids.indexOf(id)).tap(); await p.waitForTimeout(500); await p.locator('.ph-over').getByLabel('Back').tap(); await p.waitForTimeout(700)
      const strip = await p.evaluate(() => [...document.querySelectorAll('meta[name="theme-color"]')].map((m) => { const e = document.createElement('i'); e.style.color = m.content; return e.style.color }))
      ok(`11 phone, ${id}: the top and the strip with the clock`, (await css(p, '.ph-youpage', 'backgroundColor')) === G[id] && strip.every((x) => x === G[id]), strip.join())
if (id === 'pearl') { await p.getByText('Dark mode').tap(); await p.waitForTimeout(700); ok('12 phone, pearl: Dark mode', (await css(p, '.ph-youpage', 'backgroundColor')) === DARK.pearl) }
      ok(`12 phone, ${id}: Dark mode can be chosen`, (await p.getByText('Dark mode').count()) === 1)
    }
    await c.close()
  }
  await Promise.all([wide(), phone()].map((x) => x.catch((e) => { bad++; console.log('FAIL', e.message.split('\n')[0]) })))
  await b.close(); console.log(bad ? `${bad} FAILED` : 'ALL PASSED'); process.exit(bad ? 1 : 0)
})()
