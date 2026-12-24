import { useEffect, useRef } from 'react'
import type { RefObject } from 'react'

/**
 * The cursor in the mail being written (Minhaj, 2026-12-16 and again 2026-12-24: "smooth flow of typing", no hard blink). It glides to
 * its next place, as in Word, stands solid while you type and breathes softly when you pause. It is a thin line laid over the text: only
 * its place and its opacity move, so the text itself is never drawn again for it (an earlier one coloured the real cursor instead,
 * which made typing late, and was taken out).
 * Wherever its place is not certain, on touch screens and with "Reduce motion", the computer's own cursor shows instead.
 */
const GLIDE = 'transform 110ms cubic-bezier(0.2, 0.7, 0.2, 1)'

/** Where the cursor stands on the screen; null: not a plain cursor in this text; 'own': leave it to the computer. */
function place(ed: HTMLElement): { x: number; y: number; h: number } | null | 'own' {
  const s = document.getSelection()
  if (!s || s.rangeCount === 0 || !s.isCollapsed || !ed.contains(s.focusNode)) return null
  const r = s.getRangeAt(0)
  const b = Array.from(r.getClientRects()).at(-1)
  if (b && b.height > 4) return { x: b.left, y: b.top, h: b.height }
  // An empty line: the break in it says where it is.
  const at = r.startContainer.nodeType === Node.ELEMENT_NODE ? r.startContainer.childNodes[r.startOffset] : null
  if (at instanceof HTMLBRElement) {
    const q = at.getBoundingClientRect()
    if (q.height > 4) return { x: q.left, y: q.top, h: q.height }
  }
  return 'own'
}

export function SmoothCaret({ editor }: { editor: RefObject<HTMLElement | null> }) {
  const ref = useRef<HTMLElement>(null)
  useEffect(() => {
    const line = ref.current
    const ed = editor.current
    const page = line?.parentElement
    if (!line || !ed || !page || !matchMedia('(pointer: fine) and (min-width: 900px)').matches || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const breath = line.animate([{ opacity: 1 }, { opacity: 1, offset: 0.46 }, { opacity: 0, offset: 0.72 }, { opacity: 0, offset: 0.78 }, { opacity: 1 }], { duration: 1200, iterations: Infinity, easing: 'ease-in-out' })
    breath.pause()
    let was: { x: number; y: number; h: number } | null = null
    let frame = 0
    const draw = () => {
      frame = 0
      const p = document.activeElement === ed && document.hasFocus() ? place(ed) : null
      ed.classList.toggle('own-caret', !!p && p !== 'own')
      if (!p || p === 'own') {
        line.hidden = true
        breath.pause()
        was = null
        return
      }
      const o = page.getBoundingClientRect()
      const now = { x: p.x - o.left - page.clientLeft + page.scrollLeft, y: p.y - o.top - page.clientTop + page.scrollTop, h: p.h }
      if (was && Math.abs(now.x - was.x) < 0.3 && Math.abs(now.y - was.y) < 0.3 && now.h === was.h) return
      // Letter by letter and to the next line it glides; a click far away puts it there at once.
      line.style.transition = was && Math.abs(now.y - was.y) < now.h * 2.2 ? GLIDE : 'none'
      if (!was) line.style.background = getComputedStyle(ed).color
      line.style.height = `${now.h}px`
      line.style.transform = `translate(${now.x - 0.5}px, ${now.y}px)`
      line.hidden = false
      was = now
      breath.currentTime = 0 // solid as long as it moves
      breath.play()
    }
    const soon = () => {
      if (!frame) frame = requestAnimationFrame(draw)
    }
    const size = new ResizeObserver(soon)
    size.observe(ed)
    size.observe(page)
    // To, Cc and Subject keep the computer's cursor; it fades by a style, and starts anew with every letter.
    const typed = (e: Event) => {
      soon()
      if (e.target instanceof HTMLInputElement) for (const a of e.target.getAnimations()) if ((a as CSSAnimation).animationName === 'caret-fade') a.currentTime = 0
    }
    page.addEventListener('input', typed)
    page.addEventListener('focusin', soon)
    page.addEventListener('focusout', soon)
    document.addEventListener('selectionchange', soon)
    for (const e of ['focus', 'blur', 'resize'] as const) window.addEventListener(e, soon)
    soon()
    return () => {
      cancelAnimationFrame(frame)
      breath.cancel()
      size.disconnect()
      ed.classList.remove('own-caret')
      page.removeEventListener('input', typed)
      page.removeEventListener('focusin', soon)
      page.removeEventListener('focusout', soon)
      document.removeEventListener('selectionchange', soon)
      for (const e of ['focus', 'blur', 'resize'] as const) window.removeEventListener(e, soon)
    }
  }, [editor])
  return <i ref={ref} className="smooth-caret" aria-hidden="true" hidden />
}
