import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import type { Attachment, Message, Person } from '../types'
import { formatFullDate } from '../util'
import { SenderAvatar } from './SenderAvatar'
import { AttachmentBar } from './AttachmentBar'
import { Icon } from './Icon'
import { EmptyState } from './EmptyState'
import { MessageBody } from './MessageBody'
import { ReaderFind } from './ReaderFind'
import { SenderCard } from './SenderCard'
import { MailDetails, RecipientLine } from './MailDetails'
import { InviteCard, ReactionRow } from './MailExtras'
import { TranslationBox } from './ReadTools'
import type { Reaction } from './MailExtras'
import type { Answer, Invite } from '../ics'
import type { PersonInfo } from './SenderCard'
import { platform } from '../platform'
import { isBlockedSender, isOwnDomain, looksLikeUs, useTrust } from '../trust'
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
  onUnread: () => void
  flagged: boolean
  unread: boolean
  onEditDraft: () => void
  onMore: (x: number, y: number) => void
  onReplyTo: (all: boolean, m: Message) => void
  onForwardMsg: (m: Message) => void
  onMoreMsg: (m: Message, x: number, y: number) => void
  banner?: { text: string; actions: { label: string; onClick: () => void }[] }
  /** Shown instead of "Select a message to read" (for example the case page) */
  placeholder?: React.ReactNode
  onPrint?: () => void
  onPopout?: () => void
  /** Junk Email: move the conversation back to the Inbox */
  onNotJunk?: (m: Message) => void
  onUnsubscribe?: (m: Message) => void
  /** The sender card: what is known about a person, and its actions */
  personInfo?: (email: string) => PersonInfo
  onMailTo?: (email: string) => void
  onSearchFor?: (q: string) => void
  /** The person's own mailboxes: shown as "You" */
  mine?: string[]
  onReact?: (m: Message, emoji: string) => void
  translations?: Record<string, { text: string; from: string; to: string } | 'busy'>
  /** 'close' hides the translation; a language code translates again into it */
  onTranslation?: (m: Message, act: string) => void
  /** Meeting invitations: read the invitation, send the answer, save it as a calendar file */
  invite?: { load: (m: Message) => Promise<string | null>; answer: (m: Message, inv: Invite, a: Answer) => Promise<boolean>; save: (m: Message, text: string, inv: Invite) => void }
}

export function ReadingPane({ messages, onReply, onReplyAll, onForward, onBack, onToast, onForwardWith, onDelete, onFlag, onUnread, flagged, unread, onEditDraft, onMore, onReplyTo, onForwardMsg, onMoreMsg, banner, placeholder, onPrint, onPopout, onNotJunk, onUnsubscribe, personInfo, onMailTo, onSearchFor, onReact, invite, translations, onTranslation, mine = [] }: Props) {
  useTrust()
  const lastId = [...messages].reverse().find((m) => !m.reaction)?.id ?? messages[messages.length - 1]?.id ?? ''
  // An address in the header can be selected, copied, or right-clicked for a small menu (as in Outlook).
  const [addrMenu, setAddrMenu] = useState<{ x: number; y: number; email: string; name: string } | null>(null)
  // Mails whose full list of people (From, To, Cc, Bcc) is open.
  const [details, setDetails] = useState<Set<string>>(new Set())
  useEffect(() => {
    if (!addrMenu) return
    const close = () => setAddrMenu(null)
    const key = (e: KeyboardEvent) => e.key === 'Escape' && close()
    window.addEventListener('mousedown', close)
    window.addEventListener('blur', close)
    window.addEventListener('scroll', close, true)
    window.addEventListener('keydown', key)
    return () => {
      window.removeEventListener('mousedown', close)
      window.removeEventListener('blur', close)
      window.removeEventListener('scroll', close, true)
      window.removeEventListener('keydown', key)
    }
  }, [addrMenu])
  // Reset expansion when the conversation changes, derived during render (no effect).
  const [state, setState] = useState<{ key: string; open: Set<string> }>({ key: lastId, open: new Set([lastId]) })
  if (state.key !== lastId) setState({ key: lastId, open: new Set([lastId]) })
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
  // The sender card: opens when the pointer rests on a sender a moment, stays while the pointer is on the card.
  const [card, setCard] = useState<{ name: string; email: string; anchor: DOMRect } | null>(null)
  const cardTimer = useRef(0)
  const hoverOn = (p: { name: string; email: string }) => (e: React.MouseEvent) => {
    if (!personInfo || !p.email) return
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect()
    window.clearTimeout(cardTimer.current)
    cardTimer.current = window.setTimeout(() => setCard({ ...p, anchor: r }), 380)
  }
  const hoverOff = () => {
    window.clearTimeout(cardTimer.current)
    cardTimer.current = window.setTimeout(() => setCard(null), 220)
  }
  useEffect(() => () => window.clearTimeout(cardTimer.current), [])
  // Dark background for mail (Outlook's sun / moon), remembered on this computer.
  const [darkMail, setDarkMailState] = useState(() => platform.storage.get('pm.darkMail') === '1')
  const setDarkMail = (v: boolean) => {
    setDarkMailState(v)
    platform.storage.set('pm.darkMail', v ? '1' : '0')
  }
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
  const setOpen = (fn: (prev: Set<string>) => Set<string>) => setState((s) => ({ ...s, open: fn(s.open) }))

  if (messages.length === 0) {
    return (
      <section className="reader empty-reader" aria-label="Reading pane">
        {placeholder ?? <EmptyState kind="reader" text="Select a message to read" />}
      </section>
    )
  }

  const toggle = (id: string) =>
    setOpen((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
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
    setDetails((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  const personMenu = (e: React.MouseEvent<HTMLElement>, p: Person) => {
    if (e.type === 'click' && !document.getSelection()?.isCollapsed) return // the address was being selected, not pressed
    e.preventDefault()
    e.stopPropagation()
    const r = e.currentTarget.getBoundingClientRect()
    setAddrMenu({ x: Math.max(8, Math.min(r.left, window.innerWidth - 240)), y: r.bottom + 210 > window.innerHeight ? Math.max(8, r.top - 200) : r.bottom + 4, email: p.email, name: p.name ?? '' })
  }
  const copy = (text: string) => {
    setAddrMenu(null)
    void platform.copyText(text).then((ok) => onToast(ok ? 'Copied.' : "Couldn't copy."))
  }

  // Gmail emoji reactions are small mails of their own: shown as chips on the mail they answer, not as mails.
  const shown = messages.filter((m) => !m.reaction)
  const reactionsOf = new Map<string, Reaction[]>()
  messages.forEach((r, i) => {
    if (!r.reaction) return
    const id = r.rfcInReplyTo?.replace(/[<>\s]/g, '')
    const parent = (id && shown.find((x) => x.rfcId?.replace(/[<>\s]/g, '') === id)) || [...messages.slice(0, i)].reverse().find((x) => !x.reaction)
    if (!parent) return
    reactionsOf.set(parent.id, [...(reactionsOf.get(parent.id) ?? []), { emoji: r.reaction, who: r.from.name || r.from.email, mine: r.folder === 'sent' }])
  })
  const subject = messages[messages.length - 1]?.subject ?? ''
  const isDraft = messages[messages.length - 1]?.folder === 'drafts'
  return (
    // Keyed by the conversation: opening a different mail fades the pane in (reader-in); a new reply in the same conversation does not.
    <section key={messages[0]?.threadId ?? lastId} className="reader reader-in" aria-label="Reading pane">
      <header className="reader-head">
        <button type="button" className="icon-btn only-mobile" onClick={onBack} aria-label="Back to list">
          <Icon name="back" />
        </button>
        <h2>{subject}</h2>
        <div className="reader-actions">
          {/* Reply, Reply all and Forward on the subject row, where the eye already is (Minhaj 2026-11-22; they were at the very
              bottom of the conversation). The words hide when the pane is narrow; the names stay for screen readers. */}
          {!isDraft && (
            <>
              <button type="button" className="ra-reply" onClick={onReply} aria-label="Reply" title="Reply">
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
          {isDraft && (
            <button type="button" className="primary" onClick={onEditDraft}>
              <Icon name="draft" size={16} /> Continue editing
            </button>
          )}
          <span className="ra-zoom" role="group" aria-label="Zoom the message">
            <button type="button" onClick={() => setZoom(stepZoom(zoom, -1))} disabled={zoom <= 70} aria-label="Zoom out" title="Zoom out">
              −
            </button>
            <button type="button" className="ra-zoom-now" onClick={() => setZoom(DEFAULT_ZOOM)} aria-label={`Zoom ${zoom} percent. Reset to ${DEFAULT_ZOOM}`} title="Reset zoom">
              {zoom}%
            </button>
            <button type="button" onClick={() => setZoom(stepZoom(zoom, 1))} disabled={zoom >= 200} aria-label="Zoom in" title="Zoom in">
              +
            </button>
          </span>
          <button type="button" className={`ra-icon${finding ? ' on' : ''}`} onClick={() => setFinding((v) => !v)} aria-label="Find in this mail" aria-pressed={finding} title="Find in this mail (F4)">
            <Icon name="findReplace" size={18} />
          </button>
          <button type="button" className="ra-icon" onClick={() => setDarkMail(!darkMail)} aria-label={darkMail ? 'Light background for mail' : 'Dark background for mail'} aria-pressed={darkMail} title={darkMail ? 'Light background for mail' : 'Dark background for mail'}>
            <Icon name={darkMail ? 'sun' : 'moon'} size={18} />
          </button>
          {onPopout && (
            <button type="button" className="ra-icon" onClick={onPopout} aria-label="Open in a new window">
              <Icon name="popout" size={18} />
            </button>
          )}
          {onPrint && (
            <button type="button" className="ra-icon" onClick={onPrint} aria-label="Print">
              <Icon name="print" size={18} />
            </button>
          )}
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
          <span className="reader-touch">
            <button type="button" onClick={onDelete} aria-label="Delete">
              <Icon name="trash" size={18} tone="red" />
            </button>
            <button type="button" onClick={onFlag} aria-label={flagged ? 'Remove flag' : 'Flag'} aria-pressed={flagged}>
              <Icon name="flag" size={18} tone="orange" />
            </button>
            <button type="button" onClick={onUnread} aria-label={unread ? 'Mark as read' : 'Mark as unread'}>
              <Icon name="eye" size={18} tone="blue" />
            </button>
          </span>
        </div>
      </header>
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
          person={card}
          anchor={card.anchor}
          info={personInfo(card.email)}
          onEnter={() => window.clearTimeout(cardTimer.current)}
          onLeave={() => setCard(null)}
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
      <div className="reader-zoom" style={{ zoom: zoom / 100 }}>
        {shown.length > 1 && (
          <div className="reader-all">
            <span>{shown.length} messages</span>
            {shown.every((m) => open.has(m.id)) ? (
              <button type="button" className="link" onClick={() => setOpen(() => new Set([lastId]))}>
                Close older mails
              </button>
            ) : (
              <button type="button" className="link" onClick={() => setOpen(() => new Set(shown.map((m) => m.id)))}>
                Open all
              </button>
            )}
          </div>
        )}
        {shown.map((m) => {
          const expanded = open.has(m.id)
          return (
            <article key={m.id} className={`msg${expanded ? ' open' : ''}`}>
              <div
                role="button"
                tabIndex={0}
                className="msg-head"
                aria-expanded={expanded}
                onKeyDown={(e) => {
                  if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) {
                    e.preventDefault()
                    toggle(m.id)
                  }
                }}
                onClick={(e) => {
                  // Picking or copying an address or words from the header must not fold the mail.
                  if ((e.target as HTMLElement).closest('.addr')) return
                  if (!document.getSelection()?.isCollapsed) return
                  toggle(m.id)
                }}
              >
                <span className="sc-hover" onMouseEnter={hoverOn(m.from)} onMouseLeave={hoverOff}>
                  <SenderAvatar email={m.from.email} name={m.from.name} size={expanded ? 44 : 32} />
                </span>
                {expanded ? (
                  <span className="grow msg-who">
                    <span className="msg-line">
                      <strong className="sc-hover" onMouseEnter={hoverOn(m.from)} onMouseLeave={hoverOff}>{m.from.name}</strong>
                      {m.from.email && !isOwnDomain(m.from.email) && m.folder !== 'sent' && m.folder !== 'drafts' && (
                        <span className="tag-outside" title={`From outside Pivot: ${m.from.email}`}>
                          Outside
                        </span>
                      )}
                      {m.unsubscribe && onUnsubscribe && (
                        <button type="button" className="unsub-btn" onClick={(e) => { e.stopPropagation(); onUnsubscribe(m) }}>
                          <Icon name="unsubscribe" size={13} /> Unsubscribe
                        </button>
                      )}
                      <small className="msg-date">{formatFullDate(m.date)}</small>
                    </span>
                    <small className="msg-mail">
                      &lt;{addr(m.from.email, m.from.name)}&gt;
                    </small>
                    <RecipientLine m={m} mine={mine} open={details.has(m.id)} onToggle={() => toggleDetails(m.id)} />
                  </span>
                ) : (
                  /* Folded: one slim line, like a list row: who, the start of what they wrote, when. */
                  <span className="grow msg-who msg-folded">
                    <strong>{m.from.name}</strong>
                    <span className="msg-snip">{m.body.replace(/\s+/g, ' ').slice(0, 140)}</span>
                    <small className="msg-date">{formatFullDate(m.date)}</small>
                  </span>
                )}
                {(m.attachments.length > 0 || m.hasAttachments) && <Icon name="clip" size={14} />}
                <span className="msg-chev" aria-hidden="true">
                  <Icon name="chevron" size={14} />
                </span>
              </div>
              {expanded && (
                <>
                  {details.has(m.id) && <MailDetails m={m} mine={mine} onPerson={personMenu} onCopyAll={(xs) => copy(xs.map((p) => (p.name && p.name !== p.email ? `${p.name} <${p.email}>` : p.email)).join('; '))} />}
                  {messages.length > 1 && !isDraft && (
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
                  <MessageBody msg={m} darkMail={darkMail} />
                  {translations?.[m.id] && (
                    <TranslationBox
                      t={translations[m.id] as NonNullable<Props['translations']>[string]}
                      onClose={() => onTranslation?.(m, 'close')}
                      onOriginalLang={(() => {
                        const t = translations[m.id]
                        return t && t !== 'busy' ? () => onTranslation?.(m, t.to === 'en' ? 'ar' : 'en') : undefined
                      })()}
                    />
                  )}
                  {!isDraft && m.folder !== 'drafts' && <ReactionRow list={reactionsOf.get(m.id) ?? []} onReact={onReact ? (e) => onReact(m, e) : undefined} />}
                </>
              )}
            </article>
          )
        })}
      </div>
      </div>
      </div>
      {addrMenu &&
        createPortal(
          <div className="ctx addr-menu" role="menu" style={{ left: addrMenu.x, top: addrMenu.y, zIndex: 90 }} onMouseDown={(e) => e.stopPropagation()}>
            {onMailTo && (
              <button type="button" role="menuitem" onClick={() => { setAddrMenu(null); onMailTo(addrMenu.email) }}>
                New mail to this person
              </button>
            )}
            {onSearchFor && (
              <button type="button" role="menuitem" onClick={() => { setAddrMenu(null); onSearchFor(`from:${addrMenu.email}`) }}>
                Find mail from this person
              </button>
            )}
            <button type="button" role="menuitem" onClick={() => copy(addrMenu.email)}>
              Copy address
            </button>
            {addrMenu.name && addrMenu.name !== addrMenu.email && (
              <button type="button" role="menuitem" onClick={() => copy(`${addrMenu.name} <${addrMenu.email}>`)}>
                Copy name and address
              </button>
            )}
          </div>,
          document.body,
        )}
    </section>
  )
}
