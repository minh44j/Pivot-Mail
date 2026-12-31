import type { Message } from './types'
import { dayStarts } from './util'

/**
 * The fixed filters of the list above the mails (filters.ts).
 * They are views over the current folder, not folders: nothing is moved or labelled.
 */
export type SmartKey = 'unread' | 'important' | 'followup' | 'attachments' | 'today'

export interface SmartDef {
  id: SmartKey
  label: string
  test: (m: Message, now: Date) => boolean
}

const sameDay = (iso: string, now: Date): boolean => {
  const from = dayStarts(now)[0]
  const t = Date.parse(iso)
  return t >= from && t < from + 86_400_000
}

export const SMART: SmartDef[] = [
  { id: 'unread', label: 'Unread', test: (m) => m.unread },
  { id: 'important', label: 'Important', test: (m) => Boolean(m.senderHigh) },
  { id: 'followup', label: 'Follow up', test: (m) => m.flagged },
  { id: 'attachments', label: 'Attachments', test: (m) => m.attachments.length > 0 || m.hasAttachments === true },
  { id: 'today', label: 'Today', test: (m, now) => sameDay(m.date, now) },
]
