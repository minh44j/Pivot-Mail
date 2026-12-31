import { cleanFilters, firstFilters } from './filters'
import type { FilterItem } from './filters'
import { platform } from './platform'

const KEY = 'pm.filters'
interface Kept {
  list: FilterItem[]
  /** Changed here and not yet on the server */
  dirty: boolean
}

/** The list as this device last had it. */
export function keptFilters(): Kept {
  const read = (k: string): unknown => {
    try {
      return JSON.parse(platform.storage.get(k) ?? 'null')
    } catch {
      return null
    }
  }
  const v = read(KEY) as { list?: unknown; dirty?: unknown } | null
  const list = cleanFilters(v?.list)
  if (list) return { list, dirty: v?.dirty === true }
  // Colours renamed before 31 December 2026 keep their names, and go to the server with them.
  const old = read('pm.colours')
  const names = old && typeof old === 'object' && !Array.isArray(old) ? (Object.fromEntries(Object.entries(old).filter(([, n]) => typeof n === 'string' && n.trim())) as Record<string, string>) : {}
  return { list: firstFilters(names), dirty: Object.keys(names).length > 0 }
}
export const keepFilters = (list: FilterItem[], dirty: boolean): void => void platform.storage.set(KEY, JSON.stringify({ list, dirty }))

/** The list on the server: null = never changed anywhere, undefined = no answer. */
export async function fetchFilters(): Promise<FilterItem[] | null | undefined> {
  try {
    const r = await fetch('/api/activity?filters=1', { credentials: 'same-origin', headers: { accept: 'application/json' } })
    if (!r.ok || !(r.headers.get('content-type') ?? '').includes('application/json')) return undefined
    const { filters } = (await r.json()) as { filters?: unknown }
    return filters === null ? null : (cleanFilters(filters) ?? undefined)
  } catch {
    return undefined
  }
}

export async function saveFilters(list: FilterItem[]): Promise<boolean> {
  try {
    const r = await fetch('/api/activity', { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ kind: 'filters', filters: list }) })
    return r.ok && ((await r.json()) as { ok?: boolean }).ok === true
  } catch {
    return false
  }
}
