import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import type { Message } from '../types'
import { ANSWER_WORD, parseInvite } from '../ics'
import type { Answer, Invite } from '../ics'
import { Icon } from './Icon'

export const REACTIONS = ['👍', '❤️', '🎉', '😆', '😮', '😢', '🙏'] as const

export interface Reaction {
  emoji: string
  who: string
  mine: boolean
}

/** The reactions on a mail (Gmail emoji reactions; Minhaj 2026-12-08), under the names at its top. */
export function ReactionChips({ list }: { list: Reaction[] }) {
  const groups = new Map<string, Reaction[]>()
  for (const r of list) groups.set(r.emoji, [...(groups.get(r.emoji) ?? []), r])
  if (groups.size === 0) return null
  return (
    <span className="reactions">
      {[...groups].map(([emoji, rs]) => (
        <span key={emoji} data-emoji={emoji} className={`reaction${rs.some((r) => r.mine) ? ' mine' : ''}`} title={rs.map((r) => r.who).join(', ')}>
          <span aria-hidden="true">{emoji}</span> {rs.length}
          <span className="sr-only">{`${emoji} from ${rs.map((r) => r.who).join(', ')}`}</span>
        </span>
      ))}
    </span>
  )
}

/** The smiley at the top right of a mail, and the row of emojis it opens. `from` is where the chosen emoji was, for its flight. */
export function ReactButton({ mine, onReact }: { mine: string[]; onReact: (emoji: string, from: DOMRect) => void }) {
  const [pick, setPick] = useState<DOMRect | null>(null)
  const button = useRef<HTMLButtonElement>(null)
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!pick) return
    const close = (e: Event) => !(e.target instanceof Node && button.current?.contains(e.target)) && setPick(null)
    const key = (e: KeyboardEvent) => {
      const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
      if (e.key !== 'Escape' && !step) return
      e.preventDefault()
      e.stopPropagation()
      if (!step) {
        setPick(null)
        button.current?.focus()
        return
      }
      const all = Array.from(box.current?.querySelectorAll<HTMLButtonElement>('button:not(:disabled)') ?? [])
      all[(all.indexOf(document.activeElement as HTMLButtonElement) + step + all.length) % all.length]?.focus()
    }
    box.current?.querySelector<HTMLButtonElement>('button:not(:disabled)')?.focus({ preventScroll: true })
    window.addEventListener('mousedown', close)
    window.addEventListener('scroll', close, true)
    window.addEventListener('keydown', key, true)
    return () => {
      window.removeEventListener('mousedown', close)
      window.removeEventListener('scroll', close, true)
      window.removeEventListener('keydown', key, true)
    }
  }, [pick])
  return (
    <>
      <button
        ref={button}
        type="button"
        className="react-add"
        aria-label="React"
        title="React"
        aria-haspopup="menu"
        aria-expanded={pick !== null}
        onClick={(e) => {
          e.stopPropagation() // the line around it folds the mail
          const r = e.currentTarget.getBoundingClientRect()
          setPick((p) => (p ? null : r))
        }}
      >
        <Icon name="emoji" size={18} />
      </button>
      {pick &&
        createPortal(
          <div ref={box} className="react-pick" role="menu" aria-label="Reactions" style={{ left: Math.max(8, Math.min(pick.right - 294, window.innerWidth - 302)), top: pick.bottom + 6 }} onMouseDown={(e) => e.stopPropagation()} onClick={(e) => e.stopPropagation()}>
            {REACTIONS.map((x, i) => (
              <button
                key={x}
                type="button"
                role="menuitem"
                aria-label={mine.includes(x) ? `You reacted ${x}` : `React ${x}`}
                disabled={mine.includes(x)}
                style={{ animationDelay: `${i * 18}ms` }}
                onClick={(e) => {
                  const from = e.currentTarget.getBoundingClientRect()
                  setPick(null)
                  onReact(x, from)
                }}
              >
                {x}
              </button>
            ))}
          </div>,
          document.body,
        )}
    </>
  )
}

/** The meeting card for a mail that carries an invitation: what, when, where, who, and the answer buttons. */
export function InviteCard({ m, load, onAnswer, onSave }: { m: Message; load: (m: Message) => Promise<string | null>; onAnswer: (m: Message, inv: Invite, a: Answer) => Promise<boolean>; onSave: (m: Message, text: string, inv: Invite) => void }) {
  const [state, setState] = useState<{ text: string; inv: Invite } | null | 'loading' | 'none'>('loading')
  const [sent, setSent] = useState<Answer | null>(null)
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    let alive = true
    void load(m).then((t) => {
      if (!alive) return
      const inv = t ? parseInvite(t) : null
      setState(inv && t ? { text: t, inv } : 'none')
    })
    return () => {
      alive = false
    }
  }, [m.id, m.calendar?.text, m.calendar?.attachmentId]) // eslint-disable-line react-hooks/exhaustive-deps
  if (state === 'loading' || state === 'none' || !state) return null
  const { inv, text } = state
  const cancelled = inv.method === 'CANCEL' || inv.status === 'CANCELLED'
  const isRequest = inv.method === 'REQUEST' && !cancelled
  const answer = async (a: Answer) => {
    setBusy(true)
    const ok = await onAnswer(m, inv, a)
    setBusy(false)
    if (ok) setSent(a)
  }
  return (
    <div className={`invite-card${cancelled ? ' cancelled' : ''}`} role="group" aria-label="Meeting">
      <div className="inv-top">
        <span className="inv-icon">
          <Icon name="calendar" size={18} tone={cancelled ? 'red' : 'blue'} />
        </span>
        <div className="inv-what">
          <strong>{cancelled ? `Cancelled: ${inv.summary}` : inv.summary}</strong>
          {inv.when && <span>{inv.when}</span>}
          {inv.location && <span>{inv.location}</span>}
          {inv.organizer && <small>Organiser: {inv.organizer.name || inv.organizer.email}</small>}
        </div>
      </div>
      <div className="inv-actions">
        {isRequest &&
          (sent ? (
            <span className="inv-sent">
              <Icon name="check" size={14} tone="green" /> {ANSWER_WORD[sent]} · answer sent
            </span>
          ) : (
            (['ACCEPTED', 'TENTATIVE', 'DECLINED'] as Answer[]).map((a) => (
              <button key={a} type="button" className={`inv-btn ${a.toLowerCase()}`} disabled={busy} onClick={() => void answer(a)}>
                {a === 'ACCEPTED' ? 'Accept' : a === 'TENTATIVE' ? 'Tentative' : 'Decline'}
              </button>
            ))
          ))}
        <button type="button" className="inv-btn plain" onClick={() => onSave(m, text, inv)}>
          <Icon name="download" size={14} /> Add to calendar
        </button>
      </div>
    </div>
  )
}
