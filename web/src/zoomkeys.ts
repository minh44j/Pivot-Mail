/**
 * Ctrl (Mac: Cmd) with + and - makes the mail larger and smaller, Ctrl+0 puts it back to 100%.
 * It is for the mail being written when that window is open, else for the mail being read (and always for the mail that has the
 * cursor). With neither on screen the keys stay the browser's own.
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
  if (dir === null || document.querySelector('.modal-backdrop:not(.going *)')) return
  const write = !inMail && !document.activeElement?.closest('.reader') && document.querySelector('.composer:not(.mini, .going *)')
  const ask: ZoomEvent = new CustomEvent('pm-zoom', { cancelable: true, detail: { dir, at: write ? 'write' : 'read' } })
  // Taken by the mail: the browser must not enlarge the whole page as well.
  if (!window.dispatchEvent(ask)) e.preventDefault()
}

export function installZoomKeys(): void {
  window.addEventListener('keydown', (e) => zoomKey(e))
}
