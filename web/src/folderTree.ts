import { useSyncExternalStore } from 'react'
import { platform } from './platform'

/**
 * Gmail keeps folders inside folders in the name itself: "FLEXY/HAFEDH/PVT642" is PVT642 in HAFEDH in FLEXY. Here the names become a tree,
 * by Gmail's own rule: a folder stands inside the nearest one that really exists. "AHMED NABIL/PVT660" without a folder "AHMED NABIL"
 * stays where it is, under its whole name (Minhaj, 2026-12-28: "exactly like how gmail shows up").
 */
export interface FolderNode {
  /** The whole name, as Gmail knows it */
  path: string
  /** What is written in the list */
  name: string
  depth: number
  kids: FolderNode[]
}

const order = new Intl.Collator(undefined, { sensitivity: 'base' })

/** The nearest existing folder this one stands in, or '' */
export function parentOf(path: string, all: ReadonlySet<string>): string {
  for (let i = path.lastIndexOf('/'); i > 0; i = path.lastIndexOf('/', i - 1)) if (all.has(path.slice(0, i))) return path.slice(0, i)
  return ''
}

export function folderTree(paths: string[]): FolderNode[] {
  const all = new Set(paths)
  const nodes = new Map<string, FolderNode>()
  for (const path of all) nodes.set(path, { path, name: path, depth: 0, kids: [] })
  const top: FolderNode[] = []
  for (const n of nodes.values()) {
    const up = parentOf(n.path, all)
    if (up) {
      n.name = n.path.slice(up.length + 1)
      nodes.get(up)?.kids.push(n)
    } else top.push(n)
  }
  const settle = (list: FolderNode[], depth: number) => {
    list.sort((a, b) => order.compare(a.name, b.name) || (a.path < b.path ? -1 : 1))
    for (const n of list) {
      n.depth = depth
      settle(n.kids, depth + 1)
    }
  }
  settle(top, 0)
  return top
}

/** Every folder in the order of the list, the ones inside right after their own. */
export const flat = (nodes: FolderNode[]): FolderNode[] => nodes.flatMap((n) => [n, ...flat(n.kids)])

export const isInside = (path: string, folder: string): boolean => path.startsWith(`${folder}/`)

/** A folder's name after `from` became `to`: what stands inside it moves along. */
export const movedPath = (path: string, from: string, to: string): string => (path === from ? to : isInside(path, from) ? to + path.slice(from.length) : path)

/* ---------- which ones are open, kept on this device ---------- */

const KEY = 'pm.folders.open'
const read = (): ReadonlySet<string> => {
  try {
    const v: unknown = JSON.parse(platform.storage.get(KEY) ?? '[]')
    return new Set(Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [])
  } catch {
    return new Set()
  }
}
let open: ReadonlySet<string> | null = null
const heard = new Set<() => void>()
const now = (): ReadonlySet<string> => (open ??= read())
const put = (next: ReadonlySet<string>) => {
  open = next
  platform.storage.set(KEY, JSON.stringify([...next].slice(-500)))
  heard.forEach((f) => f())
}
const listen = (f: () => void) => {
  heard.add(f)
  return () => void heard.delete(f)
}
const key = (accountId: string, path: string) => `${accountId}/${path}`

/** Asks whether a folder is open; the caller is drawn again when one opens or closes. */
export function useOpenFolders(): (accountId: string, path: string) => boolean {
  const set = useSyncExternalStore(listen, now)
  return (accountId, path) => set.has(key(accountId, path))
}

export function setFolderOpen(accountId: string, path: string, on: boolean): void {
  const k = key(accountId, path)
  if (now().has(k) === on) return
  const next = new Set(now())
  if (on) next.add(k)
  else next.delete(k)
  put(next)
}

/** Renamed folders stay open or closed as they were. */
export function foldersMoved(accountId: string, moved: ReadonlyMap<string, string>): void {
  let hit = false
  const next = new Set(
    [...now()].map((k) => {
      const to = k.startsWith(`${accountId}/`) ? moved.get(k.slice(accountId.length + 1)) : undefined
      if (to === undefined) return k
      hit = true
      return key(accountId, to)
    }),
  )
  if (hit) put(next)
}
