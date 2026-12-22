import test from 'node:test'
import assert from 'node:assert/strict'
import { zoomDir } from '../src/zoomkeys.ts'
const key = (key: string, m: Partial<KeyboardEvent> = {}) => zoomDir({ key, code: '', ctrlKey: true, metaKey: false, altKey: false, shiftKey: false, ...m })
test('Ctrl with + - 0 zooms; other keys do not', () => {
  assert.deepEqual(['=', '+', '-', '0', '٠'].map((k) => key(k)), [1, 1, -1, 0, 0])
  assert.equal(key('+', { shiftKey: true }), 1)
  assert.equal(key('=', { ctrlKey: false, metaKey: true }), 1)
  assert.equal(key('-', { ctrlKey: false }), null)
  assert.equal(key('0', { altKey: true }), null) // Ctrl+Alt+0 clears the colour
  assert.equal(key('ß'), null)
  assert.equal(key('1'), null)
})
