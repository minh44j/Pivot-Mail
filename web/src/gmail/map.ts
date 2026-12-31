import type { Attachment, Message } from '../types'
import { decodeWords, extractBodies, folderOf, header, isUserLabel, parseAddresses } from './mime'
import type { GMessage, GPart } from './mime'
import { splitLabels } from '../filters'

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', zwnj: '', zwj: '', shy: '', ensp: ' ', emsp: ' ', thinsp: ' ', ndash: '–', mdash: '—', hellip: '…', rsquo: '’', lsquo: '‘', ldquo: '“', rdquo: '”', bull: '•', middot: '·', copy: '©', reg: '®', trade: '™', euro: '€', lrm: '', rlm: '' }

/** Gmail snippets arrive HTML-escaped. */
export function unescapeSnippet(s: string): string {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e: string) => {
    if (e[0] === '#') {
      const n = e[1]?.toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10)
      return Number.isFinite(n) && n > 0 && n < 0x110000 ? String.fromCodePoint(n) : m
    }
    return ENTITIES[e.toLowerCase()] ?? m
  })
}

/** Plain text from HTML without a DOM (used when a message has only an HTML part). */
function htmlToText(html: string): string {
  return unescapeSnippet(
    html
      .replace(/<(style|script|head)[\s\S]*?<\/\1>/gi, '')
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<\/(p|div|li|tr|h[1-6])>/gi, '\n')
      .replace(/<[^>]+>/g, ''),
  )
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

/** Reply-To, when it names someone other than the sender. Metadata-only messages do not carry it, so it is undefined until the whole message is loaded. */
function replyToOf(p: GMessage['payload'], senderEmail: string): Message['replyTo'] {
  const list = parseAddresses(header(p, 'reply-to')).filter((x) => x.email)
  return list.length > 0 && !(list.length === 1 && list[0]?.email === senderEmail) ? list : undefined
}

/**
 * One Gmail message (metadata or full format) as the app's Message.
 * `labelNames` maps Gmail label ids to names so custom labels can show as folders.
 */
export function toMessage(accountId: string, g: GMessage, labelNames: Record<string, string> = {}): Message | null {
  const folder = folderOf(g.labelIds)
  const p = g.payload
  const from = parseAddresses(header(p, 'from'))[0] ?? { name: 'Unknown sender', email: '' }
  const { labels, marks } = splitLabels((g.labelIds ?? []).filter(isUserLabel).map((id) => labelNames[id]).filter((n): n is string => Boolean(n)))
  const full = Boolean(p && (p.parts || p.body?.data))
  const bodies = full ? extractBodies(p) : null
  const attachments: Attachment[] = (bodies?.attachments ?? []).map((a, i) => ({
    id: `${g.id}-${i}`,
    name: a.name,
    size: a.size,
    mime: a.mime,
    source: { accountId, messageId: g.id, attachmentId: a.attachmentId },
  }))
  const plain = bodies ? bodies.text || (bodies.html ? htmlToText(bodies.html) : '') : unescapeSnippet(g.snippet ?? '')
  const ts = Number(g.internalDate)
  return {
    id: `${accountId}:${g.id}`,
    threadId: g.threadId,
    accountId,
    folder,
    labels,
    marks,
    from,
    to: parseAddresses(header(p, 'to')),
    replyTo: replyToOf(p, from.email),
    cc: parseAddresses(header(p, 'cc')),
    bcc: full || header(p, 'bcc') ? parseAddresses(header(p, 'bcc')) : undefined,
    subject: decodeWords(header(p, 'subject') ?? '').trim() || '(no subject)',
    body: plain,
    html: bodies?.html || undefined,
    inline: bodies && Object.keys(bodies.inline).length > 0 ? Object.fromEntries(Object.entries(bodies.inline).map(([cid, v]) => [cid, { mime: v.mime, data: v.data, source: v.attachmentId ? { accountId, messageId: g.id, attachmentId: v.attachmentId } : undefined }])) : undefined,
    date: new Date(Number.isFinite(ts) ? ts : Date.now()).toISOString(),
    unread: (g.labelIds ?? []).includes('UNREAD'),
    flagged: (g.labelIds ?? []).includes('STARRED'),
    senderHigh: senderHigh(p),
    attachments,
    loaded: full,
    rfcId: header(p, 'message-id'),
    rfcRefs: header(p, 'references'),
    unsubscribe: full ? unsubscribeOf(header(p, 'list-unsubscribe')) : undefined,
    reaction: bodies?.reaction,
    calendar: bodies?.calendar,
    rfcInReplyTo: header(p, 'in-reply-to'),
  }
}

/** List-Unsubscribe: "<https://…>, <mailto:…?subject=…>". Only https pages and plain addresses are kept. */
export function unsubscribeOf(v: string | undefined): Message['unsubscribe'] {
  if (!v) return undefined
  let url: string | undefined
  let mailto: string | undefined
  for (const [, raw] of v.matchAll(/<([^>]+)>/g)) {
    const x = (raw ?? '').trim()
    if (!url && /^https:\/\//i.test(x)) url = x
    else if (!mailto && /^mailto:/i.test(x)) mailto = x.slice(7)
  }
  return url || mailto ? { url, mailto } : undefined
}

/** The sender asked for high priority: "Importance: high", "X-Priority: 1 or 2", "X-MSMail-Priority: High" or "Priority: urgent". */
export function senderHigh(p: GPart | undefined): boolean {
  const v = (n: string): string => (header(p, n) ?? '').trim().toLowerCase()
  return v('importance') === 'high' || /^[12]\b/.test(v('x-priority')) || v('x-msmail-priority') === 'high' || v('priority') === 'urgent'
}

/** The parts of a message that come from its Gmail labels, recomputed after a label change. Null when it is now spam (never shown). */
export function applyLabelIds(m: Message, labelIds: string[], labelNames: Record<string, string>): Message | null {
  const folder = folderOf(labelIds)
  return {
    ...m,
    folder,
    ...splitLabels(labelIds.filter(isUserLabel).map((id) => labelNames[id]).filter((n): n is string => Boolean(n))),
    unread: labelIds.includes('UNREAD'),
    flagged: labelIds.includes('STARRED'),
  }
}
