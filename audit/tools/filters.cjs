/**
 * Filters and colours in one list (Minhaj, 2026-12-31) against a pretend Gmail and server: mark, filter, add, rename, recolour, delete, undo,
 * the same on another device, and the colours given before they went to Gmail.
 *   NODE_PATH=$(npm root -g) node audit/tools/filters.cjs <url> [story]
 */
process.on('unhandledRejection', (e) => { if (!/closed|already handled/i.test(String(e?.message))) throw e })
const { chromium, devices } = require('playwright')
const { ME, ACC, J, Gmail } = require('./pretend-gmail.cjs')
const url = process.argv[2], only = process.argv[3], SHOTS = process.env.SHOTS
const ok = (c, m) => { if (!c) throw new Error(m) }
const until = async (f, m, ms = 7000) => { for (const e = Date.now() + ms; Date.now() < e; ) { if (await f()) return; await new Promise((r) => setTimeout(r, 100)) } throw new Error(typeof m === 'function' ? await m() : m) }
const mail = (p, n) => p.locator('.list .row', { has: p.locator('.subject', { hasText: new RegExp(`^${n}$`) }) })
const mails = async (p) => (await p.locator('.list .row .subject').allInnerTexts()).map((x) => x.trim()).sort().join()
const names = (g, id) => g.msgs.get(id).labelIds.map((l) => g.labels.get(l) ?? l).join()
const chip = (p, n) => p.locator('.f-row .smart-chip', { hasText: new RegExp(`^${n}$`) })
const colours = async (p, n) => { await mail(p, n).click({ button: 'right' }); await p.waitForTimeout(350); await p.locator('.f-open').click(); await p.waitForTimeout(150) }
const mark = async (p, n, c) => { await colours(p, n); await p.locator('.ctx').getByText(c, { exact: true }).click(); await p.waitForTimeout(150) }
const edit = async (p) => { await p.locator('.f-more').click(); await p.getByRole('menuitem', { name: 'Edit filters' }).click(); await p.locator('.f-edit').waitFor(); await p.waitForTimeout(400) }
const li = (p, n) => p.locator('.f-edit li', { has: p.getByRole('button', { name: `Delete ${n}`, exact: true }) })
const dot = (p, n) => mail(p, n).locator('[aria-label^="Colour:"]').first().getAttribute('aria-label').catch(() => null)
const T = {
  'mark a mail Client, show only Client, show all': async (p, g) => {
    await mark(p, 'Unfiled', 'Client'); await until(() => names(g, 'm6') === 'INBOX,Pivot Mail/Client', () => `Gmail: ${names(g, 'm6')}`); ok(names(g, 'm7') === 'INBOX', 'took the other mail of the conversation')
    ok([...g.colours.values()].join() === '#4a86e8', `label colour ${[...g.colours.values()]}`)
    await chip(p, 'Client').click(); await until(async () => (await mails(p)) === 'Unfiled', async () => `shows ${await mails(p)}`); ok(/1 mail, Client/.test(await p.locator('.list-head, .list').first().innerText()), 'the line under the title')
    if (SHOTS) await p.screenshot({ path: `${SHOTS}/filters.png` })
    await p.getByRole('button', { name: 'Show all' }).click(); await until(async () => (await mails(p)).includes('In the inbox'), 'not all again')
    ok(!(await p.locator('.folders').innerText()).includes('Pivot Mail/') && !(await p.locator('.folders .custom', { hasText: 'Pivot Mail' }).count()), 'shown as a folder'); ok(!(await mail(p, 'Unfiled').innerText()).includes('Pivot Mail'), 'shown on the mail as a folder')
  },
  'another colour takes the place; the same again takes it off; Undo and Ctrl+Z put it back': async (p, g) => {
    await mark(p, 'Unfiled', 'Client'); await until(() => names(g, 'm6').includes('Client'), 'not marked'); await mark(p, 'Unfiled', 'Urgent'); await until(() => names(g, 'm6') === 'INBOX,Pivot Mail/Urgent', () => names(g, 'm6'))
    await mark(p, 'Unfiled', 'Urgent'); await until(() => names(g, 'm6') === 'INBOX', () => names(g, 'm6')); await p.waitForTimeout(300)
    await p.getByRole('button', { name: 'Undo' }).last().click(); await until(() => names(g, 'm6') === 'INBOX,Pivot Mail/Urgent', () => `Undo: ${names(g, 'm6')}`); ok((await dot(p, 'Unfiled')) === 'Colour: Urgent', `shows ${await dot(p, 'Unfiled')}`)
    await p.keyboard.press('Control+z'); await until(() => names(g, 'm6') === 'INBOX,Pivot Mail/Client', () => `Ctrl+Z: ${names(g, 'm6')}`)
  },
  'new colour from the mail itself: made, given, and sent to the server': async (p, g, s) => {
    await colours(p, 'Unfiled'); await p.getByText('New colour').click(); const f = p.locator('.f-new'); await f.waitFor(); await p.keyboard.type('client'); ok(await f.getByText('There is already one called').isVisible(), 'a double name'); ok(await f.getByRole('button', { name: 'Add' }).isDisabled(), 'can be added twice')
    ok(await f.getByRole('radio', { name: 'Blue, used by Client' }).isDisabled(), 'a used colour can be picked'); await f.locator('input').fill('Customs'); await f.getByRole('radio', { name: 'Pink' }).click(); await p.keyboard.press('Enter').catch(() => {}); if (await f.isVisible().catch(() => false)) await f.getByRole('button', { name: 'Add' }).click()
    await until(() => names(g, 'm6') === 'INBOX,Pivot Mail/Customs', () => names(g, 'm6')); await chip(p, 'Customs').waitFor(); await until(() => s.filters?.some((x) => x.key === 'pink' && x.name === 'Customs'), () => `server has ${JSON.stringify(s.filters)}`)
    await chip(p, 'Customs').click(); await until(async () => (await mails(p)) === 'Unfiled', 'does not filter'); await p.reload(); await chip(p, 'Customs').waitFor(); await until(async () => (await dot(p, 'Unfiled')) === 'Colour: Customs', 'gone after a restart')
  },
  'rename: also in Gmail, the mails keep it; Gmail refuses: the old name again': async (p, g) => {
    await mark(p, 'Unfiled', 'Client'); await until(() => names(g, 'm6').includes('Client'), 'not marked'); await edit(p); const i = p.getByLabel('Name of Client'); await i.fill('Key client'); await i.press('Enter')
    await until(() => names(g, 'm6') === 'INBOX,Pivot Mail/Key client', () => names(g, 'm6')); ok((await dot(p, 'Unfiled')) === 'Colour: Key client', `shows ${await dot(p, 'Unfiled')}`)
    g.refuse = () => 400; const k = p.getByLabel('Name of Key client'); await k.fill('Other'); await k.press('Enter'); await p.getByText('did not accept that name').waitFor(); ok((await p.getByLabel('Name of Key client').count()) === 1 && (await dot(p, 'Unfiled')) === 'Colour: Key client', 'not the old name')
  },
  'another colour for the same name: the mails follow': async (p, g) => {
    await mark(p, 'Unfiled', 'Client'); await until(() => names(g, 'm6').includes('Client'), 'not marked'); await chip(p, 'Client').click(); await edit(p); await p.getByRole('button', { name: 'Change the colour of Client' }).click(); await p.locator('.f-edit').getByRole('radio', { name: 'Teal' }).click()
    await until(() => [...g.colours.values()].join() === '#2a9c68', `Gmail ${[...g.colours.values()]}`); await p.keyboard.press('Escape'); await until(async () => (await mails(p)) === 'Unfiled', async () => `shows ${await mails(p)}`); ok((await dot(p, 'Unfiled')) === 'Colour: Client', 'colour lost')
  },
  'delete, Undo: nothing lost. Delete: the label goes, the mail stays': async (p, g) => {
    await mark(p, 'Unfiled', 'Client'); await until(() => names(g, 'm6').includes('Client'), 'not marked'); await edit(p); await until(async () => /1 mail/.test(await li(p, 'Client').innerText()), async () => li(p, 'Client').innerText()); await p.getByRole('button', { name: 'Delete Client' }).click()
    ok(/1 mail loses this colour\. The mails stay\./.test(await p.locator('.f-ask').innerText()), await p.locator('.f-ask').innerText()); if (SHOTS) await p.screenshot({ path: `${SHOTS}/filters-delete.png` }); await p.locator('.f-ask').getByRole('button', { name: 'Delete' }).click()
    await until(async () => !(await p.getByLabel('Name of Client').count()), 'still there'); await p.locator('.status-card', { hasText: 'Client deleted' }).getByRole('button', { name: 'Undo' }).click(); await p.getByLabel('Name of Client').waitFor(); await p.waitForTimeout(8000); ok(names(g, 'm6') === 'INBOX,Pivot Mail/Client', `after Undo ${names(g, 'm6')}`)
    await p.getByRole('button', { name: 'Delete Client' }).click(); await p.locator('.f-ask').getByRole('button', { name: 'Delete' }).click(); await until(() => names(g, 'm6') === 'INBOX', () => names(g, 'm6'), 9000); ok(g.log.at(-1) === 'x Pivot Mail/Client' && g.labels.size === 7, g.log.join(' | ')); await p.keyboard.press('Escape'); ok((await mails(p)).includes('Unfiled'), 'the mail went too')
  },
  'closed before Undo has passed: the label goes at the next start': async (p, g) => {
    await mark(p, 'Unfiled', 'Client'); await until(() => names(g, 'm6').includes('Client'), 'not marked'); await edit(p); await p.getByRole('button', { name: 'Delete Client' }).click(); await p.locator('.f-ask').getByRole('button', { name: 'Delete' }).click(); await p.waitForTimeout(900)
    await p.reload(); ok(names(g, 'm6').includes('Client'), 'too early'); await until(() => names(g, 'm6') === 'INBOX', () => names(g, 'm6'), 14000); ok((await chip(p, 'Client').count()) === 0, 'back in the list')
  },
  'a fixed filter: taken off at once, brought back, moved up': async (p) => {
    await edit(p); await p.getByRole('button', { name: 'Delete Today' }).click(); await p.getByRole('button', { name: 'Bring back Today' }).click(); await until(async () => (await p.locator('.f-edit li').last().innerText()).includes('Today'), 'not back'); await p.getByRole('button', { name: 'Move Client up' }).click(); ok((await p.locator('.f-edit li input.f-name').first().inputValue()) === 'Client' && (await p.locator('.f-edit li').first().locator('input').count()) === 1, 'not moved')
  },
  'the same list on another device: what the server has is shown': async (p, g, s) => {
    s.filters = [{ key: 'navy', name: 'Boss' }, { key: 'unread' }]; await p.reload(); await chip(p, 'Boss').waitFor(); await until(async () => (await p.locator('.f-row').innerText()).trim() === 'Boss\nUnread', async () => p.locator('.f-row').innerText())
  },
  'the server does not take it: kept here, sent later': async (p, g, s) => {
    s.down = true; await p.locator('.f-plus').click(); await p.keyboard.type('Later'); await p.keyboard.press('Enter'); await chip(p, 'Later').waitFor(); await p.waitForTimeout(900); ok(!s.filters, 'was sent'); await p.reload(); await chip(p, 'Later').waitFor(); s.down = false; await p.reload(); await until(() => s.filters?.some((x) => x.name === 'Later'), 'never sent'); await chip(p, 'Later').waitFor()
  },
  'colours given before they went to Gmail move there, once': async (p, g) => {
    await p.evaluate((k) => localStorage.setItem('pm.localmeta', JSON.stringify({ [k]: { colour: 'red' } })), `${ACC}:m6`); await p.reload(); await until(async () => (await dot(p, 'Unfiled')) === 'Colour: Urgent', async () => `shows ${await dot(p, 'Unfiled')}`)
    await until(() => names(g, 'm6') === 'INBOX,Pivot Mail/Urgent', () => names(g, 'm6'), 14000); await p.waitForTimeout(500); ok((await dot(p, 'Unfiled')) === 'Colour: Urgent', 'lost its colour'); ok(!/red/.test(await p.evaluate(() => localStorage.getItem('pm.localmeta') ?? '')), 'still kept here too')
  },
  'Gmail refuses the colour of a label: made without. Refuses the mark: put back': async (p, g) => {
    g.badColour = true; await mark(p, 'Unfiled', 'Client'); await until(() => names(g, 'm6') === 'INBOX,Pivot Mail/Client', () => names(g, 'm6'))
    await p.route('**/messages/batchModify', (r) => J(r, { error: { code: 400 } }, 400)); await mark(p, 'In the inbox', 'Client'); await p.getByText('it was put back').waitFor(); ok((await dot(p, 'In the inbox')) === null || !(await mail(p, 'In the inbox').locator('[aria-label^="Colour:"]').count()), 'still marked')
  },
  'phone: mark a mail, filter, make a new one': async (p, g) => {
    const m = p.locator('.pr', { hasText: 'Unfiled' }).filter({ hasNotText: 'earlier' }).first(); await p.getByRole('button', { name: 'Filter', exact: true }).tap(); await p.waitForTimeout(700); if (SHOTS) await p.screenshot({ path: `${SHOTS}/filters-phone.png` })
    const h = await p.locator('.f-sheet .smart-chip').evaluateAll((l) => Math.min(...l.map((x) => x.getBoundingClientRect().height))); ok(h >= 44, `chips ${h} high`)
    await p.locator('.f-sheet').getByRole('button', { name: 'New' }).tap(); await p.locator('.f-new input').fill('Customs'); await p.locator('.f-new').getByRole('button', { name: 'Add' }).tap(); await p.waitForTimeout(800); ok(!(await p.locator('.f-new').count()), 'did not close')
    const b = await m.boundingBox(); const c = await p.context().newCDPSession(p); const at = [{ x: b.x + 150, y: b.y + 40 }]; await c.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: at }); await p.waitForTimeout(750); await c.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await p.waitForTimeout(600)
    if (!(await p.locator('.f-open').count())) { await p.getByRole('button', { name: /^More/ }).last().tap(); await p.waitForTimeout(600) }
    await p.locator('.f-open').tap(); await p.waitForTimeout(400); if (SHOTS) await p.screenshot({ path: `${SHOTS}/filters-phone-mark.png` }); await p.locator('.sheet').getByText('Customs', { exact: true }).tap(); await until(() => names(g, 'm6').includes('Pivot Mail/Customs'), () => names(g, 'm6'))
  },
}
;(async () => {
  const b = await chromium.launch(); let bad = 0; const q = Object.keys(T).filter((n) => !only || n.includes(only))
  const run = async (n) => {
    const c = await b.newContext(n.startsWith('phone') ? devices['iPhone 14'] : { viewport: { width: 1440, height: 900 } }), g = new Gmail(), s = { filters: null, down: false }
    await c.addInitScript(() => localStorage.setItem('pm.lastuser', 'ann@pivotscl.com'))
    await c.route('**/api/**', (r) => { const u = new URL(r.request().url()), p = u.pathname
      if (p === '/api/auth/config') return J(r, { configured: true, company: 'scl', companies: [{ id: 'scl', name: 'Pivot Shipping', domain: 'pivotscl.com' }] })
      if (p === '/api/auth/session') return J(r, { user: { email: ME, name: 'Ann', company: 'scl', role: 'staff' } })
      if (p === '/api/accounts') return J(r, { configured: true, accounts: [{ id: ACC, email: ME, name: 'Ann', company: 'scl', kind: 'personal', status: 'active', syncWindowDays: 90 }] })
      if (p === '/api/accounts/token') return J(r, { accessToken: 'x', expiresAt: Date.now() + 3e6, expiresIn: 3000, email: ME })
      if (p === '/api/activity' && u.searchParams.has('filters')) return s.down ? J(r, { error: 'server' }, 500) : J(r, { filters: s.filters })
      if (p === '/api/activity' && r.request().method() === 'POST') { const x = JSON.parse(r.request().postData()); if (x.kind === 'filters') { if (s.down) return J(r, { error: 'server' }, 500); s.filters = x.filters; return J(r, { ok: true }) } }
      return J(r, {}) })
    await c.route('https://gmail.googleapis.com/**', (r) => g.handle(r)); await c.route(/open-meteo|people\.googleapis/, (r) => r.abort())
    const p = await c.newPage(); p.setDefaultTimeout(7000); const errs = []; p.on('pageerror', (e) => errs.push(e.message))
    try { await p.goto(url); await p.getByText('Unfiled').first().waitFor({ timeout: 12000 }); await p.waitForTimeout(900); await T[n](p, g, s); if (errs.length) throw new Error('script error ' + errs[0]); console.log('PASS', n) } catch (e) { bad++; console.log('FAIL', n, '-', e.message.split('\n').slice(0, 6).join(' / ').slice(0, 420)); await p.screenshot({ path: `${SHOTS || require('os').tmpdir()}/filters-${n.slice(0, 14).replace(/\W/g, '_')}.png` }).catch(() => {}) }
    await c.close()
  }
  await Promise.all(Array.from({ length: 4 }, async () => { while (q.length) await run(q.shift()) }))
  await b.close(); console.log(bad ? `${bad} fail` : 'all pass'); process.exitCode = bad ? 1 : 0
})()
