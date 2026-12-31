import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { NAME_MAX, PALETTE, coloursOf, isColour, labelOf, missing, sameName, tidyName } from '../filters'
import type { FilterItem, FilterKey } from '../filters'
import { usePhoneBack } from '../phone/back'
import type { SmartKey } from '../smart'
import type { Colour } from '../types'
import { useWide } from '../wide'
import { FilterFace } from './FilterRow'
import { Icon } from './Icon'

/** The twelve colours. One that already stands for another name cannot be chosen again. */
function Palette({ list, now, own, onPick }: { list: FilterItem[]; now: Colour | null; /** The colour being changed: free for itself */ own?: Colour; onPick: (c: Colour) => void }) {
  return (
    <div className="f-palette" role="radiogroup" aria-label="Colour">
      {PALETTE.map((p) => {
        const by = p.id === own ? undefined : list.find((f) => f.key === p.id)
        const says = by ? `${p.label}, used by ${labelOf(by)}` : p.label
        return (
          <button key={p.id} type="button" role="radio" aria-checked={now === p.id} aria-label={says} title={says} disabled={Boolean(by)} className={`c-${p.id}`} onClick={() => onPick(p.id)}>
            {now === p.id && <Icon name="check" size={16} />}
          </button>
        )
      })}
    </div>
  )
}

const onEsc = (close: () => void) => (e: React.KeyboardEvent) => {
  if (e.key !== 'Escape') return
  e.stopPropagation()
  close()
}

/** A name and a colour: that is all a new filter needs. */
export function NewFilter({ list, at, onAdd, onClose }: { list: FilterItem[]; at?: { x: number; y: number }; onAdd: (name: string, c: Colour) => void; onClose: () => void }) {
  usePhoneBack(onClose)
  const wide = useWide()
  const [name, setName] = useState('')
  const [picked, setPicked] = useState<Colour | null>(() => PALETTE.find((p) => !list.some((f) => f.key === p.id))?.id ?? null)
  const input = useRef<HTMLInputElement>(null)
  useEffect(() => input.current?.focus(), [])
  const n = tidyName(name)
  const taken = n !== '' && list.some((f) => sameName(labelOf(f), n))
  const ready = n !== '' && !taken && picked !== null
  const place = wide && at ? { position: 'fixed' as const, left: Math.max(12, Math.min(at.x, window.innerWidth - 332)), top: Math.max(12, Math.min(at.y, window.innerHeight - 330)) } : undefined
  return createPortal(
    <div className={`modal-backdrop top f-back${place ? ' f-near' : ''}`} onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <form
        className="modal small f-new"
        role="dialog"
        aria-modal="true"
        aria-labelledby="fn-title"
        style={place}
        onKeyDown={onEsc(onClose)}
        onSubmit={(e) => {
          e.preventDefault()
          if (ready) onAdd(n, picked)
        }}
      >
        <h2 id="fn-title">New filter</h2>
        <label className="fld">
          <span>Name</span>
          <input ref={input} value={name} maxLength={NAME_MAX} placeholder="Client, Urgent, Customs" autoComplete="off" aria-invalid={taken} onChange={(e) => setName(e.target.value)} />
          {taken && <em className="err" role="alert">There is already one called {n}.</em>}
        </label>
        <p className="f-cap">Colour</p>
        {picked === null ? <p className="f-none">All twelve colours are in use. Delete one first.</p> : <Palette list={list} now={picked} onPick={setPicked} />}
        <div className="modal-actions">
          <button type="button" className="btn" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn primary" disabled={!ready}>
            Add
          </button>
        </div>
      </form>
    </div>,
    document.body,
  )
}

interface Props {
  list: FilterItem[]
  /** Mails of each colour on this device; `count` asks Gmail for all of them */
  here: Partial<Record<FilterKey, number>>
  count: () => Promise<Partial<Record<Colour, number>>>
  onNew: () => void
  onRename: (k: Colour, name: string) => void
  onColour: (from: Colour, to: Colour) => void
  onUp: (i: number) => void
  onRemove: (k: FilterKey) => void
  onBack: (k: SmartKey) => void
  onClose: () => void
}

function Name({ list, item, onRename }: { list: FilterItem[]; item: FilterItem; onRename: (name: string) => void }) {
  const [v, setV] = useState<string | null>(null)
  const typed = tidyName(v ?? '')
  const taken = v !== null && typed !== '' && list.some((f) => f !== item && sameName(labelOf(f), typed))
  const done = () => {
    if (v !== null && typed && !taken) onRename(typed)
    setV(null)
  }
  return (
    <input
      className="f-name"
      aria-label={`Name of ${labelOf(item)}`}
      aria-invalid={taken}
      title={taken ? `There is already one called ${typed}` : undefined}
      value={v ?? labelOf(item)}
      maxLength={NAME_MAX}
      onChange={(e) => setV(e.target.value)}
      onBlur={done}
      onKeyDown={(e) => {
        if (e.key === 'Enter') e.currentTarget.blur()
        else if (e.key === 'Escape' && v !== null) {
          e.stopPropagation()
          setV(null)
        }
      }}
    />
  )
}

/** The whole list: rename, recolour, move, delete, add. */
export function FiltersWindow({ list, here, count, onNew, onRename, onColour, onUp, onRemove, onBack, onClose }: Props) {
  usePhoneBack(onClose)
  const [all, setAll] = useState<Partial<Record<Colour, number>>>({})
  const [paint, setPaint] = useState<Colour | null>(null)
  const [ask, setAsk] = useState<Colour | null>(null)
  const shut = useRef<HTMLButtonElement>(null)
  useEffect(() => shut.current?.focus(), [])
  const names = coloursOf(list).map((c) => c.label).join('\n')
  const countRef = useRef(count)
  useEffect(() => {
    countRef.current = count
  })
  useEffect(() => {
    let on = true
    void countRef.current().then((n) => on && setAll(n))
    return () => {
      on = false
    }
  }, [names])
  const many = (k: Colour) => Math.max(all[k] ?? 0, here[k] ?? 0)
  const mails = (n: number) => `${n.toLocaleString()} mail${n === 1 ? '' : 's'}`
  const off = missing(list)
  return createPortal(
    <div className="modal-backdrop top f-back" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <section className="modal f-edit" role="dialog" aria-modal="true" aria-labelledby="fe-title" onKeyDown={onEsc(onClose)}>
        <header>
          <h2 id="fe-title">Filters and colours</h2>
          <button type="button" className="btn primary" onClick={onNew}>
            <Icon name="plus" size={14} /> New
          </button>
          <button type="button" className="f-round" ref={shut} onClick={onClose} aria-label="Close">
            <Icon name="close" size={16} />
          </button>
        </header>
        <div className="f-scroll">
          <ul>
            {list.map((f, i) => {
              const c = isColour(f.key) ? f.key : null
              const name = labelOf(f)
              if (c && ask === c)
                return (
                  <li key={f.key} className="f-ask" role="alertdialog" aria-label={`Delete ${name}`}>
                    <p>
                      <strong>Delete {name}?</strong>
                      <span>{many(c) === 1 ? '1 mail loses' : `${mails(many(c))} lose`} this colour. The mails stay.</span>
                    </p>
                    <button type="button" className="btn" autoFocus onClick={() => setAsk(null)}>
                      Cancel
                    </button>
                    <button type="button" className="btn primary danger" onClick={() => (setAsk(null), onRemove(c))}>
                      Delete
                    </button>
                  </li>
                )
              return (
                <li key={f.key}>
                  <div className="f-line">
                    {c ? (
                      <button type="button" className="f-round f-paint" aria-label={`Change the colour of ${name}`} aria-expanded={paint === c} onClick={() => setPaint(paint === c ? null : c)}>
                        <i className={`c-${c}`} aria-hidden="true" />
                      </button>
                    ) : (
                      <span className="f-sign">
                        <FilterFace item={f} size={17} />
                      </span>
                    )}
                    {c ? <Name list={list} item={f} onRename={(n) => onRename(c, n)} /> : <span className="f-name">{name}</span>}
                    {c && <small>{mails(many(c))}</small>}
                    {i > 0 ? (
                      <button type="button" className="f-round" aria-label={`Move ${name} up`} onClick={() => onUp(i)}>
                        <Icon name="arrowUp" size={16} />
                      </button>
                    ) : (
                      <span className="f-gap" />
                    )}
                    <button type="button" className="f-round" aria-label={`Delete ${name}`} onClick={() => (c && many(c) > 0 ? setAsk(c) : onRemove(f.key))}>
                      <Icon name="trash" size={16} />
                    </button>
                  </div>
                  {c && paint === c && <Palette list={list} now={c} own={c} onPick={(to) => (setPaint(null), onColour(c, to))} />}
                </li>
              )
            })}
          </ul>
          {off.length > 0 && (
            <div className="f-off">
              <p>Taken off</p>
              {off.map((k) => (
                <button key={k} type="button" className="btn" aria-label={`Bring back ${labelOf({ key: k })}`} onClick={() => onBack(k)}>
                  <Icon name="plus" size={13} /> {labelOf({ key: k })}
                </button>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>,
    document.body,
  )
}
