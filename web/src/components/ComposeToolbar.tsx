import { FONTS } from '../composeFont'
import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import type { ReactNode, RefObject } from 'react'
import { createPortal } from 'react-dom'
import { combo } from '../shortcuts'
import { cellAtCaret, changeCase, directionAtCaret, lookAtCaret, paintLook, paraSpacing, setDirection, setFontSize, setLineSpacing, setListStyle, tableHtml, toggleParaSpace } from '../compose/editorOps'
import type { CaseKind, ListKind, TextLook } from '../compose/editorOps'
import { Icon } from './Icon'
import type { IconName } from './Icon'

/**
 * The writing toolbar, as in Outlook and Gmail (Minhaj 2026-11-22): undo/redo, paragraph style, font, size, bold, italic,
 * underline, strikethrough, text colour, highlight, alignment, indent, left-to-right / right-to-left (Arabic), lists, link,
 * table, picture, line, emoji, clear formatting. Every pop-up is placed on the page itself, above everything.
 */

const SIZES = [8, 9, 10, 11, 12, 14, 16, 18, 20, 24, 28, 36, 48, 72]
const STYLES: { id: string; label: string }[] = [
  { id: 'div', label: 'Normal' },
  { id: 'h1', label: 'Heading 1' },
  { id: 'h2', label: 'Heading 2' },
  { id: 'h3', label: 'Heading 3' },
  { id: 'blockquote', label: 'Quote' },
  { id: 'pre', label: 'Code' },
]
const COLOURS = ['#000000', '#444444', '#888888', '#c00000', '#e2001a', '#ff8a00', '#ffc000', '#1e8e3e', '#0a7c6e', '#0a64c2', '#1e3a5f', '#5b2bb5', '#c2185b', '#c39b45', '#ffffff']
const HIGHLIGHTS = ['#fff59d', '#ffe082', '#c8e6c9', '#b3e5fc', '#f8bbd0', '#e1bee7', '#ffccbc', '#e0e0e0']
const EMOJI: { name: string; list: string }[] = [
  { name: 'Smileys', list: '😀 😃 😄 😁 😊 🙂 😉 😍 🤩 😘 😎 🤗 🤔 😐 😅 😂 🤣 😢 😭 😮 😴 😷 🙏 😇' },
  { name: 'Hands', list: '👍 👎 👌 ✌️ 🤝 👏 🙌 👋 ✋ 👉 👈 👆 👇 💪 ✍️ 🫡' },
  { name: 'Work', list: '✅ ☑️ ❌ ⚠️ ❗ ❓ 📌 📎 📄 📑 📊 📈 📉 🗓️ ⏰ ⏳ 📞 📧 💼 🔒 🔑 💡 🎯 🚀' },
  { name: 'Travel', list: '✈️ 🛫 🛬 🚢 ⚓ 🚚 🚛 🚗 🚕 🚆 🏨 🏢 🌍 🌏 🗺️ 🧳 🛂 🛃 📦 🕋 🕌' },
  { name: 'Symbols', list: '❤️ 💙 💚 💛 ⭐ 🌟 ✨ 🔥 🎉 🎊 🏆 🥇 💯 🔔 ➡️ ⬅️ ⬆️ ⬇️ 🔴 🟢 🟡 🔵' },
]

type Pop = 'colour' | 'highlight' | 'table' | 'emoji' | 'more' | 'case' | 'spacing' | 'liststyle' | 'symbol' | 'date' | 'parts' | null

const SYMBOLS = '© ® ™ € £ $ ¥ ﷼ ¢ ° ± × ÷ ≈ ≠ ≤ ≥ ∞ √ ½ ¼ ¾ ‰ µ § ¶ † • · … – — « » ‹ › “ ” ‘ ’ ← → ↑ ↓ ↔ ⇒ ✓ ✗ ★ ☆ ☎ ✉ ✈ ⚓ ♻ ⚠ № ℃ ㎡ ㎥ Ω Δ π Σ α β'.split(' ')

/** Today's date and time in the ways Outlook offers. */
export function dateChoices(d = new Date()): string[] {
  const p = (n: number) => String(n).padStart(2, '0')
  const t = `${p(d.getHours())}:${p(d.getMinutes())}`
  return [
    `${p(d.getDate())}/${p(d.getMonth() + 1)}/${d.getFullYear()}`,
    d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }),
    d.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }),
    d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }),
    `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`,
    t,
    d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }),
    `${p(d.getDate())}/${p(d.getMonth() + 1)}/${d.getFullYear()} ${t}`,
  ]
}

/** Quick Parts: pieces of the mail saved on this device to put in again with one click (Outlook's Quick Parts). */
export interface QuickPart { id: string; name: string; html: string }
const PARTS_KEY = 'pm.quickparts'
export function loadParts(): QuickPart[] {
  try {
    const v = JSON.parse(localStorage.getItem(PARTS_KEY) ?? '[]') as unknown
    return Array.isArray(v) ? v.filter((x): x is QuickPart => !!x && typeof x.id === 'string' && typeof x.name === 'string' && typeof x.html === 'string') : []
  } catch {
    return []
  }
}
function storeParts(parts: QuickPart[]): boolean {
  try {
    localStorage.setItem(PARTS_KEY, JSON.stringify(parts))
    return true
  } catch {
    return false
  }
}

const LINE_SPACINGS = ['1.0', '1.15', '1.5', '2.0', '2.5', '3.0']
const CASES: { kind: CaseKind; label: string }[] = [
  { kind: 'sentence', label: 'Sentence case.' },
  { kind: 'lower', label: 'lowercase' },
  { kind: 'upper', label: 'UPPERCASE' },
  { kind: 'title', label: 'Capitalize Each Word' },
  { kind: 'toggle', label: 'tOGGLE cASE' },
]
const LIST_STYLES: { kind: ListKind; label: string; mark: string }[] = [
  { kind: 'disc', label: 'Filled circle', mark: '●' },
  { kind: 'circle', label: 'Open circle', mark: '○' },
  { kind: 'square', label: 'Square', mark: '■' },
  { kind: 'decimal', label: 'Numbers', mark: '1.' },
  { kind: 'lower-alpha', label: 'Small letters', mark: 'a.' },
  { kind: 'upper-alpha', label: 'Capital letters', mark: 'A.' },
  { kind: 'lower-roman', label: 'Small Roman', mark: 'i.' },
  { kind: 'upper-roman', label: 'Capital Roman', mark: 'I.' },
]

/** A button of a group, as it shows in the "More" menu when its group is folded away. */
interface MenuItem {
  label: string
  icon: IconName
  on?: boolean
  run: (e: React.MouseEvent<HTMLButtonElement>) => void
}

/**
 * Groups of the toolbar, left to right. `fold` is the order in which a group goes into "More" when the line is too narrow
 * (1 first); 0 never folds. One clean line instead of a ragged second row (Minhaj 2026-11-23: "make this clean").
 */
interface Group {
  id: string
  fold: number
  body: ReactNode
  menu?: MenuItem[]
  /** Shown as it is inside "More" (the style, font and size lists) */
  menuBody?: ReactNode
}

const MORE_W = 36

interface Props {
  editor: RefObject<HTMLDivElement | null>
  /** Save the editor's content (after any change made here) */
  onChange: () => void
  onLink: () => void
  onPictures: (files: File[]) => void
  /** Open Find and replace in the message */
  onFind?: () => void
  /** Take a screenshot and put it in the mail (where the screen can be captured) */
  onScreenshot?: () => void
}

interface TBProps {
  label: string
  icon?: IconName
  on?: boolean
  onClick: (e: React.MouseEvent<HTMLButtonElement>) => void
  children?: ReactNode
  trigger?: boolean
  disabled?: boolean
}

/** One toolbar button. The mouse press never takes the caret out of the mail. */
function B(p: TBProps) {
  return (
    <button
      type="button"
      className={`fbtn${p.on ? ' on' : ''}${p.trigger ? ' ctb-trigger' : ''}`}
      aria-label={p.label}
      title={p.label}
      aria-pressed={p.trigger ? undefined : p.on}
      aria-haspopup={p.trigger ? 'menu' : undefined}
      disabled={p.disabled}
      onMouseDown={(e) => e.preventDefault()}
      onClick={p.onClick}
    >
      {p.icon ? <Icon name={p.icon} size={16} /> : p.children}
    </button>
  )
}

/** A toolbar list (style, font, size). Opening it remembers the caret; picking acts there. */
function Pick({ label, options, onPick, onOpen, className = '' }: { label: string; options: { value: string; label: string }[]; onPick: (v: string) => void; onOpen: () => void; className?: string }) {
  return (
    <label className={`ctb-select ${className}`}>
      <select
        aria-label={label}
        value=""
        onMouseDown={onOpen}
        onFocus={onOpen}
        onChange={(e) => {
          if (e.target.value) onPick(e.target.value)
        }}
      >
        <option value="">{label}</option>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
      <Icon name="chevron" size={12} />
    </label>
  )
}

export function ComposeToolbar({ editor, onChange, onLink, onPictures, onFind, onScreenshot }: Props) {
  const [parts, setParts] = useState<QuickPart[]>(loadParts)
  const [partName, setPartName] = useState('')
  const [partSel, setPartSel] = useState('')
  const saved = useRef<Range | null>(null)
  const picture = useRef<HTMLInputElement>(null)
  const [pop, setPop] = useState<{ kind: Pop; x: number; y: number } | null>(null)
  const [grid, setGrid] = useState({ r: 3, c: 3 })
  // Groups folded into "More" because the line is too narrow; each group's width is remembered while it shows.
  const row = useRef<HTMLDivElement>(null)
  const moreId = useId().replace(/:/g, '')
  const pictureId = `${moreId}-picture`
  const widths = useRef<Record<string, number>>({})
  const [hidden, setHidden] = useState<string[]>([])
  useLayoutEffect(() => {
    const el = row.current
    if (!el) return
    const fit = () => {
      for (const g of Array.from(el.querySelectorAll<HTMLElement>('[data-group]'))) if (!g.hidden) widths.current[g.dataset.group ?? ''] = g.offsetWidth
      const order = Array.from(el.querySelectorAll<HTMLElement>('[data-group]')).map((g) => ({ id: g.dataset.group ?? '', fold: Number(g.dataset.fold ?? 0) }))
      const room = el.clientWidth
      let used = order.reduce((n, g) => n + (widths.current[g.id] ?? 0), 0)
      const out: string[] = []
      if (used > room) {
        used += MORE_W
        for (const g of [...order].filter((x) => x.fold > 0).sort((a, b) => a.fold - b.fold)) {
          if (used <= room) break
          out.push(g.id)
          used -= widths.current[g.id] ?? 0
        }
      }
      setHidden((h) => (h.join() === out.join() ? h : out))
    }
    fit()
    const ro = new ResizeObserver(fit)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  // Check against what is really drawn: when the line still sticks out (the measured widths can be a few pixels off, and the
  // last button then showed cut in half, Minhaj 2026-12-01), the next group in fold order goes into More too.
  useLayoutEffect(() => {
    const el = row.current
    if (!el || el.scrollWidth <= el.clientWidth + 1) return
    const next = Array.from(el.querySelectorAll<HTMLElement>('[data-group]'))
      .map((g) => ({ id: g.dataset.group ?? '', fold: Number(g.dataset.fold ?? 0) }))
      .filter((g) => g.fold > 0 && !hidden.includes(g.id))
      .sort((a, b) => a.fold - b.fold)[0]
    if (next) setHidden([...hidden, next.id])
  }, [hidden])
  const [state, setState] = useState({ bold: false, italic: false, underline: false, strike: false, sup: false, sub: false, ul: false, ol: false, align: 'left', rtl: false, inTable: false })
  // Format Painter: the look picked up at the caret, waiting to be painted on the next selection (Esc cancels).
  const [painter, setPainter] = useState<TextLook | null>(null)

  // Remember where the caret was in the mail, so a menu or a list (which takes the focus) acts on that place.
  const readState = useRef<() => void>(() => {})
  useEffect(() => {
    const read = () => {
      const el = editor.current
      const sel = document.getSelection()
      if (!el || !sel || sel.rangeCount === 0 || !el.contains(sel.anchorNode)) return
      saved.current = sel.getRangeAt(0).cloneRange()
      const now = {
        bold: document.queryCommandState('bold'),
        italic: document.queryCommandState('italic'),
        underline: document.queryCommandState('underline'),
        strike: document.queryCommandState('strikeThrough'),
        sup: document.queryCommandState('superscript'),
        sub: document.queryCommandState('subscript'),
        ul: document.queryCommandState('insertUnorderedList'),
        ol: document.queryCommandState('insertOrderedList'),
        align: document.queryCommandState('justifyCenter') ? 'center' : document.queryCommandState('justifyRight') ? 'right' : document.queryCommandState('justifyFull') ? 'justify' : 'left',
        rtl: directionAtCaret(el) === 'rtl',
        inTable: cellAtCaret(el) !== null,
      }
      setState((s) => ((Object.keys(now) as (keyof typeof now)[]).every((k) => s[k] === now[k]) ? s : now))
    }
    // Every key moves the cursor: where it is is remembered at once, the buttons follow a moment later, never holding up the letter.
    let wait = 0
    const onSel = () => {
      const el = editor.current
      const sel = document.getSelection()
      if (!el || !sel || sel.rangeCount === 0 || !el.contains(sel.anchorNode)) return
      saved.current = sel.getRangeAt(0).cloneRange()
      window.clearTimeout(wait)
      wait = window.setTimeout(read, 80)
    }
    readState.current = read
    document.addEventListener('selectionchange', onSel)
    return () => {
      window.clearTimeout(wait)
      document.removeEventListener('selectionchange', onSel)
    }
  }, [editor])

  useEffect(() => {
    const el = editor.current
    if (!painter || !el) return
    el.classList.add('painting')
    const up = () => {
      const sel = document.getSelection()
      if (!sel || sel.isCollapsed || !el.contains(sel.anchorNode)) return
      paintLook(el, painter)
      setPainter(null)
      onChange()
      readState.current()
    }
    const key = (e: KeyboardEvent) => e.key === 'Escape' && setPainter(null)
    el.addEventListener('mouseup', up)
    window.addEventListener('keydown', key, true)
    return () => {
      el.classList.remove('painting')
      el.removeEventListener('mouseup', up)
      window.removeEventListener('keydown', key, true)
    }
  }, [painter, editor, onChange])
  const pickPainter = () => {
    const el = restore()
    if (!el) return
    if (painter) return setPainter(null)
    setPainter(lookAtCaret(el))
  }

  const restore = (): HTMLDivElement | null => {
    const el = editor.current
    if (!el) return null
    el.focus()
    const sel = document.getSelection()
    if (saved.current && sel && !(sel.rangeCount > 0 && el.contains(sel.anchorNode))) {
      sel.removeAllRanges()
      sel.addRange(saved.current)
    }
    return el
  }
  /** A browser editing command on the remembered selection; styles are written as inline CSS (what mail clients read). */
  const run = (cmd: string, value?: string, css = true) => {
    if (!restore()) return
    document.execCommand('styleWithCSS', false, String(css))
    document.execCommand(cmd, false, value)
    onChange()
    // The buttons show the new state at once (not only when the caret next moves).
    readState.current()
  }
  /** Insert something (line, table, picture, emoji) after the selection: never over selected words, which would be lost. */
  const insert = (cmd: 'insertHTML' | 'insertText' | 'insertHorizontalRule', value?: string) => {
    if (!restore()) return
    document.getSelection()?.collapseToEnd()
    document.execCommand('styleWithCSS', false, 'false')
    document.execCommand(cmd, false, value)
    onChange()
    readState.current()
  }
  const act = (fn: (el: HTMLDivElement) => void) => {
    const el = restore()
    if (!el) return
    fn(el)
    onChange()
    readState.current()
  }
  const open = (kind: Pop, e: React.MouseEvent<HTMLButtonElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    setPop((p) => (p?.kind === kind ? null : { kind, x: Math.max(8, Math.min(r.left, window.innerWidth - 300)), y: r.bottom + 4 }))
  }
  useEffect(() => {
    if (!pop) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation()
        setPop(null)
      }
    }
    const onDown = (e: MouseEvent) => {
      if (!(e.target as Element).closest('.ctb-pop, .ctb-trigger')) setPop(null)
    }
    window.addEventListener('keydown', onKey, true)
    window.addEventListener('mousedown', onDown)
    return () => {
      window.removeEventListener('keydown', onKey, true)
      window.removeEventListener('mousedown', onDown)
    }
  }, [pop])

  // A panel that would run off the bottom of the window opens above its button instead (or fits the window and scrolls).
  const placePop = (el: HTMLDivElement | null) => {
    if (!el || !pop) return
    const h = el.offsetHeight
    if (pop.y + h <= window.innerHeight - 8) return
    const above = pop.y - h - 40
    el.style.top = `${above >= 8 ? above : Math.max(8, window.innerHeight - 8 - h)}px`
  }

  const remember = () => {
    const sel = document.getSelection()
    if (sel && sel.rangeCount > 0 && editor.current?.contains(sel.anchorNode)) saved.current = sel.getRangeAt(0).cloneRange()
  }

  // The "More" menu acts after the menu closes, at the remembered caret.
  const fromMenu = (it: MenuItem) => (e: React.MouseEvent<HTMLButtonElement>) => {
    setPop(null)
    it.run(e)
  }
  /** From the More menu, a panel (emoji, table) opens under the More button. */
  const openAtMore = (kind: Pop, e: React.MouseEvent<HTMLButtonElement>) => {
    const anchor = e.currentTarget.ownerDocument.querySelector<HTMLElement>(`#${moreId} .ctb-more`) ?? e.currentTarget
    const r = anchor.getBoundingClientRect()
    setPop({ kind, x: Math.max(8, Math.min(r.left, window.innerWidth - 300)), y: r.bottom + 4 })
  }
  const emojiAt = (e: React.MouseEvent<HTMLButtonElement>) => openAtMore('emoji', e)
  /** The selected part of the mail, kept when Quick Parts opens (the list takes the focus). */
  const partFromSel = () => {
    remember()
    const r = saved.current
    if (!r || r.collapsed) return setPartSel('')
    const box = document.createElement('div')
    box.appendChild(r.cloneContents())
    setPartSel(box.innerHTML)
    setPartName((box.textContent ?? '').trim().slice(0, 30))
  }
  const openParts = (e: React.MouseEvent<HTMLButtonElement>) => {
    partFromSel()
    open('parts', e)
  }

  const groups: Group[] = [
    {
      id: 'history',
      fold: 4,
      body: (
        <>
          <B label={`Undo (${combo('Z')})`} icon="undo" onClick={() => run('undo')} />
          <B label="Redo" icon="redo" onClick={() => run('redo')} />
        </>
      ),
      menu: [
        { label: 'Undo', icon: 'undo', run: () => run('undo') },
        { label: 'Redo', icon: 'redo', run: () => run('redo') },
      ],
    },
    {
      id: 'text',
      fold: 7,
      body: (
        <>
          <Pick label="Style" options={STYLES.map((x) => ({ value: x.id, label: x.label }))} onOpen={remember} onPick={(v) => run('formatBlock', v, false)} className="ctb-style" />
          <Pick label="Font" options={FONTS.map((f) => ({ value: f, label: f }))} onOpen={remember} onPick={(v) => run('fontName', v)} className="ctb-font" />
          <Pick label="Size" options={SIZES.map((n) => ({ value: String(n), label: `${n}` }))} onOpen={remember} onPick={(v) => act((el) => setFontSize(el, Number(v)))} className="ctb-size" />
        </>
      ),
      menuBody: (
        <>
          <Pick label="Style" options={STYLES.map((x) => ({ value: x.id, label: x.label }))} onOpen={remember} onPick={(v) => run('formatBlock', v, false)} className="ctb-style" />
          <Pick label="Font" options={FONTS.map((f) => ({ value: f, label: f }))} onOpen={remember} onPick={(v) => run('fontName', v)} className="ctb-font" />
          <Pick label="Size" options={SIZES.map((n) => ({ value: String(n), label: `${n}` }))} onOpen={remember} onPick={(v) => act((el) => setFontSize(el, Number(v)))} className="ctb-size" />
        </>
      ),
    },
    {
      id: 'marks',
      fold: 0,
      body: (
        <>
          <B label={`Bold (${combo('B')})`} on={state.bold} onClick={() => run('bold')}>
            <b>B</b>
          </B>
          <B label={`Italic (${combo('I')})`} on={state.italic} onClick={() => run('italic')}>
            <i>I</i>
          </B>
          <B label={`Underline (${combo('U')})`} on={state.underline} onClick={() => run('underline')}>
            <u>U</u>
          </B>
          <B label="Strikethrough" icon="strike" on={state.strike} onClick={() => run('strikeThrough')} />
          <B label="Text colour" icon="textColor" trigger onClick={(e) => open('colour', e)} />
          <B label="Highlight" icon="highlight" trigger onClick={(e) => open('highlight', e)} />
        </>
      ),
    },
    {
      id: 'script',
      fold: 2,
      body: (
        <>
          <B label="Superscript" icon="superscript" on={state.sup} onClick={() => run('superscript', undefined, false)} />
          <B label="Subscript" icon="subscript" on={state.sub} onClick={() => run('subscript', undefined, false)} />
          <B label="Change case" icon="textCase" trigger onClick={(e) => open('case', e)} />
          <B label="Format painter (copy the look, then select text)" icon="painter" on={!!painter} onClick={pickPainter} />
        </>
      ),
      menu: [
        { label: 'Superscript', icon: 'superscript', on: state.sup, run: () => run('superscript', undefined, false) },
        { label: 'Subscript', icon: 'subscript', on: state.sub, run: () => run('subscript', undefined, false) },
        { label: 'Change case', icon: 'textCase', run: (e) => openAtMore('case', e) },
        { label: 'Format painter', icon: 'painter', on: !!painter, run: () => pickPainter() },
      ],
    },
    {
      id: 'align',
      fold: 3,
      body: (
        <>
          <B label="Align left" icon="alignLeft" on={state.align === 'left' && !state.rtl} onClick={() => run('justifyLeft')} />
          <B label="Center" icon="alignCenter" on={state.align === 'center'} onClick={() => run('justifyCenter')} />
          <B label="Align right" icon="alignRight" on={state.align === 'right'} onClick={() => run('justifyRight')} />
          <B label="Justify" icon="justify" on={state.align === 'justify'} onClick={() => run('justifyFull')} />
          <B label="Line and paragraph spacing" icon="lineSpacing" trigger onClick={(e) => open('spacing', e)} />
        </>
      ),
      menu: [
        { label: 'Align left', icon: 'alignLeft', on: state.align === 'left' && !state.rtl, run: () => run('justifyLeft') },
        { label: 'Center', icon: 'alignCenter', on: state.align === 'center', run: () => run('justifyCenter') },
        { label: 'Align right', icon: 'alignRight', on: state.align === 'right', run: () => run('justifyRight') },
        { label: 'Justify', icon: 'justify', on: state.align === 'justify', run: () => run('justifyFull') },
        { label: 'Line and paragraph spacing', icon: 'lineSpacing', run: (e) => openAtMore('spacing', e) },
      ],
    },
    {
      id: 'lists',
      fold: 5,
      body: (
        <>
          <B label="Bulleted list" icon="listBullet" on={state.ul} onClick={() => run('insertUnorderedList')} />
          <B label="Numbered list" icon="listNumber" on={state.ol} onClick={() => run('insertOrderedList')} />
          <span className="ctb-caret-btn"><B label="Bullet and numbering styles" trigger onClick={(e) => open('liststyle', e)}><span className="ctb-caret" /></B></span>
        </>
      ),
      menu: [
        { label: 'Bulleted list', icon: 'listBullet', on: state.ul, run: () => run('insertUnorderedList') },
        { label: 'Numbered list', icon: 'listNumber', on: state.ol, run: () => run('insertOrderedList') },
        { label: 'Bullet and numbering styles', icon: 'listBullet', run: (e) => openAtMore('liststyle', e) },
      ],
    },
    {
      id: 'indent',
      fold: 1,
      body: (
        <>
          <B label="Decrease indent" icon="outdent" onClick={() => run('outdent')} />
          <B label="Increase indent" icon="indent" onClick={() => run('indent')} />
        </>
      ),
      menu: [
        { label: 'Decrease indent', icon: 'outdent', run: () => run('outdent') },
        { label: 'Increase indent', icon: 'indent', run: () => run('indent') },
      ],
    },
    {
      id: 'direction',
      fold: 2,
      body: (
        <>
          <B label="Left to right" icon="ltr" onClick={() => act((el) => setDirection(el, 'ltr'))} />
          <B label="Right to left (Arabic)" icon="rtl" on={state.rtl} onClick={() => act((el) => setDirection(el, 'rtl'))} />
        </>
      ),
      menu: [
        { label: 'Left to right', icon: 'ltr', run: () => act((el) => setDirection(el, 'ltr')) },
        { label: 'Right to left (Arabic)', icon: 'rtl', on: state.rtl, run: () => act((el) => setDirection(el, 'rtl')) },
      ],
    },
    {
      id: 'insert',
      fold: 6,
      body: (
        <>
          <B label={`Insert link (${combo('K')})`} icon="link" onClick={onLink} />
          <B label={'Insert table'} icon="table" on={state.inTable} trigger onClick={(e) => open('table', e)} />
          <B label="Insert picture" icon="image" onClick={() => picture.current?.click()} />
          {onScreenshot && <B label="Screenshot" icon="screenshot" onClick={onScreenshot} />}
          <B label="Symbol" icon="symbol" trigger onClick={(e) => open('symbol', e)} />
          <B label="Date and time" icon="calendar" trigger onClick={(e) => open('date', e)} />
          <B label="Quick Parts (saved pieces of text)" icon="template" trigger onClick={(e) => openParts(e)} />
        </>
      ),
      menu: [
        { label: 'Insert link', icon: 'link', run: () => onLink() },
        { label: 'Insert table', icon: 'table', on: state.inTable, run: (e) => openAtMore('table', e) },
        { label: 'Insert picture', icon: 'image', run: (e) => e.currentTarget.ownerDocument.getElementById(pictureId)?.click() },
        ...(onScreenshot ? [{ label: 'Screenshot', icon: 'screenshot' as const, run: () => onScreenshot() }] : []),
        { label: 'Symbol', icon: 'symbol', run: (e) => openAtMore('symbol', e) },
        { label: 'Date and time', icon: 'calendar', run: (e) => openAtMore('date', e) },
        { label: 'Quick Parts', icon: 'template', run: (e) => { partFromSel(); openAtMore('parts', e) } },
      ],
    },
    {
      id: 'extras',
      fold: 1,
      body: (
        <>
          <B label="Horizontal line" icon="hrule" onClick={() => insert('insertHorizontalRule')} />
          <B label="Emoji" icon="emoji" trigger onClick={(e) => open('emoji', e)} />
          <B label="Clear formatting" icon="clearFormat" onClick={() => run('removeFormat')} />
          {onFind && <B label={`Find and replace (${combo('F')})`} icon="findReplace" onClick={onFind} />}
        </>
      ),
      menu: [
        { label: 'Horizontal line', icon: 'hrule', run: () => insert('insertHorizontalRule') },
        { label: 'Emoji', icon: 'emoji', run: emojiAt },
        { label: 'Clear formatting', icon: 'clearFormat', run: () => run('removeFormat') },
        ...(onFind ? [{ label: 'Find and replace', icon: 'findReplace' as const, run: () => onFind() }] : []),
      ],
    },
  ]
  // The groups hold click handlers that read the editor's refs when clicked, never while drawing (the linter cannot tell).
  // oxlint-disable-next-line react/refs
  const folded = groups.filter((g) => hidden.includes(g.id))

  return (
    <>
      <div className="ctb-row" ref={row} id={moreId}>
        {/* oxlint-disable-next-line react/refs */}
        {groups.map((g, i) => (
          <div key={g.id} className="ctb-group" data-group={g.id} data-fold={g.fold} hidden={hidden.includes(g.id)}>
            {groups.slice(0, i).some((x) => !hidden.includes(x.id)) && <span className="fsep" aria-hidden="true" />}
            {g.body}
          </div>
        ))}
        {folded.length > 0 && (
          <div className="ctb-group">
            <span className="fsep" aria-hidden="true" />
            <span className="ctb-more"><B label="More formatting" icon="more" trigger on={pop?.kind === 'more'} onClick={(e) => open('more', e)} /></span>
          </div>
        )}
      </div>
      <input
        ref={picture}
        id={pictureId}
        type="file"
        accept="image/png,image/jpeg,image/gif,image/webp"
        multiple
        hidden
        aria-label="Insert picture file"
        onChange={(e) => {
          if (e.target.files?.length) {
            restore()
            document.getSelection()?.collapseToEnd()
            onPictures(Array.from(e.target.files))
          }
          e.target.value = ''
        }}
      />
      {pop &&
        createPortal(
          <div key={`${pop.kind}-${pop.x}-${pop.y}`} ref={placePop} className="ctx att-ctx ctb-pop" role="menu" style={{ left: pop.x, top: pop.y, maxHeight: 'calc(100vh - 16px)', overflowY: 'auto' }}>
            {(pop.kind === 'colour' || pop.kind === 'highlight') && (
              <div className="ctb-swatches" aria-label={pop.kind === 'colour' ? 'Text colour' : 'Highlight'}>
                {(pop.kind === 'colour' ? COLOURS : HIGHLIGHTS).map((c) => (
                  <button
                    key={c}
                    type="button"
                    role="menuitem"
                    className="ctb-swatch"
                    style={{ background: c }}
                    aria-label={c}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => {
                      run(pop.kind === 'colour' ? 'foreColor' : 'hiliteColor', c)
                      setPop(null)
                    }}
                  />
                ))}
                <button
                  type="button"
                  role="menuitem"
                  className="ctb-none"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => {
                    run(pop.kind === 'colour' ? 'foreColor' : 'hiliteColor', pop.kind === 'colour' ? '#000000' : 'transparent')
                    setPop(null)
                  }}
                >
                  {pop.kind === 'colour' ? 'Automatic' : 'No highlight'}
                </button>
              </div>
            )}
            {pop.kind === 'symbol' && (
              <div className="ctb-symbols" aria-label="Symbols">
                {SYMBOLS.map((c) => (
                  <button key={c} type="button" role="menuitem" aria-label={c} onMouseDown={(e) => e.preventDefault()} onClick={() => insert('insertText', c)}>
                    {c}
                  </button>
                ))}
              </div>
            )}
            {pop.kind === 'date' &&
              dateChoices().map((d) => (
                <button key={d} type="button" role="menuitem" className="ctx-item" onMouseDown={(e) => e.preventDefault()} onClick={() => { insert('insertText', d); setPop(null) }}>
                  <span>{d}</span>
                </button>
              ))}
            {pop.kind === 'parts' && (
              <div className="ctb-parts">
                {parts.length === 0 && <p className="ctb-parts-empty">No Quick Parts yet. Select text in the mail, then save it here.</p>}
                {parts.map((qp) => (
                  <div key={qp.id} className="ctb-part">
                    <button type="button" role="menuitem" className="ctx-item" title="Insert" onMouseDown={(e) => e.preventDefault()} onClick={() => { insert('insertHTML', qp.html); setPop(null) }}>
                      <span>{qp.name}</span>
                    </button>
                    <button type="button" className="icon-btn" aria-label={`Delete ${qp.name}`} onMouseDown={(e) => e.preventDefault()} onClick={() => { const next = parts.filter((x) => x.id !== qp.id); setParts(next); storeParts(next) }}>
                      <Icon name="trash" size={14} />
                    </button>
                  </div>
                ))}
                {partSel && (
                  <form
                    className="ctb-part-save"
                    onSubmit={(e) => {
                      e.preventDefault()
                      const name = partName.trim() || 'Quick Part'
                      const next = [...parts, { id: `qp-${Date.now()}`, name, html: partSel }]
                      if (storeParts(next)) setParts(next)
                      setPartSel('')
                    }}
                  >
                    <input value={partName} onChange={(e) => setPartName(e.target.value)} aria-label="Quick Part name" placeholder="Name" />
                    <button type="submit" className="tt-btn on">Save selection</button>
                  </form>
                )}
              </div>
            )}
            {pop.kind === 'case' &&
              CASES.map((c) => (
                <button key={c.kind} type="button" role="menuitem" className="ctx-item" onMouseDown={(e) => e.preventDefault()} onClick={() => { act((el) => void changeCase(el, c.kind)); setPop(null) }}>
                  <span>{c.label}</span>
                </button>
              ))}
            {pop.kind === 'liststyle' && (
              <div className="ctb-liststyles" aria-label="Bullet and numbering styles">
                {LIST_STYLES.map((l) => (
                  <button key={l.kind} type="button" role="menuitem" title={l.label} aria-label={l.label} onMouseDown={(e) => e.preventDefault()} onClick={() => { act((el) => setListStyle(el, l.kind)); setPop(null) }}>
                    <b>{l.mark}</b>
                    <i />
                  </button>
                ))}
              </div>
            )}
            {pop.kind === 'spacing' && (() => {
              const cur = editor.current ? paraSpacing(editor.current) : { line: '', before: false, after: false }
              return (
                <>
                  {LINE_SPACINGS.map((v) => (
                    <button key={v} type="button" role="menuitemradio" aria-checked={Number(cur.line) === Number(v)} className={`ctx-item${Number(cur.line) === Number(v) ? ' on' : ''}`} onMouseDown={(e) => e.preventDefault()} onClick={() => { act((el) => setLineSpacing(el, Number(v))); setPop(null) }}>
                      <span>{v}</span>
                      {Number(cur.line) === Number(v) && <Icon name="check" size={14} />}
                    </button>
                  ))}
                  <div className="ctb-more-sep" />
                  <button type="button" role="menuitemcheckbox" aria-checked={cur.before} className="ctx-item" onMouseDown={(e) => e.preventDefault()} onClick={() => { act((el) => toggleParaSpace(el, 'before')); setPop(null) }}>
                    <span>{cur.before ? 'Remove space before paragraph' : 'Add space before paragraph'}</span>
                  </button>
                  <button type="button" role="menuitemcheckbox" aria-checked={cur.after} className="ctx-item" onMouseDown={(e) => e.preventDefault()} onClick={() => { act((el) => toggleParaSpace(el, 'after')); setPop(null) }}>
                    <span>{cur.after ? 'Remove space after paragraph' : 'Add space after paragraph'}</span>
                  </button>
                </>
              )
            })()}
            {pop.kind === 'table' && (
              <div className="ctb-grid-wrap">
                <div className="ctb-grid" onMouseLeave={() => setGrid({ r: 3, c: 3 })}>
                  {Array.from({ length: 8 * 8 }, (_, i) => {
                    const r = Math.floor(i / 8) + 1
                    const c = (i % 8) + 1
                    return (
                      <button
                        key={i}
                        type="button"
                        aria-label={`${r} by ${c} table`}
                        className={r <= grid.r && c <= grid.c ? 'on' : ''}
                        onMouseEnter={() => setGrid({ r, c })}
                        onFocus={() => setGrid({ r, c })}
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => {
                          insert('insertHTML', tableHtml(r, c))
                          setPop(null)
                        }}
                      />
                    )
                  })}
                </div>
                <p className="ctb-grid-label">
                  {grid.r} × {grid.c} table
                </p>
              </div>
            )}
            {pop.kind === 'more' &&
              folded.map((g, gi) => (
                <div key={g.id} className="ctb-more-group" role="group">
                  {gi > 0 && <div className="ctb-more-sep" />}
                  {g.menuBody && <div className="ctb-more-lists">{g.menuBody}</div>}
                  {(g.menu ?? []).map((it) => (
                    <button key={it.label} type="button" role="menuitem" className={`ctx-item ctb-more-item${it.on ? ' on' : ''}`} onMouseDown={(e) => e.preventDefault()} onClick={fromMenu(it)}>
                      <Icon name={it.icon} size={16} />
                      <span>{it.label}</span>
                      {it.on && <Icon name="check" size={14} />}
                    </button>
                  ))}
                </div>
              ))}
            {pop.kind === 'emoji' && (
              <div className="ctb-emoji">
                {EMOJI.map((g) => (
                  <section key={g.name} aria-label={g.name}>
                    <h4>{g.name}</h4>
                    <div>
                      {g.list.split(' ').map((em) => (
                        <button
                          key={em}
                          type="button"
                          role="menuitem"
                          aria-label={em}
                          onMouseDown={(e) => e.preventDefault()}
                          onClick={() => {
                            insert('insertText', em)
                          }}
                        >
                          {em}
                        </button>
                      ))}
                    </div>
                  </section>
                ))}
              </div>
            )}
          </div>,
          document.body,
        )}
    </>
  )
}
