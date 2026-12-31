import { isInside, movedPath } from '../folderTree'
import { fetchGmailAccess } from '../auth'
import { b64urlToBytes } from './mime'
import type { GMessage } from './mime'

const BASE = 'https://gmail.googleapis.com/gmail/v1/users/me'

/** Status used when the person's Pivot Mail sign-in has ended (the server said "session"). */
export const SESSION_ENDED = 440

export class GmailError extends Error {
  status: number
  /** Google's own reason word for the refusal (for example "rateLimitExceeded"), when it gave one */
  reason: string
  constructor(status: number, message: string, reason = '') {
    super(message)
    this.status = status
    this.reason = reason
  }
}

/** Google answers a refusal with a small JSON note; the reason word tells a busy-signal from a real "no". */
async function reasonOf(res: Response): Promise<string> {
  try {
    const j = (await res.clone().json()) as { error?: { errors?: { reason?: string }[]; status?: string; message?: string } }
    return j.error?.errors?.[0]?.reason ?? j.error?.status ?? ''
  } catch {
    return ''
  }
}

/** 403 reasons that only mean "too many requests right now": wait and try again, like a 429. */
const BUSY = new Set(['rateLimitExceeded', 'userRateLimitExceeded', 'RESOURCE_EXHAUSTED'])
/** 403 reasons that mean the saved permission is not enough (or was taken away): the person has to reconnect the mailbox. */
const NEEDS_RECONNECT = new Set(['insufficientPermissions', 'PERMISSION_DENIED', 'authError'])

/** One-hour keys from our server, reused until a minute before they expire. */
const keys = new Map<string, { token: string; expiresAt: number }>()
const inflight = new Map<string, Promise<string>>()

async function accessToken(accountId: string, force = false): Promise<string> {
  const k = keys.get(accountId)
  if (!force && k && k.expiresAt > Date.now() + 60_000) {
    // In its last 5 minutes the key is renewed in the background, so a send or an open never waits for our server (2-5 s).
    if (k.expiresAt < Date.now() + 5 * 60_000 && !inflight.has(accountId)) void accessToken(accountId, true).catch(() => undefined)
    return k.token
  }
  const pending = inflight.get(accountId)
  if (pending) return pending
  const p = (async () => {
    const r = await fetchGmailAccess(accountId)
    // 440: our own sign-in has ended (not Google's doing). 401: the mailbox permission was taken away. Anything else: try again later.
    if ('error' in r) throw new GmailError(r.error === 'reconnect' ? 401 : r.error === 'session' ? SESSION_ENDED : 503, r.error)
    keys.set(accountId, { token: r.accessToken, expiresAt: r.expiresAt })
    return r.accessToken
  })().finally(() => inflight.delete(accountId))
  inflight.set(accountId, p)
  return p
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))

type Params = [string, string][]

interface Req {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'
  params?: Params
  /** JSON body */
  body?: unknown
  /** A raw body (message upload) with its content type */
  raw?: { type: string; data: string | Blob }
  /** false for sends: never repeat a request that may already have been processed (only 401 and 429 are safe to repeat) */
  idempotent?: boolean
  /** full address instead of the usual API base (media upload) */
  url?: string
  /** Something a person is waiting for: ahead of the background sync (see spend). Changes (anything but GET) always are. */
  now?: boolean
}

/* ---------- staying under Gmail's speed limit ---------- */

/**
 * Gmail lets each mailbox spend about 250 "quota units" a second (a moving average over a few seconds); a message costs 5,
 * a send 100 (Google's published table). Above it Gmail answers "too many requests". Every request here first spends from
 * its mailbox's budget. The background sync gets 80 units a second with a burst of 400 (the newest 80 messages at once);
 * what a person is waiting for (send, search, open) may go up to 400 below zero on top. In any 5 seconds one copy of the app
 * therefore stays at or under 400 + 5×80 + 400 = 1,200 of Gmail's 1,250, and in normal use far below: room for a shared
 * mailbox open by several people and for a search or send in the middle of a sync (audit 2026-11-23: at 150/500 the sync
 * filled Gmail's allowance by itself, so the first search after opening was refused and waited ~3 s). When Gmail still
 * says "slow down", the whole mailbox pauses (not each request on its own, which made it worse).
 */
export const RATE_UNITS_PER_SECOND = 80
export const BURST_UNITS = 400
/** How far below zero an action may take the budget */
export const ACTION_DEBT = 400
const buckets = new Map<string, { tokens: number; at: number; pausedUntil: number }>()

function bucketOf(accountId: string) {
  let b = buckets.get(accountId)
  if (!b) {
    b = { tokens: BURST_UNITS, at: Date.now(), pausedUntil: 0 }
    buckets.set(accountId, b)
  }
  return b
}

/**
 * Waits until this mailbox may spend `units` (a request's cost), then spends them.
 *
 * `now` is for something a person just did (send, archive, open a mail): it goes at once and the budget may go below zero,
 * so the background sync waits to pay it back. Without it a send (100 units) could wait as long as the sync ran, because the
 * sync's small requests always took the refill first (2026-11-22, "sending takes too much time"). Gmail's own pause after
 * "too many requests" is still obeyed.
 */
export async function spend(accountId: string, units: number, now = false): Promise<void> {
  const need = Math.max(1, Math.min(units, BURST_UNITS))
  for (;;) {
    const b = bucketOf(accountId)
    const t = Date.now()
    b.tokens = Math.min(BURST_UNITS, b.tokens + ((t - b.at) / 1000) * RATE_UNITS_PER_SECOND)
    b.at = t
    if (t < b.pausedUntil) {
      await wait(b.pausedUntil - t)
      continue
    }
    // An action never pushes the debt past one burst: Gmail allows 250 a second, this budget runs at 150. When it would,
    // it waits only until it fits under that floor again (it used to wait for the budget to refill to +need: a search's
    // fifth batch after a folder sync waited 3.4 s instead of 0.07 s — audit 2026-11-23).
    if (now) {
      if (b.tokens - need >= -ACTION_DEBT) {
        b.tokens -= need
        return
      }
      await wait(Math.ceil(((need - ACTION_DEBT - b.tokens) / RATE_UNITS_PER_SECOND) * 1000))
      continue
    }
    if (b.tokens >= need) {
      b.tokens -= need
      return
    }
    await wait(Math.ceil(((need - b.tokens) / RATE_UNITS_PER_SECOND) * 1000))
  }
}

/** Gmail said "slow down": this mailbox sends nothing for `ms`, and starts again with an empty budget. */
export function slowDown(accountId: string, ms: number): void {
  const b = bucketOf(accountId)
  b.pausedUntil = Math.max(b.pausedUntil, Date.now() + ms)
  b.tokens = 0
  b.at = Date.now()
}

/** Tests only: forget every mailbox's budget. */
export function resetBudgets(): void {
  buckets.clear()
}

/** What a request costs in Gmail's quota units (Gmail API usage-limits table). */
export function costOf(method: string, path: string): number {
  const p = path.replace(/\?.*$/, '')
  if (/\/messages\/send$/.test(p) || /\/upload\//.test(p) || p === '') return 100
  if (/\/messages\/batchModify$/.test(p)) return 50
  if (/\/threads\/[^/]+(\/modify|\/trash|\/untrash)?$/.test(p)) return 10
  if (/\/drafts/.test(p)) return method === 'PUT' ? 15 : method === 'GET' ? 5 : 10
  if (/\/labels/.test(p)) return method === 'GET' ? 1 : 5
  if (/\/history$/.test(p)) return 2
  if (/\/profile$/.test(p)) return 1
  return 5 // messages.list, messages.get, attachments.get
}

/** A request with the mailbox's key. One refresh on 401, and polite retries when Gmail asks us to slow down (429) or is busy (5xx). */
async function greq<T>(accountId: string, path: string, o: Req = {}): Promise<T> {
  const url = new URL(o.url ?? `${BASE}${path}`)
  for (const [k, v] of o.params ?? []) url.searchParams.append(k, v)
  const idempotent = o.idempotent ?? (o.method ?? 'GET') === 'GET'
  let refreshed = false
  const units = costOf(o.method ?? 'GET', o.url ? new URL(o.url).pathname : path)
  for (let attempt = 0; ; attempt++) {
    await spend(accountId, units, o.now ?? (o.method ?? 'GET') !== 'GET')
    const token = await accessToken(accountId, false)
    const headers: Record<string, string> = { authorization: `Bearer ${token}` }
    if (o.body !== undefined) headers['content-type'] = 'application/json'
    if (o.raw) headers['content-type'] = o.raw.type
    const payload = o.raw ? o.raw.data : o.body !== undefined ? JSON.stringify(o.body) : undefined
    // A small change (delete, move, read) must still reach Gmail if the tab is closed a moment later.
    const keepalive = (o.method ?? 'GET') !== 'GET' && typeof payload === 'string' && payload.length < 60_000
    // Every request has a time limit (there was none: after a laptop slept, "Sending…" could stay for minutes). A read gets
    // 30 s; a change gets 60 s plus a second per 50 KB it carries, so a 30 MB message on a slow line still has ~12 minutes.
    const size = typeof payload === 'string' ? payload.length : payload instanceof Blob ? payload.size : 0
    const limit = (o.method ?? 'GET') === 'GET' ? 30_000 : 60_000 + Math.ceil(size / 50_000) * 1000
    const signal = typeof AbortSignal !== 'undefined' && 'timeout' in AbortSignal ? AbortSignal.timeout(limit) : undefined
    const res = await fetch(url, { method: o.method ?? 'GET', headers, body: payload, keepalive, signal })
    if (res.ok) {
      const text = await res.text()
      return (text ? JSON.parse(text) : {}) as T
    }
    if (res.status === 401 && !refreshed) {
      refreshed = true
      await accessToken(accountId, true)
      continue
    }
    const reason = res.status === 403 ? await reasonOf(res) : ''
    const busy = res.status === 429 || (res.status === 403 && BUSY.has(reason))
    const retryable = busy || (idempotent && res.status >= 500)
    if (retryable && attempt < 4) {
      const ra = Number(res.headers.get('retry-after'))
      if (busy) {
        // "Too many requests": the whole mailbox waits (1, 2, 4, 8 s), not just this request.
        slowDown(accountId, Number.isFinite(ra) && ra > 0 ? Math.min(ra, 30) * 1000 : 1000 * 2 ** attempt)
      } else {
        // A Gmail server hiccup: quick retries (0.5, 1, 2, 4 s); after about 7 s a change the person made is put back and
        // explained, instead of leaving them waiting.
        await wait(Number.isFinite(ra) && ra > 0 ? Math.min(ra, 30) * 1000 : 500 * 2 ** attempt)
      }
      continue
    }
    // The saved permission is not enough: handled like an ended permission (the app offers "Reconnect").
    if (res.status === 403 && NEEDS_RECONNECT.has(reason)) throw new GmailError(401, `Gmail request failed (403 ${reason})`, reason)
    throw new GmailError(res.status, `Gmail request failed (${res.status}${reason ? ` ${reason}` : ''})`, reason)
  }
}

const gget = <T>(accountId: string, path: string, params: Params = [], now = false): Promise<T> => greq<T>(accountId, path, { params, now })

export interface GLabel {
  id: string
  name: string
  type?: string
}

export const listLabels = async (accountId: string): Promise<GLabel[]> => (await gget<{ labels?: GLabel[] }>(accountId, '/labels')).labels ?? []

export interface IdPage {
  ids: { id: string; threadId: string }[]
  next?: string
}

export async function listMessageIds(accountId: string, o: { labelIds?: string[]; q?: string; pageToken?: string; max?: number; includeSpamTrash?: boolean; now?: boolean }): Promise<IdPage> {
  const params: [string, string][] = [['maxResults', String(o.max ?? 100)]]
  for (const l of o.labelIds ?? []) params.push(['labelIds', l])
  if (o.q) params.push(['q', o.q])
  if (o.pageToken) params.push(['pageToken', o.pageToken])
  if (o.includeSpamTrash) params.push(['includeSpamTrash', 'true'])
  const r = await gget<{ messages?: { id: string; threadId: string }[]; nextPageToken?: string }>(accountId, '/messages', params, o.now)
  return { ids: r.messages ?? [], next: r.nextPageToken }
}

const META: Params = [['format', 'metadata'], ...['From', 'To', 'Cc', 'Bcc', 'Subject', 'Date', 'Importance', 'X-Priority', 'X-MSMail-Priority', 'Priority', 'Message-ID'].map((h): [string, string] => ['metadataHeaders', h])]

export const getMetadata = (accountId: string, id: string, now = false): Promise<GMessage> => gget<GMessage>(accountId, `/messages/${encodeURIComponent(id)}`, META, now)

/* ---------- many message headers in one request (Gmail batch) ---------- */

const BATCH_URL = 'https://gmail.googleapis.com/batch/gmail/v1'
/**
 * Messages per batch. Gmail runs a batch's requests side by side and starts refusing ("rate limit") at around 50 at once for one
 * person, so 20 per batch with two batches in flight stays under that.
 */
const BATCH_SIZE = 20
/** Set when Gmail says batching itself is not accepted here: this session then fetches one by one, as before. */
let batchUnavailable = false
/**
 * Batch requests that failed before reaching Gmail (network, a blocked address). Two in a row pause batching for 10 minutes
 * (one by one meanwhile), so a Wi-Fi change or a laptop waking up does not cost batching for the rest of a days-long session.
 */
let batchNetworkFailures = 0
let batchPausedUntil = 0

/** The body of a batch: one plain GET per message, numbered so the answers can be matched back. */
export function buildBatch(boundary: string, paths: string[]): string {
  return paths.map((p, i) => `--${boundary}\r\nContent-Type: application/http\r\nContent-ID: <item${i}>\r\n\r\nGET ${p}\r\n\r\n`).join('') + `--${boundary}--\r\n`
}

/** Reads a batch answer: for each request (by its number) the status and the JSON body; null where Gmail gave no answer. */
export function parseBatch(contentType: string, text: string, count: number): ({ status: number; body: unknown } | null)[] {
  const m = /boundary=(?:"([^"]+)"|([^;\s]+))/i.exec(contentType)
  const boundary = m?.[1] ?? m?.[2]
  if (!boundary) throw new Error('batch answer without a boundary')
  const out: ({ status: number; body: unknown } | null)[] = new Array(count).fill(null)
  for (const part of text.split(`--${boundary}`)) {
    const id = /Content-ID:\s*<response-item(\d+)>/i.exec(part)
    const at = part.indexOf('HTTP/1.1 ')
    if (!id || at < 0) continue
    const i = Number(id[1])
    const inner = part.slice(at)
    const status = Number(inner.slice(9, 12))
    const sep = inner.search(/\r?\n\r?\n/)
    const raw = sep >= 0 ? inner.slice(sep).trim() : ''
    let body: unknown = null
    try {
      body = raw ? JSON.parse(raw) : null
    } catch {
      body = null
    }
    if (i >= 0 && i < count) out[i] = { status, body }
  }
  return out
}

/** Gmail's "slow down" answers (too many requests, rate limit, a busy server) and missing answers: worth another batch shortly. */
const isBusy = (x: { status: number; body: unknown } | null) => !x || x.status === 429 || x.status === 403 || x.status >= 500

/**
 * One batch request. Messages that are gone (404) are left out; `busy` ones (Gmail asked to slow down) can go in a later batch;
 * anything else that failed (`retry`) is fetched one by one, which also renews an expired sign-in.
 */
async function batchOnce(accountId: string, ids: string[], now = false): Promise<{ ok: GMessage[]; busy: string[]; retry: string[] }> {
  const qs = new URLSearchParams(META).toString()
  const paths = ids.map((id) => `/gmail/v1/users/me/messages/${encodeURIComponent(id)}?${qs}`)
  const boundary = `pm_batch_${Math.random().toString(36).slice(2)}`
  for (let attempt = 0; attempt < 2; attempt++) {
    await spend(accountId, 5 * ids.length, now)
    const token = await accessToken(accountId, attempt > 0)
    let res: Response
    try {
      res = await fetch(BATCH_URL, { method: 'POST', headers: { authorization: `Bearer ${token}`, 'content-type': `multipart/mixed; boundary=${boundary}` }, body: buildBatch(boundary, paths) })
    } catch (e) {
      // Never reached Gmail. Twice in a row: batching is blocked on this network, so stop paying for it.
      if (++batchNetworkFailures >= 2) {
        batchPausedUntil = Date.now() + 10 * 60_000
        batchNetworkFailures = 0
      }
      throw e
    }
    batchNetworkFailures = 0
    if (res.status === 401 && attempt === 0) continue
    if (res.status === 429 || res.status === 403 || res.status >= 500) {
      slowDown(accountId, 2000)
      return { ok: [], busy: ids, retry: [] } // slow down, then again
    }
    if (!res.ok) {
      // 400 / 404 / 405 / 415: Gmail does not accept batches from here; one by one from now on.
      if ([400, 404, 405, 415].includes(res.status)) batchUnavailable = true
      throw new Error(`batch ${res.status}`)
    }
    const parts = parseBatch(res.headers.get('content-type') ?? '', await res.text(), ids.length)
    if (parts.every((x) => x === null)) {
      batchUnavailable = true
      throw new Error('batch answer not understood')
    }
    const ok: GMessage[] = []
    const busy: string[] = []
    const retry: string[] = []
    parts.forEach((x, i) => {
      if (x && x.status === 200 && x.body) ok.push(x.body as GMessage)
      else if (x && x.status === 404) return
      else if (isBusy(x)) busy.push(ids[i] as string)
      else retry.push(ids[i] as string)
    })
    if (busy.length > 0) slowDown(accountId, 1000)
    return { ok, busy, retry }
  }
  throw new Error('batch not authorised')
}

async function metadataOneByOne(accountId: string, ids: string[], now = false): Promise<GMessage[]> {
  const got = await pool(ids, 4, async (id) => {
    try {
      return await getMetadata(accountId, id, now)
    } catch (e) {
      if (e instanceof GmailError && e.status === 404) return null // deleted meanwhile
      throw e
    }
  })
  return got.filter((g): g is GMessage => g !== null)
}

/** A batch, and again (after 1 s, then 3 s) for any messages Gmail asked to slow down on; what is still left goes one by one. */
async function batchWithBackoff(accountId: string, ids: string[], now = false): Promise<GMessage[]> {
  const ok: GMessage[] = []
  let todo = ids
  for (const pause of [0, 1000, 3000]) {
    if (todo.length === 0) return ok
    if (pause) await wait(pause)
    const r = await batchOnce(accountId, todo, now)
    ok.push(...r.ok)
    if (r.retry.length) ok.push(...(await metadataOneByOne(accountId, r.retry, now)))
    todo = r.busy
  }
  if (todo.length) ok.push(...(await metadataOneByOne(accountId, todo, now)))
  return ok
}

/**
 * Headers of many messages, fast: 20 per request (two requests in flight) instead of one request each. Falls back to one by one
 * if batching is not available. Messages deleted meanwhile are simply left out. Results keep the order of `ids`.
 */
export async function getMetadataMany(accountId: string, ids: string[], now = false): Promise<GMessage[]> {
  if (ids.length === 0) return []
  if (batchUnavailable || Date.now() < batchPausedUntil || ids.length === 1) return metadataOneByOne(accountId, ids, now)
  const chunks: string[][] = []
  for (let i = 0; i < ids.length; i += BATCH_SIZE) chunks.push(ids.slice(i, i + BATCH_SIZE))
  const parts = await pool(chunks, 2, async (chunk) => {
    try {
      return await batchWithBackoff(accountId, chunk, now)
    } catch (e) {
      if (e instanceof GmailError) throw e
      return metadataOneByOne(accountId, chunk, now)
    }
  })
  const byId = new Map(parts.flat().map((g) => [g.id, g]))
  return ids.map((id) => byId.get(id)).filter((g): g is GMessage => g !== undefined)
}

/** One message with its text, for someone who is waiting for it. */
export const getMessageFull = (accountId: string, id: string): Promise<GMessage> => gget<GMessage>(accountId, `/messages/${encodeURIComponent(id)}`, [['format', 'full']], true)

/** The whole conversation with bodies and attachment details. */
export async function getThreadFull(accountId: string, threadId: string, now = true): Promise<GMessage[]> {
  // now = false: a mail fetched early, before anyone asked for it, waits its turn behind everything a person is waiting for.
  return (await gget<{ messages?: GMessage[] }>(accountId, `/threads/${encodeURIComponent(threadId)}`, [['format', 'full']], now)).messages ?? []
}

/** Who wrote when in a conversation (no texts but Gmail's one-line summary), in the background: for counting answers (replies.ts). */
export async function getThreadMeta(accountId: string, threadId: string): Promise<GMessage[]> {
  const heads = ['From', 'To', 'Cc', 'Reply-To', 'List-Id', 'List-Unsubscribe', 'Auto-Submitted', 'Precedence'].map((h): [string, string] => ['metadataHeaders', h])
  return (await gget<{ messages?: GMessage[] }>(accountId, `/threads/${encodeURIComponent(threadId)}`, [['format', 'metadata'], ...heads, ['fields', 'messages(id,threadId,labelIds,internalDate,snippet,payload/headers)']])).messages ?? []
}

export async function getAttachmentBytes(accountId: string, messageId: string, attachmentId: string): Promise<Uint8Array> {
  const r = await gget<{ data?: string }>(accountId, `/messages/${encodeURIComponent(messageId)}/attachments/${encodeURIComponent(attachmentId)}`, [], true)
  return b64urlToBytes(r.data ?? '')
}

/** Runs `fn` over `items` with at most `n` in flight (keeps us well inside Gmail's per-user rate limit). */
export async function pool<T, R>(items: T[], n: number, fn: (x: T) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length)
  let i = 0
  await Promise.all(
    Array.from({ length: Math.min(n, items.length) }, async () => {
      while (i < items.length) {
        const at = i++
        out[at] = await fn(items[at] as T)
      }
    }),
  )
  return out
}

/* ---------- writing ---------- */

const enc = encodeURIComponent

export const modifyThread = (accountId: string, threadId: string, add: string[], remove: string[]) =>
  greq(accountId, `/threads/${enc(threadId)}/modify`, { method: 'POST', body: { addLabelIds: add, removeLabelIds: remove }, idempotent: true })

export const trashThread = (accountId: string, threadId: string) => greq(accountId, `/threads/${enc(threadId)}/trash`, { method: 'POST', idempotent: true })
export const untrashThread = (accountId: string, threadId: string) => greq(accountId, `/threads/${enc(threadId)}/untrash`, { method: 'POST', idempotent: true })

export const trashMessage = (accountId: string, id: string) => greq(accountId, `/messages/${enc(id)}/trash`, { method: 'POST', idempotent: true })
export const untrashMessage = (accountId: string, id: string) => greq(accountId, `/messages/${enc(id)}/untrash`, { method: 'POST', idempotent: true })

/** Labels on specific messages (up to 1000 per call). */
export async function modifyMessages(accountId: string, ids: string[], add: string[], remove: string[]): Promise<void> {
  for (let i = 0; i < ids.length; i += 1000) {
    await greq(accountId, '/messages/batchModify', { method: 'POST', body: { ids: ids.slice(i, i + 1000), addLabelIds: add, removeLabelIds: remove }, idempotent: true })
  }
}

export const createLabel = (accountId: string, name: string) =>
  greq<GLabel>(accountId, '/labels', { method: 'POST', body: { name, labelListVisibility: 'labelShow', messageListVisibility: 'show' }, idempotent: false })
export const renameLabel = (accountId: string, id: string, name: string) => greq<GLabel>(accountId, `/labels/${enc(id)}`, { method: 'PATCH', body: { name }, idempotent: true })
/** A colour's label (filters.ts). Gmail allows only its own colours: should it refuse one, the label is made without. */
export async function createMark(accountId: string, name: string, color: { backgroundColor: string; textColor: string }): Promise<GLabel> {
  const make = (extra: object) => greq<GLabel>(accountId, '/labels', { method: 'POST', body: { name, labelListVisibility: 'labelShow', messageListVisibility: 'show', ...extra }, idempotent: false })
  return make({ color }).catch((e: unknown) => {
    if (e instanceof GmailError && e.status === 400) return make({})
    throw e
  })
}
export const paintLabel = (accountId: string, id: string, color: { backgroundColor: string; textColor: string }) => greq(accountId, `/labels/${enc(id)}`, { method: 'PATCH', body: { color }, idempotent: true })
export const deleteLabel = (accountId: string, id: string) => greq(accountId, `/labels/${enc(id)}`, { method: 'DELETE', idempotent: true })

/**
 * Renames or moves a folder together with the ones inside it. In Gmail their names carry the folder's own ("FLEXY/HAFEDH"), so each one is
 * renamed; left alone they would fall out of it. All or nothing: when Gmail refuses one, those already done get their old name back.
 */
export async function renameFolder(accountId: string, labels: GLabel[], from: string, to: string): Promise<GLabel[]> {
  const todo = labels.filter((l) => l.type === 'user' && (l.name === from || isInside(l.name, from))).sort((a, b) => a.name.length - b.name.length)
  const done: GLabel[] = []
  try {
    for (const l of todo) {
      const name = movedPath(l.name, from, to)
      try {
        await renameLabel(accountId, l.id, name)
      } catch (e) {
        // Should Gmail have taken it along by itself, it says the name is taken: by this very folder.
        const there = done.length > 0 && e instanceof GmailError && (e.status === 409 || e.status === 400) && (await listLabels(accountId)).some((x) => x.id === l.id && x.name === name)
        if (!there) throw e
      }
      done.push(l)
    }
  } catch (e) {
    for (const l of done) await renameLabel(accountId, l.id, l.name).catch(() => undefined)
    throw e
  }
  return labels.map((l) => (l.type === 'user' ? { ...l, name: movedPath(l.name, from, to) } : l))
}

/** Deletes a folder and the ones inside it (the innermost first). No mail is deleted. Gives back what is left. */
export async function deleteFolder(accountId: string, labels: GLabel[], name: string): Promise<GLabel[]> {
  const todo = labels.filter((l) => l.type === 'user' && (l.name === name || isInside(l.name, name))).sort((a, b) => b.name.length - a.name.length)
  const gone = new Set<string>()
  let failed: unknown
  for (const l of todo) {
    try {
      await deleteLabel(accountId, l.id)
      gone.add(l.id)
    } catch (e) {
      if (e instanceof GmailError && e.status === 404) gone.add(l.id)
      else {
        failed = e
        break
      }
    }
  }
  if (failed && gone.size === 0) throw failed
  return labels.filter((l) => !gone.has(l.id))
}

/** A message exactly as Gmail holds it (its .eml source), for "Forward as attachment". */
export async function getRawMessage(accountId: string, id: string): Promise<Uint8Array> {
  const r = await gget<{ raw?: string }>(accountId, `/messages/${encodeURIComponent(id)}`, [['format', 'raw']], true)
  if (!r.raw) throw new Error('no source')
  return b64urlToBytes(r.raw)
}

export interface Sent {
  id: string
  threadId: string
  labelIds?: string[]
}

type PeoplePage = { people?: GPerson[]; connections?: GPerson[]; nextPageToken?: string }
interface GPerson {
  names?: { displayName?: string }[]
  emailAddresses?: { value?: string }[]
}

/**
 * A mailbox's colleagues (its Workspace directory) and saved Google contacts, for the To box and @-mentions. Uses the
 * permission the mailbox already gave (directory.readonly, contacts.readonly). Up to 5 pages of 1,000 from each; a source
 * Google refuses (switched off for the Workspace, say) is skipped: suggestions then come from the person's mail alone.
 */
export async function listPeople(accountId: string): Promise<{ name: string; email: string }[]> {
  const out: { name: string; email: string }[] = []
  const sources: [string, Params, 'people' | 'connections'][] = [
    ['https://people.googleapis.com/v1/people:listDirectoryPeople', [['readMask', 'names,emailAddresses'], ['sources', 'DIRECTORY_SOURCE_TYPE_DOMAIN_PROFILE'], ['pageSize', '1000']], 'people'],
    ['https://people.googleapis.com/v1/people/me/connections', [['personFields', 'names,emailAddresses'], ['pageSize', '1000']], 'connections'],
  ]
  for (const [url, params, key] of sources) {
    let token = ''
    for (let page = 0; page < 5; page++) {
      let r: PeoplePage
      try {
        r = await greq<PeoplePage>(accountId, '', { url, params: token ? [...params, ['pageToken', token]] : params })
      } catch {
        break
      }
      for (const p of r[key] ?? []) {
        const name = p.names?.[0]?.displayName ?? ''
        for (const e of p.emailAddresses ?? []) if (e.value) out.push({ name, email: e.value })
      }
      token = r.nextPageToken ?? ''
      if (!token) break
    }
  }
  return out
}

/** Above this, Gmail may refuse the ordinary send address as too large (it is the size the old code switched at). */
const SMALL_RAW = 4 * 1024 * 1024
/** Thrown when a large message went to Gmail's upload address and Gmail's answer could not be read nor the message found. */
export const SEND_UNCONFIRMED = 'send-unconfirmed'

/**
 * Sends a finished raw message (URL-safe base64). Never retried after a server error: it might already have gone out.
 *
 * Every size goes to the ordinary address first. Gmail's upload address (/upload/...) answers WITHOUT the permission header
 * browsers need to read a reply from another site (checked 2026-11-22: its answers carry no Access-Control-Allow-Origin,
 * where Drive's upload address and Gmail's ordinary address do). So the browser saw every large send fail, even one Gmail
 * accepted. Minhaj's 7 MB mail with six company documents could not be sent. The upload address is now only a fallback when
 * Gmail refuses the ordinary one as too large; its unreadable answer is then settled by finding the message in the mailbox.
 */
export async function sendRaw(accountId: string, raw: string, threadId?: string, messageId?: string): Promise<Sent> {
  try {
    return await greq<Sent>(accountId, '/messages/send', { method: 'POST', body: { raw, ...(threadId ? { threadId } : {}) }, idempotent: false })
  } catch (e) {
    const tooLarge = e instanceof GmailError && (e.status === 413 || (e.status === 400 && raw.length > SMALL_RAW))
    if (!tooLarge) throw e
  }
  const b = `pm${Math.random().toString(36).slice(2)}`
  // Binary, not a text string: the message bytes go out exactly as built.
  const data = new Blob([`--${b}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(threadId ? { threadId } : {})}\r\n--${b}\r\nContent-Type: message/rfc822\r\n\r\n`, b64urlToBytes(raw) as BlobPart, `\r\n--${b}--`])
  try {
    return await greq<Sent>(accountId, '', { method: 'POST', url: 'https://gmail.googleapis.com/upload/gmail/v1/users/me/messages/send?uploadType=multipart', raw: { type: `multipart/related; boundary=${b}`, data }, idempotent: false })
  } catch (e) {
    if (e instanceof GmailError || !messageId) throw e
    // The browser could not read Gmail's answer: look for the message itself (Gmail can take a few seconds to list it).
    const found = await findSentByMessageId(accountId, messageId, 10, 3000)
    if (found) return found
    throw new GmailError(0, SEND_UNCONFIRMED)
  }
}

/**
 * Did a send that seemed to fail actually go through? Looks for our own Message-ID in the mailbox
 * (a few tries, because Gmail's search can take a moment to see a new message).
 */
export async function findSentByMessageId(accountId: string, messageId: string, tries = 3, gapMs = 2000): Promise<{ id: string; threadId: string } | null> {
  for (let i = 0; i < tries; i++) {
    if (i > 0) await wait(gapMs)
    try {
      const r = await listMessageIds(accountId, { q: `rfc822msgid:${messageId}`, max: 1, includeSpamTrash: true, now: true })
      if (r.ids[0]) return r.ids[0]
    } catch {
      /* try again, then give up */
    }
  }
  return null
}

export interface GDraft {
  id: string
  message: { id: string; threadId: string }
}

export async function listDrafts(accountId: string, pages = 5): Promise<GDraft[]> {
  const out: GDraft[] = []
  let token = ''
  for (let i = 0; i < pages; i++) {
    const r = await gget<{ drafts?: GDraft[]; nextPageToken?: string }>(accountId, '/drafts', [['maxResults', '100'], ...(token ? [['pageToken', token] as [string, string]] : [])], true)
    out.push(...(r.drafts ?? []))
    token = r.nextPageToken ?? ''
    if (!token) break
  }
  return out
}
/** The drafts saved for one message (X-Pivot-Draft), among the newest. For when Gmail kept a draft but its answer never came. */
export async function findDrafts(accountId: string, key: string): Promise<GDraft[]> {
  const newest = (await listDrafts(accountId, 1)).slice(0, 25)
  const got = await pool(newest, 4, (d) =>
    gget<GMessage>(accountId, `/messages/${enc(d.message.id)}`, [['format', 'metadata'], ['metadataHeaders', 'X-Pivot-Draft']], true).catch((e: unknown) => {
      if (e instanceof GmailError && e.status === 404) return null
      throw e
    }),
  )
  return newest.filter((_, i) => got[i]?.payload?.headers?.some((h) => h.name.toLowerCase() === 'x-pivot-draft' && h.value === key))
}
/** The draft holding the message with this Message-ID. For when Gmail kept a draft but its answer never came. */
export async function findDraftByMessageId(accountId: string, messageId: string): Promise<GDraft | null> {
  const r = await listMessageIds(accountId, { q: `rfc822msgid:${messageId}`, labelIds: ['DRAFT'], max: 1, now: true })
  const id = r.ids[0]?.id
  return id ? ((await listDrafts(accountId)).find((d) => d.message.id === id) ?? null) : null
}
export const createDraft = (accountId: string, raw: string, threadId?: string) => greq<GDraft>(accountId, '/drafts', { method: 'POST', body: { message: { raw, ...(threadId ? { threadId } : {}) } }, idempotent: false })
export const updateDraft = (accountId: string, draftId: string, raw: string, threadId?: string) =>
  greq<GDraft>(accountId, `/drafts/${enc(draftId)}`, { method: 'PUT', body: { message: { raw, ...(threadId ? { threadId } : {}) } }, idempotent: true })
export const deleteDraft = (accountId: string, draftId: string) => greq(accountId, `/drafts/${enc(draftId)}`, { method: 'DELETE', idempotent: true })

/* ---------- change tracking ---------- */

export interface GMsgRef {
  id: string
  threadId: string
  labelIds?: string[]
}

export interface GHistory {
  id: string
  messagesAdded?: { message: GMsgRef }[]
  messagesDeleted?: { message: GMsgRef }[]
  labelsAdded?: { message: GMsgRef; labelIds?: string[] }[]
  labelsRemoved?: { message: GMsgRef; labelIds?: string[] }[]
}

export const getProfile = (accountId: string) => gget<{ emailAddress: string; messagesTotal: number; threadsTotal: number; historyId: string }>(accountId, '/profile')

/** What changed since a history id. A 404 means the id is too old (Gmail keeps about a week) and everything must be re-read. */
export async function listHistory(accountId: string, startHistoryId: string, pageToken?: string): Promise<{ history?: GHistory[]; historyId?: string; nextPageToken?: string }> {
  const params: Params = [['startHistoryId', startHistoryId], ['maxResults', '500'], ...['messageAdded', 'messageDeleted', 'labelAdded', 'labelRemoved'].map((t): [string, string] => ['historyTypes', t])]
  if (pageToken) params.push(['pageToken', pageToken])
  return gget(accountId, '/history', params)
}

export const getLabel = (accountId: string, id: string) => gget<{ messagesUnread?: number; threadsUnread?: number; messagesTotal?: number }>(accountId, `/labels/${enc(id)}`)
