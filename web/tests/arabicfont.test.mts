import test from 'node:test'
import assert from 'node:assert/strict'
import { arabicFirst, arabicFirstCss } from '../src/arabicFirst.ts'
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
