import { useRef } from 'react'
import type { ReactNode } from 'react'
import { useGlide } from '../motion'
import { useDragAway } from '../phone/drag'
import { Icon } from './Icon'

export type NoticeKind = 'success' | 'error' | 'info' | 'progress'

export interface Notice {
  id: number
  kind: NoticeKind
  text: string
  action?: { label: string; onClick: () => void }
  /** Stays on screen until the person acts or dismisses it (an update waiting to be installed) */
  sticky?: boolean
}

interface Props {
  notices: Notice[]
  onDismiss: (id: number) => void
  /** A card that stays while something is in progress (sending) */
  lead?: ReactNode
}

/** The sign before the words: a thin line, drawn in the colour of what happened. */
export function NoticeSign({ kind }: { kind: NoticeKind }) {
  return (
    <span className="status-card-icon" aria-hidden="true">
      {kind === 'progress' ? (
        <span className="spinner" />
      ) : kind === 'info' ? (
        <Icon name="bell" size={17} />
      ) : (
        <svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
          {kind === 'success' ? <path className="draw" pathLength={1} d="M4.5 10.6l3.7 3.7 7.3-8.1" /> : <path d="M10 2.75a7.25 7.25 0 1 1 0 14.5a7.25 7.25 0 0 1 0-14.5M10 6.6v4M10 13.3v.05" />}
        </svg>
      )}
    </span>
  )
}

function Card({ n, onDismiss }: { n: Notice; onDismiss: (id: number) => void }) {
  const ref = useRef<HTMLDivElement>(null)
  const close = () => onDismiss(n.id) // (motion.ts lets it fade where it stands)
  useDragAway(ref, 'down', close) // a finger pushes it away
  // What needs an answer always shows its cross; the rest goes by itself and shows it under the mouse.
  return (
    <div ref={ref} className={`status-card ${n.kind}${n.sticky || n.kind === 'error' ? ' stays' : ''}`} role={n.kind === 'error' ? 'alert' : 'status'}>
      <NoticeSign kind={n.kind} />
      <span className="status-card-text">{n.text}</span>
      {n.action && (
        <button
          type="button"
          className="status-card-action"
          onClick={() => {
            n.action?.onClick()
            close()
          }}
        >
          {n.action.label}
        </button>
      )}
      {n.kind !== 'progress' && (
        <button type="button" className="status-card-x" aria-label="Dismiss" onClick={close}>
          <Icon name="close" size={14} />
        </button>
      )}
    </div>
  )
}

/** What just happened (sent, draft saved, not sent, synced), in a slim dark pill. Problems are announced at once and stay longer (App's timers). */
export function Notices({ notices, onDismiss, lead }: Props) {
  const stack = useGlide(`${lead ? 1 : 0}|${notices.map((n) => n.id).join()}`)
  if (notices.length === 0 && !lead) return null
  return (
    <div className="notices" ref={stack} aria-live="polite">
      {lead}
      {notices.map((n) => (
        <Card key={n.id} n={n} onDismiss={onDismiss} />
      ))}
    </div>
  )
}
