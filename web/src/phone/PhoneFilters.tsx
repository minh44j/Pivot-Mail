import { useRef } from 'react'
import { createPortal } from 'react-dom'
import { FilterFace } from '../components/FilterRow'
import { Icon } from '../components/Icon'
import { isColour, labelOf } from '../filters'
import type { FilterItem, FilterKey } from '../filters'
import { useBack } from './back'
import { useDragAway } from './drag'

/** The filter button on a phone: the same list as on the computer, several at once, seen in the mails behind it. */
export function PhoneFilters({ list, on, onToggle, onAll, onNew, onEdit, onClose }: { list: FilterItem[]; on: FilterKey[]; onToggle: (k: FilterKey) => void; onAll: () => void; onNew: () => void; onEdit: () => void; onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null)
  useBack(true, onClose)
  useDragAway(ref, 'down', onClose, true)
  return createPortal(
    <>
      <div className="sheet-shade" onClick={onClose} />
      <section ref={ref} className="ctx mctx sheet f-sheet" role="dialog" aria-modal="true" aria-label="Filters">
        <header>
          <h2>Filters</h2>
          <button type="button" className="f-btn" onClick={() => (onClose(), onEdit())}>
            Edit
          </button>
        </header>
        <div className="f-chips">
          {list.map((f) => (
            <button key={f.key} type="button" className={`smart-chip${on.includes(f.key) ? ' on' : ''}`} aria-pressed={on.includes(f.key)} onClick={() => onToggle(f.key)} style={{ ['--dot' as string]: isColour(f.key) ? `var(--c-${f.key})` : 'var(--label-2)' }}>
              <FilterFace item={f} size={17} />
              {labelOf(f)}
            </button>
          ))}
          <button type="button" className="smart-chip f-add" onClick={() => (onClose(), onNew())}>
            <Icon name="plus" size={16} /> New
          </button>
        </div>
        <footer>
          <button type="button" className="f-btn" disabled={on.length === 0} onClick={onAll}>
            Show all
          </button>
          <button type="button" className="f-btn dark" onClick={onClose}>
            Done
          </button>
        </footer>
      </section>
    </>,
    document.body,
  )
}
