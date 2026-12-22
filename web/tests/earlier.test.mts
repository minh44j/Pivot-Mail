import test from 'node:test'
import assert from 'node:assert/strict'
import { countEarlier } from '../src/mailhtml.ts'
test('plain text: every "On … wrote:" and From / Sent block counts once', () => {
  assert.equal(countEarlier('On Mon, 3 Nov 2025 at 10:12, Operations <ops@pivot.example> wrote:\n> We will.\n>\n> On Sun, 2 Nov 2025 at 09:00, Sara\n> <sara@x.example> wrote:\n>> Hello', false), 2)
  assert.equal(countEarlier('From: A <a@x.example>\r\nSent: Monday\r\nTo: B\r\n\r\nHi\r\n\r\n-----Original Message-----\r\nFrom: B\r\nSent: Sunday\r\nSubject: x', false), 2)
})
test('HTML: Gmail and Outlook', () => {
  assert.equal(countEarlier('<div class="gmail_quote"><div class="gmail_attr">On Mon, 3 Nov 2025 at 09:00, You &lt;<a href="mailto:y@x.example">y@x.example</a>&gt; wrote:<br></div><blockquote>Hi</blockquote></div>', true), 1)
  const block = '<div><p><b><span>From:</span></b><span> A &lt;a@x.example&gt;<br>\n<b>Sent:</b> Monday<br><b>To:</b> B</span></p></div><p>Text</p>'
  assert.equal(countEarlier(block + '<hr>' + block + block, true), 3)
})
test('no number when the mail does not say', () => {
  assert.equal(countEarlier('> only quoted\n> lines', false), 0)
  assert.equal(countEarlier('<blockquote>On Monday we ship the goods.</blockquote>', true), 0)
  assert.equal(countEarlier('', true), 0)
})
test('a very long history is counted quickly', () => {
  const big = '<div>On Mon, 3 Nov 2025 at 09:00, A wrote:</div><p>' + 'word '.repeat(400) + '</p>'
  const t = performance.now()
  assert.equal(countEarlier(big.repeat(300), true), 300)
  assert.ok(performance.now() - t < 400)
})
