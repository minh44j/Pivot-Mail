import { useEffect, useRef, useState } from 'react'
import { Icon } from './Icon'

/**
 * Find inside the open conversation (Outlook's F4; Minhaj 2026-12-08). Looks through the headers and plain-text mail of the
 * reading pane and inside each mail's sealed frame (same origin, so its text can be read), marks every match with the CSS
 * highlight API (nothing in the mail is changed) and steps through them with Enter / Shift+Enter.
 */
type HL = { set: (k: string, v: unknown) => void; delete: (k: string) => void }
const hlOf = (w: Window | null): HL | null => {
  const c = (w as unknown as { CSS?: { highlights?: HL } } | null)?.CSS
  return c?.highlights ?? null
}
const HighlightOf = (w: Window | null): (new (...r: Range[]) => unknown) | null =>
  ((w as unknown as { Highlight?: new (...r: Range[]) => unknown } | null)?.Highlight ?? null)

const MAX = 1000

/** Every match of q (any letter case) in the text under root, as ranges of root's own document. */
export function matchRanges(root: Node, q: string): Range[] {
  const needle = q.toLocaleLowerCase()
  if (!needle) return []
  const doc = root.ownerDocument ?? document
  const nodes: { n: Text; start: number }[] = []
  let text = ''
  const walk = doc.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode: (n) => ((n.parentElement?.closest('script,style,button,.reader-find') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT)),
  })
  for (let n = walk.nextNode() as Text | null; n; n = walk.nextNode() as Text | null) {
    nodes.push({ n, start: text.length })
    text += n.data
  }
  const hay = text.toLocaleLowerCase()
  const out: Range[] = []
  let k = 0
  const locate = (i: number): [Text, number] => {
    while (k < nodes.length - 1 && (nodes[k + 1] as { start: number }).start <= i) k++
    const at = nodes[k] as { n: Text; start: number }
    return [at.n, i - at.start]
  }
  for (let i = hay.indexOf(needle); i >= 0 && out.length < MAX; i = hay.indexOf(needle, i + needle.length)) {
    const [sn, so] = locate(i)
    const keep = k
    const [en, eo] = locate(i + needle.length - 1)
    const r = doc.createRange()
    r.setStart(sn, so)
    r.setEnd(en, eo + 1)
    out.push(r)
    k = keep
  }
  return out
}

const FRAME_STYLE = '::highlight(pm-rfind){background:#ffe58a;color:inherit}::highlight(pm-rfind-cur){background:#ff9632;color:#000}'

export function ReaderFind({ root, onClose, watch }: { root: React.RefObject<HTMLElement | null>; onClose: () => void; watch: string }) {
  const [q, setQ] = useState('')
  const [count, setCount] = useState(0)
  const [cur, setCur] = useState(0)
  const ranges = useRef<Range[]>([])
  const input = useRef<HTMLInputElement>(null)
  const [tick, setTick] = useState(0)

  useEffect(() => input.current?.focus(), [])

  // The windows that hold text: the app's own, and each mail frame.
  const scopes = (): { win: Window; node: Node }[] => {
    const el = root.current
    if (!el) return []
    const out: { win: Window; node: Node }[] = [{ win: window, node: el }]
    for (const f of Array.from(el.querySelectorAll('iframe'))) {
      const d = f.contentDocument
      const box = d?.getElementById('pm-mail')
      if (d && box && f.contentWindow) {
        if (!d.getElementById('pm-rfind-style')) {
          const s = d.createElement('style')
          s.id = 'pm-rfind-style'
          s.textContent = FRAME_STYLE
          d.head.appendChild(s)
        }
        out.push({ win: f.contentWindow, node: box })
      }
    }
    return out
  }

  const clear = () => {
    for (const w of [window, ...Array.from(root.current?.querySelectorAll('iframe') ?? []).map((f) => f.contentWindow)]) {
      const h = hlOf(w)
      h?.delete('pm-rfind')
      h?.delete('pm-rfind-cur')
    }
  }

  // Matches, worked out again when the words, the mail on screen or a frame's content change (frames load late: re-checked shortly after).
  useEffect(() => {
    const all: Range[] = []
    clear()
    for (const s of scopes()) {
      const rs = matchRanges(s.node, q)
      all.push(...rs)
      const H = HighlightOf(s.win)
      const h = hlOf(s.win)
      if (H && h && rs.length) h.set('pm-rfind', new H(...rs))
    }
    ranges.current = all
    setCount(all.length)
    setCur((c) => (all.length === 0 ? 0 : Math.min(c, all.length - 1)))
    const t = window.setTimeout(() => setTick((x) => (x < 3 ? x + 1 : x)), 500)
    return () => window.clearTimeout(t)
  }, [q, watch, tick]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => () => clear(), []) // eslint-disable-line react-hooks/exhaustive-deps

  // The current match: its own colour, scrolled into the middle.
  useEffect(() => {
    const r = ranges.current[cur]
    for (const s of scopes()) hlOf(s.win)?.delete('pm-rfind-cur')
    if (!r) return
    const w = r.startContainer.ownerDocument?.defaultView ?? null
    const H = HighlightOf(w)
    if (H) hlOf(w)?.set('pm-rfind-cur', new H(r))
    r.startContainer.parentElement?.scrollIntoView({ block: 'center', behavior: 'smooth' })
  }, [cur, count]) // eslint-disable-line react-hooks/exhaustive-deps

  const step = (d: number) => count && setCur((c) => (c + d + count) % count)

  return (
    <div className="reader-find" role="search" aria-label="Find in this mail">
      <Icon name="search" size={14} tone="gray" />
      <input
        ref={input}
        className="input"
        value={q}
        placeholder="Find in this mail"
        aria-label="Find in this mail"
        onChange={(e) => {
          setQ(e.target.value)
          setCur(0)
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault()
            step(e.shiftKey ? -1 : 1)
          } else if (e.key === 'Escape') {
            e.preventDefault()
            e.stopPropagation()
            onClose()
          }
        }}
      />
      <span className="rf-count" aria-live="polite">
        {q ? (count ? `${cur + 1} of ${count}${count >= MAX ? '+' : ''}` : 'No results') : ''}
      </span>
      <button type="button" className="icon-btn" aria-label="Previous match" disabled={!count} onClick={() => step(-1)}>
        <Icon name="chevron" size={14} className="rf-up" />
      </button>
      <button type="button" className="icon-btn" aria-label="Next match" disabled={!count} onClick={() => step(1)}>
        <Icon name="chevron" size={14} />
      </button>
      <button type="button" className="icon-btn" aria-label="Close find" onClick={onClose}>
        <Icon name="close" size={14} />
      </button>
    </div>
  )
}
