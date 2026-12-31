import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { isColour, labelOf } from '../filters'
import type { FilterItem, FilterKey } from '../filters'
import type { SmartKey } from '../smart'
import { ContextMenu } from './ContextMenu'
import { Icon } from './Icon'
import type { IconName } from './Icon'

const SIGNS: Record<SmartKey, IconName> = { unread: 'mail', followup: 'flag', attachments: 'clip', important: 'important', today: 'calendar' }

/** What stands before a filter's name: a small sign for the fixed ones, the colour itself for the person's own. */
export function FilterFace({ item, size = 13 }: { item: FilterItem; size?: number }) {
  return isColour(item.key) ? <i className={`f-dot c-${item.key}`} aria-hidden="true" /> : <Icon name={SIGNS[item.key]} size={size} />
}

/** How wide a chip will be, without drawing it first. */
let pen: CanvasRenderingContext2D | null | undefined
const wide = (text: string, font: string): number => {
  pen ??= document.createElement('canvas').getContext('2d')
  if (!pen) return text.length * 7
  pen.font = font
  return Math.ceil(pen.measureText(text).width)
}
const GAP = 4

/**
 * One row above the list: filters and colours together (Minhaj, 2026-12-31). As many as fit stay in the row, the rest stands behind "+7";
 * one that is on is always in the row.
 */
export function FilterRow({ list, on, counts, onToggle, onNew, onEdit }: { list: FilterItem[]; on: FilterKey[]; counts: Partial<Record<FilterKey, number>>; onToggle: (k: FilterKey) => void; onNew: (x: number, y: number) => void; onEdit: () => void }) {
  const box = useRef<HTMLDivElement>(null)
  const [room, setRoom] = useState<{ w: number; font: string } | null>(null)
  const [more, setMore] = useState<{ x: number; y: number } | null>(null)
  useLayoutEffect(() => {
    const el = box.current
    if (!el) return
    const look = () => {
      const s = getComputedStyle(el)
      const chip = el.querySelector('.smart-chip')
      const f = chip ? getComputedStyle(chip) : s
      const next = { w: Math.floor(el.clientWidth - parseFloat(s.paddingLeft) - parseFloat(s.paddingRight)), font: `600 ${f.fontSize} ${f.fontFamily}` }
      setRoom((cur) => (cur && cur.w === next.w && cur.font === next.font ? cur : next))
    }
    look()
    const eye = new ResizeObserver(look)
    eye.observe(el)
    void document.fonts?.ready.then(look)
    return () => eye.disconnect()
  }, [])
  const shown = useMemo(() => {
    if (!room) return list.slice(0, 4)
    const w = (f: FilterItem) => wide(labelOf(f), room.font) + (isColour(f.key) ? 29 : 33) + GAP
    const all = list.reduce((n, f) => n + w(f), 0) + 28 // the plus
    if (all <= room.w) return list
    let left = room.w - 28 - 50 // the plus, and "+7"
    // First the ones that are on, then the others in their order; drawn in the order of the list.
    const keep = new Set<FilterKey>()
    for (const f of [...list.filter((x) => on.includes(x.key)), ...list.filter((x) => !on.includes(x.key))]) {
      if (w(f) > left) {
        if (on.includes(f.key)) continue
        break
      }
      left -= w(f)
      keep.add(f.key)
    }
    return list.filter((f) => keep.has(f.key))
  }, [list, on, room])
  const rest = list.filter((f) => !shown.includes(f))
  const at = (e: React.MouseEvent<HTMLElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    return { x: r.left, y: r.bottom + 6 }
  }
  return (
    <div className="smart-row f-row" role="group" aria-label="Filters" ref={box}>
      {shown.map((f) => {
        const is = on.includes(f.key)
        const n = counts[f.key] ?? 0
        return (
          <button key={f.key} type="button" className={`smart-chip${is ? ' on' : ''}`} aria-pressed={is} aria-label={`${labelOf(f)}, ${n} message${n === 1 ? '' : 's'}`} onClick={() => onToggle(f.key)} style={{ ['--dot' as string]: isColour(f.key) ? `var(--c-${f.key})` : 'var(--label-2)' }}>
            <FilterFace item={f} />
            {labelOf(f)}
          </button>
        )
      })}
      {rest.length > 0 && (
        <button type="button" className="smart-chip f-more" aria-label={`${rest.length} more filters`} aria-haspopup="menu" aria-expanded={more !== null} onClick={(e) => setMore(at(e))}>
          +{rest.length}
          <Icon name="chevron" size={11} />
        </button>
      )}
      <button type="button" className="smart-chip f-plus" aria-label="New filter" title="New filter" onClick={(e) => (({ x, y }) => onNew(x, y))(at(e))}>
        <Icon name="plus" size={13} />
      </button>
      {more && (
        <ContextMenu
          x={more.x}
          y={more.y}
          onClose={() => setMore(null)}
          entries={[
            ...rest.map((f) => ({ type: 'item' as const, label: labelOf(f), face: f, hint: String(counts[f.key] ?? 0), onSelect: () => onToggle(f.key) })),
            { type: 'sep' as const },
            { type: 'item' as const, label: 'Edit filters', icon: 'settings' as const, onSelect: onEdit },
          ]}
        />
      )}
    </div>
  )
}
