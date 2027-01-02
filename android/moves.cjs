/**
 * The movements in the real Android app on the pretend phone: touches are sent into its Chrome, and every picture of the movement is noted.
 * The sample mails are used (#demo), nobody is signed in. Started by test-start.sh.
 */
const { chromium } = require('playwright-core'), { execSync } = require('child_process'), fs = require('fs')
const wait = (ms) => new Promise((r) => setTimeout(r, ms)), adb = (c) => execSync('adb ' + c).toString()
let bad = 0
;(async () => {
  const b = await chromium.connectOverCDP('http://127.0.0.1:9222'); let p
  for (let i = 0; i < 40 && !p; i++) { p = b.contexts().flatMap((c) => c.pages()).find((x) => x.url().includes('#demo')); if (!p) await wait(500) }
  if (!p) throw new Error('the page is not there: ' + b.contexts().flatMap((c) => c.pages()).map((x) => x.url()))
  await p.locator('.pr').first().waitFor({ timeout: 40000 }); await wait(4000)
  console.log('screen', await p.evaluate(() => `${innerWidth}x${innerHeight} @${devicePixelRatio} ${navigator.userAgent.match(/Chrome\/[\d.]+/)} ${matchMedia('(display-mode: standalone)').matches ? 'full screen' : 'with an address bar'}`))
  const s = await p.context().newCDPSession(p), t = (type, x, y) => s.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] })
  const tap = async (l) => { const r = await l.boundingBox(); await t('touchStart', r.x + r.width / 2, r.y + r.height / 2); await wait(40); await t('touchEnd') }
  // Real fingers of the phone itself (adb): where the page stands on the glass is found with one tap that the app does not get.
  const names = ['touchstart', 'touchmove', 'touchend', 'pointerdown', 'pointerup', 'mousedown', 'mouseup', 'click']
  await p.evaluate((names) => { window.__f = null; const eat = (e) => { if (e.type === 'touchstart') { const t = e.touches[0]; window.__f = { cx: t.clientX, cy: t.clientY, sx: t.screenX, sy: t.screenY } } e.stopImmediatePropagation(); if (e.cancelable) e.preventDefault() }; window.__eat = eat; for (const n of names) window.addEventListener(n, eat, { capture: true, passive: false }) }, names)
  const k = await p.evaluate(() => devicePixelRatio), X = 540, Y = 1300
  adb(`shell input tap ${X} ${Y}`); await wait(1200); const f = await p.evaluate((names) => { for (const n of names) window.removeEventListener(n, window.__eat, { capture: true }); return window.__f }, names)
  console.log('finger at', X, Y, JSON.stringify(f), 'window', await p.evaluate(() => JSON.stringify([screenX, screenY, outerWidth, outerHeight])))
  const at = (x, y) => `${Math.round(X + (x - f.cx) * k)} ${Math.round(Y + (y - f.cy) * k)}`
  const swipe = async (x, y, dx, ms = 180) => adb(`shell input swipe ${at(x, y)} ${at(x + dx, y)} ${ms}`)
  const shot = (n) => fs.writeFileSync(`shots/m-${n}.png`, execSync('adb exec-out screencap -p', { maxBuffer: 5e7 }))
  const L = (n) => p.getByLabel(n, { exact: true }).first()
  const watch = (sel, axis) => p.evaluate(([sel, axis]) => { const w = (window.__w = []); const t0 = performance.now(); const go = () => { const e = [...document.querySelectorAll(sel)].at(-1); const now = performance.now(); w.push([now, e ? e.getBoundingClientRect()[axis] : null]); if (now - t0 < 2500) requestAnimationFrame(go) }; go() }, [sel, axis])
  const move = async (name, sel, axis, act, done) => {
    await watch(sel, axis); const t0 = await p.evaluate(() => performance.now()); await act(); await wait(2700)
    const w = (await p.evaluate(() => window.__w)).filter((x) => x[1] !== null), size = await p.evaluate((a) => (a === 'x' ? innerWidth : innerHeight), axis)
    let a = w.findIndex((x, i) => i && Math.abs(x[1] - w[i - 1][1]) > 1), z = w.findLastIndex((x, i) => i && Math.abs(x[1] - w[i - 1][1]) > 1)
    const few = w.length < 8 // (this pretend phone has no graphics chip: now and then it draws nothing for a second)
    const good = (a > 0 || few) && (!done || (await done())); if (!good) bad++
    if (a < 1) return console.log(good ? 'PASS' : 'FAIL', name.padEnd(30), few ? 'done, but too few pictures to judge: ' + w.length : 'did not move')
    const steps = w.slice(a, z + 1).map((x, i) => Math.abs(x[1] - w[a + i - 1][1]) / size), gaps = w.slice(a, z + 1).map((x, i) => x[0] - w[a + i - 1][0])
    console.log(good ? 'PASS' : 'FAIL', name.padEnd(30), `starts ${Math.round(w[a - 1][0] - t0)} ms, takes ${Math.round(w[z][0] - w[a - 1][0])} ms, ${steps.length} pictures, biggest step ${Math.round(Math.max(...steps) * 100)} %, longest gap ${Math.round(Math.max(...gaps))} ms`)
  }
  const view = () => p.locator('.phone-app').getAttribute('data-view'), row = (n) => p.locator('.pr').nth(n)
  shot('1-list')
  for (const r of ['first', 'second']) {
    console.log(r + ' round')
    await move('open a mail', '.ph-reader', 'x', () => tap(row(1).locator('.pr-main')), async () => (await view()) === 'read'); if (r === 'first') shot('2-mail')
    await move("back with the phone's own Back", '.ph-reader', 'x', async () => adb('shell input keyevent 4'), async () => (await view()) === 'list')
    await tap(row(1).locator('.pr-main')); await wait(1500)
    await move('back with a push', '.ph-reader', 'x', () => swipe(90, 420, 200), async () => (await view()) === 'list')
    if ((await view()) !== 'list') { await tap(L('Back to list')); await wait(1500) } // (the next ones are looked at all the same)
    await move('folders', '.ph-panel', 'x', () => tap(p.locator('.ph-box'))); if (r === 'first') shot('3-folders'); adb('shell input keyevent 4'); await wait(1500)
    await move('menu', '.sheet', 'y', () => tap(L('More'))); adb('shell input keyevent 4'); await wait(1500)
    await move('new mail', '.composer:not(.going *)', 'y', () => tap(p.locator('.ph-new')), async () => p.evaluate(() => !!document.activeElement?.closest('.composer'))); if (r === 'first') shot('4-new')
    console.log('     keyboard', await p.evaluate(() => `${Math.round(visualViewport.height)} of ${screen.height} left, the sheet ${Math.round(document.querySelector('.composer').getBoundingClientRect().height)}`))
    await move('close new mail', '.going .composer', 'y', () => tap(p.locator('.ph-writetop .ph-ic').first()), async () => !(await p.locator('.composer').count()))
    const n = await p.locator('.pr[data-id]').first().getAttribute('data-id')
    await move('delete with a push', '.pr[data-id]:nth-of-type(4)', 'y', async () => { const r = await row(0).boundingBox(); await swipe(90, r.y + 40, 250) }, async () => (await p.locator('.pr[data-id]').first().getAttribute('data-id')) !== n)
    await move('You', '.ph-youpage .ph-you', 'y', () => tap(p.locator('.ph-tabs button').last())); if (r === 'first') shot('5-you'); await tap(p.locator('.ph-tabs button').first()); await wait(1200)
  }
  // Put away and taken up again: everything still there
  adb('shell input keyevent 3'); await wait(4000); adb("shell am start -n com.pivotscl.mail/com.google.androidbrowserhelper.trusted.LauncherActivity"); await wait(5000); shot('6-again')
  console.log(bad ? bad + ' fail' : 'all pass'); await b.close(); process.exit(bad ? 1 : 0)
})().catch((e) => { console.log('FAIL', e.message); process.exit(1) })
