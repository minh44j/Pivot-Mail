import { useEffect, useRef } from 'react'
import { useWide } from '../wide'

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
const own = (): boolean => (navigator as Navigator & { standalone?: boolean }).standalone === true

function edge(): void {
  let g: { x: number; y: number; at: number; on: boolean; d: number; layer: Layer; el: HTMLElement | null; under: HTMLElement | null } | null = null
  const put = (el: HTMLElement | null, t: string) => {
    if (!el) return
    el.style.transition = t ? 'none' : ''
    if (t) el.style.transform = t
  }
  document.addEventListener('touchstart', (e) => {
    const f = e.touches[0]
    const layer = layers.at(-1)
    g = null
    // (a mail in the list, the folders and a sheet have their own ways with a finger)
    if (!f || !layer || e.touches.length !== 1 || f.clientX > 24 || (e.target as Element).closest?.('.pr, .ph-panel, .ph-shade, .sheet')) return
    g = { x: f.clientX, y: f.clientY, at: e.timeStamp, on: false, d: 0, layer, el: layer.screen?.() ?? null, under: null }
  }, { passive: true })
  document.addEventListener('touchmove', (e) => {
    const f = e.touches[0]
    if (!g || !f) return
    const dx = f.clientX - g.x
    const dy = f.clientY - g.y
    if (!g.on) {
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return
      if (dx < Math.abs(dy) * 1.2 || layers.at(-1) !== g.layer) return void (g = null)
      g.on = true
      g.under = g.el?.parentElement?.querySelector<HTMLElement>(':scope > .ph-home') ?? null
    }
    if (e.cancelable) e.preventDefault()
    g.d = Math.max(0, dx - 8)
    if (!g.el) return
    put(g.el, `translateX(${g.d}px)`)
    put(g.under, `translateX(${-28 * (1 - g.d / Math.max(1, g.el.offsetWidth))}%)`)
  }, { passive: false })
  const end = (e: TouchEvent) => {
    const was = g
    g = null
    if (!was?.on) return
    const w = was.el?.offsetWidth ?? innerWidth
    const go = e.type === 'touchend' && (was.d > w * 0.35 || (was.d > 30 && was.d / Math.max(1, e.timeStamp - was.at) > 0.4))
    put(was.el, '')
    put(was.under, '')
    void was.el?.offsetWidth // one frame where it was let go, so it glides on from there
    if (go) was.layer.close()
    for (const x of [was.el, was.under]) if (x) x.style.transform = ''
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
