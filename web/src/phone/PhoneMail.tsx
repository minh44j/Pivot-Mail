import { useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { flushSync } from 'react-dom'
import { Icon } from '../components/Icon'
import type { IconName } from '../components/Icon'
import { ContextMenu } from '../components/ContextMenu'
import type { MenuEntry } from '../components/ContextMenu'
import type { BarProps, HistoryItem } from '../components/Toolbar'
import { EmptyState } from '../components/EmptyState'
import type { EmptyKind } from '../components/EmptyState'
import { suggestContacts } from '../data/contacts'
import { reduced } from '../motion'
import type { SmartKey } from '../smart'
import { SEARCH_SCOPES } from '../searchScope'
import type { MobileView, Row } from '../types'
import { initials } from '../util'
import { muteAlerts, testAlert, turnAlertsOff, turnAlertsOn, useAlerts } from '../away'
import { useBack } from './back'
import { useDragAway } from './drag'
import { PhoneList } from './PhoneList'
import { SWIPE_CHOICES, setSwipes, useSwipes } from './prefs'
import type { SwipeAction } from './prefs'

export interface PhoneProps {
  bar: BarProps
  view: MobileView
  setView: (v: MobileView) => void
  title: string
  /** The mailbox shown: its letter and colour (null: all mailboxes) */
  mailbox: { name: string; colour: string } | null
  subtitle: string
  sync: { state: 'synced' | 'syncing' | 'offline'; last: Date }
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
  smart: SmartKey[]
  showSmart: boolean
  onSmart: (k: SmartKey) => void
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
}

type Tab = 'mail' | 'you'

/** The views under the title, in the order they are used most. */
const VIEWS: { id: SmartKey; label: string; icon: IconName }[] = [
  { id: 'unread', label: 'Unread', icon: 'mail' },
  { id: 'followup', label: 'Flagged', icon: 'flag' },
  { id: 'attachments', label: 'Files', icon: 'clip' },
  { id: 'important', label: 'Important', icon: 'important' },
  { id: 'today', label: 'Today', icon: 'clock' },
]

export function PhoneMail(p: PhoneProps) {
  const { bar, view, setView, picked, setPicked } = p
  const [tab, setTab] = useState<Tab>('mail')
  const [searchOpen, setSearchOpen] = useState(false)
  const [more, setMore] = useState(false)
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
  useBack(reading, () => setView('list'))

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
  const under = offline ? 'Offline' : p.mailbox ? p.subtitle : [p.unread > 0 ? `${p.unread} unread` : 'Nothing unread', p.subtitle].filter(Boolean).join(' · ')
  /** One view at a time: All, or one of the others. */
  const showOnly = (k: SmartKey | null) => {
    for (const on of p.smart) if (on !== k) p.onSmart(on)
    if (k && !p.smart.includes(k)) p.onSmart(k)
    document.getElementById('message-list')?.scrollTo({ top: 0 })
  }
  const blank = searching && bar.query.trim() === ''

  return (
    <div className="phone-app" data-view={view} data-tab={tab}>
      <div className="ph-home" inert={reading || drawer || undefined}>
        <section className="ph-page ph-mail" aria-label="Mail" inert={tab !== 'mail' || undefined} hidden={tab !== 'mail'}>
          <Arc />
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
                <span className="ph-ava" style={p.mailbox ? { ['--ac' as string]: p.mailbox.colour } : undefined} data-all={!p.mailbox || undefined}>
                  {p.mailbox ? p.mailbox.name.trim().charAt(0).toUpperCase() : <Icon name="layers" size={16} />}
                </span>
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
                <button type="button" aria-label="More" aria-haspopup="menu" onClick={() => setMore(true)}>
                  <Icon name="more" size={20} />
                </button>
              </div>
            </header>
          )}

          {searching && !picking && (
            <div className="ph-chips" role="group" aria-label="Search in">
              {[...(bar.hereLabel ? [{ id: 'here' as const, label: bar.hereLabel }] : []), ...[...SEARCH_SCOPES].reverse()].map((o) => (
                <button key={o.id} type="button" className="ph-chip" aria-pressed={bar.searchIn === o.id} onClick={() => bar.onSearchIn(o.id)}>
                  {o.label}
                </button>
              ))}
            </div>
          )}
          {!searching && p.showSmart && (
            <div className="ph-chips" role="group" aria-label="Show" inert={picking || undefined}>
              <button type="button" className="ph-chip" aria-pressed={p.smart.length === 0} onClick={() => showOnly(null)}>
                All
              </button>
              {VIEWS.map((d) => (
                <button key={d.id} type="button" className="ph-chip" aria-pressed={p.smart.includes(d.id)} onClick={() => showOnly(p.smart.includes(d.id) ? null : d.id)}>
                  <Icon name={d.icon} size={16} />
                  {d.label}
                </button>
              ))}
            </div>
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
          <You bar={bar} boxes={p.alertBoxes} onToast={p.onToast} />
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

      {more && (
        <ContextMenu
          x={0}
          y={0}
          onClose={() => setMore(false)}
          entries={[
            { type: 'item', label: 'Select mails', icon: 'check', disabled: p.rows.length === 0, onSelect: () => p.rows[0] && setPicked([p.rows[0].msg.id]) },
            ...p.headActions.map((a): MenuEntry => ({ type: 'item', label: a.label, icon: a.danger ? 'trash' : 'eye', danger: a.danger, onSelect: a.onClick })),
            { type: 'item', label: bar.threaded ? 'Show single mails' : 'Group by conversation', icon: 'threads', onSelect: () => bar.onThreaded(!bar.threaded) },
          ]}
        />
      )}
    </div>
  )
}

/** The light behind the top of the screen: one thin arc and its glow. Still, so it costs nothing while scrolling. */
function Arc() {
  return (
    <svg className="ph-arc" viewBox="0 0 400 190" preserveAspectRatio="xMaxYMin slice" aria-hidden="true">
      <defs>
        <linearGradient id="ph-arc-line" x1="0" x2="1">
          <stop offset="0.12" stopColor="#4f8dff" stopOpacity="0" />
          <stop offset="0.5" stopColor="#8fc0ff" />
          <stop offset="0.74" stopColor="#a58bff" />
          <stop offset="1" stopColor="#7a4dff" stopOpacity="0.1" />
        </linearGradient>
        <radialGradient id="ph-arc-glow" cx="0.72" cy="0.42" r="0.55">
          <stop offset="0" stopColor="#4b63ff" stopOpacity="0.55" />
          <stop offset="0.55" stopColor="#3b2fb8" stopOpacity="0.22" />
          <stop offset="1" stopColor="#1b1750" stopOpacity="0" />
        </radialGradient>
        <filter id="ph-arc-blur" x="-20%" y="-60%" width="140%" height="220%">
          <feGaussianBlur stdDeviation="7" />
        </filter>
      </defs>
      <rect width="400" height="190" fill="url(#ph-arc-glow)" />
      <g fill="none" stroke="url(#ph-arc-line)">
        <path d="M40 215 C150 105 270 28 430 62" strokeWidth="9" opacity="0.6" filter="url(#ph-arc-blur)" />
        <path d="M40 215 C150 105 270 28 430 62" strokeWidth="1.4" />
      </g>
    </svg>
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

/** The person's own page: settings, notices, the look, sign out. */
function You({ bar, boxes, onToast }: { bar: BarProps; boxes: PhoneProps['alertBoxes']; onToast: (t: string) => void }) {
  const swipes = useSwipes()
  const [pick, setPick] = useState<null | 'right' | 'left'>(null)
  const [notes, setNotes] = useState(false)
  const [noPhoto, setNoPhoto] = useState(false)
  const label = (a: SwipeAction) => SWIPE_CHOICES.find((c) => c.id === a)?.label ?? ''
  const ios = /iP(hone|ad|od)/.test(navigator.userAgent)
  const installed = document.documentElement.classList.contains('installed')
  const row = (icon: IconName, text: string, end: ReactNode, on: () => void, extra?: { sw?: boolean; red?: boolean }) => (
    <button type="button" className="ph-set" onClick={on} role={extra?.sw === undefined ? undefined : 'switch'} aria-checked={extra?.sw} data-red={extra?.red || undefined}>
      <Icon name={icon} size={20} />
      <span>{text}</span>
      {extra?.sw === undefined ? (end ?? <Icon name="chevron" size={16} className="ph-go" />) : <span className={`mini-switch${extra.sw ? ' on' : ''}`} aria-hidden="true"><span /></span>}
    </button>
  )
  return (
    <div className="ph-you">
      <div className="ph-card ph-me">
        {bar.userPicture && !noPhoto ? <img src={bar.userPicture} alt="" referrerPolicy="no-referrer" onError={() => setNoPhoto(true)} /> : <span className="ph-ava" data-all>{initials(bar.userName)}</span>}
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
        {row('bell', 'Notifications', bar.unseen > 0 ? <b className="ph-badge">{bar.unseen}</b> : null, () => {
          setNotes((v) => !v)
          bar.onSeen()
        })}
        {notes && <Notes list={bar.history} onClear={bar.onClearHistory} />}
        {row('settings', 'Settings', null, bar.onSettings)}
      </div>
      {boxes && boxes.length > 0 && <Alerts boxes={boxes} onToast={onToast} />}
      <h2>Swipe a mail</h2>
      <div className="ph-card">
        {row('forward', 'To the right', <em>{label(swipes.right)}</em>, () => setPick('right'))}
        {row('reply', 'To the left', <em>{label(swipes.left)}</em>, () => setPick('left'))}
      </div>
      <h2>Look</h2>
      <div className="ph-card">
        {row(bar.dark ? 'moon' : 'sun', 'Dark mode', null, () => bar.onDark(!bar.dark), { sw: bar.dark })}
        {row('threads', 'Group by conversation', null, () => bar.onThreaded(!bar.threaded), { sw: bar.threaded })}
      </div>
      <div className="ph-card">
        {bar.role === 'admin' && row('layout', 'Staff performance', null, bar.onPerformance)}
        {bar.canSwitchRole && row('users', 'Preview as staff', null, () => bar.onRole(bar.role === 'staff' ? 'admin' : 'staff'), { sw: bar.role === 'staff' })}
        {row('lock', 'Sign out', <span />, bar.onSignOut, { red: true })}
      </div>
      {pick && (
        <ContextMenu
          x={0}
          y={0}
          onClose={() => setPick(null)}
          entries={[{ type: 'head', label: pick === 'right' ? 'Swipe right' : 'Swipe left' }, ...SWIPE_CHOICES.map((c): MenuEntry => ({ type: 'item', label: c.label, icon: swipes[pick] === c.id ? 'check' : undefined, onSelect: () => setSwipes({ [pick]: c.id }) }))]}
        />
      )}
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
      <h2>Alerts on this phone</h2>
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
