/**
 * Measures what is really drawn on every screen (not what the CSS says): letter sizes and weights, control heights, corners,
 * icon sizes and line thickness, timings, colours. The message list is measured apart: it keeps its own design.
 *   NODE_PATH=$(npm root -g) node audit/tools/styles.cjs <url> [out.json]
 */
const { chromium } = require('playwright')
const { STATES } = require('./crawl.cjs')
const [url, out] = process.argv.slice(2)
const measure = () => {
  const res = []
  const vis = (e) => { const r = e.getBoundingClientRect(); const c = getComputedStyle(e); return r.width > 1 && r.height > 1 && c.visibility !== 'hidden' && r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth }
  const name = (e) => { const c = (typeof e.className === 'string' ? e.className : e.className?.baseVal ?? '').trim().split(/\s+/).slice(0, 2).join('.'); return e.tagName.toLowerCase() + (c ? '.' + c : '') }
  const at = (e) => (e.parentElement ? name(e.parentElement) + '>' : '') + name(e)
  for (const e of document.querySelectorAll('body *')) {
    if (e.closest('.list > :not(.list-top), .editor, .msg-body, .sig-preview, iframe, svg *, [contenteditable=true]')) continue
    if (!vis(e)) continue
    const c = getComputedStyle(e), r = e.getBoundingClientRect(), tag = e.tagName
    const add = (k, v) => res.push([k, v, at(e)])
    if (tag === 'svg') { add('icon size', Math.round(r.width * 10) / 10); add('icon line (px)', c.fill !== 'none' && c.stroke === 'none' ? 'solid' : Math.round((parseFloat(c.strokeWidth) * r.width) / (e.viewBox.baseVal.width || r.width) * 100) / 100); continue }
    if ([...e.childNodes].some((n) => n.nodeType === 3 && n.nodeValue.trim())) { add('text size', c.fontSize); add('text weight', c.fontWeight); add('text colour', c.color); if (parseFloat(c.letterSpacing)) add('letter spacing', c.letterSpacing); if (c.textTransform !== 'none') add('capitals', c.textTransform) }
    if (/^(BUTTON|SELECT|A)$/.test(tag) || (tag === 'INPUT' && !/checkbox|radio|file|range|color/.test(e.type))) { add('control height', Math.round(r.height)); add('control radius', c.borderRadius); add('hover timing', c.transitionProperty === 'none' ? 'none' : c.transitionDuration.split(',')[0]) }
    else if (c.borderRadius !== '0px' && (c.backgroundColor !== 'rgba(0, 0, 0, 0)' || c.boxShadow !== 'none' || c.borderTopWidth !== '0px')) add('box radius', c.borderRadius)
    if (c.boxShadow !== 'none') add('shadow', c.boxShadow)
    if (c.backgroundColor !== 'rgba(0, 0, 0, 0)') add('ground', c.backgroundColor)
    if (c.backgroundImage.includes('gradient')) add('gradient', name(e))
  }
  return res
}
;(async () => {
  const b = await chromium.launch(), all = {}
  const q = Object.keys(STATES)
  const one = async (n) => {
    const [vp, act, o = {}] = STATES[n]
    const c = await b.newContext({ viewport: vp, hasTouch: vp.width < 500 }), p = await c.newPage()
    p.setDefaultTimeout(4000)
    if (o.dark) await p.addInitScript(() => localStorage.setItem('pm.theme', 'dark'))
    await p.goto(url + (o.hash ?? '#demo')); await p.waitForTimeout(700)
    try { if (act) await act(p) } catch {}
    await p.waitForTimeout(400)
    for (const [k, v, w] of await p.evaluate(measure)) {
      const key = (o.dark ? 'dark ' : '') + k
      const x = ((all[key] ??= {})[v] ??= { n: 0, where: {} })
      x.n++; x.where[w] = n
    }
    await c.close()
  }
  await Promise.all(Array.from({ length: 6 }, async () => { while (q.length) await one(q.shift()) }))
  await b.close()
  if (out) require('fs').writeFileSync(out, JSON.stringify(all, null, 1))
  for (const [k, vs] of Object.entries(all).sort()) {
    const e = Object.entries(vs).sort((a, b) => b[1].n - a[1].n)
    console.log(`\n${k}: ${e.length} different`)
    if (!k.startsWith('dark')) for (const [v, x] of e.slice(0, 28)) console.log(`  ${String(x.n).padStart(5)}  ${v}   ${Object.keys(x.where).slice(0, 4).join(' | ').slice(0, 170)}`)
  }
})()
