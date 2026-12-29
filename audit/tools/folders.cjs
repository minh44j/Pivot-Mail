/**
 * Folders inside folders against a pretend Gmail: shown as Gmail shows them, renamed, moved, made and deleted together, on computer and phone.
 *   NODE_PATH=$(npm root -g) node audit/tools/folders.cjs <url>
 */
process.on('unhandledRejection', (e) => { if (!/closed|already handled/i.test(String(e?.message))) throw e })
const { chromium, devices } = require('playwright')
const url = process.argv[2], only = process.argv[3], SHOTS = process.env.SHOTS
const ME = 'ann@pivotscl.com', ACC = '11111111-1111-4111-8111-111111111111', H = { 'access-control-allow-origin': '*' }
const J = (r, b, status = 200) => r.fulfill({ status, contentType: 'application/json', headers: H, body: JSON.stringify(b) })
const ok = (c, m) => { if (!c) throw new Error(m) }
const until = async (f, m, ms = 7000) => { for (const e = Date.now() + ms; Date.now() < e; ) { if (await f()) return; await new Promise((r) => setTimeout(r, 100)) } throw new Error(m) }
const NAMES = ['FLEXY', 'FLEXY/HAFEDH', 'FLEXY/HAFEDH/PVT642-2X40HC', 'FLEXY/HAFEDH/PVT647-SZ25', 'JERAISY', 'JERAISY/PVT675-SHA', 'AHMED NABIL/PVT660']
class Gmail {
  constructor() {
    this.labels = new Map(NAMES.map((n, i) => [`Label_${i + 1}`, n])); this.log = []; this.hist = 1000; this.events = []; this.refuse = () => 0; this.asked = 0
    const day = 86400000, add = (id, subject, labelIds, age) => [id, { id, threadId: `t${id}`, labelIds, at: Date.now() - age, subject }]
    this.msgs = new Map([add('m1', 'In the inbox', ['INBOX', 'Label_3', 'UNREAD'], 1e6), add('m2', 'Archived one', ['Label_3'], 2 * day), add('m3', 'A year old', ['Label_3'], 370 * day), add('m4', 'Thrown away', ['Label_3', 'TRASH'], day), add('m5', 'Of HAFEDH itself', ['INBOX', 'Label_2'], day), add('m6', 'Unfiled', ['INBOX'], 2e6), add('m7', 'Re: Unfiled earlier', ['INBOX'], 3e6)]); this.msgs.get('m7').threadId = 'tm6'
  }
  full(m) { return { id: m.id, threadId: m.threadId, labelIds: m.labelIds, snippet: 'x', internalDate: String(m.at), historyId: '1', payload: { mimeType: 'text/plain', headers: [{ name: 'From', value: 'Client <c@x.example>' }, { name: 'To', value: ME }, { name: 'Subject', value: m.subject }, { name: 'Date', value: new Date(m.at).toUTCString() }], body: { size: 5, data: 'SGVsbG8' } } } }
  handle(r) {
    const q = r.request(), u = new URL(q.url()), M = q.method(), p = u.pathname.replace('/gmail/v1/users/me', '')
    if (M === 'OPTIONS') return r.fulfill({ status: 204, headers: { ...H, 'access-control-allow-methods': '*', 'access-control-allow-headers': 'authorization,content-type' } })
    if (p.startsWith('/batch')) {
      const ids = [...q.postData().matchAll(/\/messages\/(m\d+)/g)].map((x) => x[1])
      return r.fulfill({ status: 200, headers: { ...H, 'access-control-expose-headers': 'content-type', 'content-type': 'multipart/mixed; boundary=bb' }, body: ids.map((id, i) => `--bb\r\nContent-Type: application/http\r\nContent-ID: <response-item${i}>\r\n\r\nHTTP/1.1 200 OK\r\nContent-Type: application/json\r\n\r\n${JSON.stringify(this.full(this.msgs.get(id)))}\r\n`).join('') + '--bb--' })
    }
    const id = /^\/labels\/(Label_\d+)$/.exec(p)?.[1]
    if (id && M === 'PATCH') { const { name } = JSON.parse(q.postData()); this.log.push(`${this.labels.get(id)} > ${name}`); const no = this.refuse(name); if (no) return J(r, { error: { code: no } }, no); this.labels.set(id, name); return J(r, { id, name }) }
    if (id && M === 'DELETE') { this.log.push(`x ${this.labels.get(id)}`); this.labels.delete(id); for (const m of this.msgs.values()) m.labelIds = m.labelIds.filter((l) => l !== id); return r.fulfill({ status: 204, headers: H }) }
    if (p === '/labels' && M === 'POST') { const { name } = JSON.parse(q.postData()), n = `Label_${50 + this.log.length}`; this.log.push(`+ ${name}`); this.labels.set(n, name); return J(r, { id: n, name }) }
    if (p === '/labels') { this.asked++; return J(r, { labels: [...['INBOX', 'SENT', 'DRAFT', 'TRASH', 'SPAM', 'UNREAD', 'STARRED'].map((x) => ({ id: x, name: x, type: 'system' })), ...[...this.labels].map(([i, name]) => ({ id: i, name, type: 'user' }))] }) }
    if (p.startsWith('/labels/')) return J(r, { messagesUnread: 1 })
    if (p === '/profile') return J(r, { emailAddress: ME, messagesTotal: 6, threadsTotal: 6, historyId: String(this.hist) })
    if (p === '/history') return J(r, { historyId: String(this.hist), history: this.events.filter((e) => +e.id > +u.searchParams.get('startHistoryId')) })
    if (p === '/messages') {
      const s = u.searchParams.get('q') || '', L = u.searchParams.getAll('labelIds'), days = +(/newer_than:(\d+)d/.exec(s)?.[1] ?? 1e5)
      const l = [...this.msgs.values()].filter((m) => L.every((a) => m.labelIds.includes(a)) && (L.includes('TRASH') || !m.labelIds.includes('TRASH')) && Date.now() - m.at < days * 86400000 && !/has:attachment/.test(s) && (L.length || !/in:|is:/.test(s)))
      return J(r, { messages: l.map((m) => ({ id: m.id, threadId: m.threadId })) })
    }
    if (p === '/messages/batchModify') { const b = JSON.parse(q.postData()); for (const id of b.ids) { const m = this.msgs.get(id); m.labelIds = [...new Set([...m.labelIds, ...b.addLabelIds])].filter((x) => !b.removeLabelIds.includes(x)) } this.log.push(`one ${b.ids} +${b.addLabelIds.map((x) => this.labels.get(x) ?? x)} -${b.removeLabelIds.map((x) => this.labels.get(x) ?? x)}`); return r.fulfill({ status: 204, headers: H }) }
    const bin = /^\/(threads|messages)\/(\w+)\/(un)?trash$/.exec(p)
    if (bin) { this.log.push(`${bin[3] ?? ''}trash ${bin[1]} ${bin[2]}`); for (const m of this.msgs.values()) if (bin[1] === 'threads' ? m.threadId === bin[2] : m.id === bin[2]) m.labelIds = bin[3] ? m.labelIds.filter((x) => x !== 'TRASH') : [...m.labelIds.filter((x) => x !== 'INBOX'), 'TRASH']; return J(r, { id: bin[2] }) }
    const mod = /^\/threads\/t(m\d+)\/modify$/.exec(p)?.[1]
    if (mod) { const b = JSON.parse(q.postData()); this.log.push(`file ${mod} ${(b.addLabelIds ?? []).map((x) => this.labels.get(x) ?? x)}`); for (const m of this.msgs.values()) if (m.threadId === `t${mod}`) m.labelIds = [...new Set([...m.labelIds, ...(b.addLabelIds ?? [])])].filter((x) => !(b.removeLabelIds ?? []).includes(x)); return J(r, { id: `t${mod}` }) }
    const t = /^\/threads\/t(m\d+)$/.exec(p)?.[1], one = /^\/messages\/(m\d+)$/.exec(p)?.[1]
    if (t) return J(r, { id: `t${t}`, messages: [...this.msgs.values()].filter((m) => m.threadId === `t${t}`).map((m) => this.full(m)) })
    if (one) return J(r, this.full(this.msgs.get(one)))
    return J(r, {})
  }
}
const tree = (p) => p.evaluate(() => [...document.querySelectorAll('.folders .custom')].filter((x) => !x.closest('.fold-collapse[aria-hidden]')).map((x) => ' '.repeat(+x.style.getPropertyValue('--deep')) + x.querySelector('.grow').textContent + (x.querySelector('.count') ? ` (${x.querySelector('.count').textContent})` : '')).join('\n'))
const row = (p, n) => p.locator('.folders .custom', { has: p.locator('.grow', { hasText: new RegExp(`^${n}$`) }) })
const fold = async (p, n) => { await row(p, n).locator('.folder-fold').click(); await p.waitForTimeout(450) }
const menu = async (p, n, what) => { await row(p, n).click({ button: 'right' }); await p.locator('.ctx').getByText(what).click(); await p.locator('.modal.small').waitFor() }
const mails = async (p) => (await p.locator('.list .row .subject').allInnerTexts()).map((x) => x.trim()).sort().join()
const FOLDED = 'AHMED NABIL/PVT660\nFLEXY (1)\nJERAISY'
const T = {
  'shown as Gmail shows them: closed at first, opened with the arrow, kept after a restart': async (p) => {
    await until(async () => (await tree(p)) === FOLDED, `closed: ${await tree(p)}`)
    await fold(p, 'FLEXY'); await fold(p, 'HAFEDH')
    const open = 'AHMED NABIL/PVT660\nFLEXY\n HAFEDH\n  PVT642-2X40HC (1)\n  PVT647-SZ25\nJERAISY'
    ok((await tree(p)) === open, `open: ${await tree(p)}`)
    const x = await p.evaluate(() => [...document.querySelectorAll('.folders .custom')].slice(1, 4).map((c) => c.querySelector('.folder svg').getBoundingClientRect().left))
    ok(x[1] - x[0] === 16 && x[2] - x[1] === 16, `steps ${x}`)
    ok((await p.locator('.folders .folder svg').nth(4).boundingBox()).x === x[0], 'the folders stand on another line than Inbox')
    if (SHOTS) await p.screenshot({ path: `${SHOTS}/folders.png` })
    await p.reload(); await until(async () => (await tree(p)) === open, 'not kept')
    await fold(p, 'FLEXY'); ok((await tree(p)) === FOLDED, 'not closed again')
  },
  'the keyboard: right opens, left closes; what is closed cannot be reached with Tab': async (p) => {
    await row(p, 'FLEXY').locator('.folder').focus(); await p.keyboard.press('ArrowRight'); await p.waitForTimeout(400); ok((await tree(p)).includes(' HAFEDH'), 'not opened')
    await p.keyboard.press('ArrowLeft'); await p.waitForTimeout(400); ok((await tree(p)) === FOLDED, 'not closed')
    for (let i = 0; i < 8; i++) { await p.keyboard.press('Tab'); ok(!(await p.evaluate(() => Boolean(document.activeElement.closest('.fold-collapse[aria-hidden]')))), 'went into a closed folder') }
  },
  'a folder holds all its mail: archived, and a year old; not what was thrown away': async (p) => {
    await fold(p, 'FLEXY'); await fold(p, 'HAFEDH'); await row(p, 'PVT642-2X40HC').locator('.folder').click()
    await until(async () => (await mails(p)) === 'A year old,Archived one,In the inbox', `holds ${await mails(p)}`)
    ok(await p.evaluate(() => [...document.querySelectorAll('*')].some((x) => !x.closest('.folders') && x.children.length < 3 && [...x.childNodes].some((c) => c.nodeType === 3 && c.data === 'PVT642-2X40HC'))), 'the title is not its short name')
    await row(p, 'HAFEDH').locator('.folder').click(); await until(async () => (await mails(p)) === 'Of HAFEDH itself', `HAFEDH holds ${await mails(p)}`)
  },
  'renaming takes the inner ones along; the open one stays open and on screen': async (p, g) => {
    await fold(p, 'FLEXY'); await fold(p, 'HAFEDH'); await row(p, 'PVT642-2X40HC').locator('.folder').click(); await p.waitForTimeout(500)
    await menu(p, 'FLEXY', 'Rename or move'); ok((await p.locator('.modal.small').innerText()).includes('3 folders inside move along'), 'does not say that they move along')
    await p.locator('.modal.small input').fill('FLEXI'); await p.locator('.modal.small .primary').click()
    await until(() => [...g.labels.values()].join() === 'FLEXI,FLEXI/HAFEDH,FLEXI/HAFEDH/PVT642-2X40HC,FLEXI/HAFEDH/PVT647-SZ25,JERAISY,JERAISY/PVT675-SHA,AHMED NABIL/PVT660', `Gmail: ${[...g.labels.values()]}`)
    await until(async () => (await tree(p)).startsWith('AHMED NABIL/PVT660\nFLEXI\n HAFEDH\n  PVT642-2X40HC (1)'), `shows ${await tree(p)}`)
    ok((await row(p, 'PVT642-2X40HC').locator('.folder.active').count()) === 1, 'no longer chosen'); ok((await mails(p)) === 'A year old,Archived one,In the inbox', `lost mail: ${await mails(p)}`)
    await p.reload(); await until(async () => (await tree(p)).includes('  PVT642-2X40HC'), 'closed after a restart')
  },
  'refused halfway: the old names are back, here and in Gmail': async (p, g) => {
    g.refuse = (n) => (n.endsWith('PVT647-SZ25') && n.startsWith('FLEXI') ? 400 : 0); await menu(p, 'FLEXY', 'Rename or move'); await p.locator('.modal.small input').fill('FLEXI'); await p.locator('.modal.small .primary').click()
    await p.getByText('Gmail did not accept that change').waitFor(); ok([...g.labels.values()].join() === NAMES.join(), `Gmail: ${[...g.labels.values()]}`); ok((await tree(p)) === FOLDED, await tree(p))
  },
  'moved into another folder, which opens to show it': async (p, g) => {
    await fold(p, 'FLEXY'); await menu(p, 'HAFEDH', 'Rename or move'); const o = await p.locator('.modal.small select option').allInnerTexts(); ok(!o.some((x) => /HAFEDH|PVT64/.test(x)), `offers itself: ${o}`)
    await p.locator('.modal.small select').selectOption('JERAISY'); await p.locator('.modal.small .primary').click()
    await until(async () => (await tree(p)) === 'AHMED NABIL/PVT660\nFLEXY\nJERAISY\n HAFEDH (1)\n PVT675-SHA', `shows ${await tree(p)}`); ok(g.labels.get('Label_3') === 'JERAISY/HAFEDH/PVT642-2X40HC', g.labels.get('Label_3'))
  },
  'a new one inside a folder; the same name twice is refused': async (p, g) => {
    await menu(p, 'JERAISY', 'New folder inside'); await p.locator('.modal.small input').fill('PVT675-SHA'); await p.locator('.modal.small .primary').click(); ok((await p.locator('.modal.small .err').innerText()).includes('already exists'), 'taken twice')
    await p.locator('.modal.small input').fill('PVT700'); await p.locator('.modal.small .primary').click(); await until(async () => (await tree(p)).endsWith('JERAISY\n PVT675-SHA\n PVT700'), `shows ${await tree(p)}`); ok(g.log.includes('+ JERAISY/PVT700'), g.log.join())
  },
  'deleting says how many, and never deletes mail': async (p, g) => {
    await menu(p, 'FLEXY', 'Delete folder'); ok(/3 folders inside it/.test(await p.locator('.modal.small').innerText()), await p.locator('.modal.small').innerText()); await p.locator('.modal.small .primary').click()
    await until(async () => (await tree(p)) === 'AHMED NABIL/PVT660\nJERAISY', `shows ${await tree(p)}`); ok(g.msgs.size === 7 && !g.log.some((x) => /TRASH/.test(x)), 'mail touched')
  },
  'renamed in Gmail: here too, at the next start, with its mail': async (p, g) => {
    await fold(p, 'JERAISY'); await p.waitForTimeout(400); g.labels.set('Label_5', 'AL JERAISY'); g.labels.set('Label_6', 'AL JERAISY/PVT675-SHA'); await p.reload()
    await until(async () => (await tree(p)) === 'AHMED NABIL/PVT660\nAL JERAISY\n PVT675-SHA\nFLEXY (1)', `shows ${await tree(p)}`)
  },
  'made in Gmail while this is open: there with its first mail': async (p, g) => {
    await p.waitForTimeout(800); g.labels.set('Label_9', 'JERAISY/NEW ONE'); g.msgs.get('m6').labelIds.push('Label_9'); g.hist++; g.events.push({ id: String(g.hist), labelsAdded: [{ message: { id: 'm6', threadId: 'tm6', labelIds: g.msgs.get('m6').labelIds }, labelIds: ['Label_9'] }] })
    await fold(p, 'JERAISY'); await until(async () => (await tree(p)).includes(' NEW ONE'), `shows ${await tree(p)}`, 40000); await row(p, 'NEW ONE').locator('.folder').click(); await until(async () => (await mails(p)) === 'Unfiled', `holds ${await mails(p)}`)
  },
  'a mail held over a closed folder opens it, and drops into one inside': async (p, g) => {
    const from = await p.locator('.list .row', { hasText: 'Unfiled' }).first().boundingBox(); await p.mouse.move(from.x + 90, from.y + 20); await p.mouse.down(); await p.mouse.move(from.x + 70, from.y + 25, { steps: 4 })
    const over = async (n) => { const b = await row(p, n).boundingBox(); for (let i = 0; i < 3; i++) await p.mouse.move(b.x + 60 + i, b.y + 14, { steps: 3 }) }
    await over('JERAISY'); await p.waitForTimeout(1300); ok((await tree(p)).includes(' PVT675-SHA'), 'did not open'); await over('PVT675-SHA'); await p.waitForTimeout(200); await p.mouse.up()
    await until(() => g.log.includes('one m6 +JERAISY/PVT675-SHA -INBOX'), `Gmail was asked: ${g.log}`)
    await p.getByText('Moved to PVT675-SHA').waitFor(); await until(async () => !(await mails(p)).split(',').includes('Unfiled'), 'still in the Inbox')
    await row(p, 'PVT675-SHA').locator('.folder').click(); await until(async () => (await mails(p)) === 'Unfiled', `the folder holds ${await mails(p)}`)
  },
  'moved from the Inbox, then Undo: back in the Inbox and out of the folder, also in Gmail': async (p, g) => {
    await p.locator('.list .row', { hasText: 'Unfiled' }).first().click(); await p.keyboard.press('Control+Shift+v'); await p.keyboard.type('pvt647'); await p.waitForTimeout(250); await p.keyboard.press('Enter')
    await until(() => g.msgs.get('m6').labelIds.join() === 'Label_4', `has ${g.msgs.get('m6').labelIds}`); await p.getByRole('button', { name: 'Undo' }).click()
    await until(() => g.msgs.get('m6').labelIds.join() === 'INBOX', `after Undo: ${g.msgs.get('m6').labelIds}`); await until(async () => (await mails(p)).includes('Unfiled'), 'not back in the Inbox')
  },
  'from one folder to another: out of the first; Undo puts it back': async (p, g) => {
    await fold(p, 'FLEXY'); await fold(p, 'HAFEDH'); await row(p, 'PVT642-2X40HC').locator('.folder').click(); await until(async () => (await mails(p)).includes('Archived one'), 'not there')
    await p.locator('.list .row', { hasText: 'Archived one' }).click(); await p.keyboard.press('Control+Shift+v'); await p.keyboard.type('pvt647'); await p.waitForTimeout(250); await p.keyboard.press('Enter')
    await until(() => g.msgs.get('m2').labelIds.join() === 'Label_4', `has ${g.msgs.get('m2').labelIds}`); await until(async () => (await mails(p)) === 'A year old,In the inbox', `still shows ${await mails(p)}`)
    await p.getByRole('button', { name: 'Undo' }).click(); await until(() => g.msgs.get('m2').labelIds.join() === 'Label_3', `after Undo: ${g.msgs.get('m2').labelIds}`); await until(async () => (await mails(p)).includes('Archived one'), 'not back')
  },
  'one mail of a conversation: Delete, Archive, Junk, Snooze and read take only that one': async (p, g) => {
    const L = (id) => g.msgs.get(id).labelIds.join(), pick = async () => { await until(async () => (await p.locator('.list .row .subject', { hasText: /^Unfiled$/ }).count()) === 1, 'the mail is not in the list'); await p.locator('.list .row', { has: p.locator('.subject', { hasText: /^Unfiled$/ }) }).click(); await p.waitForTimeout(300) }
    const back = async () => { await p.getByRole('button', { name: 'Undo' }).last().click(); await until(() => L('m6') === 'INBOX', `after Undo ${L('m6')}`); await p.waitForTimeout(500) }
    await pick(); await p.keyboard.press('Delete'); await until(() => L('m6') === 'TRASH', `Delete: ${L('m6')}`); ok(L('m7') === 'INBOX', `Delete took the other one: ${L('m7')}`); ok((await mails(p)).includes('Re: Unfiled earlier'), 'the other one left the screen'); await back()
    const act = async (name) => { await p.locator('.list .row', { has: p.locator('.subject', { hasText: /^Unfiled$/ }) }).click({ button: 'right' }); await p.waitForTimeout(300) /* the menu slides in: pressed at once, the line beside it is hit */; await p.locator('.ctx').getByText(name, { exact: true }).first().click() }
    await act('Archive'); await until(() => L('m6') === '', `Archive: ${L('m6')}`); ok(L('m7') === 'INBOX', `Archive took the other one: ${L('m7')}`); await back()
    await act('Report junk'); await until(() => L('m6') === 'SPAM', `Junk: ${L('m6')}`); ok(L('m7') === 'INBOX', `Junk took the other one: ${L('m7')}`); await back()
    await act('Snooze…'); await p.locator('.modal').getByText(/Tomorrow/).first().click(); await until(() => L('m6') === '', `Snooze: ${L('m6')}`); ok(L('m7') === 'INBOX', `Snooze took the other one: ${L('m7')}`); await back()
    for (const id of ['m6', 'm7']) g.msgs.get(id).labelIds.push('UNREAD'); await p.reload(); await until(async () => (await p.locator('.list .row.unread').count()) >= 3, 'not unread'); await p.locator('.list .row', { has: p.locator('.subject', { hasText: /^Unfiled$/ }) }).hover(); await p.getByRole('button', { name: 'Mark as read: Unfiled' }).click(); await until(() => L('m6') === 'INBOX', `read: ${L('m6')}`); ok(L('m7') === 'INBOX,UNREAD', `read marked the other one: ${L('m7')}`)
    ok(!g.log.some((x) => /threads|^file/.test(x)), g.log.join(' | '))
  },
  'conversations as one row: Delete takes the whole one': async (p, g) => { await p.evaluate(() => localStorage.setItem('pm.threaded', 'true')); await p.reload(); await p.locator('.list .row', { hasText: 'Unfiled' }).first().click(); await p.keyboard.press('Delete'); await until(() => g.msgs.get('m7').labelIds.join() === 'TRASH' && g.msgs.get('m6').labelIds.join() === 'TRASH', g.log.join()) },
  'Gmail refuses: it is back in the Inbox': async (p, g) => {
    await p.route('**/messages/batchModify', (r) => J(r, { error: { code: 400 } }, 400)); await p.locator('.list .row', { hasText: 'Unfiled' }).first().click(); await p.keyboard.press('Control+Shift+v'); await p.keyboard.type('pvt647'); await p.waitForTimeout(250); await p.keyboard.press('Enter')
    await p.getByText('it was put back').waitFor(); ok((await mails(p)).includes('Unfiled') && g.msgs.get('m6').labelIds.join() === 'INBOX', 'lost')
  },
  'conversations as one row: the whole one moves': async (p, g) => {
    await p.evaluate(() => localStorage.setItem('pm.threaded', 'true')); await p.reload(); await p.locator('.list .row', { hasText: 'Unfiled' }).first().click(); await p.keyboard.press('Control+Shift+v'); await p.keyboard.type('pvt647'); await p.waitForTimeout(250); await p.keyboard.press('Enter')
    await until(() => g.msgs.get('m6').labelIds.join() === 'Label_4', `has ${g.msgs.get('m6').labelIds}; ${g.log}`); ok(g.log.some((x) => x.startsWith('file m6')), g.log.join())
  },
  'Go to folder finds one by its short name and says where it is': async (p) => { await p.keyboard.press('Control+y'); await p.keyboard.type('pvt642'); await p.waitForTimeout(250); const t = await p.locator('[role=option]').first().innerText(); ok(/PVT642-2X40HC/.test(t) && /in FLEXY › HAFEDH/.test(t), t); await p.keyboard.press('Enter'); await until(async () => (await mails(p)).includes('Archived one'), 'not opened') },
  'phone: the same tree, wide enough for a finger': async (p) => {
    await p.locator('.ph-logo').first().tap(); await p.waitForTimeout(900); if (!(await row(p, 'FLEXY').isVisible())) await p.locator('.ph-panel .mailbox-head').first().tap(); await p.waitForTimeout(700)
    const a = await row(p, 'FLEXY').locator('.folder-fold').boundingBox(); ok(a.width >= 34 && a.height >= 44, `the arrow is ${a.width}x${a.height}`)
    await row(p, 'FLEXY').locator('.folder-fold').tap(); await p.waitForTimeout(500); await row(p, 'HAFEDH').locator('.folder-fold').tap(); await p.waitForTimeout(500); ok((await tree(p)).includes('\n  PVT642-2X40HC (1)'), await tree(p))
    const x = await p.evaluate(() => [...document.querySelectorAll('.ph-panel .mailbox .folder:not(.add) > svg')].map((s) => Math.round(s.getBoundingClientRect().left))); ok(x[0] === x[6], `icons at ${x}`)
    if (SHOTS) await p.screenshot({ path: `${SHOTS}/folders-phone.png` })
    await row(p, 'HAFEDH').locator('.folder-more').tap(); await p.waitForTimeout(400); await p.getByText('New folder inside…').waitFor(); await p.keyboard.press('Escape'); await p.waitForTimeout(700)
    await row(p, 'PVT642-2X40HC').locator('.folder').tap(); await until(async () => (await p.locator('body').innerText()).includes('A year old'), 'the folder does not open')
  },
}
;(async () => {
  const b = await chromium.launch(); let bad = 0; const q = Object.keys(T).filter((n) => !only || n.includes(only))
  const run = async (n) => {
    const c = await b.newContext(n.startsWith('phone') ? devices['iPhone 14'] : { viewport: { width: 1440, height: 900 } }), g = new Gmail()
    await c.addInitScript(() => localStorage.setItem('pm.lastuser', 'ann@pivotscl.com'))
    await c.route('**/api/**', (r) => { const p = new URL(r.request().url()).pathname
      if (p === '/api/auth/config') return J(r, { configured: true, company: 'scl', companies: [{ id: 'scl', name: 'Pivot Shipping', domain: 'pivotscl.com' }] })
      if (p === '/api/auth/session') return J(r, { user: { email: ME, name: 'Ann', company: 'scl', role: 'staff' } })
      if (p === '/api/accounts') return J(r, { configured: true, accounts: [{ id: ACC, email: ME, name: 'Ann', company: 'scl', kind: 'personal', status: 'active', syncWindowDays: 90 }] })
      if (p === '/api/accounts/token') return J(r, { accessToken: 'x', expiresAt: Date.now() + 3e6, expiresIn: 3000, email: ME })
      return J(r, {}) })
    await c.route('https://gmail.googleapis.com/**', (r) => g.handle(r)); await c.route(/open-meteo|people\.googleapis/, (r) => r.abort())
    const p = await c.newPage(); p.setDefaultTimeout(7000); const errs = []; p.on('pageerror', (e) => errs.push(e.message))
    try { await p.goto(url); await p.getByText('Unfiled').first().waitFor({ timeout: 12000 }); if (!n.startsWith('phone')) await row(p, 'JERAISY').waitFor(); await p.waitForTimeout(400); await T[n](p, g); if (errs.length) throw new Error('script error ' + errs[0]); console.log('PASS', n) } catch (e) { bad++; console.log('FAIL', n, '-', e.message.split('\n').slice(0, 9).join(' / ').slice(0, 420)); await p.screenshot({ path: `${SHOTS || require('os').tmpdir()}/folders-${n.slice(0, 14).replace(/\W/g, '_')}.png` }).catch(() => {}) }
    await c.close()
  }
  await Promise.all(Array.from({ length: 4 }, async () => { while (q.length) await run(q.shift()) }))
  await b.close(); console.log(bad ? `${bad} fail` : 'all pass'); process.exitCode = bad ? 1 : 0
})()
