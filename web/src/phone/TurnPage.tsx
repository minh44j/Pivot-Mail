import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { Icon } from '../components/Icon'
import { SenderAvatar } from '../components/SenderAvatar'
import { reduced } from '../motion'
import type { Row } from '../types'
import { formatShortDate } from '../util'
import { Arc } from './Arc'
import { listenEdge, own } from './back'
import { tick } from './prefs'
import { glideOn, path } from './spring'
import { listenTurn, setPageTurn, setTurner } from './turn'

const GAP = 10
const reader = () => document.querySelector<HTMLElement>('.ph-reader:not(.ph-turn)')

/** The neighbour of the open mail. It comes in beside it as a page with its top and first words, and the mail itself takes its place. */
export function Turn({ rows, openId, reading, onOpen }: { rows: Row[]; openId: string | null; reading: boolean; onOpen: (id: string) => void }) {
  const [peek, setPeek] = useState<{ row: Row; step: 1 | -1 } | null>(null)
  const el = useRef<HTMLDivElement>(null)
  const x = useRef(0)
  const busy = useRef(false)
  const now = useRef({ rows, openId, onOpen })
  useEffect(() => {
    now.current = { rows, openId, onOpen }
  })
  const width = () => window.innerWidth + GAP
  const put = (step: 1 | -1) => {
    const r = reader()
    for (const [e, at] of [[r, x.current], [el.current, x.current + step * width()]] as const) {
      if (!e) continue
      e.style.transition = 'none'
      e.style.transform = `translateX(${at}px)`
    }
  }
  useLayoutEffect(() => {
    if (peek && !busy.current) put(peek.step)
  }, [peek])

  useEffect(() => {
    if (!reading) return
    const beside = (step: 1 | -1): Row | undefined => {
      const { rows, openId } = now.current
      let i = rows.findIndex((r) => r.msg.id === openId)
      if (i < 0) return undefined
      // (a draft opens the writing page, not this one)
      for (i += step; rows[i]?.msg.folder === 'drafts'; i += step);
      return rows[i]
    }
    const clear = () => {
      const r = reader()
      if (r) r.style.transform = r.style.transition = ''
      busy.current = false
      x.current = 0
      setPeek(null)
    }
    /** It has arrived: the mail itself opens behind its page, which then fades away. */
    const arrive = (row: Row, then?: () => void) => {
      const r = reader()
      if (r) r.dataset.turned = '1'
      flushSync(() => now.current.onOpen(row.msg.id))
      if (r) r.style.transform = r.style.transition = ''
      then?.()
      // The list behind goes along, so that Back ends at this mail.
      const list = document.getElementById('message-list')
      const line = list?.querySelector<HTMLElement>(`.pr[data-id="${CSS.escape(row.msg.id)}"]`)
      if (list && line) {
        const a = line.getBoundingClientRect()
        const b = list.getBoundingClientRect()
        if (a.top < b.top + 8) list.scrollTop -= b.top + 8 - a.top
        else if (a.bottom > b.bottom - 110) list.scrollTop += a.bottom - b.bottom + 110
      }
      requestAnimationFrame(() =>
        requestAnimationFrame(() => {
          const gone = () => {
            clear()
            if (r) delete r.dataset.turned
          }
          const a = el.current?.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 180, easing: 'ease-in-out', fill: 'forwards' })
          if (a) a.onfinish = gone
          else gone()
        }),
      )
    }
    const go = (row: Row, step: 1 | -1, speed: number, then?: () => void) => {
      const r = reader()
      const e = el.current
      busy.current = true
      if (!r || !e || reduced()) return arrive(row, then)
      const way = path(x.current, -step * width(), speed, speed === 0 && x.current === 0 ? 0.017 : 0.02)
      r.style.transform = `translateX(${-step * width()}px)`
      e.style.transform = 'translateX(0)'
      glideOn(r, 'X', way)
      r.style.transition = 'none'
      glideOn(e, 'X', way.map((p) => p + step * width()), () => arrive(row, then))
    }
    setTurner({
      has: (step) => !busy.current && !!beside(step),
      at: (d, step) => {
        if (busy.current) return
        x.current = d
        const row = beside(step)
        setPeek((was) => (!row ? null : was?.row === row && was.step === step ? was : { row, step }))
        put(step)
      },
      end: (d, step, speed, ok) => {
        if (busy.current) return
        x.current = d
        const row = beside(step)
        if (ok && row) {
          tick()
          flushSync(() => setPeek((was) => (was?.row === row ? was : { row, step })))
          return go(row, step, speed)
        }
        const r = reader()
        if (!r || reduced()) return clear()
        busy.current = true
        const way = path(d, 0, speed)
        r.style.transform = ''
        glideOn(r, 'X', way, clear)
        if (el.current) {
          el.current.style.transform = `translateX(${step * width()}px)`
          glideOn(el.current, 'X', way.map((p) => p + step * width()))
        }
      },
    })
    setPageTurn((step, then) => {
      const row = busy.current ? undefined : beside(step)
      if (!row) return false
      x.current = 0
      flushSync(() => setPeek({ row, step }))
      go(row, step, 0, then)
      return true
    })
    const page = reader()
    const offs = page ? [listenTurn(page), ...(own() ? [] : [listenEdge(page)])] : []
    return () => {
      setTurner(null)
      setPageTurn(null)
      offs.forEach((f) => f())
    }
  }, [reading])

  if (!peek) return null
  const m = peek.row.msg
  const mine = m.folder === 'sent' || m.folder === 'scheduled'
  return (
    <div ref={el} className="ph-reader ph-turn" aria-hidden="true" inert>
      <section className="reader">
        <Arc />
        <header className="ph-top ph-readtop">
          <span className="ph-ic">
            <Icon name="back" size={24} />
          </span>
          <span className="grow" />
          {(['archive', 'trash', 'flag', 'more'] as const).map((n) => (
            <span key={n} className={`ph-ic${n === 'flag' && m.flagged ? ' on-flag' : ''}`}>
              <Icon name={n} size={n === 'more' ? 24 : 20} />
            </span>
          ))}
        </header>
        <div className="reader-body">
          <div className="reader-scroll">
            <h2 className="ph-subject" dir="auto">
              {m.subject || '(no subject)'}
            </h2>
            <article className="msg open">
              <div className="msg-head">
                <SenderAvatar email={m.from.email} name={m.from.name} size={40} />
                <span className="grow msg-who">
                  <span className="msg-line">
                    <strong>{m.from.name || m.from.email}</strong>
                    <small className="msg-date">{formatShortDate(m.date)}</small>
                  </span>
                </span>
              </div>
              <div className="msg-content">
                <p className="ph-peek" dir="auto">
                  {m.body.slice(0, 600)}
                </p>
              </div>
            </article>
          </div>
        </div>
        <nav className="ph-reply">
          <span className="ph-answer">
            <Icon name="reply" size={18} />
            <span>{`Reply to ${(mine ? m.to[0]?.name || m.to[0]?.email : m.from.name || m.from.email) ?? ''}…`}</span>
          </span>
          <span className="ph-round">
            <Icon name="replyAll" size={20} />
          </span>
          <span className="ph-round">
            <Icon name="forward" size={20} />
          </span>
        </nav>
      </section>
    </div>
  )
}
