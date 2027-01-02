import { dbConfigured, eq, insert, rpc, select, update } from './_lib/db.js'
import { hostOf, json, originOf, logFail } from './_lib/http.js'
import { callOs, osConfig } from './_lib/pivotos.js'
import { currentUser } from './_lib/session.js'

/**
 * Activity for the administrator's performance page.
 *  POST {kind:'heartbeat'}                       one active minute (server time)
 *  POST {kind:'stats', stats:[{accountId,day,sent,received}]}   mail counts the person's browser measured in Gmail
 *  POST {kind:'replies', accountId, days:[{day,minutes[]}], waiting, oldest}   minutes each answer took, and what waits for one
 *  POST {kind:'sendproblem', code, stage, attempts, refused}     a send that Gmail refused or that keeps failing, written to
 *       the server log (sends go from the browser straight to Gmail, so without this a failure was seen by no one;
 *       audit 2026-11-23). Only numbers and short codes: never addresses, subjects or content.
 *  GET  ?from=YYYY-MM-DD&to=YYYY-MM-DD&tz=Area/City   administrators only: everything Staff performance shows
 *  GET  ?filters=1 / POST {kind:'filters'}           everybody: their OWN list of filters and colours
 *  GET  ?photos=me                                    everybody: their OWN staff photo, nobody else's
 *  GET  ?photos=1                                     administrators only: the staff photos kept in Pivot OS
 * Mail counts are reported by the person's own browser, so they are advisory: a determined person could change their own numbers.
 */

const DAY = /^\d{4}-\d{2}-\d{2}$/
const err = (code: string, status: number) => json({ error: code }, status)

function validTz(tz: string | null): string {
  if (!tz) return 'UTC'
  try {
    new Intl.DateTimeFormat('en', { timeZone: tz })
    return tz
  } catch {
    return 'UTC'
  }
}

const dayNum = (s: string): number => Date.parse(`${s}T00:00:00Z`)

/** A person's filters and colours (src/filters.ts): short names and known kinds of words only. Null = not a list. */
function filterList(v: unknown): { key: string; name?: string }[] | null {
  if (!Array.isArray(v) || v.length > 40) return null
  const out: { key: string; name?: string }[] = []
  for (const x of v as { key?: unknown; name?: unknown }[]) {
    if (typeof x?.key !== 'string' || !/^[a-z]{2,20}$/.test(x.key) || out.some((o) => o.key === x.key)) return null
    if (x.name !== undefined && (typeof x.name !== 'string' || !x.name.trim() || x.name.length > 24)) return null
    out.push(x.name === undefined ? { key: x.key } : { key: x.key, name: x.name })
  }
  return out
}

/** Person's id -> address of their photo. Pivot OS away or without a photo: the screens show initials. */
async function photosOf(me: { email: string; company: 'scl' | 'tmc' }, only?: { id: string; email: string; name: string }[]): Promise<Record<string, string> | null> {
  const os = osConfig()
  if (!os) return null
  const people = only ?? await select<{ id: string; email: string; name: string }>('app_users', 'select=id,email,name&limit=200')
  const r = await callOs<{ photos?: unknown[] }>(me.company, me.email, 'POST', '/api/integrations/pivot-mail/photos', { body: { people: people.map(({ email, name }) => ({ email, name })) } })
  if (!r.ok) return null
  const out: Record<string, string> = {}
  people.forEach((p, i) => {
    const file = r.data.photos?.[i]
    if (typeof file === 'string' && /^\/staff\/[\w-]+\.(jpe?g|png|webp)$/.test(file)) out[p.id] = os.url + file
  })
  return out
}

/** Only the person's own mailboxes count towards their numbers. */
async function mayCount(userId: string, accountId: string): Promise<boolean> {
  if (!/^[0-9a-f-]{36}$/i.test(accountId)) return false
  const access = await select('mailbox_access', `user_id=${eq(userId)}&account_id=${eq(accountId)}&select=account_id`)
  const acc = (await select<{ kind: string }>('mail_accounts', `id=${eq(accountId)}&select=kind`))[0]
  return access.length > 0 && acc?.kind === 'personal'
}

export async function GET(req: Request): Promise<Response> {
  const host = hostOf(req)
  if (!host || !dbConfigured()) return err('config', 503)
  try {
    const me = await currentUser(req)
    if (!me) return err('session', 401)
    const q = new URL(req.url).searchParams
    if (q.get('filters') === '1') return json({ filters: (await select<{ filters: unknown }>('app_users', `id=${eq(me.id ?? '')}&select=filters`))[0]?.filters ?? null })
    if (q.get('photos') === 'me') {
      const mine = await photosOf(me, [{ id: 'me', email: me.email, name: me.name }])
      return json(mine ? { photo: mine.me ?? null } : {}) // (Pivot OS away: says nothing, so the photo already shown stays)
    }
    if (me.role !== 'admin') return err('forbidden', 403)
    if (q.get('photos') === '1') return json({ photos: (await photosOf(me)) ?? {} })
    const from = q.get('from') ?? ''
    const to = q.get('to') ?? ''
    if (!DAY.test(from) || !DAY.test(to) || dayNum(to) < dayNum(from) || dayNum(to) - dayNum(from) > 120 * 86_400_000) return err('invalid', 400)
    return json({ data: await rpc<Record<string, unknown>>('performance_data', { p_from: from, p_to: to, p_tz: validTz(q.get('tz')) }) })
  } catch (e) {
    logFail('activity', e)
    return err('unavailable', 503)
  }
}

export async function POST(req: Request): Promise<Response> {
  const host = hostOf(req)
  if (!host || !dbConfigured()) return err('config', 503)
  if (req.headers.get('origin') !== originOf(host)) return err('forbidden', 403)
  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>
  try {
    const me = await currentUser(req)
    if (!me || !me.id) return err('session', 401)

    if (b.kind === 'heartbeat') {
      const minute = new Date(Math.floor(Date.now() / 60_000) * 60_000).toISOString()
      await insert('activity_minutes', { user_id: me.id, minute }, 'user_id,minute')
      return json({ ok: true })
    }

    if (b.kind === 'filters') {
      const list = filterList(b.filters)
      if (!list) return err('invalid', 400)
      await update('app_users', `id=${eq(me.id)}`, { filters: list })
      return json({ ok: true })
    }

    if (b.kind === 'sendproblem') {
      const code = Number.isInteger(b.code) && (b.code as number) >= 0 && (b.code as number) < 1000 ? b.code : -1
      const stage = b.stage === 'draft' || b.stage === 'sync' || b.stage === 'draw' || b.stage === 'app' ? b.stage : 'send'
      const attempts = Number.isInteger(b.attempts) ? Math.min(Math.max(b.attempts as number, 0), 9999) : -1
      const why = typeof b.why === 'string' ? b.why.replace(/[^a-z0-9 ._-]/gi, '').slice(0, 60) : ''
      console.error(`[pivot-mail] send problem: user=${me.email} stage=${stage} code=${code} attempts=${attempts} refused=${b.refused === true} why=${why}`)
      return json({ ok: true })
    }

    if (b.kind === 'replies') {
      const accountId = typeof b.accountId === 'string' ? b.accountId : ''
      const waiting = Number(b.waiting)
      const oldest = typeof b.oldest === 'string' ? Date.parse(b.oldest) : NaN
      if (!Number.isInteger(waiting) || waiting < 0 || waiting > 100_000 || !(await mayCount(me.id, accountId))) return err('invalid', 400)
      const now = Date.now()
      const at = new Date(now).toISOString()
      for (const d of (Array.isArray(b.days) ? b.days : []).slice(0, 10) as Record<string, unknown>[]) {
        const day = typeof d?.day === 'string' ? d.day : ''
        if (!DAY.test(day) || dayNum(day) > now + 86_400_000 || dayNum(day) < now - 35 * 86_400_000 || !Array.isArray(d.minutes)) continue
        const minutes = d.minutes.filter((n) => Number.isInteger(n) && n >= 0 && n <= 20_160).slice(0, 1000)
        await insert('daily_reply_times', { user_id: me.id, account_id: accountId, day, minutes, reported_at: at }, 'user_id,account_id,day')
      }
      await insert('mail_waiting', { user_id: me.id, account_id: accountId, waiting, oldest: waiting > 0 && oldest <= now ? new Date(oldest).toISOString() : null, counted_at: at }, 'user_id,account_id')
      return json({ ok: true })
    }

    if (b.kind === 'stats' && Array.isArray(b.stats)) {
      const today = Date.now()
      let saved = 0
      for (const s of b.stats.slice(0, 40) as Record<string, unknown>[]) {
        const day = typeof s.day === 'string' ? s.day : ''
        const sent = Number(s.sent)
        const received = Number(s.received)
        const accountId = typeof s.accountId === 'string' ? s.accountId : ''
        if (!DAY.test(day)) continue
        // Not in the future and not older than 35 days.
        if (dayNum(day) > today + 86_400_000 || dayNum(day) < today - 35 * 86_400_000) continue
        if (![sent, received].every((n) => Number.isInteger(n) && n >= 0 && n <= 100_000)) continue
        if (!(await mayCount(me.id, accountId))) continue
        await insert('daily_mail_stats', { user_id: me.id, account_id: accountId, day, sent, received, reported_at: new Date().toISOString() }, 'user_id,account_id,day')
        saved++
      }
      return json({ ok: true, saved })
    }
    return err('invalid', 400)
  } catch (e) {
    logFail('activity', e)
    return err('unavailable', 503)
  }
}
