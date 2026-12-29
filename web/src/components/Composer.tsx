import { Arc } from '../phone/Arc'
import { DeskArc } from '../desk/DeskArc'
import { combo } from '../shortcuts'
import type { ZoomEvent } from '../zoomkeys'
import { useEffect, useRef, useState } from 'react'
import type { Account, Attachment, ComposeInit, Message } from '../types'
import { applyTemplate } from '../data/templates'
import { useSettings } from '../settings'
import { fontStack } from '../composeFont'
import type { Template } from '../data/templates'
import { platform } from '../platform'
import { bodyText, dropDefaultInk, escapeHtml, safeUrl, sanitizeHtml, signatureHtml, signatureText, textToHtml } from '../richtext'
import { formatSize } from '../util'
import { EMAIL_RE, bareAddress, suggestContacts } from '../data/contacts'
import type { Contact } from '../data/contacts'
import { createPortal } from 'react-dom'
import { matchCopiedEmail } from '../emailClipboard'
import { FileIcon } from './FileIcon'
import { AttachmentPreview } from './AttachmentPreview'
import { ensureBytes, mockBlob, mockBytes } from '../data/mockfile'
import { desktop } from '../desktop'
import { RecipientField } from './RecipientField'
import { ComposeToolbar } from './ComposeToolbar'
import { TableTools } from './TableTools'
import { ImageTools } from './ImageTools'
import { FindReplace } from './FindReplace'
import { htmlToPlain } from '../richtext'
import { buildMime, parseRecipients } from '../gmail/compose'
import { ContextMenu } from './ContextMenu'
import type { MenuEntry } from './ContextMenu'
import { tableKey } from '../compose/tableOps'
import { fixMojibake, fixMojibakeHtml } from '../mojibake'
import { useBack } from '../phone/back'
import { fitQuote } from '../phone/fitQuote'
import { useWide } from '../wide'
import { Icon } from './Icon'
import { resizeComposer } from '../motion'
import { WhenDialog } from './WhenDialog'
import { filesFromPaste, readableFiles } from '../pasteFiles'
import { shownFont, useArabicShown } from '../compose/arabicShown'
import { cleanPastedHtml, isInlinePicture, pictureHtml, tabTextToTable } from '../compose/paste'
import { sendProblems } from '../compose/sendChecks'
import type { SendProblem } from '../compose/sendChecks'
import { autoCorrectAtCaret } from '../autocorrect'
import { SmoothCaret } from './SmoothCaret'

interface Props {
  init: ComposeInit
  accounts: Account[]
  pendingTemplate: Template | null
  onTemplateUsed: () => void
  offline?: boolean
  /** Gmail cannot schedule a send, so real mailboxes hide "Send later" */
  noSchedule?: boolean
  /** Mails to pick from for "Attach an email" (newest first, matching the words) */
  mailsToAttach?: (q: string) => Message[]
  /** A mail as a .eml file */
  mailAsFile?: (m: Message) => Promise<File | null>
  /** Move this mail to a window of its own */
  onPopOut?: (d: ComposeInit) => void
  onSend: (d: ComposeInit, opts?: { sendAt?: string }) => void
  /** draft: what was typed (kept in Drafts); discarded: delete the open draft (draft is then what was thrown away, for Undo) */
  onClose: (draft?: ComposeInit, discarded?: boolean) => void
  /** Another message opened over this one (Reply, a draft): what was typed here, to keep as a draft */
  onDisplaced?: (draft: ComposeInit) => void
  /** Whether the window fills the reading pane (true) or floats small (false) */
  onDocked?: (docked: boolean) => void
  onToast: (m: string) => void
}

export const DRAFT_KEY = 'pm.draft'

/** The message kept on this computer while it is written (one place, shared by every Pivot Mail window). */
export function draftSlot(): ComposeInit | null {
  try {
    return JSON.parse(platform.storage.get(DRAFT_KEY) ?? 'null') as ComposeInit | null
  } catch {
    return null
  }
}
/** Empties that place, but only when it holds this very message: another window may be keeping its own there. */
export function clearSlot(key: string | undefined): void {
  const now = draftSlot()
  if (now && now.key && key && now.key !== key) return
  platform.storage.remove(DRAFT_KEY)
}
export function markSlot(key: string, change: Partial<ComposeInit>): void {
  const now = draftSlot()
  if (now?.key === key) platform.storage.set(DRAFT_KEY, JSON.stringify({ ...now, ...change }))
}

interface Box {
  top: number
  left: number
  width: number
  height: number
}

const EDGE = 8
/** The reading pane's box (or the list pane when the reader is hidden). Null on phones, where the composer is already full screen. */
function readerBox(): Box | null {
  if (!window.matchMedia('(min-width: 900px)').matches) return null
  const reader = document.querySelector<HTMLElement>('.workspace > .reader')
  const el = reader ?? document.querySelector<HTMLElement>('.workspace > .list')
  if (!el) return null
  const r = el.getBoundingClientRect()
  // A very narrow reading pane is no place to write in: the message then lies over part of the list.
  const width = Math.max(r.width, Math.min(440, window.innerWidth - 70))
  // It lies on the sheet with a narrow edge around it (desk.css)
  return { top: r.top + EDGE, left: r.right - width + EDGE, width: width - 2 * EDGE, height: r.height - 2 * EDGE }
}

/** Prefilled addresses become chips: every finished address ends with a separator. */
function asChips(v: string | undefined): string {
  const t = (v ?? '').trim().replace(/[;,\s]+$/, '')
  return t ? `${t}, ` : ''
}

/** A reply or a forward carries the quoted original; those use the mailbox's "replies and forwards" signature. */
const isReplyLike = (init: ComposeInit): boolean => Boolean(init.reply) || init.body.includes('data-quote') || /^(re|fwd?):/i.test(init.subject)

/** The signature chosen by default for this mailbox and kind of message ('' = none). */
function defaultSigId(accounts: Account[], accountId: string, reply: boolean): string {
  const a = accounts.find((x) => x.id === accountId)
  return (reply ? a?.sigReply : a?.sigNew) ?? ''
}

function sigFor(accounts: Account[], accountId: string, sigId: string): string {
  return signatureHtml(accounts.find((a) => a.id === accountId)?.signatures?.find((g) => g.id === sigId)?.body ?? '')
}

/** New mail: caret line, then signature. Reply or forward: caret line, signature, then the quoted message. */
function initialBody(init: ComposeInit, accounts: Account[]): string {
  if (init.draftId) return init.body
  return `<div><br></div>${sigFor(accounts, init.accountId, defaultSigId(accounts, init.accountId, isReplyLike(init)))}${init.body}`
}

/** Which of the mailbox's signatures is in a body already: '' none, the id when it matches one, '*' when it is something else (an older draft). */
function sigInBody(html: string, accounts: Account[], accountId: string): string {
  if (!html.includes('data-sig')) return ''
  const a = accounts.find((x) => x.id === accountId)
  const hit = a?.signatures?.find((g) => html.includes(signatureHtml(g.body)))
  return hit ? hit.id : '*'
}

/** Files cannot be stored in the saved draft; only their names and sizes are. */
const forStorage = (d: ComposeInit): ComposeInit => ({ ...d, attachments: d.attachments.map(({ file: _file, ...a }) => a) })

/**
 * Keeps the unsent message on this computer. Pasted pictures can fill the browser's storage (a few MB): then the text is kept
 * without them, and if even that does not fit the person is told, instead of "Draft saved" over nothing (audit 2026-11-22).
 */
function keepLocally(d: ComposeInit): 'saved' | 'nopics' | 'failed' {
  if (platform.storage.set(DRAFT_KEY, JSON.stringify(forStorage(d)))) return 'saved'
  const body = d.body.replace(/<img\b[^>]*\bsrc\s*=\s*["']?data:[^>]*>/gi, '')
  return platform.storage.set(DRAFT_KEY, JSON.stringify(forStorage({ ...d, body }))) ? 'nopics' : 'failed'
}

export function Composer({ init, accounts, offline, noSchedule, mailsToAttach, mailAsFile, onPopOut, pendingTemplate, onTemplateUsed, onSend, onClose, onDisplaced, onDocked, onToast }: Props) {
  const { templates, font } = useSettings()
  const [initialHtml] = useState(() => initialBody(init, accounts))
  const [d, setD] = useState<ComposeInit>(() => ({ ...init, to: asChips(init.to), cc: asChips(init.cc), bcc: asChips(init.bcc), body: initialHtml }))
  const [later, setLater] = useState(false)
  const [saved, setSaved] = useState<'idle' | 'saving' | 'saved' | 'nopics' | 'failed'>('idle')
  // Files dragged over the compose window (Minhaj 2026-12-08): over the top part (From, To, Subject, attachments) they are
  // attached; over the message text, pictures go into the text where they are dropped (other files are still attached).
  const [find, setFind] = useState<{ replace: boolean; n: number } | null>(null)
  const [dragging, setDragging] = useState<null | { zone: 'top' | 'text'; box: { left: number; top: number; width: number; height: number } }>(null)
  // The new message window opens at the size of the reading pane. The corner button switches to a small floating window.
  const [rect, setRect] = useState<Box | null>(() => readerBox())
  const [expanded, setExpanded] = useState(() => readerBox() !== null)
  const dockedRef = useRef(onDocked)
  useEffect(() => {
    dockedRef.current = onDocked
  })
  useEffect(() => {
    dockedRef.current?.(expanded)
    return () => dockedRef.current?.(false)
  }, [expanded])
  const [showCc, setShowCc] = useState(Boolean(init.cc.trim()))
  const [showBcc, setShowBcc] = useState(Boolean(init.bcc.trim()))
  // A removed attachment shrinks out first (170 ms), then is taken away.
  const [leaving, setLeaving] = useState<string[]>([])
  const removeAttachment = (id: string) => {
    const take = () => setD((p) => ({ ...p, attachments: p.attachments.filter((x) => x.id !== id) }))
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return take()
    setLeaving((l) => [...l, id])
    window.setTimeout(() => {
      take()
      setLeaving((l) => l.filter((x) => x !== id))
    }, 250)
  }
  const [linkOpen, setLinkOpen] = useState(false)
  const [linkUrl, setLinkUrl] = useState('')
  const first = useRef(true)
  const latest = useRef(d)
  const finished = useRef(false)
  // A message opened again after a send that did not go counts as written: closing it keeps it (it used to count as
  // untouched, so Esc or Close dropped it without a word — audit 2026-11-23).
  const touched = useRef(Boolean(init.unsent))
  const ed = useRef<HTMLDivElement>(null)
  useArabicShown(ed)
  const savedRange = useRef<Range | null>(null)
  const fileInput = useRef<HTMLInputElement>(null)
  const [pickMail, setPickMail] = useState<string | null>(null)
  const [attachMenu, setAttachMenu] = useState<{ x: number; y: number } | null>(null)
  const [optMenu, setOptMenu] = useState<{ x: number; y: number } | null>(null)
  const [showReplyTo, setShowReplyTo] = useState(() => !!init.replyTo)
  const [a11y, setA11y] = useState<string[] | null>(null)
  const [zoom, setZoom] = useState(100)
  // Ctrl with + - 0 in an older desktop app (zoomkeys.ts)
  useEffect(() => {
    const onZoom = (ev: Event) => {
      const { dir, at } = (ev as ZoomEvent).detail
      if (at !== 'write' || (dir === 0 && zoom === 100)) return
      ev.preventDefault()
      setZoom((z) => (dir === 0 ? 100 : Math.max(50, Math.min(200, z + dir * 10))))
    }
    window.addEventListener('pm-zoom', onZoom)
    return () => window.removeEventListener('pm-zoom', onZoom)
  }, [zoom])
  /** Plain text (Outlook: Format Text > Plain Text): the formatting goes, the words stay. */
  const togglePlain = () => {
    const el = ed.current
    if (!d.plainText && el) {
      const keep = Array.from(el.querySelectorAll<HTMLElement>('[data-sig], [data-quote]'))
      const writing = el.cloneNode(true) as HTMLElement
      for (const k of Array.from(writing.querySelectorAll('[data-sig], [data-quote]'))) k.remove()
      const text = htmlToPlain(writing.innerHTML, true)
      el.innerHTML = text.split('\n').map((l) => `<div>${l ? escapeHtml(l) : '<br>'}</div>`).join('')
      for (const k of keep) el.appendChild(k)
      sync()
    }
    setD((p) => ({ ...p, plainText: !p.plainText, body: ed.current?.innerHTML ?? p.body }))
  }
  /** The mail as it stands, as a .eml file (opens in Outlook, Apple Mail, Thunderbird). */
  const saveAsFile = async () => {
    const acc = accounts.find((a) => a.id === d.accountId)
    const files = []
    for (const a of d.attachments) if (a.file instanceof File) files.push({ name: a.name, mime: a.mime || 'application/octet-stream', bytes: new Uint8Array(await a.file.arrayBuffer()) })
    const html = ed.current?.innerHTML ?? d.body
    const mime = buildMime({ from: { name: acc?.name ?? '', email: acc?.email ?? '' }, to: parseRecipients(d.to), cc: parseRecipients(d.cc), bcc: [], subject: d.subject || '(no subject)', html, text: htmlToPlain(html, true), attachments: files })
    const name = `${(d.subject || 'Message').replace(/[\\/:*?"<>|\r\n]+/g, ' ').trim().slice(0, 80) || 'Message'}.eml`
    platform.saveBlob(new Blob([mime], { type: 'message/rfc822' }), name)
  }
  const printDraft = () => {
    const acc = accounts.find((a) => a.id === d.accountId)
    const row = (k: string, v: string) => (v.trim() ? `<tr><th>${k}</th><td>${escapeHtml(v)}</td></tr>` : '')
    platform.printHtml(
      `<!doctype html><html><head><meta charset="utf-8"><title>${escapeHtml(d.subject || 'Message')}</title><style>body{font-family:Calibri,Arial,sans-serif;font-size:11pt;margin:24px}table.h{border-collapse:collapse;margin-bottom:16px}table.h th{text-align:left;padding:2px 12px 2px 0;color:#555;font-weight:600}h1{font-size:16pt;margin:0 0 12px}</style></head><body><h1>${escapeHtml(d.subject || '(no subject)')}</h1><table class="h">${row('From', acc ? `${acc.name} <${acc.email}>` : '')}${row('To', d.to)}${row('Cc', d.cc)}</table>${ed.current?.innerHTML ?? d.body}</body></html>`,
    )
  }
  /** Accessibility check (Outlook: Check Accessibility): pictures with no alt text, links that only say "click here", text too pale. */
  const checkAccessibility = () => {
    const el = ed.current
    if (!el) return
    const out: string[] = []
    const pics = Array.from(el.querySelectorAll('img')).filter((i) => !i.closest('[data-sig], [data-quote]') && !i.alt.trim())
    if (pics.length) out.push(`${pics.length} picture${pics.length === 1 ? ' has' : 's have'} no alt text. Click it, then Alt text.`)
    const vague = Array.from(el.querySelectorAll('a')).filter((a) => /^(click here|here|link|this|read more)$/i.test((a.textContent ?? '').trim()))
    if (vague.length) out.push(`${vague.length} link${vague.length === 1 ? ' says' : 's say'} only "${(vague[0]!.textContent ?? '').trim()}". Use words that say where it goes.`)
    const pale = Array.from(el.querySelectorAll<HTMLElement>('[style*="color"]')).filter((x) => /#(f{3}|f{6}|e{3}|e{6}|ddd|dddddd)\b|rgb\(2[2-5]\d, 2[2-5]\d, 2[2-5]\d\)/i.test(x.style.color))
    if (pale.length) out.push('Some text is very pale and hard to read.')
    const tables = Array.from(el.querySelectorAll('table')).filter((t) => !t.closest('[data-sig], [data-quote]') && !t.querySelector('th') && !(t.rows[0]?.querySelector('b, strong')))
    if (tables.length) out.push(`${tables.length} table${tables.length === 1 ? ' has' : 's have'} no header row.`)
    setA11y(out)
  }
  // A note above the subject for a very large audience only. The "outside Pivot" note is gone for good (Minhaj, 2026-12-26: "frustrating").
  const allRecipients = [d.to, d.cc, d.bcc].join(',').split(/[,;]/).map((x) => (x.match(/<([^>]+)>/)?.[1] ?? x).trim()).filter((x) => x.includes('@'))
  const tips: string[] = []
  if (allRecipients.length > 25) tips.push(`Large audience: ${allRecipients.length} recipients. Check before sending, or use Bcc.`)

  /** Screenshot (Outlook: Insert > Screenshot): the person picks a screen or window; one frame goes into the text at the caret. */
  const takeScreenshot = async () => {
    const md = navigator.mediaDevices as MediaDevices | undefined
    if (!md?.getDisplayMedia) {
      onToast('Screenshots are not available here.')
      return
    }
    const el = ed.current
    const sel = document.getSelection()
    const keep = sel && sel.rangeCount > 0 && el?.contains(sel.anchorNode) ? sel.getRangeAt(0).cloneRange() : null
    let stream: MediaStream
    try {
      stream = await md.getDisplayMedia({ video: true, audio: false })
    } catch {
      return
    }
    try {
      const v = document.createElement('video')
      v.srcObject = stream
      v.muted = true
      await v.play()
      await new Promise((r) => setTimeout(r, 250))
      const c = document.createElement('canvas')
      c.width = v.videoWidth
      c.height = v.videoHeight
      c.getContext('2d')?.drawImage(v, 0, 0)
      const blob = await new Promise<Blob | null>((r) => c.toBlob(r, 'image/png'))
      if (!blob) throw new Error('no frame')
      if (el) {
        el.focus()
        if (keep) {
          const s2 = document.getSelection()
          s2?.removeAllRanges()
          s2?.addRange(keep)
        }
      }
      await insertPictures([new File([blob], 'Screenshot.png', { type: 'image/png' })])
      onToast('Screenshot added. Click it to crop or resize.')
    } catch {
      onToast('Could not take the screenshot.')
    } finally {
      for (const t of stream.getTracks()) t.stop()
    }
  }
  const canScreenshot = typeof navigator !== 'undefined' && !!navigator.mediaDevices && 'getDisplayMedia' in navigator.mediaDevices
  const fromRemind = useRef(false)
  // Choosing no file in the picker opened from "Forgot the attachment?": the message has not gone.
  useEffect(() => {
    const el = fileInput.current
    if (!el) return
    const onCancel = () => {
      if (fromRemind.current) onToast('Not sent.')
      fromRemind.current = false
    }
    el.addEventListener('cancel', onCancel)
    return () => el.removeEventListener('cancel', onCancel)
  }, [onToast])

  // The words live in the editor. Reading the whole mail back after every key (quoted history, pictures) and redrawing the window
  // made typing lag by hundreds of milliseconds in a long reply. Now the mail is read back once the typing pauses, and at once
  // before anything that needs it: send, save, close, move to its own window.
  const drawn = useRef(d.body)
  const typing = useRef<{ timer: number; since: number } | null>(null)
  const elNow = useRef<HTMLDivElement | null>(null) // (still readable while the window is being taken away)
  /** The mail exactly as it stands in the editor. */
  const fresh = (): ComposeInit => {
    const el = elNow.current
    if (el && typing.current) latest.current = { ...latest.current, body: el.innerHTML }
    return latest.current
  }
  const sync = () => {
    if (typing.current) window.clearTimeout(typing.current.timer)
    typing.current = null
    const html = ed.current?.innerHTML
    if (html === undefined) return
    // Typed and taken back: nothing to save.
    if (html === drawn.current) setSaved('saved')
    latest.current = { ...latest.current, body: html }
    setD((p) => (p.body === html ? p : { ...p, body: html }))
  }
  const typed = () => {
    touched.current = true
    const since = typing.current?.since ?? Date.now()
    if (typing.current) window.clearTimeout(typing.current.timer)
    else setSaved('saving')
    // Someone typing without a pause is still saved every few seconds.
    typing.current = { since, timer: window.setTimeout(sync, Date.now() - since > 5000 ? 0 : 400) }
  }

  /** Pictures put into the text where the caret is (pasted screenshots, Insert picture). Very large ones are attached instead. */
  const insertPictures = async (files: File[]) => {
    const big = files.filter((f) => f.size > 8 * 1024 * 1024)
    for (const f of files.filter((x) => !big.includes(x))) {
      try {
        ed.current?.focus()
        document.execCommand('insertHTML', false, await pictureHtml(f))
      } catch {
        big.push(f)
      }
    }
    if (big.length > 0) {
      void attachFiles(big)
      onToast(big.length === 1 ? 'Picture too large for the text. Attached.' : 'Pictures too large for the text. Attached.')
    }
    sync()
  }

  // ---- @-mentions, as in Outlook (Minhaj 2026-11-22): type @ and part of a name, pick the person; the mail shows "@Name" as a
  // link to their address and they are added to To (unless already a recipient).
  const [mention, setMention] = useState<{ q: string; x: number; y: number; node: Text; at: number } | null>(null)
  const [mentionActive, setMentionActive] = useState(0)
  const mentionList: Contact[] = mention ? suggestContacts(mention.q, [], 6) : []
  const checkMention = () => {
    const sel = document.getSelection()
    const node = sel?.anchorNode
    if (!sel || !sel.isCollapsed || !node || node.nodeType !== Node.TEXT_NODE || !ed.current?.contains(node) || node.parentElement?.closest('a, [data-sig], [data-quote]')) {
      setMention(null)
      return
    }
    const text = node as Text
    const m = /(?:^|[\s(])@([\p{L}\p{N}._'-]{0,40})$/u.exec(text.data.slice(0, sel.anchorOffset))
    if (!m) {
      setMention(null)
      return
    }
    const at = sel.anchorOffset - (m[1] ?? '').length - 1
    const r = document.createRange()
    r.setStart(text, at)
    r.setEnd(text, at + 1)
    const box = r.getBoundingClientRect()
    const q = m[1] ?? ''
    if (mention?.q !== q) setMentionActive(0)
    setMention({ q, x: box.left, y: box.bottom, node: text, at })
  }
  const pickMention = (c: Contact) => {
    const sel = document.getSelection()
    if (!mention || !sel || !mention.node.isConnected) return setMention(null)
    const end = sel.anchorNode === mention.node ? sel.anchorOffset : Math.min(mention.node.length, mention.at + 1 + mention.q.length)
    const r = document.createRange()
    r.setStart(mention.node, mention.at)
    r.setEnd(mention.node, end)
    sel.removeAllRanges()
    sel.addRange(r)
    const href = safeUrl(c.email)
    if (!href) return setMention(null)
    // No underline (Minhaj 2026-11-26): a mention reads as a coloured name, here and for the person who receives it.
    document.execCommand('insertHTML', false, `<a href="${escapeHtml(href)}" style="text-decoration: none">${escapeHtml(c.name)}</a>&nbsp;`)
    setMention(null)
    const all = [d.to, d.cc, d.bcc].flatMap((v) => v.split(/[;,\n]/)).map((t) => bareAddress(t.trim()).toLowerCase())
    if (!all.includes(c.email.toLowerCase())) {
      const token = /[,;<>"]/.test(c.name) || !c.name ? c.email : `${c.name} <${c.email}>`
      setD((p) => ({ ...p, to: [...p.to.split(/[;,\n]/).map((t) => t.trim()).filter(Boolean), token].join(', ') + ', ' }))
    }
    sync()
  }

  const exec = (cmd: string, value?: string) => {
    const el = ed.current
    if (!el) return
    el.focus()
    document.execCommand(cmd, false, value)
    sync()
  }

  // Replies and forwards: put the caret at the top of the message.
  useEffect(() => {
    if (!init.to || !ed.current) return
    ed.current.focus()
    const r = document.createRange()
    r.setStart(ed.current, 0)
    r.collapse(true)
    const s = document.getSelection()
    s?.removeAllRanges()
    s?.addRange(r)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Restore an unsent draft once, only for blank new mail. Always sanitised.
  useEffect(() => {
    if (init.to || init.subject || init.attachments.length > 0 || init.body) return
    const raw = platform.storage.get(DRAFT_KEY)
    if (!raw) return
    try {
      const parsed = JSON.parse(raw) as ComposeInit
      const body = sanitizeHtml(parsed.body ?? '', { rich: true })
      if (ed.current) ed.current.innerHTML = body
      setD({ ...parsed, to: asChips(parsed.to), cc: asChips(parsed.cc), bcc: asChips(parsed.bcc), body })
      setShowCc(Boolean(parsed.cc?.trim()))
      setShowBcc(Boolean(parsed.bcc?.trim()))
      onToast('Unsent draft restored')
    } catch {
      platform.storage.remove(DRAFT_KEY)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Autosave 1.2 s after the last edit. Closing earlier still keeps the draft (see unmount below).
  useEffect(() => {
    drawn.current = d.body
    latest.current = typing.current && elNow.current ? { ...d, body: elNow.current.innerHTML } : d
    if (first.current) {
      first.current = false
      return
    }
    touched.current = true
    setSaved('saving')
    const t = window.setTimeout(() => setSaved(keepLocally(d)), 1200)
    return () => window.clearTimeout(t)
  }, [d])

  // Closing the window keeps what was typed, even inside the 1.2 s autosave delay. When another message opens over this one
  // (Reply, a draft), what was typed here is also kept as a draft: it used to stay only in this computer's single slot, which
  // the next message overwrote (audit 2026-11-23).
  const displacedRef = useRef(onDisplaced)
  useEffect(() => {
    displacedRef.current = onDisplaced
  })
  useEffect(
    () => () => {
      if (touched.current && !finished.current) {
        const x = fresh()
        if (typing.current) window.clearTimeout(typing.current.timer)
        typing.current = null
        keepLocally(x)
        const text = x.body.replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').trim()
        if (x.to.trim() || x.subject.trim() || text || x.attachments.length > 0) displacedRef.current?.(x)
      }
    },
    [],
  )
  // A message opened again after a failed send is kept on this computer at once.
  useEffect(() => {
    if (init.unsent) keepLocally(init)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  /** Insert a template at the caret. An empty message is replaced by the template (signature kept). */
  const insertTemplate = (t: Template) => {
    const acc = accounts.find((a) => a.id === d.accountId)
    const filled = applyTemplate(t, {
      sender: signatureText(acc?.signature ?? '').split('\n')[0] ?? '',
      subject: d.subject.replace(/^(re|fwd?):\s*/i, ''),
    })
    const html = textToHtml(filled.body.replace(/\n*Best regards,\n[^\n]*$/, '\n\nBest regards,'))
    const el = ed.current
    if (el) {
      if (bodyText(el.innerHTML) === '') {
        const sig = el.querySelector('[data-sig]')?.outerHTML ?? ''
        el.innerHTML = `<div>${html}</div>${sig}`
      } else {
        el.focus()
        const sel = document.getSelection()
        const anchorEl = sel?.anchorNode ? (sel.anchorNode.nodeType === Node.TEXT_NODE ? sel.anchorNode.parentElement : (sel.anchorNode as Element)) : null
        if (!sel || !sel.anchorNode || !el.contains(sel.anchorNode) || anchorEl?.closest('[data-sig]')) {
          // No caret in the editor: insert at the end of the writing area (before signature and quote).
          const writing = Array.from(el.children).filter((c) => !c.matches('[data-sig], [data-quote]'))
          const r = document.createRange()
          r.selectNodeContents(writing[writing.length - 1] ?? el)
          r.collapse(false)
          sel?.removeAllRanges()
          sel?.addRange(r)
        }
        // Start on a fresh line when the caret is in the middle of text.
        const anchor = document.getSelection()?.anchorNode
        const host = anchor ? (anchor.nodeType === Node.TEXT_NODE ? anchor.parentElement : (anchor as Element)) : null
        const block = host?.closest('div, li, p')
        const list = host?.closest('ul, ol')
        if (list && block?.tagName === 'LI') {
          // Inside a list: continue after the list, not inside an item.
          const r = document.createRange()
          r.setStartAfter(list)
          r.collapse(true)
          const s2 = document.getSelection()
          s2?.removeAllRanges()
          s2?.addRange(r)
        } else if (block && block !== el && (block.textContent ?? '').trim()) document.execCommand('insertParagraph')
        document.execCommand('insertHTML', false, `<div>${html}</div>`)
      }
      sync()
    }
    setD((prev) => ({ ...prev, subject: prev.subject || filled.subject }))
    onToast(`Template inserted: ${t.name}. Fill the [bracketed] fields.`)
  }

  useEffect(() => {
    if (!pendingTemplate) return
    insertTemplate(pendingTemplate)
    onTemplateUsed()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingTemplate])

  /** Put the chosen signature in the message (replacing the one there, or adding it before the quoted original). '' removes it. */
  const applySignature = (sigId: string) => {
    const el = ed.current
    if (!el) return
    const cur = el.querySelector('[data-sig]')
    const tmp = document.createElement('div')
    tmp.innerHTML = sigFor(accounts, d.accountId, sigId)
    const node = tmp.firstElementChild
    if (cur) {
      if (node) cur.replaceWith(node)
      else cur.remove()
    } else if (node) {
      const quote = el.querySelector('[data-quote]')
      if (quote) el.insertBefore(node, quote)
      else el.appendChild(node)
    }
    sync()
  }

  const changeAccount = (id: string) => {
    const el = ed.current
    const cur = el?.querySelector('[data-sig]')
    if (el && cur) {
      // Another mailbox has its own signatures: use its default for this kind of message.
      const tmp = document.createElement('div')
      tmp.innerHTML = sigFor(accounts, id, defaultSigId(accounts, id, isReplyLike(init)))
      if (tmp.firstElementChild) cur.replaceWith(tmp.firstElementChild)
      else cur.remove()
    }
    setD((p) => ({ ...p, accountId: id, body: el ? el.innerHTML : p.body }))
  }

  const openLink = () => {
    const sel = document.getSelection()
    savedRange.current = sel && sel.rangeCount > 0 && ed.current?.contains(sel.anchorNode) ? sel.getRangeAt(0).cloneRange() : null
    setLinkUrl('')
    setLinkOpen(true)
  }

  const applyLink = () => {
    const url = safeUrl(linkUrl)
    const el = ed.current
    if (!url || !el) {
      onToast('Enter a valid web or email address')
      return
    }
    el.focus()
    const sel = document.getSelection()
    if (sel && savedRange.current) {
      sel.removeAllRanges()
      sel.addRange(savedRange.current)
    }
    if (!sel || sel.isCollapsed) document.execCommand('insertHTML', false, `<a href="${escapeHtml(url)}">${escapeHtml(linkUrl.trim())}</a>`)
    else document.execCommand('createLink', false, url)
    sync()
    setLinkOpen(false)
  }

  /** Attached files: looked at before sending (see AttachmentPreview), saved, or copied. */
  const [preview, setPreview] = useState<number | null>(null)
  const saveAttachment = async (a: Attachment) => {
    try {
      await ensureBytes(a)
      platform.saveBlob(mockBlob(a), a.name)
    } catch {
      onToast('Could not open that file. Please try again.')
    }
  }
  const copyAttachment = async (a: Attachment) => {
    try {
      await ensureBytes(a)
    } catch {
      onToast('Could not open that file. Please try again.')
      return
    }
    const app = desktop()
    if (app?.copyFiles) {
      const n = await app.copyFiles([{ name: a.name, mime: a.mime, bytes: mockBytes(a) }]).catch(() => 0)
      onToast(n === 1 ? `Copied ${a.name}. Paste it with ${combo('V')} into a folder, an email or a chat.` : 'The copy did not work. Please try again.')
      return
    }
    const r = await platform.copyBlob(mockBlob(a))
    onToast(r === 'copied' ? `Copied ${a.name}` : 'This browser can only copy pictures. Use Download instead.')
  }

  const addFiles = (files: FileList | File[]) => {
    const added: Attachment[] = Array.from(files).map((f, i) => ({
      id: `n${Date.now()}-${i}`,
      name: f.name,
      size: f.size,
      mime: f.type || 'application/octet-stream',
      file: f,
    }))
    if (added.length === 0) return
    setD((prev) => ({ ...prev, attachments: [...prev.attachments, ...added] }))
  }
  /** Files dropped or pasted from Explorer / Finder: a folder among them cannot be attached and is left out. */
  const attachFiles = async (files: File[]) => {
    const { ok, folders } = await readableFiles(files)
    addFiles(ok)
    if (folders > 0) onToast(folders === 1 ? "Folders can't be attached." : `${folders} folders can't be attached.`)
  }

  // Dragging a person between To, Cc and Bcc: the hidden boxes show while the drag lasts, and stay only if someone landed in them.
  const opened = useRef({ cc: false, bcc: false })
  const recipDrag = (on: boolean) => {
    if (on) {
      opened.current = { cc: !showCc, bcc: !showBcc }
      setShowCc(true)
      setShowBcc(true)
      return
    }
    const was = opened.current
    opened.current = { cc: false, bcc: false }
    window.setTimeout(() => {
      if (was.cc && !latest.current.cc.trim()) setShowCc(false)
      if (was.bcc && !latest.current.bcc.trim()) setShowBcc(false)
    }, 0)
  }
  const canSend = d.to.trim().length > 0
  const sigNow = sigInBody(d.body, accounts, d.accountId)
  const mySigs = accounts.find((a) => a.id === d.accountId)?.signatures ?? []

  // Before a send: an empty subject, a forgotten attachment, a template blank not filled in. Asked once per send; never blocks.
  const [remind, setRemind] = useState<{ sendAt?: string; problems: SendProblem[] } | null>(null)
  const send = (sendAt?: string, checked = false) => {
    if (!canSend) {
      onToast('Add at least one recipient')
      return
    }
    const bad = [d.to, d.cc, d.bcc].flatMap((v) => v.split(/[;,\n]/)).map((t) => t.trim()).filter(Boolean).filter((t) => !EMAIL_RE.test(bareAddress(t)))
    if (bad.length > 0) {
      onToast(`Fix the highlighted address: ${bad[0]}`)
      return
    }
    const mail = { ...d, body: fresh().body }
    const problems = checked ? [] : sendProblems({ subject: d.subject, body: mail.body, files: d.attachments.length })
    if (problems.length > 0) {
      setRemind({ sendAt, problems })
      return
    }
    // Offline: it goes into the outbox and is sent when the connection returns (the copy kept while writing is removed by the
    // app once the outbox holds the message, never before).
    if (offline) onToast('You are offline. Sends when online.')
    finished.current = true
    onSend(mail, sendAt ? { sendAt } : undefined)
  }

  const phone = !useWide()
  // The mail list steps back while a mail is written, and comes forward again as the window leaves.
  useEffect(() => {
    if (!phone) return
    document.documentElement.classList.add('ph-writing')
    return () => document.documentElement.classList.remove('ph-writing')
  }, [phone])
  const [phoneMenu, setPhoneMenu] = useState<null | 'main' | 'templates' | 'signature'>(null)
  useBack(phone, () => close())
  // On the phone the page is as calm as Apple's own Mail (Minhaj, 2026-12-28): Cc, Bcc and From are one line until it is tapped, and the
  // formatting bar shows only when asked for under "…".
  const [phoneAll, setPhoneAll] = useState(false)
  const [phoneFormat, setPhoneFormat] = useState(false)
  const fromField = (
    <label className="field">
      <span>From</span>
      <select value={d.accountId} onChange={(e) => changeAccount(e.target.value)}>
        {accounts.map((a) => (
          <option key={a.id} value={a.id}>
            {phone ? a.email : `${a.name} <${a.email}>`}
          </option>
        ))}
      </select>
    </label>
  )
  useEffect(() => (phone && ed.current ? fitQuote(ed.current) : undefined), [phone, d.accountId, d.plainText])
  const measure = () => setRect(readerBox())
  /** Folded to its title at the foot of the window, to read other mail while writing. */
  const [small, setSmall] = useState(false)
  const minimise = () =>
    resizeComposer(() => {
      setExpanded(false)
      setRect(null)
      setSmall(true)
    })
  const toggleExpanded = () =>
    resizeComposer(() => {
      setSmall(false)
      if (expanded) {
        setExpanded(false)
        setRect(null)
      } else {
        measure()
        setExpanded(true)
      }
    })
  useEffect(() => {
    if (!expanded) return
    const onResize = () => measure()
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [expanded])

  const discard = () => {
    const x = fresh()
    finished.current = true
    clearSlot(d.key)
    // What was thrown away goes along, so it can be brought back (the button sits right beside the others).
    onClose(touched.current ? x : undefined, true)
  }

  /** Close: anything typed goes to the Drafts folder (reopen it from there). */
  const close = () => {
    const x = fresh()
    const holder = document.createElement('div')
    holder.innerHTML = x.body
    holder.querySelectorAll('[data-sig]').forEach((n) => n.remove())
    const has = x.to.trim() !== '' || x.cc.trim() !== '' || x.subject.trim() !== '' || (holder.textContent ?? '').trim() !== '' || x.attachments.length > 0
    if (touched.current && has) {
      finished.current = true
      keepLocally(x) // until the draft is safe in Gmail (the app empties it then)
      onClose(x)
    } else {
      if (!has) clearSlot(d.key)
      onClose()
    }
  }

  /** The text and formatting of a paste put into the mail. (Right-click is the system's own menu everywhere here: it has the spelling suggestions.) */
  const pasteContent = (pasted: string, html: string) => {
      const mine = matchCopiedEmail(pasted)
      // An email copied with "Copy email" keeps its header block. Anything else keeps its formatting (tables, colours,
      // bold, links, pictures), cleaned of anything unsafe; Ctrl+Shift+V still pastes plain text.
      // Text that arrives garbled ("youâ€™re" for "you’re") is repaired as it lands, and the person is told.
      let fixed = 0
      if (mine) document.execCommand('insertHTML', false, sanitizeHtml(mine, { rich: true }))
      else if (html.trim()) {
        const r = fixMojibakeHtml(dropDefaultInk(cleanPastedHtml(html)))
        fixed = r.fixed
        document.execCommand('insertHTML', false, r.html)
      } else if (tabTextToTable(pasted)) {
        document.execCommand('insertHTML', false, tabTextToTable(pasted)!)
      } else {
        const r = fixMojibake(pasted)
        fixed = r.fixed
        document.execCommand('insertText', false, r.text)
      }
      if (fixed > 0) onToast(`Fixed ${fixed} garbled character${fixed === 1 ? '' : 's'} (like â€™ → ’).`)
    sync()
  }

  return (
    <div
      className={`composer${d.plainText ? ' plain' : ''}${dragging ? ` drag drag-${dragging.zone}` : ''}${expanded && rect ? ' expanded' : ''}${small ? ' mini' : ''}${phoneFormat ? ' ph-format' : ''}`}
      style={expanded && rect ? { top: rect.top, left: rect.left, width: rect.width, height: rect.height, right: 'auto', bottom: 'auto' } : undefined}
      role="dialog"
      aria-label="New message"
      onDragOver={(e) => {
        if (!e.dataTransfer.types.includes('Files')) return
        e.preventDefault()
        const root = e.currentTarget.getBoundingClientRect()
        const text = ed.current?.getBoundingClientRect()
        const inText = !!text && e.clientY >= text.top && e.clientY <= text.bottom && e.clientX >= text.left && e.clientX <= text.right
        const box = inText && text
          ? { left: text.left, top: text.top, width: text.width, height: text.height }
          : { left: root.left, top: root.top, width: root.width, height: Math.max(60, (text ? text.top : root.bottom) - root.top) }
        const zone = inText ? 'text' : 'top'
        e.dataTransfer.dropEffect = 'copy'
        setDragging((p) => (p && p.zone === zone && p.box.top === box.top && p.box.height === box.height ? p : { zone, box }))
      }}
      onDragLeave={(e) => {
        const to = e.relatedTarget as Node | null
        if (!to || !e.currentTarget.contains(to)) setDragging(null)
      }}
      onDrop={(e) => {
        e.preventDefault()
        const zone = dragging?.zone
        setDragging(null)
        const files = Array.from(e.dataTransfer.files)
        if (files.length === 0) return
        const el = ed.current
        if (zone !== 'text' || !el) {
          void attachFiles(files)
          return
        }
        const pics = files.filter(isInlinePicture)
        const rest = files.filter((f) => !isInlinePicture(f))
        if (pics.length > 0) {
          // Put the cursor where the pictures were dropped, then insert them there.
          const doc = document as Document & { caretPositionFromPoint?: (x: number, y: number) => { offsetNode: Node; offset: number } | null }
          let r: Range | null = null
          const pos = doc.caretPositionFromPoint?.(e.clientX, e.clientY)
          if (pos) {
            r = document.createRange()
            r.setStart(pos.offsetNode, pos.offset)
          } else r = document.caretRangeFromPoint?.(e.clientX, e.clientY) ?? null
          el.focus()
          if (r && el.contains(r.startContainer) && !(r.startContainer instanceof Element ? r.startContainer : r.startContainer.parentElement)?.closest('[data-sig], [data-quote]')) {
            r.collapse(true)
            const sel = document.getSelection()
            sel?.removeAllRanges()
            sel?.addRange(r)
          }
          void insertPictures(pics)
        }
        if (rest.length > 0) void attachFiles(rest)
      }}
      onPaste={(e) => {
        // Files copied in Explorer / Finder (or a screenshot) and pasted anywhere in the compose window: attachments, as in
        // Outlook. Text pastes go on to the field they were pasted in.
        const files = filesFromPaste(e.clipboardData)
        if (!files) return
        e.preventDefault()
        void attachFiles(files)
      }}
      onKeyDown={(e) => {
        // Keys from a window shown on top of the composer (the attachment preview, a dialog) reach here too, through React:
        // they belong to that window. Esc in the preview closed the whole mail being written (2026-11-19).
        if (!e.currentTarget.contains(e.target as Node)) return
        const mod = e.ctrlKey || e.metaKey
        if ((mod && e.key === 'Enter') || (e.altKey && !mod && e.key.toLowerCase() === 's')) {
          e.preventDefault()
          send()
        } else if (mod && !e.altKey && !e.shiftKey && e.key.toLowerCase() === 's') {
          e.preventDefault()
          sync()
          const r = keepLocally(latest.current)
          setSaved(r)
          onToast(r === 'saved' ? 'Draft saved' : r === 'nopics' ? 'Draft saved without pictures. Storage full.' : 'Draft not saved. Storage full.')
        } else if (mod && !e.altKey && !e.shiftKey && (e.key.toLowerCase() === 'f' || e.key.toLowerCase() === 'h')) {
          // Find (Ctrl+F) and Find and replace (Ctrl+H) inside the message, as in Outlook.
          e.preventDefault()
          e.stopPropagation()
          const replace = e.key.toLowerCase() === 'h'
          setFind((p) => ({ replace: replace || !!p?.replace, n: (p?.n ?? 0) + 1 }))
        } else if (mod && e.shiftKey && e.key.toLowerCase() === 'l') {
          e.preventDefault()
          exec('insertUnorderedList')
        } else if (e.key === 'Escape') close()
      }}
    >
      {phone && <Arc />}
      {phone && (
        <header className="ph-top ph-writetop">
          <button type="button" className="ph-ic" onClick={close} aria-label="Close and keep draft">
            <Icon name="close" size={24} />
          </button>
          <span className="grow" />
          <button type="button" className="ph-ic" aria-label="Attach files" onClick={() => fileInput.current?.click()}>
            <Icon name="clip" size={20} />
          </button>
          <button type="button" className="ph-ic" aria-label="More options" aria-haspopup="menu" onClick={() => setPhoneMenu('main')}>
            <Icon name="more" size={24} />
          </button>
          <button type="button" className="ph-send" aria-label="Send" disabled={!canSend} onClick={() => send()}>
            <Icon name="arrowUp" size={24} />
          </button>
        </header>
      )}
      <div className="composer-head">
        {!phone && <DeskArc />}
        {small ? (
          <button type="button" className="mini-title grow ellipsis" onClick={() => resizeComposer(() => setSmall(false))} title="Open the message again">
            {d.subject || 'New message'}
          </button>
        ) : (
          <strong className="grow ellipsis">{d.subject || 'New message'}</strong>
        )}
        <span className={saved === 'failed' || saved === 'nopics' ? 'save-warn' : 'muted'}>
          {saved === 'saving' ? (
            <>
              Saving… <span className="save-spin" aria-hidden="true" />
            </>
          ) : saved === 'saved' ? 'Draft saved' : saved === 'nopics' ? 'Saved without pictures' : saved === 'failed' ? 'Not saved. Storage full.' : ''}
        </span>
        <span className="cz-zoom only-desktop" role="group" aria-label="Zoom">
          <button type="button" className="icon-btn" aria-label="Zoom out" title="Smaller text (this mail)" disabled={zoom <= 50} onClick={() => setZoom((z) => Math.max(50, z - 10))}>
            −
          </button>
          <button type="button" className="cz-pct" aria-label="Reset zoom" title="Text at 100%" onClick={() => setZoom(100)}>
            {zoom}%
          </button>
          <button type="button" className="icon-btn" aria-label="Zoom in" title="Larger text (this mail)" disabled={zoom >= 200} onClick={() => setZoom((z) => Math.min(200, z + 10))}>
            +
          </button>
        </span>
        {onPopOut && (
          <button type="button" className="icon-btn only-desktop" onClick={() => onPopOut({ ...latest.current, body: ed.current?.innerHTML ?? latest.current.body })} aria-label="Open in new window" title="Open in new window">
            <Icon name="popout" />
          </button>
        )}
        {!small && (
          <button type="button" className="icon-btn only-desktop" onClick={minimise} aria-label="Minimise" title="Minimise (read other mail while you write)">
            <Icon name="hrule" />
          </button>
        )}
        <button type="button" className="icon-btn only-desktop" onClick={toggleExpanded} aria-label={expanded ? 'Restore size' : 'Expand to reading pane size'}>
          <Icon name={expanded ? 'collapse' : 'expand'} />
        </button>
        <button type="button" className="icon-btn" onClick={close} aria-label="Close and keep draft" title="Close (the draft is kept)">
          <Icon name="close" />
        </button>
      </div>
      <div className="composer-bar" role="toolbar" aria-label="Message actions">
        <button type="button" className="primary" onClick={() => send()} disabled={!canSend}>
          <Icon name="send" size={16} /> Send
        </button>
        <span className="cbar-div" aria-hidden="true" />
        {!noSchedule && (
          <button type="button" title="Send later" onClick={() => (canSend ? setLater(true) : onToast('Add at least one recipient'))} aria-haspopup="dialog">
            <Icon name="clock" size={16} tone="orange" /> <span className="cbar-word">Send later</span>
          </button>
        )}
        {!noSchedule && <span className="cbar-div" aria-hidden="true" />}
        <div className="ctb-extras">
          <button type="button" className="ctb-ghost" title="Attach files" onMouseDown={(e) => e.preventDefault()} onClick={() => fileInput.current?.click()}>
            <Icon name="clip" size={16} tone="blue" />
            <span className="cbar-word">Attach</span>
          </button>
          {mailsToAttach && mailAsFile && (
            <button
              type="button"
              className="ctb-ghost attach-more"
              aria-label="More ways to attach"
              aria-haspopup="menu"
              onMouseDown={(e) => e.preventDefault()}
              onClick={(e) => {
                const r = e.currentTarget.getBoundingClientRect()
                setAttachMenu({ x: r.left, y: r.bottom + 4 })
              }}
            >
              <span className="ctb-caret" />
            </button>
          )}
          <span className="cbar-div" aria-hidden="true" />
          <label className="ctb-ghost ctb-select-ghost tpl-pick" title="Insert a template">
            <Icon name="template" size={16} tone="blue" />
            <select
              aria-label="Insert template"
              value=""
              onChange={(e) => {
                const tpl = templates.find((x) => x.id === e.target.value)
                if (tpl) insertTemplate(tpl)
              }}
            >
              <option value="">Templates</option>
              {templates.map((tpl) => (
                <option key={tpl.id} value={tpl.id}>
                  {tpl.category} – {tpl.name}
                </option>
              ))}
            </select>
            <Icon name="chevron" size={12} />
          </label>
          {(mySigs.length > 0 || sigNow !== '') && <span className="cbar-div" aria-hidden="true" />}
          {(mySigs.length > 0 || sigNow !== '') && (
            <label className={`ctb-ghost ctb-select-ghost sig-pick${sigNow ? ' on' : ''}`} title="Signature">
              <Icon name="signature" size={16} />
              <select aria-label="Signature" value={sigNow} onChange={(e) => applySignature(e.target.value)}>
                <option value="">No signature</option>
                {sigNow === '*' && <option value="*" disabled>Current signature</option>}
                {mySigs.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name || 'Untitled'}
                  </option>
                ))}
              </select>
              <Icon name="chevron" size={12} />
            </label>
          )}
        </div>
        <span className="cbar-div" aria-hidden="true" />
        <label className={`ctb-ghost ctb-select-ghost imp-pick${d.importance ? ` ${d.importance}` : ''}`} title="Importance">
          <Icon name="importance" size={15} tone={d.importance === 'high' ? 'red' : d.importance === 'low' ? 'blue' : undefined} />
          <select
            aria-label="Importance"
            value={d.importance ?? ''}
            onChange={(e) => setD((p) => ({ ...p, importance: e.target.value === 'high' || e.target.value === 'low' ? e.target.value : undefined }))}
          >
            <option value="">Normal importance</option>
            <option value="high">High importance</option>
            <option value="low">Low importance</option>
          </select>
        </label>
        <span className="cbar-div" aria-hidden="true" />
        <button
          type="button"
          className={`ctb-ghost${d.readReceipt || d.followUpDays || d.replyTo ? ' opt-on' : ''}`}
          aria-haspopup="menu"
          title="Options"
          onMouseDown={(e) => e.preventDefault()}
          onClick={(e) => {
            const r = e.currentTarget.getBoundingClientRect()
            setOptMenu({ x: r.left, y: r.bottom + 4 })
          }}
        >
          <Icon name="settings" size={15} tone="gray" />
          <span className="cbar-word">Options</span>
        </button>
        <span className="grow" />
        <span className="cbar-div" aria-hidden="true" />
        <button type="button" className="cbar-trash" onClick={discard} aria-label="Discard draft" title="Discard draft">
          <Icon name="trash" size={20} tone="red" /> <span className="cbar-word">Discard</span>
        </button>
      </div>
      <div className="composer-body">
        {phone && (
          <div className="ph-writehead">
            <h2>{init.reply || /^(re|fwd?):/i.test(d.subject) ? (/^fwd?:/i.test(d.subject) ? 'Forward' : 'Reply') : 'New mail'}</h2>
            <small key={saved} className={saved === 'failed' || saved === 'nopics' ? 'save-warn' : undefined}>
              {saved === 'saving' ? 'Saving…' : saved === 'saved' ? 'Draft saved' : saved === 'nopics' ? 'Saved without pictures' : saved === 'failed' ? 'Not saved. Storage full.' : ''}
            </small>
          </div>
        )}
        {!phone && fromField}
        <RecipientField
          label="To"
          value={d.to}
          onDragging={recipDrag} onChange={(v) => setD((p) => ({ ...p, to: v }))}
          autoFocus={!d.to}
          rightSlot={
            !phone && (!showCc || !showBcc) ? (
              <span className="field-links">
                {!showCc && (
                  <button type="button" className="link" onClick={() => setShowCc(true)}>
                    Cc
                  </button>
                )}
                {!showBcc && (
                  <button type="button" className="link" onClick={() => setShowBcc(true)}>
                    Bcc
                  </button>
                )}
              </span>
            ) : undefined
          }
        />
        {showCc && <RecipientField label="Cc" value={d.cc} onDragging={recipDrag} onChange={(v) => setD((p) => ({ ...p, cc: v }))} autoFocus={!d.cc && !opened.current.cc} />}
        {showBcc && <RecipientField label="Bcc" value={d.bcc} onDragging={recipDrag} onChange={(v) => setD((p) => ({ ...p, bcc: v }))} autoFocus={!phone && !d.bcc && !opened.current.bcc} />}
        {phone && (phoneAll ? fromField : (
          <button type="button" className="field ph-ccfrom" aria-label="Show Cc, Bcc and From" onClick={() => { setShowCc(true); setShowBcc(true); setPhoneAll(true) }}>
            <span>{[!showCc && 'Cc', !showBcc && 'Bcc'].filter(Boolean).join('/')}{(!showCc || !showBcc) && ', '}From</span>
            <span className="grow ellipsis">{accounts.find((a) => a.id === d.accountId)?.email}</span>
          </button>
        ))}
        {showReplyTo && <RecipientField label="Reply to" value={d.replyTo ?? ''} onChange={(v) => setD((p) => ({ ...p, replyTo: v }))} autoFocus={!d.replyTo} />}
        {(tips.length > 0 || d.readReceipt || d.followUpDays) && (
          <div className="mailtips" role="status">
            {tips.map((t) => (
              <span key={t} className="mailtip warn">{t}</span>
            ))}
            {d.readReceipt && <span className="mailtip">Read receipt requested.</span>}
            {d.followUpDays && <span className="mailtip">Reminder if no reply in {d.followUpDays === 7 ? 'a week' : `${d.followUpDays} day${d.followUpDays === 1 ? '' : 's'}`}.</span>}
          </div>
        )}
        {a11y && (
          <div className={`a11y-box${a11y.length ? '' : ' ok'}`} role="status">
            <strong>{a11y.length ? 'Accessibility' : 'No accessibility problems found.'}</strong>
            {a11y.map((t) => (
              <span key={t}>{t}</span>
            ))}
            <button type="button" className="link" onClick={() => setA11y(null)}>
              Close
            </button>
          </div>
        )}
        <label className="field">
          <span>Subject</span>
          <input value={d.subject} spellCheck autoCapitalize="sentences" onChange={(e) => setD({ ...d, subject: e.target.value })} />
        </label>
        {d.attachments.length > 0 && (
          <div className="chips composer-chips">
            {d.attachments.map((a, i) => (
              <span key={a.id} className={`chip compose-att${leaving.includes(a.id) ? ' chip-out' : ''}`}>
                {/* Click to see inside before sending (PDF, pictures, text and CSV); Download and Copy are there too. */}
                <button type="button" className="chip-open" onClick={() => setPreview(i)} title={`Preview ${a.name}`} aria-label={`Preview ${a.name}`}>
                  <FileIcon name={a.name} mime={a.mime} size={22} />
                  <span className="chip-name">{a.name}</span>
                  <span className="chip-size">{formatSize(a.size)}</span>
                </button>
                <button type="button" className="chip-x" aria-label={`Remove ${a.name}`} onClick={() => removeAttachment(a.id)}>
                  ×
                </button>
              </span>
            ))}
          </div>
        )}

        <div className="format-bar" role="toolbar" aria-label="Formatting">
          <ComposeToolbar editor={ed} onChange={sync} onLink={openLink} onPictures={(fs) => void insertPictures(fs)} onFind={() => setFind((p) => ({ replace: true, n: (p?.n ?? 0) + 1 }))} onScreenshot={canScreenshot ? () => void takeScreenshot() : undefined} />
          <input
            ref={fileInput}
            type="file"
            multiple
            hidden
            aria-label="Attach files"
            onChange={(e) => {
              if (e.target.files?.length) addFiles(e.target.files)
              // From "Forgot the attachment?": the message has not gone; say so (it used to look sent, then sat in Drafts).
              if (fromRemind.current) onToast(e.target.files?.length ? 'Files attached. Press Send.' : 'Not sent.')
              fromRemind.current = false
              e.target.value = ''
            }}
          />
        </div>
        <TableTools editor={ed} onChange={sync} />
        <ImageTools editor={ed} onChange={sync} />
        {find && <FindReplace key="find" editor={ed} onChange={sync} replaceOpen={find.replace} onClose={() => setFind(null)} />}
        {linkOpen && (
          <div className="link-row">
            <input
              value={linkUrl}
              onChange={(e) => setLinkUrl(e.target.value)}
              placeholder="Web or email address"
              aria-label="Link address"
              autoFocus
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault()
                  applyLink()
                } else if (e.key === 'Escape') {
                  e.stopPropagation()
                  setLinkOpen(false)
                }
              }}
            />
            <button type="button" className="btn primary" onClick={applyLink}>
              Add link
            </button>
            <button type="button" className="btn" onClick={() => setLinkOpen(false)}>
              Cancel
            </button>
          </div>
        )}

        <div
          ref={(el) => {
            ed.current = el
            if (el) elNow.current = el
          }}
          className="editor"
          // Written in the font it is sent in (Settings → General → Default font); Arabic letters in ours.
          style={{ fontFamily: shownFont(fontStack(font.family)), fontSize: `${font.size}pt`, zoom: zoom === 100 ? undefined : zoom / 100 }}
          contentEditable
          suppressContentEditableWarning
          role="textbox"
          aria-multiline="true"
          aria-label="Message body"
          spellCheck
          autoCorrect="on"
          autoCapitalize="sentences"
          onInput={(e) => {
            const t = (e.nativeEvent as InputEvent).inputType
            // A finished word (space, Enter, punctuation) gets the usual small fixes: teh → the, i → I, capital after a full stop.
            if (t === 'insertText') autoCorrectAtCaret()
            if (t?.startsWith('insertText') || t === 'insertCompositionText' || t?.startsWith('delete') || t === 'insertParagraph') typed()
            else sync()
            checkMention()
          }}
          onKeyUp={(e) => {
            if (['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) checkMention()
          }}
          onClick={checkMention}
          onBlur={() => setMention(null)}
          onMouseDown={(e) => {
            // Clicking blank space below the text: put the caret in the writing area, never in the signature or quote.
            const el = ed.current
            const hit = e.target as Element
            if (el && (hit === e.currentTarget || hit.closest('[data-sig]')) && el.firstElementChild) {
              e.preventDefault()
              el.focus()
              const r = document.createRange()
              const writing = Array.from(el.children).filter((c) => !c.matches('[data-sig], [data-quote]'))
              r.selectNodeContents(writing[0] ?? el.firstElementChild)
              r.collapse(false)
              const sel = document.getSelection()
              sel?.removeAllRanges()
              sel?.addRange(r)
            }
          }}
          onPaste={(e) => {
            const files = filesFromPaste(e.clipboardData)
            if (files) {
              // A screenshot or a picture copied from a page goes into the text, as in Outlook; files copied in Explorer or
              // Finder are attached by the compose window (above).
              // Pictures (a screenshot, or picture files copied in Finder / Explorer) go into the text where the cursor is,
              // as in Outlook; any other file is attached.
              e.preventDefault()
              e.stopPropagation()
              const pics = files.filter(isInlinePicture)
              const rest = files.filter((f) => !isInlinePicture(f))
              if (pics.length > 0) void insertPictures(pics)
              if (rest.length > 0) void attachFiles(rest)
              return
            }
            e.preventDefault()
            pasteContent(e.clipboardData.getData('text/plain'), e.clipboardData.getData('text/html'))
          }}
          onKeyDown={(e) => {
            if (mention && mentionList.length > 0 && ['ArrowDown', 'ArrowUp', 'Enter', 'Tab', 'Escape'].includes(e.key)) {
              e.preventDefault()
              e.stopPropagation()
              const n = mentionList.length
              if (e.key === 'ArrowDown') setMentionActive((i) => (i + 1) % n)
              else if (e.key === 'ArrowUp') setMentionActive((i) => (i - 1 + n) % n)
              else if (e.key === 'Escape') setMention(null)
              else pickMention(mentionList[Math.min(mentionActive, n - 1)]!)
              return
            }
            if (ed.current && tableKey(ed.current, e)) {
              sync()
              return
            }
            if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
              e.preventDefault()
              openLink()
            }
          }}
          dangerouslySetInnerHTML={{ __html: initialHtml }}
        />
        <SmoothCaret editor={ed} />
        {mention &&
          mentionList.length > 0 &&
          createPortal(
            <div
              className="ctx att-ctx mention-menu"
              role="listbox"
              aria-label="Mention someone"
              style={{ left: Math.max(8, Math.min(mention.x, window.innerWidth - 300)), ...(mention.y + 260 > window.innerHeight ? { bottom: window.innerHeight - mention.y + 24 } : { top: mention.y + 4 }) }}
            >
              {mentionList.map((c, i) => (
                <button
                  key={c.email}
                  type="button"
                  role="option"
                  aria-selected={i === Math.min(mentionActive, mentionList.length - 1)}
                  className={i === Math.min(mentionActive, mentionList.length - 1) ? 'on' : undefined}
                  onMouseDown={(e) => e.preventDefault() /* keep the caret in the mail */}
                  onMouseEnter={() => setMentionActive(i)}
                  onClick={() => pickMention(c)}
                >
                  <span className="mention-avatar" aria-hidden="true">
                    {(c.name.trim()[0] ?? '?').toUpperCase()}
                  </span>
                  <span className="mention-text">
                    <strong>{c.name}</strong>
                    <small>{c.email}</small>
                  </span>
                </button>
              ))}
            </div>,
            document.body,
          )}
        {dragging &&
          createPortal(
            <div className={`drop-hint drop-${dragging.zone}`} style={{ left: dragging.box.left, top: dragging.box.top, width: dragging.box.width, height: dragging.box.height }}>
              {dragging.zone === 'top' ? 'Drop files to attach' : 'Drop pictures into the message'}
            </div>,
            document.body,
          )}
        {remind &&
          createPortal(
            <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && setRemind(null)}>
              <div
                className="modal small"
                role="alertdialog"
                aria-modal="true"
                aria-labelledby="att-remind-title"
                onKeyDown={(e) => {
                  if (e.key === 'Escape') {
                    e.stopPropagation()
                    setRemind(null)
                  }
                }}
              >
                <div className="modal-head">
                  <h2 id="att-remind-title">{remind.problems.length === 1 && remind.problems[0]?.kind === 'attachment' ? 'Forgot the attachment?' : 'Send this mail?'}</h2>
                </div>
                <div className="modal-body">
                  {remind.problems.map((p) => (
                    <p key={p.kind}>{p.text}</p>
                  ))}
                  <div className="modal-actions">
                    <button
                      type="button"
                      className="btn"
                      onClick={() => {
                        const r = remind
                        setRemind(null)
                        send(r.sendAt, true)
                      }}
                    >
                      Send anyway
                    </button>
                    {remind.problems.some((p) => p.kind === 'attachment') ? (
                    <button
                      type="button"
                      className="btn primary"
                      autoFocus
                      onClick={() => {
                        setRemind(null)
                        fromRemind.current = true
                        fileInput.current?.click()
                      }}
                    >
                      <Icon name="clip" size={16} /> Attach files
                    </button>
                    ) : (
                      <button type="button" className="btn primary" autoFocus onClick={() => setRemind(null)}>
                        Go back
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>,
            document.body,
          )}
        {preview !== null && d.attachments.length > 0 && (
          <AttachmentPreview
            files={d.attachments}
            index={Math.min(preview, d.attachments.length - 1)}
            onIndex={(i) => setPreview(Math.max(0, Math.min(d.attachments.length - 1, i)))}
            onClose={() => setPreview(null)}
            onDownload={(a) => void saveAttachment(a)}
            onCopy={(a) => void copyAttachment(a)}
          />
        )}
      </div>
      {later && (
        <WhenDialog
          mode="send"
          onClose={() => setLater(false)}
          onPick={(iso) => {
            setLater(false)
            if (iso) send(iso)
          }}
        />
      )}
      {phoneMenu && (
        <ContextMenu
          key={phoneMenu}
          x={0}
          y={0}
          onClose={() => setPhoneMenu((v) => (v === phoneMenu ? null : v))}
          entries={
            phoneMenu === 'templates'
              ? [{ type: 'head', label: 'Templates' }, ...templates.map((tpl): MenuEntry => ({ type: 'item', label: `${tpl.category} – ${tpl.name}`, icon: 'template', onSelect: () => insertTemplate(tpl) }))]
              : phoneMenu === 'signature'
                ? [{ type: 'head', label: 'Signature' }, { type: 'item', label: 'No signature', icon: sigNow === '' ? 'check' : undefined, onSelect: () => applySignature('') }, ...mySigs.map((g): MenuEntry => ({ type: 'item', label: g.name || 'Untitled', icon: sigNow === g.id ? 'check' : undefined, onSelect: () => applySignature(g.id) }))]
                : [
                    ...(noSchedule ? [] : [{ type: 'item', label: 'Send later…', icon: 'clock', onSelect: () => (canSend ? setLater(true) : onToast('Add at least one recipient')) } as MenuEntry]),
                    ...(mailsToAttach && mailAsFile ? [{ type: 'item', label: 'Attach an email…', icon: 'inbox', onSelect: () => setPickMail('') } as MenuEntry] : []),
                    ...(templates.length > 0 ? [{ type: 'item', label: 'Use a template…', icon: 'template', onSelect: () => window.setTimeout(() => setPhoneMenu('templates'), 0) } as MenuEntry] : []),
                    ...(mySigs.length > 0 ? [{ type: 'item', label: 'Signature…', icon: 'signature', onSelect: () => window.setTimeout(() => setPhoneMenu('signature'), 0) } as MenuEntry] : []),
                    ...(d.plainText ? [] : [{ type: 'item', label: 'Text format', icon: phoneFormat ? 'check' : 'textColor', onSelect: () => setPhoneFormat((v) => !v) } as MenuEntry]),
                    { type: 'sep' },
                    { type: 'item', label: 'High importance', icon: d.importance === 'high' ? 'check' : 'importance', onSelect: () => setD((p) => ({ ...p, importance: p.importance === 'high' ? undefined : 'high' })) },
                    { type: 'item', label: 'Request a read receipt', icon: d.readReceipt ? 'check' : 'eye', onSelect: () => setD((p) => ({ ...p, readReceipt: !p.readReceipt })) },
                    { type: 'item', label: 'More options…', icon: 'settings', onSelect: () => window.setTimeout(() => setOptMenu({ x: 0, y: 0 }), 0) },
                    { type: 'sep' },
                    { type: 'item', label: 'Discard draft', icon: 'trash', danger: true, onSelect: discard },
                  ]
          }
        />
      )}
      {optMenu &&
        createPortal(
          <ContextMenu
            x={optMenu.x}
            y={optMenu.y}
            entries={[
              { type: 'item', label: 'Request a read receipt', icon: d.readReceipt ? 'check' : undefined, onSelect: () => setD((p) => ({ ...p, readReceipt: !p.readReceipt })) },
              { type: 'item', label: showReplyTo ? 'Remove "Reply to"' : 'Replies go to…', icon: showReplyTo ? 'check' : undefined, onSelect: () => { if (showReplyTo) setD((p) => ({ ...p, replyTo: undefined })); setShowReplyTo((v) => !v) } },
              { type: 'sep' },
              { type: 'head', label: 'Remind me if no reply' },
              ...[1, 2, 3, 7].map((n): MenuEntry => ({ type: 'item', label: n === 7 ? 'In a week' : `In ${n} day${n === 1 ? '' : 's'}`, icon: d.followUpDays === n ? 'check' : undefined, onSelect: () => setD((p) => ({ ...p, followUpDays: p.followUpDays === n ? undefined : n })) })),
              { type: 'sep' },
              { type: 'item', label: 'Check accessibility', icon: 'access', onSelect: checkAccessibility },
              { type: 'sep' },
              { type: 'item', label: d.plainText ? 'Switch to formatted text' : 'Plain text (no formatting)', icon: d.plainText ? 'check' : undefined, onSelect: togglePlain },
              { type: 'item', label: 'Print', icon: 'print', onSelect: printDraft },
              { type: 'item', label: 'Save as file (.eml)', icon: 'download', onSelect: () => void saveAsFile() },
            ]}
            onClose={() => setOptMenu(null)}
          />,
          document.body,
        )}
      {attachMenu &&
        createPortal(
          <ContextMenu
            x={attachMenu.x}
            y={attachMenu.y}
            entries={[
              { type: 'item', label: 'Browse this computer', icon: 'clip', onSelect: () => fileInput.current?.click() },
              { type: 'item', label: 'Attach an email…', icon: 'inbox', onSelect: () => setPickMail('') },
            ]}
            onClose={() => setAttachMenu(null)}
          />,
          document.body,
        )}
      {pickMail !== null &&
        mailsToAttach &&
        mailAsFile &&
        createPortal(
          <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && setPickMail(null)}>
            <div className="modal pick-mail" role="dialog" aria-label="Attach an email" onKeyDown={(e) => e.key === 'Escape' && (e.stopPropagation(), setPickMail(null))}>
              <h3>Attach an email</h3>
              <input autoFocus value={pickMail} onChange={(e) => setPickMail(e.target.value)} placeholder="Search subject or sender" aria-label="Search mails" />
              <ul className="pick-mail-list">
                {mailsToAttach(pickMail).map((m) => (
                  <li key={m.id}>
                    <button
                      type="button"
                      onClick={async () => {
                        setPickMail(null)
                        const f = await mailAsFile(m)
                        if (f) addFiles([f])
                      }}
                    >
                      <strong className="ellipsis">{m.subject || '(no subject)'}</strong>
                      <span className="ellipsis muted">
                        {m.from.name || m.from.email} · {new Date(m.date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}
                      </span>
                    </button>
                  </li>
                ))}
                {mailsToAttach(pickMail).length === 0 && <li className="muted pick-mail-none">No mails found.</li>}
              </ul>
              <div className="modal-actions">
                <button type="button" onClick={() => setPickMail(null)}>
                  Cancel
                </button>
              </div>
            </div>
          </div>,
          document.body,
        )}
    </div>
  )
}
