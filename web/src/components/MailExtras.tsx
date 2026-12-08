import { useEffect, useState } from 'react'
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

/** Reactions on a mail (Gmail emoji reactions; Minhaj 2026-12-08): the chips, and a button to add one. */
export function ReactionRow({ list, onReact }: { list: Reaction[]; onReact?: (emoji: string) => void }) {
  const [pick, setPick] = useState<DOMRect | null>(null)
  useEffect(() => {
    if (!pick) return
    const close = () => setPick(null)
    const key = (e: KeyboardEvent) => e.key === 'Escape' && close()
    window.addEventListener('mousedown', close)
    window.addEventListener('scroll', close, true)
    window.addEventListener('keydown', key)
    return () => {
      window.removeEventListener('mousedown', close)
      window.removeEventListener('scroll', close, true)
      window.removeEventListener('keydown', key)
    }
  }, [pick])
  const groups = new Map<string, Reaction[]>()
  for (const r of list) groups.set(r.emoji, [...(groups.get(r.emoji) ?? []), r])
  if (groups.size === 0 && !onReact) return null
  return (
    <div className="reactions">
      {[...groups].map(([emoji, rs]) => (
        <span key={emoji} className={`reaction${rs.some((r) => r.mine) ? ' mine' : ''}`} title={rs.map((r) => r.who).join(', ')}>
          <span aria-hidden="true">{emoji}</span> {rs.length}
          <span className="sr-only">{`${emoji} from ${rs.map((r) => r.who).join(', ')}`}</span>
        </span>
      ))}
      {onReact && (
        <button
          type="button"
          className="react-add"
          aria-label="React"
          title="React"
          aria-haspopup="menu"
          onClick={(e) => {
            const r = e.currentTarget.getBoundingClientRect()
            setPick((p) => (p ? null : r))
          }}
        >
          <Icon name="emoji" size={15} />
        </button>
      )}
      {pick &&
        onReact &&
        createPortal(
          <div className="react-pick" role="menu" aria-label="Reactions" style={{ left: Math.max(8, Math.min(pick.left, window.innerWidth - 290)), top: pick.bottom + 6 }} onMouseDown={(e) => e.stopPropagation()}>
            {REACTIONS.map((x) => (
              <button
                key={x}
                type="button"
                role="menuitem"
                aria-label={`React ${x}`}
                onClick={() => {
                  setPick(null)
                  onReact(x)
                }}
              >
                {x}
              </button>
            ))}
          </div>,
          document.body,
        )}
    </div>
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
