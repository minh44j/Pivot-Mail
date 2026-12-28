import { useEffect } from 'react'
import type { RefObject } from 'react'
import { ARABIC_FONT } from '../arabicFirst'

/**
 * Arabic letters in our Arabic font while writing, as in the reading pane (Minhaj, 2026-12-28: "why compose pane dont have our preferred
 * arabic font?"). The font holds Arabic letters only, so all other text keeps the font it is written in.
 *
 * Text with a font of its own (pasted from Word, or picked in the toolbar) names it in the mail itself, and that must be sent as it is: a font
 * the reader does not have, put first, makes Outlook show Times New Roman. So nothing in the mail is touched; each such font gets a rule of the page.
 */
export const shownFont = (stack: string): string => `'${ARABIC_FONT}', ${stack}`

const quote = (s: string): string => `"${s.replace(/["\\]/g, '\\$&').replace(/\n/g, '\\a ')}"`

/** One rule for every font named inside, the shorter names first ("Arial" also stands in "Arial Black", whose own rule then wins). */
export function shownRules(scope: string, styles: Iterable<string>, faces: Iterable<string>): string {
  const rules = new Map<string, string>()
  for (const s of styles) {
    const m = /font-family\s*:\s*([^;]+)/i.exec(s)
    const font = m?.[1]?.trim()
    if (m && font && !/^(inherit|initial|unset)$/i.test(font) && !/[{}<>]/.test(font)) rules.set(`[style*=${quote(m[0].trim())}]`, font)
  }
  for (const f of faces) if (f.trim() && !/[{}<>;]/.test(f)) rules.set(`font[face=${quote(f)}]`, f)
  return [...rules]
    .sort((a, b) => a[0].length - b[0].length)
    .map(([sel, font]) => `${scope} ${sel}{font-family:'${ARABIC_FONT}',${font} !important}`)
    .join('\n')
}

let count = 0
export function useArabicShown(area: RefObject<HTMLElement | null>): void {
  useEffect(() => {
    const el = area.current
    if (!el) return
    const id = `a${++count}`
    el.dataset.arabic = id // on the writing area itself, which is not part of the mail
    const sheet = document.createElement('style')
    document.head.append(sheet)
    const draw = () => {
      const styles = new Set<string>()
      const faces = new Set<string>()
      for (const x of el.querySelectorAll('[style*="font-family" i], font[face]')) {
        styles.add(x.getAttribute('style') ?? '')
        faces.add(x.getAttribute('face') ?? '')
      }
      const css = shownRules(`[data-arabic="${id}"]`, styles, faces)
      if (css !== sheet.textContent) sheet.textContent = css
    }
    draw()
    // Typing letters changes none of this; new paragraphs, pasted text and fonts do.
    let frame = 0
    const seen = new MutationObserver(() => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(draw)
    })
    seen.observe(el, { subtree: true, childList: true, attributes: true, attributeFilter: ['style', 'face'] })
    return () => {
      seen.disconnect()
      cancelAnimationFrame(frame)
      sheet.remove()
    }
  }, [area])
}
