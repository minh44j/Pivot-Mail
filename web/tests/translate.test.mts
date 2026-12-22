import test from 'node:test'
import assert from 'node:assert/strict'
import { guessLang } from '../src/lang.ts'
import { canTranslate, pieces } from '../src/translator.ts'
test('the language of a mail', () => {
  const t: [string, string][] = [
    ['نرجو تزويدنا بإذن التسليم للشحنة PS2690002 في أقرب وقت ممكن', 'ar'],
    ['Please find attached the invoice for your shipment.', 'en'],
    ['PS2690002', 'en'],
    ['Bonjour, veuillez trouver la facture pour votre envoi. Cordialement', 'fr'],
    ['Merhaba, ekte faturayı bulabilirsiniz. Teşekkürler ve saygılarımla', 'tr'],
    ['您好，请查收附件中的发票', 'zh'],
    ['12:30', 'und'],
  ]
  for (const [s, l] of t) assert.equal(guessLang(s), l, s)
})
test('lines cut in the middle are put together; short lines, lists and gaps stay', () => {
  const long = 'We would like to confirm that the shipment has arrived at the port of'
  assert.deepEqual(pieces(`Hello,\n\n${long}\nJeddah today.\n- one\n- two\nRegards\nSara`), ['Hello,', '', `${long} Jeddah today.`, '- one', '- two', 'Regards', 'Sara'])
})
test('Arabic and English, both ways', () => {
  assert.ok(canTranslate('ar', 'en') && canTranslate('en', 'ar'))
  assert.ok(!canTranslate('fr', 'en') && !canTranslate('en', 'en'))
})
