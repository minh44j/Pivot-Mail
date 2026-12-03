// Keyboard for the Reference Generator's suggestion lists — the same keys as Pivot OS
// (src/components/ui/listKeys.ts there; Minhaj, 2026-12-03: "Enter confirm the choice from the list").
// Put `onKeyDown={listKeys}` on a box whose `.rg-suggest` list sits beside it: ↑ ↓ move a highlight,
// Enter picks it (or the only choice left), Tab picks the highlighted one, Esc leaves the box.
import type { KeyboardEvent } from 'react'

const ACTIVE = 'data-key-active'

export function listKeys(e: KeyboardEvent<HTMLInputElement>) {
  const list = e.currentTarget.parentElement?.querySelector<HTMLElement>('.rg-suggest')
  if (!list) return
  const items = Array.from(list.querySelectorAll<HTMLButtonElement>('button:not([disabled])'))
  const n = items.length
  if (!n) return
  let at = items.findIndex((b) => b.hasAttribute(ACTIVE))
  const paint = () => items.forEach((b, i) => (i === at ? (b.setAttribute(ACTIVE, ''), b.scrollIntoView({ block: 'nearest' })) : b.removeAttribute(ACTIVE)))
  const press = (b: HTMLElement) => {
    const o = { bubbles: true, cancelable: true, view: window }
    b.dispatchEvent(new MouseEvent('mousedown', o))
    b.dispatchEvent(new MouseEvent('mouseup', o))
    b.click()
  }
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    e.preventDefault()
    at = e.key === 'ArrowDown' ? (at + 1) % n : at <= 0 ? n - 1 : at - 1
    paint()
  } else if (e.key === 'Enter') {
    const pick = items[at] ?? (n === 1 ? items[0] : undefined)
    if (!pick) return
    e.preventDefault()
    e.stopPropagation()
    press(pick)
  } else if (e.key === 'Tab' && at >= 0) {
    press(items[at])
  } else if (e.key === 'Escape') {
    e.stopPropagation()
    e.currentTarget.blur()
  }
}
