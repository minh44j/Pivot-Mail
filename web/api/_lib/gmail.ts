import { clientFor } from './config.js'
import type { CompanyId } from './config.js'
import { eq, select, update } from './db.js'
import { refreshAccessToken } from './google.js'
import { open } from './vault.js'

/**
 * Gmail, asked by the server while Pivot Mail is closed: to send a draft at its time, and to see what is new for an alert.
 * What Gmail answers is used at once and never stored or logged.
 */
export interface Box {
  id: string
  email: string
  company: CompanyId
  status: string
}

const kept = new Map<string, { token: string; until: number }>()
export const forgetTokens = (): void => kept.clear()

/** A one-hour key for a mailbox; kept in this server's memory only, so the minute check does not ask Google for a new one each time. */
export async function accessFor(box: Box): Promise<string | 'reconnect' | null> {
  if (box.status !== 'active') return 'reconnect'
  const k = kept.get(box.id)
  if (k && k.until > Date.now()) return k.token
  const row = (await select<{ refresh_token_enc: string; revoked_at: string | null }>('mail_tokens', `account_id=${eq(box.id)}&select=refresh_token_enc,revoked_at`))[0]
  const client = clientFor(box.company)
  const refresh = row && !row.revoked_at ? open(row.refresh_token_enc, box.email) : null
  if (!client || !refresh) return 'reconnect'
  const r = await refreshAccessToken({ refreshToken: refresh, ...client })
  if (!r.ok) {
    if (r.revoked) await update('mail_accounts', `id=${eq(box.id)}`, { status: 'needs_reconnect' })
    return r.revoked ? 'reconnect' : null
  }
  kept.set(box.id, { token: r.accessToken, until: Date.now() + Math.max(0, r.expiresIn - 300) * 1000 })
  return r.accessToken
}

/** status 0: no answer (the request may or may not have arrived). */
export async function gmail<T>(box: Box, token: string, path: string, init: { method?: string; body?: unknown } = {}): Promise<{ status: number; data: T | null; reason: string }> {
  try {
    const res = await fetch(`https://gmail.googleapis.com/gmail/v1/users/me${path}`, {
      method: init.method ?? 'GET',
      headers: { authorization: `Bearer ${token}`, ...(init.body === undefined ? {} : { 'content-type': 'application/json' }) },
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
      signal: AbortSignal.timeout(20_000),
    })
    if (res.status === 401) kept.delete(box.id)
    const data = (await res.json().catch(() => null)) as (T & { error?: { errors?: { reason?: string }[]; status?: string } }) | null
    return { status: res.status, data: res.ok ? data : null, reason: res.ok ? '' : String(data?.error?.errors?.[0]?.reason ?? data?.error?.status ?? '').slice(0, 40) }
  } catch {
    return { status: 0, data: null, reason: 'network' }
  }
}
