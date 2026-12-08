import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Icon } from './Icon'
import { SenderAvatar } from './SenderAvatar'
import { addBlocked, addSafe, isBlockedSender, isOwnDomain, isSafeSender, removeBlocked, removeSafe, useTrust } from '../trust'
import { formatFullDate } from '../util'

/** What the app knows about a person from the mail it holds. */
export interface PersonInfo {
  count: number
  last?: string
  /** Pivot reference numbers (PS… / PT…) in the subjects of mail with this person, newest first */
  refs: string[]
}

interface Props {
  person: { name: string; email: string }
  anchor: DOMRect
  info: PersonInfo
  onMail: (email: string) => void
  onSearch: (email: string) => void
  onRef: (ref: string) => void
  onCopy: (text: string) => void
  onEnter: () => void
  onLeave: () => void
}

/**
 * The sender card (Outlook's contact card; Minhaj 2026-12-08): shown when the pointer rests on a sender in the reading pane.
 * Who they are, their company, how much mail there is with them, the reference numbers that mail is about, and quick actions.
 */
export function SenderCard({ person, anchor, info, onMail, onSearch, onRef, onCopy, onEnter, onLeave }: Props) {
  useTrust()
  const box = useRef<HTMLDivElement>(null)
  const [pos, setPos] = useState<{ left: number; top: number }>({ left: anchor.left, top: anchor.bottom + 6 })
  useLayoutEffect(() => {
    const el = box.current
    if (!el) return
    const w = el.offsetWidth
    const h = el.offsetHeight
    const left = Math.max(8, Math.min(anchor.left, window.innerWidth - w - 8))
    const below = anchor.bottom + 6
    const top = below + h > window.innerHeight - 8 ? Math.max(8, anchor.top - h - 6) : below
    setPos({ left, top })
  }, [anchor])
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onLeave()
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }, [onLeave])

  const e = person.email
  const domain = e.split('@')[1] ?? ''
  const ours = isOwnDomain(e)
  const blocked = isBlockedSender(e)
  const safe = isSafeSender(e)
  return createPortal(
    <div ref={box} className="sender-card" role="dialog" aria-label={`Contact card: ${person.name || e}`} style={{ left: pos.left, top: pos.top }} onMouseEnter={onEnter} onMouseLeave={onLeave}>
      <div className="sc-top">
        <SenderAvatar email={e} name={person.name} size={48} />
        <div className="sc-who">
          <strong>{person.name || e}</strong>
          <button type="button" className="sc-mail" onClick={() => onCopy(e)} title="Copy address">
            {e}
          </button>
          <small>{ours ? 'Pivot colleague' : domain ? `${domain} · outside Pivot` : ''}</small>
        </div>
      </div>
      <div className="sc-facts">
        <span>
          <b>{info.count}</b> mail{info.count === 1 ? '' : 's'} with you here
        </span>
        {info.last && <span>Last: {formatFullDate(info.last)}</span>}
      </div>
      {info.refs.length > 0 && (
        <div className="sc-refs" aria-label="Reference numbers">
          {info.refs.slice(0, 6).map((r) => (
            <button key={r} type="button" className="sc-ref" onClick={() => onRef(r)} title={`Search ${r}`}>
              {r}
            </button>
          ))}
        </div>
      )}
      <div className="sc-actions">
        <button type="button" onClick={() => onMail(e)}>
          <Icon name="compose" size={14} tone="blue" /> New mail
        </button>
        <button type="button" onClick={() => onSearch(e)}>
          <Icon name="search" size={14} tone="purple" /> Their mail
        </button>
        <button type="button" onClick={() => onCopy(e)}>
          <Icon name="copy" size={14} /> Copy
        </button>
      </div>
      {!ours && (
        <div className="sc-trust">
          <button type="button" onClick={() => (safe ? removeSafe(e) : addSafe(e))} aria-pressed={safe}>
            <Icon name="safe" size={14} tone="green" /> {safe ? 'Safe sender' : 'Mark safe'}
          </button>
          <button type="button" onClick={() => (blocked ? removeBlocked(e) : addBlocked(e))} aria-pressed={blocked}>
            <Icon name="block" size={14} tone="red" /> {blocked ? 'Unblock' : 'Block'}
          </button>
        </div>
      )}
    </div>,
    document.body,
  )
}
