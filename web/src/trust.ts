import { useSyncExternalStore } from 'react'
import type { Message } from './types'
import { OWN_DOMAINS } from './sendPrefs'

/**
 * Who the person trusts (Minhaj 2026-12-08, Outlook parity), kept on this device:
 * - safe senders: pictures always shown (an address, or a whole domain written "@domain.com")
 * - blocked senders: their mail goes straight to Junk Email
 * - known senders: people this person has written to (worked out from Sent), also trusted for pictures
 * Pictures from anyone else wait for "Show pictures" (remote pictures tell the sender the mail was opened, and when).
 */
const SAFE_KEY = 'pm.safesenders'
const BLOCK_KEY = 'pm.blocked'
const PICS_KEY = 'pm.pictures'

const readList = (k: string): string[] => {
  try {
    const v = JSON.parse(localStorage.getItem(k) ?? '[]') as unknown
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []
  } catch {
    return []
  }
}
const writeList = (k: string, v: string[]) => {
  try {
    localStorage.setItem(k, JSON.stringify(v))
  } catch {
    /* storage blocked */
  }
}

let version = 0
let safe = readList(SAFE_KEY)
let blocked = readList(BLOCK_KEY)
let known = new Set<string>()
const shownOnce = new Set<string>()
const subs = new Set<() => void>()
const bump = () => {
  version++
  for (const f of subs) f()
}
const subscribe = (f: () => void) => {
  subs.add(f)
  return () => subs.delete(f)
}
/** Re-renders when any trust list changes. */
export const useTrust = (): number => useSyncExternalStore(subscribe, () => version)

const norm = (e: string) => e.trim().toLowerCase()
const domainOf = (e: string) => norm(e).split('@')[1] ?? ''
const inList = (list: string[], email: string) => {
  const e = norm(email)
  const d = domainOf(e)
  return list.some((x) => x === e || (x.startsWith('@') && x.slice(1) === d))
}

export const isOwnDomain = (email: string): boolean => OWN_DOMAINS.includes(domainOf(email))
export const isSafeSender = (email: string): boolean => inList(safe, email)
export const isBlockedSender = (email: string): boolean => !!email && inList(blocked, email)
export const safeSenders = (): string[] => [...safe]
export const blockedSenders = (): string[] => [...blocked]

export function addSafe(entry: string): void {
  const e = norm(entry)
  if (!e || safe.includes(e)) return
  safe = [...safe, e]
  blocked = blocked.filter((x) => x !== e)
  writeList(SAFE_KEY, safe)
  writeList(BLOCK_KEY, blocked)
  bump()
}
export function removeSafe(entry: string): void {
  safe = safe.filter((x) => x !== norm(entry))
  writeList(SAFE_KEY, safe)
  bump()
}
export function addBlocked(entry: string): void {
  const e = norm(entry)
  if (!e || blocked.includes(e)) return
  blocked = [...blocked, e]
  safe = safe.filter((x) => x !== e)
  writeList(BLOCK_KEY, blocked)
  writeList(SAFE_KEY, safe)
  bump()
}
export function removeBlocked(entry: string): void {
  blocked = blocked.filter((x) => x !== norm(entry))
  writeList(BLOCK_KEY, blocked)
  bump()
}

/** The people this person has written to, from their Sent mail. */
export function setKnownFrom(messages: Message[]): void {
  const next = new Set<string>()
  for (const m of messages) if (m.folder === 'sent') for (const p of [...m.to, ...(m.cc ?? [])]) if (p.email) next.add(norm(p.email))
  if (next.size === known.size && [...next].every((x) => known.has(x))) return
  known = next
  bump()
}

export type PicturePref = 'ask' | 'always'
// Pictures load straight away by default (Minhaj 2026-12-08: "inline images should always download, no separate button").
// "Ask for new senders" stays a choice in Settings. Junk Email never loads them.
export const picturePref = (): PicturePref => (localStorage.getItem(PICS_KEY) === 'ask' ? 'ask' : 'always')
export function setPicturePref(p: PicturePref): void {
  try {
    localStorage.setItem(PICS_KEY, p)
  } catch {
    /* storage blocked */
  }
  bump()
}

/** "Show pictures" pressed for this one mail (until the app is closed). */
export function showPicturesOnce(id: string): void {
  shownOnce.add(id)
  bump()
}

/** May this mail's pictures from the internet load? Never in Junk Email unless asked for this mail. */
export function picturesAllowed(m: Message): boolean {
  if (shownOnce.has(m.id)) return true
  if (m.folder === 'junk') return false
  if (picturePref() === 'always') return true
  const e = m.from.email
  return !e || isOwnDomain(e) || isSafeSender(e) || known.has(norm(e))
}

/**
 * A name that claims to be Pivot (or one of our own addresses) on mail from outside: the trick used to fake a colleague or the
 * company. Shown as a stronger warning than the plain "outside" note.
 */
export function looksLikeUs(m: Message): boolean {
  if (!m.from.email || isOwnDomain(m.from.email)) return false
  const name = (m.from.name ?? '').toLowerCase()
  return /\bpivot\b/.test(name) || OWN_DOMAINS.some((d) => name.includes(d))
}
