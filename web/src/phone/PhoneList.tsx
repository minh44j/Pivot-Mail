import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { SenderAvatar } from '../components/SenderAvatar'
import { Icon } from '../components/Icon'
import type { IconName } from '../components/Icon'
import { reduced } from '../motion'
import { useSettings } from '../settings'
import { FOLDER_TAG } from '../searchScope'
import type { Message, Row } from '../types'
import { formatListTime, groupLabel } from '../util'
import { fmtWhen } from '../when'
import { tick, useSwipes, useTextSize } from './prefs'
import type { SwipeAction } from './prefs'
import { Skeletons, fromStart } from './PhoneStart'
import { own } from './back'
import { path } from './spring'
import { PULL_AT, armAt, commits, speedOf, direction, pulled, stiff } from './swipe'

/** Outlook's own measure on an iPhone: 87 points a mail, with two lines of its text. */
/** A mail: 86 px with letters of the normal size */
const rowOf = (percent: number) => Math.round(14 + (72 * percent) / 100)
const HEAD = 36
const EASE = 'cubic-bezier(0.3, 0.2, 0.2, 1)'

interface Props {
  rows: Row[]
  /** Mails picked by press and hold; while there are any, a tap picks instead of opening */
  picked: string[]
  onOpen: (id: string) => void
  onPick: (id: string) => void
  onAction: (id: string, action: Exclude<SwipeAction, 'none'>) => void
  onRefresh?: () => Promise<unknown>
  /** Mailbox of each mail, when several are shown together */
  accounts?: Record<string, { name: string; colour: string }>
  showFolder?: boolean
  /** What the list shows: a change starts it from the top */
  identity: string
  /** Shown in place of the mails when there are none */
  empty?: ReactNode
  foot?: ReactNode
  loading?: boolean
}

type Item = { head: string; key: string } | { row: Row; key: string }

const LOOK: Record<Exclude<SwipeAction, 'none'>, { icon: IconName; label: (m: Row) => string }> = {
  delete: { icon: 'trash', label: () => 'Delete' },
  archive: { icon: 'archive', label: () => 'Archive' },
  flag: { icon: 'flag', label: (r) => (r.msg.flagged ? 'Unflag' : 'Flag') },
  unread: { icon: 'eye', label: (r) => (r.unread ? 'Read' : 'Unread') },
}

/** The first words of a mail as one clean line. */
const preview = (m: Message): string => m.body.slice(0, 400).replace(/&(?:zwnj|zwj|nbsp|shy|#8199|#847|#x?[0-9a-f]{2,5});?/gi, ' ').replace(/https?:\/\/\S+|<>|[\u200b-\u200f\u2060\ufeff\u00ad\u034f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 160)

export function PhoneList({ rows, picked, onOpen, onPick, onAction, onRefresh, accounts, showFolder, identity, empty, foot, loading }: Props) {
  const { colours } = useSettings()
  const swipes = useSwipes()
  const picking = picked.length > 0
  const box = useRef<HTMLDivElement>(null)
  const track = useRef<HTMLDivElement>(null)
  const [win, setWin] = useState({ top: 0, height: 800 })

  const ROW = rowOf(useTextSize())
  // Larger or smaller letters: the mails at the top of the screen stay there.
  const rowWas = useRef(ROW)
  useLayoutEffect(() => {
    const el = box.current
    if (el && rowWas.current !== ROW) el.scrollTop = (el.scrollTop * ROW) / rowWas.current
    rowWas.current = ROW
  }, [ROW])
  const items = useMemo<Item[]>(() => {
    const out: Item[] = []
    let last = ''
    for (const row of rows) {
      const head = groupLabel(row.msg.date)
      // Today needs no heading: every time on it says so.
      if (head !== last && head !== 'Today') out.push({ head, key: `h-${head}` })
      last = head
      out.push({ row, key: row.msg.id })
    }
    return out
  }, [rows])
  const { tops, total } = useMemo(() => {
    const tops: number[] = []
    let y = 0
    for (const it of items) {
      tops.push(y)
      y += 'head' in it ? HEAD : ROW
    }
    return { tops, total: y }
  }, [items, ROW])

  // Only the rows near the screen exist. The window moves in steps, so scrolling draws nothing new most of the time.
  const small = useRef({ last: 0, way: 0, from: 0 })
  const onScroll = () => {
    const el = box.current
    if (!el) return
    const top = Math.max(0, el.scrollTop)
    // Going down the top of the screen gets smaller, going up it comes back (said on the element itself: nothing is drawn anew for it).
    const s = small.current
    const at = Math.min(top, el.scrollHeight - el.clientHeight)
    if (s.way !== Math.sign(at - s.last) && at !== s.last) Object.assign(s, { way: Math.sign(at - s.last), from: s.last })
    s.last = at
    const page = el.closest<HTMLElement>('.ph-mail')
    if (page) {
      if (at < 24) delete page.dataset.small
      else if (s.way > 0 && at - s.from > 28 && at > 70) page.dataset.small = '1'
      else if (s.way < 0 && s.from - at > 28) delete page.dataset.small
    }
    if (Math.abs(top - win.top) > ROW * 3 || el.clientHeight !== win.height) setWin({ top, height: el.clientHeight })
  }
  useEffect(() => {
    const el = box.current
    if (!el) return
    const ro = new ResizeObserver(() => setWin((w) => ({ ...w, height: el.clientHeight })))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  useEffect(() => {
    if (box.current) box.current.scrollTop = 0
  }, [identity])
  // The first mails take the place of the grey shapes: those fade away while the mails rise in, one shortly after the other.
  const [begun] = useState(fromStart)
  const waited = useRef(begun)
  const [fading, setFading] = useState(false)
  // Between the mailboxes being known and the first look at them there is a moment that is neither loading nor empty.
  const [soon, setSoon] = useState(begun)
  useEffect(() => {
    if (!soon) return
    const t = window.setTimeout(() => setSoon(false), loading ? 0 : 1200)
    return () => window.clearTimeout(t)
  }, [soon, loading])
  const coming = loading || soon
  useLayoutEffect(() => {
    if (rows.length === 0) {
      waited.current = Boolean(coming)
      return
    }
    if (!waited.current) return
    waited.current = false
    if (reduced()) return
    setFading(true)
    const list = box.current?.querySelector<HTMLElement>('.ph-rows')
    for (const a of list?.getAnimations() ?? []) a.cancel()
    list?.querySelectorAll<HTMLElement>('.pr, .pr-day').forEach((r, i) => {
      if (i > 11) return
      const face = r.querySelector('.pr-face') ?? r
      face.animate(face === r ? [{ opacity: 0 }, { opacity: 1 }] : [{ opacity: 0, transform: 'translateY(18px)' }, { opacity: 1, transform: 'none' }], { duration: 620, delay: 160 + i * 60, easing: EASE, fill: 'backwards' })
    })
  }, [rows, coming])
  useEffect(() => {
    if (!fading) return
    const t = window.setTimeout(() => setFading(false), 320)
    return () => window.clearTimeout(t)
  }, [fading])
  // Mail that arrives (or comes back with Undo) settles in from above while the others make room.
  const known = useRef<{ identity: string; ids: Set<string> }>({ identity: '', ids: new Set() })
  useLayoutEffect(() => {
    const was = known.current
    known.current = { identity, ids: new Set(rows.map((r) => r.msg.id)) }
    if (was.identity !== identity || was.ids.size === 0 || reduced()) return
    const fresh = rows.filter((r) => !was.ids.has(r.msg.id))
    if (fresh.length > 12) return
    for (const r of fresh)
      box.current?.querySelector(`.pr[data-id="${CSS.escape(r.msg.id)}"] .pr-face`)?.animate([{ opacity: 0, transform: 'translateY(-16px) scale(0.98)' }, { opacity: 1, transform: 'none' }], { duration: 420, easing: EASE })
  }, [rows, identity])

  const from = win.top - ROW * 8
  const to = win.top + win.height + ROW * 8
  const shown = items.map((it, i) => ({ it, y: tops[i] as number })).filter(({ y }) => y + ROW > from && y < to)

  /* ---------- one finger on a row: tap, hold, or swipe ---------- */
  const latest = useRef({ rows, swipes, picking, onOpen, onPick, onAction, onRefresh })
  useEffect(() => {
    latest.current = { rows, swipes, picking, onOpen, onPick, onAction, onRefresh }
  })
  useEffect(() => {
    const el = box.current
    if (!el) return
    let g: { id: number; row: Row; el: HTMLElement; face: HTMLElement; under: HTMLElement; x: number; y: number; dx: number; mode: 'x' | null; armed: boolean; t: { x: number; at: number }[]; hold: number; held: boolean; edge: boolean } | null = null
    /** The tap that ends a swipe or a hold must not also open the mail. */
    let deaf = 0

    // (at the speed it was let go: spring.ts)
    const ride = (face: HTMLElement, way: number[], done: () => void) => void (face.animate(way.map((x) => ({ transform: `translateX(${x}px)` })), { duration: (way.length - 1) * 16 }).onfinish = done)
    const home = (face: HTMLElement, x: number, under: HTMLElement, speed = 0) => {
      face.style.transform = ''
      const done = () => delete under.dataset.on
      if (reduced()) return done()
      ride(face, path(x, 0, speed), done)
    }
    const drop = () => {
      if (!g) return
      window.clearTimeout(g.hold)
      g.el.classList.remove('press')
      if (g.mode === 'x') home(g.face, g.dx, g.under)
      g = null
    }
    const down = (e: PointerEvent) => {
      deaf = 0
      if (!e.isPrimary || (e.pointerType === 'mouse' && e.button !== 0)) return drop()
      const r = (e.target as Element).closest<HTMLElement>('.pr')
      const row = r && latest.current.rows.find((x) => x.msg.id === r.dataset.id)
      if (!r || !row || r.dataset.going) return
      drop()
      // The edge of the screen belongs to the folders in the Home Screen app (back.ts): a mail must not be deleted there.
      const edge = own() && e.clientX <= 24
      const now = { id: e.pointerId, row, el: r, face: r.querySelector('.pr-face') as HTMLElement, under: r.querySelector('.pr-under') as HTMLElement, x: e.clientX, y: e.clientY, dx: 0, mode: null, armed: false, t: [{ x: e.clientX, at: e.timeStamp }], hold: 0, held: false, edge }
      now.hold = window.setTimeout(() => {
        if (g !== now || now.mode) return
        now.held = true
        deaf = performance.now() + 800
        r.classList.remove('press')
        tick(14)
        latest.current.onPick(row.msg.id)
      }, 430)
      g = now
      window.setTimeout(() => g === now && !now.mode && !now.held && r.classList.add('press'), 70)
    }
    const move = (e: PointerEvent) => {
      if (!g || e.pointerId !== g.id) return
      const dx = e.clientX - g.x
      const dy = e.clientY - g.y
      if (!g.mode) {
        const d = direction(dx, dy)
        if (!d) return
        window.clearTimeout(g.hold)
        g.el.classList.remove('press')
        if (d === 'y' || g.edge || g.held || latest.current.picking) {
          if (d === 'x') deaf = performance.now() + 300
          g = null
          return
        }
        g.mode = 'x'
        g.x += Math.sign(dx) * 9 // starts from the finger, without a jump
        g.el.setPointerCapture?.(e.pointerId)
      }
      g.t.push({ x: e.clientX, at: e.timeStamp })
      if (g.t.length > 16) g.t.splice(1, 1)
      const raw = e.clientX - g.x
      const act = raw > 0 ? latest.current.swipes.right : latest.current.swipes.left
      g.dx = act === 'none' ? stiff(raw) : raw
      g.face.style.transform = `translateX(${g.dx}px)`
      g.under.dataset.on = raw > 0 ? 'right' : 'left'
      const armed = act !== 'none' && Math.abs(raw) >= armAt(g.el.clientWidth)
      if (armed !== g.armed) {
        g.armed = armed
        g.under.dataset.armed = armed ? '1' : ''
        if (armed) tick()
      }
    }
    const up = (e: PointerEvent) => {
      if (!g || e.pointerId !== g.id) return
      const now = g
      g = null
      window.clearTimeout(now.hold)
      now.el.classList.remove('press')
      if (now.mode !== 'x') return
      deaf = performance.now() + 350
      const speed = speedOf(now.t, e.timeStamp)
      const act = now.dx > 0 ? latest.current.swipes.right : latest.current.swipes.left
      now.under.dataset.armed = ''
      if (act === 'none' || !commits(now.dx, now.el.clientWidth, speed)) return home(now.face, now.dx, now.under, speed)
      const id = now.row.msg.id
      if (act === 'flag' || act === 'unread') {
        latest.current.onAction(id, act)
        // The flag pops in as the mail glides back.
        if (act === 'flag' && !reduced()) window.setTimeout(() => now.el.querySelector('.pr-flag')?.animate([{ transform: 'scale(0)' }, { transform: 'scale(1.5)', offset: 0.55 }, { transform: 'none' }], { duration: 520, easing: 'ease-in-out' }), 160)
        return home(now.face, now.dx, now.under, speed)
      }
      // The mail leaves the way it was pushed; then the ones below close up.
      const end = Math.sign(now.dx) * now.el.clientWidth
      now.el.dataset.going = '1'
      now.under.dataset.armed = '1'
      const act2 = () => {
        now.face.style.transform = `translateX(${end}px)`
        latest.current.onAction(id, act)
        // It was refused (offline, a folder it cannot leave): the mail comes back.
        window.setTimeout(() => {
          delete now.el.dataset.going
          now.under.dataset.armed = ''
          if (now.el.isConnected) home(now.face, end, now.under)
        }, 450)
      }
      if (reduced()) return act2()
      // It is taken out at once, and a picture of it flies on underneath: the ones below need not wait until it has left.
      const fly = now.el.cloneNode(true) as HTMLElement
      fly.classList.add('pr-flying')
      fly.removeAttribute('data-id')
      fly.setAttribute('aria-hidden', 'true')
      fly.inert = true
      now.el.parentElement?.prepend(fly)
      ride(fly.querySelector('.pr-face') as HTMLElement, path(now.dx, end, speed, 0.02, 300), () => {
        ;(fly.querySelector('.pr-face') as HTMLElement).style.visibility = 'hidden'
        window.setTimeout(() => fly.remove(), 220)
      })
      act2()
    }
    const click = (e: MouseEvent) => {
      const r = (e.target as Element).closest<HTMLElement>('.pr')
      if (!r?.dataset.id || r.dataset.going) return
      if (performance.now() < deaf) return
      if (latest.current.picking || (e.target as Element).closest('.pr-av')) {
        tick()
        latest.current.onPick(r.dataset.id)
      } else latest.current.onOpen(r.dataset.id)
    }
    const menu = (e: Event) => e.preventDefault()
    el.addEventListener('pointerdown', down)
    el.addEventListener('pointermove', move)
    el.addEventListener('pointerup', up)
    el.addEventListener('pointercancel', drop)
    el.addEventListener('click', click)
    el.addEventListener('contextmenu', menu)
    return () => {
      drop()
      el.removeEventListener('pointerdown', down)
      el.removeEventListener('pointermove', move)
      el.removeEventListener('pointerup', up)
      el.removeEventListener('pointercancel', drop)
      el.removeEventListener('click', click)
      el.removeEventListener('contextmenu', menu)
    }
  }, [])

  /* ---------- pull down to refresh ---------- */
  const spin = useRef<HTMLDivElement>(null)
  const busy = useRef(false)
  const canRefresh = Boolean(onRefresh)
  useEffect(() => {
    const el = box.current
    const t = track.current
    const s = spin.current
    if (!el || !t || !s || !canRefresh) return
    let y0 = 0
    let x0 = 0
    let on: boolean | null = null
    let at = 0
    let fetching = 0
    const place = (y: number, glide = false) => {
      t.style.transition = s.style.transition = glide ? `transform 380ms ${EASE}, opacity 300ms` : 'none'
      t.style.transform = y ? `translateY(${y}px)` : ''
      s.style.transform = `translate(-50%, ${y - 40}px)`
      s.style.opacity = String(Math.min(1, y / 40))
      s.style.setProperty('--turn', `${Math.min(1, y / PULL_AT) * 290}deg`)
      at = y
    }
    const start = (e: TouchEvent) => {
      on = e.touches.length === 1 && el.scrollTop <= 0 && !busy.current && !latest.current.picking ? null : false
      y0 = e.touches[0]?.clientY ?? 0
      x0 = e.touches[0]?.clientX ?? 0
    }
    const move = (e: TouchEvent) => {
      if (on === false) return
      const dy = (e.touches[0]?.clientY ?? 0) - y0
      if (on === null) {
        const d = direction((e.touches[0]?.clientX ?? 0) - x0, dy)
        if (dy > 0 && d !== 'x' && e.cancelable && el.scrollTop <= 0) e.preventDefault() // the page must not bounce by itself first
        if (!d) return
        on = d === 'y' && dy > 0 && el.scrollTop <= 0
        if (!on) return
      }
      if (e.cancelable) e.preventDefault()
      const y = pulled(dy)
      const ready = y >= PULL_AT
      if (ready !== s.classList.contains('ready')) {
        s.classList.toggle('ready', ready)
        if (ready) tick()
      }
      place(y)
    }
    const end = () => {
      if (on !== true) return
      on = false
      const go = at >= PULL_AT
      s.classList.remove('ready')
      if (!go) return place(0, true)
      busy.current = true
      s.classList.add('busy')
      place(54, true)
      // The wheel only says "I heard you", then goes. Fetching carries on by itself: new mail slides in when it is there, and a
      // failure says so (Minhaj, 2026-12-23: a wheel that waits for the end makes it look slow).
      const now = performance.now()
      if (now > fetching) {
        fetching = now + 30_000 // a second pull does not start another one meanwhile
        void Promise.resolve(latest.current.onRefresh?.()).catch(() => {}).finally(() => (fetching = 0))
      }
      window.setTimeout(() => {
        busy.current = false
        s.classList.remove('busy')
        place(0, true)
      }, 900)
    }
    el.addEventListener('touchstart', start, { passive: true })
    el.addEventListener('touchmove', move, { passive: false })
    el.addEventListener('touchend', end)
    el.addEventListener('touchcancel', end)
    return () => {
      el.removeEventListener('touchstart', start)
      el.removeEventListener('touchmove', move)
      el.removeEventListener('touchend', end)
      el.removeEventListener('touchcancel', end)
    }
  }, [canRefresh])

  const side = (row: Row, dir: 'right' | 'left') => {
    const act = swipes[dir]
    if (act === 'none') return null
    return (
      <span className={`pr-act ${dir}`} data-act={act}>
        <Icon name={LOOK[act].icon} size={20} />
        <b>{LOOK[act].label(row)}</b>
      </span>
    )
  }

  return (
    <div className="ph-listbox">
      <div className="ph-spin" ref={spin} aria-hidden="true">
        <svg viewBox="0 0 24 24" width="22" height="22">
          <path d="M20 12a8 8 0 1 1-2.6-5.9" />
          <path d="M20.5 3.2v4.3h-4.3" />
        </svg>
      </div>
      {fading && <Skeletons leaving />}
      <div className="ph-scroll" id="message-list" ref={box} onScroll={onScroll} role={rows.length > 0 ? 'list' : 'region'} aria-label="Messages" tabIndex={-1}>
        <div ref={track} className="ph-track" data-picking={picking || undefined}>
          {rows.length === 0 ? (
            coming ? (
              <div aria-busy="true" aria-label="Loading your mail">
                <Skeletons steady={begun} />
              </div>
            ) : (
              <div className="ph-empty">{empty}</div>
            )
          ) : (
            <div key={identity} className="ph-rows" style={{ height: total }}>
              {shown.map(({ it, y }) => {
                if ('head' in it)
                  return (
                    <div key={it.key} className="pr-day" style={{ transform: `translateY(${y}px)`, height: HEAD }}>
                      {it.head}
                    </div>
                  )
                const { row } = it
                const { msg } = row
                const on = picked.includes(msg.id)
                const out = msg.folder === 'sent' || msg.folder === 'drafts' || msg.folder === 'scheduled'
                const who = out ? (msg.to[0] ?? msg.cc?.[0] ?? msg.bcc?.[0]) : msg.from
                const acc = accounts?.[msg.accountId]
                const name = who?.name || who?.email || (out ? 'No recipient' : 'Unknown sender')
                return (
                  <div key={it.key} role="listitem" className={`pr${row.unread ? ' unread' : ''}${on ? ' picked' : ''}`} data-id={msg.id} style={{ transform: `translateY(${y}px)`, height: ROW }}>
                    <div className="pr-under" aria-hidden="true">
                      {side(row, 'right')}
                      {side(row, 'left')}
                    </div>
                    <div className="pr-face" role="button" tabIndex={0} aria-pressed={picking ? on : undefined} aria-label={`${row.unread ? 'Unread. ' : ''}${name}. ${msg.subject}. ${formatListTime(msg.date)}${acc ? `. In ${acc.name}` : ''}`} onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), picking ? onPick(msg.id) : onOpen(msg.id))}>
                      <span className="pr-av">
                        <SenderAvatar email={who?.email ?? ''} name={name} size={40} />
                        {acc && (
                          <i className="pr-box" style={{ ['--ac' as string]: acc.colour }} aria-hidden="true">
                            {(acc.name.trim()[0] ?? '?').toUpperCase()}
                          </i>
                        )}
                        <span className="pr-tick">
                          <Icon name="check" size={18} />
                        </span>
                      </span>
                      <span className="pr-main">
                        <span className="pr-l1">
                          <span className="pr-from" dir="auto">
                            {out ? `To: ${name}` : name}
                          </span>
                          <time>{formatListTime(msg.date).replace(/^0/, '')}</time>
                        </span>
                        <span className="pr-l2">
                          <span className="pr-sub" dir="auto">
                            {msg.subject || '(no subject)'}
                          </span>
                          {msg.colour && <i className={`pr-dot dot c-${msg.colour}`} role="img" aria-label={`Colour: ${colours.find((c) => c.id === msg.colour)?.label ?? ''}`} />}
                          {msg.pinned && <Icon name="pin" size={14} className="pr-pin" />}
                          {msg.senderHigh && <Icon name="important" size={14} tone="red" />}
                          {(msg.attachments.length > 0 || msg.hasAttachments) && <Icon name="clip" size={14} />}
                          {msg.flagged && <Icon name="flag" size={14} className="pr-flag" />}
                          {row.count > 1 && <span className="pr-n">{row.count}</span>}
                        </span>
                        <span className="pr-l3">
                          <span className="pr-prev" dir="auto">
                            {preview(msg) || 'No text'}
                          </span>
                          <span className="pr-tags">
                            {msg.sendAt && <span className="pr-tag">Sends {fmtWhen(msg.sendAt)}</span>}
                            {msg.snoozedUntil && <span className="pr-tag">Until {fmtWhen(msg.snoozedUntil)}</span>}
                            {msg.dueAt && <span className="pr-tag">Due {fmtWhen(msg.dueAt)}</span>}
                            {showFolder && FOLDER_TAG[msg.folder] && <span className="pr-tag">{FOLDER_TAG[msg.folder]}</span>}
                          </span>
                        </span>
                      </span>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
          {foot}
        </div>
      </div>
    </div>
  )
}
