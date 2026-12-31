import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import type { Colour } from '../types'
import type { FilterItem } from '../filters'
import { useBack } from '../phone/back'
import { useDragAway } from '../phone/drag'
import { TEXT_STEPS, stepText, useTextSize } from '../phone/prefs'
import { useSettings } from '../settings'
import { useWide } from '../wide'
import { FilterFace } from './FilterRow'
import { Icon } from './Icon'
import type { IconName, Tone } from './Icon'

export type MenuEntry =
  | { type: 'item'; label: string; icon?: IconName; /** A filter or colour instead of an icon */ face?: FilterItem; tone?: Tone; onSelect: () => void; disabled?: boolean; danger?: boolean; /** The key that does the same */ hint?: string; /** On or off, for a choice */ checked?: boolean }
  | { type: 'sep' }
  | { type: 'head'; label: string }
  | { type: 'size' }
  /** A line that opens the person's colours, by name */
  | { type: 'colour'; current?: Colour; onPick: (c: Colour | undefined) => void; onNew: () => void }

interface Props {
  x: number
  y: number
  entries: MenuEntry[]
  onClose: () => void
}

/** Smaller and larger letters (phone). The menu stays open, so the change is seen in the mails behind it. */
function TextSize() {
  const now = useTextSize()
  return (
    <div className="ctx-size" role="group" aria-label="Text size">
      <span className="ph">
        <Icon name="zoom" size={20} />
      </span>
      <span className="grow">Text size</span>
      <button type="button" aria-label="Smaller text" disabled={now <= TEXT_STEPS[0]} onClick={() => stepText(-1)}>
        <Icon name="minus" size={18} />
      </button>
      <button type="button" className="now" aria-label={`Text size ${now} percent. Back to normal`} aria-live="polite" onClick={() => stepText(0)}>
        {now}%
      </button>
      <button type="button" aria-label="Larger text" disabled={now >= (TEXT_STEPS.at(-1) as number)} onClick={() => stepText(1)}>
        <Icon name="plus" size={18} />
      </button>
    </div>
  )
}

/** Right-click menu: keyboard (arrows, Enter, Esc) and pointer, clamped inside the viewport. */
export function ContextMenu({ x, y, entries: given, onClose }: Props) {
  const { colours } = useSettings()
  // "Colour" opens its names in the place of the menu.
  const [inside, setInside] = useState(false)
  const paint = given.find((e) => e.type === 'colour')
  const entries: MenuEntry[] =
    inside && paint
      ? [
          { type: 'head', label: 'Colour' },
          ...colours.map((c): MenuEntry => ({ type: 'item', label: c.label, face: { key: c.id, name: c.label }, checked: paint.current === c.id, onSelect: () => paint.onPick(paint.current === c.id ? undefined : c.id) })),
          { type: 'sep' },
          ...(paint.current ? [] : [{ type: 'item', label: 'No colour', icon: 'close', onSelect: () => paint.onPick(undefined) } as MenuEntry]),
          { type: 'item', label: 'New colour', icon: 'plus', onSelect: paint.onNew },
        ]
      : given
  const ref = useRef<HTMLDivElement>(null)
  // On a phone the same menu is a sheet from the bottom, over a dark ground.
  const phone = !useWide()
  useBack(phone, onClose)
  useDragAway(ref, 'down', onClose, phone)

  // Keep the whole menu on screen whatever its height (measured after it is drawn).
  useLayoutEffect(() => {
    const el = ref.current
    if (!el || phone) return
    el.style.maxHeight = `${window.innerHeight - 16}px`
    el.style.overflowY = 'auto'
    const h = el.offsetHeight // (its real height: the opening animation draws it a little smaller)
    el.style.top = `${Math.max(8, Math.min(y, window.innerHeight - h - 8))}px`
  }, [y, entries.length, phone])

  // The first item takes the focus once, when the menu opens; not again when the app around it redraws (that moved the
  // arrow-key highlight back to the top every few seconds, the same flaw as the Reference number window, 2026-11-22).
  useEffect(() => {
    ref.current?.querySelector<HTMLButtonElement>('button:not(:disabled)')?.focus({ preventScroll: true })
  }, [inside])
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const onDown = (e: PointerEvent) => {
      if (!phone && !el.contains(e.target as Node)) onClose()
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        onClose()
      } else if (e.key === 'Home' || e.key === 'End') {
        e.preventDefault()
        const items = el.querySelectorAll<HTMLButtonElement>('button:not(:disabled)')
        items[e.key === 'Home' ? 0 : items.length - 1]?.focus()
      } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault()
        const items = Array.from(el.querySelectorAll<HTMLButtonElement>('button:not(:disabled)'))
        const i = items.indexOf(document.activeElement as HTMLButtonElement)
        const next = e.key === 'ArrowDown' ? (i + 1) % items.length : (i - 1 + items.length) % items.length
        items[next]?.focus({ preventScroll: true })
      }
    }
    window.addEventListener('pointerdown', onDown)
    window.addEventListener('keydown', onKey)
    // (a phone's keyboard going away also changes the size of the window: the sheet stays)
    if (!phone) window.addEventListener('blur', onClose)
    if (!phone) window.addEventListener('resize', onClose)
    return () => {
      window.removeEventListener('pointerdown', onDown)
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('blur', onClose)
      window.removeEventListener('resize', onClose)
    }
  }, [onClose, phone])

  const menu = (
    <div ref={ref} className={`ctx mctx${phone ? ' sheet' : ''}`} role="menu" style={phone ? undefined : { left: Math.max(8, Math.min(x, window.innerWidth - 248)), top: Math.max(8, Math.min(y, window.innerHeight - 440)) }}>
      {entries.map((en, i) => {
        if (en.type === 'sep') return <div key={i} className="menu-sep" role="separator" />
        if (en.type === 'head') {
          return (
            <div key={i} className="menu-head" role="presentation">
              {en.label}
            </div>
          )
        }
        if (en.type === 'size') return <TextSize key={i} />
        if (en.type === 'colour') {
          const now = colours.find((c) => c.id === en.current)
          return (
            <button key="colour" type="button" role="menuitem" aria-haspopup="menu" className="ctx-item f-open" onClick={() => setInside(true)}>
              <span className="ph">{now ? <i className={`f-dot c-${now.id}`} aria-hidden="true" /> : <Icon name="painter" size={15} />}</span>
              <span className="grow">{now ? `Colour: ${now.label}` : 'Colour'}</span>
              <Icon name="chevron" size={12} />
            </button>
          )
        }
        return (
          <button
            key={i}
            type="button"
            role={en.checked === undefined ? 'menuitem' : 'menuitemradio'}
            aria-checked={en.checked}
            className={`ctx-item${en.danger ? ' danger' : ''}`}
            disabled={en.disabled}
            onClick={() => {
              en.onSelect()
              onClose()
            }}
          >
            <span className="ph">{en.face ? <FilterFace item={en.face} size={15} /> : en.icon && <Icon name={en.icon} size={15} tone={en.tone} />}</span>
            <span className="grow">{en.label}</span>
            {en.checked && <Icon name="check" size={14} />}
            {en.hint && <kbd aria-hidden="true">{en.hint}</kbd>}
          </button>
        )
      })}
    </div>
  )
  if (!phone) return menu
  return createPortal(
    <>
      <div className="sheet-shade" onClick={onClose} />
      {menu}
    </>,
    document.body,
  )
}
