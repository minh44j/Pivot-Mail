// Arabic read the wrong way ("ط§ظ„...") is put right; real Arabic is never touched (Minhaj 2026-12-03).
import { fixArabicGarbled, fixArabicGarbledHtml, looksArabicGarbled } from '../src/arabicFix'

let pass = 0, fail = 0
const ok = (n: string, c: boolean, d?: unknown) => { if (c) pass++; else { fail++; if (d !== undefined) console.log('   ', JSON.stringify(d)) } console.log((c ? 'PASS ' : 'FAIL ') + n) }

const real = 'طلب عرض سعر وتسهيلات ائتمانية لإدارة سفر مجموعة البواردي القابضة، والشركات التابعة لها'
const garble = (s: string) => new TextDecoder('windows-1256').decode(Buffer.from(s, 'utf8'))
const bad = garble(real)

ok('the garbled form really looks garbled, the real one does not', looksArabicGarbled(bad) && !looksArabicGarbled(real), bad.slice(0, 40))
ok('garbled Arabic is repaired exactly', fixArabicGarbled(bad).text === real && fixArabicGarbled(bad).fixed >= 1)
ok('real Arabic is left alone', fixArabicGarbled(real).fixed === 0 && fixArabicGarbled(real).text === real)
ok('English is left alone', fixArabicGarbled('Please send the invoice').text === 'Please send the invoice')
ok('Arabic and English together (garbled): both come out right', fixArabicGarbled(`Dear team ${bad} Thanks, PS2690001`).text === `Dear team ${real} Thanks, PS2690001`)
ok('lines and numbers around garbled Arabic survive', fixArabicGarbled(`1. ${bad}\n2. ${bad}`).text === `1. ${real}\n2. ${real}`)
const html = `<p dir="rtl" style="x:1">${bad}</p><a href="https://x.example/?q=طظ">link</a>`
const h = fixArabicGarbledHtml(html)
ok('HTML: only the text between tags is repaired', h.html === `<p dir="rtl" style="x:1">${real}</p><a href="https://x.example/?q=طظ">link</a>` && h.fixed === 1, h.html)
console.log(`${pass} pass, ${fail} fail`)
if (fail) process.exit(1)
