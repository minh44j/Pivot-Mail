import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { FLAG_ROWS, MODES, covers, fetchAgents, fetchCountries, findCountries, flagAt, mainMail, recentCountries, sampleAgents, sampleCountries, usedCountry } from '../agents'
import type { Agent, Country, Mode } from '../agents'
import { DeskArc } from '../desk/DeskArc'
import { hueOf } from '../logo'
import { reduced } from '../motion'
import { Arc } from '../phone/Arc'
import { useBack } from '../phone/back'
import { platform } from '../platform'
import { initials } from '../util'
import { useWide } from '../wide'
import { Icon } from './Icon'

function Flag({ code, big }: { code: string; big?: boolean }) {
  const at = flagAt(code)
  return <span className={`ag-flag${big ? ' big' : ''}`} aria-hidden="true" data-none={at ? undefined : ''} style={at ? { backgroundPosition: `${(at.col / 15) * 100}% ${(at.row / (FLAG_ROWS - 1)) * 100}%` } : undefined} />
}
const Face = ({ name }: { name: string }) => (
  <span className="sav ag-face" aria-hidden="true" style={{ ['--av-h' as string]: hueOf(name) }}>
    <span className="sav-ini">{initials(name)}</span>
  </span>
)
const Star = () => (
  <svg className="ag-star" viewBox="0 0 24 24" role="img" aria-label="Preferred">
    <title>Preferred</title>
    <path d="M12 2.8l2.8 5.9 6.4.8-4.7 4.5 1.2 6.4L12 17.2l-5.7 3.2 1.2-6.4L2.8 9.5l6.4-.8z" />
  </svg>
)
/** What is covered: on a computer three fixed places under their names, on a phone small labels. */
function Covers({ has, words }: { has: (m: Mode) => boolean; words?: boolean }) {
  const said = MODES.filter((m) => has(m.id)).map((m) => m.name.toLowerCase())
  return (
    <span className={words ? 'ag-labels' : 'ag-modes'} role="img" aria-label={said.length > 0 ? `Covers ${said.join(', ')}` : 'Mode not known'}>
      {MODES.map((m) => (has(m.id) ? (
        <span key={m.id} data-mode={m.id}>
          <Icon name={m.icon} size={words ? 14 : 18} />
          {words && m.name}
        </span>
      ) : words ? null : (
        <i key={m.id} />
      )))}
    </span>
  )
}

// ---- movement (Minhaj, 2026-12-30: "smooth and buttery"). What is pressed happens at once; the movement only plays on top of it.
const SOFT = 'cubic-bezier(0.3, 0.2, 0.2, 1)'

/** The ground of the chosen one glides to the next instead of jumping: a layer of its own, moved with transform only. */
function Glide({ to, on }: { to: string; on: string | null }) {
  const me = useRef<HTMLElement>(null)
  const was = useRef(false)
  useLayoutEffect(() => {
    const el = me.current
    if (!el) return
    const place = () => {
      const t = el.parentElement?.querySelector<HTMLElement>(to)
      if (!t) {
        el.style.opacity = '0'
        was.current = false
        return
      }
      if (!was.current) el.style.transition = 'opacity var(--t-open) ease'
      Object.assign(el.style, { opacity: '1', width: `${t.offsetWidth}px`, height: `${t.offsetHeight}px`, transform: `translate(${t.offsetLeft}px, ${t.offsetTop}px)` })
      if (!was.current) {
        void el.offsetWidth
        el.style.transition = ''
      }
      was.current = true
    }
    place()
    const seen = new ResizeObserver(place)
    if (el.parentElement) seen.observe(el.parentElement)
    return () => seen.disconnect()
  }, [to, on])
  return <i ref={me} className="ag-glide" aria-hidden="true" />
}

/** The list as it is, plus those just taken out: they stay for a moment (`going`) so that they can leave softly. */
function useLeaving<T>(list: T[], key: (x: T) => string, ms: number): { x: T; going: boolean }[] {
  const [seen, setSeen] = useState(list)
  const now = new Set(list.map(key))
  const all = [...seen, ...list.filter((x) => !seen.some((s) => key(s) === key(x)))]
  const names = list.map(key).join('\n')
  useEffect(() => {
    // new ones are known at once, the others are forgotten when they have left
    setSeen((s) => [...s, ...list.filter((x) => !s.some((y) => key(y) === key(x)))])
    const t = window.setTimeout(() => setSeen(list), reduced() ? 0 : ms)
    return () => window.clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [names, ms])
  return all.map((x) => ({ x, going: !now.has(key(x)) }))
}

/** Opens and closes by its height; closed it is not there for the keyboard. */
const Fold = ({ open, children }: { open: boolean; children: ReactNode }) => (
  <div className="ag-fold" data-open={open || undefined} inert={!open}>
    <div>{children}</div>
  </div>
)
/** Two signs in one place: one turns into the other. */
const Turn = ({ on, a, b }: { on: boolean; a: ReactNode; b: ReactNode }) => (
  <span className="ag-turn" data-on={on || undefined}>
    <span>{a}</span>
    <span>{b}</span>
  </span>
)
const Tick = () => (
  <svg className="ag-check" viewBox="0 0 24 24" aria-hidden="true">
    <path d="M5.5 12.5l4.3 4.3L18.5 8" pathLength={1} />
  </svg>
)

/** What the foot says; while it leaves it keeps its last words. */
function useWords(n: number, one: boolean): { n: number; one: boolean } {
  const [last, setLast] = useState({ n, one })
  if (n > 0 && (last.n !== n || last.one !== one)) setLast({ n, one })
  return n > 0 ? { n, one } : last
}

interface Picked {
  address: string
  name: string
}

/**
 * Our agents by country, while a mail is written (Minhaj, 2026-12-30; drawn first in Claude Design, approved: "This is good"):
 * countries on the left, their agents on the right, on a phone one after the other. Read live from Pivot OS at every look; what is on
 * screen is asked for again each time a country is picked. One agent goes to To, several to Bcc, so that they never see each other.
 */
export function AgentsWindow({ blank, sample, onAdd, onClose, onToast }: { blank: boolean; sample?: boolean; onAdd: (addresses: string[], where: 'to' | 'bcc') => string; onClose: () => void; onToast: (m: string) => void }) {
  const phone = !useWide()
  const title = useId()
  const box = useRef<HTMLDivElement>(null)
  const main = useRef<HTMLDivElement>(null)
  const [countries, setCountries] = useState<Country[] | null>(() => (sample ? sampleCountries() : null))
  const [failed, setFailed] = useState<string | null>(null)
  const [recent] = useState(recentCountries)
  const [q, setQ] = useState('')
  const [at, setAt] = useState<string | null>(null)
  const [agents, setAgents] = useState<Agent[] | null>(null)
  const [lost, setLost] = useState<string | null>(null)
  const [mode, setMode] = useState<Mode | null>(null)
  const [open, setOpen] = useState<string | null>(null)
  const [picked, setPicked] = useState<Picked[]>([])
  const [copied, setCopied] = useState<string | null>(null)
  const [leaving, setLeaving] = useState(false)
  const [step, setStep] = useState<'on' | 'back'>('on')
  /** What was added, said in the middle of the window for a moment before it goes. */
  const [done, setDone] = useState<string | null>(null)
  const faces = useLeaving(picked, (p) => p.address, 280)

  const left = useRef(false)
  const close = () => {
    if (left.current) return
    left.current = true
    if (reduced()) return onClose()
    setLeaving(true)
    window.setTimeout(onClose, phone ? 500 : 310)
  }
  useBack(phone, close)
  const toCountries = () => {
    setStep('back')
    setAt(null)
  }
  useBack(phone && at !== null, toCountries)
  // The words "added" stay long enough to be read; a press or a key does not have to wait for them.
  const closing = useRef(close)
  useEffect(() => {
    closing.current = close
  })
  useEffect(() => {
    if (done === null) return
    const t = window.setTimeout(() => closing.current(), 1250)
    return () => window.clearTimeout(t)
  }, [done])

  // Another mode: the cards that stay glide to their new place, the others come in.
  const places = useRef<Map<string, number> | null>(null)
  const cards = () => [...(main.current?.querySelectorAll<HTMLElement>('.ag-agent') ?? [])]
  const showMode = (m: Mode | null) => {
    if (m === mode) return
    places.current = new Map(cards().map((c) => [c.dataset.name ?? '', c.getBoundingClientRect().top]))
    setMode(m)
  }
  useLayoutEffect(() => {
    const old = places.current
    places.current = null
    if (!old || reduced()) return
    const end = window.innerHeight
    for (const c of cards()) {
      const top = c.getBoundingClientRect().top
      const was = old.get(c.dataset.name ?? '')
      if (top > end && (was === undefined || was > end)) continue
      c.style.animation = 'none'
      if (was === undefined) c.animate([{ opacity: 0, transform: 'scale(0.97)' }, { opacity: 1, transform: 'none' }], { duration: 380, easing: SOFT })
      else if (was !== top) c.animate([{ transform: `translateY(${was - top}px)` }, { transform: 'none' }], { duration: 420, easing: SOFT })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode])

  // The answer asked for last is the one shown, however the others come in.
  const asked = useRef(0)
  const go = (code: string) => {
    const turn = ++asked.current
    if (code !== at) {
      setAgents(null)
      setOpen(null)
    }
    setStep('on')
    setAt(code)
    setLost(null)
    main.current?.scrollTo({ top: 0 })
    if (sample) return setAgents(sampleAgents(code))
    void fetchAgents(code).then((r) => {
      if (turn !== asked.current) return
      if (r.ok) setAgents(r.data)
      else setLost(r.message)
    })
  }
  const load = () => {
    setFailed(null)
    void fetchCountries().then((r) => {
      if (!r.ok) return setFailed(r.message)
      setCountries(r.data)
      // On a computer the country used last is open at once.
      const first = recent.find((c) => r.data.some((x) => x.code === c))
      if (!phone && first && asked.current === 0) go(first)
    })
  }
  useEffect(() => {
    if (sample) {
      const first = recent.find((c) => countries?.some((x) => x.code === c))
      if (!phone && first) go(first)
    } else load()
    ;(phone ? box.current : box.current?.querySelector('input'))?.focus()
    // once, when it opens
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const here = countries?.find((c) => c.code === at)
  const found = useMemo(() => findCountries(countries ?? [], q), [countries, q])
  const lately = q.trim() === '' ? recent.map((c) => countries?.find((x) => x.code === c)).filter((c): c is Country => Boolean(c)) : []
  const shown = (agents ?? []).filter((a) => !mode || covers(a, mode))
  const isPicked = (address: string) => picked.some((p) => p.address === address)
  const flip = (address: string, name: string) => setPicked((l) => (l.some((p) => p.address === address) ? l.filter((p) => p.address !== address) : [...l, { address, name }]))
  const pickAgent = (a: Agent) => {
    const mine = a.mails.map((m) => m.address)
    if (mine.some(isPicked)) setPicked((l) => l.filter((p) => !mine.includes(p.address)))
    else flip(mainMail(a, mode).address, a.name)
  }
  const copy = async (key: string, text: string) => {
    if (!(await platform.copyText(text))) return onToast('Could not copy')
    if (at) usedCountry(at)
    setCopied(key)
    window.setTimeout(() => setCopied((k) => (k === key ? null : k)), 1800)
  }
  const one = picked.length === 1 && blank
  const add = () => {
    if (at) usedCountry(at)
    setDone(onAdd(picked.map((p) => p.address), one ? 'to' : 'bcc'))
    box.current?.focus()
  }

  const copyButton = (address: string) => (
    <button type="button" className="ag-copy" aria-label={copied === address ? 'Copied' : `Copy ${address}`} title="Copy e-mail" data-done={copied === address || undefined} onClick={() => void copy(address, address)}>
      <Turn on={copied === address} a={<Icon name="copy" size={16} />} b={<Tick />} />
    </button>
  )
  const countryRow = (c: Country) => (
    <li key={c.code}>
      <button type="button" className={c.code === at ? 'on' : ''} aria-current={c.code === at || undefined} onClick={() => go(c.code)}>
        <Flag code={c.code} />
        <span>{c.name}</span>
        <b aria-label={`${c.agents} ${c.agents === 1 ? 'agent' : 'agents'}`}>{c.agents}</b>
      </button>
    </li>
  )
  const ghost = (n: number) => (
    <div className="ag-ghost" role="status" aria-label="Loading">
      {Array.from({ length: n }, (_, i) => (
        <span key={i} />
      ))}
    </div>
  )
  const trouble = (message: string, again: () => void) => (
    <div className="ag-note" role="alert">
      <p>{message}</p>
      <button type="button" className="btn" onClick={again}>
        Try again
      </button>
    </div>
  )

  const search = (
    <label className="ag-search">
      <Icon name="search" size={16} />
      <input type="search" aria-label="Search country" placeholder="Search country" autoComplete="off" value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && found[0] && q.trim() && go(found[0].code)} />
    </label>
  )
  const closeButton = (
    <button type="button" className="icon-btn ag-x" onClick={close} aria-label="Close agents">
      <Icon name="close" />
    </button>
  )
  const countryList = (
    <div className="ag-countries">
      {failed ? trouble(failed, load) : !countries ? ghost(8) : (
        <>
          {lately.length > 0 && (
            <>
              <h4>Used lately</h4>
              {phone ? (
                <ul className="ag-tiles">
                  {lately.map((c) => (
                    <li key={c.code}>
                      <button type="button" onClick={() => go(c.code)}>
                        <Flag code={c.code} big />
                        <span>
                          <strong>{c.name}</strong>
                          <small>{c.agents === 1 ? '1 agent' : `${c.agents} agents`}</small>
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              ) : (
                <ul>
                  <Glide to="button.on" on={at} />
                  {lately.map(countryRow)}
                </ul>
              )}
              <h4>All countries</h4>
            </>
          )}
          <ul>
            {!phone && <Glide to="button.on" on={`${at} ${q}`} />}
            {found.map(countryRow)}
          </ul>
          {found.length === 0 && <p className="ag-none">No agent there yet. Add one in Pivot OS, under Enquiries, Agents.</p>}
        </>
      )}
    </div>
  )

  const preferred = (agents ?? []).filter((a) => a.rating === 'PREFERRED').length
  const head = here && (
    <div className="ag-here" key={here.code}>
      <Flag code={here.code} big />
      <div>
        <h3 id={phone ? title : undefined}>{here.name}</h3>
        <p>{agents ? `${agents.length === 1 ? '1 agent' : `${agents.length} agents`}${preferred > 0 ? `, ${preferred} preferred` : ''}` : '\u00a0'}</p>
      </div>
    </div>
  )
  const tabs = (
    <div className="ag-tabs" role="group" aria-label="Show agents for">
      <Glide to="[aria-pressed='true']" on={`${mode} ${agents?.length}`} />
      <button type="button" aria-pressed={mode === null} onClick={() => showMode(null)}>
        All
      </button>
      {MODES.map((m) => (
        <button key={m.id} type="button" data-mode={m.id} aria-pressed={mode === m.id} onClick={() => showMode(mode === m.id ? null : m.id)}>
          <Icon name={m.icon} size={16} /> {m.name} {agents && <b>{agents.filter((a) => covers(a, m.id)).length}</b>}
        </button>
      ))}
    </div>
  )
  const agentRow = (a: Agent, i: number) => {
    const first = mainMail(a, mode)
    const others = a.mails.filter((m) => m !== first)
    const on = a.mails.some((m) => isPicked(m.address))
    const key = first.address
    const isOpen = open === a.name
    const more = others.length > 0 && (
      <button type="button" className="ag-more" aria-expanded={isOpen} aria-label={isOpen ? `Hide the other e-mails of ${a.name}` : `${others.length} more ${others.length === 1 ? 'e-mail' : 'e-mails'} of ${a.name}`} onClick={() => setOpen(isOpen ? null : a.name)}>
        <Turn on={isOpen} a={`+${others.length}${phone ? '' : ' more'}`} b="Less" />
      </button>
    )
    return (
      <li key={a.name} data-name={a.name} className={`ag-agent${on ? ' on' : ''}`} style={{ ['--i' as string]: Math.min(i, 9) }}>
        <div className="ag-row">
          <button type="button" className="ag-pick" aria-pressed={on} onClick={() => pickAgent(a)}>
            <span className="ag-sign" data-on={on || undefined}>
              <Face name={a.name} />
              <span className="ag-tick">
                <Tick />
              </span>
            </span>
            <span className="ag-who">
              <strong>
                <span>{a.name}</span>
                {a.rating === 'PREFERRED' && <Star />}
                {a.rating === 'NOT_PREFERRED' && <em>Not preferred</em>}
              </strong>
              <span className="ag-mail">{first.address}</span>
              {phone && <Covers words has={(m) => covers(a, m)} />}
            </span>
          </button>
          {phone ? (
            <span className="ag-end">
              {copyButton(key)}
              {more}
            </span>
          ) : (
            <>
              {more}
              <Covers has={(m) => covers(a, m)} />
              {copyButton(key)}
            </>
          )}
        </div>
        {others.length > 0 && (
          <Fold open={isOpen}>
          <ul className="ag-mails" aria-label={`Other e-mails of ${a.name}`}>
            {others.map((m) => (
              <li key={m.address} className="ag-row">
                <button type="button" className="ag-pick" aria-pressed={isPicked(m.address)} onClick={() => flip(m.address, a.name)}>
                  <span className="ag-box"><Tick /></span>
                  <span className="ag-mail">{m.address}</span>
                </button>
                <Covers has={(x) => m.modes.includes(x)} />
                {copyButton(m.address)}
              </li>
            ))}
          </ul>
          </Fold>
        )}
      </li>
    )
  }
  const list = lost && at ? trouble(lost, () => go(at)) : !at ? (
    <p className="ag-note">Pick a country to see its agents.</p>
  ) : !agents ? (
    ghost(6)
  ) : (
    <>
      {!phone && shown.length > 0 && (
        <div className="ag-heads" aria-hidden="true">
          <span>Agent</span>
          <span>Sea</span>
          <span>Air</span>
          <span>Land</span>
          <span>Copy</span>
        </div>
      )}
      <ul className="ag-list" key={at} aria-label={here ? `Agents in ${here.name}` : 'Agents'}>
        {shown.map(agentRow)}
      </ul>
      {shown.length === 0 && <p className="ag-note">{mode && agents.length > 0 ? 'No agent here for that.' : 'No agent there any more. It was changed in Pivot OS.'}</p>}
    </>
  )
  const some = picked.length > 0
  const words = useWords(picked.length, one)
  const chosen = (
    <div className="ag-foot" data-on={some || undefined} inert={!some}>
      {!phone && (
        <span className="ag-faces" aria-hidden="true">
          {faces.slice(0, 5).map(({ x, going }) => (
            <span key={x.address} className={going ? 'going' : ''}>
              <Face name={x.name} />
            </span>
          ))}
        </span>
      )}
      <p role="status">
        {(some || phone) && (
          <>
            <strong key={words.n}>{words.n === 1 ? '1 agent chosen' : `${words.n} chosen`}</strong>
            <span>{words.one ? 'Goes into the To line' : "They won't see each other"}</span>
          </>
        )}
      </p>
      <button type="button" className="ag-clear" onClick={() => setPicked([])}>
        Clear
      </button>
      <button type="button" className="ag-second" data-done={copied === 'all' || undefined} onClick={() => void copy('all', picked.map((p) => p.address).join(', '))}>
        <Turn on={copied === 'all'} a="Copy" b="Copied" />
      </button>
      <button type="button" className="ag-main" onClick={add}>
        {words.one ? 'Add to To' : 'Add to Bcc'}
      </button>
    </div>
  )
  const foot = phone ? (
    <div className="ag-fold" data-open={some || undefined}>
      <div>{chosen}</div>
    </div>
  ) : (
    <div className="ag-feet">
      <p className="ag-hint" data-on={!some || undefined} aria-hidden={some || undefined}>
        {sample ? 'Made-up agents, for the preview.' : 'Click the agents you want to write to.'}
      </p>
      {chosen}
    </div>
  )
  const added = done !== null && (
    <div className="ag-done" onClick={close}>
      <div role="status">
        <span className="ag-seal">
          <Tick />
        </span>
        <strong>{done}</strong>
      </div>
    </div>
  )

  const stop = (e: { stopPropagation: () => void }) => e.stopPropagation()
  return createPortal(
    <div className={`modal-backdrop settings-backdrop ag-back${leaving ? ' leaving' : ''}`} onMouseDown={(e) => e.target === e.currentTarget && close()} onPaste={stop} onDragOver={stop} onDrop={stop}>
      <div
        ref={box}
        className="modal settings-modal ag"
        data-phone={phone || undefined}
        role="dialog"
        aria-modal="true"
        aria-labelledby={title}
        tabIndex={-1}
        onKeyDown={(e) => {
          e.stopPropagation()
          if (e.key === 'Escape') close()
        }}
      >
        {phone ? (
          <>
            <Arc />
            <header className="ag-top" key={at ? 'agents' : 'countries'} data-step={step}>
              <div>
                {at && (
                  <button type="button" className="icon-btn ag-x" onClick={toCountries} aria-label="Back to countries">
                    <Icon name="back" />
                  </button>
                )}
                {at ? head : <h2 id={title}>Agents</h2>}
                {closeButton}
              </div>
              {!at && search}
            </header>
            <div className="ag-body" ref={main} key={at ? 'a' : 'c'} data-step={step}>
              {at ? (
                <>
                  {tabs}
                  {list}
                </>
              ) : (
                countryList
              )}
            </div>
            {foot}
          </>
        ) : (
          <>
            <nav className="ag-side" aria-label="Countries">
              <DeskArc side />
              <h2 id={title}>Agents</h2>
              {search}
              {countryList}
            </nav>
            <div className="ag-right">
              <header>
                {head ?? <div className="ag-here" />}
                {closeButton}
                {at && tabs}
              </header>
              <div className="ag-body" ref={main}>
                {list}
              </div>
              {foot}
            </div>
          </>
        )}
        {added}
      </div>
    </div>,
    document.body,
  )
}
