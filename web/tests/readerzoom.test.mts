// Zoom of the reading pane (Minhaj 2026-12-03): steps stop at the ends, odd saved values land on a real step.
import { cleanZoom, stepZoom, ZOOM_STEPS } from '../src/readerZoom'

let pass = 0, fail = 0
const ok = (n: string, c: boolean, d?: unknown) => { if (c) pass++; else { fail++; if (d !== undefined) console.log('   ', JSON.stringify(d)) } console.log((c ? 'PASS ' : 'FAIL ') + n) }

ok('100 up is 110, down is 90', stepZoom(100, 1) === 110 && stepZoom(100, -1) === 90)
ok('stops at the top (200) and the bottom (70)', stepZoom(200, 1) === 200 && stepZoom(70, -1) === 70)
ok('walking up from 70 passes every step once', (() => { let z = 70; const seen = [z]; for (let i = 0; i < 20; i++) { const n = stepZoom(z, 1); if (n === z) break; seen.push(n); z = n } return JSON.stringify(seen) === JSON.stringify([...ZOOM_STEPS]) })())
ok('nothing saved, rubbish or out of range becomes a real step', cleanZoom(null) === 100 && cleanZoom('abc') === 100 && cleanZoom(undefined) === 100 && cleanZoom(5000) === 200 && cleanZoom(10) === 70 && cleanZoom('120') === 125 && cleanZoom('150') === 150)
console.log(`${pass} pass, ${fail} fail`)
if (fail) process.exit(1)
