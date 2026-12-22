/**
 * Sending against a pretend Gmail: whatever goes wrong on the way, a mail is sent once, and nothing of it stays in Drafts.
 *   NODE_PATH=$(npm root -g) node audit/tools/sending.cjs <url>
 */
const { chromium } = require('playwright')
const url = process.argv[2], only = process.argv[3]
const ME = 'ann@pivotscl.com', ACC = '11111111-1111-4111-8111-111111111111'
const un64 = (s) => Buffer.from(s.replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf8')
const json = (r, b, status = 200) => r.fulfill({ status, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(b) })

class Gmail {
  constructor() { this.msgs = new Map(); this.drafts = new Map(); this.n = 100; this.hist = 1000; this.log = []; this.events = []; this.fault = () => null; for (let i = 0; i < 3; i++) this.add(this.raw({ from: `Sara <s${i}@client.example>`, to: ME, subject: `Client mail ${i}`, 'message-id': `<c${i}@client.example>` }), ['INBOX']) }
  raw(h) { return Object.entries({ date: new Date().toUTCString(), ...h }).map(([k, v]) => `${k}: ${v}`).join('\r\n') + '\r\n\r\nHello' }
  add(raw, labels, threadId) { const id = `m${this.n++}`; const m = { id, threadId: threadId || `t${id}`, labelIds: labels, raw, at: Date.now() }; this.msgs.set(id, m); this.events.push({ id: String(++this.hist), messagesAdded: [{ message: this.ref(m) }] }); return m }
  del(id) { const m = this.msgs.get(id); if (!m) return; this.msgs.delete(id); this.events.push({ id: String(++this.hist), messagesDeleted: [{ message: this.ref(m) }] }) }
  ref(m) { return { id: m.id, threadId: m.threadId, labelIds: m.labelIds } }
  head(m) { return m.raw.split(/\r\n\r\n/)[0].replace(/\r\n[ \t]+/g, ' ').split('\r\n').map((l) => { const i = l.indexOf(':'); return { name: l.slice(0, i), value: l.slice(i + 1).trim() } }) }
  part(raw) { const k = raw.search(/\r\n\r\n/), h = this.head({ raw }), body = raw.slice(k + 4), type = h.find((x) => /^content-type$/i.test(x.name))?.value || 'text/plain', b = /boundary="?([^";]+)/.exec(type)?.[1], b64 = h.some((x) => /transfer-encoding/i.test(x.name) && /base64/.test(x.value)); return { mimeType: type.split(';')[0].trim(), headers: h, filename: '', ...(b ? { body: { size: 0 }, parts: body.split(`--${b}`).slice(1, -1).map((x) => this.part(x.replace(/^\r\n/, '').replace(/\r\n$/, ''))) } : { body: { size: body.length, data: (b64 ? Buffer.from(body, 'base64') : Buffer.from(body)).toString('base64url') } }) } }
  full(m) { return { ...this.ref(m), snippet: 'x', internalDate: String(m.at), historyId: String(this.hist), payload: this.part(m.raw) } }
  mid(m) { return (this.head(m).find((h) => /^message-id$/i.test(h.name))?.value ?? '').replace(/[<>]/g, '') }
  sent() { return [...this.msgs.values()].filter((m) => m.labelIds.includes('SENT')) }
  async handle(r) {
    const q = r.request(), u = new URL(q.url()), p = u.pathname.replace(/^\/(upload\/)?gmail\/v1\/users\/me/, ''), M = q.method()
    if (M === 'OPTIONS') return r.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*', 'access-control-allow-methods': '*', 'access-control-allow-headers': 'authorization,content-type' } })
    if (u.pathname.startsWith('/batch')) {
      const ids = [...q.postData().matchAll(/\/messages\/(m\d+)/g)].map((x) => x[1]), b = 'bb'
      const body = ids.map((id, i) => { const m = this.msgs.get(id); return `--${b}\r\nContent-Type: application/http\r\nContent-ID: <response-item${i}>\r\n\r\nHTTP/1.1 ${m ? '200 OK' : '404 Not Found'}\r\nContent-Type: application/json\r\n\r\n${JSON.stringify(m ? this.full(m) : { error: { code: 404 } })}\r\n` }).join('') + `--${b}--`
      return r.fulfill({ status: 200, headers: { 'access-control-allow-origin': '*', 'access-control-expose-headers': 'content-type', 'content-type': `multipart/mixed; boundary=${b}` }, body })
    }
    if (M !== 'GET') this.log.push(`${M} ${p}`)
    const f = this.fault(M, p) // {wait, lose: done but the answer is lost, drop: never arrives, status}
    if (f?.wait) await new Promise((x) => setTimeout(x, f.wait))
    if (f?.drop) return r.abort('connectionreset')
    if (f?.status) return json(r, { error: { code: f.status } }, f.status)
    const ans = (b, s) => (f?.lose ? r.abort('connectionreset') : json(r, b, s))
    const body = M === 'POST' || M === 'PUT' ? JSON.parse(q.postData() || '{}') : {}
    let x
    if (p === '/profile') return json(r, { emailAddress: ME, messagesTotal: this.msgs.size, threadsTotal: 1, historyId: String(this.hist) })
    if (p === '/labels') return json(r, { labels: ['INBOX', 'SENT', 'DRAFT', 'TRASH', 'SPAM', 'UNREAD', 'STARRED'].map((id) => ({ id, name: id, type: 'system' })) })
    if (p.startsWith('/labels/')) return json(r, { messagesUnread: 0, threadsUnread: 0 })
    if (p === '/history') return json(r, { historyId: String(this.hist), history: this.events.filter((e) => +e.id > +u.searchParams.get('startHistoryId')) })
    if (p === '/messages/send') { const m = this.add(un64(body.raw), ['SENT'], body.threadId); return ans(this.ref(m)) }
    if (p === '/messages') {
      const s = u.searchParams.get('q') || '', L = u.searchParams.getAll('labelIds'); let l = [...this.msgs.values()].reverse()
      if (L.length) l = l.filter((m) => L.every((a) => m.labelIds.includes(a)))
      const id = /rfc822msgid:(\S+)/.exec(s)?.[1]; if (id) l = l.filter((m) => this.mid(m) === id)
      if (/in:drafts|is:draft/.test(s)) l = l.filter((m) => m.labelIds.includes('DRAFT'))
      if (/has:attachment/.test(s)) l = []
      return json(r, { messages: l.slice(0, +(u.searchParams.get('maxResults') || 100)).map((m) => ({ id: m.id, threadId: m.threadId })) })
    }
    if ((x = /^\/messages\/(m\d+)$/.exec(p))) { const m = this.msgs.get(x[1]); return m ? json(r, this.full(m)) : json(r, { error: { code: 404 } }, 404) }
    if ((x = /^\/threads\/([^/]+)$/.exec(p))) { const l = [...this.msgs.values()].filter((m) => m.threadId === x[1]); return l.length ? json(r, { id: x[1], messages: l.map((m) => this.full(m)) }) : json(r, { error: { code: 404 } }, 404) }
    if (p === '/drafts' && M === 'GET') return json(r, { drafts: [...this.drafts].map(([id, mid]) => ({ id, message: this.ref(this.msgs.get(mid)) })) })
    if (p === '/drafts') { const m = this.add(un64(body.message.raw), ['DRAFT'], body.message.threadId), id = `r${this.n++}`; this.drafts.set(id, m.id); return ans({ id, message: this.ref(m) }) }
    if ((x = /^\/drafts\/(\w+)$/.exec(p))) {
      if (!this.drafts.has(x[1])) return json(r, { error: { code: 404 } }, 404)
      const old = this.msgs.get(this.drafts.get(x[1]))
      if (M === 'DELETE') { this.drafts.delete(x[1]); this.del(old.id); return f?.lose ? r.abort() : r.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*' } }) }
      const m = this.add(un64(body.message.raw), ['DRAFT'], old.threadId); this.drafts.set(x[1], m.id); this.del(old.id); return ans({ id: x[1], message: this.ref(m) })
    }
    return json(r, {})
  }
}
const ok = (c, m) => { if (!c) throw new Error(m) }
const write = async (p, s, to = 'client@x.example') => { await p.getByRole('combobox', { name: 'To', exact: true }).fill(`${to}, `); await p.locator('.composer:not(.going *) label.field', { hasText: 'Subject' }).locator('input').fill(s); await p.locator('.editor').click({ position: { x: 20, y: 10 } }); await p.keyboard.type(`Text of ${s}`); await p.waitForTimeout(500) }
const fresh = async (p) => { await p.locator('.nm-btn').click(); await p.locator('.composer:not(.going *) .editor').waitFor(); await p.waitForTimeout(350) }
const send = (p) => p.locator('.composer:not(.going *) .primary').click()
const until = async (f, ms, m) => { for (const e = Date.now() + ms; Date.now() < e; ) { if (await f()) return; await new Promise((r) => setTimeout(r, 150)) } throw new Error(m) }
const close = (p) => p.getByLabel('Close and keep draft').click()
const folder = (p, n) => p.locator('.folder', { hasText: n }).last().click()
/** The end of every story: sent exactly once, no draft left in Gmail, none on screen, also after a restart. */
const once = async (p, g, s) => {
  const mine = () => g.sent().filter((m) => m.raw.includes(s))
  await until(() => mine().length > 0, 25000, 'never sent; asked Gmail: ' + g.log.join(', '))
  await until(() => g.drafts.size === 0, 20000, 'still in Drafts in Gmail; ' + g.log.join(', '))
  await p.waitForTimeout(1500); ok(mine().length === 1, `sent ${mine().length} times`)
  await folder(p, 'Drafts'); await p.waitForTimeout(900); ok(!(await p.locator('.row', { hasText: s }).count()), 'Drafts still shows it')
  await p.reload(); await p.locator('.folder', { hasText: 'Drafts' }).last().waitFor(); await folder(p, 'Drafts'); await p.waitForTimeout(250); ok(!(await p.locator('.row', { hasText: s }).count()), 'Drafts shows it again after a restart')
}
const T = {
  'a plain mail': async (p, g) => { await fresh(p); await write(p, 'Plain'); await send(p); await once(p, g, 'Plain') },
  'closed, opened from Drafts, sent': async (p, g) => { await fresh(p); await write(p, 'FromDraft'); await close(p); await until(() => g.drafts.size === 1, 5000, 'no draft'); await folder(p, 'Drafts'); await p.locator('.row', { hasText: 'FromDraft' }).first().dblclick(); await p.locator('.composer:not(.going *) .editor').waitFor(); await p.waitForTimeout(400); await send(p); await once(p, g, 'FromDraft') },
  'closed on a bad line: Gmail kept the draft but its answer was lost': async (p, g) => { let first = true; g.fault = (M, x) => (M === 'POST' && x === '/drafts' && first ? ((first = false), { lose: true }) : null); await fresh(p); await write(p, 'LostDraft'); await close(p); await p.waitForTimeout(9000); if (!(await p.locator('.composer:not(.going *)').count())) { await folder(p, 'Drafts'); await p.locator('.row', { hasText: 'LostDraft' }).first().dblclick(); await p.locator('.composer:not(.going *) .editor').waitFor() } await p.waitForTimeout(400); await send(p); await once(p, g, 'LostDraft') },
  'sent, the answer was lost': async (p, g) => { let n = 0; g.fault = (M, x) => (x === '/messages/send' && !n++ ? { lose: true } : null); await fresh(p); await write(p, 'LostAnswer'); await send(p); await once(p, g, 'LostAnswer') },
  'sent, never reached Gmail the first time': async (p, g) => { let n = 0; g.fault = (M, x) => (x === '/messages/send' && !n++ ? { drop: true } : null); await fresh(p); await write(p, 'Dropped'); await send(p); await once(p, g, 'Dropped') },
  'a reply opened over an unused one, then Settings in between': async (p, g) => { await p.locator('.row', { hasText: 'Client mail 1' }).first().click(); await p.locator('.ra-reply').first().click(); await p.waitForTimeout(500); await p.locator('.nm-btn').click(); await p.waitForTimeout(500); await write(p, 'OverUnused'); await p.keyboard.press('Control+,'); await p.waitForTimeout(700); await p.keyboard.press('Escape'); await p.waitForTimeout(700); const e = p.locator('.composer:not(.going *) .editor'); ok(await e.count(), 'the window did not come back'); ok((await e.innerText()).includes('Text of OverUnused'), 'the text was gone from the window; drafts: ' + g.drafts.size); await send(p); await once(p, g, 'OverUnused') },
  'written in its own window, slow line': async (p, g) => { g.fault = (M, x) => (x === '/messages/send' ? { wait: 4000 } : null); await fresh(p); await write(p, 'OwnWindow'); const [w] = await Promise.all([p.context().waitForEvent('page'), p.getByLabel('Open in new window').click()]); await w.locator('.composer .editor').waitFor(); await w.waitForTimeout(700); let left = 0; const t = Date.now(); w.on('close', () => (left = Date.now() - t)); await send(w); await until(() => g.sent().some((m) => m.raw.includes('OwnWindow')), 12000, 'never sent'); await until(() => left, 8000, 'the window stayed'); ok(left >= 3900, `closed after ${left} ms, before Gmail answered`); await once(p, g, 'OwnWindow') },
  'another mail clicked while writing, then New mail': async (p, g) => { await fresh(p); await write(p, 'Parked'); await p.locator('.row', { hasText: 'Client mail 1' }).first().click(); await until(() => g.drafts.size === 1, 6000, 'not kept as a draft'); await p.waitForTimeout(600); await fresh(p); const back = (await p.locator('.composer:not(.going *) .editor').innerText()).includes('Parked'); if (!back) { await close(p); await folder(p, 'Drafts'); await p.locator('.row', { hasText: 'Parked' }).first().dblclick(); await p.waitForTimeout(900) } await send(p); await once(p, g, 'Parked') },
  'another mail clicked while writing, New mail at once (still saving)': async (p, g) => { g.fault = (M, x) => (M === 'POST' && x === '/drafts' ? { wait: 2500 } : null); await fresh(p); await write(p, 'Quick'); await p.locator('.row', { hasText: 'Client mail 1' }).first().click(); await p.waitForTimeout(300); await fresh(p); const back = (await p.locator('.composer:not(.going *) .editor').innerText()).includes('Quick'); if (back) { await send(p); await once(p, g, 'Quick') } else { await until(() => g.drafts.size === 1, 6000, 'text lost') } },
  'parked with no connection: the text is not lost': async (p, g) => { g.fault = (M, x) => (M === 'POST' && x === '/drafts' ? { drop: true } : null); await fresh(p); await write(p, 'NoLine'); await p.locator('.row', { hasText: 'Client mail 1' }).first().click(); await p.waitForTimeout(1500); g.fault = () => null; await until(async () => g.drafts.size === 1 || (await p.evaluate(() => (localStorage.getItem('pm.draft') || '').includes('NoLine'))), 20000, 'text lost') },
  'From changed on a draft': async (p, g) => { await fresh(p); await write(p, 'FromChanged'); await close(p); await until(() => g.drafts.size === 1, 5000, 'no draft'); await p.locator('.folder', { hasText: /^Drafts/ }).first().click(); await p.locator('.row', { hasText: 'FromChanged' }).first().dblclick(); await p.locator('.composer:not(.going *) .editor').waitFor(); await p.waitForTimeout(400); await p.locator('.composer:not(.going *) select').filter({ hasText: 'desk@' }).first().selectOption({ index: 1 }); await p.waitForTimeout(300); await send(p); await until(() => g.other.sent().length === 1, 9000, 'not sent from the other mailbox'); await until(() => g.drafts.size === 0, 9000, 'left in Drafts of the first mailbox') },
  'Bcc and the conversation survive a stay in Drafts': async (p, g) => { await p.locator('.row', { hasText: 'Client mail 1' }).first().click(); await p.locator('.ra-reply').first().click(); await p.locator('.composer:not(.going *) .editor').waitFor(); await p.waitForTimeout(400); await p.locator('.composer button', { hasText: /^Bcc$/ }).click(); await p.getByRole('combobox', { name: 'Bcc', exact: true }).fill('boss@pivotscl.com, '); await p.locator('.editor').click({ position: { x: 20, y: 10 } }); await p.keyboard.type('Bcc text'); await p.waitForTimeout(400); await close(p); await until(() => g.drafts.size === 1, 5000, 'no draft'); await p.waitForTimeout(500); await p.evaluate(() => new Promise((r) => { const q = indexedDB.databases ? indexedDB.databases() : Promise.resolve([]); q.then((l) => Promise.all(l.map((d) => new Promise((x) => { const o = indexedDB.deleteDatabase(d.name); o.onsuccess = o.onerror = o.onblocked = x })))).then(r) })); await p.reload(); await folder(p, 'Drafts'); await p.locator('.row', { hasText: 'Client mail 1' }).first().dblclick(); await p.locator('.composer:not(.going *) .editor').waitFor(); await p.waitForTimeout(500); await send(p); await until(() => g.sent().length === 1, 9000, 'never sent'); const s = g.sent()[0]; ok(/^Bcc:.*boss@pivotscl\.com/m.test(s.raw), 'the Bcc person was dropped'); const want = [...g.msgs.values()].find((m) => m.raw.includes('Client mail 1')).threadId; ok(s.threadId === want, `left the conversation ${s.threadId} ${want} ${g.log.join(',')} ${[...g.msgs.values()].map((m) => m.id + m.threadId + m.labelIds).join(' ')}`); await until(() => g.drafts.size === 0, 9000, 'left in Drafts') },
  'moved to its own window: New mail here is empty': async (p, g) => { await fresh(p); await write(p, 'Moved'); await p.waitForTimeout(1300); const [w] = await Promise.all([p.context().waitForEvent('page'), p.getByLabel('Open in new window').click()]); await w.locator('.composer .editor').waitFor(); await p.waitForTimeout(500); await fresh(p); ok(!(await p.locator('.composer:not(.going *) .editor').innerText()).includes('Moved'), 'New mail showed the mail that is open in the other window'); await close(p).catch(() => {}); await send(w); await once(p, g, 'Moved') },
  'own window, closed instead of sent, slow line': async (p, g) => { g.fault = (M, x) => (M === 'POST' && x === '/drafts' ? { wait: 3500 } : null); await fresh(p); await write(p, 'KeepMe'); const [w] = await Promise.all([p.context().waitForEvent('page'), p.getByLabel('Open in new window').click()]); await w.locator('.composer .editor').waitFor(); await w.waitForTimeout(600); await w.locator('.editor').click({ position: { x: 20, y: 10 } }); await w.keyboard.type('Extra '); await w.waitForTimeout(300); await close(w); await until(() => w.isClosed(), 9000, 'the window stayed'); ok(g.drafts.size === 1, 'closed before the draft was kept') },
  'own window, refused by Gmail: stays open with the text': async (p, g) => { g.fault = (M, x) => (x === '/messages/send' ? { status: 400 } : null); await fresh(p); await write(p, 'Refused'); const [w] = await Promise.all([p.context().waitForEvent('page'), p.getByLabel('Open in new window').click()]); await w.locator('.composer .editor').waitFor(); await w.waitForTimeout(600); await send(w); await w.waitForTimeout(4000); const open = (await Promise.all([p, w].filter((x) => !x.isClosed()).map((x) => x.locator('.composer:not(.going *) .editor').allInnerTexts()))).flat(); ok(open.some((x) => x.includes('Text of Refused')), 'the refused mail is nowhere') },
  'a restored message thrown away': async (p, g) => { g.fault = (M, x) => (M === 'POST' && x === '/drafts' ? { wait: 1500 } : null); await fresh(p); await write(p, 'Thrown'); await p.locator('.row', { hasText: 'Client mail 1' }).first().click(); await p.waitForTimeout(200); await fresh(p); ok((await p.locator('.composer:not(.going *) .editor').innerText()).includes('Thrown'), 'not brought back'); await p.locator('.composer:not(.going *) button', { hasText: 'Discard' }).click(); await p.waitForTimeout(3000); await until(() => g.drafts.size === 0, 6000, 'thrown away but still in Drafts') },
  'a pasted picture survives a stay in Drafts': async (p, g) => { await fresh(p); await write(p, 'Picture'); await p.locator('.composer:not(.going *) .editor').evaluate((e) => { const c = document.createElement('canvas'); c.width = c.height = 40; c.getContext('2d').fillRect(0, 0, 40, 40); e.insertAdjacentHTML('beforeend', `<img src="${c.toDataURL()}">`); e.dispatchEvent(new InputEvent('input', { bubbles: true })) }); await p.waitForTimeout(500); await close(p); await until(() => g.drafts.size === 1, 5000, 'no draft'); await p.waitForTimeout(500); await p.evaluate(() => indexedDB.databases().then((l) => l.forEach((d) => indexedDB.deleteDatabase(d.name)))); await p.reload(); await folder(p, 'Drafts'); await p.locator('.row', { hasText: 'Picture' }).first().dblclick(); await p.locator('.composer:not(.going *) .editor').waitFor(); await p.waitForTimeout(500); await send(p); await until(() => g.sent().length === 1, 9000, 'never sent'); ok(/Content-Type: image\/png/i.test(g.sent()[0].raw), 'the picture was lost') },
  'the old draft is hard to remove': async (p, g) => { let n = 0; g.fault = (M) => (M === 'DELETE' && n++ < 1 ? { drop: true } : null); await fresh(p); await write(p, 'HardDraft'); await close(p); await until(() => g.drafts.size === 1, 5000, 'no draft'); await folder(p, 'Drafts'); await p.locator('.row', { hasText: 'HardDraft' }).first().dblclick(); await p.locator('.composer:not(.going *) .editor').waitFor(); await p.waitForTimeout(400); await send(p); await once(p, g, 'HardDraft') },
  'opened from Drafts while it is still being saved': async (p, g) => { await fresh(p); await write(p, 'Saving'); await close(p); await until(() => g.drafts.size === 1, 5000, 'no draft'); await folder(p, 'Drafts'); const row = p.locator('.row', { hasText: 'Saving' }).first(); await row.dblclick(); await p.locator('.composer:not(.going *) .editor').waitFor(); await p.waitForTimeout(400); g.fault = (M) => (M === 'PUT' ? { wait: 3000 } : null); await p.locator('.editor').click({ position: { x: 20, y: 10 } }); await p.keyboard.type('More words. '); await p.waitForTimeout(500); await close(p); await p.waitForTimeout(500); await p.locator('.row', { hasText: 'Saving' }).first().dblclick(); await p.locator('.composer:not(.going *) .editor').waitFor({ timeout: 8000 }); await p.waitForTimeout(500); ok((await p.locator('.composer:not(.going *) .editor').innerText()).includes('More words'), 'an older version opened'); await send(p); await once(p, g, 'Saving') },
}
;(async () => {
  const b = await chromium.launch(); let bad = 0
  const q = Object.keys(T).filter((n) => !only || n.includes(only))
  const run = async (n) => {
    const c = await b.newContext({ viewport: { width: 1440, height: 900 } }), g = new Gmail()
    g.other = new Gmail(); g.other.msgs.clear(); const two = n.startsWith('From changed')
    await c.addInitScript(() => localStorage.setItem('pm.lastuser', 'ann@pivotscl.com'))
    await c.route('**/api/**', (r) => { const p = new URL(r.request().url()).pathname
      if (p === '/api/auth/config') return json(r, { configured: true, company: 'scl', companies: [{ id: 'scl', name: 'Pivot Shipping', domain: 'pivotscl.com' }] })
      if (p === '/api/auth/session') return json(r, { user: { email: ME, name: 'Ann', company: 'scl', role: 'staff' } })
      if (p === '/api/accounts') return json(r, { configured: true, accounts: [{ id: ACC, email: ME, name: 'Ann', company: 'scl', kind: 'personal', status: 'active', syncWindowDays: 90 }, ...(two ? [{ id: ACC.replace(/1/g, '2'), email: 'desk@pivotscl.com', name: 'Desk', company: 'scl', kind: 'shared', status: 'active', syncWindowDays: 90 }] : [])] })
      if (p === '/api/accounts/token') return json(r, { accessToken: r.request().url().includes('2222') ? 'y' : 'x', expiresAt: Date.now() + 3e6, expiresIn: 3000, email: ME })
      return json(r, {}) })
    await c.route('https://gmail.googleapis.com/**', (r) => (/ y$/.test(r.request().headers().authorization || '') ? g.other : g).handle(r)); await c.route(/open-meteo|people\.googleapis/, (r) => r.abort())
    const p = await c.newPage(); p.setDefaultTimeout(6000); const errs = []; p.on('pageerror', (e) => errs.push(e.message))
    try { await p.goto(url); await p.locator('.row', { hasText: 'Client mail' }).first().waitFor({ timeout: 10000 }); await p.waitForTimeout(500); await T[n](p, g); if (errs.length) throw new Error('script error ' + errs[0]); console.log('PASS', n) } catch (e) { bad++; console.log('FAIL', n, '-', e.message.split('\n')[0].slice(0, 260)); await p.screenshot({ path: `${process.env.SHOTS || require('os').tmpdir()}/send-${n.slice(0, 12).replace(/\W/g, '_')}.png` }).catch(() => {}) }
    await c.close()
  }
  await Promise.all(Array.from({ length: 5 }, async () => { while (q.length) await run(q.shift()) }))
  await b.close(); console.log(bad ? `${bad} fail` : 'all pass'); process.exitCode = bad ? 1 : 0
})()
