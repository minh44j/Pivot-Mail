import { useEffect, useRef } from 'react'
import type { RefObject } from 'react'
import { reduced } from '../motion'
import { closeTop } from './back'
import { curve, glideOn, leaves, path } from './spring'
import { speedOf } from './swipe'

/** A panel follows the finger the way it closes ('left' the folders, 'down' a sheet), and closes when pushed far or fast enough. */
export function useDragAway(ref: RefObject<HTMLElement | null>, to: 'left' | 'down', onClose: () => void, on = true): void {
  const close = useRef(onClose)
  useEffect(() => {
    close.current = onClose
  })
  useEffect(() => {
    const el = ref.current
    return el && on ? attach(el, to, () => close.current()) : undefined
  }, [ref, to, on])
}

/** The same without React: what comes back takes the listening away again. */
function attach(el: HTMLElement, to: 'left' | 'down', close: () => void): () => void {
  let g: { x: number; y: number; on: boolean; d: number; t: { x: number; at: number }[]; size: number; shade: HTMLElement | null } | null = null
  const axis = to === 'left' ? 'X' : 'Y'
  const sign = to === 'left' ? -1 : 1
  const start = (e: TouchEvent) => {
    const f = e.touches[0]
    g = f && e.touches.length === 1 && !(e.target as Element).closest('input, select, textarea') ? { x: f.clientX, y: f.clientY, on: false, d: 0, t: [], size: 1, shade: null } : null
    if (g) g.t.push({ x: 0, at: e.timeStamp })
  }
  const move = (e: TouchEvent) => {
    const f = e.touches[0]
    if (!g || !f) return
    const dx = f.clientX - g.x
    const dy = f.clientY - g.y
    if (!g.on) {
      // A sheet that is scrolled down scrolls; it only follows the finger from its top. (Told at the first movement, or the
      // browser starts to scroll and no longer asks.)
      let inner = e.target as Element | null
      while (inner && inner !== el && inner.scrollTop <= 0) inner = inner.parentElement
      const mine = to === 'left' ? dx < 0 && Math.abs(dx) > Math.abs(dy) * 1.25 : dy > 0 && dy > Math.abs(dx) && (inner?.scrollTop ?? 0) <= 0
      if (mine && e.cancelable) e.preventDefault()
      if (Math.abs(dx) < 10 && Math.abs(dy) < 10) return
      if (!mine) return void (g = null)
      g.on = true
      g.size = to === 'left' ? el.offsetWidth : el.offsetHeight
      const before = el.previousElementSibling
      g.shade = before instanceof HTMLElement && before.matches('.ph-shade, .sheet-shade') ? before : null
      for (const a of el.getAnimations()) a.cancel()
      for (const a of g.shade?.getAnimations() ?? []) a.cancel()
      el.style.transition = 'none'
      if (g.shade) g.shade.style.transition = 'none'
    }
    if (e.cancelable) e.preventDefault()
    g.d = to === 'left' ? Math.min(0, dx + 10) : Math.max(0, dy - 10)
    g.t.push({ x: g.d, at: e.timeStamp })
    if (g.t.length > 16) g.t.splice(1, 1)
    el.style.transform = `translate${axis}(${g.d}px)`
    // The dark behind it lifts as it is pushed away.
    if (g.shade) g.shade.style.opacity = String(Math.max(0, 1 - Math.abs(g.d) / g.size))
  }
  const end = (e: TouchEvent) => {
    const was = g
    g = null
    if (!was?.on) return
    const speed = speedOf(was.t, e.timeStamp)
    const go = e.type === 'touchend' && leaves(Math.abs(was.d), was.size, speed * sign)
    const { shade } = was
    const at = Math.max(0, 1 - Math.abs(was.d) / was.size)
    const light = (o: number, ms: number) => {
      if (!shade) return
      shade.animate([{ opacity: at }, { opacity: o }], { duration: ms, easing: 'ease-out' }).onfinish = () => {
        shade.style.opacity = ''
        shade.style.transition = ''
      }
    }
    if (reduced()) {
      el.style.transition = el.style.transform = ''
      if (shade) shade.style.opacity = shade.style.transition = ''
      if (go) close()
      return
    }
    if (go && to === 'down') {
      // The app takes the sheet away at once; it plays this way out as it goes (.going in phone.css).
      const way = path(was.d, was.size + 20, Math.max(speed, 0), 0.021, 380)
      if (CSS.supports('transition-timing-function', 'linear(0, 1)')) {
        el.style.setProperty('--out', curve(way))
        el.style.setProperty('--out-ms', `${(way.length - 1) * 16}ms`)
      }
      return close()
    }
    el.style.transform = ''
    const way = path(was.d, go ? -was.size * 1.02 : 0, speed)
    glideOn(el, axis, way)
    light(go ? 0 : 1, (way.length - 1) * 16)
    if (go) close()
  }
  el.addEventListener('touchstart', start, { passive: true })
  el.addEventListener('touchmove', move, { passive: false })
  el.addEventListener('touchend', end)
  el.addEventListener('touchcancel', end)
  return () => {
    el.removeEventListener('touchstart', start)
    el.removeEventListener('touchmove', move)
    el.removeEventListener('touchend', end)
    el.removeEventListener('touchcancel', end)
  }
}

/** Every small window on a phone (Snooze, Follow up, Add account, a question) is a sheet too: it is pushed down like a menu. */
export function installSheetDrag(): void {
  const known = new WeakSet<Element>()
  document.addEventListener(
    'touchstart',
    (e) => {
      if (!matchMedia('(max-width: 639px)').matches) return
      const el = (e.target as Element).closest?.<HTMLElement>('.modal-backdrop > .modal.small')
      if (!el || known.has(el) || el.closest('.composer')) return // (a question inside the writing page has no Back of its own)
      known.add(el)
      // (attached while this touch is still on its way down to it: the first push counts)
      attach(el, 'down', closeTop)
    },
    { capture: true, passive: true },
  )
}
