import { useEffect, useRef } from 'react'
import { reduced } from '../motion'
import { useWide } from '../wide'
import { glideOn, leaves, path } from './spring'
import { speedOf } from './swipe'

/**
 * The phone's own Back (Android's button, the swipe from the edge on an iPhone) closes what is on top, one step at a time, and
 * only leaves Pivot Mail from the mail list. Every open layer (a mail, the folders, search, a menu...) is one step in the
 * browser's history; this file keeps the two the same, however quickly things open and close.
 */
interface Layer {
  close: () => void
  /** The screen that follows the finger as it is pushed away to the right */
  screen?: () => HTMLElement | null
}
const layers: Layer[] = []
let depth = 0
let waiting = false
let timer = 0
let started = false
/** Back was made by the phone with its own sliding picture (iPhone): ours must not play on top of it. */
let slid = false
export const systemSlid = (): boolean => slid

const depthOf = (s: unknown): number => (s && typeof s === 'object' && typeof (s as { pm?: unknown }).pm === 'number' ? (s as { pm: number }).pm : 0)

/**
 * The Home Screen app on an iPhone has no Back button, and every step left in its history can be slid back in from the right edge as
 * an old picture (Minhaj, 2026-12-23: the folders came in that way). So there it leaves no steps, and the push from the left edge
 * that goes back is our own.
 */
export const own = (): boolean => (navigator as Navigator & { standalone?: boolean }).standalone === true

/** On the mail list nothing is open to go back from: there the same push brings the folders in, as in Outlook. */
let folders: (() => void) | null = null
export const onEdgeOpen = (f: (() => void) | null): void => {
  folders = f
  if (f) start()
}

function edge(): void {
  interface Push {
    x: number
    y: number
    on: boolean
    d: number
    t: { x: number; at: number }[]
    layer: Layer | null
    el: HTMLElement | null
    under: HTMLElement | null
    shade: HTMLElement | null
    w: number
  }
  let g: Push | null = null
  const put = (el: HTMLElement | null, x: string) => {
    if (!el) return
    el.style.transition = 'none'
    el.style.transform = `translateX(${x})`
  }
  document.addEventListener('touchstart', (e) => {
    const f = e.touches[0]
    const layer = layers.at(-1) ?? null
    g = null
    // (a mail in the list, the folders and a sheet have their own ways with a finger)
    if (!f || e.touches.length !== 1 || f.clientX > 24 || (e.target as Element).closest?.('.ph-panel, .ph-shade, .sheet, .sheet-shade, .modal-backdrop, .composer')) return
    if (layer ? (e.target as Element).closest?.('.pr') : !folders || !(e.target as Element).closest?.('.ph-mail')) return
    g = { x: f.clientX, y: f.clientY, on: false, d: 0, t: [{ x: 0, at: e.timeStamp }], layer, el: layer ? (layer.screen?.() ?? null) : document.querySelector<HTMLElement>('.ph-panel'), under: null, shade: null, w: innerWidth }
  }, { passive: true })
  document.addEventListener('touchmove', (e) => {
    const f = e.touches[0]
    if (!g || !f) return
    const dx = f.clientX - g.x
    const dy = f.clientY - g.y
    if (!g.on) {
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return
      if (dx < Math.abs(dy) * 1.2 || (layers.at(-1) ?? null) !== g.layer) return void (g = null)
      g.on = true
      g.w = g.el?.offsetWidth ?? innerWidth
      for (const a of g.el?.getAnimations() ?? []) a.cancel()
      if (g.layer) {
        g.under = g.el?.parentElement?.querySelector<HTMLElement>(':scope > .ph-home') ?? null
        if (g.under) g.under.dataset.push = '1'
      } else {
        g.el?.parentElement?.setAttribute('data-pull', '')
        g.shade = g.el?.previousElementSibling as HTMLElement | null
        if (g.shade) g.shade.style.transition = 'none'
      }
    }
    if (e.cancelable) e.preventDefault()
    g.d = Math.max(0, Math.min(dx - 8, g.w))
    g.t.push({ x: g.d, at: e.timeStamp })
    if (g.t.length > 16) g.t.splice(1, 1)
    if (!g.el) return
    const part = g.d / Math.max(1, g.w)
    if (!g.layer) {
      put(g.el, `${g.d - g.w}px`)
      if (g.shade) g.shade.style.opacity = String(part)
      return
    }
    put(g.el, `${g.d}px`)
    put(g.under, `${-28 * (1 - part)}%`)
    g.under?.style.setProperty('--dim', String(0.22 * (1 - part)))
  }, { passive: false })
  const end = (e: TouchEvent) => {
    const was = g
    g = null
    if (!was?.on) return
    const { el, under, shade, layer, w } = was
    const speed = speedOf(was.t, e.timeStamp)
    const go = e.type === 'touchend' && leaves(was.d, w, speed)
    const clear = () => {
      for (const x of [el, under, shade]) if (x) x.style.transform = x.style.transition = x.style.opacity = ''
      under?.style.removeProperty('--dim')
      if (under) delete under.dataset.push
      el?.parentElement?.removeAttribute('data-pull')
    }
    const act = () => (layer ? layer.close() : folders?.())
    if (!el || reduced()) {
      clear()
      if (go) act()
      return
    }
    const way = path(was.d, go ? w : 0, speed)
    const ms = (way.length - 1) * 16
    el.style.transform = ''
    if (layer) {
      if (under) {
        under.style.transform = ''
        glideOn(under, 'X', way.map((x) => -0.28 * (w - x)))
        under.style.removeProperty('--dim')
        delete under.dataset.push
      }
      glideOn(el, 'X', way)
    } else {
      glideOn(el, 'X', way.map((x) => x - w), () => el.parentElement?.removeAttribute('data-pull'))
      shade?.animate([{ opacity: was.d / w }, { opacity: go ? 1 : 0 }], { duration: ms, easing: 'ease-out' }).addEventListener('finish', () => (shade.style.opacity = shade.style.transition = ''))
    }
    if (go) act()
  }
  document.addEventListener('touchend', end)
  document.addEventListener('touchcancel', end)
}

function match(): void {
  if (waiting) return
  if (layers.length > depth) {
    while (depth < layers.length) history.pushState({ pm: ++depth }, '')
  } else if (layers.length < depth) {
    waiting = true
    history.go(layers.length - depth)
    // A browser that does not answer (nothing to go back to) must not block the next step.
    window.setTimeout(() => {
      if (!waiting) return
      waiting = false
      depth = depthOf(history.state)
      soon()
    }, 600)
  }
}
const soon = () => {
  if (own()) return
  window.clearTimeout(timer)
  timer = window.setTimeout(match, 30)
}

function start(): void {
  if (started) return
  started = true
  if (own()) return edge()
  depth = depthOf(history.state)
  window.addEventListener('popstate', (e) => {
    const now = depthOf(e.state)
    if (waiting) {
      waiting = false
      depth = now
      soon()
      return
    }
    const steps = depth - now
    depth = now
    slid = Boolean((e as PopStateEvent & { hasUAVisualTransition?: boolean }).hasUAVisualTransition)
    document.documentElement.classList.toggle('sys-back', slid)
    for (const l of layers.slice(-Math.max(1, steps)).reverse()) l.close()
    window.setTimeout(() => {
      slid = false
      document.documentElement.classList.remove('sys-back')
    }, 80)
    soon()
  })
}

/** What lies on top closes, as with Back. */
export const closeTop = (): void => layers.at(-1)?.close()

/** While `on`, Back calls `close` instead of leaving the page. */
export function useBack(on: boolean, close: () => void, screen?: () => HTMLElement | null): void {
  const ref = useRef(close)
  const look = useRef(screen)
  useEffect(() => {
    ref.current = close
  })
  useEffect(() => {
    if (!on) return
    start()
    const l: Layer = { close: () => ref.current(), screen: () => look.current?.() ?? null }
    layers.push(l)
    soon()
    return () => {
      layers.splice(layers.indexOf(l), 1)
      soon()
    }
  }, [on])
}

/** The same for a window that is always open while it exists; does nothing on a computer. */
export const usePhoneBack = (close: () => void): void => useBack(!useWide(), close)
