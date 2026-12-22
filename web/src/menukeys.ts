/**
 * Arrow keys, Home and End in every small menu (role="menu"), wherever it is drawn. Installed once. ContextMenu has its own handling
 * (class `mctx`) and is left alone.
 */
export function installMenuKeys(): void {
  document.addEventListener(
    'keydown',
    (e) => {
      if (!['ArrowDown', 'ArrowUp', 'ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key) || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return
      const menu = Array.from(document.querySelectorAll<HTMLElement>('[role="menu"]:not(.mctx, .going *)')).pop()
      if (!menu || menu.getClientRects().length === 0) return
      const at = document.activeElement as HTMLElement | null
      if (at && menu.contains(at) && at.matches('input, select, textarea')) return
      const items = Array.from(menu.querySelectorAll<HTMLElement>('button:not(:disabled)')).filter((b) => b.getClientRects().length > 0)
      if (items.length === 0) return
      const i = at ? items.indexOf(at) : -1
      // Side to side only moves inside a menu already entered (colour grids); in the text it still moves the cursor.
      if (i < 0 && !['ArrowDown', 'ArrowUp'].includes(e.key)) return
      e.preventDefault()
      e.stopPropagation()
      const n = items.length
      const next = e.key === 'Home' ? 0 : e.key === 'End' ? n - 1 : e.key === 'ArrowDown' || e.key === 'ArrowRight' ? (i + 1) % n : (i <= 0 ? n : i) - 1
      items[next]?.focus()
    },
    true,
  )
}
