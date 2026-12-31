import type { Colour, Message } from './types'
import { SMART } from './smart'
import type { SmartKey } from './smart'

/**
 * Filters and colours in one list (Minhaj, 2026-12-31: "We need to combine filters and colors. Need to add and delete filters and
 * colors"). The fixed filters (Unread, Follow up, …) have a small sign; a colour always means one of the person's own. One colour stands
 * for one name only, so the colour itself is its key. The list belongs to the person and is the same on every device (filterSync.ts);
 * which mail has which colour is kept in Gmail itself, as the label "Pivot Mail/<name>".
 */
export type FilterKey = SmartKey | Colour
export interface FilterItem {
  key: FilterKey
  /** Only colours have a name of their own */
  name?: string
}

/** The colours to choose from; the last two are the nearest ones Gmail allows for a label. */
export const PALETTE: { id: Colour; label: string; gmail: string; ink: '#ffffff' | '#000000' }[] = [
  { id: 'red', label: 'Red', gmail: '#fb4c2f', ink: '#ffffff' },
  { id: 'orange', label: 'Orange', gmail: '#ffad47', ink: '#000000' },
  { id: 'yellow', label: 'Yellow', gmail: '#fad165', ink: '#000000' },
  { id: 'green', label: 'Green', gmail: '#16a766', ink: '#ffffff' },
  { id: 'teal', label: 'Teal', gmail: '#2a9c68', ink: '#ffffff' },
  { id: 'blue', label: 'Blue', gmail: '#4a86e8', ink: '#ffffff' },
  { id: 'indigo', label: 'Indigo', gmail: '#653e9b', ink: '#ffffff' },
  { id: 'purple', label: 'Purple', gmail: '#a479e2', ink: '#ffffff' },
  { id: 'pink', label: 'Pink', gmail: '#f691b3', ink: '#000000' },
  { id: 'brown', label: 'Brown', gmail: '#a46a21', ink: '#ffffff' },
  { id: 'grey', label: 'Grey', gmail: '#999999', ink: '#ffffff' },
  { id: 'navy', label: 'Navy', gmail: '#1c4587', ink: '#ffffff' },
]
const COLOUR_KEYS: ReadonlySet<string> = new Set(PALETTE.map((p) => p.id))
const SMART_KEYS: ReadonlySet<string> = new Set(SMART.map((s) => s.id))
export const isColour = (k: string): k is Colour => COLOUR_KEYS.has(k)
export const NAME_MAX = 24

/** What everybody has until they change it. `names`: colours renamed before the two lists became one. */
export function firstFilters(names: Record<string, string> = {}): FilterItem[] {
  const c = (key: Colour, name: string): FilterItem => ({ key, name: tidyName(names[key] ?? '') || name })
  return cleanFilters([{ key: 'unread' }, c('blue', 'Client'), c('red', 'Urgent'), { key: 'followup' }, { key: 'important' }, { key: 'attachments' }, { key: 'today' }, c('orange', 'Action needed'), c('yellow', 'Waiting'), c('green', 'Confirmed'), c('purple', 'Internal')]) as FilterItem[]
}

export const tidyName = (s: string): string => s.replace(/\s+/g, ' ').trim().slice(0, NAME_MAX).trim()
/** Two names are the same when Gmail could not tell their labels apart. */
export const sameName = (a: string, b: string): boolean => markName(a) === markName(b)
const markName = (s: string): string => tidyName(s).replace(/\//g, '-').toLowerCase()

/** A list from the server or this device, with anything wrong or double left out. Null = not a list at all. */
export function cleanFilters(v: unknown): FilterItem[] | null {
  if (!Array.isArray(v)) return null
  const out: FilterItem[] = []
  for (const x of v as { key?: unknown; name?: unknown }[]) {
    const key = typeof x?.key === 'string' ? x.key : ''
    if (out.some((o) => o.key === key)) continue
    if (SMART_KEYS.has(key)) out.push({ key: key as SmartKey })
    else if (isColour(key)) {
      const said = tidyName(typeof x.name === 'string' ? x.name : '') || PALETTE.find((p) => p.id === key)?.label || key
      let name = said
      for (let n = 2; out.some((o) => o.name && sameName(o.name, name)); n++) name = `${said.slice(0, NAME_MAX - 3).trim()} ${n}`
      out.push({ key, name })
    }
  }
  return out
}

export const labelOf = (i: FilterItem): string => i.name ?? SMART.find((s) => s.id === i.key)?.label ?? i.key
export const coloursOf = (list: FilterItem[]): { id: Colour; label: string }[] => list.flatMap((i) => (isColour(i.key) ? [{ id: i.key, label: labelOf(i) }] : []))
export const missing = (list: FilterItem[]): SmartKey[] => SMART.map((s) => s.id).filter((id) => !list.some((i) => i.key === id))

/** Unread AND flagged, but Client OR Urgent: a mail has one colour only. */
export function filterMatches(m: Message, on: ReadonlySet<FilterKey>, now: Date): boolean {
  let colours = false
  for (const k of on) {
    if (isColour(k)) colours = true
    else if (!SMART.find((s) => s.id === k)?.test(m, now)) return false
  }
  return !colours || (m.colour !== undefined && on.has(m.colour))
}

/* ---------- the labels in Gmail ---------- */

const HOME = 'Pivot Mail/'
/** A colour's label: never shown as a folder. */
export const isMark = (label: string): boolean => label.toLowerCase().startsWith(HOME.toLowerCase())
export const markLabel = (name: string): string => HOME + tidyName(name).replace(/\//g, '-')
export const isMarkOf = (label: string, name: string): boolean => label.toLowerCase() === markLabel(name).toLowerCase()

/** The labels of a mail, told apart: folders, and colours (without "Pivot Mail/"). */
export function splitLabels(names: string[]): { labels: string[]; marks: string[] } {
  if (!names.some(isMark)) return { labels: names, marks: [] }
  return { labels: names.filter((n) => !isMark(n)), marks: names.filter(isMark).map((n) => n.slice(HOME.length)) }
}

/** Which colour a mail's labels stand for in this person's list. The first in the list wins, should there be two. */
export function markIndex(list: FilterItem[]): (marks: string[] | undefined) => Colour | undefined {
  const by = coloursOf(list).map((c) => ({ id: c.id, name: markName(c.label) }))
  return (marks) => {
    if (!marks || marks.length === 0) return undefined
    const has = marks.map(markName)
    return by.find((c) => has.includes(c.name))?.id
  }
}
/** A mail's marks once it gets this colour (or none): another person's marks in the same mailbox stay. */
export const remark = (marks: string[] | undefined, list: FilterItem[], name: string | undefined): string[] => [
  ...(marks ?? []).filter((x) => !coloursOf(list).some((c) => sameName(c.label, x))),
  ...(name ? [tidyName(name).replace(/\//g, '-')] : []),
]
