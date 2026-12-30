// A new person's first page (signed in, no mailbox yet): it fills the screen, Connect is in sight, the pictures are there, a failed
// try says why and stays. Until 2026-12-28 it was a white strip 12px high and nobody had looked.
// NODE_PATH=$(npm root -g) node audit/tools/welcome.cjs http://localhost:4173/ [folder for pictures]
const { chromium, devices } = require('playwright')
const url = process.argv[2] || 'http://localhost:4173/', dir = process.argv[3]
const bad = []
const ok = (n, c, d = '') => { console.log(`${c ? 'PASS' : 'FAIL'} ${n}${c ? '' : ' ' + d}`); if (!c) bad.push(n) }
const lum = (c) => { const [r, g, b] = c.match(/[\d.]+/g).map(Number).map((v) => (v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4); return 0.2126 * r + 0.7152 * g + 0.0722 * b }
const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05) }
;(async () => {
  const b = await chromium.launch({ channel: 'chromium' })
  const go = async (n, o, { look, theme, q = '', dialog } = {}) => {
    const c = await b.newContext({ ...o, serviceWorkers: 'block' })
    await c.addInitScript(([l, t]) => { if (l) { localStorage['pm.look'] = l; localStorage['pm.home'] = 'many' } if (t) localStorage['pm.theme'] = t }, [look, theme])
    const j = (r, x) => r.fulfill({ contentType: 'application/json', body: JSON.stringify(x) })
    await c.route('**/api/**', (r) => {
      const p = new URL(r.request().url()).pathname
      return p === '/api/auth/config' ? j(r, { configured: true, company: 'scl', companies: [] })
        : p === '/api/auth/session' ? j(r, { user: { email: 'sara.haddad@pivotscl.com', name: 'Sara Haddad', company: 'scl', role: 'staff' } })
        : p === '/api/accounts' ? j(r, { configured: true, accounts: [] }) : j(r, {})
    })
    const p = await c.newPage(); const errs = []
    p.on('pageerror', (e) => errs.push(e.message))
    await p.goto(url + q)
    await p.locator('.welcome-main').waitFor({ timeout: 15000 }).catch(() => {}); await p.waitForTimeout(2000)
    const m = await p.evaluate(() => {
      const box = (s) => { const r = document.querySelector(s)?.getBoundingClientRect(); return r ? { x: r.x, y: r.y, w: r.width, h: r.height, b: r.bottom } : null }
      const g = document.querySelector('.wl-go'), s = g && getComputedStyle(g)
      return { page: box('.welcome-main'), go: box('.wl-go'), pics: [...document.querySelectorAll('.cg-pic')].filter((e) => e.offsetHeight > 120).length, wide: document.documentElement.scrollWidth, missed: !!document.querySelector('.missed'), problem: document.querySelector('.wl-problem')?.textContent || '', fg: s?.color, bg: s?.backgroundColor }
    })
    const v = p.viewportSize()
    ok(`${n}: the page fills the screen`, m.page && m.page.h > v.height * 0.8, JSON.stringify(m.page))
    ok(`${n}: Connect is in sight and readable`, m.go && m.go.b < v.height && m.go.h >= 44 && contrast(m.fg, m.bg) > 7, JSON.stringify(m.go))
    ok(`${n}: three pictures, nothing wider than the screen`, m.pics === 3 && m.wide <= v.width, `${m.pics} ${m.wide}`)
    if (q) ok(`${n}: a failed try says why, and stays`, /tick every box/.test(m.problem) && m.missed, m.problem)
    if (dir) await p.screenshot({ path: `${dir}/${n}.png` })
    if (dialog) {
      await p.locator('.wl-link').click(); await p.locator('.co-card').first().click(); await p.waitForTimeout(1900)
      const d = await p.evaluate(() => { const o = document.querySelector('.cn-modal .modal-body .muted'), s = getComputedStyle(o), a = document.querySelector('.cn-modal .si-google').getBoundingClientRect(); return { fg: s.color, bg: getComputedStyle(document.querySelector('.cn-modal')).backgroundColor, pics: document.querySelectorAll('.cn-modal .cg-pic').length, bottom: a.bottom } })
      ok(`${n}: Add account shows the two pictures, its words can be read`, d.pics === 2 && contrast(d.fg, d.bg) > 4.5, JSON.stringify(d))
      ok(`${n}: Add account keeps "Continue with Google" in sight`, d.bottom <= v.height, JSON.stringify(d))
      if (dir) await p.screenshot({ path: `${dir}/${n}-add.png` })
    }
    ok(`${n}: no errors`, !errs.length, errs.join(' | '))
    await c.close()
  }
  const { defaultBrowserType: _, ...ip } = devices['iPhone 14']
  const V = (width, height) => ({ viewport: { width, height } })
  await Promise.all([go('computer', V(1791, 833), { dialog: true }), go('laptop', V(1280, 720), { q: '?connect_error=scope', dialog: true }), go('phone', { ...ip, deviceScaleFactor: 1 }, { dialog: true })])
  await Promise.all([go('night-dark', V(1440, 900), { look: 'night', theme: 'dark', dialog: true }), go('pearl', V(1440, 900), { look: 'pearl' }), go('phone-again', { ...ip, deviceScaleFactor: 1 }, { q: '?connect_error=scope' })])
  await b.close()
  console.log(bad.length ? `${bad.length} FAILED` : 'ALL PASSED')
  process.exit(bad.length ? 1 : 0)
})()
