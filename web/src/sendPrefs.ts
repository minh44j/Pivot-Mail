/**
 * Sending choices kept on this device (Minhaj 2026-12-08, Outlook parity): Undo send (off by default — his ruling of
 * 2026-11-22 was "no undo wait"), and the follow-up reminders set on sent mail ("remind me if no reply in N days").
 */

const UNDO_KEY = 'pm.undosend'
export const UNDO_CHOICES = [0, 5, 10, 20, 30]

export function undoSeconds(): number {
  try {
    const n = Number(localStorage.getItem(UNDO_KEY) ?? '0')
    return UNDO_CHOICES.includes(n) ? n : 0
  } catch {
    return 0
  }
}
export function setUndoSeconds(n: number): void {
  try {
    localStorage.setItem(UNDO_KEY, String(UNDO_CHOICES.includes(n) ? n : 0))
  } catch {
    /* storage blocked */
  }
}

export interface FollowUp {
  accountId: string
  threadId: string
  subject: string
  to: string
  sentAt: number
  dueAt: number
}
const FU_KEY = 'pm.followups'
export function followUps(): FollowUp[] {
  try {
    const v = JSON.parse(localStorage.getItem(FU_KEY) ?? '[]') as unknown
    return Array.isArray(v) ? v.filter((x): x is FollowUp => !!x && typeof x.threadId === 'string' && typeof x.dueAt === 'number') : []
  } catch {
    return []
  }
}
export function setFollowUps(list: FollowUp[]): void {
  try {
    localStorage.setItem(FU_KEY, JSON.stringify(list.slice(-200)))
  } catch {
    /* storage blocked */
  }
}

/** Our own company domains: mail to anyone else is "outside Pivot" (Outlook's external-recipient tip). */
export const OWN_DOMAINS = ['pivotscl.com', 'pivottmc.com']

/** The addresses outside the company among the recipients. */
export function outsiders(addresses: string[], extraOwn: string[] = []): string[] {
  const own = new Set([...OWN_DOMAINS, ...extraOwn].map((d) => d.toLowerCase()))
  return addresses.filter((a) => {
    const d = a.split('@')[1]?.toLowerCase().trim()
    return !!d && !own.has(d)
  })
}
