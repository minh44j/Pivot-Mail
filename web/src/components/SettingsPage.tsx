import { addBlocked, addSafe, blockedSenders, picturePref, removeBlocked, removeSafe, safeSenders, setPicturePref, useTrust } from '../trust'
import type { PicturePref } from '../trust'
import { useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import type { Account, Colour, Density, PaneLayout, Signature } from '../types'
import { COLOURS } from '../data/colours'
import type { Template } from '../data/templates'
import { mergeColours } from '../settings'
import { DEFAULT_FONT, DEFAULT_SIZE, FONTS, SIZES, fontStack } from '../composeFont'
import type { ComposeFont } from '../composeFont'
import { playSound, setSoundPrefs, soundPrefs, type SoundKind } from '../sounds'
import { UNDO_CHOICES, setUndoSeconds, undoSeconds } from '../sendPrefs'
import { useBack } from '../phone/back'
import { useWide } from '../wide'
import { lookOf } from '../themes'
import type { Look } from '../themes'
import { Icon } from './Icon'
import { ThemePick } from './ThemePick'

import { RealUsers } from './RealUsers'
import { SignatureSet } from './SignatureSet'
import { UsersPanel } from './UsersPanel'
import { PROBLEMS } from '../problems'
import type { Problem } from '../problems'

type Section = 'general' | 'look' | 'signatures' | 'templates' | 'colours' | 'users' | 'problems'

interface Props {
  /** Opens on this section */
  at?: Section
  look: Look
  onLook: (l: Look) => void
  dark: boolean
  onDark: (v: boolean) => void
  role: 'admin' | 'staff'
  accounts: Account[]
  onSignatures: (accountId: string, list: Signature[], newId: string, replyId: string) => void
  templates: Template[]
  onSaveTemplate: (t: Template) => void
  onDeleteTemplate: (id: string) => void
  colourNames: Partial<Record<Colour, string>>
  onColourName: (c: Colour, name: string) => void
  onResetColours: () => void
  threaded: boolean
  onThreaded: (v: boolean) => void
  pane: PaneLayout
  onPane: (p: PaneLayout) => void
  density: Density
  onDensity: (d: Density) => void
  font: ComposeFont
  onFont: (f: ComposeFont) => void
  logos: boolean
  onLogos: (v: boolean) => void
  showSmart: boolean
  onShowSmart: (v: boolean) => void
  notifications: NotificationPermission | 'unsupported'
  onEnableNotifications: () => void
  /** Real sign-in is used (not the preview): the Users section shows the real people */
  signedIn?: boolean
  /** Signed-in use only: the person's own job title */
  title?: string
  onTitle: (t: string) => Promise<boolean>
  city: string
  onCity: (v: string) => void
  onBack: () => void
  sim: Problem | null
  onSim: (p: Problem | null) => void
  onToast: (m: string) => void
}

const SECTIONS: { id: Section; label: string }[] = [
  { id: 'general', label: 'General' },
  { id: 'look', label: 'Theme' },
  { id: 'signatures', label: 'Signatures' },
  { id: 'templates', label: 'Templates' },
  { id: 'colours', label: 'Colour categories' },
  { id: 'users', label: 'Users and roles' },
  { id: 'problems', label: 'Problem states' },
]

function Switch(props: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button type="button" role="switch" aria-checked={props.checked} aria-label={props.label} className={`switch${props.checked ? ' on' : ''}`} onClick={() => props.onChange(!props.checked)}>
      <span />
    </button>
  )
}

function SoundSwitches() {
  const [prefs, setPrefs] = useState(soundPrefs)
  const items: { k: SoundKind; label: string }[] = [
    { k: 'mail', label: 'New mail' },
    { k: 'send', label: 'Send' },
    { k: 'delete', label: 'Delete' },
  ]
  return (
    <div className="sound-set">
      {items.map(({ k, label }) => (
        <label key={k} className="sound-row">
          <span>{label}</span>
          <button type="button" className="link" onClick={() => playSound(k, true)} aria-label={`Play the ${label} sound`}>
            Play
          </button>
          <Switch
            checked={prefs[k]}
            label={`${label} sound`}
            onChange={(v) => {
              const next = { ...prefs, [k]: v }
              setPrefs(next)
              setSoundPrefs(next)
              if (v) playSound(k, true)
            }}
          />
        </label>
      ))}
    </div>
  )
}

function UndoSendPick() {
  const [n, setN] = useState(undoSeconds)
  return (
    <select className="input" aria-label="Undo send" value={n} onChange={(e) => { const v = Number(e.target.value); setN(v); setUndoSeconds(v) }}>
      {UNDO_CHOICES.map((c) => (
        <option key={c} value={c}>
          {c === 0 ? 'Off (sends at once)' : `${c} seconds`}
        </option>
      ))}
    </select>
  )
}

function PicturesPick() {
  useTrust()
  return (
    <select className="input" aria-label="Pictures in mail" value={picturePref()} onChange={(e) => setPicturePref(e.target.value as PicturePref)}>
      <option value="always">Always show</option>
      <option value="ask">Ask for new senders</option>
    </select>
  )
}

/** Safe or blocked senders: the list, each with Remove, and a box to add one (an address or "@domain.com"). */
function SenderList({ kind }: { kind: 'safe' | 'blocked' }) {
  useTrust()
  const [v, setV] = useState('')
  const list = kind === 'safe' ? safeSenders() : blockedSenders()
  const add = () => {
    const x = v.trim().toLowerCase()
    if (!/^(@[^\s@]+\.[^\s@]+|[^\s@]+@[^\s@]+\.[^\s@]+)$/.test(x)) return
    if (kind === 'safe') addSafe(x)
    else addBlocked(x)
    setV('')
  }
  return (
    <div className="sender-list">
      {list.length === 0 ? <small>None yet.</small> : (
        <ul>
          {list.map((x) => (
            <li key={x}>
              <span className="grow">{x}</span>
              <button type="button" className="link" onClick={() => (kind === 'safe' ? removeSafe(x) : removeBlocked(x))} aria-label={`Remove ${x}`}>
                Remove
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="sender-add">
        <input className="input" value={v} placeholder="name@company.com or @company.com" aria-label={kind === 'safe' ? 'Add a safe sender' : 'Add a blocked sender'} onChange={(e) => setV(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && add()} />
        <button type="button" className="btn" onClick={add}>
          Add
        </button>
      </div>
    </div>
  )
}

function Row(props: { title: string; hint?: string; children: ReactNode }) {
  return (
    <div className="srow">
      <div className="grow">
        <div className="srow-title">{props.title}</div>
        {props.hint && <small>{props.hint}</small>}
      </div>
      {props.children}
    </div>
  )
}

function Segmented<T extends string>(props: { value: T; options: { id: T; label: string }[]; onChange: (v: T) => void; label: string }) {
  return (
    <div className="seg" role="group" aria-label={props.label}>
      {props.options.map((o) => (
        <button key={o.id} type="button" className={props.value === o.id ? 'on' : ''} aria-pressed={props.value === o.id} onClick={() => props.onChange(o.id)}>
          {o.label}
        </button>
      ))}
    </div>
  )
}

/* ---------- templates ---------- */
function TemplateEditor(props: { initial: Template; categories: string[]; isAdmin: boolean; onSave: (t: Template) => void; onCancel: () => void }) {
  const [t, setT] = useState<Template>(props.initial)
  const [errors, setErrors] = useState<Record<string, string>>({})

  const save = () => {
    const e: Record<string, string> = {}
    if (!t.name.trim()) e.name = 'Give the template a name'
    if (!t.category.trim()) e.category = 'Choose or type a category'
    if (!t.body.trim()) e.body = 'The template needs some text'
    setErrors(e)
    if (Object.keys(e).length === 0) props.onSave({ ...t, name: t.name.trim(), category: t.category.trim() })
  }

  return (
    <form
      className="tpl-form"
      onSubmit={(e) => {
        e.preventDefault()
        save()
      }}
      noValidate
    >
      <label className="fld">
        <span>Name</span>
        <input value={t.name} onChange={(e) => setT({ ...t, name: e.target.value })} aria-invalid={Boolean(errors.name)} autoFocus />
        {errors.name && <em className="err">{errors.name}</em>}
      </label>
      <div className="fld-row">
        <label className="fld">
          <span>Category</span>
          <input list="tpl-cats" value={t.category} onChange={(e) => setT({ ...t, category: e.target.value })} aria-invalid={Boolean(errors.category)} />
          <datalist id="tpl-cats">
            {props.categories.map((c) => (
              <option key={c} value={c} />
            ))}
          </datalist>
          {errors.category && <em className="err">{errors.category}</em>}
        </label>
        <div className="fld">
          <span id="tpl-scope">Who can use it</span>
          <div className="opts" role="radiogroup" aria-labelledby="tpl-scope">
            <button type="button" role="radio" aria-checked={t.scope !== 'shared'} className={`opt${t.scope !== 'shared' ? ' on' : ''}`} onClick={() => setT({ ...t, scope: 'personal' })}>
              Only me
            </button>
            <button type="button" role="radio" aria-checked={t.scope === 'shared'} disabled={!props.isAdmin} className={`opt${t.scope === 'shared' ? ' on' : ''}`} onClick={() => setT({ ...t, scope: 'shared' })}>
              Whole team
            </button>
          </div>
          {!props.isAdmin && <small>Only administrators can share templates.</small>}
        </div>
      </div>
      <label className="fld">
        <span>Subject (optional)</span>
        <input value={t.subject} onChange={(e) => setT({ ...t, subject: e.target.value })} />
      </label>
      <label className="fld">
        <span>Message</span>
        <textarea rows={10} value={t.body} onChange={(e) => setT({ ...t, body: e.target.value })} aria-invalid={Boolean(errors.body)} />
        {errors.body && <em className="err">{errors.body}</em>}
        <small>
          Use <code>{'{{client}}'}</code>, <code>{'{{route}}'}</code> or <code>{'{{sender}}'}</code> as placeholders. Unknown placeholders become [bracketed] fields to fill in by hand.
        </small>
      </label>
      <div className="modal-actions">
        <button type="submit" className="btn primary">
          Save template
        </button>
        <button type="button" className="btn" onClick={props.onCancel}>
          Cancel
        </button>
      </div>
    </form>
  )
}

function TitleRow({ title, onSave }: { title: string; onSave: (t: string) => Promise<boolean> }) {
  const [v, setV] = useState(title)
  const [state, setState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle')
  const save = async () => {
    if (v.trim() === title) return
    setState('saving')
    setState((await onSave(v)) ? 'saved' : 'error')
  }
  return (
    <Row title="Job title" hint="Shown under your name in the top bar, for example Operations Associate. Only you can change it.">
      <span className="title-edit">
        <input className="input" value={v} maxLength={60} onChange={(e) => { setV(e.target.value); setState('idle') }} onBlur={() => void save()} onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()} aria-label="Job title" placeholder="e.g. Operations Associate" />
        <small role="status" className="muted">{state === 'saving' ? 'Saving…' : state === 'saved' ? 'Saved' : state === 'error' ? 'Could not save' : ''}</small>
      </span>
    </Row>
  )
}

export function SettingsPage(p: Props) {
  const [section, setSection] = useState<Section>(p.at ?? 'general')
  const [editing, setEditing] = useState<Template | null>(null)
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null)
  const isAdmin = p.role === 'admin'
  const dialog = useRef<HTMLDivElement>(null)
  /** Closing fades the window out first (a phone: slides it down), unless the person asked for less motion. */
  const phone = !useWide()
  const [leaving, setLeaving] = useState(false)
  const close = () => {
    if (leaving) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return p.onBack()
    setLeaving(true)
    window.setTimeout(p.onBack, phone ? 500 : 250)
  }
  useBack(phone, close)
  useEffect(() => {
    dialog.current?.focus()
  }, [])
  const categories = Array.from(new Set(p.templates.map((t) => t.category)))
  const colourLabels = mergeColours(p.colourNames)

  const canEdit = (t: Template): boolean => t.scope === 'personal' || (t.scope === 'shared' && isAdmin)
  const newTemplate = (): Template => ({ id: `custom-${Date.now()}`, category: categories[0] ?? 'General', scope: 'personal', name: '', subject: '', body: '' })

  return (
    <div className={`modal-backdrop settings-backdrop${leaving ? ' leaving' : ''}`} onMouseDown={(e) => e.target === e.currentTarget && close()}>
    <div
      ref={dialog}
      className="modal settings settings-modal"
      role="dialog"
      aria-modal="true"
      aria-labelledby="set-title"
      tabIndex={-1}
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          e.stopPropagation()
          close()
        }
      }}
    >
      <div className="modal-head set-head">
        <h2 id="set-title">Settings</h2>
        <button type="button" className="icon-btn" style={{ display: 'inline-grid' }} onClick={close} aria-label="Close settings">
          <Icon name="close" />
        </button>
      </div>

      <div className={`settings-body${section === 'users' ? ' wide' : ''}`}>
        <nav className="settings-nav" aria-label="Settings sections">
          {SECTIONS.filter((s) => s.id !== 'users' || isAdmin).map((s) => (
            <button
              key={s.id}
              type="button"
              className={section === s.id ? 'on' : ''}
              aria-current={section === s.id ? 'page' : undefined}
              onClick={() => {
                setSection(s.id)
                setEditing(null)
              }}
            >
              {s.label}
            </button>
          ))}
        </nav>

        <div className="settings-content">
          <p className="notice" role="note">
            {p.signedIn ? (
              <>
                <strong>Saved in this browser.</strong> Your job title and the Users list are saved on the server; the other settings stay on this device for now.
              </>
            ) : (
              <>
                <strong>Preview.</strong> Settings are saved in this browser only. In the real app they sync with your account.
              </>
            )}
          </p>

          {section === 'general' && (
            <section className="card" aria-labelledby="h-general">
              <h2 id="h-general" className="card-title">
                General
              </h2>
              <Row title="Group messages by conversation" hint="Show a thread as one line in the message list.">
                <Switch checked={p.threaded} onChange={p.onThreaded} label="Group messages by conversation" />
              </Row>
              <Row title="Smart categories" hint="Show one-click filters above the message list: Unread, Important, Follow up, Attachments, Today.">
                <Switch checked={p.showSmart} onChange={p.onShowSmart} label="Show smart categories" />
              </Row>
              {!phone && <Row title="Reading pane">
                <Segmented
                  label="Reading pane"
                  value={p.pane}
                  onChange={p.onPane}
                  options={[
                    { id: 'right', label: 'Right' },
                    { id: 'bottom', label: 'Bottom' },
                    { id: 'off', label: 'Hidden' },
                  ]}
                />
              </Row>}
              {!phone && <Row title="List density">
                <Segmented
                  label="List density"
                  value={p.density}
                  onChange={p.onDensity}
                  options={[
                    { id: 'comfortable', label: 'Comfortable' },
                    { id: 'compact', label: 'Compact' },
                  ]}
                />
              </Row>}
              <Row title="Company logos" hint="Show the sender's company logo next to each mail. Only the company's web name (flynas.com) is looked up, through Pivot's server; never the address or the mail.">
                <Switch checked={p.logos} onChange={p.onLogos} label="Company logos" />
              </Row>
              <Row title="Sounds" hint="Short, soft tones. New mail plays this chime instead of the system sound.">
                <SoundSwitches />
              </Row>
              <Row title="Undo send" hint="Hold each mail a few seconds after Send, so you can take it back.">
                <UndoSendPick />
              </Row>
              <Row title="Pictures in mail" hint="Pictures load at once. Choose 'Ask for new senders' to hold them until you press Show pictures (pictures from the internet tell the sender you opened the mail). Never in Junk Email.">
                <PicturesPick />
              </Row>
              <Row title="Safe senders" hint="Their pictures always show.">
                <SenderList kind="safe" />
              </Row>
              <Row title="Blocked senders" hint="Their mail goes straight to Junk Email.">
                <SenderList kind="blocked" />
              </Row>
              <Row title="Default font" hint="For new mail, replies and forwards. Company default: Calibri 11.">
                <div className="font-set">
                <div className="font-pick">
                  <select className="input" aria-label="Default font" value={p.font.family} onChange={(e) => p.onFont({ ...p.font, family: e.target.value })}>
                    {FONTS.map((f) => (
                      <option key={f} value={f} style={{ fontFamily: fontStack(f) }}>
                        {f}
                      </option>
                    ))}
                  </select>
                  <select className="input" aria-label="Default font size" value={p.font.size} onChange={(e) => p.onFont({ ...p.font, size: e.target.value })}>
                    {SIZES.map((z) => (
                      <option key={z} value={z}>
                        {z} pt
                      </option>
                    ))}
                  </select>
                  {(p.font.family !== DEFAULT_FONT || p.font.size !== DEFAULT_SIZE) && (
                    <button type="button" className="link" onClick={() => p.onFont({ family: DEFAULT_FONT, size: DEFAULT_SIZE })}>
                      Reset
                    </button>
                  )}
                </div>
                <p className="font-sample" style={{ fontFamily: fontStack(p.font.family), fontSize: `${p.font.size}pt` }}>
                  Dear team, please find the booking details below.
                </p>
                </div>
              </Row>
              {p.title !== undefined && <TitleRow key={p.title} title={p.title} onSave={p.onTitle} />}
              <Row title="Weather city" hint="Shown next to your name. Only the city name is sent to the weather service. Leave empty to hide it.">
                <input className="input" value={p.city} maxLength={60} onChange={(e) => p.onCity(e.target.value)} aria-label="Weather city" placeholder="e.g. Riyadh" />
              </Row>
              <Row
                title="Desktop notifications"
                hint={p.notifications === 'granted' ? 'On' : p.notifications === 'denied' ? 'Blocked in your browser settings' : p.notifications === 'unsupported' ? 'Not supported in this browser' : 'Get an alert when new mail arrives'}
              >
                <button type="button" className="btn" disabled={p.notifications !== 'default'} onClick={p.onEnableNotifications}>
                  Turn on
                </button>
              </Row>
            </section>
          )}

          {section === 'look' && (
            <section className="card" aria-labelledby="h-look">
              <h2 id="h-look" className="card-title">
                Theme
              </h2>
              <ThemePick look={p.look} dark={p.dark} onLook={p.onLook} />
              <Row title="Mail background">
                {lookOf(p.look).shade ? (
                  <span className="theme-now">{lookOf(p.look).shade === 'dark' ? 'Always dark' : 'Always light'}</span>
                ) : (
                  <Segmented label="Mail background" value={p.dark ? 'dark' : 'light'} onChange={(v) => p.onDark(v === 'dark')} options={[{ id: 'light', label: 'Light' }, { id: 'dark', label: 'Dark' }]} />
                )}
              </Row>
            </section>
          )}

          {section === 'users' && isAdmin && (p.signedIn ? <RealUsers onToast={p.onToast} /> : <UsersPanel onToast={p.onToast} />)}

          {section === 'problems' && (
            <section className="card" aria-labelledby="h-prob">
              <h2 id="h-prob" className="card-title">
                Preview problem states
              </h2>
              <p className="muted">See how Pivot Mail behaves when something goes wrong. Nothing is changed on your account. Full-screen states offer their own way back.</p>
              {PROBLEMS.map((pr) => (
                <Row key={pr.id} title={pr.label} hint={pr.hint}>
                  <button type="button" className="btn" aria-pressed={p.sim === pr.id} onClick={() => p.onSim(pr.id)}>
                    Show
                  </button>
                </Row>
              ))}
              <Row title="Back to normal" hint={p.sim ? `Currently showing: ${PROBLEMS.find((x) => x.id === p.sim)?.label}` : 'No problem is being simulated'}>
                <button type="button" className="btn" disabled={!p.sim} onClick={() => p.onSim(null)}>
                  Clear
                </button>
              </Row>
            </section>
          )}

          {section === 'signatures' && (
            <section className="card" aria-labelledby="h-sig">
              <h2 id="h-sig" className="card-title">
                Signatures
              </h2>
              <p className="muted">Each mailbox can have several signatures. Choose which one is added to new messages and which to replies and forwards. You can still pick another one, or none, in each message.</p>
              {p.accounts.map((a) => (
                <SignatureSet key={a.id} account={a} onChange={(list, newId, replyId) => p.onSignatures(a.id, list, newId, replyId)} />
              ))}
              <small>Saved automatically. Pictures go in at their real size. Click one and drag its corner to resize it, or press Delete to remove it.</small>
            </section>
          )}

          {section === 'templates' && (
            <section className="card" aria-labelledby="h-tpl">
              <h2 id="h-tpl" className="card-title">
                Templates
              </h2>
              {editing ? (
                <TemplateEditor
                  key={editing.id}
                  initial={editing}
                  categories={categories}
                  isAdmin={isAdmin}
                  onCancel={() => setEditing(null)}
                  onSave={(t) => {
                    p.onSaveTemplate(t)
                    setEditing(null)
                    p.onToast('Template saved')
                  }}
                />
              ) : (
                <>
                  <div className="tpl-top">
                    <p className="muted grow">
                      Starter templates are read-only. Duplicate one to make your own. {isAdmin ? 'As an administrator you can also manage shared templates.' : 'Shared templates are managed by administrators.'}
                    </p>
                    <button type="button" className="btn primary" onClick={() => setEditing(newTemplate())}>
                      New template
                    </button>
                  </div>
                  {categories.map((cat) => (
                    <div key={cat} className="tpl-group">
                      <h3>{cat}</h3>
                      {p.templates
                        .filter((t) => t.category === cat)
                        .map((t) => (
                          <div key={t.id} className="tpl-row">
                            <div className="grow">
                              <strong>{t.name}</strong>
                              <span className="tag">{t.scope === 'shared' ? 'Team' : t.scope === 'personal' ? 'Mine' : 'Starter'}</span>
                            </div>
                            {canEdit(t) ? (
                              <>
                                <button type="button" className="btn quiet" onClick={() => setEditing(t)}>
                                  Edit
                                </button>
                                {confirmDelete === t.id ? (
                                  <>
                                    <button
                                      type="button"
                                      className="btn danger"
                                      onClick={() => {
                                        p.onDeleteTemplate(t.id)
                                        setConfirmDelete(null)
                                        p.onToast('Template deleted')
                                      }}
                                    >
                                      Delete
                                    </button>
                                    <button type="button" className="btn quiet" onClick={() => setConfirmDelete(null)}>
                                      Keep
                                    </button>
                                  </>
                                ) : (
                                  <button type="button" className="btn quiet" onClick={() => setConfirmDelete(t.id)}>
                                    Delete
                                  </button>
                                )}
                              </>
                            ) : (
                              <button type="button" className="btn quiet" onClick={() => setEditing({ ...t, id: `custom-${Date.now()}`, name: `${t.name} (copy)`, scope: 'personal' })}>
                                Duplicate
                              </button>
                            )}
                          </div>
                        ))}
                    </div>
                  ))}
                </>
              )}
            </section>
          )}

          {section === 'colours' && (
            <section className="card" aria-labelledby="h-col">
              <h2 id="h-col" className="card-title">
                Colour categories
              </h2>
              <p className="muted">Rename the six colours so they match how your team works. Colours also show as a text label, never colour alone.</p>
              {COLOURS.map((c) => (
                <label key={c.id} className="srow col-row">
                  <span className={`dot c-${c.id}`} aria-hidden="true" />
                  <input
                    className="col-input"
                    value={p.colourNames[c.id] ?? ''}
                    placeholder={c.label}
                    maxLength={24}
                    onChange={(e) => p.onColourName(c.id, e.target.value)}
                    aria-label={`Name for the ${c.id} category`}
                  />
                  <small>{colourLabels.find((x) => x.id === c.id)?.label}</small>
                </label>
              ))}
              <button type="button" className="btn" onClick={p.onResetColours}>
                Reset to defaults
              </button>
            </section>
          )}
        </div>
      </div>
    </div>
    </div>
  )
}
