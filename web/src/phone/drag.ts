import { useEffect, useRef } from 'react'
import type { RefObject } from 'react'

/** A panel follows the finger the way it closes ('left' the folders, 'down' a sheet), and closes when pushed far or fast enough. */
export function useDragAway(ref: RefObject<HTMLElement | null>, to: 'left' | 'down', onClose: () => void, on = true): void {
  const close = useRef(onClose)
  useEffect(() => {
    close.current = onClose
  })
  useEffect(() => {
    const el = ref.current
    if (!el || !on) return
    let g: { x: number; y: number; on: boolean; d: number; at: number; t: number } | null = null
    const start = (e: TouchEvent) => {
      const f = e.touches[0]
      g = f && e.touches.length === 1 && !(e.target as Element).closest('input') ? { x: f.clientX, y: f.clientY, on: false, d: 0, at: e.timeStamp, t: 0 } : null
    }
    const move = (e: TouchEvent) => {
      const f = e.touches[0]
      if (!g || !f) return
      const dx = f.clientX - g.x
      const dy = f.clientY - g.y
      if (!g.on) {
        // A sheet that is scrolled down scrolls; it only follows the finger from its top. (Told at the first movement, or the
        // browser starts to scroll and no longer asks.)
        const mine = to === 'left' ? dx < 0 && Math.abs(dx) > Math.abs(dy) * 1.25 : dy > 0 && dy > Math.abs(dx) && el.scrollTop <= 0
        if (mine && e.cancelable) e.preventDefault()
        if (Math.abs(dx) < 10 && Math.abs(dy) < 10) return
        if (!mine) return void (g = null)
        g.on = true
        el.style.transition = 'none'
      }
      if (e.cancelable) e.preventDefault()
      g.d = to === 'left' ? Math.min(0, dx + 10) : Math.max(0, dy - 10)
      el.style.transform = to === 'left' ? `translateX(${g.d}px)` : `translateY(${g.d}px)`
    }
    const end = (e: TouchEvent) => {
      const was = g
      g = null
      if (!was?.on) return
      const speed = Math.abs(was.d) / Math.max(1, e.timeStamp - was.at)
      const size = to === 'left' ? el.offsetWidth : el.offsetHeight
      const go = e.type === 'touchend' && (Math.abs(was.d) > size * 0.3 || (speed > 0.45 && Math.abs(was.d) > 24))
      el.style.transition = ''
      void el.offsetWidth // one frame where it was let go, so it glides from there
      if (!go || to === 'left') el.style.transform = ''
      if (go) close.current()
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
  }, [ref, to, on])
}
