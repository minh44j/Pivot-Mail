import { useEffect, useLayoutEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import type { Colour } from '../types'
import { useBack } from '../phone/back'
import { useDragAway } from '../phone/drag'
import { TEXT_STEPS, stepText, useTextSize } from '../phone/prefs'
import { useSettings } from '../settings'
import { useWide } from '../wide'
import { Icon } from './Icon'
import type { IconName, Tone } from './Icon'

export type MenuEntry =
  | { type: 'item'; label: string; icon?: IconName; tone?: Tone; onSelect: () => void; disabled?: boolean; danger?: boolean; /** The key that does the same */ hint?: string }
  | { type: 'sep' }
  | { type: 'head'; label: string }
  | { type: 'size' }
  | { type: 'swatches'; current?: Colour; onPick: (c: Colour | undefined) => void }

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
export function ContextMenu({ x, y, entries, onClose }: Props) {
  const { colours } = useSettings()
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
  }, [])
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
        if (en.type === 'swatches') {
          return (
            <div key={i} className="swatches" role="group" aria-label="Colour category">
              {colours.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  role="menuitemradio"
                  className={`swatch c-${c.id}${en.current === c.id ? ' on' : ''}`}
                  aria-label={c.label}
                  aria-checked={en.current === c.id}
                  onClick={() => {
                    en.onPick(c.id)
                    onClose()
                  }}
                />
              ))}
              <button
                type="button"
                role="menuitem"
                className="swatch none"
                aria-label="Clear category"
                onClick={() => {
                  en.onPick(undefined)
                  onClose()
                }}
              >
                <Icon name="close" size={12} />
              </button>
            </div>
          )
        }
        return (
          <button
            key={i}
            type="button"
            role="menuitem"
            className={`ctx-item${en.danger ? ' danger' : ''}`}
            disabled={en.disabled}
            onClick={() => {
              en.onSelect()
              onClose()
            }}
          >
            <span className="ph">{en.icon && <Icon name={en.icon} size={15} tone={en.tone} />}</span>
            <span className="grow">{en.label}</span>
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
