// The pictures of the app on the homepage (web/src/home): the real screens with the sample mails.
// node audit/tools/homeshots.cjs http://localhost:4599/ web/public/shots   (then: git diff the pictures; run again when the look changes)
const { chromium, devices } = require('playwright')
const { execFileSync } = require('node:child_process')
const [url, out] = process.argv.slice(2)
const names = { 'Your Name': 'Sales Desk', Staff: 'Layla Haddad' }
const dress = (p) => p.evaluate((names) => {
  const w = document.createTreeWalker(document.body, 4); let n
  while ((n = w.nextNode())) for (const [a, b] of Object.entries(names)) if (n.data.trim() === a) n.data = n.data.replace(a, b)
  document.querySelectorAll('.rail-acc span').forEach((e) => { if (e.textContent === 'Y') e.textContent = 'S' })
  document.querySelectorAll('.tp-avatar-icon').forEach((e) => { e.textContent = 'LH' })
  document.querySelectorAll('.preview-note').forEach((e) => e.remove())
  document.querySelectorAll('.list-foot .grow').forEach((e) => { e.textContent = e.textContent.replace(' · sample data', '') })
  document.activeElement?.blur()
}, names)
;(async () => {
  const b = await chromium.launch()
  const shot = async (p, name, opt) => { await p.mouse.move(2, 2); await p.waitForTimeout(700); await dress(p); await p.screenshot({ path: `${out}/${name}.png`, ...opt }); execFileSync('python3', ['-c', `from PIL import Image;Image.open('${out}/${name}.png').convert('RGB').save('${out}/${name}.webp',quality=84,method=6)`]); execFileSync('rm', [`${out}/${name}.png`]) }
  // Pearl: the page they stand on is plain white
  const open = async (o, look = 'pearl') => { const c = await b.newContext({ deviceScaleFactor: 2, ...o }); await c.addInitScript((l) => { localStorage['pm.look'] = l; localStorage['pm.home'] = 'many' }, look); const p = await c.newPage(); await p.goto(url + '#demo'); await p.locator('.row, .pr').first().waitFor(); return p }
  const wide = async () => {
    const p = await open({ viewport: { width: 1280, height: 800 } })
    await p.locator('.row').nth(1).click(); await shot(p, 'read')
    await p.locator('.reader-foot .ra-reply').first().click(); await p.locator('.editor').waitFor(); await p.waitForTimeout(500)
    await p.locator('.editor').click({ position: { x: 30, y: 14 } }); await p.keyboard.type('Dear Priya,\n\nThank you. The quotation for 12 passengers will be with you today.')
    await shot(p, 'write'); const c = await p.locator('.composer').boundingBox(); await shot(p, 'part-write', { clip: { x: c.x, y: c.y, width: c.width, height: 500 } })
  }
  const find = async () => {
    const p = await open({ viewport: { width: 1280, height: 800 } })
    await p.locator('.list-top input').click(); await p.keyboard.type('horizon'); await p.waitForTimeout(500); await p.locator('.row').first().click(); await shot(p, 'search')
    const s = await p.locator('.workspace > .list').boundingBox(); await shot(p, 'part-find', { clip: { x: s.x, y: 0, width: 700, height: 450 } })
  }
  const dark = async () => {
    const p = await open({ viewport: { width: 1280, height: 800 } }, 'graphite')
    await p.locator('.row').nth(3).click(); await shot(p, 'dark')
  }
  const boxes = async () => {
    const p = await open({ viewport: { width: 1280, height: 800 } })
    await p.locator('.row').nth(3).click(); await shot(p, 'part-boxes', { clip: { x: 0, y: 0, width: 700, height: 450 } })
  }
  const phone = async () => { const p = await open({ ...devices['iPhone 15'], deviceScaleFactor: 2, viewport: { width: 390, height: 760 } }); await shot(p, 'phone') }
  await Promise.all([wide(), find(), dark(), boxes(), phone()]); await b.close()
})()
