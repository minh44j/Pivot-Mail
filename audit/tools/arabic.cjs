/** Arabic while writing: shown in our font whatever font the text names, and nothing of that in the mail itself.
 *   NODE_PATH=$(npm root -g) node audit/tools/arabic.cjs <url> [picture.png] */
const { chromium } = require('playwright')
const url = process.argv[2], shot = process.argv[3]
let bad = 0; const ok = (n, c, x = '') => { if (!c) bad++; console.log(c ? 'PASS' : 'FAIL', n, c ? '' : JSON.stringify(x)) }
;(async () => {
  const b = await chromium.launch(), c = await b.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 }), p = await c.newPage(); await c.route(/open-meteo/, (r) => r.abort())
  const cdp = await c.newCDPSession(p); await cdp.send('DOM.enable'); await cdp.send('CSS.enable')
  /** The fonts the browser really drew this element with */
  const fonts = async (sel) => { const { root } = await cdp.send('DOM.getDocument', { depth: 0 }); const { nodeId } = await cdp.send('DOM.querySelector', { nodeId: root.nodeId, selector: sel }); return (await cdp.send('CSS.getPlatformFontsForNode', { nodeId })).fonts.map((f) => f.familyName) }
  const kufi = (l) => l.some((f) => /Kufi/i.test(f))
  await p.goto(url + '#demo'); await p.locator('.nm-btn').click(); await p.locator('.editor').click({ position: { x: 20, y: 10 } })
  const paste = (html) => p.locator('.editor').evaluate((e, h) => { const d = new DataTransfer(); d.setData('text/html', h); d.setData('text/plain', 'x'); e.dispatchEvent(new ClipboardEvent('paste', { clipboardData: d, bubbles: true, cancelable: true })) }, html)
  await p.keyboard.type('السلام عليكم'); await p.waitForTimeout(500)
  ok('typed Arabic is in our font', kufi(await fonts('.editor')) || kufi(await fonts('.editor > *')), await fonts('.editor'))
  await p.keyboard.press('Enter')
  await paste('<p id="a" style="font-family: Calibri, sans-serif">السادة <b>المحترمين</b> CR 7034458500</p><p><font face="Tahoma">هيئة الزكاة</font></p><p style="font-family: &quot;Times New Roman&quot;, serif">الموافقة الخطية</p><p style="font-family: Georgia">Kind regards</p>')
  await p.waitForTimeout(600)
  for (const [n, t] of [['text pasted with a font of its own', 'السادة'], ['an old <font> mark', 'هيئة'], ['a font name in quotes', 'الموافقة']]) {
    await p.evaluate((w) => { document.querySelectorAll('#probe').forEach((x) => x.removeAttribute('id')); const e = [...document.querySelectorAll('.editor *')].filter((x) => x.textContent.includes(w)).at(-1); e.id = 'probe' }, t); await p.waitForTimeout(150)
    ok(n, kufi(await fonts('#probe')), await fonts('#probe'))
  }
  await p.evaluate(() => { document.querySelectorAll('#probe').forEach((x) => x.removeAttribute('id')); [...document.querySelectorAll('.editor p')].find((x) => x.textContent === 'Kind regards').id = 'probe' }); await p.waitForTimeout(150)
  ok('English keeps its own font', !kufi(await fonts('#probe')) && /^Georgia/.test((await p.locator('#probe').getAttribute('style')).replace('font-family: ', '')), await fonts('#probe'))
  await paste('<p style="font-family: &quot;Noto Kufi Arabic&quot;, Georgia">من بريد آخر</p>'); await p.waitForTimeout(300)
  const html = await p.locator('.editor').innerHTML(); ok('the mail itself does not name our font', !/Kufi/i.test(html), html.slice(0, 300))
  if (shot) await p.screenshot({ path: shot })
  await b.close(); console.log(bad ? `${bad} fail` : 'all pass'); process.exitCode = bad ? 1 : 0
})()
