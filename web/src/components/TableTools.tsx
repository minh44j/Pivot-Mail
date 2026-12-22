import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import {
  alignCells,
  applyLook,
  applyPreset,
  autoFit,
  canSplit,
  colWidths,
  deleteCols,
  deleteRows,
  deleteTable,
  gridOf,
  distribute,
  insertCol,
  insertRow,
  lookOf,
  mergeCells,
  PRESETS,
  rectOf,
  selectionOf,
  selectRect,
  setBorders,
  setColWidth,
  setColWidths,
  setRowHeight,
  shadeCells,
  sizeOf,
  splitCell,
  stripeOf,
  placeCaret,
  type BorderKind,
  type Cell,
  type Look,
  type Preset,
  type Sel,
} from '../compose/tableOps'

/**
 * The Table Design and Layout tabs that appear while the caret is in a table, as in Outlook: designs, header row, banded
 * rows, shading, borders, insert / delete / merge / split, size, alignment, and dragging a border (or the corner) to resize.
 */

const SHADES = ['#ffffff', '#f3f4f7', '#e7e9ee', '#fff3bf', '#ffe8cc', '#ffe3e3', '#d3f9d8', '#d0ebff', '#e5dbff', '#1f4e79', '#2f6b4f', '#c39b45', '#b42318', '#2563eb', '#1f2937']
const PENS = ['#b4b4b4', '#6b7280', '#1f2937', '#1f4e79', '#2563eb', '#2f6b4f', '#c39b45', '#b42318']
const MIN_W = 24
const MIN_H = 18
const EDGE = 4

type PopKind = 'designs' | 'shade' | 'borders' | 'pen' | 'select' | 'delete' | 'fit' | 'align' | null

function Thumb({ p }: { p: Preset }) {
  const cells = Array.from({ length: 12 }, (_, i) => {
    const r = Math.floor(i / 4)
    const head = p.look.header && r === 0
    const band = p.look.banded && (r - (p.look.header ? 1 : 0)) % 2 === 1
    const line = p.borders === 'none' ? 'transparent' : p.line
    const style: React.CSSProperties = {
      background: head ? p.look.accent : band ? stripeOf(p.look.accent) : 'transparent',
      borderTop: p.borders === 'outer' ? (r === 0 ? `1px solid ${line}` : 'none') : `1px solid ${line}`,
      borderBottom: p.borders === 'outer' ? (r === 2 ? `1px solid ${line}` : 'none') : r === 2 ? `1px solid ${line}` : 'none',
      borderLeft: p.borders === 'rows' ? 'none' : p.borders === 'outer' ? (i % 4 === 0 ? `1px solid ${line}` : 'none') : `1px solid ${line}`,
      borderRight: p.borders === 'rows' ? 'none' : p.borders === 'outer' ? (i % 4 === 3 ? `1px solid ${line}` : 'none') : i % 4 === 3 ? `1px solid ${line}` : 'none',
    }
    return <i key={i} style={style} />
  })
  return <span className="tt-thumb">{cells}</span>
}

export function TableTools({ editor, onChange }: { editor: React.RefObject<HTMLDivElement | null>; onChange: () => void }) {
  const selRef = useRef<Sel | null>(null)
  const [, setTick] = useState(0)
  const [active, setActive] = useState(false)
  const [tab, setTab] = useState<'design' | 'layout'>('design')
  const [pop, setPop] = useState<{ kind: PopKind; x: number; y: number } | null>(null)
  const [pen, setPen] = useState({ colour: '#b4b4b4', width: 1 })
  const [size, setSize] = useState({ w: '', h: '' })
  const [box, setBox] = useState<DOMRect | null>(null)

  const refresh = useCallback(() => {
    const el = editor.current
    if (!el) return
    const s = selectionOf(el)
    if (!s && !selRef.current) return // plain text: nothing to redraw for every key
    if (s) {
      selRef.current = s
      setActive(true)
      const z = sizeOf(s)
      setSize({ w: String(Math.round(z.w)), h: String(z.h) })
      setBox(s.table.getBoundingClientRect())
    } else if (document.activeElement === el || el.contains(document.activeElement)) {
      selRef.current = null
      setActive(false)
      setBox(null)
    }
    setTick((t) => t + 1)
  }, [editor])

  useEffect(() => {
    document.addEventListener('selectionchange', refresh)
    return () => document.removeEventListener('selectionchange', refresh)
  }, [refresh])

  // The corner handle follows the table as the page scrolls, the window changes or the table grows.
  useLayoutEffect(() => {
    const el = editor.current
    const s = selRef.current
    if (!el || !s || !active) return
    const update = () => selRef.current && setBox(selRef.current.table.getBoundingClientRect())
    window.addEventListener('scroll', update, true)
    window.addEventListener('resize', update)
    const ro = new ResizeObserver(update)
    ro.observe(s.table)
    return () => {
      window.removeEventListener('scroll', update, true)
      window.removeEventListener('resize', update)
      ro.disconnect()
    }
  }, [active, editor, selRef.current?.table])

  /** Run an action on the selected cells, put the caret where it says, and tell the mail it changed. */
  const go = (fn: (s: Sel) => Cell | null | void, keepPop = false) => {
    const s = selRef.current
    const el = editor.current
    if (!s || !el || !s.table.isConnected) return
    el.focus()
    const keepRect = s.range ? s.rect : null
    const next = fn(s)
    if (next) placeCaret(next)
    else if (keepRect && s.table.isConnected) selectRect(s.grid, keepRect)
    onChange()
    refresh()
    if (!keepPop) setPop(null)
  }

  const openPop = (kind: PopKind, e: React.MouseEvent<HTMLElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    setPop((p) => (p?.kind === kind ? null : { kind, x: Math.max(8, Math.min(r.left, window.innerWidth - 300)), y: r.bottom + 4 }))
  }

  // Close a list on a click anywhere else or Esc.
  useEffect(() => {
    if (!pop) return
    const down = (e: MouseEvent) => {
      if (!(e.target as HTMLElement).closest('.tt-pop, .tt-trigger')) setPop(null)
    }
    const key = (e: KeyboardEvent) => e.key === 'Escape' && setPop(null)
    document.addEventListener('mousedown', down)
    document.addEventListener('keydown', key)
    return () => {
      document.removeEventListener('mousedown', down)
      document.removeEventListener('keydown', key)
    }
  }, [pop])

  /* ---------- dragging a border or the corner ---------- */
  useEffect(() => {
    const el = editor.current
    if (!el) return
    type Edge = { kind: 'col' | 'row'; table: HTMLTableElement; index: number }
    let hover: Edge | null = null
    let drag: { edge: Edge; start: number; widths: number[]; height: number } | null = null
    const edgeAt = (e: MouseEvent): Edge | null => {
      const cell = (e.target as HTMLElement).closest?.<Cell>('td, th')
      if (!cell || !el.contains(cell) || cell.closest('[data-sig], [data-quote]')) return null
      const table = cell.closest('table') as HTMLTableElement
      const rc = cell.getBoundingClientRect()
      const grid = gridOf(table)
      const pos = rectOf(grid, cell)
      if (Math.abs(e.clientX - rc.right) <= EDGE) return { kind: 'col', table, index: pos.c1 }
      if (Math.abs(e.clientX - rc.left) <= EDGE && pos.c0 > 0) return { kind: 'col', table, index: pos.c0 - 1 }
      if (Math.abs(e.clientY - rc.bottom) <= EDGE) return { kind: 'row', table, index: pos.r1 }
      if (Math.abs(e.clientY - rc.top) <= EDGE && pos.r0 > 0) return { kind: 'row', table, index: pos.r0 - 1 }
      return null
    }
    const move = (e: MouseEvent) => {
      if (drag) {
        const { edge } = drag
        if (edge.kind === 'col') {
          const w = [...drag.widths]
          const k = edge.index
          let d = e.clientX - drag.start
          // A table kept to the page's width trades width with the next column; any other table simply grows or shrinks.
          const fixedTotal = /%$/.test(edge.table.style.width) && k + 1 < w.length
          if (fixedTotal) d = Math.max(MIN_W - w[k]!, Math.min(w[k + 1]! - MIN_W, d))
          else d = Math.max(MIN_W - w[k]!, d)
          w[k] = w[k]! + d
          if (fixedTotal) w[k + 1] = w[k + 1]! - d
          setColWidths(edge.table, w)
        } else setRowHeight(edge.table, edge.index, Math.max(MIN_H, drag.height + e.clientY - drag.start))
        setBox(edge.table.getBoundingClientRect())
        return
      }
      hover = edgeAt(e)
      el.style.cursor = hover ? (hover.kind === 'col' ? 'col-resize' : 'row-resize') : ''
    }
    const down = (e: MouseEvent) => {
      if (e.button !== 0 || !hover) return
      e.preventDefault()
      e.stopPropagation()
      const edge = hover
      drag = {
        edge,
        start: edge.kind === 'col' ? e.clientX : e.clientY,
        widths: colWidths(edge.table),
        height: edge.table.rows[edge.index]?.getBoundingClientRect().height ?? 0,
      }
      const up = () => {
        window.removeEventListener('mouseup', up)
        drag = null
        onChange()
        refresh()
      }
      window.addEventListener('mouseup', up)
    }
    const leave = () => {
      if (!drag) el.style.cursor = ''
    }
    el.addEventListener('mousemove', move)
    window.addEventListener('mousemove', move)
    el.addEventListener('mousedown', down, true)
    el.addEventListener('mouseleave', leave)
    return () => {
      el.removeEventListener('mousemove', move)
      window.removeEventListener('mousemove', move)
      el.removeEventListener('mousedown', down, true)
      el.removeEventListener('mouseleave', leave)
      el.style.cursor = ''
    }
  }, [editor, onChange, refresh])

  const cornerDrag = (e: React.MouseEvent) => {
    const s = selRef.current
    if (!s) return
    e.preventDefault()
    const table = s.table
    const w0 = colWidths(table)
    const total = w0.reduce((a, b) => a + b, 0)
    const rows = Array.from(table.rows).map((r) => r.getBoundingClientRect().height)
    const h0 = rows.reduce((a, b) => a + b, 0)
    const x0 = e.clientX
    const y0 = e.clientY
    const move = (ev: MouseEvent) => {
      const sx = Math.max((MIN_W * w0.length) / total, (total + ev.clientX - x0) / total)
      const sy = Math.max((MIN_H * rows.length) / h0, (h0 + ev.clientY - y0) / h0)
      setColWidths(table, w0.map((w) => Math.max(MIN_W, w * sx)))
      rows.forEach((h, i) => setRowHeight(table, i, Math.max(MIN_H, h * sy)))
      setBox(table.getBoundingClientRect())
    }
    const up = () => {
      window.removeEventListener('mousemove', move)
      window.removeEventListener('mouseup', up)
      onChange()
      refresh()
    }
    window.addEventListener('mousemove', move)
    window.addEventListener('mouseup', up)
  }

  const selectAll = (e: React.MouseEvent) => {
    e.preventDefault()
    go((s) => {
      selectRect(s.grid, { r0: 0, r1: s.grid.length - 1, c0: 0, c1: Math.max(...s.grid.map((r) => r.length)) - 1 })
    })
  }

  const s = selRef.current
  if (!active || !s || !s.table.isConnected) return null
  const look: Look = lookOf(s.table)
  const flag = (k: 'header' | 'total' | 'firstCol' | 'banded') => go((x) => applyLook(x.table, { ...lookOf(x.table), [k]: !lookOf(x.table)[k] }) as undefined, true)
  const rows = s.grid.length
  const cols = Math.max(...s.grid.map((r) => r.length))
  const onePart = s.range ? s.cells.length > 1 : false
  const mergeOk = onePart
  const splitOk = canSplit(s)

  const Btn = ({ label, on, off, onClick, trigger, children }: { label: string; on?: boolean; off?: boolean; onClick: (e: React.MouseEvent<HTMLButtonElement>) => void; trigger?: boolean; children?: React.ReactNode }) => (
    <button type="button" className={`tt-btn${on ? ' on' : ''}${trigger ? ' tt-trigger' : ''}`} disabled={off} aria-label={label} title={label} onMouseDown={(e) => e.preventDefault()} onClick={onClick}>
      {children ?? label}
      {trigger && <span className="tt-caret" aria-hidden="true" />}
    </button>
  )
  const Item = ({ label, onClick, off }: { label: string; onClick: () => void; off?: boolean }) => (
    <button type="button" role="menuitem" className="ctx-item" disabled={off} onMouseDown={(e) => e.preventDefault()} onClick={onClick}>
      {label}
    </button>
  )
  const Check = ({ label, k }: { label: string; k: 'header' | 'total' | 'firstCol' | 'banded' }) => (
    <label className="tt-check" onMouseDown={(e) => e.preventDefault()}>
      <input type="checkbox" checked={look[k]} onChange={() => flag(k)} />
      {label}
    </label>
  )
  const edit = (kind: BorderKind) => go((x) => setBorders(x, kind, pen) as undefined)
  const commitSize = (what: 'w' | 'h') => {
    const n = Math.round(Number(what === 'w' ? size.w : size.h))
    if (!Number.isFinite(n) || n <= 0) return refresh()
    go((x) => {
      if (what === 'w') setColWidth(x, n)
      else for (let r = x.rect.r0; r <= x.rect.r1; r++) setRowHeight(x.table, r, Math.max(MIN_H, n))
    }, true)
  }

  return (
    <>
      <div className="table-tools" role="toolbar" aria-label="Table tools">
        <div className="tt-tabs" role="tablist">
          <button type="button" role="tab" aria-selected={tab === 'design'} className={tab === 'design' ? 'on' : ''} onMouseDown={(e) => e.preventDefault()} onClick={() => setTab('design')}>
            Table design
          </button>
          <button type="button" role="tab" aria-selected={tab === 'layout'} className={tab === 'layout' ? 'on' : ''} onMouseDown={(e) => e.preventDefault()} onClick={() => setTab('layout')}>
            Layout
          </button>
        </div>
        {tab === 'design' ? (
          <div className="tt-row">
            <div className="tt-group" role="group" aria-label="Table styles">
              {PRESETS.slice(0, 6).map((p) => (
                <button key={p.name} type="button" className="tt-style" title={p.name} aria-label={`Table style: ${p.name}`} onMouseDown={(e) => e.preventDefault()} onClick={() => go((x) => applyPreset(x, p) as undefined)}>
                  <Thumb p={p} />
                </button>
              ))}
              <Btn label="More styles" trigger onClick={(e) => openPop('designs', e)}>
                More
              </Btn>
            </div>
            <span className="tt-sep" />
            <div className="tt-group tt-checks" role="group" aria-label="Style options">
              <Check label="Header row" k="header" />
              <Check label="Total row" k="total" />
              <Check label="First column" k="firstCol" />
              <Check label="Banded rows" k="banded" />
            </div>
            <span className="tt-sep" />
            <div className="tt-group" role="group" aria-label="Shading and borders">
              <Btn label="Shading" trigger onClick={(e) => openPop('shade', e)} />
              <Btn label="Borders" trigger onClick={(e) => openPop('borders', e)} />
              <Btn label="Pen colour and weight" trigger onClick={(e) => openPop('pen', e)}>
                <span className="tt-pen" style={{ background: pen.colour, height: Math.max(2, pen.width + 1) }} />
                Pen
              </Btn>
            </div>
          </div>
        ) : (
          <div className="tt-row">
            <div className="tt-group" role="group" aria-label="Select and delete">
              <Btn label="Select" trigger onClick={(e) => openPop('select', e)} />
              <Btn label="Delete" trigger onClick={(e) => openPop('delete', e)} />
            </div>
            <span className="tt-sep" />
            <div className="tt-group" role="group" aria-label="Insert">
              <Btn label="Insert above" onClick={() => go((x) => insertRow(x, 'above'))} />
              <Btn label="Insert below" onClick={() => go((x) => insertRow(x, 'below'))} />
              <Btn label="Insert left" onClick={() => go((x) => insertCol(x, 'left'))} />
              <Btn label="Insert right" onClick={() => go((x) => insertCol(x, 'right'))} />
            </div>
            <span className="tt-sep" />
            <div className="tt-group" role="group" aria-label="Merge">
              <Btn label="Merge cells" off={!mergeOk} onClick={() => go((x) => mergeCells(x))} />
              <Btn label="Split cell" off={!splitOk} onClick={() => go((x) => splitCell(x))} />
            </div>
            <span className="tt-sep" />
            <div className="tt-group" role="group" aria-label="Size">
              <Btn label="AutoFit" trigger onClick={(e) => openPop('fit', e)} />
              <label className="tt-num">
                Height
                <input
                  inputMode="numeric"
                  value={size.h}
                  aria-label="Row height in pixels"
                  onChange={(e) => setSize((z) => ({ ...z, h: e.target.value.replace(/\D/g, '') }))}
                  onBlur={() => commitSize('h')}
                  onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), commitSize('h'))}
                />
              </label>
              <label className="tt-num">
                Width
                <input
                  inputMode="numeric"
                  value={size.w}
                  aria-label="Column width in pixels"
                  onChange={(e) => setSize((z) => ({ ...z, w: e.target.value.replace(/\D/g, '') }))}
                  onBlur={() => commitSize('w')}
                  onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), commitSize('w'))}
                />
              </label>
              <Btn label="Distribute rows" off={rows < 2} onClick={() => go((x) => distribute(x.table, 'rows') as undefined)} />
              <Btn label="Distribute columns" off={cols < 2} onClick={() => go((x) => distribute(x.table, 'cols') as undefined)} />
            </div>
            <span className="tt-sep" />
            <div className="tt-group" role="group" aria-label="Alignment">
              <Btn label="Alignment" trigger onClick={(e) => openPop('align', e)} />
            </div>
          </div>
        )}
      </div>

      {pop &&
        createPortal(
          <div className="ctx tt-pop" role="menu" style={{ left: pop.x, top: pop.y, zIndex: 90 }} onMouseDown={(e) => e.preventDefault()}>
            {pop.kind === 'designs' && (
              <div className="tt-gallery">
                {PRESETS.map((p) => (
                  <button key={p.name} type="button" className="tt-style big" title={p.name} onClick={() => go((x) => applyPreset(x, p) as undefined)}>
                    <Thumb p={p} />
                    <span>{p.name}</span>
                  </button>
                ))}
              </div>
            )}
            {pop.kind === 'shade' && (
              <>
                <div className="tt-swatches">
                  {SHADES.map((c) => (
                    <button key={c} type="button" aria-label={`Shade ${c}`} style={{ background: c }} onClick={() => go((x) => shadeCells(x, c) as undefined)} />
                  ))}
                </div>
                <Item label="No colour" onClick={() => go((x) => shadeCells(x, null) as undefined)} />
              </>
            )}
            {pop.kind === 'pen' && (
              <>
                <div className="tt-sec">Colour</div>
                <div className="tt-swatches">
                  {PENS.map((c) => (
                    <button key={c} type="button" aria-label={`Pen ${c}`} className={pen.colour === c ? 'on' : ''} style={{ background: c }} onClick={() => setPen((p) => ({ ...p, colour: c }))} />
                  ))}
                </div>
                <div className="tt-sec">Weight</div>
                {[1, 2, 3].map((w) => (
                  <button key={w} type="button" role="menuitem" className={`ctx-item${pen.width === w ? ' on' : ''}`} onClick={() => setPen((p) => ({ ...p, width: w }))}>
                    <span className="tt-line" style={{ borderTopWidth: w, borderTopColor: pen.colour }} /> {w} px
                  </button>
                ))}
              </>
            )}
            {pop.kind === 'borders' && (
              <>
                <Item label="All borders" onClick={() => edit('all')} />
                <Item label="Outside borders" onClick={() => edit('outside')} />
                <Item label="Inside borders" onClick={() => edit('inside')} />
                <Item label="Top border" onClick={() => edit('top')} />
                <Item label="Bottom border" onClick={() => edit('bottom')} />
                <Item label="Left border" onClick={() => edit('left')} />
                <Item label="Right border" onClick={() => edit('right')} />
                <Item label="No border" onClick={() => edit('none')} />
              </>
            )}
            {pop.kind === 'select' && (
              <>
                <Item label="Select cell" onClick={() => go((x) => { selectRect(x.grid, x.rect) })} />
                <Item label="Select column" onClick={() => go((x) => { selectRect(x.grid, { ...x.rect, r0: 0, r1: x.grid.length - 1 }) })} />
                <Item label="Select row" onClick={() => go((x) => { selectRect(x.grid, { ...x.rect, c0: 0, c1: cols - 1 }) })} />
                <Item label="Select table" onClick={() => selectAll({ preventDefault() {} } as React.MouseEvent)} />
              </>
            )}
            {pop.kind === 'delete' && (
              <>
                <Item label="Delete rows" onClick={() => go((x) => deleteRows(x))} />
                <Item label="Delete columns" onClick={() => go((x) => deleteCols(x))} />
                <Item label="Delete table" onClick={() => go((x) => deleteTable(x))} />
              </>
            )}
            {pop.kind === 'fit' && (
              <>
                <Item label="AutoFit to contents" onClick={() => go((x) => autoFit(x.table, 'content') as undefined)} />
                <Item label="AutoFit to window" onClick={() => go((x) => autoFit(x.table, 'window') as undefined)} />
                <Item label="Fixed column width" onClick={() => go((x) => autoFit(x.table, 'fixed') as undefined)} />
              </>
            )}
            {pop.kind === 'align' && (
              <div className="tt-align">
                {(['top', 'middle', 'bottom'] as const).flatMap((v) =>
                  (['left', 'center', 'right'] as const).map((h) => (
                    <button key={`${v}${h}`} type="button" aria-label={`Align ${v} ${h}`} title={`${v} ${h}`} onClick={() => go((x) => alignCells(x, h, v) as undefined)}>
                      <i className={`tt-a-${h} tt-v-${v}`} />
                    </button>
                  )),
                )}
              </div>
            )}
          </div>,
          document.body,
        )}

      {box &&
        createPortal(
          <>
            <button type="button" className="tt-move" aria-label="Select the table" title="Select the table" style={{ left: box.left - 18, top: box.top - 18 }} onMouseDown={(e) => e.preventDefault()} onClick={selectAll} />
            <div className="tt-corner" aria-hidden="true" title="Drag to resize the table" style={{ left: box.right - 4, top: box.bottom - 4 }} onMouseDown={cornerDrag} />
          </>,
          document.body,
        )}
    </>
  )
}
