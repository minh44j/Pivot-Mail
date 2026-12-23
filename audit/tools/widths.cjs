/**
 * Every main screen at six widths, light and dark: nothing cut off, nothing over the edge, one row of buttons.
 *   NODE_PATH=$(npm root -g) node audit/tools/widths.cjs <url> <out folder>
 */
const { chromium } = require('playwright'); const { STATES } = require('./crawl.cjs')
const [url, out] = process.argv.slice(2); require('fs').mkdirSync(out, { recursive: true })
const W = [[1920, 1080], [1440, 900], [1366, 768], [1024, 768], [768, 1024], [390, 844]], N = ['list', 'read', 'compose', 'settings-general', 'performance', 'signin']
const you = async (p) => { await p.locator('.ph-tabs button').last().click(); await p.waitForTimeout(300) }
const PHONE = {
  read: (p) => p.locator('.pr-main').nth(1).click(), compose: (p) => p.locator('.ph-new').click(),
  'settings-general': async (p) => { await you(p); await p.getByText('Settings', { exact: true }).click() },
  performance: async (p) => { await you(p); await p.getByText('Staff performance').click() },
}
;(async () => {
  const b = await chromium.launch(), q = W.flatMap((w) => N.map((n) => [w, n])), bad = []
  await Promise.all(Array.from({ length: 6 }, async () => { while (q.length) {
    const [[width, height], n] = q.shift(), [, wide, o = {}] = STATES[n], act = (width < 900 && PHONE[n]) || wide
    const p = await b.newPage({ viewport: { width, height } }); p.setDefaultTimeout(4000)
    p.on('pageerror', (e) => bad.push(`${n} ${width}: ${e.message}`))
    await p.goto(url + (o.hash ?? '#demo')); await p.waitForTimeout(800)
    try { if (act) await act(p) } catch (e) { bad.push(`${n} ${width}: could not open (${e.message.split('\n')[0]})`) }
    await p.waitForTimeout(850)
    await p.screenshot({ path: `${out}/${n}-${width}.jpg`, type: 'jpeg', quality: 80 })
    for (const x of await p.evaluate(() => {
      const r = []; if (document.documentElement.scrollWidth > innerWidth) r.push('page scrolls sideways')
      const vis = (e) => { const c = e.getBoundingClientRect(); return c.width > 0 && c.height > 0 && getComputedStyle(e).visibility !== 'hidden' }
      for (const e of document.querySelectorAll('button, input, select, a')) { if (!vis(e) || e.closest('[class*=scroll], .ph-chips, [inert], .settings-nav, .rail-accounts, thead')) continue; const c = e.getBoundingClientRect(); if (c.right > innerWidth + 1 || c.left < -1) r.push('off the edge: ' + (e.getAttribute('aria-label') || e.className)) }
      for (const s of ['.reader-actions', '.composer-bar', '.format-bar']) for (const e of document.querySelectorAll(s)) if (vis(e)) { const t = [...e.querySelectorAll('button')].filter(vis).map((x) => { const c = x.getBoundingClientRect(); return (c.top + c.bottom) / 2 }); if (Math.max(...t) - Math.min(...t) > 6) r.push(s + ' on two rows'); if (e.scrollWidth > e.clientWidth + 1) r.push(s + ' cut off') }
      for (const e of document.querySelectorAll('button span, h1, h2')) if (vis(e) && !e.closest('.list, .folders, .composer-head') && e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflow === 'hidden') r.push('words cut: ' + e.textContent.slice(0, 30))
      return r })) bad.push(`${n} ${width}: ${x}`)
    await p.close() } }))
  await b.close(); console.log(W.length * N.length, 'views,', bad.length, 'problems'); bad.forEach((x) => console.log(' ', x))
})()
