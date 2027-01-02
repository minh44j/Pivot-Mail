import { fromFirstPicture } from '../motion'

const ios = (): boolean => /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)

/**
 * A box is focused while its sheet is still below the screen: an iPhone then pushes the whole page up to find it, the list jumps and
 * the cursor stands beside the line (his recording, 2027-01-02). So an unseen box at the top, which needs no pushing, brings the keyboard
 * up within the tap, and the real one takes over when the sheet has landed. Letters typed meanwhile are carried along.
 */
export function focusAtRest(sheet: Element | null | undefined, focus: () => void, kind: 'email' | 'text' = 'text'): void {
  const move = ios() ? sheet?.getAnimations()[0] : undefined
  if (!move) return focus()
  const hold = document.createElement('input')
  hold.inputMode = kind
  hold.autocapitalize = kind === 'email' ? 'none' : 'sentences'
  hold.tabIndex = -1
  hold.className = 'ph-hold'
  hold.setAttribute('aria-hidden', 'true')
  hold.style.cssText = 'position:fixed;top:120px;left:16px;width:40px;height:20px;padding:0;border:0;font-size:16px;opacity:0;pointer-events:none'
  document.body.append(hold)
  fromFirstPicture(move)
  hold.focus({ preventScroll: true })
  const land = () => {
    if (!hold.isConnected) return
    if (document.activeElement === hold && sheet?.isConnected) {
      focus()
      if (hold.value) document.execCommand('insertText', false, hold.value)
    }
    hold.remove()
  }
  move.finished.then(land, land)
  window.setTimeout(land, 1200)
}
