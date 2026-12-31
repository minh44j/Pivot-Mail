import type { Changes } from './history'

/**
 * New mail that Gmail announced but could not hand over yet ("not found" the first time it is asked for). It used to be forgotten there,
 * and showed only when the whole inbox was read again (Jerin's report, 2026-12-31). Now it is asked for again: at every look in the first
 * minute, then every half minute, for a quarter of an hour. After a restart the inbox is read again anyway, so nothing is kept on the device.
 */
type Waiting = { threadId: string; labelIds: string[]; since: number; last: number }

export class Awaited {
  private boxes = new Map<string, Map<string, Waiting>>()

  /** Adds what is still waited for to the changes just fetched. True when there is something to ask for now. */
  join(accountId: string, r: Changes, now: number): boolean {
    const box = this.boxes.get(accountId)
    if (!box) return false
    let any = false
    for (const [id, w] of box) {
      if (r.deleted.has(id) || now - w.since > 15 * 60_000) {
        box.delete(id)
        continue
      }
      const news = r.labels.get(id)
      if (news) w.labelIds = news.labelIds // (moved or read meanwhile)
      if (!news && now - w.since > 60_000 && now - w.last < 30_000) continue
      const v = { threadId: w.threadId, labelIds: w.labelIds }
      r.added.set(id, v)
      r.labels.set(id, v)
      any = true
    }
    return any
  }

  /** After asking for `asked`: those that came are done, the rest is asked for again. */
  settle(accountId: string, asked: string[], came: Set<string>, r: Changes, now: number): void {
    const box = this.boxes.get(accountId) ?? new Map<string, Waiting>()
    for (const id of asked) {
      const v = r.labels.get(id)
      if (came.has(id) || !v) box.delete(id)
      else box.set(id, { ...v, since: box.get(id)?.since ?? now, last: now })
    }
    if (box.size > 0) this.boxes.set(accountId, box)
    else this.boxes.delete(accountId)
  }
}
