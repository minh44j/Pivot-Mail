import type { Colour, Message } from './types'

/**
 * Things Gmail has no place for, kept on this device for real mailboxes (Minhaj 2026-12-08, Outlook parity): colour
 * category, follow-up date, pinned, snoozed until (the mail itself is archived in Gmail meanwhile), and conversations to
 * ignore (new mail in them goes straight to Deleted Items).
 */
export interface LocalMeta {
  colour?: Colour
  dueAt?: string
  pinned?: boolean
  snoozedUntil?: string
  /** the Gmail conversation, so snoozed mail can be put back even when it is not loaded */
  thread?: string
}
export type MetaMap = Record<string, LocalMeta>

const META_KEY = 'pm.localmeta'
const IGNORE_KEY = 'pm.ignored'

const read = <T,>(k: string, fallback: T): T => {
  try {
    const v = JSON.parse(localStorage.getItem(k) ?? 'null') as unknown
    return v && typeof v === 'object' && !Array.isArray(v) ? (v as T) : fallback
  } catch {
    return fallback
  }
}
const write = (k: string, v: unknown) => {
  try {
    localStorage.setItem(k, JSON.stringify(v))
  } catch {
    /* storage full or blocked */
  }
}

export const loadMeta = (): MetaMap => read<MetaMap>(META_KEY, {})
export const saveMeta = (m: MetaMap): void => write(META_KEY, m)
/** accountId/threadId -> when it was ignored (ms) */
export const loadIgnored = (): Record<string, number> => read<Record<string, number>>(IGNORE_KEY, {})
export const saveIgnored = (m: Record<string, number>): void => write(IGNORE_KEY, m)

/** Change one message's entry; an empty entry is removed. */
export function setMeta(map: MetaMap, ids: string[], change: Partial<LocalMeta>): MetaMap {
  const next = { ...map }
  for (const id of ids) {
    const e: LocalMeta = { ...next[id], ...change }
    for (const k of Object.keys(e) as (keyof LocalMeta)[]) if (e[k] === undefined || e[k] === false) delete e[k]
    if (!e.snoozedUntil) delete e.thread
    if (Object.keys(e).length === 0) delete next[id]
    else next[id] = e
  }
  return next
}

/** The message with its local entry laid over it (null when nothing changes). */
/** `colour`: worked out by the caller (from the mail's marks in Gmail, else the entry of before 31 December 2026). */
export function withMeta(m: Message, e: LocalMeta | undefined, colour: Colour | undefined = e?.colour): Message | null {
  const dueAt = e?.dueAt
  const pinned = e?.pinned || undefined
  const snoozed = e?.snoozedUntil
  const folder = snoozed ? 'snoozed' : m.folder === 'snoozed' ? 'archive' : m.folder
  if (m.colour === colour && m.dueAt === dueAt && m.pinned === pinned && m.snoozedUntil === snoozed && m.folder === folder && (!dueAt || m.flagged)) return null
  return { ...m, colour, dueAt, pinned, snoozedUntil: snoozed, folder, flagged: dueAt ? true : m.flagged }
}
