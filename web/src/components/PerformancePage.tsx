import { useEffect, useMemo, useRef, useState } from 'react'
import type { PointerEvent } from 'react'
import { fetchPerformance } from '../activity'
import { axisDay, beat, companyName, csvOf, daysOf, duration, lastWords, num, peopleOf, quarterOf, rowDay, samplePerf, usualDay, viewOf, waitingOf } from '../data/performance'
import type { Change, PerfData, Range, Who } from '../data/performance'
import { useBack } from '../phone/back'
import { useWide } from '../wide'
import { Icon } from './Icon'
import { PersonPic, usePhotos } from './PersonPic'

const RANGES: { id: Range; label: string }[] = [
  { id: 1, label: 'Today' },
  { id: 7, label: '7 days' },
  { id: 30, label: '30 days' },
]

function Figure({ tone, label, value, is }: { tone: string; label: string; value: string; is: Change }) {
  return (
    <div className="pf-fig">
      <span className="pf-label" data-tone={tone}>
        {label}
      </span>
      <strong>{value}</strong>
      <small>
        {is.by && <b>{is.by}</b>} {is.words}
      </small>
    </div>
  )
}

const H = 100
/** A soft line through the days that have a number (never above or below them). */
function curve(line: (number | null)[], max: number): string {
  const pts = line.map((v, i) => [i + 0.5, v] as const).filter((p): p is readonly [number, number] => p[1] !== null)
  return pts
    .map(([x, v], i) => {
      const y = (H - (v / max) * H).toFixed(1)
      if (i === 0) return `M${x} ${y}`
      const [px, pv] = pts[i - 1] as readonly [number, number]
      const h = (x + px) / 2
      return `C${h} ${(H - (pv / max) * H).toFixed(1)} ${h} ${y} ${x} ${y}`
    })
    .join('')
}

function Line({ tone, title, days, line, before, now, say }: { tone: string; title: string; days: string[]; line: (number | null)[]; before?: number[] | null; now: number; say: (n: number) => string }) {
  const [at, setAt] = useState<number | null>(null)
  const n = days.length
  const long = n > 7
  const max = Math.max(1, ...line.map((v) => v ?? 0), ...(before ?? []))
  const d = curve(line, max)
  const has = line.flatMap((v, i) => (v === null ? [] : [i]))
  const top = has.reduce((a, i) => ((line[i] as number) > (line[a] ?? -1) ? i : a), has[0] ?? 0)
  // A week: every number. A month: the highest, the last and the one pointed at (that one alone while pointing).
  const shown = !long ? has : at !== null ? has.filter((i) => i === at) : has.filter((i) => i === top || (i === has.at(-1) && i - top > 3))
  const point = (e: PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    setAt(Math.min(n - 1, Math.max(0, Math.floor(((e.clientX - r.left) / r.width) * n))))
  }
  const words = days.map((x, i) => `${axisDay(x, now, true)}: ${line[i] === null ? 'nothing' : say(line[i] as number)}`).join(', ')
  return (
    <figure className="pf-line" data-tone={tone}>
      <figcaption>
        <strong>{title}</strong>
        {at !== null && (long || before) ? (
          <span>
            {axisDay(days[at] as string, now, true)}
            {before && ` · before: ${say(before[at] as number)}`}
          </span>
        ) : (
          before && <span className="pf-was">Before</span>
        )}
      </figcaption>
      <div className="pf-plot" role="img" aria-label={`${title} by day. ${words}`} onPointerMove={point} onPointerDown={point} onPointerLeave={() => setAt(null)}>
        <svg viewBox={`0 0 ${n} ${H}`} preserveAspectRatio="none" aria-hidden="true">
          {has.length > 1 && <path className="pf-area" d={`${d}L${(has.at(-1) as number) + 0.5} ${H}L${(has[0] as number) + 0.5} ${H}Z`} />}
          {before && <path className="pf-old" d={curve(before, max)} />}
          <path className="pf-now" d={d} />
        </svg>
        {has.map((i) => {
          const v = line[i] as number
          if (long && !shown.includes(i)) return null
          const x = ((i + 0.5) / n) * 100
          return (
            <span key={i} className={`pf-dot${i === n - 1 ? ' last' : ''}`} style={{ left: `${x}%`, top: `${100 - (v / max) * 100}%` }}>
              {/* (a week of thousands stands too close together: 1.2k; pointing shows it in full) */}
              <b data-edge={long && x > 88 ? 'right' : long && x < 12 ? 'left' : undefined}>{!long && v >= 1000 && at !== i ? `${Math.round(v / 100) / 10}k` : say(v)}</b>
            </span>
          )
        })}
      </div>
      <div className="pf-axis" aria-hidden="true">
        {days.map((x, i) => (long && (n - 1 - i) % 7 !== 0 ? null : (
          <span key={x} className={i === n - 1 ? 'last' : ''} style={{ left: `${((i + 0.5) / n) * 100}%` }}>
            {axisDay(x, now, long)}
          </span>
        )))}
      </div>
    </figure>
  )
}

/** One day as a heartbeat: higher = busier in that quarter of an hour. */
function Beat({ slots, today, now, live }: { slots: string; today: boolean; now: number; live?: boolean }) {
  const q = quarterOf(now)
  const until = today ? q : 95
  const here = Number(slots.split(' ').at(-1)?.split(':')[0] === String(q) ? slots.split(' ').at(-1)?.split(':')[1] : 0)
  return (
    <span className={`pf-beat${slots ? '' : ' none'}`} aria-hidden="true">
      <svg viewBox="0 0 96 17" preserveAspectRatio="none">
        <path d={beat(slots, until)} />
      </svg>
      {live && <i style={{ left: `${((q + 0.5) / 96) * 100}%`, top: `${((16 - Math.min(15, here)) / 17) * 100}%` }} />}
    </span>
  )
}
const Hours = () => (
  <span className="pf-hours" aria-hidden="true">
    {['00', '06', '12', '18', '24'].map((h) => (
      <span key={h}>{h}</span>
    ))}
  </span>
)

/**
 * Staff performance, administrators only: a window over the mail (Minhaj, 2026-12-30: "whole screen … i dont want it like that. it
 * should be a popup", drawn first in Claude Design, approved). The people on the left, everyone or one person on the right; on a
 * phone the list first, then the person. It asks again every minute, so "Active now" is true. `sample`: the preview.
 */
export function PerformancePage({ onClose, onToast, sample }: { onClose: () => void; onToast: (m: string) => void; sample?: boolean }) {
  const phone = !useWide()
  const dialog = useRef<HTMLDivElement>(null)
  const main = useRef<HTMLDivElement>(null)
  const [data, setData] = useState<PerfData | null>(() => (sample ? samplePerf() : null))
  const [failed, setFailed] = useState(false)
  const [range, setRange] = useState<Range>(7)
  const [who, setWho] = useState<Who>(null)
  const photos = usePhotos(sample)

  const [leaving, setLeaving] = useState(false)
  const close = () => {
    if (leaving) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return onClose()
    setLeaving(true)
    window.setTimeout(onClose, phone ? 500 : 250)
  }
  useBack(phone, close)
  useBack(phone && who !== null, () => setWho(null))
  useEffect(() => {
    dialog.current?.focus()
    if (sample) return
    let on = true
    const load = async () => {
      if (document.visibilityState !== 'visible') return
      const d = await fetchPerformance()
      if (!on) return
      if (d) setData(d)
      setFailed(!d)
    }
    void load()
    const every = window.setInterval(() => void load(), 60_000)
    return () => {
      on = false
      window.clearInterval(every)
    }
  }, [sample])

  const people = useMemo(() => (data ? peopleOf(data, range) : []), [data, range])
  const view = useMemo(() => (data ? viewOf(data, who, range) : null), [data, who, range])
  const all = useMemo(() => (data ? viewOf(data, null, range) : null), [data, range])
  const one = people.find((p) => p.id === who)
  const pick = (id: Who) => {
    setWho(id)
    main.current?.scrollTo({ top: 0 })
  }
  const now = data?.now ?? 0
  const today = daysOf(now, 1)[0] as string
  const inRange = range === 1 ? 'today' : `in these ${range} days`

  /** Everyone: who used Pivot Mail in these days, today's rhythm of each, busiest first. */
  const team = useMemo(() => {
    if (!data) return []
    const set = new Set(daysOf(data.now, range))
    return people
      .map((p) => {
        const use = data.use.filter((x) => x.u === p.id && set.has(x.d))
        return { p, days: use.length, usual: usualDay(data, p.id), now: use.find((x) => x.d === today), w: waitingOf(data, p.id) }
      })
      .filter((x) => x.days > 0)
      .sort((a, b) => (b.now?.n ?? 0) - (a.now?.n ?? 0) || b.usual - a.usual)
  }, [data, people, range, today])

  const save = () => {
    if (!data) return
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob(['\ufeff' + csvOf(data, range)], { type: 'text/csv;charset=utf-8' }))
    a.download = `pivot-mail-performance-${range === 1 ? 'today' : `${range}d`}${sample ? '-SAMPLE' : ''}.csv`
    a.click()
    window.setTimeout(() => URL.revokeObjectURL(a.href), 10_000)
    onToast('Exported')
  }

  const top = Math.max(1, ...people.map((p) => p.sent))
  const list = (
    <ul className="pf-people" aria-label="People">
      {people.map((p) => {
        const w = data ? waitingOf(data, p.id) : null
        return (
          <li key={p.id}>
            <button type="button" className={who === p.id ? 'on' : ''} aria-current={who === p.id || undefined} title={`${p.name}\n${p.email}`} onClick={() => pick(p.id)}>
              <PersonPic name={p.name} photo={photos[p.id]} live={p.live} />
              <span className="pf-who">
                <span>
                  <strong>{p.name}</strong>
                  <b>{num(p.sent)}</b>
                </span>
                <span>
                  <small className={p.live ? 'live' : ''}>{lastWords(p, now)}</small>
                  {phone && w && w.n > 0 && <small>{w.n} waiting</small>}
                </span>
                {p.sent > 0 && (
                  <i aria-hidden="true">
                    <i style={{ width: `${Math.max(1.5, (p.sent / top) * 100)}%` }} />
                  </i>
                )}
              </span>
            </button>
          </li>
        )
      })}
    </ul>
  )

  const figures = view && (
    <div className="pf-figs">
      <Figure tone="sent" label="Sent" value={num(view.sent)} is={view.is.sent} />
      <Figure tone="received" label="Received" value={num(view.received)} is={view.is.received} />
      <Figure tone="reply" label="Reply time" value={view.reply === null ? '–' : duration(view.reply)} is={view.is.reply} />
      <Figure tone="waiting" label="Waiting" value={view.waiting === null ? '–' : num(view.waiting)} is={view.is.waiting} />
      {!phone && <Figure tone="time" label="Time a day" value={view.time ? duration(view.time) : '–'} is={view.is.time} />}
    </div>
  )
  /** Minutes on the reply graph; hours once they get long. */
  const inHours = Math.max(0, ...(view?.line.reply ?? []).map((v) => v ?? 0)) >= 300
  const graphs = view && (
    <div className="pf-lines">
      <Line tone="sent" title="Sent" days={view.days} line={view.line.sent} before={view.before?.sent} now={now} say={num} />
      <Line tone="received" title="Received" days={view.days} line={view.line.received} before={view.before?.received} now={now} say={num} />
      <Line tone="reply" title={`Reply time, ${inHours ? 'hours' : 'minutes'}`} days={view.days} line={view.line.reply} now={now} say={(v) => (inHours ? String(Math.round(v / 6) / 10) : num(v))} />
    </div>
  )

  const rows = one && view && data && (
    <section className="pf-rows one" aria-label={`Activity of ${one.name}`}>
      <div className="pf-row head">
        <h3>Activity</h3>
        <Hours />
        <span className="pf-span">First to last use</span>
        <span>In use</span>
      </div>
      {[...view.days].reverse().map((d) => {
        const u = data.use.find((x) => x.u === one.id && x.d === d)
        return (
          <div className="pf-row" key={d}>
            <span>{rowDay(d, now)}</span>
            <Beat slots={u?.s ?? ''} today={d === today} now={now} live={d === today && one.live} />
            <span className="pf-span">{u ? (u.a === u.b ? u.a : `${u.a} to ${u.b}`) : 'Not used'}</span>
            <b>{u ? duration(u.n) : ''}</b>
          </div>
        )
      })}
    </section>
  )
  const teamRows = !one && team.length > 0 && (
    <section className="pf-rows all" aria-label="Today's activity">
      <div className="pf-row head">
        <h3>Today&rsquo;s activity</h3>
        <Hours />
        <span>Today</span>
        <span>Usual day</span>
        <span>Waiting</span>
      </div>
      {team.map(({ p, usual, now: t, w }) => (
        <button type="button" className="pf-row" key={p.id} onClick={() => pick(p.id)}>
          <span>{p.name}</span>
          <Beat slots={t?.s ?? ''} today now={now} live={p.live} />
          <b>{t ? duration(t.n) : '–'}</b>
          <span>{duration(usual)}</span>
          <span className="pf-wait">
            {w?.age && <small>{w.age}</small>}
            <b>{w ? w.n : '–'}</b>
          </span>
        </button>
      ))}
    </section>
  )

  const seg = (
    <div className="seg pf-seg" role="group" aria-label="Period">
      {RANGES.map((r) => (
        <button key={r.id} type="button" className={range === r.id ? 'on' : ''} aria-pressed={range === r.id} onClick={() => setRange(r.id)}>
          {r.label}
        </button>
      ))}
    </div>
  )
  const about = (
    <details className="pf-about">
      <summary>How this is counted</summary>
      <ul>
        <li>Sent and received: everything in each person&rsquo;s own mailboxes, also what was done outside Pivot Mail. No junk or deleted mail. For everyone, a mailbox that several people open counts once.</li>
        <li>Reply time: from a client&rsquo;s first mail to the answer, nights and days off included. Half of the answers are faster.</li>
        <li>Waiting: mail in the Inbox from people outside Pivot, of the last 14 days, that nobody at Pivot has answered. Newsletters, automatic mail, copies (Cc) and a short &ldquo;thank you&rdquo; are left out. A guide, not exact.</li>
        <li>Time and activity: only Pivot Mail, while it is on screen and in use. A higher peak means busier.</li>
        <li>Reply time and waiting are counted while the person has Pivot Mail open. Only counts and times are kept, never what a mail says.</li>
      </ul>
    </details>
  )
  const wait = !data && (failed ? (
    <p className="pf-note" role="alert">
      Could not load the figures. Trying again.
    </p>
  ) : (
    <div className="pf-ghost" role="status" aria-label="Loading the figures">
      <span />
      <span />
      <span />
      <span />
    </div>
  ))

  return (
    <div className={`modal-backdrop settings-backdrop${leaving ? ' leaving' : ''}`} onMouseDown={(e) => e.target === e.currentTarget && close()}>
      <div
        ref={dialog}
        className="modal settings-modal pf"
        data-phone={phone || undefined}
        role="dialog"
        aria-modal="true"
        aria-labelledby="pf-title"
        tabIndex={-1}
        onKeyDown={(e) => {
          if (e.key !== 'Escape') return
          e.stopPropagation()
          close()
        }}
      >
        <div className="modal-head set-head">
          {phone && one && (
            <button type="button" className="icon-btn" onClick={() => setWho(null)} aria-label="Back to everyone">
              <Icon name="back" />
            </button>
          )}
          <h2 id="pf-title">{phone && one ? one.name : 'Staff performance'}</h2>
          {!phone && seg}
          {!(phone && one) && (
            <button type="button" className="btn pf-export" onClick={save} disabled={!data} aria-label="Export">
              <Icon name="download" size={16} /> {!phone && 'Export'}
            </button>
          )}
          <button type="button" className="icon-btn" onClick={close} aria-label="Close staff performance">
            <Icon name="close" />
          </button>
        </div>

        <div className="pf-body">
          {!phone && data && (
            <nav className="pf-nav" aria-label="People">
              <button type="button" className={`pf-all${who === null ? ' on' : ''}`} aria-current={who === null || undefined} onClick={() => pick(null)}>
                <span className="avatar person-pic">
                  <Icon name="users" size={16} />
                </span>
                <strong>Everyone</strong>
                <b>{all ? num(all.sent) : ''}</b>
              </button>
              <div className="pf-key" aria-hidden="true">
                <span>Last active</span>
                <span>Sent</span>
              </div>
              {list}
            </nav>
          )}
          <div className="pf-main" ref={main} key={phone ? (one ? 'one' : 'all') : 'main'}>
            {phone && seg}
            {sample && <p className="pf-note">Made-up people, for the preview.</p>}
            {wait}
            {data && !phone && (
              <div className="pf-title">
                {one && <PersonPic name={one.name} photo={photos[one.id]} />}
                <div>
                  <h3>{one ? one.name : 'Everyone'}</h3>
                  <p>{one ? companyName(one.company) : `${team.length} of ${people.length} people used Pivot Mail ${inRange}`}</p>
                </div>
                {one && (
                  <p className={`pf-last${one.live ? ' live' : ''}`}>
                    {!one.live && one.last !== null && <span>Last active</span>}
                    {lastWords(one, now)}
                  </p>
                )}
              </div>
            )}
            {phone && one && (
              <div className="pf-title">
                <PersonPic name={one.name} photo={photos[one.id]} live={one.live} />
                <div>
                  <p>{companyName(one.company)}</p>
                  <p className={one.live ? 'pf-now-word' : ''}>{lastWords(one, now)}</p>
                </div>
              </div>
            )}
            {figures}
            {phone && !one && data && (
              <>
                <div className="pf-key" aria-hidden="true">
                  <span>Tap a name for the details</span>
                  <span>Sent</span>
                </div>
                {list}
              </>
            )}
            {(!phone || one) && graphs}
            {rows}
            {!phone && teamRows}
            {data && about}
          </div>
        </div>
      </div>
    </div>
  )
}
