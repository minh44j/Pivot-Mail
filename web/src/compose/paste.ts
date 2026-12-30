import { arabicFontOff } from '../arabicFirst'
import { sanitizeHtml } from '../richtext'

/**
 * Pasting into the mail being written keeps its formatting, as in Outlook and Gmail (Minhaj 2026-11-22: "tables are not
 * supported in compose pane, when we copy a table and paste it here, it's not showing"). Before, every paste was turned into
 * plain text: tables lost their rows and columns, and colours, bold, links and pictures were lost too.
 */

/**
 * Excel and Word put most of a table's look (cell borders, fills, fonts) in a <style> list at the top of what they copy,
 * addressed by class names (.xl65, .MsoTableGrid). Mail cannot carry such a list, and the cleaner removes class names, so
 * those rules are written onto each element first (in order; an element's own style still wins).
 */
export function inlineClipboardStyles(html: string): string {
  const doc = new DOMParser().parseFromString(html, 'text/html')
  const sheets = Array.from(doc.querySelectorAll('style'))
    .map((s) => s.textContent ?? '')
    .join('\n')
    .replace(/<!--|-->/g, '')
    .replace(/\/\*[\s\S]*?\*\//g, '')
  if (sheets.trim()) {
    const extra = new Map<Element, string[]>()
    // Plain rules only: "selector, selector { declarations }". @font-face, @page, @media blocks are skipped.
    const flat = sheets.replace(/@[\w-]+[^{]*\{(?:[^{}]*\{[^{}]*\})*[^{}]*\}/g, '')
    for (const m of flat.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
      const decls = (m[2] ?? '').trim()
      if (!decls) continue
      for (const raw of (m[1] ?? '').split(',')) {
        const sel = raw.trim()
        if (!sel || sel.length > 120 || /[:@\\]/.test(sel)) continue
        let hits: Element[] = []
        try {
          hits = Array.from(doc.body.querySelectorAll(sel)).slice(0, 5000)
        } catch {
          continue
        }
        for (const el of hits) extra.set(el, [...(extra.get(el) ?? []), decls])
      }
    }
    for (const [el, list] of extra) el.setAttribute('style', `${list.join(';')};${el.getAttribute('style') ?? ''}`)
  }
  return doc.body.innerHTML
}

const LINE = /border[^;]*:\s*(?!none|0)[^;]*\d/i
/**
 * Is this table only there to hold things in place, like nearly every e-mail signature (a logo, a name, phone numbers)? It has a
 * picture or another table in it, or never more than one cell beside another, and no grid of its own. From a spreadsheet: never.
 * (Minhaj, 2026-12-30: "table should come as table with lines, other things should come as plain".)
 */
function onlyLayout(t: HTMLTableElement, sheet: boolean): boolean {
  if (t.getAttribute('role') === 'presentation') return true
  if (sheet || Number(t.getAttribute('border')) > 0) return false
  const own = Array.from(t.querySelectorAll('td, th')).filter((c) => c.closest('table') === t)
  if (own.filter((c) => LINE.test(c.getAttribute('style') ?? '')).length * 2 >= own.length) return false
  if (t.querySelector('img, table') || t.parentElement?.closest('table[role=presentation]')) return true
  return Array.from(t.rows).every((r) => Array.from(r.cells).filter((c) => (c.textContent ?? '').trim()).length <= 1)
}

/** HTML from the clipboard, ready to be put in the mail: formatting kept, anything unsafe removed. */
export function cleanPastedHtml(html: string): string {
  const out = arabicFontOff(sanitizeHtml(inlineClipboardStyles(html), { rich: true }))
  // Tables pasted from Excel keep their cell borders together (as in Excel), not as double lines.
  const doc = new DOMParser().parseFromString(`<body>${out}</body>`, 'text/html')
  const sheet = /urn:schemas-microsoft-com:office:excel|google-sheets|data-sheets-/i.test(html)
  for (const t of Array.from(doc.querySelectorAll('table'))) {
    if (onlyLayout(t, sheet)) {
      t.setAttribute('role', 'presentation')
      continue
    }
    const s = t.getAttribute('style') ?? ''
    if (!/border-collapse/i.test(s)) t.setAttribute('style', `border-collapse: collapse${s ? `; ${s}` : ''}`)
    // A table that arrives with no lines at all (it reads as loose text) gets thin grey ones, as Outlook shows it.
    const cells = Array.from(t.querySelectorAll('td, th'))
    const lined = cells.some((c) => LINE.test(c.getAttribute('style') ?? '') || c.hasAttribute('border')) || LINE.test(s) || Number(t.getAttribute('border')) > 0
    if (!lined) for (const c of cells) c.setAttribute('style', `border: 1px solid #b4b4b4; padding: 4px 8px; ${c.getAttribute('style') ?? ''}`)
  }
  return doc.body.innerHTML
}

/** A picture that goes into the text when pasted or dropped there (a screenshot, or a PNG / JPEG / GIF / WebP file). */
export const isInlinePicture = (f: File): boolean => /^image\/(png|jpe?g|gif|webp)$/i.test(f.type) || (f.type === '' && /\.(png|jpe?g|gif|webp)$/i.test(f.name))

/** A picture as an <img> for the mail (it travels as an inline part: compose.ts extractInlineImages). */
export async function pictureHtml(f: File): Promise<string> {
  const data = await new Promise<string>((resolve, reject) => {
    const r = new FileReader()
    r.onload = () => resolve(String(r.result))
    r.onerror = () => reject(r.error)
    r.readAsDataURL(f)
  })
  if (!/^data:image\/(png|jpe?g|gif|webp);base64,/i.test(data)) throw new Error('unsupported picture')
  return `<img src="${data}" alt="" style="max-width: 100%">`
}

/** Text copied from a spreadsheet or a grid with no formatting (cells separated by tabs, rows by lines) as a table. */
export function tabTextToTable(text: string): string | null {
  const rows = text.replace(/\r/g, '').split('\n').filter((l) => l.trim() !== '')
  if (rows.length < 1 || !rows.every((r) => r.includes('\t'))) return null
  if (rows.length === 1 && rows[0]!.split('\t').length < 2) return null
  const esc = (v: string) => v.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  const cell = 'border: 1px solid #b4b4b4; padding: 4px 8px; vertical-align: top'
  const body = rows.map((r) => `<tr>${r.split('\t').map((c) => `<td style="${cell}">${esc(c.trim())}</td>`).join('')}</tr>`).join('')
  return `<table style="border-collapse: collapse"><tbody>${body}</tbody></table><div><br></div>`
}
