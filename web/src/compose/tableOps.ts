/**
 * Tables in the mail being written, worked the way Outlook does it: a grid that knows merged cells, a selection of cells,
 * insert / delete / merge / split, borders, shading, table designs, sizes, and dragging a border to resize.
 * Everything is written as inline styles (what mail clients read) and acts on the cells given, never on a guess.
 */

export type Cell = HTMLTableCellElement
export type Grid = Cell[][]
export type Rect = { r0: number; r1: number; c0: number; c1: number }

/** Which cell covers each place of the table (a merged cell covers several). */
export function gridOf(table: HTMLTableElement): Grid {
  const g: Grid = []
  Array.from(table.rows).forEach((row, r) => {
    g[r] = g[r] ?? []
    let c = 0
    for (const cell of Array.from(row.cells)) {
      while (g[r]![c]) c++
      for (let i = 0; i < cell.rowSpan; i++) for (let j = 0; j < cell.colSpan; j++) (g[r + i] = g[r + i] ?? [])[c + j] = cell
      c += cell.colSpan
    }
  })
  return g
}

export function rectOf(grid: Grid, cell: Cell): Rect {
  let r0 = Infinity, r1 = -1, c0 = Infinity, c1 = -1
  grid.forEach((row, r) => row.forEach((x, c) => {
    if (x !== cell) return
    r0 = Math.min(r0, r); r1 = Math.max(r1, r); c0 = Math.min(c0, c); c1 = Math.max(c1, c)
  }))
  return { r0, r1, c0, c1 }
}

const cellsIn = (grid: Grid, a: Rect): Cell[] => {
  const out = new Set<Cell>()
  for (let r = a.r0; r <= a.r1; r++) for (let c = a.c0; c <= a.c1; c++) if (grid[r]?.[c]) out.add(grid[r]![c]!)
  return [...out]
}

/** A rectangle grown until no merged cell is cut by its edge. */
function grow(grid: Grid, a: Rect): Rect {
  const b = { ...a }
  for (let again = true; again;) {
    again = false
    for (const c of cellsIn(grid, b)) {
      const r = rectOf(grid, c)
      if (r.r0 < b.r0) { b.r0 = r.r0; again = true }
      if (r.r1 > b.r1) { b.r1 = r.r1; again = true }
      if (r.c0 < b.c0) { b.c0 = r.c0; again = true }
      if (r.c1 > b.c1) { b.c1 = r.c1; again = true }
    }
  }
  return b
}

export type Sel = { table: HTMLTableElement; grid: Grid; rect: Rect; cells: Cell[]; anchor: Cell; range: boolean }

const outside = (n: Node | null) => !n || (n.nodeType === Node.TEXT_NODE ? n.parentElement : (n as HTMLElement))?.closest('[data-sig], [data-quote]')
const cellOf = (editor: HTMLElement, n: Node | null): Cell | null => {
  if (!n || !editor.contains(n) || outside(n)) return null
  const el = n.nodeType === Node.TEXT_NODE ? n.parentElement : (n as HTMLElement)
  const c = el?.closest<Cell>('td, th') ?? null
  // (a table that only holds things in place, like a pasted signature, is plain text to the person writing)
  return c && editor.contains(c) && c.closest('table')?.getAttribute('role') !== 'presentation' ? c : null
}

/** The cells the person has selected: the one the caret is in, or the block between where a drag started and ended. */
export function selectionOf(editor: HTMLElement): Sel | null {
  const s = document.getSelection()
  if (!s || s.rangeCount === 0) return null
  const a = cellOf(editor, s.anchorNode)
  if (!a) return null
  const table = a.closest('table') as HTMLTableElement
  const f = cellOf(editor, s.focusNode)
  const grid = gridOf(table)
  const ra = rectOf(grid, a)
  if (f && f !== a && f.closest('table') === table) {
    const rf = rectOf(grid, f)
    const rect = grow(grid, { r0: Math.min(ra.r0, rf.r0), r1: Math.max(ra.r1, rf.r1), c0: Math.min(ra.c0, rf.c0), c1: Math.max(ra.c1, rf.c1) })
    return { table, grid, rect, cells: cellsIn(grid, rect), anchor: a, range: true }
  }
  return { table, grid, rect: ra, cells: [a], anchor: a, range: false }
}

export function placeCaret(node: Node): void {
  const r = document.createRange()
  r.selectNodeContents(node)
  r.collapse(true)
  const s = document.getSelection()
  s?.removeAllRanges()
  s?.addRange(r)
}

/** Select a block of cells the way a drag would. */
export function selectRect(grid: Grid, a: Rect): void {
  const first = grid[a.r0]?.[a.c0]
  const last = grid[a.r1]?.[a.c1]
  if (!first || !last) return
  document.getSelection()?.setBaseAndExtent(first, 0, last, last.childNodes.length)
}

const blank = (like: Cell): Cell => {
  const c = document.createElement(like.tagName.toLowerCase() as 'td') as Cell
  const keep = ['border', 'border-top', 'border-bottom', 'border-left', 'border-right', 'padding', 'width', 'vertical-align', 'text-align', 'box-sizing', 'background', 'color', 'font-weight']
  const out: string[] = []
  for (const k of keep) {
    const v = like.style.getPropertyValue(k)
    if (v) out.push(`${k}: ${v}`)
  }
  if (out.length) c.setAttribute('style', out.join('; '))
  if (like.hasAttribute('data-shade')) c.setAttribute('data-shade', '1')
  c.innerHTML = '<br>'
  return c
}

/** Where a new cell for grid column `col` goes in row `row`: before the first cell of that row that starts after it. */
function insertAt(grid: Grid, row: HTMLTableRowElement, col: number, cell: Cell): void {
  const next = Array.from(row.cells).find((x) => rectOf(grid, x).c0 >= col)
  if (next) next.before(cell)
  else row.append(cell)
}

export function insertRow(s: Sel, where: 'above' | 'below'): Cell {
  const { table, grid } = s
  const idx = where === 'above' ? s.rect.r0 : s.rect.r1 + 1
  const rows = Array.from(table.rows)
  const tr = document.createElement('tr')
  const model = rows[Math.min(where === 'above' ? idx : idx - 1, rows.length - 1)]!
  const modelStyle = model.getAttribute('style')
  if (modelStyle) tr.setAttribute('style', modelStyle)
  const seen = new Set<Cell>()
  const width = Math.max(...grid.map((r) => r.length))
  for (let c = 0; c < width; c++) {
    const here = grid[idx]?.[c]
    const above = grid[idx - 1]?.[c]
    // A merged cell that runs across the new line grows instead of getting a neighbour.
    if (here && above && here === above) {
      if (!seen.has(here)) { here.rowSpan += 1; seen.add(here) }
      continue
    }
    const like = (where === 'above' ? here : above) ?? here ?? above!
    const n = blank(like)
    n.colSpan = 1
    n.removeAttribute('rowspan')
    tr.append(n)
  }
  const body = (rows[idx] ?? model).parentElement as HTMLElement
  if (rows[idx]) rows[idx]!.before(tr)
  else body.append(tr)
  return tr.cells[Math.min(s.rect.c0, tr.cells.length - 1)] ?? tr.cells[0]!
}

export function insertCol(s: Sel, where: 'left' | 'right'): Cell {
  const { table, grid } = s
  const idx = where === 'left' ? s.rect.c0 : s.rect.c1 + 1
  const rows = Array.from(table.rows)
  const seen = new Set<Cell>()
  let caret: Cell | null = null
  rows.forEach((row, r) => {
    const here = grid[r]?.[idx]
    const before = grid[r]?.[idx - 1]
    if (here && before && here === before) {
      if (!seen.has(here)) { here.colSpan += 1; seen.add(here) }
      return
    }
    const like = (where === 'left' ? here : before) ?? here ?? before
    if (!like) return
    const n = blank(like)
    n.colSpan = 1
    n.removeAttribute('rowspan')
    insertAt(grid, row, idx, n)
    if (r === s.rect.r0) caret = n
  })
  return caret ?? s.anchor
}

export function deleteRows(s: Sel): Cell | null {
  const { table, grid } = s
  const rows = Array.from(table.rows)
  const { r0, r1 } = s.rect
  const nextRow = rows[r1 + 1] ?? null
  for (let r = r0; r <= r1; r++) {
    for (const cell of Array.from(rows[r]!.cells)) {
      const rc = rectOf(grid, cell)
      // A merged cell that started here and goes on below moves down a row, one row shorter.
      if (rc.r1 > r1 && nextRow) {
        const copy = cell.cloneNode(true) as Cell
        copy.rowSpan = rc.r1 - r1
        insertAt(grid, nextRow, rc.c0, copy)
      }
    }
  }
  for (const cell of cellsIn(grid, { r0: 0, r1: r0 - 1, c0: 0, c1: 9999 })) {
    const rc = rectOf(grid, cell)
    if (rc.r1 >= r0) cell.rowSpan = Math.max(1, cell.rowSpan - (Math.min(rc.r1, r1) - r0 + 1))
  }
  for (let r = r0; r <= r1; r++) rows[r]!.remove()
  if (table.rows.length === 0) {
    table.remove()
    return null
  }
  const keep = table.rows[Math.min(r0, table.rows.length - 1)]!
  return keep.cells[0] ?? null
}

export function deleteCols(s: Sel): Cell | null {
  const { table, grid } = s
  const { c0, c1 } = s.rect
  const done = new Set<Cell>()
  for (const row of grid) {
    for (let c = c0; c <= c1; c++) {
      const cell = row[c]
      if (!cell || done.has(cell)) continue
      done.add(cell)
      const rc = rectOf(grid, cell)
      const inside = Math.min(rc.c1, c1) - Math.max(rc.c0, c0) + 1
      if (inside >= cell.colSpan) cell.remove()
      else cell.colSpan -= inside
    }
  }
  if (Array.from(table.rows).every((r) => r.cells.length === 0)) {
    table.remove()
    return null
  }
  const row = table.rows[Math.min(s.rect.r0, table.rows.length - 1)]!
  return row.cells[Math.min(c0, row.cells.length - 1)] ?? row.cells[0] ?? null
}

export function deleteTable(s: Sel): void {
  const after = s.table.nextSibling
  s.table.remove()
  if (after) placeCaret(after)
}

export function mergeCells(s: Sel): Cell | null {
  if (s.cells.length < 2) return null
  const { grid, rect } = s
  const first = grid[rect.r0]![rect.c0]!
  const parts: string[] = []
  for (const c of s.cells) {
    if (c !== first && c.textContent?.trim()) parts.push(c.innerHTML)
  }
  for (const c of s.cells) if (c !== first) c.remove()
  if (parts.length) first.innerHTML = [first.textContent?.trim() ? first.innerHTML : '', ...parts].filter(Boolean).join('<br>')
  first.colSpan = rect.c1 - rect.c0 + 1
  first.rowSpan = rect.r1 - rect.r0 + 1
  first.style.removeProperty('width')
  return first
}

export function canSplit(s: Sel): boolean {
  return s.cells.length === 1
}

/** A merged cell goes back to its cells; one that was never merged is split in two, side by side. */
export function splitCell(s: Sel): Cell | null {
  if (s.cells.length !== 1) return null
  const cell = s.anchor
  const { grid } = s
  const rc = s.rect
  if (cell.colSpan > 1 || cell.rowSpan > 1) {
    const rows = Array.from(s.table.rows)
    const pos = new Map<Cell, number>()
    for (const row of rows) for (const x of Array.from(row.cells)) pos.set(x, rectOf(grid, x).c0)
    cell.colSpan = 1
    cell.rowSpan = 1
    for (let r = rc.r0; r <= rc.r1; r++) {
      for (let c = rc.c0; c <= rc.c1; c++) {
        if (r === rc.r0 && c === rc.c0) continue
        const n = blank(cell)
        n.style.removeProperty('width')
        const row = rows[r]!
        const next = Array.from(row.cells).find((x) => (pos.get(x) ?? Infinity) > c && x !== n)
        if (next) next.before(n)
        else row.append(n)
      }
    }
    return cell
  }
  // Not merged: a new cell beside it; the other rows' cells reach across the new column.
  const done = new Set<Cell>()
  grid.forEach((row, r) => {
    if (r === rc.r0) return
    const x = row[rc.c0]
    if (x && !done.has(x)) { x.colSpan += 1; done.add(x) }
  })
  const n = blank(cell)
  cell.after(n)
  return cell
}

/* ---------- sizes ---------- */

export function colWidths(table: HTMLTableElement): number[] {
  const grid = gridOf(table)
  const n = Math.max(0, ...grid.map((r) => r.length))
  const w: number[] = Array(n).fill(0)
  const known = new Array<boolean>(n).fill(false)
  for (const row of grid) row.forEach((cell, c) => {
    if (cell && cell.colSpan === 1 && !known[c]) { w[c] = cell.getBoundingClientRect().width; known[c] = true }
  })
  for (const row of grid) {
    for (const cell of new Set(row)) {
      if (!cell || cell.colSpan === 1) continue
      const rc = rectOf(grid, cell)
      const free: number[] = []
      let sum = 0
      for (let c = rc.c0; c <= rc.c1; c++) (known[c] ? (sum += w[c]!) : free.push(c))
      if (free.length) {
        const each = Math.max(24, (cell.getBoundingClientRect().width - sum) / free.length)
        for (const c of free) { w[c] = each; known[c] = true }
      }
    }
  }
  return w.map((x) => Math.round(x || 48))
}

export function setColWidths(table: HTMLTableElement, w: number[]): void {
  const grid = gridOf(table)
  const done = new Set<Cell>()
  for (const row of grid) for (const cell of row) {
    if (!cell || done.has(cell)) continue
    done.add(cell)
    const rc = rectOf(grid, cell)
    let sum = 0
    for (let c = rc.c0; c <= rc.c1; c++) sum += w[c] ?? 48
    cell.style.boxSizing = 'border-box'
    cell.style.width = `${Math.round(sum)}px`
  }
  table.style.width = `${Math.round(w.reduce((a, b) => a + b, 0))}px`
}

export function setRowHeight(table: HTMLTableElement, r: number, h: number): void {
  const row = table.rows[r]
  if (!row) return
  row.style.height = `${Math.round(h)}px`
  for (const c of Array.from(row.cells)) {
    c.style.boxSizing = 'border-box'
    c.style.height = `${Math.round(h)}px`
  }
}

export function autoFit(table: HTMLTableElement, mode: 'content' | 'window' | 'fixed'): void {
  if (mode === 'fixed') {
    setColWidths(table, colWidths(table))
    return
  }
  for (const c of Array.from(table.querySelectorAll<Cell>('td, th'))) c.style.removeProperty('width')
  if (mode === 'window') table.style.width = '100%'
  else table.style.removeProperty('width')
}

export function distribute(table: HTMLTableElement, what: 'cols' | 'rows'): void {
  if (what === 'cols') {
    const w = colWidths(table)
    const each = w.reduce((a, b) => a + b, 0) / Math.max(1, w.length)
    setColWidths(table, w.map(() => each))
  } else {
    const rows = Array.from(table.rows)
    const h = rows.reduce((a, r) => a + r.getBoundingClientRect().height, 0) / Math.max(1, rows.length)
    rows.forEach((_, i) => setRowHeight(table, i, h))
  }
}

/** Width of the column and height of the row the selection starts in, in pixels. */
export function sizeOf(s: Sel): { w: number; h: number } {
  const w = colWidths(s.table)
  const row = s.table.rows[s.rect.r0]
  return { w: w[s.rect.c0] ?? 0, h: Math.round(row?.getBoundingClientRect().height ?? 0) }
}

export function setColWidth(s: Sel, px: number): void {
  const w = colWidths(s.table)
  for (let c = s.rect.c0; c <= s.rect.c1; c++) w[c] = Math.max(16, px)
  setColWidths(s.table, w)
}

/* ---------- looks: borders, shading, designs ---------- */

export type Side = 'top' | 'bottom' | 'left' | 'right'
const SIDES: Side[] = ['top', 'bottom', 'left', 'right']
const cap = (s: Side) => `border${s[0]!.toUpperCase()}${s.slice(1)}` as 'borderTop'

/** The cell's single "border" is split into four sides so one side can change alone. */
function splitBorder(c: Cell): void {
  const b = c.style.border
  if (!b) return
  c.style.border = ''
  for (const s of SIDES) c.style[cap(s)] = b
}

function setEdge(grid: Grid, cell: Cell, side: Side, value: string): void {
  splitBorder(cell)
  cell.style[cap(side)] = value
  // The cell on the other side of the line says the same, or the thicker line of the two would show.
  const rc = rectOf(grid, cell)
  const other = side === 'top' ? grid[rc.r0 - 1]?.[rc.c0] : side === 'bottom' ? grid[rc.r1 + 1]?.[rc.c0] : side === 'left' ? grid[rc.r0]?.[rc.c0 - 1] : grid[rc.r0]?.[rc.c1 + 1]
  if (other && other !== cell) {
    splitBorder(other)
    other.style[cap(side === 'top' ? 'bottom' : side === 'bottom' ? 'top' : side === 'left' ? 'right' : 'left')] = value
  }
}

export type BorderKind = 'all' | 'none' | 'outside' | 'inside' | 'top' | 'bottom' | 'left' | 'right'
export type Pen = { colour: string; width: number }

/** Lines for the selected cells; with only the caret in one cell, for the whole table (as the designs do). */
export function setBorders(s: Sel, kind: BorderKind, pen: Pen, whole = false): void {
  const { table, grid } = s
  const rect = whole || !s.range ? { r0: 0, r1: grid.length - 1, c0: 0, c1: Math.max(...grid.map((r) => r.length)) - 1 } : s.rect
  const line = `${pen.width}px solid ${pen.colour}`
  const targets = cellsIn(grid, rect)
  for (const cell of targets) {
    const rc = rectOf(grid, cell)
    const edge: Record<Side, boolean> = { top: rc.r0 === rect.r0, bottom: rc.r1 === rect.r1, left: rc.c0 === rect.c0, right: rc.c1 === rect.c1 }
    for (const side of SIDES) {
      const out = edge[side]
      const want = kind === 'all' ? true : kind === 'none' ? true : kind === 'outside' ? out : kind === 'inside' ? !out : kind === side ? out : false
      if (want) setEdge(grid, cell, side, kind === 'none' ? 'none' : line)
    }
  }
  table.style.borderCollapse = 'collapse'
}

export function shadeCells(s: Sel, colour: string | null): void {
  for (const c of s.cells) {
    if (colour) {
      c.style.background = colour
      c.setAttribute('data-shade', '1')
    } else {
      c.style.removeProperty('background')
      c.removeAttribute('data-shade')
    }
    c.removeAttribute('data-auto')
  }
}

export function alignCells(s: Sel, h: 'left' | 'center' | 'right', v: 'top' | 'middle' | 'bottom'): void {
  for (const c of s.cells) {
    c.style.textAlign = h
    c.style.verticalAlign = v
  }
}

export type Look = { header: boolean; total: boolean; firstCol: boolean; banded: boolean; accent: string }
export type Preset = { name: string; look: Look; borders: 'all' | 'rows' | 'none' | 'outer'; line: string }

const lum = (hex: string) => {
  const n = parseInt(hex.slice(1), 16)
  return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255
}
export const inkOn = (bg: string) => (lum(bg) > 0.62 ? '#1f2937' : '#ffffff')
export const stripeOf = (hex: string) => {
  const n = parseInt(hex.slice(1), 16)
  const mix = (v: number) => Math.round(v + (255 - v) * 0.88)
  return `#${[n >> 16, (n >> 8) & 255, n & 255].map((v) => mix(v).toString(16).padStart(2, '0')).join('')}`
}

export const PRESETS: Preset[] = [
  { name: 'Plain', look: { header: false, total: false, firstCol: false, banded: false, accent: '#e7e9ee' }, borders: 'none', line: '#b4b4b4' },
  { name: 'Grid', look: { header: false, total: false, firstCol: false, banded: false, accent: '#e7e9ee' }, borders: 'all', line: '#b4b4b4' },
  { name: 'Grid, header', look: { header: true, total: false, firstCol: false, banded: false, accent: '#e7e9ee' }, borders: 'all', line: '#b4b4b4' },
  { name: 'Grey bands', look: { header: true, total: false, firstCol: false, banded: true, accent: '#d9dde5' }, borders: 'all', line: '#b4b4b4' },
  { name: 'Navy', look: { header: true, total: false, firstCol: false, banded: true, accent: '#1f4e79' }, borders: 'all', line: '#9fb3c8' },
  { name: 'Blue', look: { header: true, total: false, firstCol: false, banded: true, accent: '#2563eb' }, borders: 'all', line: '#b6c7ee' },
  { name: 'Green', look: { header: true, total: false, firstCol: false, banded: true, accent: '#2f6b4f' }, borders: 'all', line: '#a9c4b6' },
  { name: 'Gold', look: { header: true, total: false, firstCol: false, banded: true, accent: '#c39b45' }, borders: 'all', line: '#e1cfa3' },
  { name: 'Red', look: { header: true, total: false, firstCol: false, banded: true, accent: '#b42318' }, borders: 'all', line: '#e3b4af' },
  { name: 'Lines', look: { header: true, total: false, firstCol: false, banded: false, accent: '#e7e9ee' }, borders: 'rows', line: '#b4b4b4' },
  { name: 'Box', look: { header: true, total: false, firstCol: false, banded: false, accent: '#e7e9ee' }, borders: 'outer', line: '#6b7280' },
]

export function lookOf(table: HTMLTableElement): Look {
  try {
    const l = JSON.parse(table.getAttribute('data-look') ?? '') as Look
    if (l && typeof l.header === 'boolean') return l
  } catch {
    /* no design stored */
  }
  return { header: false, total: false, firstCol: false, banded: false, accent: '#e7e9ee' }
}

/** Header row, total row, first column and banded rows: shading and bold only; lines stay as they are. */
export function applyLook(table: HTMLTableElement, look: Look): void {
  table.setAttribute('data-look', JSON.stringify(look))
  const grid = gridOf(table)
  const stripe = stripeOf(look.accent)
  for (const c of Array.from(table.querySelectorAll<Cell>('[data-auto]'))) {
    c.style.removeProperty('background')
    c.style.removeProperty('color')
    c.style.removeProperty('font-weight')
    c.removeAttribute('data-auto')
  }
  const last = grid.length - 1
  const done = new Set<Cell>()
  grid.forEach((row) => row.forEach((cell) => {
    if (!cell || done.has(cell)) return
    done.add(cell)
    if (cell.hasAttribute('data-shade')) return
    const rc = rectOf(grid, cell)
    const set = (bg: string | null, ink: string | null, bold: boolean) => {
      if (bg) cell.style.background = bg
      if (ink) cell.style.color = ink
      if (bold) cell.style.fontWeight = '700'
      cell.setAttribute('data-auto', '1')
    }
    if (look.header && rc.r0 === 0) set(look.accent, inkOn(look.accent), true)
    else if (look.total && rc.r1 === last) set(stripe, null, true)
    else if (look.banded && (rc.r0 - (look.header ? 1 : 0)) % 2 === 1) set(stripe, null, false)
    if (look.firstCol && rc.c0 === 0 && !(look.header && rc.r0 === 0)) {
      cell.style.fontWeight = '700'
      cell.setAttribute('data-auto', '1')
    }
  }))
}

export function applyPreset(s: Sel, p: Preset): void {
  setBorders(s, 'none', { colour: p.line, width: 1 }, true)
  if (p.borders === 'all') setBorders(s, 'all', { colour: p.line, width: 1 }, true)
  else if (p.borders === 'rows') {
    // Only the horizontal lines.
    setBorders(s, 'all', { colour: p.line, width: 1 }, true)
    for (const c of Array.from(s.table.querySelectorAll<Cell>('td, th'))) {
      splitBorder(c)
      c.style.borderLeft = 'none'
      c.style.borderRight = 'none'
    }
  } else if (p.borders === 'outer') setBorders(s, 'outside', { colour: p.line, width: 1 }, true)
  for (const c of Array.from(s.table.querySelectorAll<Cell>('td, th'))) if (!c.style.padding) c.style.padding = '4px 8px'
  s.table.style.borderCollapse = 'collapse'
  applyLook(s.table, p.look)
}

/* ---------- keys ---------- */

/** Tab goes to the next cell (a new row after the last one); Shift+Tab goes back, as in Outlook. */
export function tableKey(editor: HTMLElement, e: KeyboardEvent | React.KeyboardEvent): boolean {
  if (e.key !== 'Tab' || e.ctrlKey || e.metaKey || e.altKey) return false
  const s = selectionOf(editor)
  if (!s) return false
  e.preventDefault()
  const cells = Array.from(s.table.querySelectorAll<Cell>('td, th')).filter((c) => c.closest('table') === s.table)
  const i = cells.indexOf(s.anchor)
  if (e.shiftKey) {
    if (i > 0) selectContents(cells[i - 1]!)
    return true
  }
  if (i < cells.length - 1) selectContents(cells[i + 1]!)
  else placeCaret(insertRow({ ...s, rect: { ...s.rect, r1: s.grid.length - 1 } }, 'below'))
  return true
}

function selectContents(cell: Cell): void {
  const r = document.createRange()
  r.selectNodeContents(cell)
  const s = document.getSelection()
  s?.removeAllRanges()
  s?.addRange(r)
}
