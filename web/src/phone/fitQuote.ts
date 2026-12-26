/**
 * Answering a wide mail on a phone: the quoted mail (and a wide signature) is shown smaller, so it fits the screen as it does while
 * reading (Minhaj, 2026-12-26: "when replying page overflows"). Only how it is shown: the size is a variable on the writing area,
 * read by phone.css, and never part of the mail that is sent.
 */
const PARTS = [['[data-quote]', '--fit-quote'], ['[data-sig]', '--fit-sig']] as const
/** Smaller than this cannot be read: what is wider still is moved sideways inside the writing area. */
const LEAST = 0.45

export function fitQuote(el: HTMLElement): () => void {
  const measure = () => {
    for (const [, name] of PARTS) el.style.setProperty(name, '1')
    const sizes = PARTS.map(([pick]) => {
      const part = el.querySelector<HTMLElement>(pick)
      return part && part.clientWidth > 0 ? Math.max(LEAST, Math.min(1, part.clientWidth / Math.max(1, part.scrollWidth))) : 1
    })
    PARTS.forEach(([, name], i) => el.style.setProperty(name, String(Math.floor(sizes[i] * 1000) / 1000)))
  }
  measure()
  let width = el.clientWidth
  const turned = new ResizeObserver(() => {
    if (el.clientWidth === width) return
    width = el.clientWidth
    measure()
  })
  turned.observe(el)
  el.addEventListener('load', measure, true) // a picture arrived
  return () => {
    turned.disconnect()
    el.removeEventListener('load', measure, true)
    for (const [, name] of PARTS) el.style.removeProperty(name)
  }
}
