import { useEffect, useRef, useState } from 'react'
import type { Account, Signature } from '../types'
import { signatureBody, signatureHtml } from '../richtext'
import { Icon } from './Icon'
import { SignatureEditor } from './SignatureEditor'

const newId = () => `sig-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`
/** The official ones come from Pivot OS and are kept up to date from there: they are shown, never edited here. */
const official = (g: Signature): boolean => g.id.startsWith('os-')
const title = (g: Signature): string => g.name.trim() || 'Untitled'

/**
 * Signatures, one mailbox at a time (Minhaj, 2026-12-30: "should be easier … proper simple layout"): which one is used, then the
 * signatures themselves as they look. One is opened to be edited; its name stands in one place only.
 */
export function SignatureSet(props: { accounts: Account[]; onChange: (accountId: string, list: Signature[], newId: string, replyId: string) => void }) {
  const [boxId, setBoxId] = useState(props.accounts[0]?.id ?? '')
  const [editing, setEditing] = useState<string | null>(null)
  const [confirm, setConfirm] = useState<string | null>(null)
  const a = props.accounts.find((x) => x.id === boxId) ?? props.accounts[0]
  if (!a) return <p className="muted">Connect a mailbox first.</p>
  const list = a.signatures ?? []
  const newDefault = a.sigNew ?? ''
  const replyDefault = a.sigReply ?? ''

  const save = (next: Signature[], n = newDefault, r = replyDefault) =>
    // A default that no longer exists falls back to none.
    props.onChange(a.id, next, next.some((g) => g.id === n) ? n : '', next.some((g) => g.id === r) ? r : '')
  const change = (id: string, part: Partial<Signature>) => save(list.map((g) => (g.id === id ? { ...g, ...part } : g)))
  const add = () => {
    const names = new Set(list.map((g) => g.name))
    let i = 1
    while (names.has(i === 1 ? 'My signature' : `My signature ${i}`)) i++
    const g: Signature = { id: newId(), name: i === 1 ? 'My signature' : `My signature ${i}`, body: '' }
    // The first signature of a mailbox becomes the default for both kinds of message.
    save([...list, g], list.length === 0 ? g.id : newDefault, list.length === 0 ? g.id : replyDefault)
    setEditing(g.id)
    setConfirm(null)
  }
  const pick = (label: string, value: string, onPick: (v: string) => void) => (
    <label className="fld">
      <span>{label}</span>
      <select className="input" value={value} onChange={(e) => onPick(e.target.value)}>
        <option value="">No signature</option>
        {list.map((g) => (
          <option key={g.id} value={g.id}>
            {title(g)}
          </option>
        ))}
      </select>
    </label>
  )

  return (
    <div className="sigset">
      <div className="sigset-picks">
        <label className="fld">
          <span>Mailbox</span>
          <select
            className="input"
            value={a.id}
            onChange={(e) => {
              setBoxId(e.target.value)
              setEditing(null)
              setConfirm(null)
            }}
          >
            {props.accounts.map((x) => (
              <option key={x.id} value={x.id}>
                {x.email}
              </option>
            ))}
          </select>
        </label>
        {pick('New mail', newDefault, (v) => save(list, v, replyDefault))}
        {pick('Replies and forwards', replyDefault, (v) => save(list, newDefault, v))}
      </div>

      <ul className="sigset-list" key={a.id} aria-label={`Signatures of ${a.email}`}>
        {list.map((g) => {
          const open = editing === g.id
          return (
            <li key={g.id} className={`sigset-item${open ? ' open' : ''}`}>
              <div className="sigset-top">
                {open ? (
                  <input className="input sigset-name" value={g.name} maxLength={40} onChange={(e) => change(g.id, { name: e.target.value })} aria-label="Name of this signature" placeholder="Name" />
                ) : (
                  <strong>{title(g)}</strong>
                )}
                <span className="grow" />
                {official(g) ? (
                  <small title="Kept up to date from Pivot OS">From Pivot OS</small>
                ) : confirm === g.id ? (
                  <>
                    <button
                      type="button"
                      className="btn sm danger"
                      onClick={() => {
                        save(list.filter((x) => x.id !== g.id))
                        setEditing(null)
                        setConfirm(null)
                      }}
                    >
                      Delete
                    </button>
                    <button type="button" className="btn sm" onClick={() => setConfirm(null)}>
                      Keep
                    </button>
                  </>
                ) : (
                  <>
                    <button type="button" className="icon-btn" aria-label={`Delete ${title(g)}`} title="Delete" onClick={() => setConfirm(g.id)}>
                      <Icon name="trash" size={16} />
                    </button>
                    <button type="button" className={`btn sm${open ? ' primary' : ''}`} onClick={() => setEditing(open ? null : g.id)} aria-label={open ? 'Done' : `Edit ${title(g)}`}>
                      {open ? 'Done' : 'Edit'}
                    </button>
                  </>
                )}
              </div>
              {open ? <SignatureEditor label={title(g)} value={g.body} onChange={(v) => change(g.id, { body: v })} /> : <Preview body={g.body} />}
            </li>
          )
        })}
      </ul>
      <button type="button" className="btn sigset-add" onClick={add}>
        <Icon name="plus" size={15} /> New signature
      </button>
    </div>
  )
}

/** The signature as it goes out (cleaned like in the mail itself); nothing in it can be pressed. */
function Preview({ body }: { body: string }) {
  const box = useRef<HTMLDivElement>(null)
  const html = signatureHtml(body) && signatureBody(body)
  useEffect(() => {
    if (box.current) box.current.innerHTML = html
  }, [html])
  return html ? <div ref={box} className="sig-preview" inert /> : <p className="muted sigset-empty">Empty</p>
}
