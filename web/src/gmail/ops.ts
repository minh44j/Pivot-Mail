import type { FolderId, Message } from '../types'
import { modifyMessages, modifyThread, pool, trashMessage, trashThread, untrashMessage, untrashThread } from './client'

/** Moves a whole conversation between Gmail's views, the way Gmail's own buttons do. */
export async function moveThread(accountId: string, threadId: string, from: FolderId, to: FolderId): Promise<void> {
  if (from === to) return
  if (from === 'deleted') await untrashThread(accountId, threadId)
  if (to === 'deleted') {
    await trashThread(accountId, threadId)
    return
  }
  // Junk Email is Gmail's Spam label.
  if (to === 'junk') await modifyThread(accountId, threadId, ['SPAM'], ['INBOX'])
  else if (to === 'inbox') await modifyThread(accountId, threadId, ['INBOX'], from === 'junk' ? ['SPAM'] : [])
  else if (to === 'archive') await modifyThread(accountId, threadId, [], from === 'junk' ? ['INBOX', 'SPAM'] : ['INBOX'])
}

export interface ThreadRef {
  accountId: string
  threadId: string
  /** Where the conversation is now: the Inbox if any of its mail is there, otherwise its newest message's folder */
  folder: FolderId
  /** Gmail ids of its messages that are loaded here */
  gids: string[]
  newestGid: string
}

export const gid = (m: Message): string => m.id.slice(m.accountId.length + 1)

/** Groups messages into conversations with what the actions need to know. */
export function threadsOf(msgs: Message[]): ThreadRef[] {
  const by = new Map<string, Message[]>()
  for (const m of msgs) {
    const k = `${m.accountId}/${m.threadId}`
    by.set(k, [...(by.get(k) ?? []), m])
  }
  return [...by.values()].map((g) => {
    const sorted = [...g].sort((a, b) => a.date.localeCompare(b.date))
    const last = sorted[sorted.length - 1] as Message
    const folder = g.some((m) => m.folder === 'inbox') ? 'inbox' : last.folder
    // "Unread" and the flag go on the newest mail of the folder the list shows, not on my own sent reply at the end of the conversation
    // (which no list row stands for: marking it did nothing visible).
    const newest = [...sorted].reverse().find((m) => m.folder === folder) ?? last
    return {
      accountId: newest.accountId,
      threadId: newest.threadId,
      folder,
      gids: g.map(gid),
      newestGid: gid(newest),
    }
  })
}

export const forThreads = <T>(ts: ThreadRef[], fn: (t: ThreadRef) => Promise<T>): Promise<T[]> => pool(ts, 4, fn)

/** The same for single mails: the rest of their conversations stays where it is. */
async function moveMails(accountId: string, ids: string[], from: FolderId, to: FolderId): Promise<void> {
  if (from === to || ids.length === 0) return
  if (from === 'deleted') await pool(ids, 4, (id) => untrashMessage(accountId, id))
  if (to === 'deleted') await pool(ids, 4, (id) => trashMessage(accountId, id))
  else if (to === 'junk') await modifyMessages(accountId, ids, ['SPAM'], ['INBOX'])
  else if (to === 'inbox') await modifyMessages(accountId, ids, ['INBOX'], from === 'junk' ? ['SPAM'] : [])
  else if (to === 'archive') await modifyMessages(accountId, ids, [], from === 'junk' ? ['INBOX', 'SPAM'] : ['INBOX'])
}

/** What a row of the list stands for: conversations as one row move `whole`, single mails alone, as in Gmail (one deleted mail took its whole conversation along, 2026-12-28). */
export async function moveRows(refs: ThreadRef[], whole: boolean, from: (t: ThreadRef) => FolderId, to: (t: ThreadRef) => FolderId): Promise<void> {
  if (whole) return void (await forThreads(refs, (t) => moveThread(t.accountId, t.threadId, from(t), to(t))))
  const by = new Map<string, { t: ThreadRef; ids: string[] }>()
  for (const t of refs) {
    const k = `${t.accountId}/${from(t)}/${to(t)}`
    const g = by.get(k) ?? { t, ids: [] }
    g.ids.push(...t.gids)
    by.set(k, g)
  }
  await Promise.all([...by.values()].map(({ t, ids }) => moveMails(t.accountId, ids, from(t), to(t))))
}

/** Where a mail is, as a Gmail label that is taken off when it moves. Sent mail, drafts and the archive are not places it can leave. */
const PLACE: Partial<Record<FolderId, string>> = { inbox: 'INBOX', junk: 'SPAM', deleted: 'TRASH' }

export interface Filing {
  /** Gmail labels to take off; none when the mail is only added to the folder (a sent mail stays in Sent) */
  off: string[]
  /** For undo: which mails had each of those labels */
  had: [string, string[]][]
  /** The mails that were not in the folder before */
  fresh: string[]
}

/**
 * Mail of one mailbox put into a folder, as Gmail does it when it is dragged there (Minhaj, 2026-12-28): it gets the folder's label and
 * leaves the place it was in, the Inbox or the folder being looked at.
 */
export function filingOf(msgs: Message[], to: string, from: { id: string; name: string } | null): Filing {
  const had = new Map<string, string[]>()
  const note = (label: string, m: Message) => had.set(label, [...(had.get(label) ?? []), gid(m)])
  for (const m of msgs) {
    const place = PLACE[m.folder]
    if (place) note(place, m)
    if (from && from.name !== to && m.labels.includes(from.name)) note(from.id, m)
  }
  return { off: [...had.keys()], had: [...had], fresh: msgs.filter((m) => !m.labels.includes(to)).map(gid) }
}

/** The same mail on screen afterwards. `mine`: the mailbox's own address (its sent mail goes back to Sent, not to the archive). */
export function filed(m: Message, to: string, from: string | null, mine: string): Partial<Message> {
  const labels = m.labels.filter((l) => l !== from || from === to)
  return { labels: labels.includes(to) ? labels : [...labels, to], ...(PLACE[m.folder] ? { folder: m.from.email.toLowerCase() === mine.toLowerCase() ? 'sent' as const : 'archive' as const } : {}) }
}

export const labelsOn = async (accountId: string, ids: string[], add: string[], remove: string[]): Promise<void> => (ids.length ? modifyMessages(accountId, ids, add, remove) : undefined)
