/**
 * Alerts on a phone: turned on and off, per mailbox, a real push into the background helper (public/sw.js), and the tap on it.
 *   NODE_PATH=$(npm root -g) node audit/tools/alerts.cjs <url>
 */
const { chromium, devices } = require('playwright'), fs = require('fs'), path = require('path')
const url = process.argv[2], only = process.argv[3]
const src = fs.readFileSync(path.join(__dirname, 'sending.cjs'), 'utf8')
const { Gmail, json } = new Function('Buffer', src.slice(src.indexOf('const ME'), src.indexOf('/** Our server')) + ';return { Gmail, json }')(Buffer)
const ME = 'ann@pivotscl.com', A = '11111111-1111-4111-8111-111111111111', B = '22222222-2222-4222-8222-222222222222'
const ok = (c, m) => { if (!c) throw new Error(m) }
const until = async (f, m, ms = 6000) => { for (const e = Date.now() + ms; Date.now() < e; ) { if (await f()) return; await new Promise((r) => setTimeout(r, 80)) } throw new Error(m) }
/** The push service is the browser maker's own; here signing up with it is pretended, everything else is real. */
const pretend = () => {
  if (!('PushManager' in window)) return
  let sub = JSON.parse(localStorage.getItem('fake.sub') || 'null')
  const obj = (s) => s && { endpoint: s.endpoint, options: { applicationServerKey: Uint8Array.from(s.key).buffer }, toJSON: () => ({ endpoint: s.endpoint, keys: { p256dh: 'p'.repeat(20), auth: 'a'.repeat(20) } }), unsubscribe: async () => { sub = null; localStorage.removeItem('fake.sub'); return true } }
  PushManager.prototype.getSubscription = async () => obj(sub)
  PushManager.prototype.subscribe = async (o) => { if (!o.userVisibleOnly) throw new Error('x'); sub = { endpoint: 'https://web.push.apple.com/fake', key: [...new Uint8Array(o.applicationServerKey)] }; localStorage.setItem('fake.sub', JSON.stringify(sub)); return obj(sub) }
}
const you = async (p) => { await p.locator('.ph-tabs button').last().tap(); await p.waitForTimeout(300); await p.locator('.ph-youpage').getByText('Alerts on this phone').tap(); await p.waitForTimeout(600) }
const sw = (p, t) => p.locator('.ph-over button[role=switch]', { hasText: t }).first()
const on = async (p, s) => { await you(p); await sw(p, 'New mail').tap(); await until(async () => (await sw(p, 'New mail').getAttribute('aria-checked')) === 'true', 'did not turn on'); ok(s.asked.at(-1).do === 'alerts-on', 'server not told') }
const helper = async (p) => { await until(() => p.context().serviceWorkers().length > 0, 'no helper', 9000); return p.context().serviceWorkers()[0] }
const T = {
  'turned on, tested, one mailbox off, turned off': async (p, s) => { await on(p, s); await p.getByText('Send a test alert').tap(); await until(() => s.asked.at(-1).do === 'alerts-test', 'no test'); await p.locator('.status-card', { hasText: 'arrives in a few seconds' }).waitFor(); await sw(p, 'Desk').tap(); await until(() => s.asked.at(-1).muted?.[0] === B, 'mailbox not muted'); await p.reload(); await p.locator('.pr').first().waitFor(); await until(() => s.asked.filter((x) => x.do === 'alerts-on').length >= 3 && s.asked.at(-1).muted?.[0] === B, 'not refreshed at the next start, or the choice was lost'); await you(p); ok((await sw(p, 'Desk').getAttribute('aria-checked')) === 'false', 'choice not shown'); await sw(p, 'New mail').tap(); await until(() => s.asked.at(-1).do === 'alerts-off', 'server not told'); ok(await p.evaluate(() => !localStorage.getItem('fake.sub')), 'phone still signed up') },
  'blocked in the phone, then allowed there: the switch wakes up': async (p) => { await you(p); await p.evaluate(() => { Object.defineProperty(Notification, 'permission', { configurable: true, get: () => 'denied' }); document.dispatchEvent(new Event('visibilitychange')) }); await p.getByText('Blocked. Allow notifications').waitFor(); await p.evaluate(() => { Object.defineProperty(Notification, 'permission', { configurable: true, get: () => 'default' }); document.dispatchEvent(new Event('visibilitychange')) }); await until(async () => !(await sw(p, 'New mail').isDisabled()), 'still blocked') },
  'the server says no: stays off and says so': async (p, s) => { s.no = true; await you(p); await sw(p, 'New mail').tap(); await p.locator('.status-card', { hasText: 'Could not turn on alerts' }).waitFor(); ok((await sw(p, 'New mail').getAttribute('aria-checked')) === 'false', 'shows on') },
  'sign out ends the alerts': async (p, s) => { await on(p, s); await p.locator('.ph-over').getByLabel('Back').tap(); await p.waitForTimeout(600); await p.getByText('Sign out', { exact: true }).tap(); await until(() => s.asked.at(-1).do === 'alerts-off', 'alerts left on'); await p.waitForTimeout(1500); await p.waitForLoadState(); ok(await p.evaluate(() => !localStorage.getItem('fake.sub')), 'phone still signed up') },
  'an alert arrives and shows; a tap opens that mail': async (p, s, g) => {
    const w = await helper(p); await p.waitForTimeout(500); const id = [...g.msgs.keys()][1], subject = 'Client mail 1'
    const cdp = await p.context().newCDPSession(p); let reg; cdp.on('ServiceWorker.workerRegistrationUpdated', (e) => (reg = e.registrations.at(-1) ?? reg)); await cdp.send('ServiceWorker.enable'); await until(() => reg, 'no registration')
    await cdp.send('ServiceWorker.deliverPushMessage', { origin: new URL(url).origin, registrationId: reg.registrationId, data: JSON.stringify({ title: 'Sara', body: `${subject}\nHello`, tag: `mail-${id}`, url: `/?open=${A}:${id}` }) })
    let shown; await until(async () => (shown = await w.evaluate(async () => (await self.registration.getNotifications()).map((n) => [n.title, n.body, n.tag])).catch(() => [])).length === 1, 'not shown'); ok(shown[0][0] === 'Sara' && shown[0][1].startsWith(subject), JSON.stringify(shown))
    await w.evaluate(async () => { const [n] = await self.registration.getNotifications(); self.dispatchEvent(new NotificationEvent('notificationclick', { notification: n })) }).catch(() => {})
    await until(async () => (await p.locator('.phone-app').getAttribute('data-view')) === 'read' && (await p.locator('.ph-subject').innerText()).includes(subject), 'the mail did not open')
  },
  'the tap that starts Pivot Mail opens the mail, and the address is clean': async (p, s, g) => { const id = [...g.msgs.keys()][2]; await p.goto(`${url}?open=${A}:${id}`); await until(async () => (await p.locator('.ph-subject').innerText().catch(() => '')).includes('Client mail 2'), 'not opened', 15000); ok(!p.url().includes('open='), p.url()); await p.getByLabel('Back to list').tap(); await p.waitForTimeout(500); ok((await p.locator('.phone-app').getAttribute('data-view')) === 'list', 'Back did not return') },
  'a strange address does nothing': async (p) => { await p.goto(`${url}?open=javascript:alert(1)`); await p.locator('.pr').first().waitFor(); await p.waitForTimeout(600); ok((await p.locator('.phone-app').getAttribute('data-view')) === 'list', 'opened something') },
  'iPhone in Safari: says to add it to the Home Screen': async (p) => { await you(p); ok(await p.getByText('Add Pivot Mail to your Home Screen first').isVisible(), 'not said'); ok(await sw(p, 'New mail').isDisabled(), 'can be pressed') },
}
;(async () => {
  const b = await chromium.launch({ channel: 'chromium' }); let bad = 0; const q = Object.keys(T).filter((n) => !only || n.includes(only))
  const run = async (n) => {
    const ios = n.startsWith('iPhone'), { defaultBrowserType: _, ...d } = devices[ios ? 'iPhone 14' : 'Pixel 7']
    const c = await b.newContext({ ...d, deviceScaleFactor: 1, permissions: ['notifications'] }), g = new Gmail(), s = { asked: [], no: false }
    await c.addInitScript(() => localStorage.setItem('pm.lastuser', 'ann@pivotscl.com')); if (!n.startsWith('an alert')) await c.addInitScript(pretend)
    const box = (id, email, name, kind) => ({ id, email, name, company: 'scl', kind, status: 'active', syncWindowDays: 90 }), empty = new Gmail(); empty.msgs.clear()
    await c.route('**/api/**', (r) => { const p = new URL(r.request().url()).pathname
      if (p === '/api/auth/config') return json(r, { configured: true, company: 'scl', companies: [] })
      if (p === '/api/auth/session') return json(r, { user: { email: ME, name: 'Ann Lee', company: 'scl', role: 'staff' } })
      if (p === '/api/accounts') return json(r, { configured: true, accounts: [box(A, ME, 'Ann', 'personal'), box(B, 'desk@pivotscl.com', 'Desk', 'shared')] })
      if (p === '/api/accounts/token') return json(r, { accessToken: r.request().url().includes('2222') ? 'y' : 'x', expiresAt: Date.now() + 3e6, email: ME })
      if (p === '/api/away') { if (r.request().method() === 'GET') return json(r, { key: Buffer.alloc(65, 4).toString('base64url'), sends: [] }); const x = JSON.parse(r.request().postData()); s.asked.push(x); return s.no ? json(r, { error: 'invalid' }, 400) : json(r, { ok: true }) }
      return json(r, {}) })
    await c.route('https://gmail.googleapis.com/**', (r) => (/ y$/.test(r.request().headers().authorization || '') ? empty : g).handle(r)); await c.route(/open-meteo|people\.googleapis/, (r) => r.abort())
    const p = await c.newPage(); p.setDefaultTimeout(6000); const errs = []; p.on('pageerror', (e) => errs.push(e.message))
    try { await p.goto(url); await p.locator('.pr').first().waitFor({ timeout: 10000 }); await p.waitForTimeout(500); await T[n](p, s, g); if (errs.length) throw new Error('script error ' + errs[0]); console.log('PASS', n) } catch (e) { bad++; console.log('FAIL', n, '-', e.message.split('\n')[0].slice(0, 260)) }
    if (process.env.SHOTS) await p.screenshot({ path: `${process.env.SHOTS}/alert-${n.slice(0, 14).replace(/\W/g, '_')}.png` }).catch(() => {})
    await c.close()
  }
  await Promise.all(Array.from({ length: 4 }, async () => { while (q.length) await run(q.shift()) }))
  await b.close(); console.log(bad ? `${bad} fail` : 'all pass'); process.exitCode = bad ? 1 : 0
})()
