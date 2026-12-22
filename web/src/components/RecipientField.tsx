import { useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { EMAIL_RE, bareAddress, cleanRecipient, displayName, splitRecipients, suggestContacts } from '../data/contacts'
import { Icon } from './Icon'
import { filesFromPaste } from '../pasteFiles'

interface Props {
  label: string
  /** Comma separated addresses. The text after the last separator is what is still being typed. */
  value: string
  onChange: (v: string) => void
  autoFocus?: boolean
  rightSlot?: ReactNode
  /** A person is being dragged between To, Cc and Bcc (the boxes that are hidden open for it) */
  onDragging?: (on: boolean) => void
}

/** The person being dragged, and how to take them out of the box they came from. */
let carried: { token: string; from: symbol; remove: () => void } | null = null

const SEP = /[;,\n]/

const join = (chips: string[], pending: string): string => chips.join(', ') + (chips.length > 0 ? ', ' : '') + pending

/** To, Cc and Bcc: recipient chips plus suggestions from contacts. Works from a plain string so drafts and replies stay simple. */
export function RecipientField({ label, value, onChange, autoFocus, rightSlot, onDragging }: Props) {
  const self = useRef(Symbol(label))
  const input = useRef<HTMLInputElement>(null)
  const [over, setOver] = useState(false)
  const [focused, setFocused] = useState(false)
  const [active, setActive] = useState(0)
  const [closed, setClosed] = useState(false)
  const [recents, setRecents] = useState(false)

  const { chips, pending } = useMemo(() => {
    const parts = value.split(SEP)
    const last = parts.pop() ?? ''
    return { chips: parts.map((p) => p.trim()).filter(Boolean), pending: last.replace(/^\s+/, '') }
  }, [value])

  const suggestions = useMemo(() => suggestContacts(pending, chips.map(bareAddress)), [pending, chips])
  // Suggestions open while typing, or on ArrowDown for recent contacts. They never cover the message just because the field has focus.
  const open = focused && !closed && suggestions.length > 0 && (pending.trim() !== '' || recents)
  const safeActive = Math.min(active, suggestions.length - 1)

  const setPending = (text: string) => {
    setClosed(false)
    setRecents(false)
    setActive(0)
    if (SEP.test(text)) {
      // Commas inside a quoted name ("Majeed, Anshid" <a@b.c>) are part of the name, not a new person.
      const tokens = splitRecipients(text)
      const rest = tokens.pop() ?? ''
      if (tokens.length === 0) onChange(join(chips, rest))
      else onChange(join([...chips, ...tokens.map(cleanRecipient).filter(Boolean)], rest))
    } else onChange(join(chips, text))
  }

  const choose = (email: string) => {
    setRecents(false)
    onChange(join([...chips, email], ''))
    setActive(0)
  }

  const commitPending = () => {
    if (pending.trim()) onChange(join([...chips, pending.trim()], ''))
  }

  /** Double-click: the address goes back into the box as text, to correct it. */
  const edit = (i: number) => {
    const rest = chips.filter((_, k) => k !== i)
    if (pending.trim()) rest.push(pending.trim())
    onChange(join(rest, chips[i] ?? ''))
    window.setTimeout(() => {
      input.current?.focus()
      input.current?.select()
    }, 0)
  }

  return (
    <div
      className={`field recip${over ? ' drop' : ''}`}
      onDragOver={(e) => {
        if (!carried || carried.from === self.current) return
        e.preventDefault()
        e.dataTransfer.dropEffect = 'move'
        setOver(true)
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOver(false)
      }}
      onDrop={(e) => {
        setOver(false)
        const c = carried
        if (!c || c.from === self.current) return
        e.preventDefault()
        e.stopPropagation()
        carried = null
        c.remove()
        if (!chips.some((x) => bareAddress(x).toLowerCase() === bareAddress(c.token).toLowerCase())) onChange(join([...chips, c.token], pending))
      }}
    >
      <label
        className="field-inner"
        onClick={(e) => {
          // A label presses the first button inside it: pressing a person (or the word "To") pressed the first person's × and took
          // them off the mail. Only the × itself removes; anywhere else puts the cursor in the box.
          if ((e.target as HTMLElement).closest('button, input')) return
          e.preventDefault()
          input.current?.focus()
        }}
      >
        <span>{label}</span>
        <span className="rwrap">
          {chips.map((c, i) => {
            const addr = bareAddress(c)
            const bad = !EMAIL_RE.test(addr)
            return (
              <span
                key={`${c}-${i}`}
                className={`rchip${bad ? ' bad' : ''}`}
                title={`${bad ? c : addr}\nDrag to To, Cc or Bcc. Double-click to edit.`}
                draggable
                onDragStart={(e) => {
                  e.dataTransfer.effectAllowed = 'move'
                  e.dataTransfer.setData('text/plain', c)
                  carried = { token: c, from: self.current, remove: () => onChange(join(chips.filter((_, k) => k !== i), pending)) }
                  window.setTimeout(() => onDragging?.(true), 0) // (changing the page during dragstart cancels the drag)
                }}
                onDragEnd={() => {
                  carried = null
                  onDragging?.(false)
                }}
                onDoubleClick={(e) => {
                  e.preventDefault()
                  edit(i)
                }}
              >
                <span>{bad ? c : displayName(addr)}</span>
                {bad && <span className="sr-only"> (not a valid address)</span>}
                <button type="button" aria-label={`Remove ${c}`} onMouseDown={(e) => e.preventDefault()} onClick={() => onChange(join(chips.filter((_, k) => k !== i), pending))}>
                  <Icon name="close" size={10} />
                </button>
              </span>
            )
          })}
          <input
            ref={input}
            value={pending}
            autoFocus={autoFocus}
            inputMode="email"
            role="combobox"
            aria-expanded={open}
            aria-autocomplete="list"
            aria-label={label}
            onChange={(e) => setPending(e.target.value)}
            onFocus={() => {
              setFocused(true)
              setClosed(false)
            }}
            onBlur={() => {
              setFocused(false)
              setRecents(false)
              commitPending()
            }}
            onPaste={(e) => {
              // Copied files (Finder also puts their names on the clipboard as text): the compose window attaches them.
              if (filesFromPaste(e.clipboardData)) return
              const text = e.clipboardData.getData('text/plain')
              if (SEP.test(text)) {
                e.preventDefault()
                setPending(pending + text + ',')
              }
            }}
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown' && suggestions.length > 0) {
                e.preventDefault()
                setClosed(false)
                setRecents(true)
                setActive((a) => Math.min(suggestions.length - 1, a + 1))
              } else if (e.key === 'ArrowUp' && suggestions.length > 0) {
                e.preventDefault()
                setActive((a) => Math.max(0, a - 1))
              } else if ((e.key === 'Enter' || e.key === 'Tab') && pending.trim()) {
                const pick = open ? suggestions[safeActive] : undefined
                if (pick) {
                  e.preventDefault()
                  choose(pick.email)
                } else if (e.key === 'Enter') {
                  e.preventDefault()
                  commitPending()
                }
              } else if (e.key === 'Backspace' && !pending && chips.length > 0) {
                e.preventDefault()
                onChange(join(chips.slice(0, -1), ''))
              } else if (e.key === 'Escape' && open) {
                e.preventDefault()
                e.stopPropagation()
                setClosed(true)
              }
            }}
          />
        </span>
      </label>
      {rightSlot}
      {open && (
        <ul className="recip-pop" role="listbox" aria-label={`${label} suggestions`}>
          {suggestions.map((c, i) => (
            <li key={c.email} role="option" aria-selected={i === safeActive} className={i === safeActive ? 'on' : ''} onMouseDown={(e) => e.preventDefault()} onMouseEnter={() => setActive(i)} onClick={() => choose(c.email)}>
              <span className="avatar">{c.name.slice(0, 1)}</span>
              <span className="grow">
                <strong>{c.name}</strong>
                <small>{c.email}</small>
              </span>
              {c.company && <small>{c.company}</small>}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
