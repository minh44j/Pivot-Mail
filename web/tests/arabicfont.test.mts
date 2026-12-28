import test from 'node:test'
import assert from 'node:assert/strict'
import { arabicFirst, arabicFirstCss, arabicFontOff } from '../src/arabicFirst.ts'
import { shownRules } from '../src/compose/arabicShown.ts'
test('the Arabic font goes first in styles, and only in Arabic mail', () => {
  assert.equal(arabicFirst('<p style="color:red;font-family:Calibri">font-family: مرحبا</p>'), '<p style="color:red;font-family:Noto Kufi Arabic,Calibri">font-family: مرحبا</p>')
  assert.equal(arabicFirst('<font face="Arial">مرحبا</font>'), '<font face="Noto Kufi Arabic, Arial">مرحبا</font>')
  assert.equal(arabicFirst('<p style="font-family:Calibri">Hello</p>'), '<p style="font-family:Calibri">Hello</p>')
})
test('style sheets: long and short form, inherit left alone', () => {
  assert.equal(arabicFirstCss('p{font-family:"Times New Roman",serif}'), 'p{font-family:Noto Kufi Arabic,"Times New Roman",serif}')
  assert.equal(arabicFirstCss('p{font:bold 12.0pt/1.5 Calibri}'), 'p{font:bold 12.0pt/1.5 Noto Kufi Arabic,Calibri}')
  assert.equal(arabicFirstCss('p{font-family:inherit;font-size:12pt}'), 'p{font-family:inherit;font-size:12pt}')
})
test('while writing: a rule for each font named in the mail, longer names last, nothing that could leave the rule', () => {
  const css = shownRules('.x', ['color:red; font-family: "Arial Black", sans-serif; margin:0', 'font-family: Arial', 'font-family: inherit', 'font-family: a}b{color:red'], ['Tahoma', '', 'x;y'])
  assert.deepEqual(css.split('\n').map((l) => l.replace(/^\.x \S+?(?=\{| )/, '')).length, 3)
  assert.ok(css.includes(`.x font[face="Tahoma"]{font-family:'Noto Kufi Arabic',Tahoma !important}`))
  assert.ok(css.includes(`.x [style*="font-family: Arial"]{font-family:'Noto Kufi Arabic',Arial !important}`))
  assert.ok(css.indexOf('Arial"]') < css.indexOf('Arial Black'))
  assert.ok(css.includes('\\"Arial Black\\"'))
})
test('what is sent does not name our font', () => {
  for (const x of ['<p style="font-family: Calibri">سلام</p>', '<font face="Arial">سلام</font>', '<p style="color: red; font-family: \'Times New Roman\', serif">x</p>']) assert.equal(arabicFontOff(arabicFirst(x)).replace(/:\s*/g, ':'), x.replace(/:\s*/g, ':'))
  assert.equal(arabicFontOff('<p style="font-family: &quot;Noto Kufi Arabic&quot;, Georgia">a</p>'), '<p style="font-family: Georgia">a</p>')
  assert.equal(arabicFontOff(`<p style='font-family: "Noto Kufi Arabic", "Segoe UI"'>a</p>`), `<p style='font-family: "Segoe UI"'>a</p>`)
  assert.equal(arabicFontOff('<p>Use Noto Kufi Arabic, please</p>'), '<p>Use Noto Kufi Arabic, please</p>')
})
