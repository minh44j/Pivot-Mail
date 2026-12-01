import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import type { Message } from '../types'
import { SenderAvatar } from './SenderAvatar'
import { Icon } from './Icon'
import { formatListTime } from '../util'

interface Target {
  email: string
  name: string
  rect: DOMRect
}

const REF = /\bP[ST]\d{7}\b/g

/** Everything in memory about one sender: how many mails, the latest few, and the Pivot reference numbers in their subjects. */
export function aboutSender(messages: readonly Message[], email: string) {
  const e = email.toLowerCase()
  const mine = messages.filter((m) => m.from.email.toLowerCase() === e).sort((a, b) => (a.date < b.date ? 1 : -1))
  const refs: string[] = []
  for (const m of mine) for (const r of m.subject.match(REF) ?? []) if (!refs.includes(r)) refs.push(r)
  return { count: mine.length, latest: mine.slice(0, 3), refs: refs.slice(0, 4) }
}

/**
 * A small card that opens when the mouse rests on a sender's name (any element carrying data-sender-email): logo, name, address,
 * how many mails they have sent, their latest subjects and reference numbers, and two quick actions. Mouse only (touch has no hover);
 * closes on leaving, scrolling, a click elsewhere or Esc. One listener on the document serves every list row and the reader.
 */
export function SenderCard({ messages, onCompose, onSearch }: { messages: readonly Message[]; onCompose: (email: string, name: string) => void; onSearch: (email: string) => void }) {
  const [t, setT] = useState<Target | null>(null)
  const [shown, setShown] = useState(false)
  const timer = useRef(0)
  /** After an action the pointer is left over whatever moved under it: no new card until the pointer really moves. */
  const quiet = useRef<{ x: number; y: number } | null>(null)
  const card = useRef<HTMLDivElement>(null)
  const [pos, setPos] = useState<{ left: number; top: number } | null>(null)

  useEffect(() => {
    const clear = () => window.clearTimeout(timer.current)
    const close = (delay = 0) => {
      clear()
      timer.current = window.setTimeout(() => {
        setShown(false)
        timer.current = window.setTimeout(() => setT(null), 160)
      }, delay)
    }
    const over = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return
      const q = quiet.current
      if (q) {
        if (Math.hypot(e.clientX - q.x, e.clientY - q.y) < 12) return
        quiet.current = null
      }
      const el = (e.target as Element | null)?.closest?.('[data-sender-email]') as HTMLElement | null
      if (el) {
        const email = el.dataset.senderEmail ?? ''
        clear()
        if (!email) return
        timer.current = window.setTimeout(() => {
          setPos(null)
          setT({ email, name: el.dataset.senderName ?? '', rect: el.getBoundingClientRect() })
          setShown(true)
        }, 450)
      } else if ((e.target as Element | null)?.closest?.('.sender-card')) {
        clear() // moving onto the card keeps it open
        setShown(true)
      }
    }
    const out = (e: PointerEvent) => {
      const to = e.relatedTarget as Element | null
      if (to?.closest?.('.sender-card')) return
      const from = (e.target as Element | null)?.closest?.('[data-sender-email],.sender-card')
      if (from) close(from.classList.contains('sender-card') ? 200 : 160)
    }
    const away = () => close(0)
    const key = (e: KeyboardEvent) => e.key === 'Escape' && close(0)
    document.addEventListener('pointerover', over)
    document.addEventListener('pointerout', out)
    document.addEventListener('pointerdown', away, true)
    document.addEventListener('scroll', away, true)
    document.addEventListener('keydown', key)
    return () => {
      clear()
      document.removeEventListener('pointerover', over)
      document.removeEventListener('pointerout', out)
      document.removeEventListener('pointerdown', away, true)
      document.removeEventListener('scroll', away, true)
      document.removeEventListener('keydown', key)
    }
  }, [])

  const about = useMemo(() => (t ? aboutSender(messages, t.email) : null), [messages, t])

  // Place under the name (above it when there is no room), kept inside the window.
  useEffect(() => {
    if (!t || !card.current) return
    const w = card.current.offsetWidth
    const h = card.current.offsetHeight
    const left = Math.max(8, Math.min(t.rect.left, window.innerWidth - w - 8))
    const below = t.rect.bottom + 6
    const top = below + h > window.innerHeight - 8 ? Math.max(8, t.rect.top - h - 6) : below
    setPos({ left, top })
  }, [t, about])

  if (!t || !about) return null
  const act = (f: () => void) => (e: React.MouseEvent) => {
    quiet.current = { x: e.clientX, y: e.clientY }
    setShown(false)
    setT(null)
    f()
  }
  return createPortal(
    <div
      ref={card}
      className={`sender-card${shown && pos ? ' on' : ''}`}
      role="dialog"
      aria-label={`About ${t.name || t.email}`}
      style={{ left: pos?.left ?? 0, top: pos?.top ?? 0, visibility: pos ? 'visible' : 'hidden' }}
    >
      <div className="sc-head">
        <SenderAvatar email={t.email} name={t.name} size={44} />
        <div className="sc-who">
          <strong>{t.name || t.email}</strong>
          <span>{t.email}</span>
        </div>
      </div>
      <div className="sc-count">{about.count === 0 ? 'No mails from them in this view' : `${about.count} mail${about.count === 1 ? '' : 's'} from them`}</div>
      {about.refs.length > 0 && (
        <div className="sc-refs" aria-label="Reference numbers">
          {about.refs.map((r) => (
            <span key={r}>{r}</span>
          ))}
        </div>
      )}
      {about.latest.length > 0 && (
        <ul className="sc-latest">
          {about.latest.map((m) => (
            <li key={m.id}>
              <span className="sc-s">{m.subject || '(no subject)'}</span>
              <span className="sc-t">{formatListTime(m.date)}</span>
            </li>
          ))}
        </ul>
      )}
      <div className="sc-actions">
        <button type="button" className="btn" onClick={act(() => onCompose(t.email, t.name))}>
          <Icon name="compose" size={14} /> New mail
        </button>
        <button type="button" className="btn" onClick={act(() => onSearch(t.email))}>
          <Icon name="search" size={14} /> Their mails
        </button>
      </div>
    </div>,
    document.body,
  )
}
