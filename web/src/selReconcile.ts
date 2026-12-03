import type { FolderSel } from './components/FolderPane'

/**
 * What the person is looking at, after the list of mailboxes has loaded (or reloaded).
 * Before it loads the screen points at a stand-in mailbox ("me"), and a person can already click "All inboxes" then. Once the real
 * list arrives, a view of a mailbox that does not exist is moved to the first real mailbox, but "All inboxes / All sent / All drafts"
 * stay exactly as picked: they cover every mailbox, so there is nothing to move (Minhaj 2026-12-03: "when I click All inboxes, later
 * it automatically goes into the pivotscl mailbox").
 */
export function reconcileSel(s: FolderSel, list: readonly { id: string }[]): FolderSel {
  if (list.some((a) => a.id === s.accountId)) return s
  const first = list[0]
  if (!first) return s
  if (s.kind === 'all') return { ...s, accountId: first.id }
  return { accountId: first.id, kind: 'folder', id: 'inbox' }
}
