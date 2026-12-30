/**
 * Editing operations of the writing toolbar that the browser has no single command for: text direction (Arabic), tables
 * (insert, add or remove rows and columns) and exact font sizes. They work on the editor's own DOM; the caller saves the
 * result (Composer's sync()).
 */

import { ARABIC_FONT } from '../arabicFirst'

const BLOCKS = 'p, div, li, h1, h2, h3, h4, blockquote, pre, td, th'

/** The innermost text blocks the selection touches (never the signature or the quoted mail). */
export function blocksInSelection(editor: HTMLElement): HTMLElement[] {
  const sel = document.getSelection()
  if (!sel || sel.rangeCount === 0 || !editor.contains(sel.anchorNode)) return []
  const range = sel.getRangeAt(0)
  const all = Array.from(editor.querySelectorAll<HTMLElement>(BLOCKS)).filter((b) => range.intersectsNode(b) && !b.closest('[data-sig], [data-quote]'))
  // Innermost only: a block holding another touched block is the other one's container.
  const inner = all.filter((b) => !all.some((o) => o !== b && b.contains(o)))
  if (inner.length > 0) return inner
  const host = range.startContainer.nodeType === Node.TEXT_NODE ? range.startContainer.parentElement : (range.startContainer as HTMLElement)
  const own = host?.closest<HTMLElement>(BLOCKS)
  return own && own !== editor && editor.contains(own) ? [own] : []
}

/** Right-to-left (Arabic) or left-to-right for the paragraphs the selection touches. */
export function setDirection(editor: HTMLElement, dir: 'rtl' | 'ltr'): void {
  let blocks = blocksInSelection(editor)
  if (blocks.length === 0) {
    // Text straight in the editor (no paragraph yet): make the current line a paragraph first.
    document.execCommand('formatBlock', false, 'div')
    blocks = blocksInSelection(editor)
  }
  for (const b of blocks) {
    b.setAttribute('dir', dir)
    if (dir === 'rtl') b.style.textAlign = 'right'
    else if (b.style.textAlign === 'right') b.style.textAlign = ''
    if (!b.getAttribute('style')) b.removeAttribute('style')
  }
}

/** The paragraph direction at the caret (to show the button as pressed). */
export function directionAtCaret(editor: HTMLElement): 'rtl' | 'ltr' {
  const b = blocksInSelection(editor)[0]
  return b?.closest('[dir]')?.getAttribute('dir') === 'rtl' ? 'rtl' : 'ltr'
}

const CELL_STYLE = 'border: 1px solid #b4b4b4; padding: 4px 8px; min-width: 48px; vertical-align: top'

/** A new table, rows x columns, with visible borders; a line after it so writing can go on below. */
export function tableHtml(rows: number, cols: number): string {
  const r = Math.max(1, Math.min(20, rows))
  const c = Math.max(1, Math.min(10, cols))
  const row = `<tr>${`<td style="${CELL_STYLE}"><br></td>`.repeat(c)}</tr>`
  return `<table style="border-collapse: collapse; width: 100%"><tbody>${row.repeat(r)}</tbody></table><div><br></div>`
}

/** First font of a CSS list that is the writer's own choice (ours for Arabic stands in front of it, only on screen). */
const firstFont = (css: string): string => css.split(',').map((f) => f.trim().replace(/^["']|["']$/g, '')).find((f) => f && f !== ARABIC_FONT) ?? ''

/**
 * The font and the size (in points) where the caret is, for the two boxes of the writing line, as in Word and Outlook
 * (Minhaj, 2026-12-30). '' when the selected words have more than one.
 */
export function fontAtCaret(editor: HTMLElement): { font: string; size: string } {
  const sel = document.getSelection()
  const r = sel && sel.rangeCount > 0 && editor.contains(sel.anchorNode) ? sel.getRangeAt(0) : null
  const fonts = new Set<string>()
  const sizes = new Set<string>()
  const add = (n: Node | null) => {
    const el = n instanceof HTMLElement ? n : n?.parentElement
    if (!el) return
    const c = getComputedStyle(el)
    fonts.add(firstFont(c.fontFamily))
    sizes.add(String(Math.round(parseFloat(c.fontSize) * 0.75 * 2) / 2))
  }
  if (r && !r.collapsed) {
    const root = r.commonAncestorContainer
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
    // (a long selection: enough of it to know; it is read while the person drags)
    for (let n: Node | null = root.nodeType === Node.TEXT_NODE ? root : w.nextNode(), i = 0; n && i < 400; n = w.nextNode(), i++) {
      if (!r.intersectsNode(n) || !(n.textContent ?? '').trim()) continue
      if ((n === r.startContainer && r.startOffset >= (n.textContent ?? '').length) || (n === r.endContainer && r.endOffset === 0)) continue
      add(n)
      if (fonts.size > 1 && sizes.size > 1) break
    }
  }
  if (fonts.size === 0) {
    const at = r ? r.startContainer : editor
    add(at === editor ? (editor.firstElementChild ?? editor) : at)
    // A font picked with nothing selected waits for the next letter: the browser knows it, the page does not show it yet.
    const next = r?.collapsed ? firstFont(document.queryCommandValue('fontName')) : ''
    const pt = r?.collapsed && document.queryCommandValue('fontSize') === '7' ? nextSize.get(editor) : undefined
    if (pt) {
      sizes.clear()
      sizes.add(String(pt))
    }
    if (next) return { font: next, size: [...sizes][0] ?? '' }
  }
  const one = (s: Set<string>) => (s.size === 1 ? ([...s][0] as string) : '')
  return { font: one(fonts), size: one(sizes) }
}

/** The table cell at the caret, if any. */
export function cellAtCaret(editor: HTMLElement): HTMLTableCellElement | null {
  const sel = document.getSelection()
  const n = sel?.anchorNode
  if (!n || !editor.contains(n)) return null
  const el = n.nodeType === Node.TEXT_NODE ? n.parentElement : (n as HTMLElement)
  const cell = el?.closest<HTMLTableCellElement>('td, th')
  return cell && editor.contains(cell) && !cell.closest('[data-sig], [data-quote]') && cell.closest('table')?.getAttribute('role') !== 'presentation' ? cell : null
}

const emptyLike = (cell: Element): HTMLTableCellElement => {
  const c = document.createElement(cell.tagName.toLowerCase() as 'td') as HTMLTableCellElement
  const s = cell.getAttribute('style')
  if (s) c.setAttribute('style', s)
  c.innerHTML = '<br>'
  return c
}

const placeCaret = (node: Node) => {
  const r = document.createRange()
  r.selectNodeContents(node)
  r.collapse(true)
  const sel = document.getSelection()
  sel?.removeAllRanges()
  sel?.addRange(r)
}

export type TableAction = 'rowAbove' | 'rowBelow' | 'colLeft' | 'colRight' | 'delRow' | 'delCol' | 'delTable'

/** Adds or removes a row or column of the table at the caret (simple tables: one cell per column). */
export function tableAction(editor: HTMLElement, action: TableAction): boolean {
  const cell = cellAtCaret(editor)
  if (!cell) return false
  const row = cell.parentElement as HTMLTableRowElement
  const table = cell.closest('table') as HTMLTableElement
  const col = cell.cellIndex
  const rows = Array.from(table.rows)
  switch (action) {
    case 'rowAbove':
    case 'rowBelow': {
      const fresh = document.createElement('tr')
      for (const c of Array.from(row.cells)) fresh.append(emptyLike(c))
      if (action === 'rowAbove') row.before(fresh)
      else row.after(fresh)
      if (fresh.cells[col]) placeCaret(fresh.cells[col])
      return true
    }
    case 'colLeft':
    case 'colRight':
      for (const r of rows) {
        const ref = r.cells[Math.min(col, r.cells.length - 1)]
        if (!ref) continue
        const c = emptyLike(ref)
        if (action === 'colLeft') ref.before(c)
        else ref.after(c)
      }
      return true
    case 'delRow': {
      const next = row.nextElementSibling ?? row.previousElementSibling
      row.remove()
      if (table.rows.length === 0) table.remove()
      else if (next) placeCaret((next as HTMLTableRowElement).cells[Math.min(col, (next as HTMLTableRowElement).cells.length - 1)] ?? next)
      return true
    }
    case 'delCol':
      for (const r of rows) r.cells[Math.min(col, r.cells.length - 1)]?.remove()
      if (Array.from(table.rows).every((r) => r.cells.length === 0)) table.remove()
      return true
    case 'delTable': {
      const after = table.nextSibling
      table.remove()
      if (after) placeCaret(after)
      return true
    }
  }
}

/** The size picked with nothing selected, until something is typed. */
const nextSize = new WeakMap<HTMLElement, number>()

/** The browser's "largest" mark as an exact size in points; a font or colour on the same mark stays. */
function sized(f: HTMLElement, pt: number): HTMLElement {
  if (f.tagName !== 'FONT') {
    f.style.fontSize = `${pt}pt`
    return f
  }
  const span = document.createElement('span')
  span.style.fontSize = `${pt}pt`
  const face = f.getAttribute('face')
  const colour = f.getAttribute('color')
  if (face) span.style.fontFamily = face
  if (colour) span.style.color = colour
  span.append(...Array.from(f.childNodes))
  f.replaceWith(span)
  return span
}

function sizeTyped(e: Event): void {
  const editor = e.currentTarget as HTMLElement
  const pt = nextSize.get(editor)
  nextSize.delete(editor)
  editor.removeEventListener('input', sizeTyped)
  const sel = document.getSelection()
  const at = sel?.anchorNode
  const mark = (at instanceof HTMLElement ? at : at?.parentElement)?.closest<HTMLElement>('font[size="7"], span[style*="xxx-large"]')
  if (!pt || !sel || !at || !mark || !editor.contains(mark)) return
  const off = sel.anchorOffset
  sized(mark, pt)
  sel.collapse(at, off)
}

/**
 * Font size in points for the selection. The browser's own command only knows sizes 1 to 7; it marks the text with size 7
 * and each mark is then given the exact size.
 */
export function setFontSize(editor: HTMLElement, pt: number): void {
  document.execCommand('styleWithCSS', false, 'false')
  document.execCommand('fontSize', false, '7')
  // Nothing selected: the size waits for the next letter, which arrives in the browser's own largest size (36 pt, whatever
  // was picked: found 2026-12-30), so it is put right the moment it is typed.
  if (document.getSelection()?.isCollapsed) {
    nextSize.set(editor, pt)
    editor.addEventListener('input', sizeTyped)
    return
  }
  const made: HTMLElement[] = []
  for (const f of Array.from(editor.querySelectorAll<HTMLElement>('font[size="7"], span[style*="xxx-large"]'))) made.push(sized(f, pt))
  // The same text stays selected, so a font or colour picked next applies to it too.
  const first = made[0]
  const last = made[made.length - 1]
  if (first && last) {
    const r = document.createRange()
    r.setStartBefore(first)
    r.setEndAfter(last)
    const sel = document.getSelection()
    sel?.removeAllRanges()
    sel?.addRange(r)
  }
}

/** Table design, as in Outlook's Table Design tab: lines, a header row, banded rows and a colour, kept on the table so toggles combine. */
export type TableLook = { borders: 'all' | 'none' | 'rows' | 'outer'; header: boolean; banded: boolean; accent: string }
export const TABLE_ACCENTS = [
  { name: 'Grey', v: '#e7e9ee', ink: '#1f2937' },
  { name: 'Blue', v: '#1f4e79', ink: '#ffffff' },
  { name: 'Green', v: '#2f6b4f', ink: '#ffffff' },
  { name: 'Gold', v: '#c39b45', ink: '#ffffff' },
  { name: 'Red', v: '#b42318', ink: '#ffffff' },
]
export const TABLE_PRESETS: { name: string; look: TableLook }[] = [
  { name: 'Grid', look: { borders: 'all', header: false, banded: false, accent: '#e7e9ee' } },
  { name: 'Grid with header', look: { borders: 'all', header: true, banded: false, accent: '#e7e9ee' } },
  { name: 'Banded rows', look: { borders: 'all', header: true, banded: true, accent: '#e7e9ee' } },
  { name: 'Navy header', look: { borders: 'all', header: true, banded: true, accent: '#1f4e79' } },
  { name: 'Clean lines', look: { borders: 'rows', header: true, banded: false, accent: '#e7e9ee' } },
  { name: 'No borders', look: { borders: 'none', header: false, banded: false, accent: '#e7e9ee' } },
]
const GREY = '#b4b4b4'

export function lookOf(table: HTMLTableElement): TableLook {
  try {
    const l = JSON.parse(table.getAttribute('data-look') ?? '') as TableLook
    if (l && typeof l.borders === 'string') return l
  } catch {
    /* none stored */
  }
  return { borders: 'all', header: false, banded: false, accent: '#e7e9ee' }
}

const inkOn = (bg: string) => TABLE_ACCENTS.find((a) => a.v === bg)?.ink ?? '#1f2937'
const lightOf = (bg: string) => (bg === '#e7e9ee' ? '#f6f7f9' : `${bg}1a`)

export function applyLook(table: HTMLTableElement, look: TableLook): void {
  table.setAttribute('data-look', JSON.stringify(look))
  const keep = (c: HTMLElement) => {
    // Padding, width, alignment and any custom shading the person set on one cell survive; the design's own parts are rewritten.
    for (const k of ['border', 'border-top', 'border-bottom', 'border-left', 'border-right', 'font-weight', 'color']) c.style.removeProperty(k)
    if (c.getAttribute('data-shade') !== '1') c.style.removeProperty('background')
  }
  const rows = Array.from(table.rows)
  rows.forEach((r, ri) => {
    for (const c of Array.from(r.cells)) {
      keep(c)
      const b = `1px solid ${GREY}`
      if (look.borders === 'all') c.style.border = b
      else if (look.borders === 'rows') c.style.borderBottom = b
      else if (look.borders === 'outer') {
        if (ri === 0) c.style.borderTop = b
        if (ri === rows.length - 1) c.style.borderBottom = b
        if (c.cellIndex === 0) c.style.borderLeft = b
        if (c.cellIndex === r.cells.length - 1) c.style.borderRight = b
      }
      if (!c.style.padding) c.style.padding = '4px 8px'
      if (look.header && ri === 0) {
        if (c.getAttribute('data-shade') !== '1') c.style.background = look.accent
        c.style.color = inkOn(look.accent)
        c.style.fontWeight = '700'
      } else if (look.banded && (ri - (look.header ? 1 : 0)) % 2 === 1 && c.getAttribute('data-shade') !== '1') c.style.background = lightOf(look.accent)
    }
  })
  table.style.borderCollapse = 'collapse'
}

/** A colour (or none) behind the cell at the caret. */
export function shadeCell(editor: HTMLElement, colour: string | null): boolean {
  const cell = cellAtCaret(editor)
  if (!cell) return false
  if (colour) {
    cell.style.background = colour
    cell.setAttribute('data-shade', '1')
  } else {
    cell.style.removeProperty('background')
    cell.removeAttribute('data-shade')
    const t = cell.closest('table') as HTMLTableElement
    applyLook(t, lookOf(t))
  }
  return true
}

export function alignCell(editor: HTMLElement, a: 'left' | 'center' | 'right'): boolean {
  const cell = cellAtCaret(editor)
  if (!cell) return false
  cell.style.textAlign = a
  return true
}

/** Table width: fill the line, or only as wide as its content. */
export function fitTable(editor: HTMLElement, fill: boolean): boolean {
  const cell = cellAtCaret(editor)
  if (!cell) return false
  const t = cell.closest('table') as HTMLTableElement
  if (fill) t.style.width = '100%'
  else t.style.removeProperty('width')
  return true
}

/* ---------- Batch 1 formatting (Minhaj 2026-12-08: "everything that's in Outlook") ---------- */

/** The paragraphs the selection touches; a bare line is made a paragraph first. */
function blocksOrMake(editor: HTMLElement): HTMLElement[] {
  let blocks = blocksInSelection(editor)
  if (blocks.length === 0) {
    document.execCommand('formatBlock', false, 'div')
    blocks = blocksInSelection(editor)
  }
  return blocks
}

/** Line spacing of the touched paragraphs, as Outlook's 1.0 / 1.15 / 1.5 / 2.0 … */
export function setLineSpacing(editor: HTMLElement, v: number): void {
  for (const b of blocksOrMake(editor)) b.style.lineHeight = String(v)
}

/** Space before or after the touched paragraphs (12 pt like Outlook's "Add space"), switched on or off. */
export function toggleParaSpace(editor: HTMLElement, side: 'before' | 'after'): void {
  const blocks = blocksOrMake(editor)
  const prop = side === 'before' ? 'marginTop' : 'marginBottom'
  const on = blocks.length > 0 && blocks.every((b) => b.style[prop] === '12pt')
  for (const b of blocks) b.style[prop] = on ? '' : '12pt'
}

export function paraSpacing(editor: HTMLElement): { line: string; before: boolean; after: boolean } {
  const b = blocksInSelection(editor)[0]
  return { line: b?.style.lineHeight ?? '', before: b?.style.marginTop === '12pt', after: b?.style.marginBottom === '12pt' }
}

export type ListKind = 'disc' | 'circle' | 'square' | 'decimal' | 'lower-alpha' | 'upper-alpha' | 'lower-roman' | 'upper-roman'

/** A bulleted or numbered list in a chosen style (● ○ ■ / 1. a. A. i. I.) for the touched lines. */
export function setListStyle(editor: HTMLElement, kind: ListKind): void {
  const ordered = !['disc', 'circle', 'square'].includes(kind)
  const tag = ordered ? 'OL' : 'UL'
  const listsHere = () => {
    const sel = document.getSelection()
    if (!sel || sel.rangeCount === 0) return []
    const range = sel.getRangeAt(0)
    const at = (n: Node) => (n.nodeType === Node.TEXT_NODE ? n.parentElement : (n as HTMLElement))?.closest<HTMLElement>('ul, ol')
    const set = new Set<HTMLElement>()
    for (const l of Array.from(editor.querySelectorAll<HTMLElement>('ul, ol'))) if (range.intersectsNode(l) && !l.closest('[data-sig], [data-quote]')) set.add(l)
    const a = at(range.startContainer)
    if (a && editor.contains(a)) set.add(a)
    return [...set]
  }
  let lists = listsHere()
  if (lists.length === 0 || lists.some((l) => l.tagName !== tag)) {
    if (lists.some((l) => l.tagName !== tag)) document.execCommand(ordered ? 'insertUnorderedList' : 'insertOrderedList')
    if (lists.length === 0 || lists.some((l) => l.tagName !== tag)) document.execCommand(ordered ? 'insertOrderedList' : 'insertUnorderedList')
    lists = listsHere()
  }
  for (const l of lists) if (l.tagName === tag) l.style.listStyleType = kind
}

export type CaseKind = 'upper' | 'lower' | 'sentence' | 'title' | 'toggle'

export function changeCaseText(s: string, kind: CaseKind, atSentenceStart = true): string {
  if (kind === 'upper') return s.toUpperCase()
  if (kind === 'lower') return s.toLowerCase()
  if (kind === 'toggle') return Array.from(s).map((c) => (c === c.toUpperCase() ? c.toLowerCase() : c.toUpperCase())).join('')
  if (kind === 'title') return s.toLowerCase().replace(/(^|[\s(\-/"'“‘])(\p{L})/gu, (_, a: string, b: string) => a + b.toUpperCase())
  let start = atSentenceStart
  let out = ''
  for (const c of s.toLowerCase()) {
    if (start && /\p{L}/u.test(c)) {
      out += c.toUpperCase()
      start = false
    } else out += c
    if (/[.!?]/.test(c)) start = true
  }
  return out
}

/** Change Case on the selected words, keeping their formatting (each piece of text is changed where it is). */
export function changeCase(editor: HTMLElement, kind: CaseKind): boolean {
  const sel = document.getSelection()
  if (!sel || sel.rangeCount === 0 || sel.isCollapsed || !editor.contains(sel.anchorNode)) return false
  const range = sel.getRangeAt(0)
  const walker = document.createTreeWalker(editor, NodeFilter.SHOW_TEXT)
  const parts: { node: Text; s: number; e: number }[] = []
  for (let n = walker.nextNode() as Text | null; n; n = walker.nextNode() as Text | null) {
    if (!range.intersectsNode(n)) continue
    const s = n === range.startContainer ? range.startOffset : 0
    const e = n === range.endContainer ? range.endOffset : n.data.length
    if (e > s) parts.push({ node: n, s, e })
  }
  if (parts.length === 0) return false
  // Sentence case: does the selection start a sentence?
  const before = parts[0]!.node.data.slice(0, parts[0]!.s).trimEnd()
  let atStart = before === '' || /[.!?]$/.test(before)
  let endNode = parts[parts.length - 1]!
  let endOff = endNode.e
  for (const p of parts) {
    const piece = p.node.data.slice(p.s, p.e)
    const next = changeCaseText(piece, kind, atStart)
    if (kind === 'sentence') atStart = /[.!?]\s*$/.test(piece) || (atStart && !/\p{L}/u.test(piece))
    p.node.replaceData(p.s, p.e - p.s, next)
    if (p === endNode) endOff = p.s + next.length
  }
  const r = document.createRange()
  r.setStart(parts[0]!.node, parts[0]!.s)
  r.setEnd(endNode.node, Math.min(endOff, endNode.node.data.length))
  sel.removeAllRanges()
  sel.addRange(r)
  endNode = parts[0]!
  return true
}

/** The look of the text at the caret, for the Format Painter. */
export interface TextLook {
  bold: boolean
  italic: boolean
  underline: boolean
  strike: boolean
  color: string
  background: string
  font: string
  sizePt: number
}

export function lookAtCaret(editor: HTMLElement): TextLook | null {
  const sel = document.getSelection()
  if (!sel || sel.rangeCount === 0 || !editor.contains(sel.anchorNode)) return null
  const n = sel.anchorNode!
  const el = (n.nodeType === Node.TEXT_NODE ? n.parentElement : (n as HTMLElement)) ?? editor
  const cs = getComputedStyle(el)
  let bg = 'transparent'
  for (let x: HTMLElement | null = el; x && x !== editor; x = x.parentElement) {
    const b = getComputedStyle(x).backgroundColor
    if (b && b !== 'transparent' && !/rgba\(\d+, \d+, \d+, 0\)/.test(b) && x.tagName !== 'TD' && x.tagName !== 'TH') {
      bg = b
      break
    }
  }
  return {
    bold: document.queryCommandState('bold'),
    italic: document.queryCommandState('italic'),
    underline: document.queryCommandState('underline'),
    strike: document.queryCommandState('strikeThrough'),
    color: cs.color,
    background: bg,
    font: cs.fontFamily,
    sizePt: Math.round(parseFloat(cs.fontSize) * 0.75 * 2) / 2,
  }
}

/** Paint a saved look onto the selection. */
export function paintLook(editor: HTMLElement, look: TextLook): void {
  document.execCommand('styleWithCSS', false, 'true')
  document.execCommand('removeFormat')
  if (look.bold) document.execCommand('bold')
  if (look.italic) document.execCommand('italic')
  if (look.underline) document.execCommand('underline')
  if (look.strike) document.execCommand('strikeThrough')
  document.execCommand('foreColor', false, look.color)
  if (look.background !== 'transparent') document.execCommand('hiliteColor', false, look.background)
  document.execCommand('fontName', false, look.font)
  setFontSize(editor, look.sizePt)
}
