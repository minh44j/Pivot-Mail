import type { MouseEvent } from 'react'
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

/** The short To / Cc / Bcc line under the sender. Pressing it shows everyone. */
export function RecipientLine({ m, mine, open, onToggle }: { m: Message; mine: readonly string[]; open: boolean; onToggle: () => void }) {
  const groups = ([['To', m.to], ['Cc', m.cc ?? []], ['Bcc', m.bcc ?? []]] as [string, Person[]][]).filter(([, xs]) => xs.length > 0)
  return (
    <button
      type="button"
      className="msg-rcpt"
      aria-expanded={open}
      title={open ? 'Hide details' : 'Show everyone on this mail'}
      onClick={(e) => {
        e.stopPropagation()
        onToggle()
      }}
    >
      <span className="msg-rcpt-text">
        {groups.length === 0 && 'Details'}
        {groups.map(([label, xs]) => (
          <span key={label} className="msg-rcpt-group">
            {label}: {peopleLine(xs, mine)}
          </span>
        ))}
      </span>
      <Icon name="chevron" size={13} />
    </button>
  )
}

/** Everyone on the mail with their full address, one person per line. A person opens the small menu (write, find mail, copy). */
export function MailDetails({ m, mine, onPerson, onCopyAll }: { m: Message; mine: readonly string[]; onPerson: (e: MouseEvent<HTMLElement>, p: Person) => void; onCopyAll: (xs: Person[]) => void }) {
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
                    <button type="button" className="md-person" aria-haspopup="menu" onClick={(e) => onPerson(e, p)} onContextMenu={(e) => onPerson(e, p)}>
                      {norm(who) !== norm(p.email) && <strong>{who}</strong>}
                      <span>{p.email}</span>
                    </button>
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
