import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'

/** Pause before the first tip; moving on to a neighbour right after shows its tip at once. */
const DELAY = 450
const NEXT = 350

/** What a control is called: its title, or its accessible name when it shows only an icon. Nothing when its own words say it. */
function tipOf(el: HTMLElement): string {
  // The system's own (slow, unstyled) tip would show as well: the words move to data-tip, where this one reads them.
  if (el.title) {
    el.dataset.tip = el.title
    el.removeAttribute('title')
  }
  const name = el.getAttribute('aria-label') ?? ''
  const words = el.innerText?.trim() ?? ''
  if (el.dataset.tip) return el.dataset.tip === words ? '' : el.dataset.tip
  if (words || !name) return ''
  // On a mail row the subject is right there: "Delete: Vessel schedule update" is just "Delete".
  return el.closest('.row-actions, .rcheck') ? (name.split(': ')[0] ?? name) : name
}

/**
 * One small label for every icon button in the app (mounted once, in App). It shows after a short rest of the mouse, or at once
 * for keyboard focus, sits below the button (above when there is no room), and goes away on a press, a key, a scroll or Esc.
 */
export function Tooltips() {
  const [tip, setTip] = useState<{ text: string; r: DOMRect } | null>(null)
  const box = useRef<HTMLDivElement>(null)

  useEffect(() => {
    document.documentElement.dataset.tips = '1'
    let timer = 0
    let last = 0
    let at: HTMLElement | null = null
    const hide = () => {
      window.clearTimeout(timer)
      if (at) last = Date.now()
      at = null
      setTip(null)
    }
    const show = (el: HTMLElement, wait: number) => {
      window.clearTimeout(timer)
      at = el
      const text = tipOf(el)
      if (!text) return
      timer = window.setTimeout(() => {
        if (at !== el || !el.isConnected || el.getAttribute('aria-expanded') === 'true' && el.hasAttribute('aria-haspopup')) return
        setTip({ text, r: el.getBoundingClientRect() })
      }, wait)
    }
    const find = (t: EventTarget | null) => (t instanceof Element ? t.closest<HTMLElement>('button, a, [role="button"], label[title], label[data-tip]') : null)
    const over = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return
      const el = find(e.target)
      if (el === at) return
      hide()
      if (el) show(el, Date.now() - last < NEXT ? 60 : DELAY)
    }
    // Only when the person walks there with Tab, not when a window that opens puts the focus on its first button.
    let tab = 0
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Tab') tab = Date.now()
      hide()
    }
    const focus = (e: FocusEvent) => {
      const el = find(e.target)
      if (el && Date.now() - tab < 100) show(el, 150)
    }
    document.addEventListener('pointerover', over)
    document.addEventListener('focusin', focus)
    document.addEventListener('focusout', hide)
    document.addEventListener('pointerdown', hide, true)
    document.addEventListener('keydown', key, true)
    document.addEventListener('scroll', hide, true)
    window.addEventListener('blur', hide)
    return () => {
      window.clearTimeout(timer)
      document.removeEventListener('pointerover', over)
      document.removeEventListener('focusin', focus)
      document.removeEventListener('focusout', hide)
      document.removeEventListener('pointerdown', hide, true)
      document.removeEventListener('keydown', key, true)
      document.removeEventListener('scroll', hide, true)
      window.removeEventListener('blur', hide)
    }
  }, [])

  useLayoutEffect(() => {
    const el = box.current
    if (!el || !tip) return
    const { r } = tip
    const w = el.offsetWidth
    const h = el.offsetHeight
    const rail = r.right < 60 // the rail at the left edge: beside the button, not over the next one
    el.style.left = `${rail ? r.right + 8 : Math.max(8, Math.min(r.left + r.width / 2 - w / 2, window.innerWidth - w - 8))}px`
    el.style.top = `${rail ? r.top + r.height / 2 - h / 2 : r.bottom + 6 + h > window.innerHeight - 4 ? r.top - h - 6 : r.bottom + 6}px`
  }, [tip])

  if (!tip) return null
  return createPortal(
    <div ref={box} className="ui-tip" aria-hidden="true">
      {tip.text}
    </div>,
    document.body,
  )
}
