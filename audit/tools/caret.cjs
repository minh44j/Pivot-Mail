/** The smooth cursor in the mail being written: in the right place, gliding, solid while typing, and the computer's own wherever ours is off.
 *   NODE_PATH=$(npm root -g) node audit/tools/caret.cjs <url> [picture.png] */
const { chromium } = require('playwright')
const url = process.argv[2], shot = process.argv[3]
let bad = 0; const ok = (n, c, x = '') => { if (!c) bad++; console.log(c ? 'PASS' : 'FAIL', n, c ? '' : JSON.stringify(x)) }
;(async () => {
  const b = await chromium.launch()
  const open = async (o = {}, dark) => {
    const c = await b.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2, ...o }), p = await c.newPage(); await c.route(/open-meteo/, (r) => r.abort()); if (dark) await p.addInitScript(() => localStorage.setItem('pm.theme', 'dark'))
    await p.goto(url + '#demo'); await p.locator('.row').nth(3).click(); await p.locator('.reader-actions').getByLabel('Reply', { exact: true }).click(); await p.locator('.editor').waitFor(); await p.waitForTimeout(900); return p
  }
  const at = (p) => p.evaluate(() => {
    const l = document.querySelector('.smooth-caret'), e = document.querySelector('.editor'), r = getSelection().getRangeAt(0).cloneRange(), q = l.getBoundingClientRect()
    // where the last letter ends, asked in another way than the cursor asks
    let want = null; if (r.startContainer.nodeType === 3 && r.startOffset) { const o = r.startOffset; r.setStart(r.startContainer, o - 1); r.setEnd(r.startContainer, o); const z = [...r.getClientRects()].at(-1); want = { x: z.right, y: z.top, h: z.height } }
    return { shown: !l.hidden, x: q.left + q.width / 2 - 0.5, y: q.top, h: q.height, want, own: getComputedStyle(e).caretColor === 'rgba(0, 0, 0, 0)', op: Number(getComputedStyle(l).opacity), bg: getComputedStyle(l).backgroundColor }
  })
  const near = (s) => s.shown && s.own && s.want && Math.abs(s.x - s.want.x) < 1.6 && Math.abs(s.y - s.want.y) < 1.5 && Math.abs(s.h - s.want.h) < 1.5
  const start = async (p) => { await p.locator('.editor').evaluate((e) => { e.focus(); const r = document.createRange(); r.setStart(e.firstElementChild, 0); r.collapse(true); const s = getSelection(); s.removeAllRanges(); s.addRange(r) }); await p.waitForTimeout(250) }
  const p = await open(); await start(p)
  let s = await at(p); ok('on an empty line', s.shown && s.own && s.h > 10, s)
  await p.keyboard.type('Dear team', { delay: 30 }); await p.waitForTimeout(250); s = await at(p); ok('after the last letter', near(s), s)
  // its way over one wide letter, picture by picture
  await p.evaluate(() => { const l = document.querySelector('.smooth-caret'); window.__x = []; const f = () => { window.__x.push([l.getBoundingClientRect().left, Number(getComputedStyle(l).opacity)]); if (window.__x.length < 40) requestAnimationFrame(f) }; requestAnimationFrame(f) })
  await p.keyboard.type('W'); await p.waitForTimeout(800); const xs = await p.evaluate(() => window.__x), dif = new Set(xs.map((v) => v[0].toFixed(1)))
  ok('it glides over a letter', dif.size >= 4, [...dif]); ok('solid while it moves', xs.slice(0, 20).every((v) => v[1] > 0.95), xs.map((v) => v[1]))
  const ops = []; for (let i = 0; i < 26; i++) { ops.push((await at(p)).op); await p.waitForTimeout(50) } ok('at rest it fades softly, with steps between', ops.some((v) => v < 0.05) && ops.some((v) => v > 0.95) && ops.some((v) => v > 0.15 && v < 0.85), ops)
  await p.keyboard.press('Enter'); await p.waitForTimeout(300); s = await at(p); ok('on a new line', s.shown && s.h > 10, s)
  await p.keyboard.type('مرحبا بكم', { delay: 20 }); await p.waitForTimeout(250); s = await at(p); ok('Arabic: shown', s.shown && s.own, s)
  await p.keyboard.press('Enter'); await p.keyboard.type('a long line that has to go around the edge of the page and on to the next one, so the cursor follows it there too, and again and again until it has done so more than once. '.repeat(2) + 'end', { delay: 0 }); await p.waitForTimeout(350); s = await at(p); ok('wrapped text', near(s), s)
  await p.locator('.composer-body').evaluate((e) => { e.style.maxHeight = '420px'; e.scrollTop = 60 }); await p.waitForTimeout(250); s = await at(p); ok('scrolled: goes with the text', near(s), s); await p.locator('.composer-body').evaluate((e) => { e.style.maxHeight = ''; e.scrollTop = 0 })
  await p.locator('.composer').getByLabel('Zoom in').click(); await p.locator('.composer').getByLabel('Zoom in').click(); await start(p); await p.keyboard.press('End'); await p.waitForTimeout(300); s = await at(p); ok('zoomed', near(s), s)
  await p.keyboard.press('Shift+Home'); await p.waitForTimeout(200); s = await at(p); ok('text selected: none', !s.shown && !s.own, s)
  await p.locator('.composer .field input').last().click(); await p.waitForTimeout(200); s = await at(p); ok('in Subject: not in the text', !s.shown, s); ok('Subject fades too', (await p.evaluate(() => getComputedStyle(document.activeElement).animationName)) === 'caret-fade')
  if (shot) { await start(p); await p.keyboard.press('End'); await p.waitForTimeout(200); await p.screenshot({ path: shot }) }
  const d = await open({}, true); await start(d); await d.keyboard.type('Dark'); await d.waitForTimeout(250); s = await at(d); ok('dark theme: dark line on the white sheet', near(s) && s.bg === 'rgb(38, 38, 38)', s)
  const m = await open({ reducedMotion: 'reduce' }); await start(m); await m.keyboard.type('Hi'); await m.waitForTimeout(150); s = await at(m); ok("Reduce motion: the computer's own", !s.shown && !s.own, s)
  await b.close(); console.log(bad ? `${bad} fail` : 'all pass'); process.exitCode = bad ? 1 : 0
})().catch((e) => { console.log('FAIL', e.message.split('\n')[0]); process.exit(1) })
