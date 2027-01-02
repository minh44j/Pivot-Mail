import { Arc } from '../phone/Arc'
import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react'
import { createPortal } from 'react-dom'
import type { Attachment, Message, Person } from '../types'
import { formatFullDate, formatShortDate } from '../util'
import { fadeAway, fadeIn, flyTo, glide } from '../motion'
import { SenderAvatar } from './SenderAvatar'
import { AttachmentBar } from './AttachmentBar'
import { ContextMenu } from './ContextMenu'
import { Icon } from './Icon'
import { EmptyScene, type SceneKind } from './EmptyScene'
import { MessageBody } from './MessageBody'
import { ReaderFind } from './ReaderFind'
import { SenderCard } from './SenderCard'
import { MailDetails, RecipientLine } from './MailDetails'
import { InviteCard, ReactButton, ReactionChips } from './MailExtras'
import { TranslationBox } from './ReadTools'
import type { Translation } from './ReadTools'
import type { Reaction } from './MailExtras'
import type { Answer, Invite } from '../ics'
import type { PersonInfo } from './SenderCard'
import { platform } from '../platform'
import { isBlockedSender, looksLikeUs, useTrust } from '../trust'
import type { ZoomEvent } from '../zoomkeys'
import { cleanZoom, stepZoom, DEFAULT_ZOOM } from '../readerZoom'

interface Props {
  messages: Message[]
  onReply: () => void
  onReplyAll: () => void
  onForward: () => void
  onBack: () => void
  onToast: (m: string) => void
  onForwardWith: (files: Attachment[]) => void
  onDelete: () => void
  onFlag: () => void
  flagged: boolean
  /** The draft to go on with; without one, the draft that is open */
  onEditDraft: (m?: Message) => void
  onMore: (x: number, y: number) => void
  onReplyTo: (all: boolean, m: Message) => void
  onForwardMsg: (m: Message) => void
  onMoreMsg: (m: Message, x: number, y: number) => void
  banner?: { text: string; actions: { label: string; onClick: () => void }[] }
  /** Shown instead of "Select a message to read" (for example the case page) */
  placeholder?: React.ReactNode
  /** The mail of a tapped alert is being fetched: its page, with grey shapes for the words */
  opening?: boolean
  /** Nothing is open: which picture and words stand in the middle (loading, an empty folder, no connection…) */
  empty?: { kind: SceneKind; note?: string; onRetry?: () => void }
  /** Junk Email: move the conversation back to the Inbox */
  onNotJunk?: (m: Message) => void
  onUnsubscribe?: (m: Message) => void
  /** The sender card: what is known about a person, and its actions */
  personInfo?: (email: string) => PersonInfo
  onMailTo?: (email: string) => void
  onSearchFor?: (q: string) => void
  /** The person's own mailboxes: shown as "You" */
  mine?: string[]
  /** True once it was sent */
  onReact?: (m: Message, emoji: string) => Promise<boolean>
  translations?: Record<string, Translation>
  /** 'close' hides the translation; a language code translates again into it */
  onTranslation?: (m: Message, act: string) => void
  onArchive?: () => void
  /** The mailbox and folder of the open mail, above its subject (computer) */
  where?: string
  /** On a phone: actions along the top, the subject with the mail, Reply along the bottom */
  phone?: boolean
  /** Meeting invitations: read the invitation, send the answer, save it as a calendar file */
  invite?: { load: (m: Message) => Promise<string | null>; answer: (m: Message, inv: Invite, a: Answer) => Promise<boolean>; save: (m: Message, text: string, inv: Invite) => void }
}

/** The app's light or dark, as it stands on the page. */
const watchTheme = (changed: () => void) => {
  const o = new MutationObserver(changed)
  o.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })
  return () => o.disconnect()
}

export function ReadingPane({ messages, onReply, onReplyAll, onForward, onBack, onToast, onForwardWith, onDelete, onFlag, onArchive, flagged, onEditDraft, onMore, onReplyTo, onForwardMsg, onMoreMsg, banner, placeholder, opening, empty, onNotJunk, onUnsubscribe, personInfo, onMailTo, onSearchFor, onReact, invite, translations, onTranslation, mine = [], where, phone }: Props) {
  useTrust()
  const lastId = [...messages].reverse().find((m) => !m.reaction)?.id ?? messages[messages.length - 1]?.id ?? ''
  // Unfolded at first: the newest mail. When that is an unfinished answer of one's own, also the mail it answers.
  const lastReal = [...messages].reverse().find((m) => !m.reaction && m.folder !== 'drafts')?.id
  const first = () => new Set(messages.some((m) => m.id === lastId && m.folder === 'drafts') && lastReal ? [lastId, lastReal] : [lastId])
  // An address in the header can be selected, copied, or right-clicked for a small menu (as in Outlook).
  const [addrMenu, setAddrMenu] = useState<{ x: number; y: number; email: string; name: string } | null>(null)
  // Mails whose full list of people (From, To, Cc, Bcc) is open.
  const [sending, setSending] = useState<{ id: string; emoji: string }[]>([])
  const [details, setDetails] = useState<Set<string>>(new Set())
  // Reset expansion when the conversation changes, derived during render (no effect).
  const [state, setState] = useState<{ key: string; open: Set<string> }>(() => ({ key: lastId, open: first() }))
  if (state.key !== lastId) setState({ key: lastId, open: first() })
  const open = state.open
  // Zoom of the whole pane (text, header and mail), remembered on this computer. Buttons, and pinch / Ctrl or Cmd + scroll over the mail.
  const [zoom, setZoomState] = useState<number>(() => cleanZoom(platform.storage.get('pm.readerZoom')))
  const setZoom = (z: number) => {
    setZoomState(z)
    platform.storage.set('pm.readerZoom', String(z))
  }
  const scrollBox = useRef<HTMLDivElement>(null)
  // Find in this mail (F4; Ctrl/Cmd+F while the reading pane has the focus).
  const [finding, setFinding] = useState(false)
  useEffect(() => {
    const open = () => setFinding(true)
    const key = (e: KeyboardEvent) => {
      const inReader = !!(document.activeElement as HTMLElement | null)?.closest?.('.reader')
      if (e.key === 'F4' || (inReader && (e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === 'f')) {
        e.preventDefault()
        e.stopPropagation()
        setFinding(true)
      }
    }
    window.addEventListener('pm-reader-find', open)
    window.addEventListener('keydown', key, true)
    return () => {
      window.removeEventListener('pm-reader-find', open)
      window.removeEventListener('keydown', key, true)
    }
  }, [])
  // The first mail opened: the greeting (or picture) fades away while the mail and its buttons come in. From mail to mail the buttons stay still.
  const paneEl = useRef<HTMLElement | null>(null)
  const nothing = useRef<HTMLElement | null>(null)
  const isOpen = messages.length > 0
  useLayoutEffect(() => {
    if (phone) return
    if (!isOpen) nothing.current = paneEl.current?.querySelector<HTMLElement>('.scene') ?? null
    else if (nothing.current) {
      fadeAway(nothing.current, paneEl.current)
      fadeIn(paneEl.current?.querySelectorAll('.reader-actions, .reader-foot') ?? [])
      nothing.current = null
    }
  })
  // The sender card: there as soon as the pointer is on a person, gone as soon as it is not (Minhaj, 2026-12-28). It stays while the
  // pointer is on the card. The moment in between only keeps it quiet when the pointer flies past, and lets it cross to the card.
  const [card, setCard] = useState<{ name: string; email: string; anchor: DOMRect } | null>(null)
  const cardTimer = useRef(0)
  const hoverOn = (p: { name: string; email: string }) => (e: React.MouseEvent) => {
    if (!personInfo || !p.email || phone) return // (a finger does not rest on things: a tap would open it)
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect()
    window.clearTimeout(cardTimer.current)
    cardTimer.current = window.setTimeout(() => setCard({ ...p, anchor: r }), 60)
  }
  const hoverOff = () => {
    window.clearTimeout(cardTimer.current)
    cardTimer.current = window.setTimeout(() => setCard(null), 60)
  }
  useEffect(() => () => window.clearTimeout(cardTimer.current), [])
  // One switch (his wish 2027-01-02): Dark mode turns the mail dark too; there is no second one for the mail.
  const darkMail = useSyncExternalStore(watchTheme, () => document.documentElement.dataset.theme === 'dark')
  const zoomRef = useRef(zoom)
  useEffect(() => {
    zoomRef.current = zoom
  }, [zoom])
  useEffect(() => {
    const el = scrollBox.current
    if (!el) return
    let last = 0
    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) return
      e.preventDefault() // not the page's own zoom
      const now = Date.now()
      if (now - last < 90) return
      last = now
      const next = stepZoom(zoomRef.current, e.deltaY < 0 ? 1 : -1)
      if (next !== zoomRef.current) setZoom(next)
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  })
  // Ctrl with + - 0 in an older desktop app (zoomkeys.ts); elsewhere those keys size the whole screen.
  useEffect(() => {
    if (messages.length === 0) return
    const onZoom = (ev: Event) => {
      const { dir, at } = (ev as ZoomEvent).detail
      const next = dir === 0 ? DEFAULT_ZOOM : stepZoom(zoomRef.current, dir)
      if (at !== 'read' || (dir === 0 && next === zoomRef.current)) return
      ev.preventDefault()
      if (next === zoomRef.current) return
      zoomRef.current = next // several quick presses: each one counts
      setZoom(next)
    }
    window.addEventListener('pm-zoom', onZoom)
    return () => window.removeEventListener('pm-zoom', onZoom)
  })
  const setOpen = (fn: (prev: Set<string>) => Set<string>) => setState((s) => ({ ...s, open: fn(s.open) }))

  if (messages.length === 0 && opening)
    return (
      <section ref={paneEl} className="reader reader-opening" aria-label="Reading pane" aria-busy="true">
        {phone && <Arc live />}
        {phone && (
          <header className="ph-top ph-readtop">
            <button type="button" className="ph-ic" onClick={onBack} aria-label="Back to list">
              <Icon name="back" size={24} />
            </button>
          </header>
        )}
        <div className="reader-body" role="status" aria-label="Opening the message">
          <div className="open-skel skel-row" aria-hidden="true">
            <span className="skel-lines"><span style={{ width: '78%', height: 16 }} /></span>
          </div>
          <div className="open-skel skel-row" aria-hidden="true">
            <span className="skel-av" />
            <span className="skel-lines"><span style={{ width: '46%' }} /><span style={{ width: '30%' }} /></span>
          </div>
          <div className="open-skel skel-row" aria-hidden="true">
            <span className="skel-lines">{[92, 84, 96, 70, 0, 88, 94, 52].map((w, i) => <span key={i} style={{ width: `${w}%` }} />)}</span>
          </div>
        </div>
      </section>
    )
  if (messages.length === 0) {
    return (
      <section ref={paneEl} className="reader empty-reader" aria-label="Reading pane">
        {placeholder ?? <EmptyScene kind={empty?.kind ?? 'reader'} note={empty?.note} onRetry={empty?.onRetry} />}
      </section>
    )
  }

  /** Opening or folding: the mails below slide to their new place; the parts that appear fade in. */
  const mails = () => scrollBox.current?.querySelectorAll<HTMLElement>('.msg') ?? []
  const parts = (id: string) => [...Array.from(mails()), ...Array.from(scrollBox.current?.querySelectorAll<HTMLElement>(`.msg[data-mid="${CSS.escape(id)}"] > *`) ?? [])]
  const toggle = (id: string) =>
    glide(
      () => parts(id),
      () =>
        setOpen((prev) => {
          const next = new Set(prev)
          if (next.has(id)) next.delete(id)
          else next.add(id)
          return next
        }),
    )
  const addr = (email: string, name = '') => (
    <span
      className="addr"
      onClick={(e) => personMenu(e, { email, name })}
      onContextMenu={(e) => personMenu(e, { email, name })}
    >
      {email}
    </span>
  )
  const toggleDetails = (id: string) =>
    glide(
      () => parts(id),
      () =>
        setDetails((prev) => {
          const next = new Set(prev)
          if (next.has(id)) next.delete(id)
          else next.add(id)
          return next
        }),
    )
  const personMenu = (e: React.MouseEvent<HTMLElement> | React.KeyboardEvent<HTMLElement>, p: Person) => {
    if (e.type === 'click' && !document.getSelection()?.isCollapsed) return // the address was being selected, not pressed
    e.preventDefault()
    e.stopPropagation()
    const r = e.currentTarget.getBoundingClientRect()
    window.clearTimeout(cardTimer.current)
    setCard(null)
    setAddrMenu({ x: r.left, y: r.bottom + 4, email: p.email, name: p.name ?? '' })
  }
  const people = { onPerson: personMenu, onHover: (p: Person) => hoverOn({ name: p.name ?? '', email: p.email }), onHoverEnd: hoverOff }
  const copy = (text: string) => {
    void platform.copyText(text).then((ok) => onToast(ok ? 'Copied.' : "Couldn't copy."))
  }

  // Gmail emoji reactions are small mails of their own: shown as chips on the mail they answer, not as mails.
  // The newest mail is on top, the oldest at the bottom (Minhaj, 2026-12-28). `messages` itself stays oldest first: replies and reactions count on it.
  const shown = messages.filter((m) => !m.reaction).reverse()
  const reactionsOf = new Map<string, Reaction[]>()
  messages.forEach((r, i) => {
    if (!r.reaction) return
    const id = r.rfcInReplyTo?.replace(/[<>\s]/g, '')
    const parent = (id && shown.find((x) => x.rfcId?.replace(/[<>\s]/g, '') === id)) || [...messages.slice(0, i)].reverse().find((x) => !x.reaction)
    if (!parent) return
    reactionsOf.set(parent.id, [...(reactionsOf.get(parent.id) ?? []), { emoji: r.reaction, who: r.from.name || r.from.email, mine: r.folder === 'sent' }])
  })
  // Just pressed, not back from Gmail yet: shown at once, and taken off again if it could not be sent.
  for (const s of sending) {
    const l = reactionsOf.get(s.id) ?? []
    if (!l.some((r) => r.mine && r.emoji === s.emoji)) reactionsOf.set(s.id, [...l, { emoji: s.emoji, who: 'You', mine: true }])
  }
  const react = async (m: Message, emoji: string, from: DOMRect) => {
    if (!onReact) return
    const it = { id: m.id, emoji }
    glide(() => parts(m.id), () => setSending((l) => [...l, it]))
    flyTo(emoji, from, scrollBox.current?.querySelector<HTMLElement>(`.msg[data-mid="${CSS.escape(m.id)}"] .reaction[data-emoji="${emoji}"]`))
    if (!(await onReact(m, emoji))) glide(() => parts(m.id), () => setSending((l) => l.filter((x) => x !== it)))
  }
  const subject = messages[messages.length - 1]?.subject ?? ''
  // Nothing but a draft: it can only be gone on with. A draft among other mails has its own button, and the others are answered as always
  // (a draft at the end took Reply and Reply all away from the whole conversation, Minhaj 2026-12-28).
  // Whom Reply answers: who wrote the newest mail, or whom one's own was written to.
  const newest = [...messages].reverse().find((m) => !m.reaction && m.folder !== 'drafts')
  const other = newest?.folder === 'sent' || newest?.folder === 'scheduled' ? newest.to[0] : newest?.from
  const answerTo = other?.name || other?.email || ''
  const isDraft = messages.length > 0 && messages.every((m) => m.folder === 'drafts')
  return (
    // Keyed by the conversation: opening a different mail fades the pane in (reader-in); a new reply in the same conversation does not.
    <section ref={paneEl} key={messages[0]?.threadId ?? lastId} className="reader reader-in" aria-label="Reading pane">
      {phone && <Arc />}
      {phone ? (
        <header className="ph-top ph-readtop">
          <button type="button" className="ph-ic" onClick={onBack} aria-label="Back to list">
            <Icon name="back" size={24} />
          </button>
          <span className="grow" />
          {!isDraft && (
            <button type="button" className="ph-ic" onClick={onArchive} aria-label="Archive">
              <Icon name="archive" size={20} />
            </button>
          )}
          <button type="button" className="ph-ic" onClick={onDelete} aria-label="Delete">
            <Icon name="trash" size={20} />
          </button>
          <button type="button" className={`ph-ic${flagged ? ' on-flag' : ''}`} onClick={onFlag} aria-label={flagged ? 'Remove flag' : 'Flag'} aria-pressed={flagged}>
            <Icon name="flag" size={20} />
          </button>
          {!isDraft && (
            <button type="button" className="ph-ic" aria-label="More actions" aria-haspopup="menu" onClick={() => onMore(0, 0)}>
              <Icon name="more" size={24} />
            </button>
          )}
        </header>
      ) : (
      <header className="reader-head">
        <button type="button" className="icon-btn only-mobile" onClick={onBack} aria-label="Back to list">
          <Icon name="back" />
        </button>
        <h2>{subject}</h2>
        <div className="reader-actions">
          {where && <span className="ra-where">{where}</span>}
          <span className="ra-zoom" role="group" aria-label="Zoom the message">
            <button type="button" onClick={() => setZoom(stepZoom(zoom, -1))} disabled={zoom <= 70} aria-label="Zoom out" title="Smaller text (this mail)">
              −
            </button>
            <button type="button" className="ra-zoom-now" onClick={() => setZoom(DEFAULT_ZOOM)} aria-label={`Zoom ${zoom} percent. Reset to ${DEFAULT_ZOOM}`} title="Text at 100%">
              {zoom}%
            </button>
            <button type="button" onClick={() => setZoom(stepZoom(zoom, 1))} disabled={zoom >= 200} aria-label="Zoom in" title="Larger text (this mail)">
              +
            </button>
          </span>
          <button type="button" className={`ra-icon${finding ? ' on' : ''}`} onClick={() => setFinding((v) => !v)} aria-label="Find in this mail" aria-pressed={finding} title="Find in this mail (F4)">
            <Icon name="findReplace" size={18} />
          </button>
          <span className="ra-main">
            {!isDraft && onArchive && (
              <button type="button" className="ra-icon" onClick={onArchive} aria-label="Archive" title="Archive (E)">
                <Icon name="archive" size={18} />
              </button>
            )}
            {!isDraft && (
              <button type="button" className={`ra-icon${flagged ? ' on-flag' : ''}`} onClick={onFlag} aria-label={flagged ? 'Remove flag' : 'Flag'} aria-pressed={flagged} title={`${flagged ? 'Remove flag' : 'Flag'} (Insert)`}>
                <Icon name="flag" size={18} />
              </button>
            )}
            <button type="button" className="ra-icon" onClick={onDelete} aria-label="Delete" title="Delete (Del)">
              <Icon name="trash" size={18} />
            </button>
          {!isDraft && (
            <button
              type="button"
              className="ra-icon"
              aria-label="More actions"
              aria-haspopup="menu"
              onClick={(e) => {
                const b = e.currentTarget.getBoundingClientRect()
                onMore(Math.max(8, b.right - 230), b.bottom + 4)
              }}
            >
              <Icon name="more" size={18} />
            </button>
          )}
          </span>
        </div>
      </header>
      )}
      {banner && (
        <div className="reader-banner" role="status">
          <span className="grow">{banner.text}</span>
          {banner.actions.map((x) => (
            <button key={x.label} type="button" className="link" onClick={x.onClick}>
              {x.label}
            </button>
          ))}
        </div>
      )}
      {card && personInfo && (
        <SenderCard
          key={`${card.email} ${card.anchor.left} ${card.anchor.top}`}
          person={card}
          anchor={card.anchor}
          info={personInfo(card.email)}
          onEnter={() => window.clearTimeout(cardTimer.current)}
          onLeave={hoverOff}
          onClose={() => setCard(null)}
          onCopy={(t) => copy(t)}
          onMail={(e) => {
            setCard(null)
            onMailTo?.(e)
          }}
          onSearch={(e) => {
            setCard(null)
            onSearchFor?.(`from:${e}`)
          }}
          onRef={(r) => {
            setCard(null)
            onSearchFor?.(r)
          }}
        />
      )}
      {finding && <ReaderFind root={scrollBox} watch={`${lastId}|${[...open].join(',')}|${darkMail}`} onClose={() => setFinding(false)} />}
      <div className="reader-body">
      <div className="reader-scroll" tabIndex={-1} ref={scrollBox}>
      <div className="reader-zoom" style={{ zoom: phone ? undefined : zoom / 100 }}>
        {phone && (
          <h2 className="ph-subject" dir="auto">
            {subject || '(no subject)'}
          </h2>
        )}
        {shown.length > 1 && (
          <div className="reader-all">
            <span>{shown.length} messages</span>
            {shown.every((m) => open.has(m.id)) ? (
              <button type="button" className="link" onClick={() => glide(mails, () => setOpen(first))}>
                Close older mails
              </button>
            ) : (
              <button type="button" className="link" onClick={() => glide(mails, () => setOpen(() => new Set(shown.map((m) => m.id))))}>
                Open all
              </button>
            )}
          </div>
        )}
        {shown.map((m) => {
          const expanded = open.has(m.id)
          return (
            <article key={m.id} data-mid={m.id} className={`msg${expanded ? ' open' : ''}`}>
              {/* The whole line folds the mail with the mouse; for the keyboard and screen readers the arrow at its end is the button. */}
              <div
                className="msg-head"
                onClick={(e) => {
                  // Picking or copying an address or words from the header must not fold the mail.
                  if ((e.target as HTMLElement).closest('.addr')) return
                  if (!document.getSelection()?.isCollapsed) return
                  if (phone && shown.length === 1) return
                  toggle(m.id)
                }}
              >
                <span className="sc-hover" onMouseEnter={hoverOn(m.from)} onMouseLeave={hoverOff}>
                  <SenderAvatar email={m.from.email} name={m.from.name} size={expanded ? (phone ? 40 : 44) : 32} />
                </span>
                {expanded ? (
                  <span className="grow msg-who">
                    <span className="msg-line">
                      <strong className="sc-hover" onMouseEnter={hoverOn(m.from)} onMouseLeave={hoverOff}>{m.from.name}</strong>
                      {m.folder === 'drafts' && !isDraft && <span className="draft-tag">Draft</span>}
                      {m.unsubscribe && onUnsubscribe && (
                        <button type="button" className="unsub-btn" onClick={(e) => { e.stopPropagation(); onUnsubscribe(m) }}>
                          <Icon name="unsubscribe" size={13} /> Unsubscribe
                        </button>
                      )}
                      <small className="msg-date">{phone ? formatShortDate(m.date) : formatFullDate(m.date)}</small>
                    </span>
                    <small className="msg-mail">
                      &lt;{addr(m.from.email, m.from.name)}&gt;
                    </small>
                    <RecipientLine m={m} mine={mine} open={details.has(m.id)} onToggle={() => toggleDetails(m.id)} {...people} />
                    <ReactionChips list={reactionsOf.get(m.id) ?? []} />
                  </span>
                ) : (
                  /* Folded: one slim line, like a list row: who, the start of what they wrote, when. */
                  <span className="grow msg-who msg-folded">
                    <strong>{m.from.name}</strong>
                    {m.folder === 'drafts' && !isDraft && <span className="draft-tag">Draft</span>}
                    <span className="msg-snip">{m.body.replace(/\s+/g, ' ').slice(0, 140)}</span>
                    <small className="msg-date">{phone ? formatShortDate(m.date) : formatFullDate(m.date)}</small>
                  </span>
                )}
                {!(phone && expanded) && (m.attachments.length > 0 || m.hasAttachments) && <Icon name="clip" size={14} />}
                {expanded && !isDraft && m.folder !== 'drafts' && onReact && <ReactButton mine={(reactionsOf.get(m.id) ?? []).filter((r) => r.mine).map((r) => r.emoji)} onReact={(e, from) => void react(m, e, from)} />}
                {phone && expanded && shown.length > 1 && m.folder !== 'drafts' && (
                  <button
                    type="button"
                    className="msg-chev"
                    aria-label={`More actions for the message from ${m.from.name}`}
                    aria-haspopup="menu"
                    onClick={(e) => {
                      e.stopPropagation()
                      onMoreMsg(m, 0, 0)
                    }}
                  >
                    <Icon name="more" size={18} />
                  </button>
                )}
                {!(phone && shown.length === 1) && (
                <button
                  type="button"
                  className="msg-chev"
                  aria-expanded={expanded}
                  aria-label={`${expanded ? 'Fold' : 'Open'} the mail from ${m.from.name || m.from.email}`}
                  title={expanded ? 'Fold this mail' : 'Open this mail'}
                  onClick={(e) => {
                    e.stopPropagation()
                    toggle(m.id)
                  }}
                >
                  <Icon name="chevron" size={14} />
                </button>
                )}
              </div>
              {expanded && (
                <>
                  {details.has(m.id) && <MailDetails m={m} mine={mine} {...people} onCopyAll={(xs) => copy(xs.map((p) => (p.name && p.name !== p.email ? `${p.name} <${p.email}>` : p.email)).join('; '))} />}
                  {m.folder === 'drafts' && !isDraft && (
                    <div className="draft-go">
                      <button type="button" className="btn" onClick={() => onEditDraft(m)}>
                        <Icon name="draft" size={16} /> Continue editing
                      </button>
                    </div>
                  )}
                  {shown.length > 1 && m.folder !== 'drafts' && !phone && (
                    <div className="msg-actions" role="toolbar" aria-label={`Actions for the message from ${m.from.name}`}>
                      <button type="button" data-tone="blue" onClick={() => onReplyTo(false, m)} aria-label={`Reply to ${m.from.name}`}>
                        <Icon name="reply" size={15} /> Reply
                      </button>
                      <button type="button" data-tone="blue" onClick={() => onReplyTo(true, m)} aria-label={`Reply all to ${m.from.name}`}>
                        <Icon name="replyAll" size={15} /> Reply all
                      </button>
                      <button type="button" data-tone="blue" onClick={() => onForwardMsg(m)} aria-label={`Forward the message from ${m.from.name}`}>
                        <Icon name="forward" size={15} /> Forward
                      </button>
                      <button
                        type="button"
                        data-tone="gray"
                        aria-label={`More actions for the message from ${m.from.name}`}
                        aria-haspopup="menu"
                        onClick={(e) => {
                          const b = e.currentTarget.getBoundingClientRect()
                          onMoreMsg(m, Math.max(8, b.right - 230), b.bottom + 4)
                        }}
                      >
                        <Icon name="more" size={15} />
                      </button>
                    </div>
                  )}
                  {m.folder === 'junk' && (
                    <div className="sender-note junk" role="note">
                      <Icon name="junk" size={15} tone="orange" />
                      <span className="grow">In Junk Email. Pictures are off. Check before opening links or files.</span>
                      {onNotJunk && (
                        <button type="button" className="btn small" onClick={() => onNotJunk(m)}>
                          Not junk
                        </button>
                      )}
                    </div>
                  )}
                  {looksLikeUs(m) && (
                    <div className="sender-note danger" role="alert">
                      <Icon name="warn" size={15} tone="red" />
                      <span className="grow">
                        Careful: the name says Pivot, but this came from <strong>{m.from.email}</strong>, outside Pivot.
                      </span>
                    </div>
                  )}
                  {isBlockedSender(m.from.email) && m.folder !== 'junk' && (
                    <div className="sender-note" role="note">
                      <Icon name="block" size={15} tone="red" />
                      <span className="grow">You blocked {m.from.email}.</span>
                    </div>
                  )}
                  <AttachmentBar attachments={m.attachments} zipName={`${m.subject} attachments`} onToast={onToast} onForwardWith={onForwardWith} />
                  {m.calendar && invite && <InviteCard m={m} load={invite.load} onAnswer={invite.answer} onSave={invite.save} />}
                  {translations?.[m.id] && (
                    <TranslationBox
                      t={translations[m.id] as Translation}
                      onClose={() => onTranslation?.(m, 'close')}
                      onOriginalLang={(() => {
                        const t = translations[m.id]
                        const other = t && t !== 'busy' && 'to' in t ? (t.to === 'en' ? 'ar' : 'en') : ''
                        return other && t && t !== 'busy' && 'from' in t && t.from !== other ? () => onTranslation?.(m, other) : undefined
                      })()}
                    />
                  )}
                  <MessageBody msg={m} darkMail={darkMail} />
                </>
              )}
            </article>
          )
        })}
      </div>
      </div>
      </div>
      {!phone && (
        <div className="reader-foot" role="toolbar" aria-label="Answer">
          {isDraft ? (
            <button type="button" className="primary" onClick={() => onEditDraft()}>
              <Icon name="draft" size={16} /> Continue editing
            </button>
          ) : (
            <>
              <button type="button" className="ra-reply primary" onClick={onReply} aria-label="Reply" title="Reply (R)">
                <Icon name="reply" size={16} /> <span className="ra-label">Reply</span>
              </button>
              <button type="button" className="ra-reply" onClick={onReplyAll} aria-label="Reply all" title="Reply all">
                <Icon name="replyAll" size={16} /> <span className="ra-label">Reply all</span>
              </button>
              <button type="button" className="ra-reply" onClick={onForward} aria-label="Forward" title="Forward">
                <Icon name="forward" size={16} /> <span className="ra-label">Forward</span>
              </button>
            </>
          )}
        </div>
      )}
      {phone && (
        <nav className="ph-reply" aria-label="Answer">
          {isDraft ? (
            <button type="button" onClick={() => onEditDraft()}>
              <Icon name="draft" size={18} /> Continue editing
            </button>
          ) : (
            <>
              <button type="button" className="ph-answer" onClick={onReply} aria-label="Reply">
                <Icon name="reply" size={18} />
                <span dir="auto">{answerTo ? `Reply to ${answerTo}…` : 'Reply…'}</span>
              </button>
              <button type="button" className="ph-round" onClick={onReplyAll} aria-label="Reply all">
                <Icon name="replyAll" size={20} />
              </button>
              <button type="button" className="ph-round" onClick={onForward} aria-label="Forward">
                <Icon name="forward" size={20} />
              </button>
            </>
          )}
        </nav>
      )}
      {addrMenu &&
        createPortal(
          <ContextMenu
            x={addrMenu.x}
            y={addrMenu.y}
            onClose={() => setAddrMenu(null)}
            entries={[
              { type: 'head', label: addrMenu.email },
              ...(onMailTo ? [{ type: 'item' as const, label: 'New mail to this person', icon: 'compose' as const, onSelect: () => onMailTo(addrMenu.email) }] : []),
              ...(onSearchFor ? [{ type: 'item' as const, label: 'Find mail from this person', icon: 'search' as const, onSelect: () => onSearchFor(`from:${addrMenu.email}`) }] : []),
              { type: 'item', label: 'Copy address', icon: 'copy', onSelect: () => copy(addrMenu.email) },
              ...(addrMenu.name && addrMenu.name !== addrMenu.email ? [{ type: 'item' as const, label: 'Copy name and address', icon: 'copy' as const, onSelect: () => copy(`${addrMenu.name} <${addrMenu.email}>`) }] : []),
            ]}
          />,
          document.body,
        )}
    </section>
  )
}
