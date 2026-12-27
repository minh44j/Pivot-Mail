import { refGeneratorOn } from '../features'
import { useCallback, useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import type { Account, Density, PaneLayout } from '../types'
import { accountStyle } from '../accountColour'
import { initials } from '../util'
import { lookOf } from '../themes'
import type { Look, Shade } from '../themes'
import { BrandLogo } from './BrandLogo'
import { greeting } from '../desk/greeting'
import { Icon } from './Icon'
import { SearchBox } from './SearchBox'
import type { Notice } from './Notices'
import type { Weather } from '../weather'
import type { RefAnchor } from './RefGenerator'
import type { SearchIn } from '../searchScope'

export interface HistoryItem {
  id: number
  kind: Notice['kind']
  text: string
  at: Date
}

export interface BarProps {
  threaded: boolean
  pane: PaneLayout
  density: Density
  notifications: NotificationPermission | 'unsupported'
  query: string
  onQuery: (q: string) => void
  onNew: () => void
  onThreaded: (v: boolean) => void
  onPane: (p: PaneLayout) => void
  onDensity: (d: Density) => void
  onEnableNotifications: () => void
  onRef: (anchor?: RefAnchor) => void
  /** The search box got the focus: the searchable text can be prepared now */
  onWarmSearch?: () => void
  refOpen: boolean
  onSignOut: () => void
  /** Real sign-in only: end every session of this person (other computers, phones) */
  /** Dark theme switch (in the avatar menu) */
  dark: boolean
  onDark: (v: boolean) => void
  /** The theme (Night, Graphite, Pearl, Emerald), and the window to choose one */
  look: Look
  onLook: (l: Look) => void
  shades: Record<Look, Shade>
  onThemes: () => void
  /** Email of the signed-in person, when real sign-in is used */
  signedInAs?: string
  /** Full name of the person (the preview uses a placeholder) */
  userName: string
  /** Only administrators may preview the staff view */
  canSwitchRole: boolean
  role: 'admin' | 'staff'
  onRole: (r: 'admin' | 'staff') => void
  onPerformance: () => void
  onSettings: () => void
  onHelp: () => void
  registerSearch: (el: HTMLInputElement | null) => void
  recent: string[]
  saved: string[]
  searchIn: SearchIn
  onSearchIn: (v: SearchIn) => void
  hereLabel: string | null
  onCommit: (q: string) => void
  onSave: (q: string) => void
  onRemoveSaved: (q: string) => void
  history: HistoryItem[]
  unseen: number
  onSeen: () => void
  onClearHistory: () => void
  onToggleFolders: () => void
  foldersOpen: boolean
  weather: Weather | null
  /** Google profile photo of the person signed in */
  userPicture?: string
  /** Line under the name: role and company */
  subtitle: string
}

function Menu(props: { label: string; className?: string; trigger: (open: boolean) => ReactNode; onOpen?: () => void; align?: 'left' | 'right' | 'side'; /** Only words inside: a small panel, not a menu */ plain?: boolean; children: (close: () => void) => ReactNode }) {
  const [pos, setPos] = useState<{ top?: number; bottom?: number; left: number } | null>(null)
  const btn = useRef<HTMLButtonElement>(null)
  const pop = useRef<HTMLDivElement>(null)
  const open = pos !== null
  /** Closing fades the menu out first (about 140 ms), unless the person asked for less motion. */
  const [leaving, setLeaving] = useState(false)
  const shut = useCallback(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setPos(null)
      return
    }
    setLeaving(true)
    window.setTimeout(() => {
      setPos(null)
      setLeaving(false)
    }, 180)
  }, [])

  useEffect(() => {
    if (!open) return
    const close = shut
    const onDown = (e: MouseEvent) => {
      const t = e.target as Node
      if (!btn.current?.contains(t) && !pop.current?.contains(t)) close()
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        close()
        btn.current?.focus()
      }
    }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    window.addEventListener('resize', close)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
      window.removeEventListener('resize', close)
    }
  }, [open, shut])

  const toggle = () => {
    if (open) return shut()
    const r = btn.current?.getBoundingClientRect()
    if (!r) return
    props.onOpen?.()
    // From the rail: beside the button, growing upwards (the button sits at the foot of the window).
    if (props.align === 'side') return setPos({ bottom: Math.max(8, window.innerHeight - r.bottom), left: r.right + 10 })
    const width = 264
    const left = props.align === 'right' ? r.right - width : r.left
    setPos({ top: r.bottom + 6, left: Math.max(8, Math.min(left, window.innerWidth - width - 8)) })
  }

  return (
    <>
      <button ref={btn} type="button" className={props.className ?? 'cb'} onClick={toggle} aria-label={props.label} aria-haspopup="menu" aria-expanded={open}>
        {props.trigger(open)}
      </button>
      {pos && (
        <div ref={pop} className={`popover look${props.align === 'side' ? ' from-side' : ''}${leaving ? ' leaving' : ''}`} role={props.plain ? 'dialog' : 'menu'} aria-label={props.label} style={pos}>
          {props.children(shut)}
        </div>
      )}
    </>
  )
}

function Check(props: { checked: boolean; label: string; role: 'menuitemcheckbox' | 'menuitemradio'; onSelect: () => void }) {
  return (
    <button type="button" role={props.role} aria-checked={props.checked} className="menu-item" onClick={props.onSelect}>
      <span className="ph">{props.checked && <Icon name="check" size={14} />}</span>
      {props.label}
    </button>
  )
}

const ago = (d: Date): string => d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })

type Part = { p: BarProps; side?: boolean }

/** New mail, with its small menu. */
function NewMail({ p }: Part) {
  return (
    <div className="newsplit">
        <button type="button" className="nm-btn" onClick={p.onNew} aria-label="New mail">
          <Icon name="plus" size={16} />
          <span>New mail</span>
        </button>
        <Menu label="More ways to start a message" className="newsplit-more" trigger={() => <Icon name="chevron" size={14} />}>
          {(close) => (
            <>
              <button
                type="button"
                role="menuitem"
                className="menu-item"
                onClick={() => {
                  p.onNew()
                  close()
                }}
              >
                <span className="ph" />
                New mail
              </button>
              {refGeneratorOn() && (
                <button
                  type="button"
                  role="menuitem"
                  className="menu-item"
                  onClick={() => {
                    p.onRef()
                    close()
                  }}
                >
                  <span className="ph" />
                  New mail with a reference number
                </button>
              )}
            </>
          )}
        </Menu>
      </div>
  )
}

function BellMenu({ p, side }: Part) {
  return (
    <Menu
            label={p.unseen > 0 ? `Notifications, ${p.unseen} new` : 'Notifications'}
            className="tp-icon tp-bell"
            align={side ? 'side' : 'right'}
            plain={p.history.length === 0}
            onOpen={p.onSeen}
            trigger={() => (
              <>
                <Icon name="bell" size={18} />
                {p.unseen > 0 && (
                  <span className="tp-count" aria-hidden="true">
                    {p.unseen > 9 ? '9+' : p.unseen}
                  </span>
                )}
              </>
            )}
          >
            {(close) => (
              <>
                <div className="menu-head">Notifications</div>
                {p.history.length === 0 && <div className="menu-note">Nothing yet. Sent mail, saved drafts and sync problems show here.</div>}
                {p.history.map((h) => (
                  <div key={h.id} className="menu-note hist">
                    <span className={`hist-dot ${h.kind}`} aria-hidden="true" />
                    <span className="grow">{h.text}</span>
                    <small>{ago(h.at)}</small>
                  </div>
                ))}
                {p.history.length > 0 && (
                  <>
                    <div className="menu-sep" role="separator" />
                    <button
                      type="button"
                      role="menuitem"
                      className="menu-item"
                      onClick={() => {
                        p.onClearHistory()
                        close()
                      }}
                    >
                      <span className="ph" />
                      Clear
                    </button>
                  </>
                )}
              </>
            )}
          </Menu>
  )
}

function GearMenu({ p, side }: Part) {
  const notifLabel =
    p.notifications === 'granted'
      ? 'Desktop notifications on'
      : p.notifications === 'denied'
        ? 'Notifications blocked in browser'
        : p.notifications === 'unsupported'
          ? 'Notifications unavailable'
          : 'Turn on desktop notifications'
  return (
    <Menu label="Settings" className="tp-icon tp-gear" align={side ? 'side' : 'right'} trigger={() => <Icon name="settings" size={18} />}>
            {(close) => (
              <>
                <button
                  type="button"
                  role="menuitem"
                  className="menu-item"
                  onClick={() => {
                    p.onSettings()
                    close()
                  }}
                >
                  <span className="ph">
                    <Icon name="settings" size={14} />
                  </span>
                  All settings…
                </button>
                <button
                  type="button"
                  role="menuitem"
                  className="menu-item"
                  onClick={() => {
                    p.onHelp()
                    close()
                  }}
                >
                  <span className="ph" />
                  Keyboard shortcuts
                </button>
                <div className="menu-sep" role="separator" />
                <div className="menu-head">View</div>
                <Check role="menuitemcheckbox" checked={p.threaded} label="Group by conversation" onSelect={() => p.onThreaded(!p.threaded)} />
                <div className="menu-head">Reading pane</div>
                {(['right', 'bottom', 'off'] as const).map((v) => (
                  <Check
                    key={v}
                    role="menuitemradio"
                    checked={p.pane === v}
                    label={v === 'right' ? 'Right' : v === 'bottom' ? 'Bottom' : 'Hidden'}
                    onSelect={() => {
                      p.onPane(v)
                      close()
                    }}
                  />
                ))}
                <div className="menu-head">List density</div>
                {(['comfortable', 'compact'] as const).map((v) => (
                  <Check
                    key={v}
                    role="menuitemradio"
                    checked={p.density === v}
                    label={v === 'comfortable' ? 'Comfortable' : 'Compact'}
                    onSelect={() => {
                      p.onDensity(v)
                      close()
                    }}
                  />
                ))}
                <div className="menu-sep" role="separator" />
                <button
                  type="button"
                  role="menuitem"
                  className="menu-item"
                  disabled={p.notifications !== 'default'}
                  onClick={() => {
                    p.onEnableNotifications()
                    close()
                  }}
                >
                  <span className="ph">
                    <Icon name="bell" size={14} />
                  </span>
                  {notifLabel}
                </button>
              </>
            )}
          </Menu>
  )
}

function AccountMenu({ p, side }: Part) {
  const first = p.userName.trim().split(/\s+/)[0] || 'there'
  return (
    <Menu
            label={`Account menu for ${p.userName}`}
            className="tp-avatar"
            align={side ? 'side' : 'right'}
            trigger={() => (
              <>
                {!side && (
                  <span className="tp-who">
                    <span className="tp-name">{p.userName}</span>
                    <span className="tp-sub">{p.subtitle}</span>
                  </span>
                )}
                <Avatar name={p.userName} picture={p.userPicture} />
                {!side && <Icon name="chevron" size={12} />}
              </>
            )}
          >
            {(close) => (
              <>
                <div className="menu-note account-head">
                  <strong>
                    {greeting()}, {first}
                  </strong>
                  {p.signedInAs && <small className="block">{p.signedInAs}</small>}
                  <small className="block">{p.role === 'admin' ? 'Administrator' : 'Staff'}</small>
                </div>
                <div className="menu-sep" role="separator" />
                {p.role === 'admin' && (
                  <button
                    type="button"
                    role="menuitem"
                    className="menu-item"
                    onClick={() => {
                      p.onPerformance()
                      close()
                    }}
                  >
                    <span className="ph">
                      <Icon name="layout" size={14} />
                    </span>
                    Staff performance (admin)
                  </button>
                )}
                {p.canSwitchRole && (
                  <Check
                    role="menuitemcheckbox"
                    checked={p.role === 'staff'}
                    label="Preview as staff"
                    onSelect={() => {
                      p.onRole(p.role === 'staff' ? 'admin' : 'staff')
                      close()
                    }}
                  />
                )}
                <div className="menu-sep" role="separator" />
                <button
                  type="button"
                  role="menuitem"
                  className="menu-item theme-item"
                  onClick={() => {
                    p.onThemes()
                    close()
                  }}
                >
                  <span className="ph">
                    <Icon name="painter" size={14} />
                  </span>
                  Theme
                  <span className="theme-now">{lookOf(p.look).name}</span>
                </button>
                <button type="button" role="menuitemcheckbox" aria-checked={p.dark} className="menu-item theme-item" onClick={() => p.onDark(!p.dark)}>
                  <span className="ph">
                    <Icon name={p.dark ? 'moon' : 'sun'} size={14} />
                  </span>
                  Dark mode
                  <span className={`mini-switch${p.dark ? ' on' : ''}`} aria-hidden="true">
                    <span />
                  </span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  className="menu-item"
                  onClick={() => {
                    p.onSignOut()
                    close()
                  }}
                >
                  <span className="ph" />
                  {p.signedInAs ? 'Sign out' : 'Sign out (preview)'}
                </button>
              </>
            )}
          </Menu>
  )
}

/** Phones: the bar across the top. On a computer the same controls sit in the rail and above the folders (Rail, SideHead). */
export function Toolbar(p: BarProps) {
  return (
    <header className="topbar" aria-label="Mail toolbar">
      {/* One row (Minhaj 2026-11-26): the message-action ribbon is gone; every action lives next to the mail (subject row,
          hover buttons, right-click, ⋯) and Templates in the New mail window. Menu button and logo above the folders, then
          New mail, search and the person's own controls. */}
      <div className="tp-brand">
        <button type="button" className="cb-hamburger" onClick={p.onToggleFolders} aria-label={p.foldersOpen ? 'Hide folders' : 'Show folders'} aria-pressed={p.foldersOpen}>
          <Icon name="menu" size={20} />
        </button>
        <h1 className="logo-h1">
          <BrandLogo tile={false} />
        </h1>
      </div>

      <div className="tp-main">
        <NewMail p={p} />
          {refGeneratorOn() && (
        <button
          type="button"
          className="cb tp-ref"
          data-ref-anchor
          aria-haspopup="dialog"
          aria-expanded={p.refOpen}
          onClick={(e) => {
            const r = e.currentTarget.getBoundingClientRect()
            p.onRef({ left: r.left, right: r.right, bottom: r.bottom })
          }}
        >
          <Icon name="hash" size={17} tone="teal" />
          <span className="cb-label">Ref No.</span>
        </button>
        )}
        <SearchBox
          query={p.query}
          onQuery={p.onQuery}
          recent={p.recent}
          saved={p.saved}
          searchIn={p.searchIn}
          onSearchIn={p.onSearchIn}
          hereLabel={p.hereLabel}
          onCommit={p.onCommit}
          onSave={p.onSave}
          onRemoveSaved={p.onRemoveSaved}
          registerSearch={p.registerSearch}
          onWarm={p.onWarmSearch}
        />
        <div className="tp-right">
          <BellMenu p={p} />

          <GearMenu p={p} />

          {p.weather && (
            <span className="tp-weather" role="img" aria-label={`Weather: ${p.weather.temp}°`} title={`${p.weather.temp}°`}>
              <WeatherArt kind={p.weather.kind} />
            </span>
          )}
          <AccountMenu p={p} />
        </div>
      </div>

    </header>
  )
}

/** The person's photo from their Google sign-in; their initials when there is none or it does not load. */
function Avatar({ name, picture }: { name: string; picture?: string }) {
  const [failed, setFailed] = useState(false)
  if (picture && !failed)
    return <img className="tp-avatar-icon tp-photo" src={picture} alt="" referrerPolicy="no-referrer" width={34} height={34} onError={() => setFailed(true)} />
  return (
    <span className="tp-avatar-icon" aria-hidden="true">
      {name.trim() ? initials(name) : <Icon name="user" size={16} />}
    </span>
  )
}

/** The weather as a small coloured picture (sun, sun behind a cloud, rain...), as in Minhaj's sample (2026-12-01). */
function WeatherArt({ kind }: { kind: Weather['kind'] }) {
  const cloud = (x: number, y: number, s: number, fill: string) => (
    <path transform={`translate(${x} ${y}) scale(${s})`} d="M6.5 19h11a4.5 4.5 0 0 0 .6-8.96A6 6 0 0 0 6.6 11.2 3.9 3.9 0 0 0 6.5 19Z" fill={fill} />
  )
  const sun = (cx: number, cy: number, r: number) => (
    <>
      <circle cx={cx} cy={cy} r={r + 2.6} fill="#fbbf24" opacity="0.28" />
      <circle cx={cx} cy={cy} r={r} fill="url(#wa-sun)" />
    </>
  )
  return (
    <svg width="30" height="30" viewBox="0 0 32 32" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="wa-sun" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fdba3b" />
          <stop offset="1" stopColor="#f2793a" />
        </linearGradient>
        <linearGradient id="wa-cloud" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#f4f6fa" />
          <stop offset="1" stopColor="#c9d1de" />
        </linearGradient>
        <linearGradient id="wa-dark" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#a8b2c3" />
          <stop offset="1" stopColor="#6f7b90" />
        </linearGradient>
      </defs>
      {kind === 'sun' && sun(16, 16, 8)}
      {kind === 'moon' && <path d="M21.5 22.5A9 9 0 0 1 12.2 6.4a9 9 0 1 0 12.4 12.4 9 9 0 0 1-3.1 3.7Z" fill="#f5c451" />}
      {kind === 'cloud' && (
        <>
          {sun(20, 11, 6)}
          {cloud(1, 6, 1.12, 'url(#wa-cloud)')}
        </>
      )}
      {kind === 'rain' && (
        <>
          {cloud(2, 1, 1.12, 'url(#wa-dark)')}
          <path d="M11 24l-1.5 3M16 24l-1.5 3M21 24l-1.5 3" stroke="#3b82f6" strokeWidth="2" strokeLinecap="round" />
        </>
      )}
      {kind === 'storm' && (
        <>
          {cloud(2, 1, 1.12, 'url(#wa-dark)')}
          <path d="M16.5 21l-3 5h3.5l-2 4.5" stroke="#f59e0b" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        </>
      )}
      {kind === 'fog' && (
        <>
          {cloud(2, 0, 1.05, 'url(#wa-cloud)')}
          <path d="M6 23h20M9 27h14" stroke="#9aa5b8" strokeWidth="2" strokeLinecap="round" />
        </>
      )}
    </svg>
  )
}

/** The top of the folder pane: the name, whose mailboxes these are, and New mail. */
export function SideHead(p: BarProps) {
  return (
    <div className="side-head">
      <div className="side-title">
        <i className="side-logo" aria-hidden="true" />
        <h1 className="logo-h1">
          <BrandLogo tile={false} />
          <small>{p.userName}</small>
        </h1>
        {p.weather && (
          <span className="side-weather" role="img" aria-label={`Weather: ${p.weather.temp}°`} title={`${p.weather.temp}°`}>
            <WeatherArt kind={p.weather.kind} />
          </span>
        )}
      </div>
      <NewMail p={p} />
    </div>
  )
}

/** The narrow strip at the left edge (computer): the folder switch, one round button per mailbox, and the person's own controls. */
export function Rail(p: BarProps & { accounts: Account[]; unread: (id: string) => number; current: string | 'all' | null; onAccount: (id: string | 'all') => void }) {
  return (
    <aside className="rail" aria-label="Mailboxes and settings">
      <button type="button" className="rail-btn" onClick={p.onToggleFolders} aria-label={p.foldersOpen ? 'Hide folders' : 'Show folders'} title={p.foldersOpen ? 'Hide folders' : 'Show folders'} aria-pressed={p.foldersOpen}>
        <Icon name="sidebar" size={18} />
      </button>
      {!p.foldersOpen && (
        <button type="button" className="rail-btn rail-new" onClick={p.onNew} aria-label="New mail" title="New mail">
          <Icon name="compose" size={17} />
        </button>
      )}
      <hr />
      <div className="rail-accounts">
        {p.accounts.length > 1 && (
          <button type="button" className="rail-acc rail-all" aria-current={p.current === 'all'} aria-label="All inboxes" title="All inboxes" onClick={() => p.onAccount('all')}>
            <span>
              <Icon name="layers" size={16} />
            </span>
          </button>
        )}
        {p.accounts.map((a, i) => {
          const n = p.unread(a.id)
          return (
            <button key={a.id} type="button" className="rail-acc" style={accountStyle(i)} aria-current={p.current === a.id} aria-label={`${a.name}${n > 0 ? `, ${n} unread` : ''}`} title={`${a.name}\n${a.email}`} onClick={() => p.onAccount(a.id)}>
              <span>{(a.name.trim() || a.email).charAt(0).toUpperCase()}</span>
              {n > 0 && <i aria-hidden="true" />}
            </button>
          )
        })}
      </div>
      <div className="rail-end">
        <BellMenu p={p} side />
        <GearMenu p={p} side />
        <AccountMenu p={p} side />
      </div>
    </aside>
  )
}
