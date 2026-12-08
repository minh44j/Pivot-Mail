import { useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'

/**
 * Pictures in the mail being written, as in Outlook (Minhaj 2026-12-08): click a picture to select it; eight handles resize it
 * (corners keep its shape, sides stretch one way), and a Picture bar sets the size, wrap / alignment, border and alt text.
 * Everything is written as plain width / height and inline styles, which every mail program keeps.
 */

type Handle = 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w'
const HANDLES: Handle[] = ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w']
const MIN = 16
type Wrap = 'inline' | 'left' | 'center' | 'right'

const isTool = (img: HTMLImageElement, root: HTMLElement) => root.contains(img) && !img.closest('[data-sig], [data-quote]')

export function sizeImage(img: HTMLImageElement, w: number, h: number) {
  const W = Math.max(MIN, Math.round(w))
  const H = Math.max(MIN, Math.round(h))
  img.setAttribute('width', String(W))
  img.setAttribute('height', String(H))
  img.style.width = `${W}px`
  img.style.height = `${H}px`
  img.style.maxWidth = '100%'
}

export function wrapOf(img: HTMLImageElement): Wrap {
  if (img.style.float === 'left') return 'left'
  if (img.style.float === 'right') return 'right'
  if (img.style.display === 'block' && img.style.marginLeft === 'auto') return 'center'
  return 'inline'
}

export function setWrap(img: HTMLImageElement, w: Wrap) {
  img.style.float = ''
  img.style.display = ''
  img.style.margin = ''
  if (w === 'left') {
    img.style.float = 'left'
    img.style.margin = '0 12px 8px 0'
  } else if (w === 'right') {
    img.style.float = 'right'
    img.style.margin = '0 0 8px 12px'
  } else if (w === 'center') {
    img.style.display = 'block'
    img.style.margin = '0 auto'
  }
}

export function ImageTools({ editor, onChange }: { editor: React.RefObject<HTMLDivElement | null>; onChange: () => void }) {
  const [img, setImg] = useState<HTMLImageElement | null>(null)
  const [box, setBox] = useState<DOMRect | null>(null)
  const [, setTick] = useState(0)
  const [drag, setDrag] = useState<{ w: number; h: number } | null>(null)
  const [lock, setLock] = useState(true)
  const imgRef = useRef<HTMLImageElement | null>(null)
  imgRef.current = img

  const refresh = useCallback(() => {
    const i = imgRef.current
    if (!i || !i.isConnected || !editor.current || !isTool(i, editor.current)) {
      if (i) setImg(null)
      setBox(null)
      return
    }
    setBox(i.getBoundingClientRect())
    setTick((t) => t + 1)
  }, [editor])

  // Select a picture on click; anything else (a click elsewhere, typing) lets it go.
  useEffect(() => {
    const el = editor.current
    if (!el) return
    const down = (e: MouseEvent) => {
      const t = e.target as HTMLElement
      if (t instanceof HTMLImageElement && isTool(t, el)) {
        e.preventDefault()
        el.focus()
        const r = document.createRange()
        r.selectNode(t)
        const sel = document.getSelection()
        sel?.removeAllRanges()
        sel?.addRange(r)
        setImg(t)
        setBox(t.getBoundingClientRect())
      } else setImg(null)
    }
    const key = (e: KeyboardEvent) => {
      const i = imgRef.current
      if (!i) return
      if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault()
        i.remove()
        setImg(null)
        onChange()
      } else if (e.key === 'Escape') {
        e.stopPropagation()
        setImg(null)
      } else if (!['Shift', 'Control', 'Meta', 'Alt'].includes(e.key) && !((e.ctrlKey || e.metaKey) && ['c', 'x'].includes(e.key.toLowerCase()))) setImg(null)
    }
    el.addEventListener('mousedown', down, true)
    el.addEventListener('keydown', key, true)
    return () => {
      el.removeEventListener('mousedown', down, true)
      el.removeEventListener('keydown', key, true)
    }
  }, [editor, onChange])

  // Keep the handles on the picture while the window scrolls, resizes or the text moves.
  useEffect(() => {
    if (!img) return
    const on = () => refresh()
    window.addEventListener('scroll', on, true)
    window.addEventListener('resize', on)
    const mo = new MutationObserver(on)
    if (editor.current) mo.observe(editor.current, { childList: true, subtree: true, attributes: true, characterData: true })
    const off = (e: MouseEvent) => {
      const t = e.target as HTMLElement
      if (!t.closest('.it-bar, .it-handle, .it-pop') && !editor.current?.contains(t)) setImg(null)
    }
    document.addEventListener('mousedown', off)
    return () => {
      window.removeEventListener('scroll', on, true)
      window.removeEventListener('resize', on)
      mo.disconnect()
      document.removeEventListener('mousedown', off)
    }
  }, [img, editor, refresh])

  const startDrag = (h: Handle, e: React.MouseEvent) => {
    const i = imgRef.current
    if (!i) return
    e.preventDefault()
    e.stopPropagation()
    const r0 = i.getBoundingClientRect()
    const x0 = e.clientX
    const y0 = e.clientY
    const ratio = r0.width / Math.max(1, r0.height)
    const maxW = editor.current ? editor.current.clientWidth - 8 : 4000
    const corner = h.length === 2
    const move = (ev: MouseEvent) => {
      const dx = (ev.clientX - x0) * (h.includes('w') ? -1 : h.includes('e') ? 1 : 0)
      const dy = (ev.clientY - y0) * (h.includes('n') ? -1 : h.includes('s') ? 1 : 0)
      let w = r0.width + dx
      let hh = r0.height + dy
      if (corner && !ev.shiftKey) {
        // Corners keep the picture's shape (Shift frees it), following whichever way the mouse moved more.
        if (Math.abs(dx) >= Math.abs(dy) * ratio) hh = w / ratio
        else w = hh * ratio
      }
      w = Math.min(maxW, Math.max(MIN, w))
      if (corner && !ev.shiftKey) hh = w / ratio
      sizeImage(i, w, hh)
      setDrag({ w: Math.round(w), h: Math.round(Math.max(MIN, hh)) })
      setBox(i.getBoundingClientRect())
    }
    const up = () => {
      window.removeEventListener('mousemove', move)
      window.removeEventListener('mouseup', up)
      setDrag(null)
      onChange()
      refresh()
    }
    window.addEventListener('mousemove', move)
    window.addEventListener('mouseup', up)
  }

  if (!img || !box) return null

  const natW = img.naturalWidth || box.width
  const natH = img.naturalHeight || box.height
  const cur = { w: Math.round(box.width), h: Math.round(box.height) }
  const fullW = editor.current ? editor.current.clientWidth - 8 : natW
  const act = (fn: () => void) => {
    fn()
    onChange()
    refresh()
  }
  const scale = (f: number) => act(() => {
    const w = Math.min(fullW, natW * f)
    sizeImage(img, w, w * (natH / natW))
  })
  const fitWidth = () => act(() => sizeImage(img, fullW, fullW * (natH / natW)))
  const original = () => act(() => {
    img.removeAttribute('width')
    img.removeAttribute('height')
    img.style.width = ''
    img.style.height = ''
    img.style.maxWidth = '100%'
  })
  const typed = (which: 'w' | 'h', v: number) => {
    if (!Number.isFinite(v) || v < MIN) return
    act(() => {
      const ratio = cur.w / Math.max(1, cur.h)
      if (which === 'w') sizeImage(img, Math.min(fullW, v), lock ? Math.min(fullW, v) / ratio : cur.h)
      else sizeImage(img, lock ? Math.min(fullW, v * ratio) : cur.w, lock ? Math.min(fullW, v * ratio) / ratio : v)
    })
  }
  const wrap = wrapOf(img)
  const bordered = !!img.style.border && !/none|^0/.test(img.style.border)
  const btn = (label: string, on: boolean, fn: () => void, text?: string) => (
    <button type="button" className={`tt-btn${on ? ' on' : ''}`} title={label} aria-label={label} aria-pressed={on} onMouseDown={(e) => e.preventDefault()} onClick={fn}>
      {text ?? label}
    </button>
  )

  return (
    <>
      <div className="table-tools it-bar" role="toolbar" aria-label="Picture tools">
        <div className="tt-tabs">
          <button type="button" className="on" onMouseDown={(e) => e.preventDefault()}>
            Picture
          </button>
        </div>
        <div className="tt-row">
          <div className="tt-group" aria-label="Size">
            {btn('Small', false, () => scale(0.25))}
            {btn('Medium', false, () => scale(0.5))}
            {btn('Large', false, () => scale(0.75))}
            {btn('Fit to width', false, fitWidth)}
            {btn('Original size', false, original, 'Original')}
          </div>
          <span className="tt-sep" />
          <div className="tt-group">
            <label className="tt-num">
              W
              <input key={`w${cur.w}`} type="number" min={MIN} defaultValue={cur.w} aria-label="Width in pixels" onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), typed('w', Number(e.currentTarget.value)))} onBlur={(e) => Number(e.currentTarget.value) !== cur.w && typed('w', Number(e.currentTarget.value))} />
            </label>
            <label className="tt-num">
              H
              <input key={`h${cur.h}`} type="number" min={MIN} defaultValue={cur.h} aria-label="Height in pixels" onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), typed('h', Number(e.currentTarget.value)))} onBlur={(e) => Number(e.currentTarget.value) !== cur.h && typed('h', Number(e.currentTarget.value))} />
            </label>
            <label className="tt-check" onMouseDown={(e) => e.preventDefault()}>
              <input type="checkbox" checked={lock} onChange={(e) => setLock(e.target.checked)} /> Keep shape
            </label>
          </div>
          <span className="tt-sep" />
          <div className="tt-group" aria-label="Position">
            {btn('In line with text', wrap === 'inline', () => act(() => setWrap(img, 'inline')), 'In line')}
            {btn('Wrap text, picture on the left', wrap === 'left', () => act(() => setWrap(img, 'left')), 'Left')}
            {btn('Centre on its own line', wrap === 'center', () => act(() => setWrap(img, 'center')), 'Centre')}
            {btn('Wrap text, picture on the right', wrap === 'right', () => act(() => setWrap(img, 'right')), 'Right')}
          </div>
          <span className="tt-sep" />
          <div className="tt-group">
            {btn('Border', bordered, () => act(() => (img.style.border = bordered ? '' : '1px solid #b4b4b4')))}
            <button
              type="button"
              className="tt-btn"
              title="Alt text (read out by screen readers, shown when pictures are blocked)"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                const v = window.prompt('Alt text for this picture', img.alt)
                if (v !== null) act(() => (img.alt = v.trim()))
              }}
            >
              Alt text
            </button>
            {btn('Remove picture', false, () => {
              img.remove()
              setImg(null)
              onChange()
            }, 'Remove')}
          </div>
        </div>
      </div>
      {createPortal(
        <>
          <div className="it-frame" style={{ left: box.left - 1, top: box.top - 1, width: box.width + 2, height: box.height + 2 }} />
          {HANDLES.map((h) => {
            const x = h.includes('w') ? box.left : h.includes('e') ? box.right : box.left + box.width / 2
            const y = h.includes('n') ? box.top : h.includes('s') ? box.bottom : box.top + box.height / 2
            return <div key={h} className={`it-handle it-${h}`} aria-hidden="true" style={{ left: x - 4, top: y - 4 }} onMouseDown={(e) => startDrag(h, e)} />
          })}
          {drag && (
            <div className="it-size" style={{ left: box.left, top: box.bottom + 8 }}>
              {drag.w} × {drag.h}
            </div>
          )}
        </>,
        document.body,
      )}
    </>
  )
}
