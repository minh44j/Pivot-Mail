import { useEffect, useRef } from 'react'
import { useWide } from '../wide'

/**
 * The phone's own Back (Android's button, the swipe from the edge on an iPhone) closes what is on top, one step at a time, and
 * only leaves Pivot Mail from the mail list. Every open layer (a mail, the folders, search, a menu...) is one step in the
 * browser's history; this file keeps the two the same, however quickly things open and close.
 */
interface Layer {
  close: () => void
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
  window.clearTimeout(timer)
  timer = window.setTimeout(match, 30)
}

function start(): void {
  if (started) return
  started = true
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
export function useBack(on: boolean, close: () => void): void {
  const ref = useRef(close)
  useEffect(() => {
    ref.current = close
  })
  useEffect(() => {
    if (!on) return
    start()
    const l: Layer = { close: () => ref.current() }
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
