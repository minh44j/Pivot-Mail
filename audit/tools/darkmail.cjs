/**
 * Mail in dark mode: one switch, and the words readable (his report 2027-01-02: "dark mode making the texts dark ... can we make it into one?").
 * Also a mail that brings dark-mode colours of its own.   NODE_PATH=$(npm root -g) node audit/tools/darkmail.cjs <url>
 */
const { chromium, devices } = require('playwright')
const { ME, ACC, J, Gmail } = require('./pretend-gmail.cjs')
const url = process.argv[2]
const LINE = 'These words must be readable in every theme, also at night.'
const MAILS = {
  'a plain mail': `<div style="color:#333333;font-size:20px"><p>${LINE}</p><p>${LINE}</p></div>`,
  'a mail with its own dark colours': `<html><head><style>.t{color:#333333;font-size:20px}@media (prefers-color-scheme: dark){.t{color:#ededed !important}}</style></head><body><div class="t"><p>${LINE}</p><p>${LINE}</p></div></body></html>`,
}
let bad = 0
;(async () => {
  const b = await chromium.launch()
  for (const [kind, o] of [['computer', { viewport: { width: 1440, height: 900 } }], ['phone', devices['iPhone 14']]]) {
    for (const [name, html] of Object.entries(MAILS)) {
      for (const theme of ['light', 'dark']) {
        const label = `${kind}, ${theme}: ${name}`
        const c = await b.newContext({ ...o, serviceWorkers: 'block', colorScheme: theme }), g = new Gmail(), full = g.full.bind(g)
        g.full = (m) => { const r = full(m); r.payload.mimeType = 'text/html'; r.payload.body = { size: html.length, data: Buffer.from(html).toString('base64url') }; return r }
        g.msgs.clear(); g.msgs.set('m1', { id: 'm1', threadId: 't1', labelIds: ['INBOX'], at: Date.now() - 1000, subject: 'Night mail' })
        await c.addInitScript((t) => { localStorage.setItem('pm.lastuser', 'ann@pivotscl.com'); localStorage.setItem('pm.theme.pearl', t); localStorage.setItem('pm.look', 'pearl'); localStorage.setItem('pm.darkMail', t === 'dark' ? '1' : '0') }, theme)
        await c.route('**/api/**', (r) => { const p = new URL(r.request().url()).pathname
          if (p === '/api/auth/config') return J(r, { configured: true, company: 'scl', companies: [] })
          if (p === '/api/auth/session') return J(r, { user: { email: ME, name: 'Ann', company: 'scl', role: 'staff' } })
          if (p === '/api/accounts') return J(r, { configured: true, accounts: [{ id: ACC, email: ME, name: 'Ann', company: 'scl', kind: 'personal', status: 'active', syncWindowDays: 90 }] })
          if (p === '/api/accounts/token') return J(r, { accessToken: 'x', expiresAt: Date.now() + 3e6, email: ME })
          return J(r, {}) })
        await c.route('https://gmail.googleapis.com/**', (r) => g.handle(r))
        await c.route(/open-meteo|people\.googleapis/, (r) => r.abort())
        const p = await c.newPage(); p.setDefaultTimeout(12000)
        try {
          await p.goto(url); await p.locator(kind === 'phone' ? '.pr' : '.list .row').first().click()
          const frame = p.locator('iframe.html-frame').first(); await frame.waitFor(); await p.frameLocator('iframe.html-frame').first().getByText(LINE).first().waitFor(); await p.waitForTimeout(900)
          const png = (await frame.screenshot({ path: `${process.env.SHOTS || require('os').tmpdir()}/dark-${kind}-${theme}-${name.split(' ').pop()}.png` })).toString('base64')
          const look = await p.evaluate(async (data) => { const i = new Image(); i.src = 'data:image/png;base64,' + data; await i.decode(); const k = document.createElement('canvas'); k.width = i.width; k.height = i.height; const x = k.getContext('2d'); x.drawImage(i, 0, 0)
            const d = x.getImageData(0, 0, k.width, k.height).data, L = []; for (let n = 0; n < d.length; n += 4) L.push(0.2126 * d[n] + 0.7152 * d[n + 1] + 0.0722 * d[n + 2]); L.sort((a, z) => a - z)
            const ground = L[L.length >> 1], far = Math.abs(L[Math.floor(L.length * 0.02)] - ground) > Math.abs(L[Math.floor(L.length * 0.98)] - ground) ? L[Math.floor(L.length * 0.02)] : L[Math.floor(L.length * 0.98)]; return { ground: Math.round(ground), ink: Math.round(far) } }, png)
          const switches = await p.getByRole('button', { name: /background for mail/i }).count()
          const why = Math.abs(look.ink - look.ground) < 110 ? 'words hard to read' : theme === 'dark' && look.ground > 90 ? 'a white sheet in dark mode' : theme === 'light' && look.ground < 200 ? 'not white in light mode' : switches ? 'a second dark switch' : ''
          if (why) { bad++; console.log('FAIL', label, '-', why, JSON.stringify(look)) } else console.log('PASS', label, JSON.stringify(look))
        } catch (e) { bad++; console.log('FAIL', label, '-', e.message.split('\n')[0]) }
        await c.close()
      }
    }
  }
  await b.close(); console.log(bad ? `${bad} fail` : 'all pass'); process.exitCode = bad ? 1 : 0
})()
