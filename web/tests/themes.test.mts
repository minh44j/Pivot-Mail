import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import vm from 'node:vm'
import { firstLook, groundOf, LOOKS } from '../src/themes.ts'

const read = (f: string) => readFileSync(new URL(f, import.meta.url), 'utf8')
const css = read('../src/themes.css')
const block = (id: string) => css.slice(css.indexOf(`[data-look='${id}'] {`)).split('}')[0]
const pick = (text: string) => Object.fromEntries([...text.matchAll(/(--[\w-]+):\s*([^;]+);/g)].map((m) => [m[1], m[2]]))
const vars = (id: string) => pick(block(id))
const pearlDark = pick(css.slice(css.indexOf(".theme-pic[data-look='pearl'][data-dark] {")).split('}')[0])
const lum = (hex: string) => { const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2] }
const contrast = (a: string, b: string) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05) }

test('every theme gives every value', () => {
  const all = Object.keys(vars('night')).sort()
  assert.ok(all.length > 30)
  for (const l of LOOKS) assert.deepEqual(Object.keys(vars(l.id)).sort(), all, l.id)
  assert.deepEqual(Object.keys(pearlDark).sort(), all)
})
test('letters stay readable on the ground and on the buttons', () => {
  for (const [id, v] of [...LOOKS.map((l) => [l.id, vars(l.id)] as const), ['pearl dark', pearlDark] as const]) {
    for (const k of ['--night-1', '--night-2', '--night-3', '--night-flag', '--night-warn']) assert.ok(contrast(v[k], v['--night']) >= 4.5, `${id} ${k}`)
    assert.ok(contrast(v['--night-btn'], v['--night-btn-on']) >= 4.5 && contrast(v['--night-main'], '#ffffff') >= 4.5, id)
  }
})
test('the page before it is drawn, the app and the computer app know the same themes', () => {
  const desktop = read('../../desktop/src/main.ts')
  const start = (kept: Record<string, string>) => {
    const set: Record<string, string> = {}
    const root = { dataset: {} as Record<string, string>, setAttribute: () => {}, style: { setProperty: (k: string, v: string) => void (set[k] = v) } }, meta = { content: '#0b0c24' }
    vm.runInNewContext(read('../public/theme.js'), { window: { addEventListener: () => {}, setTimeout: () => 0 }, document: { addEventListener: () => {}, documentElement: root, querySelectorAll: () => [meta] }, navigator: { userAgent: 'Mozilla' }, localStorage: { getItem: (k: string) => kept[k] ?? null } })
    assert.equal(set['--first'], meta.content) // the first picture has the same colour
    return [root.dataset.look, root.dataset.theme, meta.content]
  }
  const launch = read('../../audit/tools/launch.py')
  for (const l of LOOKS) {
    assert.equal(vars(l.id)['--night'], l.ground)
    for (const shade of ['light', 'dark'] as const) assert.ok(launch.includes(`'${l.id}-${shade}': '${groundOf(l.id, shade)}'`), `launch picture ${l.id} ${shade}`)
    assert.ok(desktop.includes(`${l.id}: '${l.ground}'`), `desktop ${l.id}`)
    for (const shade of ['light', 'dark'] as const)
      assert.deepEqual(start({ 'pm.home': 'many', 'pm.look': l.id, [l.own ? `pm.theme.${l.id}` : 'pm.theme']: shade }), [l.id, shade, groundOf(l.id, shade)])
    assert.equal(start({ 'pm.home': 'many', 'pm.look': l.id })[1], l.own ?? 'light')
  }
  assert.equal(pearlDark['--night'], groundOf('pearl', 'dark'))
  assert.ok(desktop.includes(`PEARL_DARK = '${groundOf('pearl', 'dark')}'`))
  // chosen before each had its own switch: Graphite stays dark, whatever Night was left at
  assert.equal(start({ 'pm.home': 'many', 'pm.look': 'graphite', 'pm.theme': 'light' })[1], 'dark')
  assert.deepEqual(start({ 'pm.home': '0', 'pm.look': 'graphite', 'pm.theme': 'dark' }), ['pearl', 'light', '#ffffff']) // signed out: the homepage is plain white
  // nothing chosen: Pearl, light; whoever had switched to dark mail before there were themes stays in Night, dark
  assert.deepEqual(start({ 'pm.home': 'one', 'pm.look': 'toString' }), ['pearl', 'light', '#e4e9f0'])
  assert.deepEqual(start({ 'pm.home': 'one', 'pm.theme': 'light' }), ['pearl', 'light', '#e4e9f0'])
  assert.deepEqual(start({ 'pm.home': 'one', 'pm.theme': 'dark' }), ['night', 'dark', '#0b0c24'])
  assert.deepEqual([firstLook(null), firstLook('light'), firstLook('dark')], ['pearl', 'pearl', 'night'])
  assert.deepEqual(start({}), ['pearl', 'light', '#ffffff'])
})
