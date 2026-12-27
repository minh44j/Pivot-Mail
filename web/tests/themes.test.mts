import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import vm from 'node:vm'
import { LOOKS } from '../src/themes.ts'

const read = (f: string) => readFileSync(new URL(f, import.meta.url), 'utf8')
const css = read('../src/themes.css')
const block = (id: string) => css.slice(css.indexOf(`[data-look='${id}'] {`)).split('}')[0]
const vars = (id: string) => Object.fromEntries([...block(id).matchAll(/(--[\w-]+):\s*([^;]+);/g)].map((m) => [m[1], m[2]]))
const lum = (hex: string) => { const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2] }
const contrast = (a: string, b: string) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05) }

test('every theme gives every value', () => {
  const all = Object.keys(vars('night')).sort()
  assert.ok(all.length > 30)
  for (const l of LOOKS) assert.deepEqual(Object.keys(vars(l.id)).sort(), all, l.id)
})
test('letters stay readable on the ground and on the buttons', () => {
  for (const l of LOOKS) {
    const v = vars(l.id)
    for (const k of ['--night-1', '--night-2', '--night-3', '--night-flag', '--night-warn']) assert.ok(contrast(v[k], v['--night']) >= 4.5, `${l.id} ${k}`)
    assert.ok(contrast(v['--night-btn'], v['--night-btn-on']) >= 4.5 && contrast(v['--night-main'], '#ffffff') >= 4.5, l.id)
  }
})
test('the page before it is drawn, the app and the computer app know the same themes', () => {
  const desktop = read('../../desktop/src/main.ts')
  const start = (kept: Record<string, string>) => {
    const root = { dataset: {} as Record<string, string> }, meta = { content: '#0b0c24' }
    vm.runInNewContext(read('../public/theme.js'), { document: { documentElement: root, querySelectorAll: () => [meta] }, localStorage: { getItem: (k: string) => kept[k] ?? null } })
    return [root.dataset.look, root.dataset.theme, meta.content]
  }
  for (const l of LOOKS) {
    assert.equal(vars(l.id)['--night'], l.ground)
    assert.ok(desktop.includes(`${l.id}: '${l.ground}'`), `desktop ${l.id}`)
    for (const shade of ['light', 'dark']) assert.deepEqual(start({ 'pm.home': 'many', 'pm.look': l.id, 'pm.theme': shade }), [l.id, l.shade ?? shade, l.ground])
  }
  assert.deepEqual(start({ 'pm.home': '0', 'pm.look': 'pearl' }), ['night', 'light', '#0b0c24']) // signed out: the homepage is Night
  assert.deepEqual(start({ 'pm.home': 'one', 'pm.look': 'toString' }), ['night', 'light', '#0b0c24'])
  assert.deepEqual(start({}), ['night', 'light', '#0b0c24'])
})
