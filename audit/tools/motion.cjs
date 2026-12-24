/**
 * The movements of Pivot Mail: do they happen, do they stay smooth, do they cost anything at rest, does "reduce motion" stop them.
 *   NODE_PATH=$(npm root -g) node audit/tools/motion.cjs <url> [smooth: only the frame times]
 */
const { chromium } = require('playwright')
const url = process.argv[2]
const ok = (c, m) => { if (!c) throw new Error(m) }
const row = (p, t = 'Gulf Cargo Ser') => p.locator('.row', { hasText: t }).first()
const open = async (p, t) => { await row(p, t).click(); await p.waitForTimeout(500) }
const compose = async (p) => { await p.locator('.nm-btn').click(); await p.locator('.composer .editor').waitFor(); await p.waitForTimeout(450) }
const running = (p, s) => p.evaluate((s) => document.getAnimations().filter((a) => a.effect?.target?.closest?.(s)).length, s)
const folder = (p, name, n = 2) => p.locator('.folder', { hasText: name }).nth(n).click()
const scene = async (p, kind) => { await p.locator(`.scene[data-kind="${kind}"]`).waitFor({ timeout: 3000 }); return p.locator('.scene h2').innerText() }

const T = {
  'a menu fades away and cannot be pressed on its way out': async (p) => { await row(p).click({ button: 'right' }); await p.waitForTimeout(250); await p.keyboard.press('Escape'); const g = await p.evaluate(() => { const e = document.querySelector('.going'); return e && [!!e.querySelector('.mctx'), e.inert, getComputedStyle(e).pointerEvents] }); ok(JSON.stringify(g) === '[true,true,"none"]', String(g)); await p.waitForTimeout(350); ok(!(await p.locator('.going').count()), 'left behind') },
  'the next action works while a menu is still fading': async (p) => { await row(p).click({ button: 'right' }); await p.waitForTimeout(200); await p.keyboard.press('Escape'); await row(p, 'Vessel').click(); await p.waitForTimeout(300); ok((await p.locator('.reader h2').innerText()).includes('Vessel'), 'not opened') },
  'a window closes softly and gives the focus back': async (p) => { await p.locator('.folder.add', { hasText: 'New folder' }).first().click(); await p.waitForTimeout(350); await p.keyboard.type('abc'); await p.keyboard.press('Escape'); ok(await p.locator('.going .modal').count(), 'no way out'); ok((await p.locator('.going input').inputValue()) === 'abc', 'the text vanished first'); await p.waitForTimeout(400); ok(!(await p.locator('.going').count()), 'left behind'); ok(await p.evaluate(() => document.activeElement.innerText.includes('New folder')), 'focus') },
  'a long window does not jump to its top while it closes': async (p) => { await p.keyboard.press('F1'); await p.waitForTimeout(350); const top = await p.evaluate(() => { const e = [...document.querySelectorAll('.modal-backdrop *')].find((x) => x.scrollHeight > x.clientHeight + 20 && /auto|scroll/.test(getComputedStyle(x).overflowY)); e.scrollTop = 120; window.__e = e; return e.scrollTop }); await p.waitForTimeout(100); await p.keyboard.press('Escape'); ok((await p.evaluate(() => window.__e.scrollTop)) === top, 'jumped') },
  'settings close once, not twice': async (p) => { await p.keyboard.press('Control+,'); await p.waitForTimeout(400); await p.keyboard.press('Escape'); await p.waitForTimeout(320); ok(!(await p.locator('.going').count()), 'shown again'); ok(!(await p.locator('.settings-modal').count()), 'still there') },
  'the first mail: the greeting fades away, the buttons come in softly': async (p) => { await row(p).click(); await p.waitForTimeout(60); const g = await p.evaluate(() => ({ old: document.querySelectorAll('.reader .going-away').length, foot: +getComputedStyle(document.querySelector('.reader-foot')).opacity })); ok(g.old === 1 && g.foot < 0.9, JSON.stringify(g)); await p.waitForTimeout(500); ok(!(await p.locator('.going-away').count()), 'the old picture stayed'); await row(p, 'Vessel').click(); await p.waitForTimeout(40); ok(!(await p.locator('.going-away').count()), 'again from mail to mail') },
  'opening an older mail slides the ones below': async (p) => { await open(p); await p.locator('.msg-chev').first().click(); ok(await p.evaluate(() => [...document.querySelectorAll('.msg')].slice(1).every((m) => m.getAnimations().length)), 'jumped'); await p.waitForTimeout(550); ok(!(await p.evaluate(() => [...document.querySelectorAll('.msg')].some((m) => m.style.transform || m.getAnimations().length))), 'not settled') },
  'the list of people opens by sliding': async (p) => { await open(p); await p.locator('.msg-rcpt-more').first().click(); ok(await running(p, '.msg-actions, .msg-content'), 'jumped'); ok(await p.locator('.msg-details').isVisible(), 'details') },
  'changing mail: the buttons above stay still': async (p) => { await open(p); await row(p, 'Vessel').click(); await p.waitForTimeout(40); ok(await p.locator('.reader-actions').evaluate((e) => { for (let x = e; x; x = x.parentElement) if (+getComputedStyle(x).opacity < 1) return false; return true }), 'the toolbar blinks') },
  'smaller and larger writing window: words and focus stay': async (p) => { await compose(p); await p.locator('.editor').click({ position: { x: 20, y: 10 } }); await p.keyboard.type('keep me'); for (const b of ['Restore size', 'Minimise']) { await p.getByLabel(b).click(); ok((await p.locator('.composer:not(.going *)').evaluate((e) => e.getAnimations().length)), b + ' snaps'); await p.waitForTimeout(400) } await p.locator('.mini-title').click(); ok(await p.locator('.composer:not(.going *)').evaluate((e) => e.getAnimations().some((a) => a.effect.getKeyframes()[0].clipPath)), 'does not grow'); await p.waitForTimeout(400); ok((await p.locator('.editor').innerText()).toLowerCase().includes('keep me'), 'text'); ok(!(await p.locator('.going').count()), 'left behind') },
  'typing starts no movement at all': async (p) => { await compose(p); await p.locator('.editor').click({ position: { x: 20, y: 10 } }); await p.waitForTimeout(400); await p.evaluate(() => { window.__n = 0; addEventListener('animationstart', (e) => { if (e.target.closest('.composer') && !e.target.closest('.composer-head')) window.__n++ }, true) }); await p.keyboard.type('No motion while I type this.', { delay: 20 }); ok(!(await p.evaluate(() => window.__n)), 'something moved'); ok(!(await p.locator('.editor').evaluate((e) => e.getAnimations({ subtree: true }).length)), 'in the text') },
  'people: only the new one comes in; taking one off closes the gap': async (p) => { await compose(p); const to = p.getByRole('combobox', { name: 'To', exact: true }); await to.fill('a@x.example, b@x.example, c@x.example, '); await p.waitForTimeout(300); await p.evaluate(() => { window.__s = []; addEventListener('animationstart', (e) => e.target.classList.contains('rchip') && window.__s.push(e.target.innerText), true) }); await to.fill('d@x.example, '); await p.waitForTimeout(200); ok((await p.evaluate(() => window.__s.length)) === 1, 'came in: ' + (await p.evaluate(() => window.__s))); await p.getByLabel('Remove a@x.example').click(); ok(await p.evaluate(() => [...document.querySelectorAll('.rchip')].some((c) => c.getAnimations().length)), 'gap jumps') },
  'a notice leaves softly by itself and the others slide': async (p) => { await open(p); await p.locator('.rcpt-name').first().click(); await p.getByRole('menuitem', { name: 'Copy address' }).click(); await p.locator('.status-card').first().waitFor(); await p.waitForFunction(() => document.querySelector('.going .status-card'), null, { timeout: 6000, polling: 'raf' }); await p.waitForTimeout(400); ok(!(await p.locator('.status-card').count()), 'left behind') },
  'every empty place has its own picture': async (p) => {
    const seen = {}
    ok((await scene(p, 'reader')).startsWith('Good'), 'reader')
    await folder(p, 'Junk Email'); seen.junk = await scene(p, 'junk')
    await p.locator('.tb-search input').fill('zzqq'); seen.search = await scene(p, 'search'); await p.getByLabel('Clear search').click(); await p.keyboard.press('Escape'); await scene(p, 'junk')
    await p.locator('.smart-chip', { hasText: 'Attachments' }).click(); seen.attachments = await scene(p, 'attachments'); await p.locator('.smart-chip', { hasText: 'Unread' }).click(); seen.filter = await scene(p, 'filter')
    ok(new Set(Object.values(seen)).size === 4, JSON.stringify(seen))
  },
  '↓ really starts at the top, as the picture says': async (p) => { await p.keyboard.press('ArrowDown'); await p.waitForTimeout(400); ok(await p.locator('.reader h2').first().innerText(), 'nothing opened'); ok(!(await p.locator('.scene').count()), 'scene') },
  'no connection is not called empty': async (p) => { await folder(p, 'Junk Email'); await p.context().setOffline(true); await scene(p, 'offline'); await p.context().setOffline(false); await scene(p, 'junk') },
  'a failed load is not called empty, and Try again works': async (p) => { await p.keyboard.press('Control+,'); await p.locator('.settings-nav button', { hasText: 'Problem' }).click(); await p.locator('.settings-content').locator('.srow', { hasText: 'List failed to load' }).getByRole('button').click(); await p.keyboard.press('Escape'); await scene(p, 'error'); await p.locator('.scene .btn').click(); await p.locator('.scene[data-kind="reader"]').waitFor() },
  'at rest: the pictures move without using the processor': async (p) => {
    const c = await p.context().newCDPSession(p); await c.send('Performance.enable'); await p.waitForTimeout(1200)
    const m = async () => Object.fromEntries((await c.send('Performance.getMetrics')).metrics.map((x) => [x.name, x.value]))
    const a = await m(); await p.waitForTimeout(4000); const b = await m()
    const cpu = ((b.TaskDuration - a.TaskDuration) / 4) * 100
    ok(b.LayoutCount - a.LayoutCount < 3, 'lays the page out: ' + (b.LayoutCount - a.LayoutCount)); console.log(`     at rest: ${cpu.toFixed(2)}% of one processor, ${b.LayoutCount - a.LayoutCount} layouts in 4 s`); ok(cpu < 4, cpu + '%')
    const n = await p.evaluate(() => document.getAnimations().filter((x) => x.effect.getTiming().iterations === Infinity).length); ok(n <= 3, n + ' endless')
  },
  'the pictures rest when the window is in the background': async (p) => { await p.evaluate(() => { Object.defineProperty(document, 'hasFocus', { value: () => false }); dispatchEvent(new Event('blur')) }); await p.waitForTimeout(80); ok(await p.evaluate(() => document.getAnimations().filter((x) => x.effect.target.closest('.scene-art')).every((x) => x.playState === 'paused')), 'still moving') },
  'reduce motion: nothing moves, everything works': async (p) => { await p.emulateMedia({ reducedMotion: 'reduce' }); await p.reload(); await p.locator('.row').first().waitFor(); await p.waitForTimeout(500); ok(!(await running(p, '.scene')), 'scene'); await row(p).click({ button: 'right' }); await p.keyboard.press('Escape'); ok(!(await p.locator('.going').count()), 'way out'); await open(p); await p.locator('.msg-chev').first().click(); ok(!(await running(p, '.reader')), 'reader ' + (await running(p, '.reader'))); await compose(p); await p.getByLabel('Restore size').click(); ok(!(await running(p, '.composer')), 'composer'); ok(await p.locator('.composer').isVisible(), 'works') },
}
/** Frames while something moves, on a computer slowed 4 times. */
const SMOOTH = {
  'fold and open a mail': [(p) => open(p), (p) => p.locator('.msg-chev').first().click()],
  'change mail': [(p) => open(p), (p) => row(p, 'Vessel').click()],
  'open the writing window': [async () => {}, (p) => p.locator('.nm-btn').click()],
  'make the writing window small': [compose, (p) => p.getByLabel('Restore size').click()],
  'close a mailbox in the sidebar': [async () => {}, (p) => p.locator('.mailbox-head').first().click()],
  'hide the sidebar': [async () => {}, (p) => p.locator('.rail-btn').first().click()],
  'right-click menu': [async () => {}, (p) => row(p).click({ button: 'right' })],
  'settings window': [async () => {}, (p) => p.keyboard.press('Control+,')],
}
;(async () => {
  const b = await chromium.launch(); let bad = 0
  const page = async () => { const c = await b.newContext({ viewport: { width: 1440, height: 900 }, permissions: ['clipboard-read', 'clipboard-write'] }); const p = await c.newPage(); p.setDefaultTimeout(4000); p.errs = []; p.on('pageerror', (e) => p.errs.push(e.message)); await p.goto(url + '#demo'); await p.locator('.row').first().waitFor(); await p.waitForTimeout(600); return p }
  const smooth = process.argv[3] === 'smooth'
  const q = smooth ? [] : Object.keys(T).filter((n) => !n.startsWith('at rest'))
  const run = async (n) => { const p = await page(); try { await T[n](p); if (p.errs.length) throw new Error('script error: ' + p.errs[0]); console.log('PASS', n) } catch (e) { bad++; console.log('FAIL', n, '-', e.message.split('\n')[0].slice(0, 220)) } await p.context().close() }
  await Promise.all(Array.from({ length: 5 }, async () => { while (q.length) await run(q.shift()) }))
  if (!smooth) await run('at rest: the pictures move without using the processor')
  for (const [n, [before, act]] of Object.entries(SMOOTH)) {
    const p = await page(); await before(p); await p.waitForTimeout(400)
    const c = await p.context().newCDPSession(p); await c.send('Emulation.setCPUThrottlingRate', { rate: 4 })
    await p.evaluate(() => { window.__f = []; let l = 0; const f = (t) => { if (l) window.__f.push(t - l); l = t; if (window.__f.length < 400) requestAnimationFrame(f) }; requestAnimationFrame(f) })
    await p.waitForTimeout(150); await p.evaluate(() => (window.__f.length = 0)); await act(p); await p.waitForTimeout(420)
    const f = await p.evaluate(() => window.__f.slice(0, 40)), s = [...f].sort((x, y) => x - y)
    console.log(`     ${n}: middle frame ${s[s.length >> 1].toFixed(0)} ms, longest ${s.at(-1).toFixed(0)} ms, ${f.filter((x) => x > 34).length} late of ${f.length}`)
    await p.context().close()
  }
  await b.close(); console.log(Object.keys(T).length - bad, 'pass,', bad, 'fail'); process.exitCode = bad ? 1 : 0
})()
