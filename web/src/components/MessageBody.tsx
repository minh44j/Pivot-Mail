import { ARABIC_FACE } from '../arabicFont'
import { arabicFirst, arabicFirstCss } from '../arabicFirst'
import { zoomKey } from '../zoomkeys'
import { listenEdge } from '../phone/back'
import { listenTurn } from '../phone/turn'
import { mailWidth } from '../phone/mailWidth'
import { useTextSize } from '../phone/prefs'
import { addSafe, picturesAllowed, showPicturesOnce, useTrust } from '../trust'
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { createPortal, flushSync } from 'react-dom'
import { platform } from '../platform'
import { useWide } from '../wide'
import { ContextMenu } from './ContextMenu'
import type { MenuEntry } from './ContextMenu'
import { Icon } from './Icon'
import type { Message } from '../types'
import { countEarlier, sanitizeEmailHtml, splitQuotedHtml, splitQuotedText } from '../mailhtml'
import { inlineImageUri } from '../gmail/inline'

const CSP = "default-src 'none'; img-src https: data:; style-src 'unsafe-inline'; font-src " + (typeof location === 'undefined' ? "'none'" : location.origin)

const FRAME_CSS = `
html,body{margin:0;padding:0;height:auto!important;min-height:0!important}
html{overflow-y:hidden}
#pm-mail{display:flow-root}
body{font:14px/1.55 'Noto Kufi Arabic',-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Helvetica,Arial,sans-serif;color:#1d1d1f;overflow-wrap:anywhere;word-break:break-word}
img{max-width:100%;height:auto}
table{max-width:100%;border-collapse:collapse}
a{color:#0a58b8}
a[data-mismatch]{outline:2px solid #d9480f;outline-offset:1px}
blockquote{margin:0;padding:0;border:0}
.gmail_quote{margin-top:14px;padding-top:10px;border-top:1px solid #d2d2d7}
.blocked-img{display:inline-block;padding:2px 8px;border:1px dashed #b0b0b8;border-radius:4px;color:#6e6e73;font-size:12px}
`

type MailView = { kind: 'html'; blocked: number; css: string; main: string; quoted: string } | { kind: 'text'; blocked: number; css: string; main: string; quoted: string }
/**
 * A mail's cleaned form is remembered (the last 24), so opening it again, a re-draw, or a mail that was warmed in idle time after
 * being fetched early costs nothing. Keyed by the mail and the exact text it was made from.
 */
const VIEWS = new Map<string, { html: string | undefined; body: string; sig: string; view: MailView }>()
function viewOf(msg: Message, inline: Record<string, string>, pictures = true): MailView {
  const sig = Object.keys(inline).sort().join(',') + (pictures ? '' : '|nopics')
  const hit = VIEWS.get(msg.id)
  if (hit && hit.html === msg.html && hit.body === msg.body && hit.sig === sig) {
    VIEWS.delete(msg.id)
    VIEWS.set(msg.id, hit) // most recently used goes last
    return hit.view
  }
  let view: MailView
  if (msg.html) {
    const withImages = msg.html.replace(/(\ssrc\s*=\s*["']?)cid:([^"'\s>]+)/gi, (all, pre: string, cid: string) => {
      const uri = inline[cid.toLowerCase()]
      return uri ? `${pre}${uri}` : all
    })
    // Frame mode: the mail keeps its own style sheet and layout (it is shown on its own, in the sealed frame).
    const clean = sanitizeEmailHtml(withImages, pictures, { frame: true })
    view = { kind: 'html', blocked: clean.blocked, css: clean.css, ...splitQuotedHtml(clean.html) }
  } else view = { kind: 'text', blocked: 0, css: '', ...splitQuotedText(msg.body) }
  VIEWS.delete(msg.id)
  VIEWS.set(msg.id, { html: msg.html, body: msg.body, sig, view })
  while (VIEWS.size > 24) VIEWS.delete(VIEWS.keys().next().value as string)
  return view
}

/** Cleans a mail ahead of time, when the computer is idle (after it was fetched early). Harmless if it is never opened. */
export function warmMailView(msg: Message): void {
  const run = () => {
    try {
      viewOf(msg, {}, picturesAllowed(msg))
    } catch {
      /* only a head start */
    }
  }
  const ric = (window as unknown as { requestIdleCallback?: (f: () => void, o?: { timeout: number }) => number }).requestIdleCallback
  if (ric) ric(run, { timeout: 2000 })
  else window.setTimeout(run, 200)
}

/**
 * A mail may bring dark-mode colours of its own, which follow the computer, not our switch: turned over by us as well they became dark
 * words on dark (2027-01-02, a Supabase mail). A mail is always read as its light self.
 */
const oneScheme = (s: string): string => s.replace(/\(\s*prefers-color-scheme\s*:\s*(dark|light)\s*\)/gi, (_, x: string) => (x.toLowerCase() === 'dark' ? '(max-width: 0px)' : '(min-width: 0px)'))

/** Sanitised HTML in a sandboxed iframe: no scripts, no forms, no top navigation, strict CSP. */
function HtmlFrame({ html, css = '', darkMail = false }: { html: string; css?: string; darkMail?: boolean }) {
  const ref = useRef<HTMLIFrameElement>(null)
  const [h, setH] = useState(60)
  // Mail is written for a white page. In the dark theme it is shown on a white sheet (with some room around the text) rather than guessed into dark colours.
  const dark = document.documentElement.dataset.theme === 'dark'
  // "Full window height" (100vh) is turned off by the cleaner, in style values only (never inside a picture's data).
  const safe = useMemo(() => arabicFirst(oneScheme(html)), [html])
  // The mail's own (cleaned) style sheet comes after the base look so it wins, as in Gmail; the white sheet in dark mode last.
  const own = css ? `<style>${arabicFirstCss(oneScheme(css))}</style>` : ''
  // Dark mode: the mail's colours are turned over, pictures turned back.
  // (a phone has no white sheet to leave room for: the words stand where they stand by day, without the corners of a box)
  const onPhone = matchMedia('(max-width: 899px)').matches
  const sheet = darkMail
    ? `<style>html{background:#fff!important;filter:invert(.9) hue-rotate(180deg)}${onPhone ? '' : 'body{padding:12px 14px!important}'}img,picture,video,[style*="background-image"]{filter:invert(1) hue-rotate(180deg)}</style>`
    : dark ? '<style>html{background:#fff!important}body{padding:12px 14px!important}</style>' : ''
  const doc = `<!doctype html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="${CSP}"><base target="_blank"><style>${ARABIC_FACE}${FRAME_CSS}</style>${own}${sheet}</head><body><div id="pm-mail">${safe}</div></body></html>`

  /**
   * The frame is as tall as the mail's own content (a wrapper around it), plus the page's padding. Measuring the frame's page
   * instead (scrollHeight) can never come out smaller than the frame itself, so the frame only ever grew.
   */
  // Guard against a see-saw: if the height keeps flipping between two values (a scroll bar toggling and re-wrapping the text), keep the taller one.
  const seen = useRef<{ list: number[]; lock: number }>({ list: [], lock: 0 })
  useEffect(() => {
    seen.current = { list: [], lock: 0 }
  }, [html])
  const measure = () => {
    const d = ref.current?.contentDocument
    const wrap = d?.getElementById('pm-mail')
    if (!d?.body || !wrap) return
    const cs = d.defaultView?.getComputedStyle(d.body)
    const pad = cs ? parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom) + parseFloat(cs.marginTop) + parseFloat(cs.marginBottom) : 0
    let next = Math.max(40, Math.ceil(wrap.getBoundingClientRect().height + (Number.isFinite(pad) ? pad : 0)))
    const s = seen.current
    if (s.lock) next = Math.max(next, s.lock)
    else {
      s.list.push(next)
      if (s.list.length > 6) s.list.shift()
      const l = s.list
      // A, B, A, B, A: two values taking turns.
      if (l.length >= 5 && l[l.length - 1] === l[l.length - 3] && l[l.length - 3] === l[l.length - 5] && l[l.length - 2] === l[l.length - 4] && l[l.length - 1] !== l[l.length - 2]) {
        s.lock = Math.max(l[l.length - 1] ?? 0, l[l.length - 2] ?? 0)
        next = s.lock
      }
    }
    setH(next)
  }
  // On a phone a mail made for a computer (a 600 px newsletter) is made as small as the screen, as Gmail and Outlook do, instead of
  // being cut off. `fit` is how small, `near` how much closer the person has gone with two fingers (or a double tap).
  const phone = !useWide()
  /** The letters asked for in the phone's menu: the mail is laid out for a narrower or wider page and then enlarged or made smaller. */
  const asked = useTextSize() / 100
  const base = phone ? asked : 1
  const [fit, setFit] = useState(base)
  const [near, setNear] = useState(1)
  const nearNow = useRef(1)
  const holder = useRef<HTMLDivElement>(null)
  const [room, setRoom] = useState(0)
  const fitNow = useRef(base)
  const refit = () => {
    const f = ref.current
    const d = f?.contentDocument
    const box = holder.current?.clientWidth ?? 0
    const wrap = d?.getElementById('pm-mail')
    if (!phone || !f || !d?.body || !wrap || !box) return
    setRoom(box)
    const wide = Math.max(wrap.scrollWidth, d.body.scrollWidth)
    if (wide <= f.clientWidth + 2) return
    const next = Math.max(0.35, box / wide)
    if (next < fitNow.current - 0.005) {
      fitNow.current = next
      setFit(next)
    }
  }
  useLayoutEffect(() => {
    const box = phone ? (holder.current?.clientWidth ?? 0) : 0
    const wide = box ? mailWidth(safe, FRAME_CSS + css, Math.round(box / base)) : 0
    const first = wide > box / base + 2 ? Math.max(0.35, box / wide) : base
    if (box) setRoom(box)
    fitNow.current = first
    nearNow.current = 1
    seen.current = { list: [], lock: 0 }
    setFit(first)
    setNear(1)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [html, base])
  // A new width is laid out at once, not at the next look (up to 0.4 s later).
  useLayoutEffect(() => {
    if (phone) measure()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fit, room])
  const scale = fit * near
  const goNear = (k: number, atX: number) => {
    const next = Math.min(3, Math.max(1, k))
    const h2 = holder.current
    if (!h2 || Math.abs(next - nearNow.current) < 0.01) return
    // What is between the fingers stays between the fingers.
    const x = (h2.scrollLeft + atX) / nearNow.current
    nearNow.current = next
    flushSync(() => setNear(next))
    h2.scrollLeft = x * next - atX
  }
  const pinch = (d: Document) => {
    let start = 0
    let from = 1
    let tap = 0
    const gap = (e: TouchEvent) => Math.hypot((e.touches[0]?.screenX ?? 0) - (e.touches[1]?.screenX ?? 0), (e.touches[0]?.screenY ?? 0) - (e.touches[1]?.screenY ?? 0))
    d.addEventListener('touchstart', (e) => {
      if (e.touches.length !== 2) return
      start = gap(e)
      from = nearNow.current
    }, { passive: true })
    d.addEventListener('touchmove', (e) => {
      if (e.touches.length !== 2 || !start) return
      if (e.cancelable) e.preventDefault()
      const left = holder.current?.getBoundingClientRect().left ?? 0
      goNear(from * (gap(e) / start), ((e.touches[0]?.screenX ?? 0) + (e.touches[1]?.screenX ?? 0)) / 2 - left)
    }, { passive: false })
    d.addEventListener('touchend', (e) => {
      if (start) {
        if (e.touches.length === 0) start = 0
        return
      }
      const t = e.changedTouches[0]
      const now = e.timeStamp
      if (t && now - tap < 300 && !linkUnder(e.target)) goNear(nearNow.current > 1.05 ? 1 : 2, t.screenX - (holder.current?.getBoundingClientRect().left ?? 0))
      tap = now
    })
  }
  const linkUnder = (t: EventTarget | null) => Boolean((t as Element | null)?.closest?.('a, button'))
  // Measured while the mail settles (as before), and again whenever a picture inside finishes loading, however late.
  useEffect(() => {
    const t = window.setInterval(() => {
      refit()
      measure()
    }, 400)
    const stop = window.setTimeout(() => window.clearInterval(t), 4000)
    return () => {
      window.clearInterval(t)
      window.clearTimeout(stop)
    }
  }, [html, base])
  // Right-click inside the mail (links, selected text, pictures) and the link a pointer rests on (where it really goes).
  const [menu, setMenu] = useState<{ x: number; y: number; href: string; linkText: string; sel: string; img: string; flagged: boolean; doc: Document } | null>(null)
  const [hover, setHover] = useState<{ href: string; left: number; bottom: number } | null>(null)
  const [copied, setCopied] = useState<{ x: number; y: number; text: string } | null>(null)
  const onLoad = () => {
    refit()
    measure()
    const f = ref.current
    const d = f?.contentDocument
    if (phone && d) {
      pinch(d)
      listenTurn(d, () => holder.current)
      listenEdge(d, () => holder.current)
    }
    d?.addEventListener('load', measure, true) // (capture: image load events do not bubble)
    f?.contentWindow?.addEventListener('resize', measure) // a wider or narrower window or reading pane re-wraps the text
    if (!f || !d) return
    const linkOf = (t: EventTarget | null) => (t instanceof (d.defaultView?.Element ?? Element) ? (t as Element).closest('a[href]') : null) as HTMLAnchorElement | null
    d.addEventListener('contextmenu', (e) => {
      const a = linkOf(e.target)
      const img = e.target instanceof (d.defaultView?.HTMLImageElement ?? HTMLImageElement) ? (e.target as HTMLImageElement).src : ''
      const sel = d.getSelection()?.toString() ?? ''
      e.preventDefault() // the app's own menu: the same in the Windows and Mac apps (which have none) and in a browser
      const r = f.getBoundingClientRect()
      setHover(null)
      setMenu({ x: r.left + e.clientX, y: r.top + e.clientY, href: a?.href ?? '', linkText: (a?.textContent ?? '').trim(), sel, img: /^https?:/.test(img) ? img : '', flagged: !!a?.hasAttribute('data-mismatch'), doc: d })
    })
    d.addEventListener('pointerdown', () => setMenu(null))
    // F4, or Ctrl/Cmd+F while reading inside the mail: find in this mail (the frame's keys do not reach the app).
    d.addEventListener('keydown', (e) => {
      zoomKey(e, true)
      if (e.key === 'F4' || ((e.ctrlKey || e.metaKey) && !e.altKey && e.key.toLowerCase() === 'f')) {
        e.preventDefault()
        window.dispatchEvent(new CustomEvent('pm-reader-find'))
      }
    })
    d.addEventListener('mouseover', (e) => {
      const a = linkOf(e.target)
      if (!a) return
      const r = f.getBoundingClientRect()
      setHover({ href: a.href, left: Math.max(8, r.left), bottom: Math.max(8, window.innerHeight - Math.min(r.bottom, window.innerHeight)) })
    })
    d.addEventListener('mouseout', (e) => {
      if (linkOf(e.target) && !linkOf((e as MouseEvent).relatedTarget)) setHover(null)
    })
  }
  const copy = async (text: string) => {
    const at = menu
    setMenu(null)
    const ok = await platform.copyText(text).catch(() => false)
    if (at) {
      setCopied({ x: at.x, y: at.y, text: ok ? 'Copied' : 'Copy was blocked' })
      window.setTimeout(() => setCopied(null), 1400)
    }
  }
  function selectAll(d: Document) {
    setMenu(null)
    if (d.body) {
      d.defaultView?.focus()
      d.getSelection()?.selectAllChildren(d.body)
    }
  }
  const entries = (): MenuEntry[] => {
    if (!menu) return []
    const out: MenuEntry[] = []
    const mail = menu.href.startsWith('mailto:') ? decodeURIComponent(menu.href.slice(7).split('?')[0] ?? '') : ''
    if (mail) {
      out.push({ type: 'head', label: mail })
      out.push({ type: 'item', label: 'Copy email address', icon: 'copy', onSelect: () => void copy(mail) })
    } else if (/^https?:/i.test(menu.href)) {
      let host = ''
      try {
        host = new URL(menu.href).host
      } catch {
        /* shown without */
      }
      // Where the link really goes (a link's text can say one address and go to another).
      out.push({ type: 'head', label: menu.flagged ? `⚠ Goes to ${host} (not what the text says)` : `Goes to ${host}` })
      out.push({ type: 'item', label: 'Open link', icon: 'popout', onSelect: () => {
        setMenu(null)
        window.open(menu.href, '_blank', 'noopener,noreferrer')
      } })
      out.push({ type: 'item', label: 'Copy link address', icon: 'link', onSelect: () => void copy(menu.href) })
      if (menu.linkText && menu.linkText !== menu.href) out.push({ type: 'item', label: 'Copy link text', icon: 'copy', onSelect: () => void copy(menu.linkText) })
    }
    if (menu.img) out.push({ type: 'item', label: 'Copy picture address', icon: 'link', onSelect: () => void copy(menu.img) })
    if (out.length) out.push({ type: 'sep' })
    out.push({ type: 'item', label: 'Copy', icon: 'copy', disabled: !menu.sel, onSelect: () => void copy(menu.sel) })
    const doc = menu.doc
    out.push({ type: 'item', label: 'Select all', onSelect: () => selectAll(doc) })
    return out
  }
  return (
    <>
    <div ref={holder} className="html-hold" data-near={near > 1 || undefined} style={phone && scale !== 1 ? { height: Math.ceil(h * scale) } : undefined}>
    <iframe
      ref={ref}
      className="html-frame"
      title="Message content"
      sandbox="allow-same-origin allow-popups allow-popups-to-escape-sandbox"
      referrerPolicy="no-referrer"
      srcDoc={doc}
      style={{ height: h, ...(phone && room ? { width: room / fit, transform: scale === 1 ? undefined : `scale(${scale})`, transformOrigin: '0 0' } : {}), ...(darkMail ? { background: '#1a1a1a', borderRadius: onPhone ? 0 : 10 } : dark ? { background: '#fff', borderRadius: 10 } : {}) }}
      onLoad={onLoad}
    />
    </div>
    {menu && createPortal(<ContextMenu x={menu.x} y={menu.y} entries={entries()} onClose={() => setMenu(null)} />, document.body)}
    {hover &&
      createPortal(
        <div className="link-peek" style={{ left: hover.left, bottom: hover.bottom }} aria-hidden="true">
          {hover.href.length > 120 ? `${hover.href.slice(0, 117)}…` : hover.href}
        </div>,
        document.body,
      )}
    {copied &&
      createPortal(
        <div className="copied-pop" style={{ left: copied.x, top: copied.y }} role="status">
          {copied.text}
        </div>,
        document.body,
      )}
    </>
  )
}

/** Below the line of the reading pane, the mail's own line above the first quote would be a second one. */
const NO_RULE = '#pm-mail>:first-child,#pm-mail>:first-child>.gmail_quote:first-child{border-top:0!important;margin-top:0!important;padding-top:0!important}#pm-mail>hr:first-child{display:none}'

export function MessageBody({ msg, darkMail = false }: { msg: Message; darkMail?: boolean }) {
  // Real mail: the list only has the first lines until the whole message has been fetched.
  if (msg.loaded === false) {
    return (
      <div className="msg-content">
        <div className="msg-body">{msg.body}</div>
        <p className="muted" role="status">
          Loading the full message…
        </p>
      </div>
    )
  }
  return <FullBody key={msg.id} msg={msg} darkMail={darkMail} />
}

function FullBody({ msg, darkMail }: { msg: Message; darkMail: boolean }) {
  const [showQuote, setShowQuote] = useState(false)

  // Images placed inside the message (cid:) are fetched from Gmail and drawn in place. They are gathered and applied together (once
  // none has arrived for 120 ms, or after 700 ms at most): the mail used to be cleaned and its frame reloaded once per picture, so a
  // mail with 15 pictures redrew 16 times (Minhaj 2026-12-03).
  const [inline, setInline] = useState<Record<string, string>>({})
  useEffect(() => {
    let alive = true
    const pending: Record<string, string> = {}
    let idle = 0
    let first = 0
    const flush = () => {
      window.clearTimeout(idle)
      idle = 0
      first = 0
      if (!alive) return
      const add = { ...pending }
      for (const k of Object.keys(pending)) delete pending[k]
      setInline((p) => {
        const n = { ...p }
        let changed = false
        for (const [k, v] of Object.entries(add)) if (n[k] !== v) {
          n[k] = v
          changed = true
        }
        return changed ? n : p
      })
    }
    for (const [cid, img] of Object.entries(msg.inline ?? {})) {
      void inlineImageUri(img).then((uri) => {
        if (!alive || !uri) return
        pending[cid] = uri
        window.clearTimeout(idle)
        idle = window.setTimeout(flush, 120)
        if (!first) first = window.setTimeout(flush, 700)
      })
    }
    return () => {
      alive = false
      window.clearTimeout(idle)
      window.clearTimeout(first)
    }
  }, [msg.inline])

  useTrust()
  const pictures = picturesAllowed(msg)
  const view = useMemo(() => viewOf(msg, inline, pictures), [msg.id, msg.html, msg.body, inline, pictures]) // eslint-disable-line react-hooks/exhaustive-deps

  const hasQuote = view.quoted !== ''
  const earlier = useMemo(() => countEarlier(view.quoted, view.kind === 'html'), [view])
  const what = earlier === 1 ? 'earlier message' : 'earlier messages'

  return (
    <div className="msg-content">
      {!pictures && view.blocked > 0 && (
        <div className="pics-bar" role="note">
          <Icon name="image" size={14} tone="gray" />
          <span>Pictures hidden.</span>
          <button type="button" className="link-btn" onClick={() => showPicturesOnce(msg.id)}>
            Show pictures
          </button>
          {msg.folder !== 'junk' && msg.from.email && (
            <button type="button" className="link-btn" onClick={() => addSafe(msg.from.email)}>
              Always show from {msg.from.email}
            </button>
          )}
        </div>
      )}
      {view.kind === 'html' ? (
        <HtmlFrame html={view.main} css={view.css} darkMail={darkMail} />
      ) : (
        <div className="msg-body">{view.main}</div>
      )}
      {hasQuote && (
        // A quiet line across the mail. It stays where it is; the earlier mails open below it (Minhaj 2026-12-22, "design A").
        <div className="earlier">
          <button type="button" aria-expanded={showQuote} onClick={() => setShowQuote((v) => !v)}>
            <Icon name="chevron" size={14} />
            {showQuote ? `Hide ${what}` : earlier > 0 ? `${earlier} ${what}` : 'Earlier messages'}
          </button>
        </div>
      )}
      {hasQuote && showQuote && (
        <div className="earlier-mails">
          {view.kind === 'html' ? <HtmlFrame html={view.quoted} css={view.css + NO_RULE} darkMail={darkMail} /> : <div className="msg-body">{view.quoted}</div>}
        </div>
      )}
    </div>
  )
}
