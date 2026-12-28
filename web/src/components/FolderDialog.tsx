import { usePhoneBack } from '../phone/back'
import { useEffect, useMemo, useRef, useState } from 'react'
import { flat, folderTree, isInside, parentOf } from '../folderTree'
import { Icon } from './Icon'

export type FolderDialogState =
  | { mode: 'new'; accountId: string; inside?: string }
  | { mode: 'rename'; accountId: string; name: string }
  | { mode: 'delete'; accountId: string; name: string }

const RESERVED = ['inbox', 'archive', 'drafts', 'sent', 'deleted items', 'deleted', 'cases']
/** Gmail's own limit for the whole name, with the folders it stands in */
const LONGEST = 225

interface Props {
  state: FolderDialogState
  accountName: string
  existing: string[]
  count: number
  /** A real mailbox: these are Gmail's own folders */
  gmail?: boolean
  onSubmit: (name: string) => void
  onClose: () => void
}

/** Create, rename, move and delete folders. A folder can stand inside another one, as in Gmail. */
export function FolderDialog({ state, accountName, existing, count, gmail, onSubmit, onClose }: Props) {
  usePhoneBack(onClose)
  const was = useMemo(() => {
    if (state.mode === 'new') return { inside: state.inside ?? '', name: '' }
    const inside = parentOf(state.name, new Set(existing))
    return { inside, name: inside ? state.name.slice(inside.length + 1) : state.name }
  }, [state, existing])
  const [value, setValue] = useState(state.mode === 'rename' ? was.name : '')
  const [inside, setInside] = useState(was.inside)
  const [error, setError] = useState('')
  const input = useRef<HTMLInputElement>(null)

  useEffect(() => {
    input.current?.focus()
    input.current?.select()
  }, [])

  const within = state.mode === 'new' ? 0 : existing.filter((x) => isInside(x, state.name)).length
  /** Where it can stand: anywhere but in itself */
  const places = useMemo(() => flat(folderTree(existing)).filter((n) => state.mode === 'new' || (n.path !== state.name && !isInside(n.path, state.name))), [existing, state])

  const submit = () => {
    if (state.mode === 'delete') return onSubmit(state.name)
    if (state.mode === 'rename' && value === was.name && inside === was.inside) return onClose()
    const v = value.trim().replace(/\s+/g, ' ')
    if (!v) return setError('Enter a folder name')
    // (a name that already had one keeps it: it stands on its own because the folder before the "/" is not there)
    if (v.includes('/') && !(state.mode === 'rename' && was.name.includes('/'))) return setError('Names cannot contain /. Choose a folder under “Inside” instead.')
    if (v.split('/').some((x) => !x.trim())) return setError('Enter a folder name')
    const path = inside ? `${inside}/${v}` : v
    if (path.length > LONGEST) return setError('This name is too long for Gmail')
    const others = existing.filter((x) => state.mode !== 'rename' || x !== state.name)
    if ((!inside && RESERVED.includes(v.toLowerCase())) || others.some((x) => x.toLowerCase() === path.toLowerCase())) return setError('A folder with this name already exists')
    onSubmit(path)
  }

  const title = state.mode === 'new' ? 'New folder' : state.mode === 'rename' ? 'Rename or move folder' : within > 0 ? `Delete ${within + 1} folders` : 'Delete folder'
  return (
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <form
        className="modal small"
        role="dialog"
        aria-modal="true"
        aria-labelledby="fd-title"
        onSubmit={(e) => {
          e.preventDefault()
          submit()
        }}
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            e.stopPropagation()
            onClose()
          }
        }}
      >
        <div className="modal-head">
          <h2 id="fd-title">{title}</h2>
          <button type="button" className="icon-btn" style={{ display: 'inline-grid' }} onClick={onClose} aria-label="Close">
            <Icon name="close" />
          </button>
        </div>
        <div className="modal-body">
          {state.mode === 'delete' ? (
            <p>
              Delete <strong>{was.name}</strong>
              {within > 0 && (
                <>
                  {' '}
                  and the <strong>{within} folder{within === 1 ? '' : 's'} inside it</strong>
                </>
              )}{' '}
              from {accountName}
              {gmail ? ', also in Gmail' : ''}? No mail is deleted. The label is removed from {count} message{count === 1 ? '' : 's'}, and they stay where they are (Inbox, Sent, Archive).
            </p>
          ) : (
            <>
              <label className="fld">
                <span>Name in {accountName}</span>
                <input ref={input} value={value} onChange={(e) => (setValue(e.target.value), setError(''))} aria-invalid={Boolean(error)} autoComplete="off" maxLength={LONGEST} />
                {error && <em className="err">{error}</em>}
              </label>
              {places.length > 0 && (
                <label className="fld">
                  <span>Inside</span>
                  <select value={inside} onChange={(e) => (setInside(e.target.value), setError(''))}>
                    <option value="">No folder (at the top)</option>
                    {places.map((n) => (
                      <option key={n.path} value={n.path}>
                        {'\u2003'.repeat(n.depth) + n.name}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              {state.mode === 'rename' && (within > 0 || gmail) && (
                <p className="muted">
                  {[within > 0 ? `The ${within === 1 ? 'folder' : `${within} folders`} inside move${within === 1 ? 's' : ''} along.` : '', gmail ? 'This changes the folder in Gmail too, for everyone who uses this mailbox.' : ''].filter(Boolean).join(' ')}
                </p>
              )}
            </>
          )}
          <div className="modal-actions">
            <button type="button" className="btn" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className={`btn primary${state.mode === 'delete' ? ' danger' : ''}`} autoFocus={state.mode === 'delete'}>
              {state.mode === 'new' ? 'Create' : state.mode === 'rename' ? 'Save' : title}
            </button>
          </div>
        </div>
      </form>
    </div>
  )
}
