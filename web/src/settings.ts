import { createContext, useContext } from 'react'
import type { Colour } from './types'
import { COLOURS } from './data/colours'
import { TEMPLATES } from './data/templates'
import type { Template } from './data/templates'
import { DEFAULT_FONT, DEFAULT_SIZE } from './composeFont'
import type { ComposeFont } from './composeFont'

/** What the rest of the app reads: merged templates and (renamed) colour categories. */
export interface SettingsValue {
  templates: Template[]
  colours: { id: Colour; label: string }[]
  /** The font new mail is written and sent in (Settings → General) */
  font: ComposeFont
  /** Company logos as sender avatars (Settings → General) */
  logos: boolean
  /** Keep every mailbox open in the sidebar (Settings → General); off = only the one you are in */
  keepOpen: boolean
}

export const SettingsContext = createContext<SettingsValue>({ templates: TEMPLATES, colours: COLOURS, font: { family: DEFAULT_FONT, size: DEFAULT_SIZE }, logos: true, keepOpen: false })

export function useSettings(): SettingsValue {
  return useContext(SettingsContext)
}

export function mergeColours(names: Partial<Record<Colour, string>>): { id: Colour; label: string }[] {
  return COLOURS.map((c) => ({ id: c.id, label: names[c.id]?.trim() || c.label }))
}
