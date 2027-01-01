import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import type { Density, Message, Row } from '../types'
import { formatListTime, groupLabel } from '../util'
import { useSettings } from '../settings'
import type { FilterItem, FilterKey } from '../filters'
import { FilterRow } from './FilterRow'
import { fmtWhen } from '../when'
import { SolidIcon as Icon } from './Icon'
import { EmptyState, type EmptyKind } from './EmptyState'
import { SenderAvatar } from './SenderAvatar'
import { FOLDER_TAG } from '../searchScope'
import { arrive, fadeAway } from '../motion'
import { fromStart } from '../phone/PhoneStart'

interface Props {
  /** Above the list's own heading: the search box (computer) */
  top?: ReactNode
  chips: string[]
  onRemoveChip: (tok: string) => void
  /** While searching somewhere other than the open folder: where ("Sent", "All folders") */
  scopeChip: string | null
  /** Results from all folders: each row names its folder ("Sent"), as Outlook does */
  showFolder?: boolean
  rows: Row[]
  selectedId: string | null
  density: Density
  /** Filters and colours in the person's own order; `smart`: those that are on */
  filters: FilterItem[]
  smart: FilterKey[]
  smartCounts: Partial<Record<FilterKey, number>>
  showSmart: boolean
  onToggleSmart: (k: FilterKey) => void
  onNewFilter: (x: number, y: number) => void
  onEditFilters: () => void
  title: string
  subtitle: string
  picked: string[]
  onRowClick: (id: string, mods: { ctrl: boolean; shift: boolean }) => void
  /** Open one mail listed under its conversation row */
  onKid?: (id: string) => void
  /** That mail, while it is the one shown */
  kidSelected?: string | null
  onToggle: (id: string) => void
  onBack: () => void
  /** `full`: from the "…" of a row, the whole menu */
  onContext: (id: string, x: number, y: number, full?: boolean) => void
  onRowAction: (id: string, action: 'delete' | 'archive' | 'flag' | 'unread') => void
  emptyText: string
  /** What the empty list looks like: picks the picture and the short hint */
  emptyKind?: EmptyKind
  /** Gmail is still being asked: a slim moving bar and a "Searching deeper" line, so more arriving later is no surprise */
  searchingMore?: boolean
  accountNames?: Record<string, string>
  /** Client name for a reference number, when known (shown next to the number in the row) */
  refClient?: (ref: string) => string | undefined
  /** false for a real mailbox: the footer must not say "sample data" */
  sample?: boolean
  onOpen: (id: string) => void
  actions: { label: string; onClick: () => void; danger?: boolean }[]
  error?: { onRetry: () => void; busy: boolean }
  sync: { state: 'synced' | 'behind' | 'syncing' | 'offline'; last: Date | null }
  /** The mailbox is loading and there is nothing to show yet: soft placeholder rows instead of an empty pane */
  loading?: boolean
  /** What the list is showing (folder, search, filters): when it changes the list fades; rows only slide out for an action on a mail */
  motionKey?: string
  /** The pointer has rested on a row for a moment (the mail can be fetched early) */
  onRest?: (id: string) => void
  onSync: () => void
}

/** A small tag with the job number found in the subject, and the client when it is known. */
function refTag(subject: string, client?: (ref: string) => string | undefined) {
  const ref = subject.match(/\bP[ST]\d{7}\b/)?.[0]
  if (!ref) return null
  const who = client?.(ref)
  return (
    <span className="ref-tag" dir="ltr" title={who ? `${ref} · ${who}` : ref}>
      <b>{ref}</b>
      {who && <em>{who}</em>}
    </span>
  )
}

type Item = { type: 'head'; label: string; key: string } | { type: 'row'; row: Row; key: string } | { type: 'kid'; msg: Message; last: boolean; key: string }

/** "18:42"; another day's time says the day as well ("31 Dec, 18:42"). */
const whenSynced = (d: Date): string => {
  const time = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  return d.toDateString() === new Date().toDateString() ? time : `${d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}, ${time}`
}

/** Minimal windowing: only rows near the viewport are in the DOM. */
export function MessageList({ top, chips, onRemoveChip, scopeChip, showFolder, rows, selectedId, density, filters, smart, smartCounts, showSmart, onToggleSmart, onNewFilter, onEditFilters, title, subtitle, picked, error, onRowClick, onKid, kidSelected, onToggle, onBack, onContext, onRowAction, emptyText, emptyKind = 'folder', searchingMore = false, accountNames, refClient, sample = true, onOpen, actions, sync, onSync, loading = false, motionKey = '', onRest }: Props) {
  const { colours } = useSettings()
  const scroller = useRef<HTMLDivElement>(null)
  const [scrollTop, setScrollTop] = useState(0)
  /** The opening screen showed the grey shapes already: they stand still, they do not come in a second time. */
  const [begun] = useState(fromStart)
  const shapes = useRef<HTMLDivElement | null>(null)
  const waiting = rows.length === 0 && loading
  useLayoutEffect(() => {
    if (waiting) shapes.current = scroller.current?.querySelector('.skel-list') ?? null
    else if (shapes.current) {
      if (rows.length > 0) {
        fadeAway(shapes.current, scroller.current)
        arrive(scroller.current?.querySelectorAll<HTMLElement>('.row, .group-head') ?? [])
      }
      shapes.current = null
    }
  }, [waiting, rows.length])
  /** Mail being dragged right now: the rows dim and shrink a little, and a small card follows the pointer. */
  const [dragging, setDragging] = useState<Set<string>>(() => new Set())
  // However a drag ends (dropped anywhere, cancelled with Esc, the row gone from the list), the dimming is taken off.
  const draggingNow = dragging.size > 0
  useEffect(() => {
    if (!draggingNow) return
    const end = () => setDragging(new Set())
    document.addEventListener('dragend', end, true)
    document.addEventListener('drop', end, true)
    document.addEventListener('keydown', end, true)
    document.addEventListener('pointerup', end, true)
    return () => {
      document.removeEventListener('dragend', end, true)
      document.removeEventListener('drop', end, true)
      document.removeEventListener('keydown', end, true)
      document.removeEventListener('pointerup', end, true)
    }
  }, [draggingNow])
  const [height, setHeight] = useState(600)
  const [nowMs] = useState(() => new Date().getTime())
  const rowH = density === 'compact' ? 52 : 72
  const kidH = density === 'compact' ? 34 : 52
  const headH = 28
  // Conversations opened in the list (Outlook: the arrow on a row lists each of its mails under it).
  const [open, setOpen] = useState<Set<string>>(() => new Set())
  const convoKey = (m: Message) => `${m.accountId}/${m.threadId}`
  const toggleOpen = (m: Message) =>
    setOpen((cur) => {
      const next = new Set(cur)
      const k = convoKey(m)
      if (next.has(k)) next.delete(k)
      else next.add(k)
      return next
    })

  const items = useMemo<Item[]>(() => {
    const out: Item[] = []
    let last = ''
    for (const row of rows) {
      const label = groupLabel(row.msg.date)
      if (label !== last) {
        out.push({ type: 'head', label, key: `h-${label}` })
        last = label
      }
      out.push({ type: 'row', row, key: row.msg.id })
      if (row.kids && open.has(convoKey(row.msg))) row.kids.forEach((k, i) => out.push({ type: 'kid', msg: k, last: i === row.kids!.length - 1, key: `k-${k.id}` }))
    }
    return out
  }, [rows, open])

  const offsets = useMemo(() => {
    const o: number[] = []
    let y = 0
    for (const it of items) {
      o.push(y)
      y += it.type === 'head' ? headH : it.type === 'kid' ? kidH : rowH
    }
    return { o, total: y }
  }, [items, rowH, kidH])

  useEffect(() => {
    const el = scroller.current
    if (!el) return
    const ro = new ResizeObserver(() => setHeight(el.clientHeight))
    ro.observe(el)
    setHeight(el.clientHeight)
    return () => ro.disconnect()
  }, [])

  // Keep the selected row in view when the SELECTION changes (keyboard navigation, a click). Not on every refresh of the list: a sync,
  // a new mail or a mail marked as read rebuilds the rows, and that used to pull a list the person had scrolled away from straight back
  // up to the open mail (Minhaj 2026-12-03: "when I scroll down the inbox, suddenly it comes to the top again").
  const keptInView = useRef<string | null>(null)
  useEffect(() => {
    const el = scroller.current
    if (!selectedId) {
      keptInView.current = null
      return
    }
    if (!el || keptInView.current === selectedId) return
    const idx = items.findIndex((i) => i.type === 'row' && i.row.msg.id === selectedId)
    if (idx < 0) return // not in the list (yet): try again when it is, still only once for this selection
    keptInView.current = selectedId
    const top = offsets.o[idx] ?? 0
    if (top < el.scrollTop) el.scrollTop = top - headH
    else if (top + rowH > el.scrollTop + el.clientHeight) el.scrollTop = top + rowH - el.clientHeight
  }, [selectedId, items, offsets, rowH])

  // ---- motion (Minhaj 2026-12-02). Cheap things only: transform and opacity, on the few rows that change, never on rows that merely
  // scroll into view. A row that is removed slides out while the rows below close up (they glide because they are placed by
  // transform with a short transition); a new row eases in at its place; a different folder fades in.
  const restTimer = useRef(0)
  useEffect(() => () => window.clearTimeout(restTimer.current), [])
  const slot = (y: number, h: number): React.CSSProperties => ({ position: 'absolute', top: 0, transform: `translateY(${y}px)`, height: h })
  const identity = `${title}|${subtitle}|${scopeChip ?? ''}|${chips.join(',')}|${motionKey}`
  const prevItems = useRef<{ identity: string; items: Item[]; o: number[] } | null>(null)
  const [ghosts, setGhosts] = useState<{ key: string; item: Item; y: number; at: number }[]>([])
  const [fresh, setFresh] = useState<Set<string>>(() => new Set())
  useLayoutEffect(() => {
    const prev = prevItems.current
    prevItems.current = { identity, items, o: offsets.o }
    const el = scroller.current
    if (!prev || !el) return
    if (prev.identity !== identity) {
      el.classList.remove('list-in')
      void el.offsetWidth // restart the fade
      el.classList.add('list-in')
      return
    }
    const now = new Set(items.map((i) => i.key))
    const before = new Set(prev.items.map((i) => i.key))
    const prevRows = prev.items.filter((i) => i.type === 'row').length
    const kept = prev.items.filter((i) => i.type === 'row' && now.has(i.key)).length
    // Only a handful of rows changing in a list that is otherwise the same is an action or a new arrival; a whole new list is not.
    if (prevRows === 0 || kept < prevRows * 0.5) return
    const top = el.scrollTop
    const gone = prev.items
      .map((item, i) => ({ item, y: prev.o[i] ?? 0 }))
      .filter((x) => x.item.type === 'row' && !now.has(x.item.key) && x.y + rowH > top && x.y < top + height)
    const added = items.filter((i) => i.type === 'row' && !before.has(i.key))
    if (gone.length > 0 && gone.length <= 6) {
      const at = Date.now()
      setGhosts((g) => [...g.filter((x) => at - x.at < 260), ...gone.map((x) => ({ key: x.item.key, item: x.item, y: x.y, at }))])
      window.setTimeout(() => setGhosts((g) => g.filter((x) => Date.now() - x.at < 260)), 280)
    }
    if (added.length > 0 && added.length <= 3) {
      setFresh(new Set(added.map((i) => i.key)))
      window.setTimeout(() => setFresh(new Set()), 420)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items])

  const start = Math.max(0, offsets.o.findIndex((y) => y + rowH >= scrollTop) - 4)
  let end = start
  while (end < items.length && (offsets.o[end] ?? 0) < scrollTop + height + rowH * 4) end++

  const drawItem = (it: Item, y: number, ghost = false) => {
    if (it.type === 'head') {
      return (
        <div key={it.key} className="group-head" style={slot(y, headH)}>
          {it.label}
        </div>
      )
    }
    if (it.type === 'kid') {
      const k = it.msg
      const mine = k.folder === 'sent' || k.folder === 'drafts'
      const on = k.id === kidSelected
      return (
        <div
          key={it.key}
          role="listitem"
          aria-current={on ? 'true' : undefined}
          className={`row kid${on ? ' sel' : ''}${k.unread ? ' unread' : ''}${k.flagged ? ' flagged' : ''}${it.last ? ' last' : ''}`}
          style={slot(y, kidH)}
          onClick={() => onKid?.(k.id)}
          onContextMenu={(e) => {
            e.preventDefault()
            onContext(k.id, e.clientX, e.clientY)
          }}
        >
          <span className={`udot${k.unread ? ' on' : ''}`} aria-hidden="true" />
          <div className="row-main">
            <div className="row-top">
              <span className="from" dir="auto">{mine ? (k.folder === 'drafts' ? 'Draft' : 'You') : k.from.name}</span>
              {(k.attachments.length > 0 || k.hasAttachments) && (
                <span className="icon-inline" role="img" aria-label="Has attachments">
                  <Icon name="clip" size={13} />
                </span>
              )}
              <span className="time">{formatListTime(k.date)}</span>
            </div>
            {density === 'comfortable' && <div className="preview" dir="auto">{k.body.replace(/\s+/g, ' ')}</div>}
          </div>
        </div>
      )
    }
    const { msg, count, unread } = it.row
    const kids = it.row.kids
    const isOpen = Boolean(kids && open.has(convoKey(msg)))
    const sel = msg.id === selectedId
    const isPicked = picked.includes(msg.id)
    return (
      <div
        key={ghost ? `g-${it.key}` : it.key}
        role={ghost ? undefined : 'listitem'}
        aria-hidden={ghost ? true : undefined}
        aria-current={sel ? 'true' : undefined}
        className={`row${sel ? ' sel' : ''}${isPicked ? ' picked' : ''}${unread ? ' unread' : ''}${msg.flagged ? ' flagged' : ''}${msg.colour ? ` tint-${msg.colour}` : ''}${dragging.has(msg.id) ? ' dragging' : ''}${ghost ? ' ghost-out' : fresh.has(it.key) ? ' row-new' : ''}`}
        style={slot(y, rowH)}
        onClick={(e) => onRowClick(msg.id, { ctrl: e.ctrlKey || e.metaKey, shift: e.shiftKey })}
        onPointerEnter={(e) => {
          if (ghost || !onRest || e.pointerType !== 'mouse') return
          window.clearTimeout(restTimer.current)
          restTimer.current = window.setTimeout(() => onRest(msg.id), 220)
        }}
        onPointerLeave={() => window.clearTimeout(restTimer.current)}
        onDoubleClick={() => onOpen(msg.id)}
        draggable
        onDragStart={(e) => {
          const ids = isPicked && picked.length > 1 ? picked : [msg.id]
          e.dataTransfer.setData('application/x-pivot-msg', ids.join(','))
          e.dataTransfer.setData('text/plain', msg.subject)
          e.dataTransfer.effectAllowed = 'move'
          // A small card under the pointer, not a faded copy of the whole row.
          const card = document.createElement('div')
          card.className = 'drag-card'
          card.textContent = ids.length > 1 ? `${ids.length} messages` : msg.subject || '(no subject)'
          document.body.appendChild(card)
          e.dataTransfer.setDragImage(card, 16, 16)
          window.setTimeout(() => card.remove(), 0)
          setDragging(new Set(ids))
        }}
        onDragEnd={() => setDragging(new Set())}
        onContextMenu={(e) => {
          e.preventDefault()
          onContext(msg.id, e.clientX, e.clientY)
        }}
      >
        <button
          type="button"
          className="rcheck"
          role="checkbox"
          aria-checked={isPicked}
          aria-label={`Select: ${msg.subject}`}
          onClick={(e) => {
            e.stopPropagation()
            onToggle(msg.id)
          }}
          onDoubleClick={(e) => e.stopPropagation()}
        >
          {isPicked && <Icon name="check" size={12} />}
        </button>
        <span className={`udot${unread ? ' on' : ''}`} role="img" aria-label={unread ? 'Unread' : ''} aria-hidden={!unread} />
        {/* Sent and draft rows show who it went to, so their avatar is the recipient's. */}
        <SenderAvatar
          email={(msg.folder === 'sent' || msg.folder === 'drafts') && msg.to[0] ? msg.to[0].email : msg.from.email}
          name={(msg.folder === 'sent' || msg.folder === 'drafts') && msg.to[0] ? msg.to[0].name : msg.from.name}
          size={density === 'compact' ? 28 : 36}
        />
        <div className="row-main">
          <div className="row-top">
            {kids && (
              <button
                type="button"
                className={`thread-open${isOpen ? ' on' : ''}`}
                aria-expanded={isOpen}
                aria-label={`${isOpen ? 'Hide' : 'Show'} the ${kids.length} mails of this conversation`}
                title={`${kids.length} mails in this conversation`}
                onClick={(e) => {
                  e.stopPropagation()
                  toggleOpen(msg)
                }}
                onDoubleClick={(e) => e.stopPropagation()}
              >
                <Icon name="chevron" size={12} />
                <span>{kids.length}</span>
              </button>
            )}
            <span className="from" dir="auto">{msg.folder === 'sent' || msg.folder === 'drafts' ? `To: ${(msg.to[0] ?? msg.cc?.[0] ?? msg.bcc?.[0])?.name ?? ''}` : msg.from.name}</span>
            {!kids && count > 1 && <span className="thread-count">{count}</span>}
            {/* Left of the time (Minhaj, 2026-12-29): the clip always beside it, the red mark before the clip. */}
            {msg.senderHigh && (
              <span className="icon-inline" role="img" aria-label="High importance">
                <Icon name="important" size={14} tone="red" />
              </span>
            )}
            {(msg.attachments.length > 0 || msg.hasAttachments) && (
              <span className="icon-inline" role="img" aria-label="Has attachments">
                <Icon name="clip" size={14} />
              </span>
            )}
            <span className="time">{formatListTime(msg.date)}</span>
          </div>
          <div className="row-actions" onClick={(e) => e.stopPropagation()} onDoubleClick={(e) => e.stopPropagation()}>
            <button data-tone="red" type="button" aria-label={`Delete: ${msg.subject}`} onClick={() => onRowAction(msg.id, 'delete')}>
              <Icon name="trash" size={15} />
            </button>
            <button data-tone="purple" type="button" aria-label={`Archive: ${msg.subject}`} onClick={() => onRowAction(msg.id, 'archive')}>
              <Icon name="archive" size={15} />
            </button>
            <button data-tone="orange" type="button" aria-label={`${msg.flagged ? 'Remove flag' : 'Flag'}: ${msg.subject}`} aria-pressed={msg.flagged} onClick={() => onRowAction(msg.id, 'flag')}>
              <Icon name="flag" size={15} />
            </button>
            <button data-tone="blue" type="button" aria-label={`${unread ? 'Mark as read' : 'Mark as unread'}: ${msg.subject}`} onClick={() => onRowAction(msg.id, 'unread')}>
              <Icon name="eye" size={15} />
            </button>
            <button data-tone="gray"
              type="button"
             
              aria-label={`More actions: ${msg.subject}`}
              aria-haspopup="menu"
              onClick={(e) => {
                const r = e.currentTarget.getBoundingClientRect()
                onContext(msg.id, r.left - 180, r.bottom + 4, true)
              }}
            >
              <Icon name="more" size={15} />
            </button>
          </div>
          <div className="row-sub">
            <span className="subject" dir="auto">{msg.subject}</span>
            {density === 'compact' && refTag(msg.subject, refClient)}
            {accountNames && <span className="pill acc">{accountNames[msg.accountId]}</span>}
            {showFolder && FOLDER_TAG[msg.folder] && <span className={`pill folder-tag f-${msg.folder}`}>{FOLDER_TAG[msg.folder]}</span>}
            {msg.pinned && (
              <span className="icon-inline" role="img" aria-label="Pinned">
                <Icon name="pin" size={14} tone="blue" />
              </span>
            )}
            {msg.flagged && (
              <span className="icon-inline" role="img" aria-label="Flagged">
                <Icon name="flag" size={14} tone="orange" />
              </span>
            )}
            {msg.sendAt && <span className="pill">Sends {fmtWhen(msg.sendAt)}</span>}
            {msg.snoozedUntil && <span className="pill">Until {fmtWhen(msg.snoozedUntil)}</span>}
            {msg.dueAt && <span className={`pill${new Date(msg.dueAt).getTime() < nowMs ? ' warn' : ''}`}>Due {fmtWhen(msg.dueAt)}</span>}
            {msg.colour && (
              <span className={`dot c-${msg.colour}`} role="img" aria-label={`Colour: ${colours.find((c) => c.id === msg.colour)?.label ?? ''}`} />
            )}
          </div>
          {density === 'comfortable' && (
            <div className="preview" dir="auto">
              {refTag(msg.subject, refClient)}
              {msg.body.replace(/\s+/g, ' ')}
            </div>
          )}
        </div>
      </div>
    )
  }

  return (
    <section className="list" aria-label="Message list" data-multi={picked.length > 1 ? 'true' : undefined}>
      {top && <div className="list-top look" role="search">{top}</div>}
      <header className="list-head">
        <button type="button" className="icon-btn only-mobile" onClick={onBack} aria-label="Back to folders">
          <Icon name="back" />
        </button>
        <h2>
          {title}
          <small>{subtitle}</small>
        </h2>
        {actions.length > 0 && (
          <div className="head-actions">
            {actions.map((a) => (
              <button key={a.label} type="button" className={`link${a.danger ? ' danger' : ''}`} onClick={a.onClick}>
                {a.label}
              </button>
            ))}
          </div>
        )}
      </header>
      {(chips.length > 0 || scopeChip) && (
        <div className="smart-row filter-row" role="group" aria-label="Search filters">
          {scopeChip && <span className="filter-chip static">{scopeChip}</span>}
          {chips.map((c) => (
            <span key={c} className="filter-chip">
              {c}
              <button type="button" aria-label={`Remove filter ${c}`} onClick={() => onRemoveChip(c)}>
                <Icon name="close" size={10} />
              </button>
            </span>
          ))}
        </div>
      )}
      {showSmart && <FilterRow list={filters} on={smart} counts={smartCounts} onToggle={onToggleSmart} onNew={onNewFilter} onEdit={onEditFilters} />}
      {searchingMore && <div className="deep-bar" aria-hidden="true" />}
      <div className="scroller" id="message-list" ref={scroller} onScroll={(e) => setScrollTop(e.currentTarget.scrollTop)} role={rows.length > 0 ? 'list' : 'region'} aria-label="Messages" tabIndex={0}>
        {error ? (
          <div className="empty list-error" role="alert">
            <strong>Couldn't load this folder</strong>
            <span>Your mail is safe. Check your connection and try again.</span>
            <button type="button" className="btn" onClick={error.onRetry} disabled={error.busy}>
              {error.busy ? 'Retrying…' : 'Retry'}
            </button>
          </div>
        ) : waiting ? (
          <div key="shapes" className="skel-list" data-steady={begun || undefined} aria-busy="true" aria-label="Loading your mail">
            {Array.from({ length: 9 }, (_, n) => (
              <div key={n} className="skel-row" style={{ ['--n' as string]: n }}>
                <span className="skel-av" />
                <span className="skel-lines">
                  <span style={{ width: `${46 + ((n * 17) % 30)}%` }} />
                  <span style={{ width: `${70 + ((n * 11) % 22)}%` }} />
                  <span style={{ width: `${55 + ((n * 23) % 35)}%` }} />
                </span>
              </div>
            ))}
          </div>
        ) : rows.length === 0 ? (
          <EmptyState kind={emptyKind} text={emptyText} />
        ) : (
          <div key="mails" style={{ height: offsets.total, position: 'relative' }}>
            {items.slice(start, end).map((it, i) => drawItem(it, offsets.o[start + i] ?? 0))}
            {ghosts.map((g) => drawItem(g.item, g.y, true))}
          </div>
        )}
        {searchingMore && rows.length > 0 && (
          <div className="deep-note" role="status">
            <span className="deep-dots" aria-hidden="true"><i /><i /><i /></span>
            Searching deeper for more…
          </div>
        )}
      </div>
      <footer className="list-foot" aria-live="polite">
        <span className={`sync-dot ${sync.state}`} aria-hidden="true" />
        <span className="grow">
          {sync.state === 'offline'
            ? 'Offline. Changes will sync when you reconnect.'
            : sync.state === 'syncing'
              ? 'Syncing…'
              : sync.last
                ? `${sync.state === 'behind' ? 'Last synced' : 'Synced'} ${whenSynced(sync.last)}${sample ? ' · sample data' : ''}`
                : 'Not synced yet'}
        </span>
        <button type="button" className="link" onClick={onSync} disabled={sync.state === 'offline' || sync.state === 'syncing'}>
          Sync now
        </button>
      </footer>
    </section>
  )
}
