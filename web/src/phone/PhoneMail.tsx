import { useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { flushSync } from 'react-dom'
import { Icon } from '../components/Icon'
import { ThemePick } from '../components/ThemePick'
import type { IconName } from '../components/Icon'
import { ContextMenu } from '../components/ContextMenu'
import type { MenuEntry } from '../components/ContextMenu'
import type { BarProps, HistoryItem } from '../components/Toolbar'
import { EmptyState } from '../components/EmptyState'
import type { EmptyKind } from '../components/EmptyState'
import { suggestContacts } from '../data/contacts'
import { reduced } from '../motion'
import { labelOf } from '../filters'
import type { FilterItem, FilterKey } from '../filters'
import { PhoneFilters } from './PhoneFilters'
import { SEARCH_SCOPES } from '../searchScope'
import type { MobileView, Row } from '../types'
import { initials } from '../util'
import { muteAlerts, testAlert, turnAlertsOff, turnAlertsOn, useAlerts } from '../away'
import { onEdgeOpen, useBack } from './back'
import { useDragAway } from './drag'
import { Arc } from './Arc'
import { fromStart } from './PhoneStart'
import { Page } from './Page'
import { PhoneList } from './PhoneList'
import { Strip } from './Strip'
import { Turn } from './TurnPage'
import { AFTER, SWIPE_CHOICES, afterDelete, setAfterDelete, setSwipes, useSwipes } from './prefs'
import type { SwipeAction } from './prefs'
import { UNDO_CHOICES, setUndoSeconds, undoSeconds } from '../sendPrefs'
import { picturePref, setPicturePref, useTrust } from '../trust'
import { LOOKS } from '../themes'

export interface PhoneProps {
  bar: BarProps
  view: MobileView
  /** The open mail's row in the list */
  openId: string | null
  setView: (v: MobileView) => void
  title: string
  /** The mailbox shown: its letter and colour (null: all mailboxes) */
  mailbox: { name: string; colour: string } | null
  subtitle: string
  sync: { state: 'synced' | 'behind' | 'syncing' | 'offline'; last: Date | null }
  onRefresh: () => Promise<unknown>
  banner?: ReactNode
  rows: Row[]
  accounts?: Record<string, { name: string; colour: string }>
  showFolder: boolean
  identity: string
  emptyText: string
  emptyKind: EmptyKind
  loading: boolean
  searchingMore: boolean
  error?: { onRetry: () => void; busy: boolean }
  filters: FilterItem[]
  smart: FilterKey[]
  showSmart: boolean
  onSmart: (k: FilterKey) => void
  onAllMail: () => void
  onNewFilter: () => void
  onEditFilters: () => void
  picked: string[]
  setPicked: (ids: string[]) => void
  onOpen: (id: string) => void
  onAction: (ids: string[], a: Exclude<SwipeAction, 'none'>) => void
  onMove: () => void
  onPickedMore: () => void
  anyUnread: boolean
  headActions: { label: string; onClick: () => void; danger?: boolean }[]
  folders: ReactNode
  reader: ReactNode
  unread: number
  /** The person's mailboxes, for alerts on this phone (none in the preview) */
  alertBoxes?: { id: string; name: string; email: string }[]
  onToast: (text: string) => void
  /** For the page You */
  logos: boolean
  onLogos: (v: boolean) => void
  font: string
}

type Tab = 'mail' | 'you'

export function PhoneMail(p: PhoneProps) {
  const { bar, view, setView, picked, setPicked } = p
  const [tab, setTab] = useState<Tab>('mail')
  const [searchOpen, setSearchOpen] = useState(false)
  const [more, setMore] = useState(false)
  const [filters, setFilters] = useState(false)
  const [begun] = useState(fromStart)
  const searchBox = useRef<HTMLInputElement>(null)
  const searching = searchOpen || bar.query.trim() !== ''
  const picking = picked.length > 0
  const reading = view === 'read'
  const drawer = view === 'folders'

  const closeSearch = () => {
    setSearchOpen(false)
    bar.onQuery('')
    searchBox.current?.blur()
  }
  useBack(tab === 'you', () => setTab('mail'))
  useBack(searching, closeSearch)
  useBack(drawer, () => setView('list'))
  useBack(picking, () => setPicked([]))
  useBack(reading, () => setView('list'), () => document.querySelector<HTMLElement>('.ph-reader'))

  // The Home Screen app: a push from the left edge of the list brings the folders in.
  useEffect(() => {
    onEdgeOpen(tab === 'mail' && view === 'list' ? () => setView('folders') : null)
    return () => onEdgeOpen(null)
  }, [tab, view, setView])

  const openSearch = () => {
    // The keyboard only comes up on an iPhone when the box gets the focus inside the tap itself.
    flushSync(() => {
      setTab('mail')
      setView('list')
      setPicked([])
      setSearchOpen(true)
    })
    searchBox.current?.focus()
  }
  const toggle = (id: string) => setPicked(picked.includes(id) ? picked.filter((x) => x !== id) : [...picked, id])
  const goMail = () => {
    if (tab === 'mail' && !searching) document.getElementById('message-list')?.scrollTo({ top: 0, behavior: reduced() ? 'auto' : 'smooth' })
    setTab('mail')
    if (searching) closeSearch()
  }

  const offline = p.sync.state === 'offline'
  const only = p.filters.filter((f) => p.smart.includes(f.key)).map(labelOf).join(' and ')
  const under = offline ? 'Offline' : only ? `${only} only` : p.mailbox ? p.subtitle : [p.unread > 0 ? `${p.unread} unread` : p.rows.length > 0 && !p.rows.some((r) => r.unread) ? 'Nothing unread' : '', p.subtitle].filter(Boolean).join(' · ')
  const top = () => document.getElementById('message-list')?.scrollTo({ top: 0 })
  // Back in the list, the mail just read glows for a moment: the eye finds its place again.
  const read = useRef('')
  useEffect(() => {
    if (reading || !read.current) return
    const face = document.querySelector<HTMLElement>(`.phone-app .pr[data-id="${CSS.escape(read.current)}"] .pr-face`)
    read.current = ''
    if (face && !reduced()) face.animate([{ backgroundColor: 'color-mix(in srgb, var(--accent) 14%, var(--content))' }, {}], { duration: 1100, easing: 'ease-out' })
  }, [reading])
  const blank = searching && bar.query.trim() === ''

  return (
    <div className="phone-app" data-view={view} data-tab={tab} data-begun={begun || undefined}>
      <div className="ph-home" inert={reading || drawer || undefined}>
        <section className="ph-page ph-mail" aria-label="Mail" inert={tab !== 'mail' || undefined} hidden={tab !== 'mail'}>
          <Arc live={p.sync.state === 'syncing'} />
          {picking ? (
            <header className="ph-top ph-picktop">
              <button type="button" className="ph-ic" aria-label="Stop selecting" onClick={() => setPicked([])}>
                <Icon name="close" size={24} />
              </button>
              <h1 aria-live="polite">{picked.length} selected</h1>
              <button type="button" className="ph-text" onClick={() => setPicked(picked.length === p.rows.length ? [] : p.rows.map((r) => r.msg.id))}>
                {picked.length === p.rows.length ? 'None' : 'All'}
              </button>
            </header>
          ) : searching ? (
            <header className="ph-top ph-searchtop">
              <form
                className="ph-search"
                role="search"
                onSubmit={(e) => {
                  e.preventDefault()
                  if (bar.query.trim()) bar.onCommit(bar.query.trim())
                  searchBox.current?.blur()
                }}
              >
                <Icon name="search" size={18} />
                <input
                  ref={(el) => {
                    searchBox.current = el
                    bar.registerSearch(el)
                  }}
                  type="search"
                  enterKeyHint="search"
                  autoCapitalize="none"
                  autoCorrect="off"
                  value={bar.query}
                  onFocus={bar.onWarmSearch}
                  onChange={(e) => {
                    setSearchOpen(true)
                    bar.onQuery(e.target.value)
                  }}
                  placeholder="Search mail"
                  aria-label="Search mail"
                />
                {bar.query && (
                  <button
                    type="button"
                    aria-label="Clear search"
                    onClick={() => {
                      bar.onQuery('')
                      searchBox.current?.focus()
                    }}
                  >
                    <Icon name="close" size={16} />
                  </button>
                )}
              </form>
              <button type="button" className="ph-text" onClick={closeSearch}>
                Cancel
              </button>
            </header>
          ) : (
            <header className="ph-top">
              <button type="button" className="ph-box" aria-label="Mailboxes and folders" onClick={() => setView('folders')}>
                <i className="ph-logo" aria-hidden="true" />
                <span className="ph-title">
                  <h1>
                    <span>{p.title}</span>
                    <Icon name="chevron" size={16} />
                  </h1>
                  {under && (
                    <small>
                      {offline && <i className="sync-dot offline" aria-hidden="true" />}
                      <span>{under}</span>
                    </small>
                  )}
                </span>
              </button>
              <div className="ph-tools">
                <button type="button" aria-label="Search mail" onClick={openSearch}>
                  <Icon name="search" size={20} />
                </button>
                {p.showSmart && (
                  <button type="button" aria-label={only ? `Filter: ${only}` : 'Filter'} aria-haspopup="dialog" data-on={!!only || undefined} onClick={() => setFilters(true)}>
                    <Icon name="filter" size={20} />
                  </button>
                )}
                <button type="button" aria-label="More" aria-haspopup="menu" onClick={() => setMore(true)}>
                  <Icon name="more" size={20} />
                </button>
              </div>
            </header>
          )}

          {searching && !picking && (
            <Strip key="in" label="Search in" items={[...(bar.hereLabel ? [{ id: 'here' as const, label: bar.hereLabel }] : []), ...SEARCH_SCOPES.filter((o) => o.id === 'all'), ...SEARCH_SCOPES.filter((o) => o.id !== 'all')].map((o) => ({ id: o.id, label: o.label, on: bar.searchIn === o.id, pick: () => bar.onSearchIn(o.id) }))} />
          )}
          {p.banner}

          {blank ? (
            <SearchStart bar={bar} focus={() => searchBox.current?.focus()} />
          ) : (
            <PhoneList
              rows={p.rows}
              picked={picked}
              onOpen={(id) => {
                ;(document.activeElement as HTMLElement | null)?.blur?.()
                read.current = id
                p.onOpen(id)
              }}
              onPick={toggle}
              onAction={(id, a) => p.onAction([id], a)}
              onRefresh={searching ? undefined : p.onRefresh}
              accounts={p.accounts}
              showFolder={p.showFolder}
              identity={p.identity}
              loading={p.loading}
              empty={
                p.error ? (
                  <div className="empty list-error" role="alert">
                    <strong>Couldn't load this folder</strong>
                    <span>Your mail is safe. Check your connection and try again.</span>
                    <button type="button" className="btn" onClick={p.error.onRetry} disabled={p.error.busy}>
                      {p.error.busy ? 'Retrying…' : 'Retry'}
                    </button>
                  </div>
                ) : (
                  <EmptyState kind={p.emptyKind} text={p.emptyText} />
                )
              }
              foot={
                p.searchingMore && p.rows.length > 0 ? (
                  <div className="deep-note" role="status">
                    <span className="deep-dots" aria-hidden="true">
                      <i />
                      <i />
                      <i />
                    </span>
                    Searching deeper for more…
                  </div>
                ) : (
                  <div className="ph-end" />
                )
              }
            />
          )}
          {!searching && !picking && (
            <button type="button" className="ph-new" onClick={bar.onNew} aria-label="New mail">
              <Icon name="compose" size={22} />
            </button>
          )}
        </section>

        <section className="ph-page ph-youpage" aria-label="You" hidden={tab !== 'you'}>
          <Arc />
          <header className="ph-top ph-youtop">
            <h1>You</h1>
          </header>
          <You bar={bar} boxes={p.alertBoxes} onToast={p.onToast} logos={p.logos} onLogos={p.onLogos} font={p.font} filters={p.filters.length} />
        </section>

        {picking ? (
          <nav className="ph-tabs ph-acts" aria-label="Actions for the selected mails">
            <Act icon="trash" label="Delete" onClick={() => p.onAction(picked, 'delete')} red />
            <Act icon="archive" label="Archive" onClick={() => p.onAction(picked, 'archive')} />
            <Act icon="folder" label="Move" onClick={p.onMove} />
            <Act
              icon="eye"
              label={p.anyUnread ? 'Read' : 'Unread'}
              onClick={() => {
                p.onAction(picked, 'unread')
                setPicked([])
              }}
            />
            <Act icon="more" label="More" onClick={p.onPickedMore} />
          </nav>
        ) : (
          <nav className="ph-tabs" aria-label="Pivot Mail">
            <button type="button" aria-current={tab === 'mail' ? 'page' : undefined} onClick={goMail} aria-label={`Mail${p.unread > 0 ? `, ${p.unread} unread` : ''}`}>
              <span className="ph-tabic">
                <Icon name="inbox" size={22} />
                {p.unread > 0 && <b aria-hidden="true">{p.unread > 99 ? '99+' : p.unread}</b>}
              </span>
              <span>Mail</span>
            </button>
            <button
              type="button"
              aria-current={tab === 'you' ? 'page' : undefined}
              onClick={() => {
                if (searching) closeSearch()
                setTab('you')
              }}
            >
              <span className="ph-tabic">
                <Icon name="user" size={22} />
                {bar.unseen > 0 && <i aria-hidden="true" />}
              </span>
              <span>You</span>
            </button>
          </nav>
        )}
      </div>

      <Drawer open={drawer} onClose={() => setView('list')}>
        {p.folders}
      </Drawer>

      <div className="ph-reader" inert={!reading || undefined} aria-hidden={!reading || undefined}>
        {p.reader}
      </div>
      <Turn
        rows={p.rows}
        openId={p.openId}
        reading={reading}
        onOpen={(id) => {
          read.current = id
          p.onOpen(id)
        }}
      />

      {filters && <PhoneFilters list={p.filters} on={p.smart} onToggle={(k) => (p.onSmart(k), top())} onAll={() => (p.onAllMail(), top())} onNew={p.onNewFilter} onEdit={p.onEditFilters} onClose={() => setFilters(false)} />}
      {more && (
        <ContextMenu
          x={0}
          y={0}
          onClose={() => setMore(false)}
          entries={[
            { type: 'item', label: 'Select mails', icon: 'check', disabled: p.rows.length === 0, onSelect: () => p.rows[0] && setPicked([p.rows[0].msg.id]) },
            ...p.headActions.map((a): MenuEntry => ({ type: 'item', label: a.label, icon: a.danger ? 'trash' : 'eye', danger: a.danger, onSelect: a.onClick })),
            { type: 'item', label: bar.threaded ? 'Show single mails' : 'Group by conversation', icon: 'threads', onSelect: () => bar.onThreaded(!bar.threaded) },
            { type: 'size' },
          ]}
        />
      )}
    </div>
  )
}

function Act({ icon, label, onClick, red }: { icon: IconName; label: string; onClick: () => void; red?: boolean }) {
  return (
    <button type="button" onClick={onClick} data-red={red || undefined}>
      <span className="ph-tabic">
        <Icon name={icon} size={22} />
      </span>
      <span>{label}</span>
    </button>
  )
}

/** The folders, from the left. Pushed back with a finger, a tap beside them, or Back. */
function Drawer({ open, onClose, children }: { open: boolean; onClose: () => void; children: ReactNode }) {
  const panel = useRef<HTMLDivElement>(null)
  useDragAway(panel, 'left', onClose)
  return (
    <div className="ph-drawer" data-open={open || undefined} inert={!open || undefined}>
      <div className="ph-shade" onClick={onClose} />
      <div className="ph-panel" ref={panel} role="dialog" aria-label="Mailboxes and folders">
        {children}
      </div>
    </div>
  )
}

const QUICK: { label: string; q: string; icon: IconName }[] = [
  { label: 'Unread', q: 'is:unread', icon: 'inbox' },
  { label: 'With files', q: 'has:attachment', icon: 'clip' },
  { label: 'Flagged', q: 'is:flagged', icon: 'flag' },
]

/** Search before anything is typed: quick picks, what was looked for before, people. */
function SearchStart({ bar, focus }: { bar: BarProps; focus: () => void }) {
  const run = (q: string) => {
    bar.onQuery(q)
    bar.onCommit(q)
  }
  const people = suggestContacts('', [], 5)
  const line = (key: string, icon: IconName, label: string, hint: string, on: () => void, off?: () => void) => (
    <div key={key} className="ph-line">
      <button type="button" onClick={on}>
        <Icon name={icon} size={18} />
        <span>
          {label}
          {hint && <small>{hint}</small>}
        </span>
      </button>
      {off && (
        <button type="button" className="ph-x" aria-label={`Remove ${label}`} onClick={off}>
          <Icon name="close" size={16} />
        </button>
      )}
    </div>
  )
  return (
    <div className="ph-start">
      <h2>Quick search</h2>
      <div className="ph-quick">
        {QUICK.map((x) => (
          <button key={x.q} type="button" onClick={() => run(x.q)}>
            <Icon name={x.icon} size={20} />
            {x.label}
          </button>
        ))}
      </div>
      {bar.recent.length > 0 && <h2>Recent</h2>}
      {bar.recent.slice(0, 6).map((r) => line(`r${r}`, 'clock', r, '', () => run(r)))}
      {bar.saved.length > 0 && <h2>Saved</h2>}
      {bar.saved.map((s) => line(`s${s}`, 'search', s, '', () => run(s), () => bar.onRemoveSaved(s)))}
      {people.length > 0 && <h2>People</h2>}
      {people.map((c) =>
        line(`c${c.email}`, 'user', c.name, c.email, () => {
          bar.onQuery(`from:${c.email} `)
          focus()
        }),
      )}
    </div>
  )
}

const clock = (d: Date) => d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })

type Ask = 'right' | 'left' | 'after' | 'undo' | 'pictures'

/** The person's own page: everything that can be set, one line each (his yes, 2027-01-02; before, half of it was in the computer's window). */
function You({ bar, boxes, onToast, logos, onLogos, font, filters }: { bar: BarProps; boxes: PhoneProps['alertBoxes']; onToast: (t: string) => void; logos: boolean; onLogos: (v: boolean) => void; font: string; filters: number }) {
  const swipes = useSwipes()
  useTrust()
  const [ask, setAsk] = useState<Ask | null>(null)
  const [page, setPage] = useState<'alerts' | 'notes' | 'swipes' | 'theme' | null>(null)
  const [, changed] = useState(0)
  const [noPhoto, setNoPhoto] = useState('')
  const alerts = useAlerts()
  const label = (a: SwipeAction) => SWIPE_CHOICES.find((c) => c.id === a)?.label ?? ''
  const undo = (n: number) => (n === 0 ? 'Off' : `${n} seconds`)
  const PICS = [
    { id: 'always' as const, label: 'Always show' },
    { id: 'ask' as const, label: 'Ask for new senders' },
  ]
  const ios = /iP(hone|ad|od)/.test(navigator.userAgent)
  const installed = document.documentElement.classList.contains('installed')
  const row = (icon: IconName, tone: string, text: string, value: ReactNode, on: () => void, extra?: { sw?: boolean; red?: boolean }) => (
    <button type="button" className="ph-set" onClick={on} role={extra?.sw === undefined ? undefined : 'switch'} aria-checked={extra?.sw} data-red={extra?.red || undefined}>
      <span className="ph-tile" data-tone={tone} aria-hidden="true">
        <Icon name={icon} size={18} />
      </span>
      <span>{text}</span>
      {extra?.sw !== undefined ? (
        <span className={`mini-switch${extra.sw ? ' on' : ''}`} aria-hidden="true">
          <span />
        </span>
      ) : (
        !extra?.red && (
          <>
            {value && (typeof value === 'string' ? <em>{value}</em> : value)}
            <Icon name="chevron" size={16} className="ph-go" />
          </>
        )
      )}
    </button>
  )
  /** A question with a few answers: a sheet from the bottom, the chosen one ticked. */
  function choose<T extends string | number>(head: string, list: readonly { id: T; label: string }[], current: T, pick: (v: T) => void): MenuEntry[] {
    return [{ type: 'head', label: head }, ...list.map((c): MenuEntry => ({ type: 'item', label: c.label, checked: current === c.id, onSelect: () => (pick(c.id), changed((n) => n + 1)) }))]
  }
  const entries: Record<Ask, () => MenuEntry[]> = {
    right: () => choose('Swipe right', SWIPE_CHOICES, swipes.right, (v) => setSwipes({ right: v })),
    left: () => choose('Swipe left', SWIPE_CHOICES, swipes.left, (v) => setSwipes({ left: v })),
    after: () => choose('After Delete or Archive', AFTER, afterDelete(), setAfterDelete),
    undo: () => choose('Undo send', UNDO_CHOICES.map((n) => ({ id: n as number, label: n === 0 ? 'Off (sends at once)' : undo(n) })), undoSeconds() as number, (n) => setUndoSeconds(n as ReturnType<typeof undoSeconds>)),
    pictures: () => choose('Pictures in mail', PICS, picturePref(), setPicturePref),
  }
  return (
    <div className="ph-you">
      <div className="ph-card ph-me">
        {bar.userPicture && noPhoto !== bar.userPicture ? <img src={bar.userPicture} alt="" referrerPolicy="no-referrer" onError={() => setNoPhoto(bar.userPicture ?? '')} /> : <span className="ph-ava" data-all>{initials(bar.userName)}</span>}
        <span>
          <strong>{bar.userName}</strong>
          <small>{bar.signedInAs ?? 'Preview'}</small>
          <small>{bar.subtitle}</small>
        </span>
      </div>
      {ios && !installed && (
        <div className="ph-card ph-tip">
          <Icon name="download" size={20} />
          <span>
            <strong>Use it like an app</strong>
            <small>In Safari: Share, then Add to Home Screen.</small>
          </span>
        </div>
      )}
      <div className="ph-card">
        {boxes && boxes.length > 0 && alerts.state !== 'unsupported' && row('bell', 'orange', 'Alerts on this phone', alerts.state === 'on' ? 'On' : alerts.state === 'blocked' ? 'Blocked' : 'Off', () => setPage('alerts'))}
        {row('clock', 'grey', 'Notifications', bar.unseen > 0 ? <b className="ph-badge">{bar.unseen}</b> : null, () => {
          setPage('notes')
          bar.onSeen()
        })}
        {row('forward', 'green', 'Swipes', `${label(swipes.right)}, ${label(swipes.left)}`, () => setPage('swipes'))}
        {row('textColor', 'violet', 'Theme', LOOKS.find((l) => l.id === bar.look)?.name ?? '', () => setPage('theme'))}
        {row(bar.dark ? 'moon' : 'sun', 'ink', 'Dark mode', null, () => bar.onDark(!bar.dark), { sw: bar.dark })}
      </div>
      <h2>Mail</h2>
      <div className="ph-card">
        {row('threads', 'blue', 'Group by conversation', null, () => bar.onThreaded(!bar.threaded), { sw: bar.threaded })}
        {row('trash', 'red', 'After delete', AFTER.find((a) => a.id === afterDelete())?.label ?? '', () => setAsk('after'))}
        {row('filter', 'teal', 'Filters and colours', String(filters), () => bar.onSettings('filters'))}
        {row('image', 'green', 'Pictures in mail', picturePref() === 'always' ? 'Always' : 'Ask', () => setAsk('pictures'))}
        {row('building', 'grey', 'Company logos', null, () => onLogos(!logos), { sw: logos })}
        {row('safe', 'blue', 'Safe and blocked senders', null, () => bar.onSettings('senders'))}
      </div>
      <h2>Writing</h2>
      <div className="ph-card">
        {row('signature', 'violet', 'Signatures', null, () => bar.onSettings('signatures'))}
        {row('undo', 'orange', 'Undo send', undo(undoSeconds()), () => setAsk('undo'))}
        {row('textCase', 'blue', 'Font', font, () => bar.onSettings('font'))}
        {row('speaker', 'teal', 'Sounds', null, () => bar.onSettings('sounds'))}
      </div>
      <h2>Account</h2>
      <div className="ph-card">
        {row('user', 'grey', 'About you', null, () => bar.onSettings('about'))}
        {bar.role === 'admin' && row('users', 'blue', 'Users and roles', null, () => bar.onSettings('users'))}
        {bar.role === 'admin' && row('layout', 'green', 'Staff performance', null, bar.onPerformance)}
        {row('signout', 'red', 'Sign out', null, bar.onSignOut, { red: true })}
      </div>
      {page === 'alerts' && (
        <Page title="Alerts on this phone" onClose={() => setPage(null)}>
          <Alerts boxes={boxes ?? []} onToast={onToast} />
        </Page>
      )}
      {page === 'notes' && (
        <Page title="Notifications" onClose={() => setPage(null)}>
          <div className="ph-card">
            <Notes list={bar.history} onClear={bar.onClearHistory} />
          </div>
        </Page>
      )}
      {page === 'swipes' && (
        <Page title="Swipes" onClose={() => setPage(null)}>
          <div className="ph-card">
            {row('forward', 'green', 'To the right', label(swipes.right), () => setAsk('right'))}
            {row('reply', 'orange', 'To the left', label(swipes.left), () => setAsk('left'))}
          </div>
          <p className="ph-hint">What happens when you push a mail in the list to one side. In an open mail a push goes to the next one.</p>
        </Page>
      )}
      {page === 'theme' && (
        <Page title="Theme" onClose={() => setPage(null)}>
          <div className="ph-card">
            <ThemePick look={bar.look} shades={bar.shades} onLook={bar.onLook} />
          </div>
        </Page>
      )}
      {ask && <ContextMenu x={0} y={0} onClose={() => setAsk(null)} entries={entries[ask]()} />}
    </div>
  )
}

/** Alerts for new mail on this phone, also with Pivot Mail closed. Off until the person turns them on. */
function Alerts({ boxes, onToast }: { boxes: { id: string; name: string; email: string }[]; onToast: (t: string) => void }) {
  const { state, muted } = useAlerts()
  const [testing, setTesting] = useState(false)
  if (state === 'unsupported') return null
  const sw = (on: boolean) => (
    <span className={`mini-switch${on ? ' on' : ''}`} aria-hidden="true">
      <span />
    </span>
  )
  const say: Partial<Record<typeof state, string>> = {
    install: 'Add Pivot Mail to your Home Screen first, then open it from there.',
    blocked: 'Blocked. Allow notifications for Pivot Mail in your phone’s settings.',
    busy: 'One moment…',
  }
  const on = state === 'on'
  return (
    <>
      <div className="ph-card">
        <button
          type="button"
          className="ph-set"
          role="switch"
          aria-checked={on}
          disabled={state === 'install' || state === 'blocked' || state === 'busy'}
          onClick={() => {
            if (on) void turnAlertsOff()
            else void turnAlertsOn().then((r) => r.message && onToast(r.message))
          }}
        >
          <Icon name="bell" size={20} />
          <span>
            New mail
            {say[state] && <small>{say[state]}</small>}
          </span>
          {sw(on)}
        </button>
        {on &&
          boxes.length > 1 &&
          boxes.map((b) => (
            <button
              key={b.id}
              type="button"
              className="ph-set"
              role="switch"
              aria-checked={!muted.includes(b.id)}
              onClick={() => void muteAlerts(b.id, !muted.includes(b.id)).then((ok) => !ok && onToast('Not saved. Try again.'))}
            >
              <Icon name="inbox" size={20} />
              <span>
                {b.name}
                <small>{b.email}</small>
              </span>
              {sw(!muted.includes(b.id))}
            </button>
          ))}
        {on && (
          <button
            type="button"
            className="ph-set"
            disabled={testing}
            onClick={() => {
              setTesting(true)
              void testAlert().then((ok) => {
                setTesting(false)
                onToast(ok ? 'Sent. It arrives in a few seconds.' : 'Could not send a test. Turn alerts off and on again.')
              })
            }}
          >
            <Icon name="send" size={20} />
            <span>Send a test alert</span>
            <Icon name="chevron" size={16} className="ph-go" />
          </button>
        )}
      </div>
    </>
  )
}

function Notes({ list, onClear }: { list: HistoryItem[]; onClear: () => void }) {
  if (list.length === 0) return <p className="ph-note">Nothing yet.</p>
  return (
    <div className="ph-notes">
      {list.map((h) => (
        <p key={h.id} className="ph-note">
          <span className={`hist-dot ${h.kind}`} aria-hidden="true" />
          <span>{h.text}</span>
          <small>{clock(h.at)}</small>
        </p>
      ))}
      <button type="button" className="ph-text" onClick={onClear}>
        Clear
      </button>
    </div>
  )
}
