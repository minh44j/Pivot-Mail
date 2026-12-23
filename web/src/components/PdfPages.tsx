import { useEffect, useRef, useState } from 'react'

/** Pages offered at most (a longer file says so and offers Download). Only those near the screen are ever drawn. */
const MAX_PAGES = 300
/** Dots per page at most: a phone gives a page of the web only so much memory for pictures. */
const MAX_DOTS = 8_000_000
const MAX_ZOOM = 5

/**
 * A PDF drawn page by page with pdf.js, where the browser's own PDF viewer is missing (the Windows and Mac apps, 2026-11-22) or
 * leaves the page white (iPhones and Android phones, 2026-12-23). pdf.js is loaded only when needed; its "legacy" build also
 * runs on phones that are a few years old. Two fingers, or a double tap, make it larger.
 */
export function PdfPages({ bytes, name, onFail }: { bytes: Uint8Array; name: string; onFail: () => void }) {
  const outer = useRef<HTMLDivElement>(null)
  const box = useRef<HTMLDivElement>(null)
  const [ready, setReady] = useState(false)
  const [total, setTotal] = useState(0)
  useEffect(() => {
    const view = outer.current
    const sheets = box.current
    if (!view || !sheets) return
    let live = true
    const cleanup: (() => void)[] = []
    void (async () => {
      try {
        const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs')
        const worker = await import('pdfjs-dist/legacy/build/pdf.worker.min.mjs?url')
        pdfjs.GlobalWorkerOptions.workerSrc = worker.default
        // A copy: pdf.js hands the bytes to its worker, which would empty the attachment's own copy.
        const task = pdfjs.getDocument({ data: bytes.slice() })
        cleanup.push(() => void task.destroy())
        const doc = await task.promise
        if (!live) return
        const first = (await doc.getPage(1)).getViewport({ scale: 1 })
        if (!live) return
        setTotal(doc.numPages)

        interface Sheet {
          el: HTMLDivElement
          near: boolean
          /** Dots across of what is drawn (0: nothing) */
          dots: number
          job: { cancel: () => void } | null
        }
        const all: Sheet[] = []
        const draw = async (n: number) => {
          const s = all[n - 1]
          if (!s || !live) return
          const page = await doc.getPage(n)
          if (!live || !s.near) return
          const base = page.getViewport({ scale: 1 })
          s.el.style.aspectRatio = `${base.width} / ${base.height}`
          const want = s.el.clientWidth * (window.devicePixelRatio || 1)
          const dots = Math.min(want, Math.sqrt((MAX_DOTS * base.width) / base.height))
          if (dots <= s.dots * 1.15 || dots < 1) return // sharp enough already
          const vp = page.getViewport({ scale: dots / base.width })
          const canvas = document.createElement('canvas')
          canvas.width = Math.floor(vp.width)
          canvas.height = Math.floor(vp.height)
          canvas.className = 'pdf-page'
          canvas.setAttribute('role', 'img')
          canvas.setAttribute('aria-label', `${name}, page ${n}`)
          s.job?.cancel()
          const job = page.render({ canvas, viewport: vp })
          s.job = job
          try {
            await job.promise
          } catch (e) {
            if ((e as Error)?.name === 'RenderingCancelledException') return
            throw e
          }
          if (s.job === job) s.job = null
          if (!live || !s.near) return
          const old = s.el.querySelector('canvas')
          if (old) canvas.dataset.again = '1' // the sharper one takes its place without a movement
          s.el.replaceChildren(canvas)
          if (old) old.width = old.height = 0
          s.dots = dots
          setReady(true)
        }
        const go = (n: number) => void draw(n).catch(() => n === 1 && live && onFail())
        const clear = (s: Sheet) => {
          s.job?.cancel()
          s.job = null
          const c = s.el.querySelector('canvas')
          if (c) c.width = c.height = 0 // an iPhone gives the memory back only then
          s.el.replaceChildren()
          s.dots = 0
        }
        const eye = new IntersectionObserver(
          (entries) => {
            for (const e of entries) {
              const n = Number((e.target as HTMLElement).dataset.page)
              const s = all[n - 1]
              if (!s) continue
              s.near = e.isIntersecting
              if (s.near) go(n)
              else clear(s)
            }
          },
          { root: view, rootMargin: '80% 0px' },
        )
        cleanup.push(() => eye.disconnect(), () => all.forEach(clear))
        for (let n = 1; n <= Math.min(doc.numPages, MAX_PAGES); n++) {
          const el = document.createElement('div')
          el.className = 'pdf-sheet'
          el.dataset.page = String(n)
          el.style.aspectRatio = `${first.width} / ${first.height}`
          all.push({ el, near: false, dots: 0, job: null })
          sheets.append(el)
          eye.observe(el)
        }

        /* ---------- larger and smaller ---------- */
        let z = 1
        let later = 0
        const sharpen = () => {
          window.clearTimeout(later)
          later = window.setTimeout(() => all.forEach((s, i) => s.near && go(i + 1)), 160)
        }
        cleanup.push(() => window.clearTimeout(later))
        /** The spot of the page that was at (x0, y0) of the view comes to (x1, y1). Everything in the sheets grows alike, so this is exact. */
        const zoom = (to: number, x0: number, y0: number, x1 = x0, y1 = y0, from = { z, left: view.scrollLeft, top: view.scrollTop }) => {
          z = Math.min(MAX_ZOOM, Math.max(1, to))
          const k = z / from.z
          sheets.style.setProperty('--z', String(z))
          view.scrollLeft = (from.left + x0) * k - x1
          view.scrollTop = (from.top + y0) * k - y1
          sharpen()
        }
        const mid = (e: TouchEvent) => {
          const r = view.getBoundingClientRect()
          const a = e.touches[0] as Touch
          const b = e.touches[1] as Touch
          return { x: (a.clientX + b.clientX) / 2 - r.left, y: (a.clientY + b.clientY) / 2 - r.top, d: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) }
        }
        let g: { x: number; y: number; d: number; from: { z: number; left: number; top: number } } | null = null
        let tap = { at: 0, x: 0, y: 0 }
        const start = (e: TouchEvent) => {
          if (e.touches.length === 2) {
            e.preventDefault()
            g = { ...mid(e), from: { z, left: view.scrollLeft, top: view.scrollTop } }
            tap.at = 0
          } else g = null
        }
        const move = (e: TouchEvent) => {
          if (!g || e.touches.length !== 2) return
          e.preventDefault()
          const m = mid(e)
          zoom((g.from.z * m.d) / Math.max(1, g.d), g.x, g.y, m.x, m.y, g.from)
        }
        const end = (e: TouchEvent) => {
          if (g) {
            g = null
            return
          }
          const t = e.changedTouches[0]
          if (!t || e.touches.length > 0) return
          const r = view.getBoundingClientRect()
          const now = { at: e.timeStamp, x: t.clientX - r.left, y: t.clientY - r.top }
          if (now.at - tap.at < 320 && Math.hypot(now.x - tap.x, now.y - tap.y) < 28) {
            e.preventDefault()
            glide(z > 1.05 ? 1 : 2.5, now.x, now.y)
            tap = { at: 0, x: 0, y: 0 }
          } else tap = now
        }
        let frame = 0
        const glide = (to: number, x: number, y: number) => {
          cancelAnimationFrame(frame)
          if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return zoom(to, x, y)
          const from = { z, left: view.scrollLeft, top: view.scrollTop }
          const t0 = performance.now()
          const step = (t: number) => {
            const p = Math.min(1, Math.max(0, (t - t0) / 360))
            zoom(from.z + (to - from.z) * (p * p * (3 - 2 * p)), x, y, x, y, from)
            if (p < 1 && live) frame = requestAnimationFrame(step)
          }
          frame = requestAnimationFrame(step)
        }
        view.addEventListener('touchstart', start, { passive: false })
        view.addEventListener('touchmove', move, { passive: false })
        view.addEventListener('touchend', end, { passive: false })
        const ro = new ResizeObserver(sharpen) // the phone was turned, the window made larger
        ro.observe(view)
        cleanup.push(() => {
          cancelAnimationFrame(frame)
          ro.disconnect()
          view.removeEventListener('touchstart', start)
          view.removeEventListener('touchmove', move)
          view.removeEventListener('touchend', end)
        })
      } catch {
        if (live) onFail()
      }
    })()
    return () => {
      live = false
      for (const f of cleanup.splice(0).reverse()) f()
      sheets.textContent = ''
    }
  }, [bytes, name, onFail])
  return (
    <div className="pdf-pages" ref={outer} aria-busy={!ready}>
      {!ready && <p className="muted pdf-note pdf-wait">Loading…</p>}
      <div ref={box} className="pdf-sheets" />
      {total > MAX_PAGES && <p className="muted pdf-note">First {MAX_PAGES} of {total} pages. Download to see all.</p>}
    </div>
  )
}
