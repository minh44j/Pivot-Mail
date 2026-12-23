/** The sums behind the finger movements on a phone (src/phone/swipe.ts). */
import assert from 'node:assert/strict'
import { armAt, commits, direction, pulled, speedOf, stiff, PULL_AT } from '../src/phone/swipe.ts'

assert.equal(direction(4, 5), null) // too small to tell
assert.equal(direction(30, 6), 'x')
assert.equal(direction(-30, 6), 'x')
assert.equal(direction(20, 19), 'y') // slanting is scrolling, never a swipe
assert.equal(direction(3, 40), 'y')
assert.ok(armAt(320) >= 72 && armAt(390) > 95 && armAt(1200) === 120)
for (const s of [1, -1]) {
  assert.equal(commits(s * 130, 390, 0), true, 'far enough')
  assert.equal(commits(s * 60, 390, 0), false, 'too short')
  assert.equal(commits(s * 60, 390, s * 0.9), true, 'a flick')
  assert.equal(commits(s * 20, 390, s * 2), false, 'a twitch')
  assert.equal(commits(s * 60, 390, -s * 0.9), false, 'flicked back')
  assert.equal(commits(s * 130, 390, -s * 0.9), false, 'far, but flicked back')
}
assert.ok(Math.abs(stiff(500)) < 27 && stiff(-50) < 0)
assert.equal(pulled(-20), 0)
assert.ok(pulled(50) < PULL_AT && pulled(140) > PULL_AT && pulled(9999) <= 150)
// a thumb lies still for 300 ms, then flicks: only the flick counts (2026-12-23: it was not seen on a slow phone)
assert.ok(speedOf([{ x: 0, at: 0 }, { x: 17, at: 300 }, { x: 35, at: 330 }, { x: 52, at: 360 }, { x: 70, at: 390 }], 420) > 0.45)
assert.equal(speedOf([{ x: 0, at: 0 }, { x: 35, at: 50 }, { x: 70, at: 100 }], 300), 0, 'stopped before letting go')
assert.ok(speedOf([{ x: 0, at: 0 }, { x: 90, at: 80 }, { x: 60, at: 120 }], 130) < -0.45, 'flicked back')
assert.equal(speedOf([{ x: 5, at: 0 }], 10), 0)
console.log('phoneswipe: all pass')
