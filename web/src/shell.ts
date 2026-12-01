/**
 * Registers the small helper that keeps the app's own files (public/sw.js), so Pivot Mail starts quickly on a slow connection and opens
 * offline. Not inside the Windows and Mac apps: they keep the files in their own cache and have their own offline page. Off with
 * the address ending ?nosw (also removes what was kept) or localStorage "pm.sw" = "off".
 */
export function registerShell(): void {
  if (!('serviceWorker' in navigator)) return
  let off = false
  try {
    off = localStorage.getItem('pm.sw') === 'off' || /[?&]nosw\b/.test(location.search)
  } catch {
    /* no storage: carry on */
  }
  if (off) {
    void removeShell()
    return
  }
  const safeHost = location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1'
  if (!import.meta.env.PROD || !safeHost || /\bElectron\//.test(navigator.userAgent)) return
  const go = () => void navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(() => undefined)
  // After the page has loaded and the computer has a moment to spare: never in the way of starting.
  const later = () => ((window as unknown as { requestIdleCallback?: (f: () => void) => number }).requestIdleCallback ?? ((f: () => void) => window.setTimeout(f, 1500)))(go)
  if (document.readyState === 'complete') later()
  else window.addEventListener('load', later, { once: true })
}

/** Unregisters the helper and forgets what it kept. */
export async function removeShell(): Promise<void> {
  try {
    const regs = await navigator.serviceWorker.getRegistrations()
    await Promise.all(regs.map((r) => r.unregister()))
    const wipe = async () => {
      for (const k of await caches.keys()) if (k.startsWith('pm-')) await caches.delete(k)
    }
    await wipe()
    // The helper may still be finishing a save that began before it was removed: sweep once more.
    if (regs.length) window.setTimeout(() => void wipe().catch(() => undefined), 2500)
  } catch {
    /* nothing to remove */
  }
}
