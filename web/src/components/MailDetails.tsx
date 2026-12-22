import type { KeyboardEvent, MouseEvent, ReactNode } from 'react'
import type { Message, Person } from '../types'
import { displayName } from '../data/contacts'
import { formatFullDate } from '../util'
import { Icon } from './Icon'

const norm = (e: string) => e.trim().toLowerCase()

/** The name to show for a person: "You" for our own mailboxes, the name in the mail, a known contact's name, else the address. */
export function personLabel(p: Person, mine: readonly string[]): string {
  if (mine.some((m) => norm(m) === norm(p.email))) return 'You'
  const name = p.name?.trim()
  return name && norm(name) !== norm(p.email) ? name : displayName(p.email)
}

const MAX_NAMES = 3
/** "You, Hana Yusuf, Sara and 4 more" */
export function peopleLine(xs: readonly Person[], mine: readonly string[]): string {
  const names = xs.map((p) => personLabel(p, mine))
  if (names.length <= MAX_NAMES + 1) return names.join(', ')
  return `${names.slice(0, MAX_NAMES).join(', ')} and ${names.length - MAX_NAMES} more`
}

export interface PersonHandlers {
  /** Pressed or right-clicked: the person's menu */
  onPerson: (e: MouseEvent<HTMLElement> | KeyboardEvent<HTMLElement>, p: Person) => void
  /** The pointer rests on a person: their card */
  onHover?: (p: Person) => (e: MouseEvent<HTMLElement>) => void
  onHoverEnd?: () => void
}

/**
 * A person on a mail. Not a real <button>: words inside a button cannot be selected, and an address is there to be copied. Pressing
 * opens the menu, resting on it shows the card, dragging over it selects the text.
 */
function PersonText({ p, className, children, onPerson, onHover, onHoverEnd }: PersonHandlers & { p: Person; className: string; children: ReactNode }) {
  return (
    <span
      role="button"
      tabIndex={0}
      aria-haspopup="menu"
      className={className}
      onClick={(e) => onPerson(e, p)}
      onContextMenu={(e) => onPerson(e, p)}
      onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && onPerson(e, p)}
      onMouseEnter={onHover?.(p)}
      onMouseLeave={onHoverEnd}
    >
      {children}
    </span>
  )
}

/** The short To / Cc / Bcc line under the sender. A name opens that person's menu; the label, "4 more" or the arrow shows everyone. */
export function RecipientLine({ m, mine, open, onToggle, ...on }: { m: Message; mine: readonly string[]; open: boolean; onToggle: () => void } & PersonHandlers) {
  const groups = ([['To', m.to], ['Cc', m.cc ?? []], ['Bcc', m.bcc ?? []]] as [string, Person[]][]).filter(([, xs]) => xs.length > 0)
  return (
    <span
      className="msg-rcpt"
      onClick={(e) => {
        e.stopPropagation()
        if (document.getSelection()?.isCollapsed ?? true) onToggle()
      }}
    >
      <span className="msg-rcpt-text">
        {groups.length === 0 && 'Details'}
        {groups.map(([label, xs]) => {
          const few = xs.length <= MAX_NAMES + 1 ? xs : xs.slice(0, MAX_NAMES)
          return (
            <span key={label} className="msg-rcpt-group">
              {label}:{' '}
              {few.map((p, i) => (
                <span key={`${p.email}${i}`}>
                  {i > 0 && ', '}
                  <PersonText p={p} className="rcpt-name" {...on}>
                    {personLabel(p, mine)}
                  </PersonText>
                </span>
              ))}
              {few.length < xs.length && ` and ${xs.length - few.length} more`}
            </span>
          )
        })}
      </span>
      <button type="button" className="msg-rcpt-more" aria-expanded={open} aria-label={open ? 'Hide details' : 'Show everyone on this mail'}>
        <Icon name="chevron" size={13} />
      </button>
    </span>
  )
}

/** Everyone on the mail with their full address, one person per line. A person opens the small menu (write, find mail, copy). */
export function MailDetails({ m, mine, onCopyAll, ...on }: { m: Message; mine: readonly string[]; onCopyAll: (xs: Person[]) => void } & PersonHandlers) {
  const replyTo = (m.replyTo ?? []).filter((p) => norm(p.email) !== norm(m.from.email))
  const rows = ([['From', [m.from]], ['Reply to', replyTo], ['To', m.to], ['Cc', m.cc ?? []], ['Bcc', m.bcc ?? []]] as [string, Person[]][]).filter(([, xs]) => xs.length > 0)
  return (
    <dl className="msg-details">
      {rows.map(([label, xs]) => (
        <div key={label} className="md-row">
          <dt>{label}</dt>
          <dd>
            <ul className="md-people">
              {xs.map((p, i) => {
                const who = personLabel(p, mine)
                return (
                  <li key={`${p.email}${i}`}>
                    <PersonText p={p} className="md-person" {...on}>
                      {norm(who) !== norm(p.email) && <strong>{who}</strong>}
                      <span>{p.email}</span>
                    </PersonText>
                  </li>
                )
              })}
            </ul>
            {xs.length > 1 && (
              <button type="button" className="link md-copy" onClick={() => onCopyAll(xs)}>
                Copy all {xs.length}
              </button>
            )}
          </dd>
        </div>
      ))}
      <div className="md-row">
        <dt>Date</dt>
        <dd className="md-date">{formatFullDate(m.date)}</dd>
      </div>
    </dl>
  )
}
