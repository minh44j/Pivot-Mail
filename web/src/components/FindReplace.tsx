import { useCallback, useEffect, useRef, useState } from 'react'
import { Icon } from './Icon'

/**
 * Find and replace inside the mail being written, as in Outlook (Ctrl+H, Ctrl+F): every match is marked without touching the
 * text (the browser's highlight layer), the current one stronger; Replace and Replace all go through the editor so Undo works.
 */

type HL = { set(name: string, h: unknown): void; delete(name: string): void }
const highlights = (): HL | null => (typeof CSS !== 'undefined' && 'highlights' in CSS ? (CSS as unknown as { highlights: HL }).highlights : null)
const makeHighlight = (ranges: Range[]): unknown => {
  const H = (window as unknown as { Highlight?: new (...r: Range[]) => unknown }).Highlight
  return H ? new H(...ranges) : null
}

/** Every match of `q` in the editor's text, also across formatting (a word half bold is still found). */
export function findRanges(root: HTMLElement, q: string, matchCase: boolean): Range[] {
  return findAt(root, q, matchCase).map(([a, b]) => rangeAt(root, a, b)!)
}

/** Where each match starts and ends in the editor's whole text. */
export function findAt(root: HTMLElement, q: string, matchCase: boolean): [number, number][] {
  if (!q) return []
  const text = root.textContent ?? ''
  const hay = matchCase ? text : text.toLowerCase()
  const needle = matchCase ? q : q.toLowerCase()
  const out: [number, number][] = []
  for (let i = hay.indexOf(needle); i >= 0 && out.length < 2000; i = hay.indexOf(needle, i + needle.length)) out.push([i, i + needle.length])
  return out
}

/** A range over characters a..b of the editor's whole text, worked out fresh from the current text nodes. */
export function rangeAt(root: HTMLElement, a: number, b: number): Range | null {
  const nodes: { node: Text; start: number }[] = []
  let text = ''
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
  for (let n = walker.nextNode() as Text | null; n; n = walker.nextNode() as Text | null) {
    nodes.push({ node: n, start: text.length })
    text += n.data
  }
  if (nodes.length === 0) return null
  const at = (i: number, end: boolean): [Text, number] => {
    let k = nodes.length - 1
    for (let j = 0; j < nodes.length; j++) {
      const nx = nodes[j + 1]
      if (!nx || (end ? i <= nx.start : i < nx.start)) {
        k = j
        break
      }
    }
    const n = nodes[k]!
    return [n.node, i - n.start]
  }
  const r = document.createRange()
  const [sn, so] = at(a, false)
  const [en, eo] = at(b, true)
  r.setStart(sn, so)
  r.setEnd(en, eo)
  return r
}

export function FindReplace({ editor, onChange, onClose, replaceOpen }: { editor: React.RefObject<HTMLDivElement | null>; onChange: () => void; onClose: () => void; replaceOpen: boolean }) {
  const [q, setQ] = useState(() => {
    const s = document.getSelection()?.toString() ?? ''
    return s.length < 80 && !s.includes('\n') ? s : ''
  })
  const [rep, setRep] = useState('')
  const [matchCase, setMatchCase] = useState(false)
  const [showRep, setShowRep] = useState(replaceOpen)
  const [ranges, setRanges] = useState<Range[]>([])
  const [cur, setCur] = useState(0)
  const findBox = useRef<HTMLInputElement>(null)

  const recompute = useCallback(() => {
    const el = editor.current
    const rs = el ? findRanges(el, q, matchCase) : []
    setRanges(rs)
    setCur((c) => (rs.length === 0 ? 0 : Math.min(c, rs.length - 1)))
    return rs
  }, [editor, q, matchCase])

  useEffect(() => {
    recompute()
  }, [recompute])
  useEffect(() => setShowRep(replaceOpen), [replaceOpen])
  useEffect(() => {
    findBox.current?.focus()
    findBox.current?.select()
  }, [replaceOpen])

  // Paint the matches; follow edits to the text while the bar is open.
  useEffect(() => {
    const hl = highlights()
    if (hl) {
      const all = makeHighlight(ranges)
      const one = ranges[cur] ? makeHighlight([ranges[cur]!]) : null
      if (all) hl.set('pm-find', all)
      if (one) hl.set('pm-find-cur', one)
      else hl.delete('pm-find-cur')
    }
    const r = ranges[cur]
    if (r) {
      const box = r.getBoundingClientRect()
      const host = editor.current?.closest('.composer-body')
      const hb = host?.getBoundingClientRect()
      if (host && hb && (box.top < hb.top + 40 || box.bottom > hb.bottom - 10)) host.scrollTop += box.top - hb.top - hb.height / 2
    }
  }, [ranges, cur, editor])
  useEffect(() => {
    const el = editor.current
    if (!el) return
    const mo = new MutationObserver(() => recompute())
    mo.observe(el, { childList: true, subtree: true, characterData: true })
    return () => {
      mo.disconnect()
      highlights()?.delete('pm-find')
      highlights()?.delete('pm-find-cur')
    }
  }, [editor, recompute])

  const step = (d: number) => setCur((c) => (ranges.length ? (c + d + ranges.length) % ranges.length : 0))
  const replaceRange = (r: Range) => {
    const el = editor.current
    if (!el) return
    el.focus()
    const sel = document.getSelection()
    sel?.removeAllRanges()
    sel?.addRange(r)
    if (rep) document.execCommand('insertText', false, rep)
    else document.execCommand('delete')
  }
  const replaceOne = () => {
    const r = ranges[cur]
    if (!r) return
    replaceRange(r)
    onChange()
    recompute()
  }
  const replaceAll = () => {
    const el = editor.current
    if (ranges.length === 0 || !el) return
    // From the last match back, each range worked out fresh: replacing one may rebuild the text it sat in.
    for (const [a, b] of findAt(el, q, matchCase).reverse()) {
      const r = rangeAt(el, a, b)
      if (r) replaceRange(r)
    }
    onChange()
    recompute()
  }
  const close = () => {
    const r = ranges[cur]
    const el = editor.current
    if (r && el) {
      el.focus()
      const sel = document.getSelection()
      sel?.removeAllRanges()
      sel?.addRange(r)
    }
    onClose()
  }

  return (
    <div className="find-bar" role="search" aria-label="Find and replace">
      <div className="find-row">
        <button type="button" className="icon-btn find-toggle" aria-label={showRep ? 'Hide replace' : 'Show replace'} aria-expanded={showRep} onClick={() => setShowRep((v) => !v)}>
          <Icon name="chevron" size={12} />
        </button>
        <input
          ref={findBox}
          value={q}
          placeholder="Find"
          aria-label="Find"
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
              close()
            }
          }}
        />
        <span className="find-count" aria-live="polite">
          {q ? (ranges.length ? `${cur + 1} of ${ranges.length}` : 'No results') : ''}
        </span>
        <button type="button" className="icon-btn" aria-label="Previous match" disabled={!ranges.length} onClick={() => step(-1)}>
          <span className="find-arrow up" />
        </button>
        <button type="button" className="icon-btn" aria-label="Next match" disabled={!ranges.length} onClick={() => step(1)}>
          <span className="find-arrow" />
        </button>
        <label className="find-case" title="Match case">
          <input type="checkbox" checked={matchCase} onChange={(e) => setMatchCase(e.target.checked)} /> Aa
        </label>
        <button type="button" className="icon-btn" aria-label="Close find" onClick={close}>
          <Icon name="close" size={14} />
        </button>
      </div>
      {showRep && (
        <div className="find-row">
          <span className="find-pad" />
          <input
            value={rep}
            placeholder="Replace with"
            aria-label="Replace with"
            onChange={(e) => setRep(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault()
                replaceOne()
              } else if (e.key === 'Escape') {
                e.preventDefault()
                e.stopPropagation()
                close()
              }
            }}
          />
          <button type="button" className="tt-btn" disabled={!ranges.length} onClick={replaceOne}>
            Replace
          </button>
          <button type="button" className="tt-btn" disabled={!ranges.length} onClick={replaceAll}>
            Replace all
          </button>
        </div>
      )}
    </div>
  )
}
