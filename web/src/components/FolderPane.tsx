import { useEffect, useMemo, useState } from 'react'
import type { ReactElement, ReactNode } from 'react'
import { createPortal } from 'react-dom'
import type { Account, FolderId, Message } from '../types'
import { ContextMenu } from './ContextMenu'
import { accountStyle } from '../accountColour'
import { Arc } from '../phone/Arc'
import { fromStart } from '../phone/PhoneStart'
import { initials } from '../util'
import { Icon } from './Icon'
import type { IconName, Tone } from './Icon'

export type FolderSel = { accountId: string; kind: 'folder'; id: FolderId } | { accountId: string; kind: 'label'; id: string } | { accountId: string; kind: 'case'; id: string } | { accountId: string; kind: 'all'; id: AllFolder }
/** The folders that can be shown for all mailboxes at once. */
export type AllFolder = 'inbox' | 'sent' | 'drafts'
const ALL_VIEWS: { id: AllFolder; label: string; icon: IconName; tone: Tone }[] = [
  { id: 'inbox', label: 'All inboxes', icon: 'inbox', tone: 'blue' },
  { id: 'sent', label: 'All sent', icon: 'send', tone: 'green' },
  { id: 'drafts', label: 'All drafts', icon: 'draft', tone: 'gray' },
]

const FOLDERS: { id: FolderId; label: string; icon: IconName; tone: Tone }[] = [
  { id: 'inbox', label: 'Inbox', icon: 'inbox', tone: 'blue' },
  { id: 'archive', label: 'Archive', icon: 'archive', tone: 'purple' },
  { id: 'drafts', label: 'Drafts', icon: 'draft', tone: 'gray' },
  { id: 'sent', label: 'Sent', icon: 'send', tone: 'green' },
  { id: 'deleted', label: 'Deleted Items', icon: 'trash', tone: 'red' },
  { id: 'junk', label: 'Junk Email', icon: 'junk', tone: 'orange' },
  { id: 'snoozed', label: 'Snoozed', icon: 'clock', tone: 'orange' },
  { id: 'scheduled', label: 'Scheduled', icon: 'clock', tone: 'blue' },
]

/** A folder's icon: just the coloured glyph, no box. */
function FolderIcon({ name, tone }: { name: IconName; tone: Tone }) {
  return <Icon name={name} size={15} tone={tone} />
}

interface Props {
  /** The name and New mail, above the folders (computer) */
  head?: ReactNode
  accounts: Account[]
  onAddAccount: () => void
  /** hides the preview note when real mailboxes are in use */
  sample?: boolean
  /** Real mailboxes: the Inbox unread counts as Gmail reports them (not only the loaded mail) */
  unreadOverride?: Record<string, number>
  onReconnect: (id: string) => void
  onRemoveAccount: (id: string) => void
  /** Drag a mailbox to another place in the list (null: to the end). */
  onMoveAccount: (id: string, before: string | null) => void
  messages: Message[]
  selection: FolderSel
  folders: Record<string, string[]>
  onFolderAction: (accountId: string, action: 'new' | 'rename' | 'delete', name?: string) => void
  onReorder: (accountId: string, name: string, before: string | null) => void
  onSelect: (s: FolderSel) => void
  onDropMessage: (messageIds: string[], target: FolderSel) => void
  /** Phone: only the mailbox being read is unfolded at the start */
  folded?: boolean
}

/** All mailboxes stay visible and expandable, Outlook-style: compact rows, counts on the right. */
// The per-mailbox Cases section was removed (Minhaj 2026-11-22): cases open from Ref No. and the folder jump (G).
export function FolderPane({ head, accounts, sample = true, unreadOverride, onAddAccount, onReconnect, onRemoveAccount, onMoveAccount, messages, selection, folders, onFolderAction, onReorder, onSelect, onDropMessage, folded }: Props) {
  const [begun] = useState(fromStart) // the opening screen drew this card already: only the names come in

  const [accMenu, setAccMenu] = useState<{ x: number; y: number; id: string } | null>(null)
  const [menu, setMenu] = useState<{ x: number; y: number; accountId: string; name: string } | null>(null)
  const [drag, setDrag] = useState<{ accountId: string; name: string } | null>(null)
  const [slot, setSlot] = useState<string | null>(null)
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>(() => (folded && accounts.length > 1 ? Object.fromEntries(accounts.map((a) => [a.id, selection.kind === 'all' || a.id !== selection.accountId])) : {}))
  const [over, setOver] = useState<string | null>(null)
  /** The folder that has just been given mail: it pulses once (the mail itself slides out of the list). */
  const [got, setGot] = useState<string | null>(null)
  // A cancelled drag (Esc) leaves no folder lit.
  const overNow = over !== null
  useEffect(() => {
    if (!overNow) return
    const clear = () => setOver(null)
    document.addEventListener('dragend', clear, true)
    document.addEventListener('keydown', clear, true)
    return () => {
      document.removeEventListener('dragend', clear, true)
      document.removeEventListener('keydown', clear, true)
    }
  }, [overNow])
  // Mailboxes in the person's own order: drag one by its name (Minhaj 2026-11-22). `accSlot` is the mailbox it would land before.
  const [accDrag, setAccDrag] = useState<string | null>(null)
  const [accSlot, setAccSlot] = useState<string | null>(null)
  const ACC = 'application/x-pivot-account'
  const accDrop = (before: string | null) => ({
    onDragOver: (e: React.DragEvent) => {
      if (accDrag && e.dataTransfer.types.includes(ACC)) {
        e.preventDefault()
        e.dataTransfer.dropEffect = 'move'
        setAccSlot(before ?? '\u0000end')
      }
    },
    onDrop: (e: React.DragEvent) => {
      if (accDrag && e.dataTransfer.types.includes(ACC)) {
        e.preventDefault()
        if (accDrag !== before) onMoveAccount(accDrag, before)
        setAccDrag(null)
        setAccSlot(null)
      }
    },
  })

  const dropProps = (key: string, target: FolderSel) => ({
    onDragOver: (e: React.DragEvent) => {
      if (e.dataTransfer.types.includes('application/x-pivot-msg')) {
        e.preventDefault()
        e.dataTransfer.dropEffect = 'move'
        setOver(key)
      }
    },
    onDragLeave: () => setOver((o) => (o === key ? null : o)),
    onDrop: (e: React.DragEvent) => {
      e.preventDefault()
      setOver(null)
      const ids = e.dataTransfer.getData('application/x-pivot-msg').split(',').filter(Boolean)
      if (ids.length > 0) {
        onDropMessage(ids, target)
        setGot(key)
        window.setTimeout(() => setGot((g) => (g === key ? null : g)), 700)
      }
    },
  })

  // Counted in one go when the mail changes: this pane is drawn with every change of the screen, over thousands of mails.
  const tally = useMemo(() => {
    const n = new Map<string, number>()
    const add = (k: string) => n.set(k, (n.get(k) ?? 0) + 1)
    for (const m of messages) {
      add(`${m.accountId}/${m.folder}`)
      if (!m.unread) continue
      add(`${m.accountId}/${m.folder}/unread`)
      if (m.folder === 'inbox') for (const l of m.labels) add(`${m.accountId}/label/${l}`)
    }
    return n
  }, [messages])
  const holds = (accountId: string, folder: FolderId): number => tally.get(`${accountId}/${folder}`) ?? 0
  const unread = (accountId: string, folder: FolderId): number => (folder === 'inbox' ? unreadOverride?.[accountId] : undefined) ?? tally.get(`${accountId}/${folder}/unread`) ?? 0
  const allUnread = accounts.reduce((s, x) => s + (unreadOverride ? (unreadOverride[x.id] ?? 0) : unread(x.id, 'inbox')), 0)
  const unreadLabel = (accountId: string, label: string): number => tally.get(`${accountId}/label/${label}`) ?? 0
  const drafts = (accountId: string): number => holds(accountId, 'drafts')

  const isActive = (accountId: string, kind: 'folder' | 'label', id: string): boolean => selection.accountId === accountId && selection.kind === kind && selection.id === id

  const addAccount = (
    <button type="button" className="folder add add-account" onClick={onAddAccount}>
      <FolderIcon name="plus" tone="green" />
      <span className="grow">Add account</span>
    </button>
  )

  /** On a computer a menu stands on the page itself: the folders' own light letters must not reach it. */
  const overPage = (menu: ReactElement) => (folded ? menu : createPortal(menu, document.body))

  return (
    <nav data-steady={begun || undefined} className="folders" aria-label="Mail folders">
      {head}
      {folded && (
        <>
          <Arc />
          <header className="ph-mbtop">
            <h2>Mailboxes</h2>
            <p>{allUnread > 0 ? `${allUnread} unread` : 'All read'}{accounts.length > 1 ? ` in ${accounts.length} mailboxes` : ''}</p>
            {accounts.length > 1 && (
              <div className="ph-tiles">
                {ALL_VIEWS.map((v) => {
                  const count = v.id === 'inbox' ? allUnread : v.id === 'drafts' ? accounts.reduce((n, x) => n + drafts(x.id), 0) : 0
                  return (
                    <button key={v.id} type="button" aria-current={selection.kind === 'all' && selection.id === v.id} onClick={() => onSelect({ accountId: selection.accountId, kind: 'all', id: v.id })}>
                      <span>
                        <Icon name={v.icon} size={21} />
                        {count > 0 && <b>{count}</b>}
                      </span>
                      {v.label}
                    </button>
                  )
                })}
              </div>
            )}
          </header>
        </>
      )}
      <div className="folders-scroll">
      {!folded && accounts.length > 1 && <div className="side-cap">All mailboxes</div>}
      {!folded && accounts.length > 1 &&
        ALL_VIEWS.map((v) => {
          const on = selection.kind === 'all' && selection.id === v.id
          const count = v.id === 'inbox' ? allUnread : v.id === 'drafts' ? accounts.reduce((n, x) => n + drafts(x.id), 0) : 0
          return (
            <button key={v.id} type="button" className={`folder all-inboxes${on ? ' active' : ''}`} aria-current={on} onClick={() => onSelect({ accountId: selection.accountId, kind: 'all', id: v.id })}>
              <FolderIcon name={v.icon} tone={v.tone} />
              <span className="grow">{v.label}</span>
              {count > 0 && <span className="count">{count}</span>}
            </button>
          )
        })}
      {!folded && accounts.length > 1 && <div className="side-cap">Mailboxes</div>}
      {accounts.map((a, i) => {
        const open = !collapsed[a.id]
        const inboxUnread = unread(a.id, 'inbox')
        return (
          <section key={a.id} className={`mailbox${open ? ' unfolded' : ''}${accDrag === a.id ? ' dragging' : ''}${accSlot === a.id && accDrag !== a.id ? ' acc-slot' : ''}`} style={accountStyle(i)} aria-label={a.name} {...accDrop(a.id)}>
            <div
              className="mailbox-row"
              draggable={accounts.length > 1}
              onDragStart={(e) => {
                e.dataTransfer.setData(ACC, a.id)
                e.dataTransfer.effectAllowed = 'move'
                setAccDrag(a.id)
              }}
              onDragEnd={() => {
                setAccDrag(null)
                setAccSlot(null)
              }}
            >
            <button
              type="button"
              className="mailbox-head"
              title={a.shared ? `${a.email} (shared mailbox)` : a.email}
              aria-expanded={open}
              onClick={() => setCollapsed((c) => ({ ...c, [a.id]: open }))}
            >
              {folded ? <i className="ph-mbava" aria-hidden="true">{initials(a.name)}</i> : <i className="acc-dot" aria-hidden="true" />}
              <span className={`chev${open ? ' open' : ''}`}>
                <Icon name="chevron" size={12} />
              </span>
              <span className="grow">
                <strong>{a.name}</strong>
                <small>{a.status === 'needs_reconnect' ? <span className="reconnect">Reconnect needed · {a.email}</span> : a.email}</small>
              </span>
              {!open && inboxUnread > 0 && <span className="count">{inboxUnread}</span>}
            </button>
            <button type="button" className="folder-more acc-more" aria-label={`Account options: ${a.name}`} aria-haspopup="menu" onClick={(e) => {
              const r = e.currentTarget.getBoundingClientRect()
              setAccMenu({ x: r.left, y: r.bottom + 2, id: a.id })
            }}>
              <Icon name="more" size={14} />
            </button>
            </div>
            {/* The list stays in place and folds shut (the grid row shrinks to nothing) instead of vanishing. */}
            <div className={`fold-collapse${open ? ' open' : ''}`} aria-hidden={!open || undefined} inert={!open || undefined}>
              <ul className="folder-list">
                {FOLDERS.filter((f) => (f.id !== 'snoozed' && f.id !== 'scheduled') || holds(a.id, f.id) > 0 || isActive(a.id, 'folder', f.id)).map((f) => {
                  const count = f.id === 'drafts' ? drafts(a.id) : f.id === 'inbox' ? unread(a.id, 'inbox') : f.id === 'snoozed' || f.id === 'scheduled' ? holds(a.id, f.id) : 0
                  const on = isActive(a.id, 'folder', f.id)
                  return (
                    <li key={f.id}>
                      <button type="button" className={`folder${on ? ' active' : ''}${over === `${a.id}/${f.id}` ? ' drop' : ''}${got === `${a.id}/${f.id}` ? ' received' : ''}`} aria-current={on} onClick={() => onSelect({ accountId: a.id, kind: 'folder', id: f.id })} {...dropProps(`${a.id}/${f.id}`, { accountId: a.id, kind: 'folder', id: f.id })}>
                        <FolderIcon name={f.icon} tone={f.tone} />
                        <span className="grow">{f.label}</span>
                        {count > 0 && <span className="count">{count}</span>}
                      </button>
                    </li>
                  )
                })}
                {(folders[a.id] ?? []).map((l) => {
                  const count = unreadLabel(a.id, l)
                  const on = isActive(a.id, 'label', l)
                  const mine = drag?.accountId === a.id
                  return (
                    <li
                      key={l}
                      className={`custom${mine && slot === l ? ' slot' : ''}${drag?.name === l && mine ? ' dragging' : ''}`}
                      draggable
                      onDragStart={(e) => {
                        e.dataTransfer.setData('application/x-pivot-folder', l)
                        e.dataTransfer.effectAllowed = 'move'
                        setDrag({ accountId: a.id, name: l })
                      }}
                      onDragEnd={() => {
                        setDrag(null)
                        setSlot(null)
                      }}
                      onDragOver={(e) => {
                        if (mine && e.dataTransfer.types.includes('application/x-pivot-folder')) {
                          e.preventDefault()
                          setSlot(l)
                        }
                      }}
                      onDrop={(e) => {
                        if (mine && drag && e.dataTransfer.types.includes('application/x-pivot-folder')) {
                          e.preventDefault()
                          onReorder(a.id, drag.name, l)
                          setDrag(null)
                          setSlot(null)
                        }
                      }}
                      onContextMenu={(e) => {
                        e.preventDefault()
                        setMenu({ x: e.clientX, y: e.clientY, accountId: a.id, name: l })
                      }}
                    >
                      <button type="button" className={`folder${on ? ' active' : ''}${over === `${a.id}/label:${l}` ? ' drop' : ''}${got === `${a.id}/label:${l}` ? ' received' : ''}`} aria-current={on} onClick={() => onSelect({ accountId: a.id, kind: 'label', id: l })} {...dropProps(`${a.id}/label:${l}`, { accountId: a.id, kind: 'label', id: l })}>
                        <FolderIcon name="folder" tone="orange" />
                        <span className="grow">{l}</span>
                        {count > 0 && <span className="count">{count}</span>}
                      </button>
                      <button type="button" className="folder-more" aria-label={`Folder options: ${l}`} aria-haspopup="menu" onClick={(e) => {
                        const r = e.currentTarget.getBoundingClientRect()
                        setMenu({ x: r.left, y: r.bottom + 2, accountId: a.id, name: l })
                      }}>
                        <Icon name="more" size={14} />
                      </button>
                    </li>
                  )
                })}
                {drag?.accountId === a.id && (
                  <li
                    className={`slot-end${slot === '\u0000end' ? ' slot' : ''}`}
                    onDragOver={(e) => {
                      if (e.dataTransfer.types.includes('application/x-pivot-folder')) {
                        e.preventDefault()
                        setSlot('\u0000end')
                      }
                    }}
                    onDrop={(e) => {
                      e.preventDefault()
                      onReorder(a.id, drag.name, null)
                      setDrag(null)
                      setSlot(null)
                    }}
                  />
                )}
                <li>
                  <button type="button" className="folder add" onClick={() => onFolderAction(a.id, 'new')}>
                    <FolderIcon name="plus" tone="green" />
                    <span className="grow">New folder</span>
                  </button>
                </li>
              </ul>
            </div>
          </section>
        )
      })}
      {accDrag && <div className={`acc-slot-end${accSlot === '\u0000end' ? ' acc-slot' : ''}`} {...accDrop(null)} />}
      {folded && addAccount}
      {folded && sample && <p className="preview-note">Preview build · mock data</p>}
      </div>
      {!folded && addAccount}
      {accMenu && overPage(
        <ContextMenu
          x={accMenu.x}
          y={accMenu.y}
          onClose={() => setAccMenu(null)}
          entries={[
            ...(accounts.find((x) => x.id === accMenu.id)?.status === 'needs_reconnect' ? [{ type: 'item' as const, label: 'Reconnect…', icon: 'lock' as const, tone: 'orange' as const, onSelect: () => onReconnect(accMenu.id) }] : []),
            // The same as dragging, for the keyboard
            { type: 'item', label: 'Move up', icon: 'chevron', disabled: accounts[0]?.id === accMenu.id, onSelect: () => { const i = accounts.findIndex((x) => x.id === accMenu.id); onMoveAccount(accMenu.id, accounts[i - 1]?.id ?? null) } },
            { type: 'item', label: 'Move down', icon: 'chevron', disabled: accounts.at(-1)?.id === accMenu.id, onSelect: () => { const i = accounts.findIndex((x) => x.id === accMenu.id); onMoveAccount(accMenu.id, accounts[i + 2]?.id ?? null) } },
            { type: 'sep' },
            { type: 'item', label: 'Remove account…', icon: 'trash', tone: 'red', danger: true, onSelect: () => onRemoveAccount(accMenu.id) },
          ]}
        />,
      )}
      {menu && overPage(
        <ContextMenu
          x={menu.x}
          y={menu.y}
          onClose={() => setMenu(null)}
          entries={[
            { type: 'item', label: 'Rename…', icon: 'draft', tone: 'blue', onSelect: () => onFolderAction(menu.accountId, 'rename', menu.name) },
            { type: 'item', label: 'Move up', icon: 'chevron', disabled: (folders[menu.accountId] ?? [])[0] === menu.name, onSelect: () => { const l = folders[menu.accountId] ?? []; const i = l.indexOf(menu.name); onReorder(menu.accountId, menu.name, l[i - 1] ?? null) } },
            { type: 'item', label: 'Move down', icon: 'chevron', disabled: (folders[menu.accountId] ?? []).at(-1) === menu.name, onSelect: () => { const l = folders[menu.accountId] ?? []; const i = l.indexOf(menu.name); onReorder(menu.accountId, menu.name, l[i + 2] ?? null) } },
            { type: 'sep' },
            { type: 'item', label: 'Delete folder…', icon: 'trash', tone: 'red', danger: true, onSelect: () => onFolderAction(menu.accountId, 'delete', menu.name) },
          ]}
        />,
      )}
      {!folded && sample && <p className="preview-note">Preview build · mock data</p>}
    </nav>
  )
}
