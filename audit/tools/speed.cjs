/**
 * How long a person waits, and that opening at once stays safe (Minhaj, 2026-12-26: "our app is totally slow all over").
 * Real-life delays: our server, Gmail, a phone's slower processor, five mailboxes, thousands of mails kept on the device.
 *   NODE_PATH=$(npm root -g) node audit/tools/speed.cjs <url> [part of a story's name]
 */
const { chromium, devices } = require('playwright')
const [, , url, only] = process.argv
const API = +(process.env.API || 300), GM = +(process.env.GM || 220), CPU = +(process.env.CPU || 4)
const boxes = Array.from({ length: 5 }, (_, i) => ({ id: `${i + 1}`.repeat(8) + `-1111-4111-8111-` + `${i + 1}`.repeat(12), email: `box${i}@pivotscl.com`, name: `Box ${i}`, company: 'scl', kind: i ? 'shared' : 'personal', status: 'active', syncWindowDays: 90 }))
const mails = new Map() // box -> [id]
const now = Date.now(), b64 = (s) => Buffer.from(s).toString('base64url')
const N = 300
const gm = (bi, k, full) => { const id = `m${bi}x${String(k).padStart(4, '0')}`; const date = now - (k >= 7000 ? 1 : k * 47 + bi * 9 + 3) * 60000 // (7000 and up: arrived just now)
  const head = [['From', `Sender ${k % 40} <s${k % 40}@example.com>`], ['To', boxes[bi].email], ['Subject', `Mail ${k} of box ${bi}`], ['Date', new Date(date).toUTCString()], ['Message-ID', `<${id}@x>`]]
  const html = `<div><p>Hello ${id}</p>${'<p>Some text about the shipment and the booking, the usual length of a paragraph in a mail.</p>'.repeat(12)}<table width="600">${'<tr><td>Container</td><td>MSCU1234567</td><td>40HC</td></tr>'.repeat(15)}</table></div>`
  return { id, threadId: 't' + id, labelIds: ['INBOX', ...(k % 5 ? [] : ['UNREAD'])], snippet: `Hello ${id} some text about the shipment and the booking`, historyId: '100', internalDate: String(date), sizeEstimate: 9000,
    payload: { mimeType: 'text/html', headers: head.map(([name, value]) => ({ name, value })), ...(full ? { body: { size: html.length, data: b64(html) } } : { body: { size: 0 } }) } } }
const parse = (id) => { const m = /^t?m(\d)x(\d+)$/.exec(id); return m && [+m[1], +m[2]] }
const J = (r, b, status = 200) => r.fulfill({ status, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(b) }).catch(() => {})
const W = (ms) => new Promise((r) => setTimeout(r, ms * (0.85 + Math.random() * 0.3)))
const wire = async (c, st) => {
  await c.route('**/api/**', async (r) => { const u = new URL(r.request().url()), p = u.pathname; st.api++; await W(API)
    if (p === '/api/auth/config') return J(r, { configured: true, company: 'scl', companies: [] })
    if (st.down) return r.abort()
    if (p === '/api/auth/session') return J(r, { user: st.out ? null : { email: st.who || 'ann@pivotscl.com', name: 'Ann Lee', company: 'scl', role: 'staff' } })
    if (p === '/api/accounts') return J(r, { configured: true, accounts: boxes.filter((_, i) => i !== st.lost) })
    if (p === '/api/accounts/token') { const i = boxes.findIndex((b) => b.id === u.searchParams.get('id')); await W(150); return J(r, { accessToken: `tok${i}`, expiresAt: Date.now() + 3e6, email: boxes[i].email }) }
    return J(r, {}) })
  await c.route('https://gmail.googleapis.com/**', async (r) => { const q = r.request(), u = new URL(q.url()); if (q.method() === 'OPTIONS') return r.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' } })
    const bi = +(/tok(\d)/.exec(q.headers().authorization || '')?.[1] ?? 0); st.gm++; if (st.down) return r.abort(); if (st.sick === bi) return J(r, {}, 500); await W(GM)
    const p = u.pathname.replace('/gmail/v1/users/me', '')
    if (u.pathname.includes('/batch')) { const body = q.postData() || '', ids = [...body.matchAll(/messages\/([^?\s]+)\?/g)].map((m) => decodeURIComponent(m[1])); await W(ids.length * 6); const B = 'b1'
      const out = ids.map((id, i) => { const k = parse(id); return `--${B}\r\nContent-Type: application/http\r\nContent-ID: <response-item${i}>\r\n\r\nHTTP/1.1 200 OK\r\nContent-Type: application/json\r\n\r\n${JSON.stringify(gm(k[0], k[1]))}\r\n` }).join('') + `--${B}--`
      return r.fulfill({ status: 200, headers: { 'content-type': `multipart/mixed; boundary=${B}`, 'access-control-allow-origin': '*' }, body: out }).catch(() => {}) }
    if (p === '/messages') { const att = (u.searchParams.get('q') || '').includes('has:attachment'), lab = u.searchParams.getAll('labelIds'); if (att || !lab.includes('INBOX')) return J(r, { messages: [] }); const at = +(u.searchParams.get('pageToken') || 0)
      const ids = []; for (let k = at; k < Math.min(at + +(u.searchParams.get('maxResults') || 100), N); k++) ids.push(`m${bi}x${String(k).padStart(4, '0')}`); return J(r, { messages: ids.map((id) => ({ id, threadId: 't' + id })), ...(at + +(u.searchParams.get('maxResults') || 100) < N ? { nextPageToken: String(at + +(u.searchParams.get('maxResults') || 100)) } : {}) }) }
    let m; if ((m = /^\/threads\/([^/]+)$/.exec(p))) { const k = parse(m[1]); await W(60 + (st.lag || 0)); if (k[1] > 8000) return J(r, {}, 404); return J(r, { id: m[1], messages: [gm(k[0], k[1], true)] }) }
    if ((m = /^\/messages\/([^/]+)$/.exec(p))) { const k = parse(m[1]); return k ? J(r, gm(k[0], k[1], u.searchParams.get('format') === 'full')) : J(r, {}, 404) }
    if (p === '/labels') return J(r, { labels: ['INBOX', 'SENT', 'DRAFT', 'TRASH', 'SPAM', 'UNREAD'].map((id) => ({ id, name: id, type: 'system' })) })
    if (p.startsWith('/labels/')) return J(r, { messagesUnread: 7 })
    if (p === '/profile') return J(r, { emailAddress: boxes[bi].email, messagesTotal: 9000, threadsTotal: 5000, historyId: '100' })
    if (p === '/history') return J(r, { historyId: '100' })
    return J(r, {}) })
  await c.route(/open-meteo|people\.googleapis/, (r) => r.abort())
}

const seed = async (p, per) => p.evaluate(async ({ boxes, per, now }) => {
  const db = await new Promise((r, j) => { const q = indexedDB.open('pivot-mail', 2); q.onupgradeneeded = () => { q.result.createObjectStore('messages', { keyPath: 'id' }).createIndex('accountId', 'accountId'); q.result.createObjectStore('meta', { keyPath: 'key' }) }; q.onsuccess = () => r(q.result); q.onerror = () => j(q.error) })
  const html = '<div>' + '<p>Dear team, please find the rates for the shipment below and confirm the booking.</p>'.repeat(260) + '</div>'
  for (const [bi, b] of boxes.entries()) { const tx = db.transaction(['messages', 'meta'], 'readwrite'); for (let k = 0; k < per; k++) { const id = 'm' + bi + 'x' + String(k).padStart(4, '0'), full = k % 6 === 0
      tx.objectStore('messages').put({ id: b.id + ':' + id, threadId: k > 299 ? 't' + bi + 'c' + (k % Math.floor(per / 3)) : 't' + id, accountId: b.id, folder: k < 300 ? 'inbox' : k % 3 ? 'inbox' : 'sent', labels: [], from: { name: 'Sender ' + (k % 40), email: 's' + (k % 40) + '@example.com' }, to: [{ name: '', email: b.email }], cc: [], subject: 'Mail ' + k + ' of box ' + bi, body: full ? 'Hello ' + id + ' text '.repeat(600) : 'Hello ' + id + ' some text about the shipment', html: full ? html.replace('Dear', 'Hello ' + id) : undefined, date: new Date(now - (k * 47 + bi * 9 + 3) * 60000).toISOString(), unread: k % 5 === 0, flagged: false, attachments: [], loaded: full }) }
    tx.objectStore('meta').put({ key: 'hist:' + b.id, value: '100' }); await new Promise((r) => (tx.oncomplete = r)) }
  db.close() }, { boxes, per, now })

const { defaultBrowserType: _, ...iphone } = devices['iPhone 14']
const ok = (c, m) => { if (!c) throw new Error(m) }
const reads = (id) => (x) => [...document.querySelectorAll('iframe')].some((f) => { try { return (f.contentDocument?.body?.innerText || '').includes('Hello ' + x) && f.offsetHeight > 150 } catch { return false } })
const words = (p, id, ms = 20000) => p.waitForFunction(reads(), id, { timeout: ms, polling: 30 })
const all5 = (p) => p.waitForFunction(() => new Set([...document.querySelectorAll('.row,.pr')].map((r) => /of box (\d)/.exec(r.textContent)?.[1])).size >= 5, null, { timeout: 60000 })
const list = (p) => p.locator('.row,.pr').first().waitFor({ timeout: 20000 })
const timed = async (o, name, limit, f) => { const t = Date.now(); await f(); const ms = Date.now() - t; o.push(`${name} ${ms}`); ok(ms <= limit, `${name}: ${ms} ms (at most ${limit})`) }
const go = (p, q = '') => p.goto(url + q, { waitUntil: 'commit' })
const kept = (p) => p.evaluate(() => new Promise((r) => { const q = indexedDB.open('pivot-mail'); q.onsuccess = () => { const c = q.result.transaction('messages').objectStore('messages').index('accountId').getAllKeys(); c.onsuccess = () => { q.result.close(); r(c.result) } } }))
/** Full mailboxes, and one start behind us: the way it is every day. */
const daily = async (p, slow = true) => { await p.goto(url + 'icon-192.png'); await p.evaluate(() => { localStorage.setItem('pm.lastuser', 'ann@pivotscl.com'); localStorage.setItem('pm.home', 'many') }); await seed(p, +(process.env.PER || 1200)); await go(p); await list(p); await p.waitForFunction(() => localStorage.getItem('pm.me')); await p.waitForTimeout(4500); if (slow) await p.cpu() }
const ID = (b, k) => `m${b}x${String(k).padStart(4, '0')}`
const T = {
  'phone: every day': async (p, s, o) => {
    await daily(p); await timed(o, 'start', 1800, async () => { await go(p); await list(p) }); ok((await p.locator('.pr').first().innerText()).includes('Mail 0'), 'not the newest mail'); await p.waitForTimeout(5000)
    await timed(o, 'open a mail', 1600, async () => { await p.locator('.pr').nth(4).tap(); await p.waitForFunction(() => [...document.querySelectorAll('iframe')].some((f) => { try { return /Hello m/.test(f.contentDocument?.body?.innerText || '') } catch { return false } }), null, { polling: 30 }) })
    await timed(o, 'alert, new mail', 3000, async () => { await go(p, `?open=${boxes[3].id}:${ID(3, 9)}&t=t${ID(3, 9)}`); await words(p, ID(3, 9)) }); ok(!p.url().includes('open=') && !p.url().includes('t='), p.url())
    const freeze = await p.evaluate(() => Math.max(0, ...window.__long)); o.push(`longest freeze ${freeze}`); ok(freeze < 500, 'stood still for ' + freeze) },
  'computer: every day': async (p, s, o) => { await daily(p); await timed(o, 'start', 1300, async () => { await go(p); await list(p) }); await p.waitForTimeout(3000); await timed(o, 'open a mail', 1200, async () => { await p.locator('.row').nth(4).click(); await p.waitForFunction(() => [...document.querySelectorAll('iframe')].some((f) => { try { return /Hello m/.test(f.contentDocument?.body?.innerText || '') } catch { return false } }), null, { polling: 30 }) }) },
  'phone: the very first time': async (p, s, o) => { await p.cpu(); await timed(o, 'first mails', 5000, async () => { await go(p); await list(p) }); await timed(o, 'all five mailboxes', 3500, () => all5(p)) },
  'phone: an alert, and nothing of that mail here yet': async (p, s) => { await daily(p, false); s.lag = 900; await go(p, `?open=${boxes[2].id}:${ID(2, 7000)}&t=t${ID(2, 7000)}`); await p.locator('.reader-opening').waitFor({ timeout: 3000 }); await words(p, ID(2, 7000)); ok((await p.locator('.ph-subject').innerText()).includes('box 2'), 'wrong mail') },
  'phone: an alert without the conversation (an older one)': async (p) => { await daily(p, false); await go(p, `?open=${boxes[2].id}:${ID(2, 7001)}`); await words(p, ID(2, 7001)) },
  'phone: Back before the mail is there: it does not jump up later': async (p, s) => { await daily(p, false); s.lag = 1500; await go(p, `?open=${boxes[2].id}:${ID(2, 7002)}&t=t${ID(2, 7002)}`); await p.locator('.reader-opening').waitFor(); await p.waitForTimeout(500); await p.getByLabel('Back to list').tap(); await p.waitForTimeout(3000); ok((await p.locator('.phone-app').getAttribute('data-view')) === 'list', 'it opened anyway') },
  'phone: an alert for a mail that is gone': async (p) => { await daily(p, false); await go(p, `?open=${boxes[2].id}:${ID(2, 9000)}&t=t${ID(2, 9000)}`); await p.getByText('That mail is no longer here').waitFor(); ok((await p.locator('.phone-app').getAttribute('data-view')) === 'list', 'left on an empty page') },
  'signed out meanwhile: no mail stays on screen': async (p, s) => { await daily(p, false); s.out = true; await go(p); await p.waitForFunction(() => !document.querySelector('.row,.pr') && !localStorage.getItem('pm.me') && !document.querySelector('.phone-app, .workspace'), null, { timeout: 8000 }); await p.reload(); let seen = false; for (let i = 0; i < 25; i++) { seen ||= (await p.locator('.row,.pr').count()) > 0; await p.waitForTimeout(60) } ok(!seen, 'mails shown at the next start') },
  'another person: everything of the first one goes': async (p, s) => { await daily(p, false); s.who = 'bob@pivotscl.com'; s.lost = 0; await go(p); await p.waitForFunction(() => localStorage.getItem('pm.lastuser') === 'bob@pivotscl.com'); await p.waitForTimeout(3500); const me = JSON.parse(await p.evaluate(() => localStorage.getItem('pm.me'))); ok(me.user.email === 'bob@pivotscl.com' && !me.accounts.some((a) => a.id === boxes[0].id), 'the first person is still remembered'); ok(!(await kept(p)).some((k) => k.startsWith(boxes[0].id)), 'their mail is still on the device') },
  'no internet: the mails are there, and it catches up by itself': async (p, s) => { await daily(p, false); s.down = true; await go(p); await list(p); await p.waitForTimeout(2500); ok((await p.locator('.row,.pr').count()) > 3, 'gone after a moment'); s.down = false; await p.evaluate(() => dispatchEvent(new Event('online'))); const n = s.api; await p.waitForTimeout(2500); ok(s.api > n, 'did not ask again') },
  'a mailbox taken away: its mail leaves the screen and the device': async (p, s) => { await daily(p, false); s.lost = 4; await go(p); await p.waitForTimeout(3500); ok(!(await p.locator('.row,.pr').allInnerTexts()).some((t) => t.includes('of box 4')), 'still in the list'); ok(!(await kept(p)).some((k) => k.startsWith(boxes[4].id)), 'still on the device') },
  'one mailbox in trouble does not hold up the others': async (p, s) => { s.sick = 0; await go(p); await p.waitForFunction(() => new Set([...document.querySelectorAll('.row,.pr')].map((r) => /of box (\d)/.exec(r.textContent)?.[1])).size >= 4, null, { timeout: 9000 }) },
}
;(async () => {
  const b = await chromium.launch({ channel: 'chromium' }); let bad = 0; const q = Object.keys(T).filter((n) => !only || n.includes(only))
  const run = async (n) => {
    const wide = n.startsWith('computer'), c = await b.newContext({ ...(wide ? { viewport: { width: 1440, height: 900 } } : { ...iphone, deviceScaleFactor: 1 }), serviceWorkers: 'block' }), s = { api: 0, gm: 0 }, o = []
    await wire(c, s); await c.addInitScript(() => { window.__long = []; new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__long.push(Math.round(e.duration)) }).observe({ type: 'longtask', buffered: true }) })
    const p = await c.newPage(); p.setDefaultTimeout(8000); const errs = []; p.on('pageerror', (e) => errs.push(e.message)); const cdp = await c.newCDPSession(p); p.cpu = () => cdp.send('Emulation.setCPUThrottlingRate', { rate: wide ? CPU / 2 : CPU })
    try { await T[n](p, s, o); ok(!errs.length, 'script error ' + errs[0]); console.log('PASS', n, o.length ? '- ' + o.join(' ms, ') + ' ms' : '') } catch (e) { bad++; console.log('FAIL', n, '-', e.message.split('\n')[0].slice(0, 240)) }
    await c.close()
  }
  for (const n of q.filter((n) => /every day|very first/.test(n))) await run(n) // the measured ones alone
  const rest = q.filter((n) => !/every day|very first/.test(n)); await Promise.all([0, 1, 2].map(async () => { while (rest.length) await run(rest.shift()) }))
  await b.close(); console.log(bad ? `${bad} failed` : 'all pass'); process.exit(bad ? 1 : 0)
})()
