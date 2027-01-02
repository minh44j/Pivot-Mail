/** How far a sheet goes that covers the whole page. */
export const sheetWay = (): number => parseFloat(document.documentElement.style.getPropertyValue('--way')) || window.innerHeight

/**
 * How much of the screen is really free. The keyboard of an iPhone covers the page instead of making it smaller, so a bar at the
 * bottom would sit behind it: --vvh is the height that can be seen, --vvt how far the page was pushed up.
 */
export function installPhoneViewport(): void {
  const root = document.documentElement
  const ios = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  // An iPhone zooms the whole app in when a box with small letters is pressed, and stays zoomed ("text is bigger"). This stops only that;
  // zooming with two fingers keeps working there. Other phones do not zoom by themselves, so nothing is changed for them.
  if (ios) document.querySelector<HTMLMetaElement>('meta[name="viewport"]')?.setAttribute('content', 'width=device-width, initial-scale=1, maximum-scale=1, viewport-fit=cover')
  if (matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone) root.classList.add('installed')
  // The page's height without the keyboard. Android makes the page itself smaller for the keyboard: a sheet that measured its way by the page's
  // height jumped half way (2027-01-02).
  let wide = 0
  const tall = () => {
    if (window.innerWidth === wide && window.innerHeight < sheetWay()) return // only the keyboard; a turned phone has another width
    wide = window.innerWidth
    root.style.setProperty('--way', `${window.innerHeight}px`)
  }
  tall()
  window.addEventListener('resize', tall)
  const v = window.visualViewport
  if (!v) return
  const set = () => {
    // Zoomed in with two fingers: the page is larger than the screen on purpose.
    if (v.scale > 1.02) return
    root.style.setProperty('--vvh', `${Math.round(v.height)}px`)
    root.style.setProperty('--vvt', `${Math.max(0, Math.round(v.offsetTop))}px`)
    root.classList.toggle('keyboard', window.innerHeight - v.height > 120 || (window.screen.height - v.height > 260 && !!document.activeElement?.matches('input, textarea, [contenteditable="true"]')))
  }
  set()
  v.addEventListener('resize', set)
  v.addEventListener('scroll', set)
  document.addEventListener('focusin', () => window.setTimeout(set, 60))
  document.addEventListener('focusout', () => window.setTimeout(set, 60))
}
