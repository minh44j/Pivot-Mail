/**
 * The official signature from Pivot OS is ONE locked look (Minhaj, 2026-12-30: "no change in style or layout … same size, same font
 * everywhere"; Pivot OS docs/Email_Signature.md). The ordinary cleaning kept only a few text styles of a signature: line heights,
 * gaps and phone links were lost, and pasted into the text its near-black ink was taken off, so links turned blue and the text
 * another black. This one table keeps everything that is its own; anything it never has is taken out.
 *
 * It is known by its pictures: they stand on the two company websites.
 */
const PICTURE = /^https:\/\/(?:www\.)?(?:pivotscl|pivottmc)\.com\/signature\/(?:logo|badges)\.png$/i
const TAGS = new Set(['TBODY', 'TR', 'TD', 'A', 'SPAN', 'IMG'])
const ATTRS = new Set(['role', 'dir', 'cellpadding', 'cellspacing', 'border', 'width', 'height', 'align', 'valign', 'alt'])
const PROPS = new Set([
  'width', 'height', 'margin', 'padding', 'border', 'border-collapse', 'direction', 'display', 'outline', 'text-align', 'vertical-align',
  'font-family', 'font-size', 'font-style', 'font-weight', 'line-height', 'letter-spacing', 'word-spacing', 'text-transform', 'text-indent',
  'text-decoration', 'color', 'mso-line-height-rule', 'mso-table-lspace', 'mso-table-rspace', 'text-size-adjust', '-webkit-text-size-adjust',
  '-ms-text-size-adjust',
])
const HREF = /^(?:https:\/\/(?:www\.)?(?:pivotscl|pivottmc)\.com\/?|mailto:[^\s"'<>?&]+@[^\s"'<>?&]+|tel:\+?[\d-]+)$/i

export function isOfficialSignature(el: Element): el is HTMLTableElement {
  if (el.tagName !== 'TABLE') return false
  return Array.from(el.querySelectorAll('img')).some((i) => i.closest('table') === el && PICTURE.test(i.getAttribute('src') ?? ''))
}

const cleanStyle = (style: string): string =>
  style
    .split(';')
    .map((d) => {
      const i = d.indexOf(':')
      return i < 0 ? ['', ''] : [d.slice(0, i).trim().toLowerCase(), d.slice(i + 1).trim()]
    })
    .filter(([p, v]) => PROPS.has(p!) && /^[\w\s#%.,'"()-]{1,120}$/.test(v!) && !/url|expression/i.test(v!) && !/^-|\s-\d/.test(v!))
    .map(([p, v]) => `${p}:${v}`)
    .join(';')

/** Takes out what an official signature never has, in place, and leaves the rest exactly as Pivot OS wrote it. */
export function cleanOfficialSignature(table: HTMLTableElement): void {
  const attrs = (el: Element): void => {
    for (const a of Array.from(el.attributes)) {
      if (a.name === 'style') {
        const s = cleanStyle(a.value)
        if (s) el.setAttribute('style', s)
        else el.removeAttribute('style')
      } else if (!(ATTRS.has(a.name) || (a.name === 'src' && PICTURE.test(a.value)) || (a.name === 'href' && el.tagName === 'A' && HREF.test(a.value)))) el.removeAttribute(a.name)
    }
  }
  const walk = (node: Element): void => {
    for (const el of Array.from(node.children)) {
      walk(el)
      const ok = TAGS.has(el.tagName) && (el.tagName !== 'IMG' || PICTURE.test(el.getAttribute('src') ?? ''))
      if (ok) attrs(el)
      // Words stay (a <font> an app put around them goes); a script, a form or a foreign picture goes with everything in it.
      else if (/^(FONT|DIV|P|B|STRONG|I|EM|U)$/.test(el.tagName)) el.replaceWith(...Array.from(el.childNodes))
      else el.remove()
    }
    for (const c of Array.from(node.childNodes)) if (c.nodeType !== Node.ELEMENT_NODE && c.nodeType !== Node.TEXT_NODE) c.remove()
  }
  walk(table)
  attrs(table)
}
