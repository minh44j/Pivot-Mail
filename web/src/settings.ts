import { createContext, useContext } from 'react'
import type { Colour } from './types'
import { coloursOf, firstFilters } from './filters'
import { DEFAULT_FONT, DEFAULT_SIZE } from './composeFont'
import type { ComposeFont } from './composeFont'

/** What the rest of the app reads: the person's own colours, in the order of their list. */
export interface SettingsValue {
  colours: { id: Colour; label: string }[]
  /** The font new mail is written and sent in (Settings → General) */
  font: ComposeFont
  /** Company logos as sender avatars (Settings → General) */
  logos: boolean
  /** Keep every mailbox open in the sidebar (Settings → General); off = only the one you are in */
}

export const SettingsContext = createContext<SettingsValue>({ colours: coloursOf(firstFilters()), font: { family: DEFAULT_FONT, size: DEFAULT_SIZE }, logos: true })

export function useSettings(): SettingsValue {
  return useContext(SettingsContext)
}
