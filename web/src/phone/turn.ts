import { stiff, speedOf } from './swipe'
import { leaves } from './spring'

/**
 * From an open mail to the next one without going back to the list (his yes, 2027-01-02): pushed to the left the one below in the list,
 * to the right the one above. PhoneMail.tsx draws it; here is only the finger, for the page and for the frame a mail is shown in
 * (touches in there never reach the page).
 */
export interface Turner {
  /** Is there a mail that way? (1 the one below, -1 the one above) */
  has: (step: 1 | -1) => boolean
  /** Put the page at this place; the neighbour comes along on its side */
  at: (x: number, step: 1 | -1) => void
  /** Let go */
  end: (x: number, step: 1 | -1, speed: number, go: boolean) => void
}
let turner: Turner | null = null
export const setTurner = (t: Turner | null): void => void (turner = t)

/** Turn by itself (after Delete, when a person chose so). False: no mail that way, or no phone page. */
let page: ((step: 1 | -1, then: () => void) => boolean) | null = null
export const setPageTurn = (f: typeof page): void => void (page = f)
export const turnPage = (step: 1 | -1, then: () => void): boolean => page?.(step, then) ?? false

/** Something under the finger that itself goes sideways (a wide table, a mail made larger) keeps the movement. */
export function slides(t: EventTarget | null, top: Element | null): boolean {
  for (let e = t as Element | null; e && e !== top; e = e.parentElement) {
    if (e.scrollWidth > e.clientWidth + 2 && /auto|scroll/.test((e.ownerDocument.defaultView ?? window).getComputedStyle(e).overflowX)) return true
  }
  return false
}

export function listenTurn(el: HTMLElement | Document, holder?: () => Element | null): () => void {
  let g: { x: number; y: number; on: boolean; step: 1 | -1; d: number; t: { x: number; at: number }[] } | null = null
  const start = (ev: Event) => {
    const e = ev as TouchEvent
    const f = e.touches[0]
    g = null
    if (!turner || !f || e.touches.length !== 1) return
    const doc = el instanceof Document || 'defaultView' in el ? (el as Document) : document
    if (f.screenX <= 20 || (doc.getSelection()?.isCollapsed === false) || (window.visualViewport?.scale ?? 1) > 1.02) return
    const t = e.target as Element
    if (t.closest?.('input, textarea, select') || slides(t, null) || slides(holder?.() ?? null, document.querySelector('.ph-reader'))) return
    g = { x: f.screenX, y: f.screenY, on: false, step: 1, d: 0, t: [{ x: 0, at: e.timeStamp }] }
  }
  const move = (ev: Event) => {
    const e = ev as TouchEvent
    const f = e.touches[0]
    if (!g || !f) return
    if (e.touches.length !== 1) return void stop(ev, false)
    const dx = f.screenX - g.x
    const dy = f.screenY - g.y
    if (!g.on) {
      if (dx > 0 && g.x <= window.innerWidth * 0.35) return void (g = null) // from the left third a push goes back (back.ts)
      if (Math.abs(dx) < 11 && Math.abs(dy) < 11) return
      if (Math.abs(dx) < Math.abs(dy) * 1.7 || !turner) return void (g = null) // reading goes up and down: only a clear push sideways turns
      g.on = true
      g.step = dx < 0 ? 1 : -1
      g.x += Math.sign(dx) * 11
    }
    if (e.cancelable) e.preventDefault()
    const raw = f.screenX - g.x
    const d = g.step === 1 ? Math.min(0, raw) : Math.max(0, raw)
    g.d = turner?.has(g.step) ? d : stiff(d)
    g.t.push({ x: g.d, at: e.timeStamp })
    if (g.t.length > 16) g.t.splice(1, 1)
    turner?.at(g.d, g.step)
  }
  const stop = (ev: Event, ok: boolean) => {
    const was = g
    g = null
    if (!was?.on || !turner) return
    const speed = speedOf(was.t, ev.timeStamp)
    turner.end(was.d, was.step, speed, ok && turner.has(was.step) && leaves(Math.abs(was.d), window.innerWidth, speed * -was.step))
  }
  const up = (e: Event) => stop(e, true)
  const off = (e: Event) => stop(e, false)
  el.addEventListener('touchstart', start, { passive: true })
  el.addEventListener('touchmove', move, { passive: false })
  el.addEventListener('touchend', up)
  el.addEventListener('touchcancel', off)
  return () => {
    el.removeEventListener('touchstart', start)
    el.removeEventListener('touchmove', move)
    el.removeEventListener('touchend', up)
    el.removeEventListener('touchcancel', off)
  }
}
