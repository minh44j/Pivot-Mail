import { useEffect, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import { fetchPerformance } from '../activity'
import { dayWord, lastActivity } from '../data/performance'
import { samplePeople } from '../data/users'
import { PEOPLE_ERRORS, changePerson, fetchPeople } from '../users'
import type { PersonRow } from '../users'
import { initials } from '../util'
import { ConfirmDialog } from './ConfirmDialog'
import { ContextMenu } from './ContextMenu'
import { Icon } from './Icon'

const CO = { scl: 'Shipping', tmc: 'Travel' } as const
type Change = { role?: 'admin' | 'staff'; status?: 'active' | 'disabled'; signOut?: true }

/**
 * The people who can sign in, administrators only: who, role, mailboxes, last active. Everything that changes a person is in the
 * "…" of their line (Minhaj, 2026-12-30: "so congested, minimal it"). `sample`: the preview, made-up people and nothing saved.
 */
export function RealUsers({ onToast, sample }: { onToast: (m: string) => void; sample?: boolean }) {
  const [people, setPeople] = useState<PersonRow[] | null>(null)
  const [you, setYou] = useState('')
  const [failed, setFailed] = useState<string | null>(null)
  const [q, setQ] = useState('')
  const [confirm, setConfirm] = useState<PersonRow | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [menu, setMenu] = useState<{ x: number; y: number; id: string } | null>(null)
  /** The day each person last used Pivot Mail (the server's own note is only the last sign-in, which can be weeks earlier). */
  const [seen, setSeen] = useState<Map<string, string>>(new Map())

  const load = () => {
    if (sample) {
      const s = samplePeople()
      setPeople(s.users)
      setYou(s.you)
      return
    }
    void fetchPeople().then((r) => {
      if (r.ok) {
        setPeople(r.data.users)
        setYou(r.data.you)
        setFailed(null)
      } else setFailed(PEOPLE_ERRORS[r.error] ?? PEOPLE_ERRORS.unavailable ?? 'Could not load the people.')
    })
  }
  useEffect(() => {
    load()
    if (sample) return
    void fetchPerformance().then((d) => {
      if (!d) return
      const m = new Map<string, string>()
      for (const [id, days] of d.days) {
        const at = lastActivity(days)
        if (at) m.set(id, at.date)
      }
      setSeen(m)
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const shown = useMemo(() => {
    const t = q.trim().toLowerCase()
    return (people ?? []).filter((p) => !t || `${p.name} ${p.email}`.toLowerCase().includes(t))
  }, [people, q])

  const apply = async (p: PersonRow, change: Change, done: string) => {
    if (sample) {
      setPeople((l) => (l ?? []).map((x) => (x.id !== p.id ? x : { ...x, ...(change.role && { role: change.role }), ...(change.status && { status: change.status }) })))
      return onToast(done)
    }
    setBusy(p.id)
    const r = await changePerson(p.id, change)
    setBusy(null)
    if (!r.ok) return onToast(PEOPLE_ERRORS[r.error] ?? PEOPLE_ERRORS.unavailable ?? 'Could not save.')
    onToast(done)
    load()
  }

  const lastDay = (u: PersonRow): string => {
    const signIn = u.lastSeenAt ? new Date(u.lastSeenAt).toLocaleDateString('en-CA') : ''
    const used = seen.get(u.id) ?? ''
    const at = used > signIn ? used : signIn
    return at ? dayWord(at) : 'Never'
  }
  const target = menu ? (people ?? []).find((u) => u.id === menu.id) : undefined

  return (
    <section className="card" aria-labelledby="h-users">
      <div className="users-bar">
        <h2 id="h-users" className="card-title">
          Users and roles
          {people && <small>{people.length}</small>}
        </h2>
        <input type="search" className="input users-q" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Find a person" aria-label="Find a person" />
      </div>

      {failed && (
        <p className="signin-error" role="alert">
          {failed}
        </p>
      )}
      {!people && !failed && (
        <p className="muted" role="status">
          Loading the people…
        </p>
      )}

      {people && (
        <>
          <div className="users-head" aria-hidden="true">
            <span>Name</span>
            <span>Role</span>
            <span>Mailboxes</span>
            <span>Last active</span>
            <span />
          </div>
          <ul className="users-list" aria-label="Users">
            {shown.map((u) => {
              const me = u.id === you
              const off = u.status === 'disabled'
              const who = u.name || u.email
              const n = u.mailboxes.length
              return (
                <li key={u.id} className={`user ${off ? 'disabled' : 'active'}`}>
                  <div className="user-id">
                    <span className="avatar" aria-hidden="true" data-tone={u.company === 'tmc' ? 'teal' : 'blue'}>
                      {initials(who) || '?'}
                    </span>
                    <div className="user-text">
                      <strong>
                        {who}
                        {me && <em> (you)</em>}
                      </strong>
                      <small title={u.email}>{u.email}</small>
                    </div>
                  </div>
                  <span className={`user-role${u.role === 'admin' ? ' admin' : ''}`}>{u.role === 'admin' ? 'Administrator' : 'Staff'}</span>
                  <span className="user-fact" title={u.mailboxes.map((m) => m.email).join('\n') || undefined}>
                    {n === 0 ? '–' : n}
                    <i>{n === 1 ? ' mailbox' : ' mailboxes'}</i>
                  </span>
                  <span className="user-fact">{off ? <b>Turned off</b> : lastDay(u)}</span>
                  {!me && (
                    <button
                      type="button"
                      className="icon-btn user-more"
                      aria-label={`Change ${who}`}
                      aria-haspopup="menu"
                      disabled={busy === u.id}
                      onClick={(e) => {
                        const r = e.currentTarget.getBoundingClientRect()
                        setMenu({ x: r.right - 240, y: r.bottom + 4, id: u.id })
                      }}
                    >
                      <Icon name="more" />
                    </button>
                  )}
                </li>
              )
            })}
            {shown.length === 0 && <li className="empty-row">{people.length === 0 ? 'Nobody has signed in yet.' : `No one matches “${q}”.`}</li>}
          </ul>
          <p className="muted users-foot">Anyone with a pivotscl.com or pivottmc.com account can sign in. They start as Staff.</p>
        </>
      )}

      {/* on the page itself: Settings moves as it opens, and a menu inside it would stand in the wrong place */}
      {menu && target && createPortal(
        <ContextMenu
          x={menu.x}
          y={menu.y}
          onClose={() => setMenu(null)}
          entries={(() => {
            const who = target.name || target.email
            if (target.status === 'disabled') return [{ type: 'item', label: 'Turn on access', icon: 'check', onSelect: () => void apply(target, { status: 'active' }, `${who} can sign in again`) }]
            return [
              { type: 'head', label: `${who} · ${CO[target.company]}` },
              target.role === 'admin'
                ? { type: 'item', label: 'Make staff', icon: 'users', disabled: target.roleLocked, onSelect: () => void apply(target, { role: 'staff' }, `${who} is now staff`) }
                : { type: 'item', label: 'Make administrator', icon: 'users', onSelect: () => void apply(target, { role: 'admin' }, `${who} is now an administrator`) },
              { type: 'item', label: 'Sign out everywhere', icon: 'signout', onSelect: () => void apply(target, { signOut: true }, `${who} is signed out on every device`) },
              { type: 'sep' },
              { type: 'item', label: 'Turn off access…', icon: 'block', danger: true, onSelect: () => setConfirm(target) },
            ]
          })()}
        />,
        document.body,
      )}
      {confirm && (
        <ConfirmDialog
          title="Turn off access"
          confirm="Turn off"
          danger
          onClose={() => setConfirm(null)}
          onConfirm={() => {
            const p = confirm
            setConfirm(null)
            void apply(p, { status: 'disabled' }, `${p.name || p.email} can no longer sign in`)
          }}
        >
          {confirm.name || confirm.email} is signed out at once and cannot sign in until you turn them on again. Their mail, their Google account and the cases they opened are not touched.
        </ConfirmDialog>
      )}
    </section>
  )
}
