/**
 * Opening the app on a phone and on a computer with a slow connection: the home screen with grey shapes at once, then the mails; never a white page,
 * the logo page or "nothing here" in between, and nothing at the top jumps.
 *   NODE_PATH=$(npm root -g) node audit/tools/start.cjs <url> [folder for pictures]
 */
const { chromium, devices } = require('playwright'), fs = require('fs'), path = require('path')
const url = process.argv[2], shots = process.argv[3]
const src = fs.readFileSync(path.join(__dirname, 'sending.cjs'), 'utf8')
const { Gmail, json } = new Function('Buffer', src.slice(src.indexOf('const ME'), src.indexOf('/** Our server')) + ';return { Gmail, json }')(Buffer)
const ME = 'ann@pivotscl.com', A = '11111111-1111-4111-8111-111111111111', B = '22222222-2222-4222-8222-222222222222'
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
/** What is on the screen in every picture; only changes are kept. */
const watch = () => {
  const seen = (window.__seen = []); let was = ''
  const soft = (window.__soft = { blink: false, snap: null }); let full = false
  const look = () => {
    const shown = (e) => { let o = 1; for (let x = e; x; x = x.parentElement) o *= +getComputedStyle(x).opacity; return o }
    const sk = document.querySelector('.skel-row:nth-child(5)'), r0 = document.querySelector('.row, .pr-face')
    if (sk && !r0) { const o = shown(sk); if (o > 0.95) full = true; else if (full && o < 0.6) soft.blink = true } // the grey shapes came in twice
    if (r0 && soft.snap === null) soft.snap = shown(r0) > 0.6 // the mails were there in one blow
    const q = (s) => document.querySelector(s), top = q('.ph-mail .ph-logo, .side-logo')?.getBoundingClientRect(), list = q('.ph-listbox, .workspace > .list')?.getBoundingClientRect()
    const f0 = q('#pm-first'), bg = f0 && getComputedStyle(f0).display !== 'none' ? getComputedStyle(f0).backgroundColor : document.body ? getComputedStyle(document.body).backgroundColor : '' // (the first picture, before the style sheet)
    const now = [q('.splash') ? 'logo page' : q('.pr, .row') ? 'mails' : /inbox|folder/.test(q('.scene')?.dataset.kind) && q('.skel-row') ? 'EMPTY-PICTURE' : q('.ph-empty, .list .empty') ? 'NOTHING HERE' : q('.ph-opening') && bg !== 'rgb(228, 233, 240)' ? 'ON-WHITE' : q('.ph-skel, .skel-row') ? 'shapes' : q('.hp') ? 'homepage' : q('#root') && !q('#root').children.length ? (bg === 'rgb(228, 233, 240)' ? 'ground' : 'WHITE') : '-', top ? `${Math.round(top.x)},${Math.round(top.y)}` : '', list ? Math.round(list.y) : ''].join(' ')
    if (q('#root') && now !== was) seen.push([Math.round(performance.now()), (was = now)]); requestAnimationFrame(look)
  }
  requestAnimationFrame(look)
}
;(async () => {
  const b = await chromium.launch({ channel: 'chromium' }); let bad = 0
  const { defaultBrowserType: _, ...d } = devices['iPhone 14']
  const open = async (name, { home, signed = true, mails = true, boxes = 2, slow = 700, want, times = 1, wide }) => {
    const c = await b.newContext({ ...(wide ? { viewport: { width: 1440, height: 900 } } : d), deviceScaleFactor: shots ? 1.5 : 1, serviceWorkers: 'block' }), g = new Gmail(); if (!mails) g.msgs.clear()
    if (home !== undefined) await c.addInitScript((h) => { if (!sessionStorage.x) { sessionStorage.x = 1; if (h) localStorage.setItem('pm.home', h); localStorage.setItem('pm.lastuser', 'ann@pivotscl.com') } }, home)
    await c.addInitScript(watch)
    const box = (id, email, n, kind) => ({ id, email, name: n, company: 'scl', kind, status: 'active', syncWindowDays: 90 }), empty = new Gmail(); empty.msgs.clear()
    await c.route('**/api/**', async (r) => { const p = new URL(r.request().url()).pathname; await wait(slow)
      if (p === '/api/auth/config') return json(r, { configured: true, company: 'scl', companies: [] })
      if (p === '/api/auth/session') return json(r, { user: signed ? { email: ME, name: 'Ann Lee', company: 'scl', role: 'staff' } : null })
      if (p === '/api/accounts') return signed ? json(r, { configured: true, accounts: [box(A, ME, 'Ann', 'personal'), box(B, 'desk@pivotscl.com', 'Desk', 'shared')].slice(0, boxes) }) : json(r, { error: 'signin' }, 401)
      if (p === '/api/accounts/token') return json(r, { accessToken: r.request().url().includes('2222') ? 'y' : 'x', expiresAt: Date.now() + 3e6, email: ME })
      return json(r, {}) })
    await c.route('https://gmail.googleapis.com/**', async (r) => { await wait(slow / 2); return (/ y$/.test(r.request().headers().authorization || '') ? empty : g).handle(r) }); await c.route(/open-meteo|people\.googleapis/, (r) => r.abort())
    const p = await c.newPage(); p.setDefaultTimeout(8000); const errs = []; p.on('pageerror', (e) => errs.push(e.message))
    try {
      for (let i = 0; i < times; i++) await p.goto(url, { waitUntil: 'commit' }), i < times - 1 && (await p.locator('.pr, .row').first().waitFor(), await wait(1500))
      if (shots) for (let i = 0; i < 60; i++) { if (await p.locator('.pr, .row').count()) break; if (i === 12) await p.screenshot({ path: `${shots}/${name[0]}-0.png` }); await wait(60) }
      if (shots && mails) for (let i = 1; i < 5; i++) await p.screenshot({ path: `${shots}/${name[0]}-${i}.png` })
      await wait(shots ? 800 : 5200)
      const seen = await p.evaluate(() => window.__seen), kinds = seen.map((x) => x[1].replace(/ .*$/, '')).filter((x, i, a) => x !== a[i - 1])
      const heads = new Set(seen.map((x) => /(\d+,\d+)/.exec(x[1])?.[1]).filter(Boolean)), ys = seen.map((x) => Number(/,\d+ (\d+)$/.exec(x[1])?.[1])).filter(Boolean)
      const calm = heads.size <= 1 && ys.every((y, i) => !i || y <= ys[i - 1]) // the sheet rises once, the top stands still
      const soft = await p.evaluate(() => window.__soft), hard = times === 1 && mails && signed && (soft.blink || soft.snap)
      const good = !errs.length && !hard && want.test(kinds.join('>')) && calm; if (!good) bad++
      console.log(good ? 'PASS' : 'FAIL', name, '|', kinds.join(' > '), hard ? `NOT SOFT ${JSON.stringify(soft)}` : '', calm ? '' : 'JUMPS ' + ys.join(' '), 'mails after', seen.find((x) => x[1].startsWith('mails'))?.[0] ?? '-', errs[0] ?? '')
    } catch (e) { bad++; console.log('FAIL', name, e.message.split('\n')[0]) }
    await c.close()
  }
  await Promise.all([
    open('1 signed in before, slow', { home: 'many', want: /^(ground>)?shapes>mails$/ }),
    open('2 one mailbox', { home: 'one', boxes: 1, want: /^(ground>)?shapes>mails$/ }),
    open('3 the second time, mails kept on the phone', { times: 2, want: /^(ground>)?shapes>mails$/ }),
    open('4 an empty inbox', { home: 'many', mails: false, want: /^(ground>)?shapes>NOTHING$/ }),
    open('5 never signed in', { signed: false, want: /logo>(->)?homepage$/ }),
    open('7 first time after this update', { home: '', want: /^(ground>)?shapes>mails$/ }),
    open('8 on a computer', { wide: true, home: 'many', want: /^(ground>|-\>)?shapes>mails$/ }),
    open('9 on a computer, an empty inbox', { wide: true, home: 'many', mails: false, want: /^(ground>)?shapes>NOTHING$/ }),
    open('6 signed out elsewhere', { home: 'many', signed: false, want: /^(ground>)?shapes>/ }),
  ])
  await b.close(); console.log(bad ? `${bad} fail` : 'all pass'); process.exitCode = bad ? 1 : 0
})()
