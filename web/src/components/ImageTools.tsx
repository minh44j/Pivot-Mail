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

/** Redraw a picture's pixels (rotate, flip, crop): the result is a new picture, so every mail program shows it the same. */
export async function redraw(img: HTMLImageElement, op: { rotate?: 90 | -90; flip?: 'h' | 'v'; crop?: { x: number; y: number; w: number; h: number } }): Promise<boolean> {
  const src = new Image()
  if (!img.src.startsWith('data:')) src.crossOrigin = 'anonymous'
  src.src = img.src
  try {
    await src.decode()
  } catch {
    return false
  }
  const W = src.naturalWidth
  const H = src.naturalHeight
  const c = document.createElement('canvas')
  const g = c.getContext('2d')
  if (!g || !W || !H) return false
  if (op.crop) {
    const { x, y, w, h } = op.crop
    c.width = Math.max(1, Math.round(w * W))
    c.height = Math.max(1, Math.round(h * H))
    g.drawImage(src, x * W, y * H, w * W, h * H, 0, 0, c.width, c.height)
  } else if (op.rotate) {
    c.width = H
    c.height = W
    g.translate(H / 2, W / 2)
    g.rotate((op.rotate * Math.PI) / 180)
    g.drawImage(src, -W / 2, -H / 2)
  } else {
    c.width = W
    c.height = H
    if (op.flip === 'h') g.setTransform(-1, 0, 0, 1, W, 0)
    else g.setTransform(1, 0, 0, -1, 0, H)
    g.drawImage(src, 0, 0)
  }
  let url: string
  try {
    url = c.toDataURL(/^data:image\/jpe?g/i.test(img.src) ? 'image/jpeg' : 'image/png', 0.92)
  } catch {
    return false // a picture from another site that the browser will not let us redraw
  }
  const shown = img.getBoundingClientRect()
  img.src = url
  if (op.rotate) sizeImage(img, shown.height, shown.width)
  else if (op.crop) sizeImage(img, shown.width * op.crop.w, shown.height * op.crop.h)
  return true
}

export function ImageTools({ editor, onChange }: { editor: React.RefObject<HTMLDivElement | null>; onChange: () => void }) {
  const [img, setImg] = useState<HTMLImageElement | null>(null)
  const [box, setBox] = useState<DOMRect | null>(null)
  const [, setTick] = useState(0)
  const [drag, setDrag] = useState<{ w: number; h: number } | null>(null)
  const [lock, setLock] = useState(true)
  // Alt text and link are typed in the bar (window.prompt does not exist in the desktop app).
  const [field, setField] = useState<null | { kind: 'alt' | 'link'; value: string }>(null)
  const [crop, setCrop] = useState<null | { x: number; y: number; w: number; h: number }>(null)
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
      setField(null)
      setCrop(null)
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
  // The frame follows the picture every frame while it is selected: the Picture bar itself appearing moves the text down
  // (Minhaj 2026-12-08: the frame stayed above the picture), and so do scrolling, typing and the window changing size.
  useEffect(() => {
    if (!img) return
    let raf = 0
    let last = ''
    const follow = () => {
      if (img.isConnected) {
        const r = img.getBoundingClientRect()
        const k = `${r.left},${r.top},${r.width},${r.height}`
        if (k !== last) {
          last = k
          setBox(r)
        }
      }
      raf = requestAnimationFrame(follow)
    }
    raf = requestAnimationFrame(follow)
    return () => cancelAnimationFrame(raf)
  }, [img])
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
          <div className="tt-group" aria-label="Rotate, flip and crop">
            {btn('Rotate left', false, () => void redraw(img, { rotate: -90 }).then((ok) => (ok ? (onChange(), refresh()) : undefined)), '⟲')}
            {btn('Rotate right', false, () => void redraw(img, { rotate: 90 }).then((ok) => (ok ? (onChange(), refresh()) : undefined)), '⟳')}
            {btn('Flip horizontal', false, () => void redraw(img, { flip: 'h' }).then((ok) => (ok ? (onChange(), refresh()) : undefined)), '⇋')}
            {btn('Flip vertical', false, () => void redraw(img, { flip: 'v' }).then((ok) => (ok ? (onChange(), refresh()) : undefined)), '⥮')}
            {btn('Crop', !!crop, () => setCrop(crop ? null : { x: 0, y: 0, w: 1, h: 1 }), 'Crop')}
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
            {btn('Alt text (read out by screen readers, shown when pictures are blocked)', !!img.alt, () => setField({ kind: 'alt', value: img.alt }), 'Alt text')}
            {btn('Link on the picture', !!img.closest('a'), () => setField({ kind: 'link', value: img.closest('a')?.getAttribute('href') ?? '' }), 'Link')}
            {btn('Remove picture', false, () => {
              img.remove()
              setImg(null)
              onChange()
            }, 'Remove')}
          </div>
        </div>
        {field && (
          <form
            className="tt-row it-field"
            onSubmit={(e) => {
              e.preventDefault()
              const v = field.value.trim()
              act(() => {
                if (field.kind === 'alt') img.alt = v
                else {
                  const a = img.closest('a')
                  if (!v) {
                    if (a) a.replaceWith(...Array.from(a.childNodes))
                  } else {
                    const href = /^(https?:|mailto:|tel:)/i.test(v) ? v : `https://${v}`
                    if (a) a.setAttribute('href', href)
                    else {
                      const link = document.createElement('a')
                      link.href = href
                      img.replaceWith(link)
                      link.appendChild(img)
                    }
                  }
                }
              })
              setField(null)
            }}
          >
            <label className="tt-num it-grow">
              {field.kind === 'alt' ? 'Alt text' : 'Link address'}
              <input autoFocus value={field.value} placeholder={field.kind === 'alt' ? 'Describe the picture' : 'https://'} onChange={(e) => setField({ ...field, value: e.target.value })} onKeyDown={(e) => e.key === 'Escape' && (e.stopPropagation(), setField(null))} />
            </label>
            <button type="submit" className="tt-btn on">
              Save
            </button>
            {field.kind === 'link' && img.closest('a') && (
              <button type="button" className="tt-btn" onClick={() => (act(() => { const a = img.closest('a'); if (a) a.replaceWith(...Array.from(a.childNodes)) }), setField(null))}>
                Remove link
              </button>
            )}
            <button type="button" className="tt-btn" onClick={() => setField(null)}>
              Cancel
            </button>
          </form>
        )}
        {crop && (
          <div className="tt-row it-field">
            <span className="tt-num">Drag the handles to crop.</span>
            <button
              type="button"
              className="tt-btn on"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                const c = crop
                setCrop(null)
                if (c.w < 0.999 || c.h < 0.999) void redraw(img, { crop: c }).then((ok) => (ok ? (onChange(), refresh()) : undefined))
              }}
            >
              Apply crop
            </button>
            <button type="button" className="tt-btn" onMouseDown={(e) => e.preventDefault()} onClick={() => setCrop(null)}>
              Cancel
            </button>
          </div>
        )}
      </div>
      {createPortal(
        <>
          <div className="it-frame" style={{ left: box.left - 1, top: box.top - 1, width: box.width + 2, height: box.height + 2 }} />
          {crop && (
            <>
              <div className="it-shade" style={{ left: box.left, top: box.top, width: box.width, height: box.height, clipPath: `polygon(0 0, 100% 0, 100% 100%, 0 100%, 0 ${crop.y * 100}%, ${crop.x * 100}% ${crop.y * 100}%, ${crop.x * 100}% ${(crop.y + crop.h) * 100}%, ${(crop.x + crop.w) * 100}% ${(crop.y + crop.h) * 100}%, ${(crop.x + crop.w) * 100}% ${crop.y * 100}%, 0 ${crop.y * 100}%)` }} />
              <div className="it-crop" style={{ left: box.left + crop.x * box.width, top: box.top + crop.y * box.height, width: crop.w * box.width, height: crop.h * box.height }} />
              {HANDLES.map((h) => {
                const L = box.left + crop.x * box.width
                const T = box.top + crop.y * box.height
                const R = L + crop.w * box.width
                const Bm = T + crop.h * box.height
                const x = h.includes('w') ? L : h.includes('e') ? R : (L + R) / 2
                const y = h.includes('n') ? T : h.includes('s') ? Bm : (T + Bm) / 2
                return (
                  <div
                    key={`c${h}`}
                    className={`it-handle it-crop-h it-${h}`}
                    aria-hidden="true"
                    style={{ left: x - 5, top: y - 5 }}
                    onMouseDown={(e) => {
                      e.preventDefault()
                      e.stopPropagation()
                      const c0 = crop
                      const x0 = e.clientX
                      const y0 = e.clientY
                      const move = (ev: MouseEvent) => {
                        const dx = (ev.clientX - x0) / box.width
                        const dy = (ev.clientY - y0) / box.height
                        let { x: cx, y: cy, w: cw, h: ch } = c0
                        const m = 0.05
                        if (h.includes('w')) { const nx = Math.min(cx + cw - m, Math.max(0, cx + dx)); cw += cx - nx; cx = nx }
                        if (h.includes('e')) cw = Math.min(1 - cx, Math.max(m, cw + dx))
                        if (h.includes('n')) { const ny = Math.min(cy + ch - m, Math.max(0, cy + dy)); ch += cy - ny; cy = ny }
                        if (h.includes('s')) ch = Math.min(1 - cy, Math.max(m, ch + dy))
                        setCrop({ x: cx, y: cy, w: cw, h: ch })
                      }
                      const up = () => {
                        window.removeEventListener('mousemove', move)
                        window.removeEventListener('mouseup', up)
                      }
                      window.addEventListener('mousemove', move)
                      window.addEventListener('mouseup', up)
                    }}
                  />
                )
              })}
            </>
          )}
          {!crop && HANDLES.map((h) => {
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
