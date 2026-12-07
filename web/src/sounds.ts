/**
 * Short, soft tones for new mail, send and delete (Minhaj 2026-12-07). Made by the browser itself (no sound files): quiet,
 * a few hundred milliseconds, and each can be switched off in Settings. New mail plays our chime instead of the system one.
 */
export type SoundKind = 'mail' | 'send' | 'delete'
export type SoundPrefs = { mail: boolean; send: boolean; delete: boolean }

const KEY = 'pm.sounds'
const DEFAULT: SoundPrefs = { mail: true, send: true, delete: true }

export function soundPrefs(): SoundPrefs {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? '') as Partial<SoundPrefs>
    return { mail: v.mail !== false, send: v.send !== false, delete: v.delete !== false }
  } catch {
    return { ...DEFAULT }
  }
}

export function setSoundPrefs(p: SoundPrefs): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(p))
  } catch {
    /* storage blocked: the choice lasts until the page closes */
  }
}

let ctx: AudioContext | null = null
const context = (): AudioContext | null => {
  try {
    const A = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!A) return null
    ctx = ctx ?? new A()
    if (ctx.state === 'suspended') void ctx.resume()
    return ctx
  } catch {
    return null
  }
}

/** One soft note: a sine that rises in 8 ms and fades away. */
function note(c: AudioContext, at: number, hz: number, len: number, gain: number, glideTo?: number): void {
  const o = c.createOscillator()
  const g = c.createGain()
  o.type = 'sine'
  o.frequency.setValueAtTime(hz, at)
  if (glideTo) o.frequency.exponentialRampToValueAtTime(glideTo, at + len)
  g.gain.setValueAtTime(0.0001, at)
  g.gain.exponentialRampToValueAtTime(gain, at + 0.008)
  g.gain.exponentialRampToValueAtTime(0.0001, at + len)
  o.connect(g).connect(c.destination)
  o.start(at)
  o.stop(at + len + 0.02)
}

/** Plays the tone, unless it is switched off (or `force` is set, for the preview in Settings). */
/** True when the tone really played (the browser may keep sound shut until the page has been clicked). */
export function playSound(kind: SoundKind, force = false): boolean {
  if (!force && !soundPrefs()[kind]) return false
  const c = context()
  if (!c || c.state !== 'running') return false
  const t = c.currentTime + 0.01
  if (kind === 'mail') {
    note(c, t, 784, 0.5, 0.12) // G5
    note(c, t + 0.13, 1175, 0.7, 0.1) // D6
  } else if (kind === 'send') {
    note(c, t, 520, 0.16, 0.1, 880) // a short rising "whoosh"
    note(c, t + 0.08, 780, 0.22, 0.07, 1240)
  } else {
    note(c, t, 330, 0.14, 0.11, 180) // a low, short "pop"
  }
  return true
}
