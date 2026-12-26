import type { AuthAccount, AuthUser } from './auth'
import { platform } from './platform'
import type { Message } from './types'

/**
 * Opening at once (Minhaj, 2026-12-26, "make it lightning fast"). Pivot Mail used to wait for our server twice (who is signed in, which
 * mailboxes) before it showed mails that were on the device all along. What the last start confirmed is now kept here, so the app opens
 * with it and asks the server meanwhile. The server still decides: a sign-in that has ended goes to the sign-in page as soon as it says so,
 * a different person wipes everything first (App.tsx, start), and after two weeks without the server's word nothing is shown before it.
 */
const KEY = 'pm.me'
const TRUST_MS = 14 * 86_400_000

export interface Kept {
  user: AuthUser
  accounts: AuthAccount[]
}

export function keptHere(): Kept | null {
  if (typeof location !== 'undefined' && location.hash === '#demo') return null
  try {
    const v = JSON.parse(platform.storage.get(KEY) ?? 'null') as (Kept & { at: number }) | null
    if (!v || typeof v.at !== 'number' || Date.now() - v.at > TRUST_MS || v.at > Date.now() + 86_400_000) return null
    if (typeof v.user?.email !== 'string' || v.user.email.toLowerCase() !== platform.storage.get('pm.lastuser')) return null
    if (!Array.isArray(v.accounts) || v.accounts.length === 0 || !v.accounts.every((a) => typeof a?.id === 'string' && typeof a.email === 'string')) return null
    return { user: v.user, accounts: v.accounts }
  } catch {
    return null
  }
}

/** Only after the server has confirmed both. */
export function keepHere(user: AuthUser, accounts: AuthAccount[]): void {
  if (accounts.length === 0) return forgetHere()
  platform.storage.set(KEY, JSON.stringify({ user, accounts, at: Date.now() }))
}

export const forgetHere = (): void => platform.storage.remove(KEY)

/* ---------- the first screenful ---------- */

/**
 * The newest inbox mails of a mailbox as list lines, in one small record: read in a moment, while the full copy of the mailbox (thousands
 * of mails with their text) is still being read. It lies beside the mail (platform.cache) and is wiped with it.
 */
const LINES = 60
const line = (m: Message): Message => ({ ...m, body: m.body.slice(0, 400), html: undefined, inline: undefined, calendar: undefined, attachments: [], hasAttachments: m.hasAttachments ?? m.attachments.length > 0, loaded: false })

export async function firstLines(accountId: string): Promise<Message[]> {
  try {
    const v: unknown = JSON.parse((await platform.cache.getMeta(`front:${accountId}`)) ?? '[]')
    return Array.isArray(v) ? (v as Message[]).filter((m) => m && typeof m.id === 'string' && m.accountId === accountId && typeof m.date === 'string' && typeof m.body === 'string') : []
  } catch {
    return []
  }
}

const saved = new Map<string, string>()
export function keepFirstLines(accounts: { id: string }[], messages: Message[]): void {
  const by = new Map<string, Message[]>(accounts.map((a) => [a.id, []]))
  for (const m of messages) if (m.folder === 'inbox') by.get(m.accountId)?.push(m)
  for (const [id, list] of by) {
    const text = JSON.stringify(list.sort((a, b) => (a.date < b.date ? 1 : -1)).slice(0, LINES).map(line))
    if (saved.get(id) === text) continue
    saved.set(id, text)
    void platform.cache.setMeta(`front:${id}`, text)
  }
}
