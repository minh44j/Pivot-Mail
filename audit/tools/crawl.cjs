/**
 * Opens every screen and state of Pivot Mail (sample mailbox, #demo), takes a picture of each and checks it:
 * accessibility rules (axe), icon buttons with no name or no tooltip, things that stick out of the window, script errors.
 *   NODE_PATH=$(npm root -g) node audit/tools/crawl.cjs <url> <out folder> [axe.min.js] [only,these]
 */
const { chromium } = require('playwright')
const fs = require('fs')
const [url, out, axePath, only] = process.argv.slice(2)
if (require.main === module) fs.mkdirSync(out, { recursive: true })
const axe = axePath && fs.existsSync(axePath) ? fs.readFileSync(axePath, 'utf8') : null
const D = { width: 1440, height: 900 }, L = { width: 1180, height: 760 }, T = { width: 820, height: 1100 }, P = { width: 390, height: 844 }
const open = async (p, t = 'Gulf Cargo Ser') => { await p.locator('.row', { hasText: t }).first().click(); await p.waitForTimeout(450) }
const gear = (p) => p.locator('.tp-gear').first().click()
const settings = (tab) => async (p) => { await gear(p); await p.getByText('All settings').click(); await p.waitForTimeout(300); if (tab) await p.locator('.settings-nav button', { hasText: tab }).click() }
const compose = async (p) => { await p.getByLabel('New mail', { exact: true }).first().click(); await p.waitForTimeout(500) }
const reply = async (p) => { await open(p); await p.locator('.reader-foot').getByLabel('Reply', { exact: true }).click(); await p.waitForTimeout(500) }
const STATES = {
  'signin': [D, null, { hash: '' }], 'signin-phone': [P, null, { hash: '' }],
  'list': [D], 'list-dark': [D, null, { dark: 1 }], 'list-laptop': [L], 'list-tablet': [T], 'list-phone': [P],
  'list-context-menu': [D, (p) => p.locator('.row').first().click({ button: 'right' })],
  'list-hover': [D, (p) => p.locator('.row').nth(2).hover()],
  'list-multi': [D, async (p) => { await p.locator('.row').nth(1).click(); await p.locator('.row').nth(4).click({ modifiers: ['Shift'] }) }],
  'list-compact': [D, async (p) => { await gear(p); await p.getByRole('menuitemradio', { name: 'Compact' }).click() }],
  'list-empty-folder': [D, async (p) => { await p.locator('.folder', { hasText: 'Junk Email' }).nth(2).click() }],
  'search-open': [D, (p) => p.locator('.tb-search input').first().click()],
  'search-results': [D, async (p) => { await p.locator('.tb-search input').first().fill('invoice'); await p.keyboard.press('Enter') }],
  'search-none': [D, async (p) => { await p.locator('.tb-search input').first().fill('zzqq'); await p.keyboard.press('Enter') }],
  'read': [D, open], 'read-dark': [D, open, { dark: 1 }], 'read-laptop': [L, open], 'read-tablet': [T, open], 'read-phone': [P, open],
  'read-details': [D, async (p) => { await open(p); await p.locator('.msg-rcpt-more, button.msg-rcpt').first().click() }],
  'read-person-menu': [D, async (p) => { await open(p); await p.locator('.msg-rcpt-more, button.msg-rcpt').first().click(); await p.locator('.md-person').nth(1).click() }],
  'read-attachments': [D, (p) => open(p, 'Vessel schedule')],
  'read-attachment-menu': [D, async (p) => { await open(p, 'Vessel schedule'); await p.locator('.att').first().click({ button: 'right' }) }],
  'read-find': [D, async (p) => { await open(p); await p.keyboard.press('F4') }],
  'read-more-menu': [D, async (p) => { await open(p); await p.locator('.reader-actions').getByLabel('More actions').click() }],
  'read-bottom': [D, async (p) => { await gear(p); await p.getByRole('menuitemradio', { name: 'Bottom' }).click(); await open(p) }],
  'read-hidden': [D, async (p) => { await gear(p); await p.getByRole('menuitemradio', { name: 'Hidden' }).click(); await open(p) }],
  'compose': [D, compose], 'compose-dark': [D, compose, { dark: 1 }], 'compose-laptop': [L, compose], 'compose-tablet': [T, compose], 'compose-phone': [P, compose],
  'compose-small': [D, async (p) => { await compose(p); await p.getByLabel('Restore size').click() }],
  'compose-suggestions': [D, async (p) => { await compose(p); await p.getByRole('combobox', { name: 'To', exact: true }).pressSequentially('sa') }],
  'compose-chips': [D, async (p) => { await compose(p); const i = p.getByRole('combobox', { name: 'To', exact: true }); await i.fill('sara@gulfcargo.example, wrong-address, hana@acme.example, '); }],
  'compose-options': [D, async (p) => { await compose(p); await p.locator('.composer-bar').getByText('Options').click() }],
  'compose-more-format': [D, async (p) => { await compose(p); await p.locator('.format-bar button').last().click() }],
  'reply': [D, reply], 'reply-phone': [P, reply],
  'settings-general': [D, settings()], 'settings-dark': [D, settings(), { dark: 1 }], 'settings-signatures': [D, settings('Signatures')],
  'filters': [D, async (p) => { await p.locator('.f-more').click(); await p.getByRole('menuitem', { name: 'Edit filters' }).click(); await p.locator('.f-edit').waitFor() }], 'filter-new': [D, async (p) => { await p.locator('.f-plus').click(); await p.locator('.f-new').waitFor() }], 'settings-users': [D, settings('Users')], 'settings-phone': [P, settings()],
  'menu-settings': [D, gear], 'menu-account': [D, (p) => p.locator('.tp-avatar').first().click()], 'menu-bell': [D, (p) => p.locator('.tp-bell').first().click()],
  'folder-menu': [D, async (p) => { await p.locator('.folder', { hasText: 'Clients' }).first().click({ button: 'right' }) }],
  'account-menu': [D, async (p) => { await p.locator('.mailbox-row').first().hover(); await p.locator('.acc-more').first().click() }],
  'dialog-shortcuts': [D, (p) => p.keyboard.press('F1')], 'dialog-goto': [D, (p) => p.keyboard.press('Control+g')],
  'dialog-new-folder': [D, (p) => p.locator('.folder.add', { hasText: 'New folder' }).first().click()], 'dialog-add-account': [D, (p) => p.locator('.add-account').click()],
  'dialog-snooze': [D, async (p) => { await p.locator('.row').first().click({ button: 'right' }); await p.getByRole('menuitem', { name: 'Snooze…' }).click() }],
  'performance': [D, async (p) => { await p.locator('.tp-avatar').first().click(); await p.getByText('Staff performance').click() }],
}
const check = () => {
  const vis = (e) => { const r = e.getBoundingClientRect(); const c = getComputedStyle(e); return r.width > 0 && r.height > 0 && c.visibility !== 'hidden' && +c.opacity > 0 && r.right > 0 && r.left < innerWidth && r.bottom > 0 && r.top < innerHeight }
  const icon = [...document.querySelectorAll('button, [role=button]')].filter((b) => vis(b) && !b.innerText?.trim() && b.querySelector('svg, img'))
  const id = (e) => `${e.className?.toString().slice(0, 40)} "${e.getAttribute('aria-label') ?? ''}"`
  return {
    noName: icon.filter((b) => !b.getAttribute('aria-label') && !b.title).map(id),
    noTip: document.documentElement.dataset.tips ? [] : icon.filter((b) => !b.title).map(id),
    outside: [...document.querySelectorAll('button, input, select, .ctx, .popover, .modal')].filter((e) => { const r = e.getBoundingClientRect(); return vis(e) && (r.right > innerWidth + 1 || r.left < -1) && !e.closest('[class*=scroll], .composer-bar, .format-bar, .settings-nav') }).map(id),
    sideways: document.documentElement.scrollWidth - innerWidth,
  }
}
module.exports = { STATES }
if (require.main === module) (async () => {
  const b = await chromium.launch()
  const names = Object.keys(STATES).filter((n) => !only || only.split(',').includes(n))
  const res = {}
  const one = async (n) => {
    const [vp, act, o = {}] = STATES[n]
    const c = await b.newContext({ viewport: vp, hasTouch: vp.width < 500 })
    const p = await c.newPage()
    p.setDefaultTimeout(4000)
    const errs = []
    p.on('pageerror', (e) => errs.push(e.message))
    if (o.dark) await p.addInitScript(() => localStorage.setItem('pm.theme', 'dark'))
    await p.goto(url + (o.hash ?? '#demo'))
    await p.waitForTimeout(900)
    if (n.includes('phone') && !['signin-phone'].includes(n)) await p.waitForTimeout(100)
    try { if (act) await act(p) } catch (e) { errs.push('STEP: ' + e.message.split('\n')[0]) }
    await p.waitForTimeout(500)
    await p.screenshot({ path: `${out}/${n}.jpg`, type: 'jpeg', quality: 82 })
    const r = { ...(await p.evaluate(check)), errs }
    if (axe) { await p.evaluate(axe); r.axe = await p.evaluate(async () => (await window.axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'] })).violations.map((v) => ({ id: v.id, impact: v.impact, n: v.nodes.length, ex: v.nodes.slice(0, 3).map((x) => x.target.join(' ').slice(0, 90) + (v.id === 'color-contrast' ? ' ' + x.any[0]?.data?.contrastRatio + ' ' + x.any[0]?.data?.fgColor + ' on ' + x.any[0]?.data?.bgColor : '')) }))) }
    res[n] = r
    await c.close()
  }
  const q = [...names]
  await Promise.all(Array.from({ length: 6 }, async () => { while (q.length) await one(q.shift()) }))
  await b.close()
  fs.writeFileSync(`${out}/report.json`, JSON.stringify(res, null, 1))
  const tally = {}
  const add = (k, n, ex) => { (tally[k] ??= { n: 0, on: new Set(), ex }).n += n; tally[k].on.add(ex.s) }
  for (const [s, r] of Object.entries(res)) {
    for (const e of r.errs) add('error ' + e.slice(0, 140), 1, { s })
    for (const k of ['noName', 'noTip', 'outside']) for (const x of r[k]) add(k + ' ' + x, 1, { s })
    if (r.sideways > 0) add('sideways scroll', 1, { s })
    for (const v of r.axe ?? []) for (const x of v.ex) add(`axe ${v.id} (${v.impact}) ${x}`, 1, { s })
  }
  console.log(names.length, 'screens')
  Object.entries(tally).sort((a, b) => b[1].on.size - a[1].on.size).forEach(([k, v]) => console.log(v.on.size, k, [...v.on].slice(0, 3).join(',')))
})()
