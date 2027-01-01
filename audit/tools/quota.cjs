/**
 * Google's allowance (6,000 units a minute for a person, prices of May 2026) kept by a pretend Gmail, with a full mailbox on a new device.
 * Nothing about trouble at Google is ever shown (Minhaj, 2026-12-31); it is tried again by itself.
 *   NODE_PATH=$(npm root -g) node audit/tools/quota.cjs <url> [story]        (about a minute: the allowance is counted by the minute)
 */
process.on('unhandledRejection', (e) => { if (!/closed|already handled/i.test(String(e?.message))) throw e })
const { chromium, devices } = require('playwright')
const { ME, ACC, H, J, Gmail } = require('./pretend-gmail.cjs')
const url = process.argv[2], only = process.argv[3]
const ok = (c, m) => { if (!c) throw new Error(m) }
const price = (r) => { const u = new URL(r.url()), p = u.pathname.replace('/gmail/v1/users/me', ''), f = u.searchParams.get('format'), M = r.method(), w = f === 'full' || f === 'raw'
  if (p.startsWith('/batch')) return [...r.postData().matchAll(/GET [^\s]+\/messages\//g)].length * 20
  if (/^\/threads\/[^/]+$/.test(p)) return w ? 120 : 40
  if (/^\/(messages|drafts)\/[^/]+$/.test(p) && M === 'GET') return w ? 60 : 20
  return p === '/messages' ? 5 : p === '/history' ? 2 : /^\/(labels|profile)/.test(p) ? 1 : p.includes('batchModify') ? 50 : 20 }
const WORDS = /couldn.t sync|too many|google (says|is|answered|refused)|retry|sync failed/i
const T = {
  'a full mailbox on a new device: Google never has to say "too many requests"': async (p, s) => {
    await p.locator('.list .row').nth(5).waitFor(); await p.waitForTimeout(2500)
    for (const i of [3, 7, 11]) { const t = Date.now(); await p.locator('.list .row').nth(i).click(); await p.waitForFunction((n) => document.querySelector('.reader h2')?.textContent.includes(n), `Mail`); await p.waitForTimeout(500); ok(Date.now() - t < 2500, 'opening a mail waited') }
    await p.waitForTimeout(30000); ok(s.refused === 0, `refused ${s.refused} times; ${s.sum()} units in the last minute`); console.log(`  ${s.sum()} units in a minute, most ${s.most}`)
  },
  'Google refuses everything for 25 seconds: not a word, and the new mail comes by itself': async (p, s, g) => {
    await p.locator('.list .row').nth(5).waitFor(); await p.waitForTimeout(1500); s.shut = Date.now() + 25000; g.msgs.set('m900', { id: 'm900', threadId: 'tm900', labelIds: ['INBOX', 'UNREAD'], at: Date.now(), subject: 'Came meanwhile' }); g.hist++; g.events.push({ id: String(g.hist), messagesAdded: [{ message: { id: 'm900', threadId: 'tm900', labelIds: ['INBOX', 'UNREAD'] } }] })
    for (let i = 0; i < 50; i++) { const t = await p.locator('body').innerText(); ok(!WORDS.test(t), `says: ${WORDS.exec(t)?.[0]}`); await p.waitForTimeout(500) } ok(s.refused > 0, 'nothing was refused'); await p.getByText('Came meanwhile').first().waitFor({ timeout: 45000 })
  },
  // Minhaj, 2027-01-01: "It's not synced, still shown as synced": the line dropped while the answers were on their way.
  'line: every first answer is lost: asked again at once, the mails are there': async (p) => { const t = Date.now(); await p.locator('.list .row').nth(5).waitFor(); await p.getByText(/^Synced \d/).waitFor(); ok(Date.now() - t < 9000, `took ${Date.now() - t} ms`) },
  'line: Gmail cannot be reached: the foot does not say Synced until it is': async (p, s) => {
    const foot = p.locator('.list-foot'); for (let i = 0; i < 40; i++) { const t = await foot.innerText().catch(() => ''); ok(!/^Synced/.test(t.trim()), `says "${t}"`); await p.waitForTimeout(500) }
    ok(/Last synced 31 Dec, |Not synced yet|Syncing/.test(await foot.innerText()), await foot.innerText()); console.log('  foot:', (await foot.innerText()).replace(/\n/g, ' ')); s.dead = false; await p.getByText(/^Synced \d/).waitFor({ timeout: 45000 }); await p.locator('.list .row').nth(4).waitFor()
  },
  'phone: Google refuses from the first moment: the page stays quiet and fills by itself': async (p, s) => { for (let i = 0; i < 48; i++) { ok(!WORDS.test(await p.locator('body').innerText()), 'says something'); await p.waitForTimeout(500) } s.shut = 0; await p.locator('.pr').nth(4).waitFor({ timeout: 60000 }) },
}
;(async () => {
  const b = await chromium.launch(); let bad = 0
  await Promise.all(Object.keys(T).filter((n) => !only || n.includes(only)).map(async (n) => {
    const c = await b.newContext(n.startsWith('phone') ? devices['iPhone 14'] : { viewport: { width: 1440, height: 900 } }), g = new Gmail(), log = []
    for (let i = 100; i < (n.startsWith('line') ? 130 : 600); i++) g.msgs.set(`m${i}`, { id: `m${i}`, threadId: `tm${i}`, labelIds: ['INBOX', ...(i % 4 ? [] : ['UNREAD'])], at: Date.now() - i * 60000, subject: `Mail ${i}` })
    const s = { refused: 0, most: 0, dead: n.includes('cannot be reached'), lose: n.includes('first answer') ? new Set() : null, shut: n.startsWith('phone') ? Infinity : 0, sum: () => { while (log[0] && log[0][0] < Date.now() - 60000) log.shift(); return log.reduce((a, x) => a + x[1], 0) } }
    await c.addInitScript(() => (localStorage.setItem('pm.lastuser', 'ann@pivotscl.com'), localStorage.setItem('pm.lastsync', String(Date.UTC(2026, 11, 31, 9)))))
    await c.route('**/api/**', (r) => { const p = new URL(r.request().url()).pathname
      if (p === '/api/auth/config') return J(r, { configured: true, company: 'scl', companies: [{ id: 'scl', name: 'Pivot Shipping', domain: 'pivotscl.com' }] })
      if (p === '/api/auth/session') return J(r, { user: { email: ME, name: 'Ann', company: 'scl', role: 'staff' } })
      if (p === '/api/accounts') return J(r, { configured: true, accounts: [{ id: ACC, email: ME, name: 'Ann', company: 'scl', kind: 'personal', status: 'active', syncWindowDays: 90 }] })
      if (p === '/api/accounts/token' && s.lose && !s.lose.has(p)) { s.lose.add(p); return r.abort('failed') }
      if (p === '/api/accounts/token') return J(r, { accessToken: 'x', expiresAt: Date.now() + 3e6, expiresIn: 3000, email: ME })
      return J(r, {}) })
    await c.route('https://gmail.googleapis.com/**', (r) => { const q = r.request(); if (s.dead) return r.abort('failed'); if (s.lose && q.method() === 'GET' && !s.lose.has(q.url())) { s.lose.add(q.url()); return r.abort('failed') } if (q.method() !== 'OPTIONS') { const cost = price(q), now = s.sum(); if (Date.now() < s.shut || now + cost > 6000) { s.refused++; return r.fulfill({ status: 429, headers: H, contentType: 'application/json', body: '{"error":{"code":429,"errors":[{"reason":"rateLimitExceeded"}]}}' }) } log.push([Date.now(), cost]); s.most = Math.max(s.most, now + cost) } return g.handle(r) })
    await c.route(/open-meteo|people\.googleapis/, (r) => r.abort())
    const p = await c.newPage(); p.setDefaultTimeout(12000); const errs = []; p.on('pageerror', (e) => errs.push(e.message))
    try { await p.goto(url); await T[n](p, s, g); ok(!errs.length, errs[0]); console.log('PASS', n) } catch (e) { bad++; console.log('FAIL', n, '-', e.message.split('\n').slice(0, 3).join(' / ').slice(0, 300)); await p.screenshot({ path: `${process.env.SHOTS || require('os').tmpdir()}/quota-${n.slice(0, 12).replace(/\W/g, '_')}.png` }).catch(() => {}) }
    await c.close()
  }))
  await b.close(); console.log(bad ? `${bad} fail` : 'all pass'); process.exitCode = bad ? 1 : 0
})()
