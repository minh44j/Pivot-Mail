import { useSyncExternalStore } from 'react'

const query = typeof window !== 'undefined' ? window.matchMedia('(min-width: 900px)') : null
const subscribe = (fn: () => void) => {
  query?.addEventListener('change', fn)
  return () => query?.removeEventListener('change', fn)
}

/** True where all panes fit side by side (the same width the style sheet uses). */
export const useWide = (): boolean => useSyncExternalStore(subscribe, () => query?.matches ?? true)
