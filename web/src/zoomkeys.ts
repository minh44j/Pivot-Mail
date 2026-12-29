import { desktop } from './desktop'
import { canSizeScreen, stepScreen } from './screenSize'

/**
 * Ctrl (Mac: Cmd) with + and - makes the WHOLE SCREEN larger and smaller, Ctrl+0 puts it back to 100% (Minhaj, 2026-12-29). In a browser
 * these keys are the browser's own, which does the same. The mail's text alone: its own buttons, or Ctrl and the mouse wheel over it.
 * A desktop app from before 0.11.61 cannot do the screen: there the keys still size the mail (the one written, else the one read).
 */
export type ZoomDir = 1 | -1 | 0
export type ZoomEvent = CustomEvent<{ dir: ZoomDir; at: 'write' | 'read' }>

/** Which way, or null for any other key. The number pad and the = key without Shift count too; Arabic keyboards write another 0. */
export function zoomDir(e: Pick<KeyboardEvent, 'key' | 'code' | 'ctrlKey' | 'metaKey' | 'altKey' | 'shiftKey'>): ZoomDir | null {
  if (!(e.ctrlKey || e.metaKey) || e.altKey) return null
  if (e.key === '+' || e.key === '=') return 1
  if (e.key === '-' || e.key === '_') return -1
  if (!e.shiftKey && (e.key === '0' || e.key === '٠')) return 0
  return null
}

/** Also called for keys pressed inside a mail: its frame keeps its keys to itself. */
export function zoomKey(e: KeyboardEvent, inMail = false): void {
  const dir = zoomDir(e)
  if (dir === null) return
  if (canSizeScreen()) {
    e.preventDefault()
    return stepScreen(dir)
  }
  if (!desktop() || document.querySelector('.modal-backdrop:not(.going *)')) return
  const write = !inMail && !document.activeElement?.closest('.reader') && document.querySelector('.composer:not(.mini, .going *)')
  const ask: ZoomEvent = new CustomEvent('pm-zoom', { cancelable: true, detail: { dir, at: write ? 'write' : 'read' } })
  // Taken by the mail: the browser must not enlarge the whole page as well.
  if (!window.dispatchEvent(ask)) e.preventDefault()
}

export function installZoomKeys(): void {
  window.addEventListener('keydown', (e) => zoomKey(e))
}
