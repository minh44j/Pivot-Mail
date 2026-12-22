/**
 * Which copy in Gmail's Drafts belongs to which message being written.
 *
 * Why (2026-12-22, a colleague: "mails sent but doesn't send, seen in sent box and drafts as well"): the draft's number used
 * to be known only to the window that saved it. A message brought back by "New mail", one whose save was still on its way, one
 * whose From was changed, or one whose save lost its answer was sent without knowing its draft, and the draft stayed behind
 * beside the sent mail. Now every message has one key for its whole life, and everything about its draft hangs on that key:
 * saves of one message run one after another, and a send waits for them before it clears the draft away.
 */
export interface Kept {
  accountId: string
  /** Gmail's draft number */
  id: string
  /** The message inside the draft (changes with every save) */
  messageId: string
}

const kept = new Map<string, Kept>()
const running = new Map<string, Promise<unknown>>()

export const newKey = (): string => crypto.randomUUID()
export const keptDraft = (key: string | undefined): Kept | undefined => (key ? kept.get(key) : undefined)
export const setKept = (key: string, k: Kept | null): void => void (k ? kept.set(key, k) : kept.delete(key))

/** Every save gives the draft's message a new number: which one took the place of which (a row clicked just before still has the old one). */
const newer = new Map<string, string>()
export const replaced = (oldId: string, newId: string): void => void (oldId !== newId && newer.set(oldId, newId))
export function newest(id: string): string {
  let at = id
  for (let i = 0; i < 1000 && newer.has(at); i++) at = newer.get(at) as string
  return at
}

/** Runs `fn` after any earlier save of the same message. */
export function inTurn<T>(key: string, fn: () => Promise<T>): Promise<T> {
  const p = (running.get(key) ?? Promise.resolve()).catch(() => undefined).then(fn)
  running.set(key, p)
  const done = () => {
    if (running.get(key) === p) running.delete(key)
  }
  p.then(done, done)
  return p
}

export const saving = (key?: string): boolean => (key ? running.has(key) : running.size > 0)

/** Waits until this message (or every message) is no longer being saved, at most `ms`. True when nothing is running any more. */
export async function settled(key?: string, ms = 30_000): Promise<boolean> {
  const end = Date.now() + ms
  while (saving(key) && Date.now() < end) {
    const all = key ? [running.get(key)] : [...running.values()]
    await Promise.race([Promise.allSettled(all), new Promise((r) => setTimeout(r, Math.max(0, end - Date.now())))])
  }
  return !saving(key)
}
